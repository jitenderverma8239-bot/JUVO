import { createServer } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const PROJECT_TYPES = new Set(['Business Website', 'E-commerce Website', 'Landing Page', 'Web Application', 'Website Redesign', 'Other']);
const SERVICES = new Set(['Website Development', 'UI/UX Design', 'E-commerce Setup', 'SEO Setup', 'Website Maintenance', 'Custom Development']);
const BUDGETS = new Set(['Below ₹10,000', '₹10,000 – ₹25,000', '₹25,000 – ₹50,000', '₹50,000 – ₹1,00,000', '₹1,00,000+']);
const TIMELINES = new Set(['Immediately', 'Within 2 Weeks', 'Within 1 Month', 'Just Exploring']);
const MAX_BODY_BYTES = 16 * 1024;

export function openLeadDatabase(databasePath = process.env.LEADS_DB_PATH ?? './data/leads.sqlite') {
  const resolvedPath = resolve(databasePath);
  mkdirSync(dirname(resolvedPath), { recursive: true });
  const database = new DatabaseSync(resolvedPath);
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS lead_enquiries (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      email TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      project_type TEXT NOT NULL,
      services_json TEXT NOT NULL,
      estimated_budget TEXT NOT NULL,
      project_timeline TEXT NOT NULL,
      project_description TEXT NOT NULL,
      problem_to_solve TEXT NOT NULL,
      reference_url TEXT,
      consent_to_contact INTEGER NOT NULL CHECK (consent_to_contact = 1),
      status TEXT NOT NULL DEFAULT 'new',
      submitted_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS lead_enquiries_submitted_at_idx ON lead_enquiries(submitted_at);
    CREATE INDEX IF NOT EXISTS lead_enquiries_status_idx ON lead_enquiries(status);
  `);
  return database;
}

function readJsonBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    let size = 0;
    const chunks = [];
    let oversized = false;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        oversized = true;
      } else if (!oversized) {
        chunks.push(chunk);
      }
    });
    request.on('end', () => {
      if (oversized) {
        rejectBody(Object.assign(new Error('Request body is too large.'), { statusCode: 413 }));
        return;
      }
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        rejectBody(Object.assign(new Error('Send a valid JSON request.'), { statusCode: 400 }));
      }
    });
    request.on('error', rejectBody);
  });
}

function validateLead(body) {
  const errors = {};
  const text = (field, max, required = true) => {
    const value = typeof body[field] === 'string' ? body[field].trim() : '';
    if (required && !value) errors[field] = 'This field is required.';
    else if (value.length > max) errors[field] = `Use ${max} characters or fewer.`;
    return value;
  };

  const submissionId = text('submissionId', 64);
  const fullName = text('fullName', 120);
  const companyName = text('companyName', 160);
  const email = text('email', 254).toLowerCase();
  const whatsappNumber = text('whatsappNumber', 24);
  const projectType = text('projectType', 64);
  const estimatedBudget = text('estimatedBudget', 40);
  const projectTimeline = text('projectTimeline', 40);
  const projectDescription = text('projectDescription', 3000);
  const problemToSolve = text('problemToSolve', 2000);
  const referenceUrl = text('referenceUrl', 2048, false);
  const services = Array.isArray(body.services) ? body.services : [];

  if (!/^[a-f\d-]{36}$/i.test(submissionId)) errors.submissionId = 'Refresh the page and try again.';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (whatsappNumber && !/^\+?[\d\s().-]{7,24}$/.test(whatsappNumber)) errors.whatsappNumber = 'Enter a valid WhatsApp number.';
  if (projectType && !PROJECT_TYPES.has(projectType)) errors.projectType = 'Choose a valid project type.';
  if (estimatedBudget && !BUDGETS.has(estimatedBudget)) errors.estimatedBudget = 'Choose an estimated budget.';
  if (projectTimeline && !TIMELINES.has(projectTimeline)) errors.projectTimeline = 'Choose a project timeline.';
  if (!services.length || services.length > SERVICES.size || services.some((service) => !SERVICES.has(service))) errors.services = 'Choose one or more valid services.';
  if (referenceUrl) {
    try {
      const url = new URL(referenceUrl);
      if (!['http:', 'https:'].includes(url.protocol)) errors.referenceUrl = 'Use a valid website URL.';
    } catch {
      errors.referenceUrl = 'Use a valid website URL.';
    }
  }
  if (body.consentToContact !== true) errors.consentToContact = 'Consent is required to submit this enquiry.';
  if (Object.keys(errors).length) return { errors };

  return {
    value: { submissionId, fullName, companyName, email, whatsappNumber, projectType, services, estimatedBudget, projectTimeline, projectDescription, problemToSolve, referenceUrl: referenceUrl || null },
  };
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  response.end(JSON.stringify(payload));
}

async function sendLeadNotification(lead) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  const to = process.env.LEAD_NOTIFICATION_EMAIL;
  if (!apiKey || !from || !to) return false;

  const details = [
    `Name: ${lead.fullName}`,
    `Business: ${lead.companyName}`,
    `Email: ${lead.email}`,
    `WhatsApp: ${lead.whatsappNumber}`,
    `Project type: ${lead.projectType}`,
    `Services: ${lead.services.join(', ')}`,
    `Budget: ${lead.estimatedBudget}`,
    `Timeline: ${lead.projectTimeline}`,
    `Description: ${lead.projectDescription}`,
    `Problem to solve: ${lead.problemToSolve}`,
    `Reference: ${lead.referenceUrl ?? 'Not provided'}`,
  ].join('\n');

  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to: [to], reply_to: lead.email, subject: `New JUVO project enquiry from ${lead.fullName}`, text: details }),
    signal: AbortSignal.timeout(10000),
  });
  if (!result.ok) throw new Error(`Resend returned HTTP ${result.status}.`);
  return true;
}

export function createLeadServer({ database = openLeadDatabase(), allowedOrigin = process.env.APP_ORIGIN, adminToken = process.env.ADMIN_API_TOKEN, clock = () => new Date() } = {}) {
  const rateLimits = new Map();
  const insert = database.prepare(`INSERT INTO lead_enquiries (
    id, submission_id, full_name, company_name, email, whatsapp_number, project_type, services_json,
    estimated_budget, project_timeline, project_description, problem_to_solve, reference_url,
    consent_to_contact, submitted_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`);
  const findBySubmission = database.prepare('SELECT id, status, submitted_at FROM lead_enquiries WHERE submission_id = ?');
  const listLeads = database.prepare(`SELECT id, full_name AS fullName, company_name AS companyName, email, whatsapp_number AS whatsappNumber,
    project_type AS projectType, services_json AS services, estimated_budget AS estimatedBudget, project_timeline AS projectTimeline,
    project_description AS projectDescription, problem_to_solve AS problemToSolve, reference_url AS referenceUrl,
    status, submitted_at AS submittedAt FROM lead_enquiries ORDER BY submitted_at DESC LIMIT ? OFFSET ?`);
  const updateStatus = database.prepare('UPDATE lead_enquiries SET status = ? WHERE id = ?');
  const findLead = database.prepare('SELECT id, status FROM lead_enquiries WHERE id = ?');
  const validStatuses = new Set(['new', 'contacted', 'qualified', 'won', 'lost']);

  function authorized(request, response) {
    if (!adminToken || adminToken.length < 32) {
      sendJson(response, 503, { error: 'Lead management is not configured on this server.' });
      return false;
    }
    const supplied = String(request.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
    const expectedBytes = Buffer.from(adminToken);
    const suppliedBytes = Buffer.from(supplied);
    if (suppliedBytes.length !== expectedBytes.length || !timingSafeEqual(suppliedBytes, expectedBytes)) {
      sendJson(response, 401, { error: 'A valid lead management token is required.' });
      return false;
    }
    return true;
  }

  return createServer(async (request, response) => {
    const requestUrl = new URL(request.url ?? '/', 'http://localhost');
    if (requestUrl.pathname === '/api/health' && request.method === 'GET') return sendJson(response, 200, { status: 'ok' });
    if (requestUrl.pathname === '/api/admin/leads' && request.method === 'GET') {
      if (!authorized(request, response)) return;
      const limit = Math.max(1, Math.min(100, Number.parseInt(requestUrl.searchParams.get('limit') ?? '50', 10) || 50));
      const offset = Math.max(0, Number.parseInt(requestUrl.searchParams.get('offset') ?? '0', 10) || 0);
      const leads = listLeads.all(limit, offset).map((lead) => ({ ...lead, services: JSON.parse(lead.services) }));
      return sendJson(response, 200, { leads, limit, offset });
    }
    const statusMatch = requestUrl.pathname.match(/^\/api\/admin\/leads\/([a-f\d-]{36})\/status$/i);
    if (statusMatch && request.method === 'PATCH') {
      if (!authorized(request, response)) return;
      let body;
      try { body = await readJsonBody(request); } catch { return sendJson(response, 400, { error: 'Send a valid JSON request.' }); }
      if (!body || !validStatuses.has(body.status)) return sendJson(response, 400, { error: 'Choose a valid lead status.' });
      const existing = findLead.get(statusMatch[1]);
      if (!existing) return sendJson(response, 404, { error: 'Lead not found.' });
      updateStatus.run(body.status, statusMatch[1]);
      return sendJson(response, 200, { id: statusMatch[1], status: body.status });
    }
    if (requestUrl.pathname !== '/api/leads' || request.method !== 'POST') return sendJson(response, 404, { error: 'Endpoint not found.' });

    const origin = request.headers.origin;
    if (allowedOrigin && origin && origin !== allowedOrigin) return sendJson(response, 403, { error: 'This origin is not allowed.' });
    if (!String(request.headers['content-type'] ?? '').toLowerCase().includes('application/json')) return sendJson(response, 415, { error: 'Send this enquiry as JSON.' });

    const now = clock().getTime();
    const forwardedAddress = process.env.TRUST_PROXY === 'true' ? String(request.headers['x-forwarded-for'] ?? '').split(',')[0].trim() : '';
    const address = forwardedAddress || request.socket.remoteAddress || 'unknown';
    const recent = (rateLimits.get(address) ?? []).filter((time) => now - time < 15 * 60 * 1000);
    if (recent.length >= 10) return sendJson(response, 429, { error: 'Too many enquiries from this connection. Please try again in a little while.' });
    recent.push(now);
    rateLimits.set(address, recent);

    let body;
    try {
      body = await readJsonBody(request);
    } catch (error) {
      if (!response.destroyed && !response.headersSent) sendJson(response, error.statusCode ?? 400, { error: error.statusCode === 413 ? error.message : 'The request could not be read. Please try again.' });
      return;
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) return sendJson(response, 400, { error: 'Send a valid enquiry object.' });

    const result = validateLead(body);
    if (result.errors) return sendJson(response, 400, { error: 'Check the highlighted enquiry details.', fields: result.errors });

    try {
      const existing = findBySubmission.get(result.value.submissionId);
      if (existing) return sendJson(response, 200, { id: existing.id, status: existing.status, submittedAt: existing.submitted_at, duplicate: true, emailSent: false });

      const id = randomUUID();
      const submittedAt = clock().toISOString();
      const lead = result.value;
      insert.run(id, lead.submissionId, lead.fullName, lead.companyName, lead.email, lead.whatsappNumber, lead.projectType, JSON.stringify(lead.services), lead.estimatedBudget, lead.projectTimeline, lead.projectDescription, lead.problemToSolve, lead.referenceUrl, submittedAt);
      let emailSent = false;
      try {
        emailSent = await sendLeadNotification(lead);
        if (!emailSent) console.warn('Lead notification not sent: configure RESEND_API_KEY, MAIL_FROM and LEAD_NOTIFICATION_EMAIL.');
      } catch (error) {
        console.error('Lead notification failed:', error.message);
      }
      return sendJson(response, 201, { id, status: 'new', submittedAt, emailSent });
    } catch {
      return sendJson(response, 500, { error: 'We could not save your enquiry. Please try again.' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT ?? 3000);
  const server = createLeadServer();
  server.listen(port, '0.0.0.0', () => console.log(`JUVO lead API listening on port ${port}`));
}
