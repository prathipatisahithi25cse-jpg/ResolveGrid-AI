export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintStatus =
  | 'Submitted'
  | 'Analyzed & Routed'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected';

export type DepartmentCode =
  | 'ROADS'
  | 'SANITATION'
  | 'WATER'
  | 'ELECTRICAL'
  | 'DRAINAGE'
  | 'PUBLIC_ADMIN';

export interface Department {
  id: number;
  code: DepartmentCode;
  name: string;
  shortName: string;
  description: string;
  categories: string[];
  slaHours: number;
  contactDesk: string;
  complaintCount?: number;
  openCount?: number;
}

export interface IssueDNA {
  dnaCode: string;
  issueIdentity: string;
  problemIndicators: string[];
  category: string;
  locationSummary: string;
  urgencyLevel: PriorityLevel;
  responseWindow: string;
  affectedInfrastructure: string;
  affectedPublicService: string;
  responsibleDepartment: string;
  departmentCode: DepartmentCode;
  routingRationale: string;
  suggestedAction: string;
  keywords: string[];
  summary: string;
  generatedBy: 'gemini-helium' | 'demonstration-seed';
  createdAt: string;
}

export interface StatusHistoryEntry {
  id: number;
  complaintId: number;
  previousStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  note: string;
  updatedBy: string;
  createdAt: string;
}

export interface ComplaintCitizenInfo {
  id: number;
  fullName: string;
  email: string;
  phone: string;
}

export interface ComplaintPublicRecord {
  id: number;
  trackingId: string;
  title: string;
  description: string;
  category: string;
  priority: PriorityLevel;
  status: ComplaintStatus;
  state: string;
  district: string;
  cityOrVillage: string;
  locality: string;
  imageUrl: string | null;
  department: {
    code: DepartmentCode;
    name: string;
    shortName: string;
    slaHours: number;
    contactDesk: string;
  };
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  citizenNameInitials?: string;
  issueDna?: IssueDNA;
  statusHistory?: StatusHistoryEntry[];
}

export interface ComplaintAdminRecord extends ComplaintPublicRecord {
  citizen: ComplaintCitizenInfo;
  issueDna: IssueDNA;
  statusHistory: StatusHistoryEntry[];
}

export interface PublicOverviewStats {
  totalComplaints: number;
  resolvedComplaints: number;
  inProgressComplaints: number;
  pendingComplaints: number;
  demoCount: number;
  liveCount: number;
  departmentsCount: number;
  aiConfigured: boolean;
}

export interface AdminDashboardStats {
  totals: {
    total: number;
    pending: number;
    inProgress: number;
    resolved: number;
    rejected: number;
    highPriority: number;
    criticalPriority: number;
    demoCount: number;
    liveCount: number;
  };
  byDepartment: Array<{
    code: DepartmentCode;
    name: string;
    shortName: string;
    total: number;
    resolved: number;
    open: number;
  }>;
  byCategory: Array<{
    category: string;
    count: number;
  }>;
  byPriority: Array<{
    priority: PriorityLevel;
    count: number;
  }>;
  byStatus: Array<{
    status: ComplaintStatus;
    count: number;
  }>;
  recentComplaints: ComplaintAdminRecord[];
}

export interface AdminUser {
  id: number;
  fullName: string;
  email: string;
  role: 'super_admin' | 'admin';
  source: 'database' | 'env';
}

export interface AdminAuthStatus {
  needsBootstrap: boolean;
  envManaged: boolean;
  authenticated: boolean;
  admin: AdminUser | null;
}

export interface ComplaintSubmissionPayload {
  citizenName: string;
  email: string;
  phone: string;
  title: string;
  description: string;
  state: string;
  district: string;
  cityOrVillage: string;
  locality: string;
  imageData?: string | null;
  imageMimeType?: string | null;
}
