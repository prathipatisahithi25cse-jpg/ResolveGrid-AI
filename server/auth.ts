import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb } from './db.js';
import type { AdminUser } from '../src/types.js';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, keyBuf.length);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Burn comparable time
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isEnvAdminConfigured(): boolean {
  const pass = process.env.ADMIN_PASSWORD?.trim() ?? '';
  return pass.length > 0;
}

export function getEnvAdminEmail(): string {
  return (process.env.ADMIN_EMAIL?.trim() || 'admin@resolvegrid.gov').toLowerCase();
}

export function hasDatabaseAdmin(): boolean {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as count FROM admin_users').get() as { count: number };
  return row.count > 0;
}

export function needsAdminBootstrap(): boolean {
  if (isEnvAdminConfigured()) return false;
  return !hasDatabaseAdmin();
}

export function createSession(admin: AdminUser): { token: string; expiresAt: string } {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  // Opportunistic cleanup of expired sessions
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(now.toISOString());

  db.prepare(`
    INSERT INTO admin_sessions (
      token_hash, admin_user_id, admin_email, admin_name, admin_role, auth_source, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    tokenHash,
    admin.source === 'database' ? admin.id : null,
    admin.email,
    admin.fullName,
    admin.role,
    admin.source,
    expiresAt,
    now.toISOString(),
  );

  return { token: rawToken, expiresAt };
}

export function revokeSession(rawToken: string): void {
  const db = getDb();
  db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(hashToken(rawToken));
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length >= 32 ? token : null;
}

export function getAuthenticatedAdmin(req: Request): AdminUser | null {
  const token = extractBearerToken(req);
  if (!token) return null;

  const db = getDb();
  const row = db
    .prepare('SELECT * FROM admin_sessions WHERE token_hash = ?')
    .get(hashToken(token)) as Record<string, unknown> | undefined;

  if (!row) return null;

  const expiresAt = Date.parse(String(row.expires_at));
  if (Number.isNaN(expiresAt) || expiresAt <= Date.now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(hashToken(token));
    return null;
  }

  return {
    id: row.admin_user_id ? Number(row.admin_user_id) : 0,
    email: String(row.admin_email),
    fullName: String(row.admin_name),
    role: String(row.admin_role) as 'super_admin' | 'admin',
    source: String(row.auth_source) as 'database' | 'env',
  };
}

export interface AuthedRequest extends Request {
  adminUser?: AdminUser;
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const admin = getAuthenticatedAdmin(req);
  if (!admin) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  req.adminUser = admin;
  next();
}
