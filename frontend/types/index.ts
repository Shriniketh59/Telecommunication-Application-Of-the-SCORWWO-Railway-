export type OperationalStatus = 'ACTIVE' | 'INACTIVE';
export type AdminRole = 'SUPER_ADMIN' | 'ADMIN' | 'VIEWER';
export type ComplaintCategory =
  | 'LANDLINE_NOT_WORKING'
  | 'INCOMING_NOT_WORKING'
  | 'OUTGOING_NOT_WORKING'
  | 'VOICE_QUALITY'
  | 'FREQUENT_DISCONNECTION'
  | 'OTHER';
export type ComplaintStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'REJECTED';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ---------- Public search ----------
export interface LandlineSearchResult {
  landlineNumber: string;
  department: string;
  officeName: string;
  railwayDivision: string;
  location: string;
  section: string | null;
  operationalStatus: OperationalStatus;
  matchType: 'exact' | 'prefix' | 'partial' | 'name';
}

export interface SearchResponse {
  query: string;
  normalizedQuery: string;
  exactMatch: boolean;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  tookMs: number;
  results: LandlineSearchResult[];
}

export interface Suggestion {
  landlineNumber: string;
  officeName: string;
  railwayDivision: string;
}

export interface PublicStats {
  landlines: number;
  activeLandlines: number;
  divisions: number;
  departments: number;
  complaintsRegistered: number;
  complaintsResolved: number;
  generatedAt: string;
}

// ---------- Complaints (public) ----------
export interface ComplaintMeta {
  categories: { value: ComplaintCategory; label: string }[];
  attachments: { enabled: boolean; maxMb: number; types: string[] };
}

export interface ComplaintCreated {
  complaintNumber: string;
  status: ComplaintStatus;
  createdAt: string;
  landlineNumber: string;
}

export interface TrackedComplaint {
  complaintNumber: string;
  landlineNumber: string;
  officeName: string;
  railwayDivision: string;
  complaintCategory: ComplaintCategory;
  complaintCategoryLabel: string;
  description: string;
  status: ComplaintStatus;
  rejectionReason: string | null;
  latestRemarks: string | null;
  mobileMasked: string;
  submittedAt: string;
  updatedAt: string;
  timeline: { status: ComplaintStatus; remarks: string | null; at: string }[];
}

// ---------- Admin ----------
export interface Admin {
  id: string;
  username: string;
  email: string;
  role: AdminRole;
  lastLoginAt: string | null;
}

export interface Landline {
  id: string;
  landlineNumber: string;
  department: string;
  officeName: string;
  railwayDivision: string;
  location: string;
  section: string | null;
  operationalStatus: OperationalStatus;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { complaints: number };
}

export type LandlineInput = Pick<
  Landline,
  'landlineNumber' | 'department' | 'officeName' | 'railwayDivision' | 'location' | 'section' | 'operationalStatus' | 'isPublic'
>;

export interface ImportSummary {
  totalRows: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: { row: number; message: string; level?: 'warning' }[];
}

export interface AdminComplaint {
  id: string;
  complaintNumber: string;
  landline: Pick<Landline, 'id' | 'landlineNumber' | 'officeName' | 'department' | 'railwayDivision' | 'location'>;
  mobileNumber: string;
  mobileMasked: string;
  complaintCategory: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  adminRemarks: string | null;
  resolutionRemarks: string | null;
  rejectionReason: string | null;
  attachment: { name: string; mime: string; size: number } | null;
  createdAt: string;
  updatedAt: string;
  history?: {
    id: string;
    previousStatus: ComplaintStatus | null;
    newStatus: ComplaintStatus;
    remarks: string | null;
    publicRemarks: string | null;
    updatedBy: { username: string; role: AdminRole } | null;
    createdAt: string;
  }[];
}

export interface DashboardOverview {
  landlines: { total: number; active: number; inactive: number };
  complaints: {
    total: number;
    pending: number;
    resolved: number;
    rejected: number;
    byStatus: Partial<Record<ComplaintStatus, number>>;
    byCategory: Partial<Record<ComplaintCategory, number>>;
  };
  recentComplaints: {
    id: string;
    complaintNumber: string;
    status: ComplaintStatus;
    complaintCategory: ComplaintCategory;
    createdAt: string;
    landline: { landlineNumber: string; officeName: string };
  }[];
}

export interface AdminNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  complaint: { id: string; complaintNumber: string; status: ComplaintStatus } | null;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  admin: { username: string; role: AdminRole } | null;
}
