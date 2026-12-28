'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  SECURITY_HEADERS,
  createDashboardHttpServer,
} = require('../plugins/emeth-discipline/dashboard/server.js');
const { ProjectIndexService } = require('../plugins/emeth-discipline/dashboard/records/project-index.js');
const AVAILABLE_ID = '11111111-1111-4111-8111-111111111111';
const UNAVAILABLE_ID = '22222222-2222-4222-8222-222222222222';
const INSTANCE_ID = '33333333-3333-4333-8333-333333333333';

function makeIssue() {
  const template = fs.readFileSync(path.join(__dirname, '../plugins/emeth-discipline/skills/issue-ledger/assets/templates/issue-objective.json'), 'utf8');
  const issue = JSON.parse(template.replace(/REPLACE: [^"]*/g, 'API'));
  issue.identity.id = 'PL-0001';
  issue.created_at = issue.updated_at = '2026-08-17T00:00:00.000Z';
  return issue;
}

async function fixture(t, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'emeth-project-api-'));
  const availableRoot = path.join(root, 'available');
  const assetRoot = path.join(root, 'assets');
  const issues = path.join(availableRoot, '.emeth', 'issues');
  fs.mkdirSync(issues, { recursive: true });
  fs.writeFileSync(path.join(issues, 'PL-0001.json'), JSON.stringify(makeIssue()), 'utf8');
  for (const [relativePath, contents] of Object.entries(options.assetFiles || {})) {
    const filePath = path.join(assetRoot, relativePath);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, contents);
  }

  const registryPath = path.join(root, 'config', 'projects.json');
  fs.mkdirSync(path.dirname(registryPath), { recursive: true });
  fs.writeFileSync(registryPath, JSON.stringify({
    schema_version: 1,
    projects: [
      { id: AVAILABLE_ID, root: availableRoot, registered_at: '2026-08-17T00:00:00.000Z' },
    ],
  }), 'utf8');

  const projectService = new ProjectIndexService({
    registryOptions: { registryPath },
    now: () => '2026-08-18T00:00:00.000Z',
  });
  const server = createDashboardHttpServer({
    assetRoot,
    instanceId: INSTANCE_ID,
    version: '0.6.2',
    projectService,
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(root, { recursive: true, force: true });
  });
  return { availableRoot, server };
}

function rawRequest(server, bytes) {
  const { port } = server.address();
  return new Promise((resolve, reject) => {
    const chunks = [];
    const socket = net.createConnection({ host: '127.0.0.1', port }, () => socket.write(bytes));
    socket.on('data', (chunk) => chunks.push(chunk));
    socket.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    socket.on('error', reject);
  });
}

function request(server, values = {}) {
  const address = server.address();
  const expectedHost = `127.0.0.1:${address.port}`;
  return new Promise((resolve, reject) => {
    const call = http.request({
      host: '127.0.0.1',
      port: address.port,
      method: values.method || 'GET',
      path: values.path || '/api/v1/health',
      headers: {
        Host: values.host === undefined ? expectedHost : values.host,
        ...(values.origin === undefined ? {} : { Origin: values.origin }),
      },
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks).toString('utf8'),
        expectedOrigin: `http://${expectedHost}`,
      }));
    });
    call.once('error', reject);
    call.end();
  });
}

