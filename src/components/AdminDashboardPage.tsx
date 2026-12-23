import {
  AlertCircle,
  BarChart3,
  ClipboardList,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AdminAuthStatus,
  AdminDashboardStats,
  ComplaintAdminRecord,
  ComplaintStatus,
  Department,
  DepartmentCode,
} from '../types';
import {
  ApiError,
  bootstrapAdmin,
  deleteAdminComplaint,
  fetchAdminAuthStatus,
  fetchAdminComplaints,
  fetchAdminDashboard,
  fetchDepartments,
  loginAdmin,
  logoutAdmin,
  updateComplaintStatus,
} from '../lib/api';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  formatDateShort,
  formatDateTime,
  priorityBadgeClass,
  statusBadgeClass,
  statusTextClass,
} from '../lib/format';
import { IssueDnaPanel } from './IssueDnaPanel';
import { SafeImage } from './SafeImage';
import { StatusTimeline } from './StatusTimeline';

interface AdminDashboardPageProps {
  adminToken: string | null;
  onTokenChange: (token: string | null) => void;
}

const PRIORITY_COLORS: Record<string, string> = {
  Critical: '#9F2430',
  High: '#C4512D',
  Medium: '#B37417',
  Low: '#6E746C',
};

export function AdminDashboardPage({ adminToken, onTokenChange }: AdminDashboardPageProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Auth form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<'analytics' | 'complaints'>('analytics');
  const [dashboard, setDashboard] = useState<AdminDashboardStats | null>(null);
  const [complaints, setComplaints] = useState<ComplaintAdminRecord[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Inspector & Status Update
  const [selectedComplaint, setSelectedComplaint] = useState<ComplaintAdminRecord | null>(null);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('Submitted');
  const [editDept, setEditDept] = useState<DepartmentCode>('PUBLIC_ADMIN');
  const [editNote, setEditNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Verify auth status on mount or token change
  useEffect(() => {
    let active = true;
    setAuthLoading(true);
    fetchAdminAuthStatus(adminToken)
      .then((status) => {
        if (!active) return;
        setAuthStatus(status);
        if (adminToken && !status.authenticated) {
          onTokenChange(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(err instanceof Error ? err.message : 'Unable to check auth status.');
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adminToken, onTokenChange]);

  const loadAdminData = useCallback(
    async (token: string) => {
      setDataLoading(true);
      setDataError(null);
      try {
        const [dashRes, compRes, deptRes] = await Promise.all([
          fetchAdminDashboard(token),
          fetchAdminComplaints(token, {
            search: searchQuery || undefined,
            category: filterCategory || undefined,
            priority: filterPriority || undefined,
            department: filterDepartment || undefined,
            status: filterStatus || undefined,
          }),
          fetchDepartments(),
        ]);
        setDashboard(dashRes);
        setComplaints(compRes.complaints);
        setDepartments(deptRes.departments);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onTokenChange(null);
          return;
        }
        setDataError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
      } finally {
        setDataLoading(false);
      }
    },
    [filterCategory, filterDepartment, filterPriority, filterStatus, onTokenChange, searchQuery],
  );

  useEffect(() => {
    if (authStatus?.authenticated && adminToken) {
      loadAdminData(adminToken);
    }
  }, [authStatus?.authenticated, adminToken, loadAdminData]);

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    dashboard?.byCategory.forEach((c) => set.add(c.category));
    complaints.forEach((c) => set.add(c.category));
    return Array.from(set).sort();
  }, [complaints, dashboard]);

  const openInspector = (complaint: ComplaintAdminRecord) => {
    setSelectedComplaint(complaint);
    setEditStatus(complaint.status);
    setEditDept(complaint.department.code);
    setEditNote('');
    setUpdateMessage(null);
    setUpdateError(null);
    setConfirmDeleteId(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = authStatus?.needsBootstrap
        ? await bootstrapAdmin({ fullName: fullName.trim(), email: email.trim(), password })
        : await loginAdmin({ email: email.trim(), password });

      onTokenChange(res.token);
      setAuthStatus({
        needsBootstrap: false,
        envManaged: res.admin.source === 'env',
        authenticated: true,
        admin: res.admin,
      });
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      try {
        await logoutAdmin(adminToken);
      } catch {
        // Ignore network error on logout
      }
    }
    onTokenChange(null);
    setSelectedComplaint(null);
    setDashboard(null);
    setComplaints([]);
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !selectedComplaint) return;

    setUpdatingStatus(true);
    setUpdateMessage(null);
    setUpdateError(null);
    try {
      const res = await updateComplaintStatus(adminToken, selectedComplaint.id, {
        status: editStatus,
        note: editNote.trim() || undefined,
        departmentCode: editDept,
      });
      setSelectedComplaint(res.complaint);
      setEditNote('');
      setUpdateMessage('Complaint status saved and audit timeline updated.');
      await loadAdminData(adminToken);
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!adminToken) return;
    try {
      await deleteAdminComplaint(adminToken, id);
      setSelectedComplaint(null);
      setConfirmDeleteId(null);
      await loadAdminData(adminToken);
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Failed to delete complaint.');
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#184D47]" aria-hidden="true" />
        <p className="mt-3 text-sm text-[#555B54]">Verifying administrator access...</p>
      </div>
    );
  }

  // Unauthenticated Login / First-Run Setup Form
  if (!authStatus?.authenticated || !adminToken) {
    const isBootstrap = Boolean(authStatus?.needsBootstrap);
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6 lg:py-20">
        <div className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-6 sm:p-8 shadow-print">
          <div className="inline-flex items-center gap-2 rounded-sm bg-[#E4EEE9] border border-[#B3CFC6] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#184D47]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isBootstrap ? 'First-Run Setup' : 'Admin Desk'}</span>
          </div>
          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-[#1C1F1D]">
            {isBootstrap ? 'Create administrator account' : 'Sign in to ResolveGrid Admin'}
          </h1>
          <p className="mt-2 text-sm text-[#555B54] leading-relaxed">
            {isBootstrap
              ? 'No administrator account exists yet. Create the initial super-admin account (hashed with scrypt) to protect the console.'
              : 'Access department workloads, citizen contact records, Issue DNA dossiers, and status management.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-sm border border-[#DFB2B7] bg-[#F8E5E7] p-3 text-xs text-[#7A1B24]"
            >
              <AlertCircle className="h-4 w-4 text-[#9F2430] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            {isBootstrap && (
              <div>
                <label htmlFor="admin-name" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                  Full name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="District Civic Commissioner"
                  className="h-10 w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-3 text-sm text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:bg-[#FFFDF9] focus:outline-none focus:ring-1 focus:ring-[#184D47]"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                Administrator email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@resolvegrid.gov"
                className="h-10 w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-3 text-sm text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:bg-[#FFFDF9] focus:outline-none focus:ring-1 focus:ring-[#184D47]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-[#3A3F3B] mb-1.5">
                {isBootstrap ? 'Choose password (min 8 chars)' : 'Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={isBootstrap ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-10 w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-3 text-sm text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:bg-[#FFFDF9] focus:outline-none focus:ring-1 focus:ring-[#184D47]"
              />
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-sm border border-[#1C1F1D] bg-[#184D47] px-4 text-sm font-semibold text-[#FFFDF9] cursor-pointer shadow-[2px_2px_0_0_#C4512D] hover:bg-[#123B36] disabled:opacity-60 transition-colors"
            >
              {authSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {isBootstrap ? 'Creating account...' : 'Signing in...'}
                </>
              ) : isBootstrap ? (
                'Create Admin Account'
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          {authStatus?.envManaged && (
            <p className="mt-4 font-mono text-[11px] text-[#646A63]">
              Credentials managed via ADMIN_EMAIL / ADMIN_PASSWORD environment variables.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header row */}
      <div className="flex flex-col gap-4 border-b-2 border-[#1C1F1D] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#C4512D] font-semibold">
            Operations Console · {authStatus.admin?.fullName || authStatus.admin?.email}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#1C1F1D]">
            Grievance Operations Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-sm border-2 border-[#1C1F1D] bg-[#FAF7F0] p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'analytics'
                  ? 'bg-[#184D47] text-[#FFFDF9]'
                  : 'text-[#555B54] hover:text-[#1C1F1D]'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Analytics
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('complaints')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'complaints'
                  ? 'bg-[#184D47] text-[#FFFDF9]'
                  : 'text-[#555B54] hover:text-[#1C1F1D]'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
              Complaints
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadAdminData(adminToken)}
            disabled={dataLoading}
            aria-label="Refresh dashboard data"
            className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] px-3 text-xs font-semibold text-[#1C1F1D] cursor-pointer hover:bg-[#EBE4D6] transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${dataLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] px-3 text-xs font-semibold text-[#555B54] cursor-pointer hover:text-[#9F2430] hover:border-[#DFB2B7] transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>

      {dataError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2 rounded-sm border border-[#DFB2B7] bg-[#F8E5E7] p-4 text-sm text-[#7A1B24]"
        >
          <AlertCircle className="h-5 w-5 text-[#9F2430] shrink-0" aria-hidden="true" />
          <span>{dataError}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] divide-x divide-y lg:divide-y-0 divide-[#D6CEBE] shadow-print-soft lg:grid-cols-5">
        <div className="p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">Total</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#1C1F1D] tabular-nums">
            {dashboard?.totals.total ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#646A63] tabular-nums">
            {dashboard ? `${dashboard.totals.liveCount} live · ${dashboard.totals.demoCount} demo` : ''}
          </p>
        </div>
        <div className="p-5 bg-[#FAF7F0]/60">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">Pending</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#255A6B] tabular-nums">
            {dashboard?.totals.pending ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#646A63]">Submitted &amp; routed</p>
        </div>
        <div className="p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">In Progress</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#C4512D] tabular-nums">
            {dashboard?.totals.inProgress ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#646A63]">Active field work</p>
        </div>
        <div className="p-5 bg-[#FAF7F0]/60">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">Resolved</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#184D47] tabular-nums">
            {dashboard?.totals.resolved ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#646A63]">Completed cases</p>
        </div>
        <div className="p-5 col-span-2 lg:col-span-1">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">High &amp; Critical</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#9F2430] tabular-nums">
            {(dashboard?.totals.highPriority ?? 0) + (dashboard?.totals.criticalPriority ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#646A63] tabular-nums">
            {dashboard?.totals.criticalPriority ?? 0} critical · {dashboard?.totals.highPriority ?? 0} high
          </p>
        </div>
      </div>

      {activeTab === 'analytics' && dashboard && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Department-wise Chart */}
            <div className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-5 shadow-print-soft lg:col-span-7">
              <div className="mb-4 border-b border-[#EBE4D6] pb-3">
                <h2 className="font-display text-lg font-semibold text-[#1C1F1D]">
                  Department-wise workload
                </h2>
                <p className="text-xs text-[#646A63]">Open vs resolved complaints across connected agencies</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dashboard.byDepartment}
                    margin={{ top: 8, right: 12, left: -12, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#D6CEBE" vertical={false} />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fill: '#555B54', fontSize: 11 }}
                      axisLine={{ stroke: '#B9AE9A' }}
                      tickLine={false}
                      interval={0}
                      angle={-18}
                      textAnchor="end"
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#555B54', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFDF9',
                        border: '1px solid #1C1F1D',
                        borderRadius: '2px',
                        color: '#1C1F1D',
                        fontSize: '12px',
                        boxShadow: '3px 3px 0 0 #D6CEBE',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Bar dataKey="open" name="Open" fill="#C4512D" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#184D47" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Priority Distribution */}
            <div className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-5 shadow-print-soft lg:col-span-5">
              <div className="mb-4 border-b border-[#EBE4D6] pb-3">
                <h2 className="font-display text-lg font-semibold text-[#1C1F1D]">
                  Priority distribution
                </h2>
                <p className="text-xs text-[#646A63]">AI-classified urgency breakdown</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dashboard.byPriority}
                    layout="vertical"
                    margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#D6CEBE" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: '#555B54', fontSize: 11 }}
                      axisLine={{ stroke: '#B9AE9A' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="priority"
                      tick={{ fill: '#1C1F1D', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={65}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFDF9',
                        border: '1px solid #1C1F1D',
                        borderRadius: '2px',
                        color: '#1C1F1D',
                        fontSize: '12px',
                        boxShadow: '3px 3px 0 0 #D6CEBE',
                      }}
                    />
                    <Bar dataKey="count" name="Complaints" radius={[0, 2, 2, 0]}>
                      {dashboard.byPriority.map((entry) => (
                        <Cell
                          key={entry.priority}
                          fill={PRIORITY_COLORS[entry.priority] || '#184D47'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Category stats + Recent */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-5 shadow-print-soft lg:col-span-5">
              <h2 className="font-display text-lg font-semibold text-[#1C1F1D]">
                Category-wise complaints
              </h2>
              <p className="text-xs text-[#646A63] mb-4">Grouped by AI-identified issue category</p>
              <div className="divide-y divide-[#E2DACB]">
                {dashboard.byCategory.map((cat) => (
                  <div key={cat.category} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="text-[#1C1F1D] font-medium truncate pr-4">{cat.category}</span>
                    <span className="rounded-sm bg-[#E4EEE9] border border-[#B3CFC6] px-2 py-0.5 font-mono text-xs font-semibold text-[#184D47] tabular-nums shrink-0">
                      {cat.count}
                    </span>
                  </div>
                ))}
                {dashboard.byCategory.length === 0 && (
                  <p className="py-4 text-sm text-[#646A63]">No categories recorded yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-5 shadow-print-soft lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1C1F1D]">
                    Recent complaints
                  </h2>
                  <p className="text-xs text-[#646A63]">Click any row to inspect Issue DNA and update status</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('complaints')}
                  className="text-xs font-semibold text-[#184D47] hover:text-[#C4512D] underline underline-offset-4 cursor-pointer"
                >
                  View all
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead className="border-b-2 border-[#1C1F1D] font-mono text-[11px] uppercase text-[#3A3F3B]">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">ID</th>
                      <th className="py-2 pr-3 font-semibold">Title</th>
                      <th className="py-2 pr-3 font-semibold">Priority</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 text-right font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DACB]">
                    {dashboard.recentComplaints.map((c) => (
                      <tr
                        key={c.id}
                        onClick={() => openInspector(c)}
                        className="cursor-pointer hover:bg-[#F5F1E8] transition-colors"
                      >
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#184D47] whitespace-nowrap tabular-nums">
                          {c.trackingId}
                        </td>
                        <td className="py-2.5 pr-3 text-[#1C1F1D] font-medium max-w-[240px] truncate">
                          {c.title}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className={`inline-flex rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${priorityBadgeClass(c.priority)}`}>
                            {c.priority}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className={`inline-flex rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${statusBadgeClass(c.status)}`}>
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-mono text-[#555B54] whitespace-nowrap tabular-nums">
                          {formatDateShort(c.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'complaints' && (
        <div className="mt-6 space-y-4">
          {/* Search and Filter bar */}
          <div className="rounded-sm border-2 border-[#1C1F1D] bg-[#FAF7F0] p-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646A63]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, title, locality, citizen..."
                className="h-9 w-full rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] pl-9 pr-3 text-xs text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by department"
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value)}
              className="h-9 rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] px-2.5 text-xs text-[#1C1F1D] focus:border-[#184D47] focus:outline-none"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.shortName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="h-9 rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] px-2.5 text-xs text-[#1C1F1D] focus:border-[#184D47] focus:outline-none"
            >
              <option value="">All Categories</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="h-9 rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] px-2.5 text-xs text-[#1C1F1D] focus:border-[#184D47] focus:outline-none"
            >
              <option value="">All Priorities</option>
              {ALL_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-9 rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] px-2.5 text-xs text-[#1C1F1D] focus:border-[#184D47] focus:outline-none"
            >
              <option value="">All Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Complaints table */}
          <div className="overflow-x-auto rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] shadow-print-soft">
            <table className="w-full min-w-[940px] text-left text-sm">
              <thead className="border-b-2 border-[#1C1F1D] bg-[#EBE4D6] font-mono text-[11px] uppercase tracking-wider text-[#3A3F3B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tracking ID</th>
                  <th className="px-4 py-3 font-semibold">Complaint</th>
                  <th className="px-4 py-3 font-semibold">Citizen</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEBE]">
                {complaints.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => openInspector(item)}
                    className="cursor-pointer hover:bg-[#F5F1E8] transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#184D47] whitespace-nowrap tabular-nums">
                      {item.trackingId}
                    </td>
                    <td className="px-4 py-3 max-w-[300px]">
                      <p className="font-semibold text-[#1C1F1D] truncate">{item.title}</p>
                      <p className="text-xs text-[#646A63] truncate">
                        {item.category} · {item.cityOrVillage}
                        {item.isDemo ? ' · Demo' : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#1C1F1D] whitespace-nowrap">
                      <p className="font-medium">{item.citizen.fullName}</p>
                      <p className="font-mono text-[#646A63]">{item.citizen.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3A3F3B] whitespace-nowrap">
                      {item.department.shortName}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${priorityBadgeClass(item.priority)}`}>
                        {item.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusBadgeClass(item.status)}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#555B54] whitespace-nowrap tabular-nums">
                      {formatDateShort(item.createdAt)}
                    </td>
                  </tr>
                ))}
                {!dataLoading && complaints.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#555B54]">
                      No complaints match your current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inspector Slide-over */}
      {selectedComplaint && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#1C1F1D]/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect complaint ${selectedComplaint.trackingId}`}
        >
          <div className="relative h-full w-full max-w-4xl overflow-y-auto border-l-2 border-[#1C1F1D] bg-[#F5F1E8] p-5 sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b-2 border-[#1C1F1D] pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#555B54]">
                  <span className="rounded-sm bg-[#E4EEE9] border border-[#B3CFC6] px-2 py-0.5 font-semibold text-[#184D47] tabular-nums">
                    {selectedComplaint.trackingId}
                  </span>
                  <span>{selectedComplaint.category}</span>
                  {selectedComplaint.isDemo && (
                    <span className="rounded-sm bg-[#F6EFE0] border border-[#DECFA8] px-2 py-0.5 font-semibold text-[#8C5B0F]">
                      Demo Data
                    </span>
                  )}
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold text-[#1C1F1D] text-balance">
                  {selectedComplaint.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComplaint(null)}
                aria-label="Close inspector"
                className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-[#1C1F1D] bg-[#FFFDF9] text-[#1C1F1D] cursor-pointer hover:bg-[#EBE4D6] shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {/* Citizen & Location info */}
              <div className="grid grid-cols-1 gap-4 rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-5 shadow-print-soft sm:grid-cols-2">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">Citizen Details</p>
                  <p className="mt-1 text-sm font-bold text-[#1C1F1D]">
                    {selectedComplaint.citizen.fullName}
                  </p>
                  <p className="text-xs text-[#3A3F3B]">{selectedComplaint.citizen.email}</p>
                  <p className="text-xs font-mono text-[#555B54]">{selectedComplaint.citizen.phone}</p>
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">Location &amp; Filed</p>
                  <p className="mt-1 text-sm font-medium text-[#1C1F1D]">
                    {selectedComplaint.locality}, {selectedComplaint.cityOrVillage}
                  </p>
                  <p className="text-xs text-[#555B54]">
                    {selectedComplaint.district}, {selectedComplaint.state}
                  </p>
                  <p className="mt-1 text-xs font-mono text-[#646A63] tabular-nums">
                    {formatDateTime(selectedComplaint.createdAt)}
                  </p>
                </div>
                <div className="sm:col-span-2 border-t border-[#D6CEBE] pt-3">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#555B54]">Original Complaint Text</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#1C1F1D]">
                    {selectedComplaint.description}
                  </p>
                </div>
              </div>

              {selectedComplaint.imageUrl && (
                <div className="overflow-hidden rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-2.5 shadow-print-soft">
                  <SafeImage
                    src={selectedComplaint.imageUrl}
                    alt={`Uploaded evidence for ${selectedComplaint.trackingId}`}
                    className="max-h-72 w-full object-cover border border-[#D6CEBE]"
                    fallbackLabel="Inspection Photo Unavailable"
                  />
                </div>
              )}

              {/* Status Update Form */}
              <form
                onSubmit={handleUpdateStatus}
                className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-5 shadow-print-soft space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBE4D6] pb-3">
                  <h3 className="font-display text-lg font-semibold text-[#1C1F1D]">
                    Update status &amp; routing
                  </h3>
                  <span className={`text-xs font-mono font-semibold ${statusTextClass(selectedComplaint.status)}`}>
                    Current: {selectedComplaint.status}
                  </span>
                </div>

                {updateMessage && (
                  <p className="rounded-sm bg-[#E2EFE7] border border-[#B4D3C0] px-3 py-2 text-xs font-medium text-[#1D5B3D]">
                    {updateMessage}
                  </p>
                )}
                {updateError && (
                  <p className="rounded-sm bg-[#F8E5E7] border border-[#DFB2B7] px-3 py-2 text-xs font-medium text-[#9F2430]">
                    {updateError}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-status" className="block text-xs font-semibold text-[#3A3F3B] mb-1">
                      New status
                    </label>
                    <select
                      id="edit-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                      className="h-9 w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-2.5 text-sm text-[#1C1F1D] focus:border-[#184D47] focus:outline-none"
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="edit-dept" className="block text-xs font-semibold text-[#3A3F3B] mb-1">
                      Assigned department
                    </label>
                    <select
                      id="edit-dept"
                      value={editDept}
                      onChange={(e) => setEditDept(e.target.value as DepartmentCode)}
                      className="h-9 w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-2.5 text-sm text-[#1C1F1D] focus:border-[#184D47] focus:outline-none"
                    >
                      {departments.map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-note" className="block text-xs font-semibold text-[#3A3F3B] mb-1">
                    Resolution / action note (visible in citizen timeline)
                  </label>
                  <input
                    id="edit-note"
                    type="text"
                    maxLength={500}
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="e.g., Crew dispatched with replacement LED drivers."
                    className="h-9 w-full rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-3 text-sm text-[#1C1F1D] placeholder:text-[#7E827A] focus:border-[#184D47] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  {confirmDeleteId === selectedComplaint.id ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#9F2430]">Delete permanently?</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(selectedComplaint.id)}
                        className="rounded-sm bg-[#9F2430] px-2.5 py-1 font-semibold text-[#FFFDF9] cursor-pointer hover:bg-[#821C26]"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-sm border border-[#B9AE9A] bg-[#FAF7F0] px-2.5 py-1 text-[#3A3F3B] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedComplaint.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9F2430] hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove record
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={updatingStatus}
                    className="inline-flex h-9 items-center gap-2 rounded-sm border border-[#1C1F1D] bg-[#184D47] px-4 text-sm font-semibold text-[#FFFDF9] cursor-pointer shadow-[2px_2px_0_0_#C4512D] hover:bg-[#123B36] disabled:opacity-60 transition-colors"
                  >
                    {updatingStatus ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Saving...
                      </>
                    ) : (
                      'Save Update'
                    )}
                  </button>
                </div>
              </form>

              <IssueDnaPanel
                dna={selectedComplaint.issueDna}
                isDemo={selectedComplaint.isDemo}
                compact
              />

              <StatusTimeline
                history={selectedComplaint.statusHistory}
                currentStatus={selectedComplaint.status}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
