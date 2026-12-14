export type OperationalStatus = 'ACTIVE' | 'INACTIVE';
export type AdminRole = 'SUPER_ADMIN' | 'ADMIN' | 'STAFF' | 'VIEWER';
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
  latitude?: number | null;
  longitude?: number | null;
  matchType: 'exact' | 'prefix' | 'partial' | 'name';
}

export interface DirectoryEntry {
  landlineNumber: string;
  department: string;
  officeName: string;
  railwayDivision: string;
  location: string;
  section: string | null;
  operationalStatus: OperationalStatus;
  latitude: number | null;
  longitude: number | null;
}

export interface DirectoryResponse {
  items: DirectoryEntry[];
  total: number;
  divisions: string[];
  departments: string[];
}

export type NoticeCategory = 'NOTICE' | 'NEWS' | 'CIRCULAR' | 'EVENT';

export interface PublicNotice {
  id: string;
  title: string;
  body: string;
  category: NoticeCategory;
  linkUrl: string | null;
  isPinned: boolean;
  publishedAt: string;
  expiresAt: string | null;
}

export interface AdminNotice extends Omit<PublicNotice, 'publishedAt'> {
  status: 'DRAFT' | 'PUBLISHED';
  showInTicker: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { username: string } | null;
}

export interface Feedback {
  rating: number;
  comment: string | null;
  createdAt: string;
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
  officeLocation: string;
  coordinates: { lat: number; lng: number } | null;
  feedback: Feedback | null;
  canGiveFeedback: boolean;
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
  totpEnabled: boolean;
  mustChangePassword: boolean;
}

export interface AdminAccount {
  id: string;
  username: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  totpEnabled: boolean;
  homeDivision: string | null;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  createdAt: string;
  _count?: { assignedComplaints: number };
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
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  updatedAt: string;
  _count?: { complaints: number };
}

