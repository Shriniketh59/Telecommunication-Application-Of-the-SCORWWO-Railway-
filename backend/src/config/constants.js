const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  STAFF: 'STAFF',
  VIEWER: 'VIEWER',
});

// Roles allowed to change data (landlines, complaints).
const WRITE_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN];
// Roles that may work on (update) complaints. STAFF only on complaints assigned to them.
const COMPLAINT_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF];
// Roles that can see division-wide reports.
const REPORT_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.VIEWER];

// Resolution target per category, in hours (service level agreement).
const SLA_HOURS = Object.freeze({
  LANDLINE_NOT_WORKING: 24,
  INCOMING_NOT_WORKING: 48,
  OUTGOING_NOT_WORKING: 48,
  VOICE_QUALITY: 72,
  FREQUENT_DISCONNECTION: 72,
  OTHER: 96,
});

// Statuses that still need work (count towards pending / SLA).
const OPEN_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS'];

const COMPLAINT_CATEGORIES = Object.freeze({
  LANDLINE_NOT_WORKING: 'Landline not working',
  INCOMING_NOT_WORKING: 'Incoming calls not working',
  OUTGOING_NOT_WORKING: 'Outgoing calls not working',
  VOICE_QUALITY: 'Voice quality issues',
  FREQUENT_DISCONNECTION: 'Frequent disconnection',
  OTHER: 'Other issues',
});

const COMPLAINT_STATUSES = Object.freeze({
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  REJECTED: 'Rejected',
});

// Allowed status transitions. CLOSED is terminal.
const STATUS_TRANSITIONS = Object.freeze({
  SUBMITTED: ['UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
  UNDER_REVIEW: ['IN_PROGRESS', 'RESOLVED', 'REJECTED'],
  IN_PROGRESS: ['UNDER_REVIEW', 'RESOLVED', 'REJECTED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  REJECTED: ['UNDER_REVIEW', 'CLOSED'],
  CLOSED: [],
});

const COOKIES = Object.freeze({
  ADMIN: 'rly_admin',
  CSRF: 'rly_csrf',
  TRACK: 'rly_track',
});

const JWT = Object.freeze({
  ISSUER: 'railway-landline-portal',
  ADMIN_AUDIENCE: 'rly-admin',
  TRACK_AUDIENCE: 'rly-track',
  TWO_FACTOR_AUDIENCE: 'rly-2fa',
});

/** Complaint filter: STAFF only ever see complaints assigned to them. */
const complaintScope = (actor) => (actor.role === ROLES.STAFF ? { assignedToId: actor.id } : {});

module.exports = {
  complaintScope,
  ROLES,
  WRITE_ROLES,
  COMPLAINT_ROLES,
  REPORT_ROLES,
  SLA_HOURS,
  OPEN_STATUSES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  STATUS_TRANSITIONS,
  COOKIES,
  JWT,
};
