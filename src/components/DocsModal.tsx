import { X } from 'lucide-react';

interface DocsModalProps {
  open: boolean;
  onClose: () => void;
}

const ENDPOINTS = [
  { method: 'POST', path: '/api/complaints', access: 'Public', desc: 'Validate grievance, analyze with Gemini AI, generate Issue DNA, route & store.' },
  { method: 'GET', path: '/api/complaints', access: 'Public', desc: 'List redacted public complaints with optional department/priority/status filters.' },
  { method: 'GET', path: '/api/complaints/:id', access: 'Public / Admin', desc: 'Fetch complaint details (includes citizen contact info for authenticated admins).' },
  { method: 'GET', path: '/api/complaints/track/:tracking_id', access: 'Public', desc: 'Track complaint status, Issue DNA profile, routing decision, and timeline.' },
  { method: 'PUT', path: '/api/complaints/:id/status', access: 'Admin Bearer', desc: 'Update status, optionally reassign department, and append audit history.' },
  { method: 'GET', path: '/api/departments', access: 'Public', desc: 'List connected municipal departments with SLA hours and queue counts.' },
  { method: 'GET', path: '/api/admin/dashboard', access: 'Admin Bearer', desc: 'Return KPI totals, department/category/priority statistics, and recent records.' },
  { method: 'GET', path: '/api/admin/complaints', access: 'Admin Bearer', desc: 'Search and filter full complaint records including citizen details.' },
];

export function DocsModal({ open, onClose }: DocsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1F1D]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="API and Setup Documentation"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-6 sm:p-8 shadow-[6px_6px_0_0_#184D47]">
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#1C1F1D] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#C4512D] font-semibold">
              Technical Reference
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#1C1F1D]">
              Setup, Environment Variables &amp; API
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close documentation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-[#1C1F1D] bg-[#FAF7F0] text-[#1C1F1D] cursor-pointer hover:bg-[#EBE4D6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 space-y-6 text-sm">
          <div>
            <h3 className="font-display text-base font-semibold text-[#1C1F1D]">
              Environment Variables
            </h3>
            <div className="mt-2 divide-y divide-[#D6CEBE] rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 py-2.5">
                <code className="font-mono font-semibold text-[#184D47]">GEMINI_API_KEY</code>
                <span className="text-[#555B54]">Required for server-side Gemini AI complaint analysis &amp; Issue DNA.</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 py-2.5">
                <code className="font-mono font-semibold text-[#184D47]">ADMIN_EMAIL / ADMIN_PASSWORD</code>
                <span className="text-[#555B54]">Optional. If unset, the Admin tab offers one-time initial account setup.</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 py-2.5">
                <code className="font-mono font-semibold text-[#184D47]">DATABASE_PATH</code>
                <span className="text-[#555B54]">Optional SQLite file path (defaults to ./data/resolvegrid.sqlite).</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-[#1C1F1D]">REST API Endpoints</h3>
            <div className="mt-2 overflow-x-auto rounded-sm border border-[#B9AE9A] bg-[#FFFDF9]">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="border-b border-[#B9AE9A] bg-[#EBE4D6] font-mono text-[11px] uppercase text-[#3A3F3B]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Method</th>
                    <th className="px-3 py-2 font-semibold">Endpoint</th>
                    <th className="px-3 py-2 font-semibold">Auth</th>
                    <th className="px-3 py-2 font-semibold">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DACB]">
                  {ENDPOINTS.map((ep) => (
                    <tr key={`${ep.method}-${ep.path}`}>
                      <td className="px-3 py-2 font-mono font-semibold text-[#A63F20] whitespace-nowrap">{ep.method}</td>
                      <td className="px-3 py-2 font-mono text-[#184D47] whitespace-nowrap">{ep.path}</td>
                      <td className="px-3 py-2 text-[#555B54] whitespace-nowrap">{ep.access}</td>
                      <td className="px-3 py-2 text-[#3A3F3B]">{ep.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-[#1C1F1D]">
              Persistent Storage Schema
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#555B54]">
              Data persists in a server-side SQLite database with normalized tables for{' '}
              <code className="font-mono text-[#184D47]">citizens</code>,{' '}
              <code className="font-mono text-[#184D47]">departments</code>,{' '}
              <code className="font-mono text-[#184D47]">complaints</code>,{' '}
              <code className="font-mono text-[#184D47]">issue_dna</code>,{' '}
              <code className="font-mono text-[#184D47]">complaint_status_history</code>,{' '}
              <code className="font-mono text-[#184D47]">admin_users</code>, and{' '}
              <code className="font-mono text-[#184D47]">admin_sessions</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