export type LandlineInput = Pick<
  Landline,
  'landlineNumber' | 'department' | 'officeName' | 'railwayDivision' | 'location' | 'section' | 'operationalStatus' | 'isPublic' | 'latitude' | 'longitude'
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
  landline: Pick<Landline, 'id' | 'landlineNumber' | 'officeName' | 'department' | 'railwayDivision' | 'location' | 'section' | 'latitude' | 'longitude'>;
  mobileNumber: string;
  mobileMasked: string;
  complaintCategory: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  adminRemarks: string | null;
  resolutionRemarks: string | null;
  rejectionReason: string | null;
  attachment: { name: string; mime: string; size: number } | null;
  assignedTo: { id: string; username: string; role: AdminRole } | null;
  assignedAt: string | null;
  dueAt: string | null;
  escalatedAt: string | null;
  resolvedAt: string | null;
  overdue: boolean;
  fieldStatus: 'EN_ROUTE' | 'ON_SITE' | 'FIXED' | null;
  fieldUpdatedAt: string | null;
  openReportsForLine?: number;
  feedback: Feedback | null;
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
  chronicLines: number;
  trends: { newThisWeek: number; newLastWeek: number; resolvedThisWeek: number; resolvedLastWeek: number };
  atRisk: {
    id: string;
    complaintNumber: string;
    status: ComplaintStatus;
    dueAt: string;
    overdue: boolean;
    landline: { landlineNumber: string; officeName: string };
    assignedTo: { username: string } | null;
  }[];
  myQueue: { id: string; complaintNumber: string; status: ComplaintStatus; dueAt: string | null; landline: { landlineNumber: string; officeName: string } }[];
  activity: {
    id: string;
    previousStatus: ComplaintStatus | null;
    newStatus: ComplaintStatus;
    createdAt: string;
    updatedBy: { username: string } | null;
    complaint: { id: string; complaintNumber: string };
  }[];
  landlines: { total: number; active: number; inactive: number };
  complaints: {
    total: number;
    pending: number;
    resolved: number;
    rejected: number;
    overdue: number;
    unassigned: number;
    myOpen: number;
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

export interface ReportItem {
  key: string;
  label: string;
  count: number;
}

export interface ComplaintReport {
  range: { from: string; to: string };
  totals: {
    registered: number;
    resolved: number;
    avgResolutionHours: number | null;
    medianResolutionHours: number | null;
    slaCompliancePercent: number | null;
  };
  monthly: { month: string; registered: number; resolved: number }[];
  byCategory: ReportItem[];
  byStatus: ReportItem[];
  byDivision: ReportItem[];
  topLandlines: { landlineNumber: string; officeName: string; railwayDivision: string; count: number }[];
  feedback: { count: number; averageRating: number | null; distribution: Record<string, number> };
}

export interface Outage {
  id: string;
  title: string;
  details: string | null;
  railwayDivision: string | null;
  numberPrefixes: string[];
  status: 'ACTIVE' | 'RESOLVED';
  startedAt: string;
  expectedRestoreAt: string | null;
  resolvedAt: string | null;
}

export interface AdminOutage extends Outage {
  openComplaints: number;
  createdBy: { username: string } | null;
}

export interface ComplaintCheck {
  found: boolean;
  officeName?: string | null;
  openReports: number;
  latest: { status: ComplaintStatus; statusLabel: string; reportedAt: string; updatedAt: string } | null;
  outages: Outage[];
}

export interface ReplyTemplate {
  id: string;
  title: string;
  body: string;
  createdBy: { username: string } | null;
  updatedAt: string;
}

export interface WorkloadRow {
  id: string;
  username: string;
  role: AdminRole;
  open: number;
  overdue: number;
  resolvedLast30Days: number;
  avgResolutionHours: number | null;
}

export interface HistoryEntry {
  id: string;
  action: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  admin: { username: string } | null;
}

export interface QuickSearchResult {
  complaints: { id: string; complaintNumber: string; status: ComplaintStatus; statusLabel: string; landline: { landlineNumber: string; officeName: string } }[];
  landlines: { id: string; landlineNumber: string; officeName: string; railwayDivision: string }[];
}

export interface CitizenMessage {
  id: string;
  from: 'you' | 'railway';
  body: string;
  attachmentName: string | null;
  createdAt: string;
}

export interface AdminMessage {
  id: string;
  sender: 'CITIZEN' | 'STAFF';
  body: string;
  internal: boolean;
  author: { username: string; role: AdminRole } | null;
  attachment: { name: string; mime: string; size: number } | null;
  createdAt: string;
}

export interface FieldJob {
  id: string;
  complaintNumber: string;
  status: ComplaintStatus;
  statusLabel: string;
  complaintCategory: ComplaintCategory;
  description: string;
  dueAt: string | null;
  overdue: boolean;
  fieldStatus: 'EN_ROUTE' | 'ON_SITE' | 'FIXED' | null;
  fieldUpdatedAt: string | null;
  landline: { landlineNumber: string; officeName: string; location: string; section: string | null; latitude: number | null; longitude: number | null };
}

export interface RepeatFault {
  id: string;
  landlineNumber: string;
  officeName: string;
  department: string;
  railwayDivision: string;
  location: string;
  operationalStatus: 'ACTIVE' | 'INACTIVE';
  complaints: number;
  open: number;
  lastAt: string;
  topCategory: ComplaintCategory;
}

export interface DataQuality {
  missingLocation: { count: number; items: { id: string; landlineNumber: string; officeName: string; railwayDivision: string }[] };
  inactiveWithOpen: { id: string; landlineNumber: string; officeName: string; railwayDivision: string; openComplaints: number }[];
  possibleDuplicates: { key: string; officeName: string; location: string; department: string; count: number; numbers: string[] }[];
  unassignedOverADay: number;
  staffWithoutDivision: { id: string; username: string }[];
  divisionsWithoutStaff: string[];
}