test('HTTP boundary enforces Host, Origin, methods, raw paths, security headers, and HEAD', async (t) => {
  const { server } = await fixture(t);
  const health = await request(server);
  assert.equal(health.status, 200);
  assert.equal(health.headers['content-security-policy'], SECURITY_HEADERS['Content-Security-Policy']);
  assert.equal(health.headers['x-content-type-options'], 'nosniff');
  assert.equal(health.headers['cache-control'], 'no-store');
  assert.equal(health.headers['access-control-allow-origin'], undefined);

  assert.equal((await request(server, { host: 'localhost:1' })).status, 403);
  assert.equal((await request(server, { origin: 'https://example.com' })).status, 403);
  assert.equal((await request(server, { method: 'POST' })).status, 405);
  assert.equal((await request(server, { path: '/dashboard?document=system-context' })).status, 400);
  assert.equal((await request(server, { path: '/architecture?project=invalid' })).status, 400);
  assert.equal((await request(server, {
    method: 'DELETE', path: `/api/v1/projects/${UNAVAILABLE_ID}`,
  })).status, 403);
  assert.equal((await request(server, {
    path: `/api/v1/projects/%252e%252e/documents/issue/PL-0001`,
  })).status, 400);

  const head = await request(server, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.ok(Number(head.headers['content-length']) > 0);
  const connect = await rawRequest(server,
    `CONNECT 127.0.0.1:443 HTTP/1.1\r\nHost: 127.0.0.1:${server.address().port}\r\n\r\n`);
  assert.match(connect, /^HTTP\/1\.1 405 /);
});

test('static dashboard rejects unknown files, directories, traversal, and encoded separators', async (t) => {
  const { server } = await fixture(t, {
    assetFiles: {
      'index.html': '<!doctype html>',
      'nested/asset.js': 'safe',
    },
  });
  assert.equal((await request(server, { path: '/missing.js' })).status, 404);
  assert.equal((await request(server, { path: '/nested/' })).status, 404);
  assert.equal((await request(server, { path: '/nested%2fasset.js' })).status, 400);
  assert.equal((await request(server, { path: '/app.js?cache=1' })).status, 400);

  const { port } = server.address();
  const traversal = await rawRequest(
    server,
    `GET /../external-static/escape.js HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`,
  );
  const [headerText, body] = traversal.split('\r\n\r\n');
  assert.match(headerText, /^HTTP\/1\.1 400\b/);
  assert.equal(JSON.parse(body).error.code, 'request-target-invalid');
});

test('Design detail links open registered Markdown from a configured document root', async (t) => {
  const { availableRoot, server } = await fixture(t, { assetFiles: { 'dashboard.html': '<!doctype html>' } });
  const id = 'DESIGN-0001';
  const file = 'contracts/상세 설계.md';
  const design = path.join(availableRoot, '..', 'vault', 'designs', id);
  fs.mkdirSync(path.join(design, 'contracts'), { recursive: true });
  fs.writeFileSync(path.join(availableRoot, '.emeth', 'documents.json'), JSON.stringify({ schema_version: 1, root: '../vault' }));
  const metadata = {
    schema_version: 2, id, title: 'Design', kind: 'feature', status: 'ready', revision: 1,
    supersedes: [], superseded_by: null, related_issues: [], documents: [file, 'missing.md'],
  };
  const overview = '# Overview\n\n[Details](<' + file + '>)';
  fs.writeFileSync(path.join(design, 'DESIGN.md'), '---\n' + JSON.stringify(metadata) + '\n---\n' + overview);
  fs.writeFileSync(path.join(design, file), '# Detail\n\n[Overview](../DESIGN.md)');
  fs.writeFileSync(path.join(design, 'unlisted.md'), '# Private notes');

  const query = new URLSearchParams({ file });
  const route = `/api/v1/projects/${AVAILABLE_ID}/documents/design/${id}`;
  const page = await request(server, { path: `/dashboard?project=${AVAILABLE_ID}&design=${id}&${query}` });
  assert.equal(page.status, 200);
  const main = await request(server, { path: route });
  assert.equal(main.status, 200);
  assert.equal(JSON.parse(main.body).body, overview);
  const detail = await request(server, { path: `${route}?${query}` });
  assert.equal(detail.status, 200);
  assert.equal(JSON.parse(detail.body).body, '# Detail\n\n[Overview](../DESIGN.md)');
  assert.equal(JSON.parse(detail.body).relative_path, `.emeth/designs/${id}/${file}`);
  assert.equal((await request(server, { path: `${route}?file=missing.md` })).status, 409);
  assert.equal((await request(server, { path: `${route}?file=unlisted.md` })).status, 404);
  assert.equal((await request(server, { path: `${route}?file=..%2FUNREGISTERED.md` })).status, 404);
});
