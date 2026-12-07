import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { openLeadDatabase, createLeadServer } from './leads-api.mjs';

const directory = mkdtempSync(join(tmpdir(), 'juvo-leads-'));
const database = openLeadDatabase(join(directory, 'leads.sqlite'));
const adminToken = 'test-only-admin-token-that-is-at-least-thirty-two-characters';
const server = createLeadServer({ database, adminToken, clock: () => new Date('2026-11-14T12:00:00.000Z') });
let origin;

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  database.close();
  rmSync(directory, { recursive: true, force: true });
});

const validLead = {
  submissionId: 'f32454e8-6ec2-4a14-a76d-01f49d91780f',
  fullName: 'Asha Sharma',
  companyName: 'Asha Studio',
  email: 'asha@example.com',
  whatsappNumber: '+91 98765 43210',
  projectType: 'Business Website',
  services: ['Website Development', 'UI/UX Design'],
  estimatedBudget: '₹25,000 – ₹50,000',
  projectTimeline: 'Within 1 Month',
  projectDescription: 'A clear website for my design studio.',
  problemToSolve: 'Customers need a better way to understand our work.',
  referenceUrl: 'https://example.com',
  consentToContact: true,
};

async function postLead(payload) {
  const response = await fetch(`${origin}/api/leads`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  return { response, body: await response.json() };
}

test('persists a valid enquiry with a new status and timestamp', async () => {
  const { response, body } = await postLead(validLead);
  assert.equal(response.status, 201);
  assert.equal(body.status, 'new');
  assert.equal(body.submittedAt, '2026-11-14T12:00:00.000Z');
  const stored = database.prepare('SELECT full_name, company_name, email, services_json, status FROM lead_enquiries WHERE id = ?').get(body.id);
  assert.equal(stored.full_name, validLead.fullName);
  assert.equal(stored.company_name, validLead.companyName);
  assert.equal(stored.email, validLead.email);
  assert.deepEqual(JSON.parse(stored.services_json), validLead.services);
  assert.equal(stored.status, 'new');
});

test('rejects invalid fields without creating a record', async () => {
  const { response, body } = await postLead({ ...validLead, submissionId: 'f32454e8-6ec2-4a14-a76d-01f49d917810', email: 'not-an-email', projectType: 'Unknown' });
  assert.equal(response.status, 400);
  assert.ok(body.fields.email);
  assert.ok(body.fields.projectType);
  assert.equal(database.prepare('SELECT count(*) AS count FROM lead_enquiries').get().count, 1);
});

test('makes retries idempotent and avoids duplicate lead rows', async () => {
  const { response, body } = await postLead(validLead);
  assert.equal(response.status, 200);
  assert.equal(body.duplicate, true);
  assert.equal(database.prepare('SELECT count(*) AS count FROM lead_enquiries').get().count, 1);
});

test('protects lead records and status updates with the admin token', async () => {
  const unauthorized = await fetch(`${origin}/api/admin/leads`);
  assert.equal(unauthorized.status, 401);

  const headers = { authorization: `Bearer ${adminToken}`, 'content-type': 'application/json' };
  const listed = await fetch(`${origin}/api/admin/leads`, { headers });
  assert.equal(listed.status, 200);
  const listing = await listed.json();
  assert.equal(listing.leads.length, 1);
  assert.equal(listing.leads[0].fullName, validLead.fullName);
  assert.deepEqual(listing.leads[0].services, validLead.services);

  const updated = await fetch(`${origin}/api/admin/leads/${listing.leads[0].id}/status`, { method: 'PATCH', headers, body: JSON.stringify({ status: 'contacted' }) });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).status, 'contacted');
  assert.equal(database.prepare('SELECT status FROM lead_enquiries').get().status, 'contacted');
});
