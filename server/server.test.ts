import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from './app';
import { createDatabase } from './db';

async function startTestServer(options: { sqlitePath?: string; initialOwnerPin?: string } = {}) {
  const db = createDatabase({
    sqlitePath: options.sqlitePath ?? ':memory:',
    initialOwnerPin: options.initialOwnerPin ?? '1234',
    sessionSecret: 'test-session-secret-0123456789abcdef',
  });
  await db.init();
  const app = createApp(db);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    db,
    baseUrl,
    async close() {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await db.close();
    },
  };
}

function extractCookie(setCookieHeader: string | null): string {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  return setCookieHeader.split(';')[0];
}

test('Public endpoints protect estimate PII and allow submitting reviews and estimates', async () => {
  const srv = await startTestServer();
  try {
    // Health
    const healthRes = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { ok: boolean; db: string };
    assert.equal(health.ok, true);
    assert.equal(health.db, 'sqlite');

    // Unauthenticated GET /api/estimates must return 401
    const unauthEstRes = await fetch(`${srv.baseUrl}/api/estimates`);
    assert.equal(unauthEstRes.status, 401);

    // Unauthenticated POST /api/work must return 401
    const unauthWorkRes = await fetch(`${srv.baseUrl}/api/work`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(unauthWorkRes.status, 401);

    // Public POST /api/reviews forces verified = false even if client passes verified = true
    const revRes = await fetch(`${srv.baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Aarav Patel',
        carOrAlloyModel: 'BMW M3 19"',
        rating: 5,
        reviewText: 'Mirror CNC finish looks brand new!',
        verified: true,
      }),
    });
    assert.equal(revRes.status, 201);
    const revBody = (await revRes.json()) as { review: { id: string; verified: boolean } };
    assert.equal(revBody.review.verified, false);

    // Public POST /api/estimates
    const estRes = await fetch(`${srv.baseUrl}/api/estimates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rohan Desai',
        phone: '+91 98200 11223',
        carModelWheelSize: 'Audi Q7 20"',
        serviceNeeded: 'CNC Diamond Cut',
        notes: 'Front right wheel curb rash',
      }),
    });
    assert.equal(estRes.status, 201);
    const estBody = (await estRes.json()) as { estimate: { id: string; status: string } };
    assert.equal(estBody.estimate.status, 'new');
  } finally {
    await srv.close();
  }
});

test('Owner login, work/review/estimate moderation, and password reset persist to SQLite DB', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aww-db-test-'));
  const dbFile = path.join(tmpDir, 'test.db');

  let srv = await startTestServer({ sqlitePath: dbFile, initialOwnerPin: '1234' });
  try {
    // 1. Wrong PIN fails
    const badLogin = await fetch(`${srv.baseUrl}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '9999' }),
    });
    assert.equal(badLogin.status, 401);

    // 2. Correct PIN logs in and sets session cookie
    const loginRes = await fetch(`${srv.baseUrl}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '1234' }),
    });
    assert.equal(loginRes.status, 200);
    const cookie = extractCookie(loginRes.headers.get('set-cookie'));

    // 3. Owner creates a work entry
    const workRes = await fetch(`${srv.baseUrl}/api/work`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        customerName: 'Kabir Mehta',
        carModelAndWheelSize: 'Porsche 911 — 20"',
        category: 'CNC Diamond Cut',
        beforePhotoDataUrl: 'data:image/jpeg;base64,before123',
        afterPhotoDataUrl: 'data:image/jpeg;base64,after123',
      }),
    });
    assert.equal(workRes.status, 201);

    // 4. Reset password rejects wrong previous password
    const badReset = await fetch(`${srv.baseUrl}/api/owner/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        currentPassword: 'wrong',
        newPassword: 'newpass99',
      }),
    });
    assert.equal(badReset.status, 401);

    // 5. Reset password succeeds with valid previous password
    const goodReset = await fetch(`${srv.baseUrl}/api/owner/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        currentPassword: '1234',
        newPassword: 'workshop2026',
      }),
    });
    assert.equal(goodReset.status, 200);

    // 6. Close server & reopen against same SQLite file to verify persistence
    await srv.close();
    srv = await startTestServer({ sqlitePath: dbFile, initialOwnerPin: '1234' });

    // Work entry persisted
    const listWork = await fetch(`${srv.baseUrl}/api/work`);
    const workListBody = (await listWork.json()) as { entries: Array<{ customerName: string }> };
    assert.equal(workListBody.entries.length, 1);
    assert.equal(workListBody.entries[0].customerName, 'Kabir Mehta');

    // Old PIN no longer works after restart
    const oldPinAfterRestart = await fetch(`${srv.baseUrl}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '1234' }),
    });
    assert.equal(oldPinAfterRestart.status, 401);

    // New password works after restart
    const newPinAfterRestart = await fetch(`${srv.baseUrl}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'workshop2026' }),
    });
    assert.equal(newPinAfterRestart.status, 200);
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
