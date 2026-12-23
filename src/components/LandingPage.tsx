import {
  ArrowRight,
  Building2,
  ClipboardList,
  Fingerprint,
  Route,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ComplaintPublicRecord, Department, PublicOverviewStats } from '../types';
import { fetchDepartments, fetchOverview, fetchPublicComplaints } from '../lib/api';
import { formatDateShort, priorityBadgeClass, statusBadgeClass } from '../lib/format';
import { BrandCrest, type AppRoute } from './Navbar';
import { SafeImage } from './SafeImage';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  onTrackId: (trackingId: string) => void;
  onOpenDocs: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_civic_infrastructure_1797963936227.jpg';

const WORKFLOW_STEPS = [
  {
    num: '01',
    tag: 'Intake',
    title: 'Submit Citizen Grievance',
    body: 'Residents report road hazards, water outages, waste buildup, drainage issues, or dark streetlights with optional inspection photos.',
    accent: 'border-t-[#184D47]',
  },
  {
    num: '02',
    tag: 'Profile',
    title: 'AI Issue DNA Generation',
    body: 'Our server-side Gemini engine extracts keywords, problem indicators, affected infrastructure, priority level, and an objective summary.',
    accent: 'border-t-[#C4512D]',
  },
  {
    num: '03',
    tag: 'Dispatch',
    title: 'Validated Smart Routing',
    body: 'Each grievance is mapped to a verified municipal department with an explicit written rationale explaining why that unit owns resolution.',
    accent: 'border-t-[#9C6512]',
  },
  {
    num: '04',
    tag: 'Audit',
    title: 'End-to-End Tracking',
    body: 'Citizens receive a unique tracking ID to follow every status transition, while department admins monitor workloads and resolve queues.',
    accent: 'border-t-[#255A6B]',
  },
];

