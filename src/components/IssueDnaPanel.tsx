import {
  AlertTriangle,
  Building2,
  ClipboardCheck,
  Clock,
  Fingerprint,
  Layers,
  MapPin,
  Route,
  Wrench,
} from 'lucide-react';
import type { IssueDNA } from '../types';
import { formatDateTime, priorityBadgeClass, priorityTextClass } from '../lib/format';

interface IssueDnaPanelProps {
  dna: IssueDNA;
  isDemo?: boolean;
  compact?: boolean;
}

export function IssueDnaPanel({ dna, isDemo = false, compact = false }: IssueDnaPanelProps) {
  return (
    <section
      aria-label="Issue DNA Profile"
      className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] overflow-hidden shadow-print-soft"
    >
      {/* Dossier header strip */}
      <div className="bg-pine-hatch text-[#FAF7F0] flex flex-col gap-3 border-b-2 border-[#1C1F1D] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#CFE0D8]">
            <Fingerprint className="h-4 w-4 text-[#F3B198] shrink-0" aria-hidden="true" />
            <span>Issue DNA Dossier</span>
            <span aria-hidden="true">·</span>
            <span className="rounded-sm bg-[#123B36] border border-[#FAF7F0]/20 px-2 py-0.5 text-[#FFFDF9] tabular-nums">
              {dna.dnaCode}
            </span>
          </div>
          <h3 className="mt-1.5 font-display text-xl font-semibold text-[#FFFDF9] text-balance">
            {dna.issueIdentity}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className={`inline-flex rounded-sm border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${priorityBadgeClass(dna.urgencyLevel)}`}>
            {dna.urgencyLevel} Priority
          </span>
          <span className="rounded-sm border border-[#FAF7F0]/25 bg-[#123B36] px-2.5 py-0.5 font-mono text-[11px] text-[#DDE7E2]">
            {isDemo || dna.generatedBy === 'demonstration-seed'
              ? 'Demo Profile'
              : 'Gemini AI'}
          </span>
        </div>
      </div>

      {/* Summary statement */}
      <div className="border-b border-[#D6CEBE] bg-[#FAF7F0] px-5 py-4">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54] mb-1.5">
          Executive Summary
        </p>
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#1C1F1D] max-w-4xl">{dna.summary}</p>
      </div>

      {/* Core DNA matrix */}
      <div
        className={`grid grid-cols-1 divide-y divide-[#D6CEBE] sm:grid-cols-2 sm:divide-y-0 ${
          compact ? 'lg:grid-cols-2' : 'lg:grid-cols-4'
        }`}
      >
        <div className="p-5 sm:border-r sm:border-b lg:border-b-0 border-[#D6CEBE]">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#555B54]">
            <Layers className="h-3.5 w-3.5 text-[#184D47]" aria-hidden="true" />
            <span>Category</span>
          </div>
          <p className="mt-2 text-sm font-bold text-[#1C1F1D]">{dna.category}</p>
          <p className="mt-1 text-xs text-[#646A63]">{dna.affectedPublicService}</p>
        </div>

        <div className="p-5 lg:border-r sm:border-b lg:border-b-0 border-[#D6CEBE]">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#555B54]">
            <Wrench className="h-3.5 w-3.5 text-[#C4512D]" aria-hidden="true" />
            <span>Infrastructure</span>
          </div>
          <p className="mt-2 text-sm font-bold text-[#1C1F1D]">{dna.affectedInfrastructure}</p>
          <p className="mt-1 text-xs text-[#646A63]">Target service asset</p>
        </div>

        <div className="p-5 sm:border-r border-[#D6CEBE]">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#555B54]">
            <MapPin className="h-3.5 w-3.5 text-[#184D47]" aria-hidden="true" />
            <span>Jurisdiction</span>
          </div>
          <p className="mt-2 text-sm font-bold text-[#1C1F1D]">{dna.locationSummary}</p>
          <p className="mt-1 text-xs text-[#646A63]">Reported location</p>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#555B54]">
            <Clock className="h-3.5 w-3.5 text-[#9C6512]" aria-hidden="true" />
            <span>Urgency &amp; SLA</span>
          </div>
          <p className={`mt-2 text-sm font-bold ${priorityTextClass(dna.urgencyLevel)}`}>
            {dna.urgencyLevel}
          </p>
          <p className="mt-1 text-xs text-[#646A63] tabular-nums">{dna.responseWindow}</p>
        </div>
      </div>

      {/* Problem indicators & Smart Routing */}
      <div className="grid grid-cols-1 border-t border-[#D6CEBE] lg:grid-cols-2">
        <div className="p-5 border-b border-[#D6CEBE] lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#555B54] mb-3">
            <AlertTriangle className="h-3.5 w-3.5 text-[#C4512D]" aria-hidden="true" />
            <span>Problem Indicators</span>
          </div>
          {dna.problemIndicators.length > 0 ? (
            <ul className="space-y-2.5">
              {dna.problemIndicators.map((indicator, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-[#1C1F1D]">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#F7E9E2] border border-[#E3BEAE] font-mono text-[11px] font-semibold text-[#A63F20] tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="leading-snug">{indicator}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[#646A63]">No problem indicators recorded.</p>
          )}

          {dna.keywords.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[#EBE4D6]">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54] mb-2">
                Extracted Keywords
              </p>
              <div className="flex flex-wrap gap-1.5">
                {dna.keywords.map((kw, i) => (
                  <span
                    key={`${kw}-${i}`}
                    className="rounded-sm border border-[#D6CEBE] bg-[#F5F1E8] px-2 py-0.5 font-mono text-[11px] text-[#3A3F3B]"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-5 flex flex-col justify-between gap-5 bg-[#FAF7F0]/50">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#555B54] mb-2">
              <Route className="h-3.5 w-3.5 text-[#184D47]" aria-hidden="true" />
              <span>Routing Decision Memo</span>
            </div>
            <div className="flex items-center gap-2 text-base font-bold text-[#1C1F1D]">
              <Building2 className="h-4 w-4 text-[#184D47] shrink-0" aria-hidden="true" />
              <span>{dna.responsibleDepartment}</span>
            </div>
            <p className="mt-1 inline-block rounded-sm bg-[#E4EEE9] border border-[#B3CFC6] px-2 py-0.5 font-mono text-[11px] font-medium text-[#184D47]">
              DEPT: {dna.departmentCode}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#3A3F3B]">
              {dna.routingRationale}
            </p>
          </div>

          <div className="rounded-sm border border-[#D6CEBE] bg-[#FFFDF9] p-4">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#184D47] mb-1.5">
              <ClipboardCheck className="h-3.5 w-3.5 text-[#184D47]" aria-hidden="true" />
              <span>Suggested Field Action</span>
            </div>
            <p className="text-sm leading-relaxed text-[#1C1F1D]">{dna.suggestedAction}</p>
            <p className="mt-3 font-mono text-[11px] text-[#646A63] tabular-nums">
              Recorded {formatDateTime(dna.createdAt)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
