import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getUploadsDir } from './db.js';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

export const complaintSubmissionSchema = z.object({
  citizenName: z.string().trim().min(2, 'Enter your full name (at least 2 characters).').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  phone: z
    .string()
    .trim()
    .min(7, 'Enter a valid contact number.')
    .max(24)
    .regex(/^[+\d\s\-()]+$/, 'Contact number may contain only digits, spaces, +, -, and parentheses.'),
  title: z.string().trim().min(5, 'Enter a descriptive complaint title (at least 5 characters).').max(160),
  description: z
    .string()
    .trim()
    .min(15, 'Provide a detailed description (at least 15 characters) for accurate AI routing.')
    .max(3000),
  state: z.string().trim().min(2, 'State is required.').max(80),
  district: z.string().trim().min(2, 'District is required.').max(80),
  cityOrVillage: z.string().trim().min(2, 'City or village is required.').max(80),
  locality: z.string().trim().min(2, 'Locality or landmark is required.').max(160),
  imageData: z.string().max(6_500_000).nullable().optional(),
  imageMimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES).nullable().optional(),
});

export const statusUpdateSchema = z.object({
  status: z.enum(['Submitted', 'Analyzed & Routed', 'In Progress', 'Resolved', 'Rejected']),
  note: z.string().trim().max(500).optional(),
  departmentCode: z
    .enum(['ROADS', 'SANITATION', 'WATER', 'ELECTRICAL', 'DRAINAGE', 'PUBLIC_ADMIN'])
    .optional(),
});

export const adminBootstrapSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(100),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

function matchesMagicBytes(buffer: Buffer, mimeType: (typeof ALLOWED_IMAGE_MIME_TYPES)[number]): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function validateAndSaveUploadedImage(
  base64Raw: string | null | undefined,
  mimeType: string | null | undefined,
): { imageUrl: string; cleanBase64: string; mimeType: (typeof ALLOWED_IMAGE_MIME_TYPES)[number] } | null {
  if (!base64Raw || !mimeType) return null;

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    throw new Error('Only JPEG, PNG, and WebP images are supported.');
  }
  const typedMime = mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

  // Strip optional data URI prefix if present
  const cleanBase64 = base64Raw.includes(',') ? base64Raw.split(',')[1] ?? '' : base64Raw;
  const buffer = Buffer.from(cleanBase64, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Uploaded image must be under 4 MB.');
  }
  if (!matchesMagicBytes(buffer, typedMime)) {
    throw new Error('Uploaded file content does not match the declared image format.');
  }

  const extMap: Record<(typeof ALLOWED_IMAGE_MIME_TYPES)[number], string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  };

  const uploadsDir = getUploadsDir();
  const filename = `${crypto.randomUUID()}${extMap[typedMime]}`;
  const targetPath = path.resolve(uploadsDir, filename);

  // Confinement check
  if (!targetPath.startsWith(uploadsDir + path.sep)) {
    throw new Error('Invalid upload target path.');
  }

  fs.writeFileSync(targetPath, buffer);
  return {
    imageUrl: `/api/uploads/${filename}`,
    cleanBase64: buffer.toString('base64'),
    mimeType: typedMime,
  };
}