export function LandingPage({ onNavigate, onTrackId, onOpenDocs }: LandingPageProps) {
  const [overview, setOverview] = useState<PublicOverviewStats | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [recent, setRecent] = useState<ComplaintPublicRecord[]>([]);
  const [quickTrack, setQuickTrack] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchOverview(),
      fetchDepartments(),
      fetchPublicComplaints({ limit: 5 }),
    ])
      .then(([ov, deptRes, compRes]) => {
        if (!active) return;
        setOverview(ov);
        setDepartments(deptRes.departments);
        setRecent(compRes.complaints);
      })
      .catch((err) => {
        console.error('Failed to load landing data:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTrack.trim()) {
      onNavigate('track');
      return;
    }
    onTrackId(quickTrack.trim());
  };

  return (
    <div className="bg-[#F5F1E8] text-[#1C1F1D]">
      {/* Hero section with survey-grid paper background */}
      <section className="bg-civic-grid border-b border-[#D6CEBE]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="flex flex-col justify-between gap-8 lg:col-span-6">
              <div>
                <div className="inline-flex items-center gap-2 rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] px-3 py-1 text-xs font-mono uppercase tracking-wider text-[#184D47]">
                  <span className="h-2 w-2 rounded-full bg-[#C4512D]" aria-hidden="true" />
                  Public Infrastructure Registry · Est. 2026
                </div>

                <h1
                  className="mt-5 font-display font-bold tracking-tight text-[#1C1F1D] text-balance"
                  style={{ fontSize: 'clamp(2.45rem, 4.4vw, 3.85rem)', lineHeight: 1.06 }}
                >
                  Connecting every issue to the{' '}
                  <span className="italic font-semibold text-[#184D47] underline decoration-[#C4512D] decoration-[4px] underline-offset-[6px]">
                    right solution
                  </span>
                  .
                </h1>

                <p className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-[#3A3F3B]">
                  ResolveGrid reads citizen infrastructure complaints, files a structured Issue DNA
                  dossier, assigns urgency, and routes every case straight to the accountable
                  municipal department with an open audit trail.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('submit')}
                    className="inline-flex h-12 items-center gap-2 rounded-sm border border-[#1C1F1D] bg-[#184D47] px-6 text-sm font-semibold text-[#FFFDF9] cursor-pointer shadow-print-clay hover:bg-[#123B36] hover:-translate-y-0.5 active:translate-y-0 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#184D47] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8]"
                  >
                    Submit Complaint
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('track')}
                    className="inline-flex h-12 items-center gap-2 rounded-sm border border-[#1C1F1D] bg-[#FFFDF9] px-6 text-sm font-semibold text-[#1C1F1D] cursor-pointer shadow-print-soft hover:bg-[#EBE4D6] hover:-translate-y-0.5 active:translate-y-0 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#184D47]"
                  >
                    Track Complaint
                  </button>
                </div>
              </div>

              {/* Direct docket lookup */}
              <form
                onSubmit={handleQuickTrack}
                className="rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] p-3 shadow-print-soft"
              >
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54] mb-2">
                  Quick Docket Lookup
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label htmlFor="quick-track-input" className="sr-only">
                    Enter tracking ID
                  </label>
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646A63]"
                      aria-hidden="true"
                    />
                    <input
                      id="quick-track-input"
                      type="text"
                      value={quickTrack}
                      onChange={(e) => setQuickTrack(e.target.value)}
                      placeholder="e.g. RG-2026-1001"
                      className="h-10 w-full rounded-sm border border-[#D6CEBE] bg-[#FAF7F0] pl-9 pr-3 font-mono text-sm text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:bg-[#FFFDF9] focus:outline-none focus:ring-1 focus:ring-[#184D47]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 rounded-sm border border-[#1C1F1D] bg-[#EBE4D6] px-4 text-sm font-semibold text-[#1C1F1D] cursor-pointer hover:bg-[#184D47] hover:text-[#FFFDF9] transition-colors whitespace-nowrap shrink-0"
                  >
                    Check Status
                  </button>
                </div>
              </form>
            </div>

            {/* Framed editorial field postcard */}
            <div className="lg:col-span-6 relative">
              <div className="relative rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-3 shadow-[8px_8px_0_0_#184D47]">
                <div className="relative h-[300px] sm:h-[360px] overflow-hidden border border-[#D6CEBE] bg-[#EBE4D6]">
                  <SafeImage
                    src={HERO_IMAGE}
                    alt="Modern municipal civic center and illuminated urban road corridor at dusk"
                    className="h-full w-full object-cover"
                    fallbackLabel="ResolveGrid Civic Infrastructure"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C1F1D]/75 via-[#1C1F1D]/15 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <span className="inline-block rounded-sm bg-[#C4512D] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#FFFDF9]">
                      Live Registry
                    </span>
                    <p className="mt-2 text-sm font-medium text-[#FAF7F0] max-w-md leading-snug">
                      {departments.length || 6} connected municipal departments with verified SLA
                      response windows and permanent public case timelines.
                    </p>
                  </div>
                </div>

                {/* Caption strip under photo */}
                <div className="mt-3 flex items-center justify-between gap-4 border-t border-[#D6CEBE] pt-2.5 px-1 text-[11px] font-mono text-[#555B54]">
                  <span>FIG. 01 — URBAN SERVICE CORRIDOR</span>
                  <span>GEMINI TRIAGE · SQLITE LEDGER</span>
                </div>

                {/* Rotated municipal stamp seal */}
                <div
                  aria-hidden="true"
                  className="civic-stamp pointer-events-none hidden sm:flex absolute -top-4 -right-3 flex-col items-center px-3 py-1.5 font-mono text-[10px] font-semibold uppercase leading-tight shadow-sm"
                >
                  <span>Municipal</span>
                  <span className="border-t border-[#C4512D]/60 mt-0.5 pt-0.5">Docket Open</span>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column live KPI ledger strip */}
          <div className="mt-14 grid grid-cols-2 rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] divide-x divide-y lg:divide-y-0 divide-[#D6CEBE] shadow-print-soft lg:grid-cols-4">
            <div className="p-5 sm:p-6">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">
                In Registry
              </p>
              <p className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#1C1F1D] tabular-nums">
                {loading ? '—' : overview?.totalComplaints ?? 0}
              </p>
              <p className="mt-1 text-xs text-[#646A63] tabular-nums">
                {overview ? `${overview.liveCount} citizen · ${overview.demoCount} demo` : 'Database total'}
              </p>
            </div>
            <div className="p-5 sm:p-6 bg-[#FAF7F0]/60">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">
                Active In Progress
              </p>
              <p className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#C4512D] tabular-nums">
                {loading ? '—' : overview?.inProgressComplaints ?? 0}
              </p>
              <p className="mt-1 text-xs text-[#646A63]">Assigned to field crews</p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">
                Resolved Cases
              </p>
              <p className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#184D47] tabular-nums">
                {loading ? '—' : overview?.resolvedComplaints ?? 0}
              </p>
              <p className="mt-1 text-xs text-[#646A63]">Closed with audit note</p>
            </div>
            <div className="p-5 sm:p-6 bg-[#FAF7F0]/60">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">
                Connected Units
              </p>
              <p className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#1C1F1D] tabular-nums">
                {loading ? '—' : overview?.departmentsCount ?? 6}
              </p>
              <p className="mt-1 text-xs text-[#646A63]">Validated routing desks</p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — 4 numbered docket cards */}
      <section className="bg-paper-dots border-b border-[#D6CEBE]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#C4512D] font-semibold">
                Case Lifecycle
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1F1D] text-balance">
                How every grievance moves through the desk
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#555B54] leading-relaxed">
              Four verifiable stages replace manual sorting with structured triage and transparent accountability.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.num}
                className={`rounded-sm border border-[#B9AE9A] border-t-4 ${step.accent} bg-[#FFFDF9] p-6 shadow-print-soft flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-center justify-between border-b border-[#EBE4D6] pb-3">
                    <span className="font-mono text-sm font-semibold text-[#184D47] tabular-nums">
                      STEP {step.num}
                    </span>
                    <span className="rounded-sm bg-[#EBE4D6] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#3A3F3B]">
                      {step.tag}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-xl font-semibold text-[#1C1F1D]">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#555B54]">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Features — editorial contrast blocks */}
      <section className="bg-[#F5F1E8] border-b border-[#D6CEBE]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#184D47] font-semibold">
                Platform Architecture
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1F1D] text-balance">
                Built for clarity and public accountability
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#184D47] hover:text-[#C4512D] cursor-pointer whitespace-nowrap shrink-0 underline decoration-[#B9AE9A] underline-offset-4 transition-colors"
            >
              Open Admin Console
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* High-contrast Deep Pine Anchor Card */}
            <div className="bg-pine-hatch rounded-sm border-2 border-[#1C1F1D] p-7 text-[#FAF7F0] shadow-[5px_5px_0_0_#C4512D] lg:col-span-2 flex flex-col justify-between gap-6">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-[#C4512D] text-[#FFFDF9]">
                  <Fingerprint className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold text-[#FFFDF9]">
                  Structured Issue DNA Profiling
                </h3>
                <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#DDE7E2] max-w-2xl">
                  Every submission is filed as a permanent Issue DNA dossier containing its unique
                  identity code, observable problem indicators, affected civic asset, priority
                  level, recommended SLA window, and extracted keywords. Attached inspection photos
                  are reviewed alongside your written report.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[#FAF7F0]/20 pt-4 font-mono text-[11px] uppercase tracking-wider text-[#E4EEE9]">
                <span className="rounded-sm bg-[#123B36] px-2.5 py-1 border border-[#FAF7F0]/15">
                  Identity Code
                </span>
                <span className="rounded-sm bg-[#123B36] px-2.5 py-1 border border-[#FAF7F0]/15">
                  Photo Inspection
                </span>
                <span className="rounded-sm bg-[#123B36] px-2.5 py-1 border border-[#FAF7F0]/15">
                  Severity Scoring
                </span>
              </div>
            </div>

            <div className="rounded-sm border border-[#1C1F1D] bg-[#FFFDF9] p-6 shadow-print-soft flex flex-col justify-between gap-6">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-[#F7E9E2] border border-[#E3BEAE] text-[#A63F20]">
                  <Route className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-[#1C1F1D]">
                  Explainable Smart Routing
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#555B54]">
                  AI department choices are verified against the active registry before dispatch,
                  recording a plain-language justification for why each unit received the case.
                </p>
              </div>
              <p className="border-t border-[#EBE4D6] pt-3 font-mono text-[11px] uppercase tracking-wider text-[#646A63]">
                Reassignable with audit trail
              </p>
            </div>

            <div className="rounded-sm border border-[#1C1F1D] bg-[#FFFDF9] p-6 shadow-print-soft flex flex-col justify-between gap-6">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-[#E4EEE9] border border-[#B3CFC6] text-[#184D47]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-[#1C1F1D]">
                  Role-Protected Oversight
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#555B54]">
                  Citizen phone numbers and emails remain restricted to signed-in administrators,
                  while public tracking shares only operational status and Issue DNA.
                </p>
              </div>
              <p className="border-t border-[#EBE4D6] pt-3 font-mono text-[11px] uppercase tracking-wider text-[#646A63]">
                scrypt hashes · bearer sessions
              </p>
            </div>

            <div className="rounded-sm border border-[#1C1F1D] bg-[#FAF7F0] p-6 shadow-print-soft lg:col-span-2 flex flex-col justify-between gap-6">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-[#F6EFE0] border border-[#DECFA8] text-[#9C6512]">
                  <ClipboardList className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-[#1C1F1D]">
                  Verified Municipal Department Directory
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#555B54] max-w-2xl">
                  Direct routing covers six core infrastructure agencies with defined SLA windows
                  and live queue totals.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 border-t border-[#D6CEBE] pt-4 sm:grid-cols-2 lg:grid-cols-3">
                {departments.map((dept) => (
                  <div
                    key={dept.code}
                    className="rounded-sm border border-[#D6CEBE] bg-[#FFFDF9] px-3.5 py-2.5 min-w-0"
                  >
                    <p className="text-sm font-semibold text-[#1C1F1D] truncate">{dept.shortName}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#646A63] tabular-nums">
                      SLA {dept.slaHours}h · {dept.complaintCount ?? 0} filed
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Sample / Recent Complaints Ledger Table */}
      <section className="bg-[#FAF7F0] border-b-2 border-[#1C1F1D]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#C4512D] font-semibold">
                Public Ledger
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#1C1F1D]">
                Recent grievance records
              </h2>
              <p className="mt-2 text-sm text-[#555B54]">
                Click any row to open its full Issue DNA dossier and timeline. Seeded examples are marked Demo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#184D47] hover:text-[#C4512D] cursor-pointer whitespace-nowrap shrink-0 underline decoration-[#B9AE9A] underline-offset-4"
            >
              Open Tracker
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-8 overflow-x-auto rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] shadow-print-soft">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b-2 border-[#1C1F1D] bg-[#EBE4D6] font-mono text-[11px] uppercase tracking-wider text-[#3A3F3B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tracking ID</th>
                  <th className="px-4 py-3 font-semibold">Grievance</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Filed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEBE]">
                {loading && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#555B54]">
                      Loading recent records...
                    </td>
                  </tr>
                )}
                {!loading && recent.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#555B54]">
                      No grievances found yet. Submit the first complaint to populate the registry.
                    </td>
                  </tr>
                )}
                {!loading &&
                  recent.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => onTrackId(item.trackingId)}
                      className="cursor-pointer hover:bg-[#F5F1E8] transition-colors"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#184D47] whitespace-nowrap tabular-nums">
                        {item.trackingId}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#1C1F1D] line-clamp-1">{item.title}</p>
                        <p className="mt-0.5 text-xs text-[#646A63]">
                          {item.category} · {item.cityOrVillage}
                          {item.isDemo ? ' · Demo' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-[#3A3F3B] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-[#184D47] shrink-0" aria-hidden="true" />
                          {item.department.shortName}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${priorityBadgeClass(item.priority)}`}>
                          {item.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusBadgeClass(item.status)}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-[#555B54] whitespace-nowrap tabular-nums">
                        {formatDateShort(item.createdAt)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Editorial footer */}
      <footer className="bg-[#184D47] text-[#F5F1E8]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BrandCrest className="h-9 w-9 shrink-0 ring-1 ring-[#F5F1E8]/30 rounded-sm" />
            <div>
              <p className="font-display text-base font-bold text-[#FFFDF9]">ResolveGrid</p>
              <p className="mt-0.5 text-xs text-[#CFE0D8]">
                Municipal Grievance Registry &amp; Department Routing Desk
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6 font-mono text-xs uppercase tracking-wider text-[#DDE7E2]">
            <button type="button" onClick={() => onNavigate('submit')} className="hover:text-[#FFFDF9] cursor-pointer underline-offset-4 hover:underline">
              Submit
            </button>
            <button type="button" onClick={() => onNavigate('track')} className="hover:text-[#FFFDF9] cursor-pointer underline-offset-4 hover:underline">
              Track
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#FFFDF9] cursor-pointer underline-offset-4 hover:underline">
              Admin
            </button>
            <button type="button" onClick={onOpenDocs} className="hover:text-[#FFFDF9] cursor-pointer underline-offset-4 hover:underline">
              API &amp; Docs
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
