const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  VIEWER: 'VIEWER',
});

// Roles allowed to change data (landlines, complaints).
const WRITE_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN];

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
});

module.exports = {
  ROLES,
  WRITE_ROLES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  STATUS_TRANSITIONS,
  COOKIES,
  JWT,
};
