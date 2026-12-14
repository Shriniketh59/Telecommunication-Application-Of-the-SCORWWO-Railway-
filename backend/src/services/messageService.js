const fs = require('fs');
const path = require('path');
const prisma = require('../config/prisma');
const env = require('../config/env');
const HttpError = require('../utils/httpError');
const { decrypt } = require('../utils/crypto');
const { publish } = require('./liveEvents');
const { sendSms } = require('./smsService');
const { ROLES } = require('../config/constants');
const { saveAttachment } = require('./complaintService');

const CLOSED = ['CLOSED', 'REJECTED'];
const MAX_CITIZEN_MESSAGES_PER_DAY = 20;

const citizenView = (m) => ({
  id: m.id,
  from: m.sender === 'CITIZEN' ? 'you' : 'railway',
  body: m.body,
  attachmentName: m.attachmentName,
  createdAt: m.createdAt,
});

const adminView = (m) => ({
  id: m.id,
  sender: m.sender,
  body: m.body,
  internal: m.internal,
  author: m.admin ? { username: m.admin.username, role: m.admin.role } : null,
  attachment: m.attachmentPath ? { name: m.attachmentName, mime: m.attachmentMime, size: m.attachmentSize } : null,
  createdAt: m.createdAt,
});

async function listForCitizen(complaintId) {
  const items = await prisma.complaintMessage.findMany({
    where: { complaintId, internal: false },
    orderBy: { createdAt: 'asc' },
  });
  return items.map(citizenView);
}

async function addCitizenMessage(complaintId, body, file) {
  const c = await prisma.complaint.findUnique({
    where: { id: complaintId },
    select: { id: true, status: true, complaintNumber: true, assignedToId: true },
  });
  if (!c) throw new HttpError(404, 'Complaint not found');
  if (CLOSED.includes(c.status)) throw new HttpError(400, 'This complaint is closed. Please register a new complaint if the problem continues.');
  const today = await prisma.complaintMessage.count({
    where: { complaintId, sender: 'CITIZEN', createdAt: { gte: new Date(Date.now() - 24 * 3600e3) } },
  });
  if (today >= MAX_CITIZEN_MESSAGES_PER_DAY) throw new HttpError(429, 'Too many messages today. Please wait for a reply.');

  const attachment = await saveAttachment(file);
  const m = await prisma.complaintMessage.create({
    data: { complaintId, sender: 'CITIZEN', body, ...(attachment ?? {}) },
  });
  await prisma.adminNotification.create({
    data: { type: 'NEW_MESSAGE', title: `New message on ${c.complaintNumber}`, message: body.slice(0, 140), complaintId },
  });
  publish('complaint.message', { id: c.id, complaintNumber: c.complaintNumber, from: 'CITIZEN', assignedToId: c.assignedToId });
  return citizenView(m);
}

const scopeFor = (actor) => (actor.role === ROLES.STAFF ? { assignedToId: actor.id } : {});

async function assertAccess(complaintId, actor) {
  const c = await prisma.complaint.findFirst({
    where: { id: complaintId, ...scopeFor(actor) },
    select: { id: true, status: true, complaintNumber: true, assignedToId: true, mobileNumber: true },
  });
  if (!c) throw new HttpError(404, 'Complaint not found');
  return c;
}

async function listForAdmin(complaintId, actor) {
  await assertAccess(complaintId, actor);
  const items = await prisma.complaintMessage.findMany({
    where: { complaintId },
    orderBy: { createdAt: 'asc' },
    include: { admin: { select: { username: true, role: true } } },
  });
  return items.map(adminView);
}

async function addStaffMessage(complaintId, actor, { body, internal }, file) {
  const c = await assertAccess(complaintId, actor);
  if (!internal && CLOSED.includes(c.status)) throw new HttpError(400, 'The complaint is closed; only internal notes can be added.');
  const attachment = await saveAttachment(file);
  const m = await prisma.complaintMessage.create({
    data: { complaintId, sender: 'STAFF', adminId: actor.id, body, internal: Boolean(internal), ...(attachment ?? {}) },
    include: { admin: { select: { username: true, role: true } } },
  });
  publish('complaint.message', { id: c.id, complaintNumber: c.complaintNumber, from: 'STAFF', internal: Boolean(internal), assignedToId: c.assignedToId });
  if (!internal) {
    try {
      sendSms(
        decrypt(c.mobileNumber),
        `New reply from Railway on complaint ${c.complaintNumber}: "${body.slice(0, 100)}" Track it online with your complaint ID.`,
        'reply',
      ).catch((err) => console.error('[sms] reply notice failed:', err.message));
    } catch (err) {
      console.error('[sms] could not prepare reply notice:', err.message);
    }
  }
  return adminView(m);
}

async function attachmentFor(complaintId, messageId, actor) {
  await assertAccess(complaintId, actor);
  const m = await prisma.complaintMessage.findFirst({ where: { id: messageId, complaintId } });
  if (!m || !m.attachmentPath) throw new HttpError(404, 'No attachment');
  const filePath = path.join(env.uploadDirAbsolute, 'complaints', path.basename(m.attachmentPath));
  if (!fs.existsSync(filePath)) throw new HttpError(404, 'Attachment file is missing on the server');
  return { filePath, name: m.attachmentName, mime: m.attachmentMime };
}

module.exports = { listForCitizen, addCitizenMessage, listForAdmin, addStaffMessage, attachmentFor };
