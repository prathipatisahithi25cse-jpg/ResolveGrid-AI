import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { ComplaintPublicRecord } from '../types';
import { ApiError, submitComplaint } from '../lib/api';
import { formatDateTime, priorityBadgeClass, statusBadgeClass } from '../lib/format';
import { IssueDnaPanel } from './IssueDnaPanel';
import { StatusTimeline } from './StatusTimeline';

interface SubmitComplaintPageProps {
  onTrackId: (trackingId: string) => void;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 4 * 1024 * 1024;

interface FormState {
  citizenName: string;
  email: string;
  phone: string;
  title: string;
  description: string;
  state: string;
  district: string;
  cityOrVillage: string;
  locality: string;
}

const INITIAL_FORM: FormState = {
  citizenName: '',
  email: '',
  phone: '',
  title: '',
  description: '',
  state: '',
  district: '',
  cityOrVillage: '',
  locality: '',
};

const INPUT_CLASS =
  'h-10 w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-3 text-sm text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:bg-[#FFFDF9] focus:outline-none focus:ring-1 focus:ring-[#184D47]';

export function SubmitComplaintPage({ onTrackId }: SubmitComplaintPageProps) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdRecord, setCreatedRecord] = useState<ComplaintPublicRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrorMessage('Only JPEG, PNG, or WebP images are accepted.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMessage('Image file must be 4 MB or smaller.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setImagePreview(result);
      setImageData(result);
      setImageMimeType(file.type);
      setImageName(file.name);
    };
    reader.onerror = () => {
      setErrorMessage('Unable to read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImagePreview(null);
    setImageData(null);
    setImageMimeType(null);
    setImageName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const validateClient = (): boolean => {
    const errors: Partial<Record<keyof FormState, string>> = {};
    if (form.citizenName.trim().length < 2) errors.citizenName = 'Enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!/^[+\d\s\-()]{7,24}$/.test(form.phone.trim())) {
      errors.phone = 'Enter a valid contact number.';
    }
    if (form.title.trim().length < 5) {
      errors.title = 'Title must be at least 5 characters.';
    }
    if (form.description.trim().length < 15) {
      errors.description = 'Provide at least 15 characters describing the issue.';
    }
    if (form.state.trim().length < 2) errors.state = 'State is required.';
    if (form.district.trim().length < 2) errors.district = 'District is required.';
    if (form.cityOrVillage.trim().length < 2) errors.cityOrVillage = 'City or village is required.';
    if (form.locality.trim().length < 2) errors.locality = 'Locality or landmark is required.';

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!validateClient()) return;

    setSubmitting(true);
    try {
      const response = await submitComplaint({
        citizenName: form.citizenName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        state: form.state.trim(),
        district: form.district.trim(),
        cityOrVillage: form.cityOrVillage.trim(),
        locality: form.locality.trim(),
        imageData,
        imageMimeType,
      });
      setCreatedRecord(response.complaint);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Network error while submitting complaint. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyId = async (trackingId: string) => {
    try {
      await navigator.clipboard.writeText(trackingId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const resetForm = () => {
    setCreatedRecord(null);
    setForm(INITIAL_FORM);
    clearImage();
    setErrorMessage(null);
    setFieldErrors({});
  };

  if (createdRecord) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-sm border-2 border-[#184D47] bg-[#FFFDF9] p-6 sm:p-8 shadow-print">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-[#1D5B3D] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-mono text-xs uppercase tracking-wider font-semibold text-[#1D5B3D]">
                  Filing Confirmed &amp; Dispatched
                </p>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#1C1F1D]">
                  {createdRecord.title}
                </h1>
                <p className="mt-1 text-sm text-[#555B54]">
                  Recorded in the ResolveGrid registry on {formatDateTime(createdRecord.createdAt)}.
                </p>
              </div>
            </div>

            <div className="flex flex-col items-start sm:items-end gap-1 shrink-0 rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-4 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#555B54]">
                Tracking ID
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-lg font-bold text-[#184D47] tabular-nums">
                  {createdRecord.trackingId}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyId(createdRecord.trackingId)}
                  aria-label="Copy tracking ID"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] text-[#1C1F1D] hover:bg-[#EBE4D6] cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4 text-[#1D5B3D]" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#D6CEBE] pt-5 sm:grid-cols-4">
            <div>
              <p className="font-mono text-[11px] uppercase text-[#555B54]">Category</p>
              <p className="mt-1 text-sm font-bold text-[#1C1F1D]">{createdRecord.category}</p>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase text-[#555B54]">Department</p>
              <p className="mt-1 text-sm font-bold text-[#1C1F1D]">{createdRecord.department.shortName}</p>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase text-[#555B54]">Priority</p>
              <span className={`mt-1 inline-flex rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${priorityBadgeClass(createdRecord.priority)}`}>
                {createdRecord.priority}
              </span>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase text-[#555B54]">Status</p>
              <span className={`mt-1 inline-flex rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusBadgeClass(createdRecord.status)}`}>
                {createdRecord.status}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3 border-t border-[#D6CEBE] pt-5">
            <button
              type="button"
              onClick={() => onTrackId(createdRecord.trackingId)}
              className="inline-flex h-10 items-center gap-2 rounded-sm border border-[#1C1F1D] bg-[#184D47] px-5 text-sm font-semibold text-[#FFFDF9] cursor-pointer shadow-[2px_2px_0_0_#C4512D] hover:bg-[#123B36] transition-colors"
            >
              Open Live Tracker
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex h-10 items-center rounded-sm border border-[#1C1F1D] bg-[#FAF7F0] px-4 text-sm font-semibold text-[#1C1F1D] cursor-pointer hover:bg-[#EBE4D6] transition-colors"
            >
              Submit Another Complaint
            </button>
          </div>
        </div>

        {createdRecord.issueDna && (
          <div className="mt-6">
            <IssueDnaPanel dna={createdRecord.issueDna} isDemo={createdRecord.isDemo} />
          </div>
        )}

        {createdRecord.statusHistory && (
          <div className="mt-6">
            <StatusTimeline
              history={createdRecord.statusHistory}
              currentStatus={createdRecord.status}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="mb-8 border-b-2 border-[#1C1F1D] pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#C4512D] font-semibold">
          Form RG-101 · Citizen Intake
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1F1D]">
          Submit a public infrastructure complaint
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#555B54] max-w-2xl">
          Describe the issue clearly. Upon submission, the server generates an Issue DNA dossier,
          classifies urgency, and dispatches the record to the responsible municipal department.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-6 sm:p-8 shadow-print-soft space-y-8"
      >
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-sm border border-[#DFB2B7] bg-[#F8E5E7] p-4 text-sm text-[#7A1B24]"
          >
            <AlertCircle className="h-5 w-5 text-[#9F2430] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Submission could not be completed</p>
              <p className="mt-1">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Section 1: Citizen Details */}
        <fieldset className="space-y-4">
          <legend className="flex items-center gap-2.5 w-full border-b border-[#D6CEBE] pb-2.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#184D47] font-mono text-xs font-semibold text-[#FFFDF9]">
              01
            </span>
            <span className="font-display text-lg font-semibold text-[#1C1F1D]">
              Citizen Contact Details
            </span>
          </legend>
          <p className="text-xs text-[#646A63]">
            Contact details are stored securely and visible only to authenticated department administrators.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="citizenName" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                Full name *
              </label>
              <input
                id="citizenName"
                type="text"
                required
                value={form.citizenName}
                onChange={(e) => updateField('citizenName', e.target.value)}
                placeholder="Priya Sharma"
                className={INPUT_CLASS}
              />
              {fieldErrors.citizenName && (
                <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.citizenName}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                Email address *
              </label>
              <input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="priya@example.org"
                className={INPUT_CLASS}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="phone" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                Contact number *
              </label>
              <input
                id="phone"
                type="tel"
                required
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="+91 98765 43210"
                className={INPUT_CLASS}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.phone}</p>
              )}
            </div>
          </div>
        </fieldset>

        {/* Section 2: Complaint Details */}
        <fieldset className="space-y-4">
          <legend className="flex items-center gap-2.5 w-full border-b border-[#D6CEBE] pb-2.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#C4512D] font-mono text-xs font-semibold text-[#FFFDF9]">
              02
            </span>
            <span className="font-display text-lg font-semibold text-[#1C1F1D]">
              Issue Description
            </span>
          </legend>

          <div>
            <label htmlFor="title" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
              Complaint title *
            </label>
            <input
              id="title"
              type="text"
              required
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., Broken drinking water pipe leaking onto main intersection"
              className={INPUT_CLASS}
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="description" className="block text-xs font-semibold text-[#3A3F3B]">
                Detailed complaint description *
              </label>
              <span className="font-mono text-xs text-[#646A63] tabular-nums">
                {form.description.length}/3000
              </span>
            </div>
            <textarea
              id="description"
              required
              rows={5}
              maxLength={3000}
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Explain what happened, how long the issue has persisted, nearby landmarks (schools, clinics, bus stops), and any immediate safety risk."
              className="w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] p-3 text-sm leading-relaxed text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:bg-[#FFFDF9] focus:outline-none focus:ring-1 focus:ring-[#184D47]"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.description}</p>
            )}
          </div>
        </fieldset>

        {/* Section 3: Location */}
        <fieldset className="space-y-4">
          <legend className="flex items-center gap-2.5 w-full border-b border-[#D6CEBE] pb-2.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#9C6512] font-mono text-xs font-semibold text-[#FFFDF9]">
              03
            </span>
            <span className="font-display text-lg font-semibold text-[#1C1F1D]">
              Location Details
            </span>
          </legend>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="state" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                State *
              </label>
              <input
                id="state"
                type="text"
                required
                value={form.state}
                onChange={(e) => updateField('state', e.target.value)}
                placeholder="Karnataka"
                className={INPUT_CLASS}
              />
              {fieldErrors.state && (
                <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.state}</p>
              )}
            </div>

            <div>
              <label htmlFor="district" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                District *
              </label>
              <input
                id="district"
                type="text"
                required
                value={form.district}
                onChange={(e) => updateField('district', e.target.value)}
                placeholder="Bengaluru Urban"
                className={INPUT_CLASS}
              />
              {fieldErrors.district && (
                <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.district}</p>
              )}
            </div>

            <div>
              <label htmlFor="cityOrVillage" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                City or village *
              </label>
              <input
                id="cityOrVillage"
                type="text"
                required
                value={form.cityOrVillage}
                onChange={(e) => updateField('cityOrVillage', e.target.value)}
                placeholder="Bengaluru"
                className={INPUT_CLASS}
              />
              {fieldErrors.cityOrVillage && (
                <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.cityOrVillage}</p>
              )}
            </div>

            <div>
              <label htmlFor="locality" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                Locality / landmark *
              </label>
              <input
                id="locality"
                type="text"
                required
                value={form.locality}
                onChange={(e) => updateField('locality', e.target.value)}
                placeholder="Indiranagar 100ft Road, near Metro Station"
                className={INPUT_CLASS}
              />
              {fieldErrors.locality && (
                <p className="mt-1 text-xs font-medium text-[#9F2430]">{fieldErrors.locality}</p>
              )}
            </div>
          </div>
        </fieldset>

        {/* Section 4: Optional Evidence Photo */}
        <fieldset className="space-y-3">
          <legend className="flex items-center gap-2.5 w-full border-b border-[#D6CEBE] pb-2.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#255A6B] font-mono text-xs font-semibold text-[#FFFDF9]">
              04
            </span>
            <span className="font-display text-lg font-semibold text-[#1C1F1D]">
              Evidence Photo (Optional)
            </span>
          </legend>
          <p className="text-xs text-[#646A63]">
            Attach a JPEG, PNG, or WebP photo (max 4 MB). Gemini AI inspects the image alongside your description to refine severity and routing.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
            id="evidence-upload"
          />

          {!imagePreview ? (
            <label
              htmlFor="evidence-upload"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border-2 border-dashed border-[#B9AE9A] bg-[#FAF7F0] px-4 py-8 text-center hover:border-[#184D47] hover:bg-[#E4EEE9]/40 transition-colors"
            >
              <ImagePlus className="h-6 w-6 text-[#184D47]" aria-hidden="true" />
              <span className="text-sm font-semibold text-[#1C1F1D]">
                Choose an inspection photo
              </span>
              <span className="text-xs text-[#646A63]">JPEG, PNG, or WebP up to 4 MB</span>
            </label>
          ) : (
            <div className="flex flex-col gap-4 rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] p-4 sm:flex-row sm:items-center">
              <img
                src={imagePreview}
                alt="Selected evidence preview"
                className="h-28 w-40 rounded-sm object-cover border border-[#1C1F1D]"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#1C1F1D] truncate">{imageName}</p>
                <p className="mt-0.5 font-mono text-xs text-[#646A63]">{imageMimeType}</p>
                <button
                  type="button"
                  onClick={clearImage}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#9F2430] hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove photo
                </button>
              </div>
            </div>
          )}
        </fieldset>

        {/* Submit */}
        <div className="flex flex-col gap-3 border-t-2 border-[#1C1F1D] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#646A63]">
            AI triage typically completes in 2 to 6 seconds before issuing your tracking ID.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-[#1C1F1D] bg-[#184D47] px-6 text-sm font-semibold text-[#FFFDF9] cursor-pointer shadow-print-clay hover:bg-[#123B36] hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:translate-y-0 transition-all whitespace-nowrap shrink-0"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Analyzing &amp; Routing...
              </>
            ) : (
              <>
                Analyze &amp; Submit Complaint
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
