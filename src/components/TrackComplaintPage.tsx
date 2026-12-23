import { AlertCircle, Building2, Calendar, Loader2, MapPin, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ComplaintPublicRecord } from '../types';
import { ApiError, trackComplaint } from '../lib/api';
import { formatDateTime, priorityBadgeClass, statusBadgeClass } from '../lib/format';
import { IssueDnaPanel } from './IssueDnaPanel';
import { SafeImage } from './SafeImage';
import { StatusTimeline } from './StatusTimeline';

interface TrackComplaintPageProps {
  initialTrackingId?: string;
}

const DEMO_SAMPLE_IDS = [
  { id: 'RG-2026-1001', label: 'Pothole (Roads)' },
  { id: 'RG-2026-1002', label: 'Garbage (Sanitation)' },
  { id: 'RG-2026-1003', label: 'Water Outage (Water)' },
  { id: 'RG-2026-1004', label: 'Streetlights (Electrical)' },
  { id: 'RG-2026-1005', label: 'Drainage (Drainage)' },
];

export function TrackComplaintPage({ initialTrackingId }: TrackComplaintPageProps) {
  const [inputId, setInputId] = useState(initialTrackingId || '');
  const [record, setRecord] = useState<ComplaintPublicRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runLookup = async (idToLookup: string) => {
    const cleaned = idToLookup.trim();
    if (!cleaned) {
      setError('Enter a tracking ID to look up complaint status.');
      return;
    }

    setLoading(true);
    setError(null);
    setRecord(null);
    try {
      const res = await trackComplaint(cleaned);
      setRecord(res.complaint);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach the tracking server. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialTrackingId) {
      setInputId(initialTrackingId);
      runLookup(initialTrackingId);
    }
  }, [initialTrackingId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(inputId);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#C4512D] font-semibold">
          Public Case Lookup
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1F1D]">
          Track status &amp; Issue DNA
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#555B54]">
          Enter your tracking ID to review department assignment, priority classification, the full
          Issue DNA dossier, and every recorded audit update.
        </p>
      </div>

      {/* Lookup form */}
      <form
        onSubmit={handleSubmit}
        className="mt-8 rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-5 shadow-print-soft"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646A63]"
              aria-hidden="true"
            />
            <label htmlFor="tracking-id-input" className="sr-only">
              Tracking ID
            </label>
            <input
              id="tracking-id-input"
              type="text"
              value={inputId}
              onChange={(e) => setInputId(e.target.value)}
              placeholder="Enter Tracking ID (e.g., RG-2026-1001)"
              className="h-11 w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] pl-10 pr-4 font-mono text-sm text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:bg-[#FFFDF9] focus:outline-none focus:ring-1 focus:ring-[#184D47]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-[#1C1F1D] bg-[#184D47] px-6 text-sm font-semibold text-[#FFFDF9] cursor-pointer shadow-[2px_2px_0_0_#C4512D] hover:bg-[#123B36] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Searching...
              </>
            ) : (
              'Track Status'
            )}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-[#EBE4D6]">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#646A63] mr-1">
            Sample Dockets:
          </span>
          {DEMO_SAMPLE_IDS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setInputId(sample.id);
                runLookup(sample.id);
              }}
              className="rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-2.5 py-1 text-xs font-mono text-[#184D47] cursor-pointer hover:border-[#184D47] hover:bg-[#E4EEE9] transition-colors whitespace-nowrap"
            >
              {sample.id} · {sample.label}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-sm border border-[#DFB2B7] bg-[#F8E5E7] p-4 text-sm text-[#7A1B24]"
        >
          <AlertCircle className="h-5 w-5 text-[#9F2430] shrink-0 mt-0.5" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {!loading && !record && !error && (
        <div className="mt-8 rounded-sm border-2 border-dashed border-[#B9AE9A] bg-[#FAF7F0] p-12 text-center">
          <Search className="mx-auto h-7 w-7 text-[#184D47]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-xl font-semibold text-[#1C1F1D]">
            Ready to inspect a grievance record
          </h2>
          <p className="mt-1 text-sm text-[#555B54]">
            Enter a tracking ID above or pick a sample docket to view its live database file.
          </p>
        </div>
      )}

      {record && (
        <div className="mt-8 space-y-6">
          {/* Primary summary card */}
          <div className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] overflow-hidden shadow-print-soft">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className={record.imageUrl ? 'p-6 lg:col-span-8' : 'p-6 lg:col-span-12'}>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#555B54]">
                  <span className="rounded-sm bg-[#E4EEE9] border border-[#B3CFC6] px-2 py-0.5 font-semibold text-[#184D47] tabular-nums">
                    {record.trackingId}
                  </span>
                  <span>{record.category}</span>
                  {record.isDemo && (
                    <span className="rounded-sm bg-[#F6EFE0] border border-[#DECFA8] px-2 py-0.5 font-semibold text-[#8C5B0F]">
                      Demo Data
                    </span>
                  )}
                </div>

                <h2 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-[#1C1F1D] text-balance">
                  {record.title}
                </h2>
                <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#3A3F3B]">
                  {record.description}
                </p>

                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#D6CEBE] pt-5 sm:grid-cols-4">
                  <div>
                    <p className="font-mono text-[11px] uppercase text-[#555B54]">Department</p>
                    <p className="mt-1 text-sm font-bold text-[#1C1F1D] flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-[#184D47] shrink-0" aria-hidden="true" />
                      <span>{record.department.shortName}</span>
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] uppercase text-[#555B54]">Priority</p>
                    <span className={`mt-1 inline-flex rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${priorityBadgeClass(record.priority)}`}>
                      {record.priority}
                    </span>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] uppercase text-[#555B54]">Status</p>
                    <span className={`mt-1 inline-flex rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusBadgeClass(record.status)}`}>
                      {record.status}
                    </span>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] uppercase text-[#555B54]">Filed On</p>
                    <p className="mt-1 text-xs font-mono text-[#3A3F3B] tabular-nums flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#646A63] shrink-0" aria-hidden="true" />
                      <span>{formatDateTime(record.createdAt)}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-[#555B54]">
                  <MapPin className="h-3.5 w-3.5 text-[#C4512D] shrink-0" aria-hidden="true" />
                  <span>
                    {record.locality}, {record.cityOrVillage}, {record.district}, {record.state}
                  </span>
                </div>
              </div>

              {record.imageUrl && (
                <div className="border-t-2 border-[#1C1F1D] lg:border-t-0 lg:border-l-2 lg:col-span-4 bg-[#EBE4D6] p-3 flex items-center">
                  <SafeImage
                    src={record.imageUrl}
                    alt={`Inspection photo for ${record.title}`}
                    className="h-56 w-full object-cover border border-[#1C1F1D] lg:h-full"
                    fallbackLabel="Inspection Photo Unavailable"
                  />
                </div>
              )}
            </div>
          </div>

          {record.issueDna && (
            <IssueDnaPanel dna={record.issueDna} isDemo={record.isDemo} />
          )}

          {record.statusHistory && (
            <StatusTimeline history={record.statusHistory} currentStatus={record.status} />
          )}
        </div>
      )}
    </div>
  );
}
