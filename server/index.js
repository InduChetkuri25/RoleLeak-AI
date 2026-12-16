import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import express from 'express';
import { actions, contracts, evaluate, identities, initialRules, resourceTypes, resources, roles, runContracts } from './model.js';
import { scenarioSchema, versionSchema } from './schema.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const dbFile = process.env.ROLELEAK_DB || path.join(root, 'data', 'roleleak.sqlite');
if (dbFile !== ':memory:') mkdirSync(path.dirname(dbFile), { recursive: true });
const db = new DatabaseSync(dbFile);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS policy_versions (
    id INTEGER PRIMARY KEY, created_at TEXT NOT NULL, rules TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS check_runs (
    id INTEGER PRIMARY KEY, version INTEGER NOT NULL REFERENCES policy_versions(id),
    created_at TEXT NOT NULL, results TEXT NOT NULL
  );
`);
const now = () => new Date().toISOString();
const getVersion = (number) => {
  const row = number
    ? db.prepare('SELECT * FROM policy_versions WHERE id = ?').get(number)
    : db.prepare('SELECT * FROM policy_versions ORDER BY id DESC LIMIT 1').get();
  return row && { id: row.id, createdAt: row.created_at, rules: JSON.parse(row.rules) };
};
const insertVersion = db.prepare('INSERT INTO policy_versions (created_at, rules) VALUES (?, ?)');
const insertRun = db.prepare('INSERT INTO check_runs (version, created_at, results) VALUES (?, ?, ?)');
const getRun = (row) => row && ({
  id: row.id, version: row.version, createdAt: row.created_at, results: JSON.parse(row.results),
});
if (!getVersion()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!getVersion()) {
      const created = now();
      const seeded = insertVersion.run(created, JSON.stringify(initialRules));
      insertRun.run(seeded.lastInsertRowid, created, JSON.stringify(runContracts(initialRules)));
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  });
  next();
});
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.method === 'POST' && !req.is('application/json')) return res.status(415).json({ error: 'Send application/json.' });
  if (req.method === 'POST' && req.get('sec-fetch-site') === 'cross-site') return res.status(403).json({ error: 'Cross-site requests are disabled.' });
  next();
});
app.use('/api', express.json({ limit: '96kb' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok', database: Boolean(getVersion()) }));
app.get('/api/workspace', (req, res) => {
  const version = getVersion();
  const versions = db.prepare('SELECT id, created_at AS createdAt FROM policy_versions ORDER BY id DESC LIMIT 50').all();
  const runRows = db.prepare('SELECT * FROM check_runs ORDER BY id DESC LIMIT 100').all().map(getRun);
  const history = runRows.map(({ results, ...run }) => ({
    ...run, total: results.length, passed: results.filter((item) => item.passed).length,
  }));
  const latest = getRun(db.prepare('SELECT * FROM check_runs WHERE version = ? ORDER BY id DESC LIMIT 1').get(version.id));
  res.json({ version, versions, latest, history, identities, resources, roles, actions, resourceTypes, contractCount: contracts.length });
});
app.get('/api/policies/:id', (req, res) => {
  const id = Number(req.params.id);
  const version = Number.isSafeInteger(id) && id > 0 && getVersion(id);
  return version ? res.json(version) : res.status(404).json({ error: 'Policy version not found.' });
});
app.post('/api/policies', (req, res) => {
  const parsed = versionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const { baseVersion, rules } = parsed.data;
  db.exec('BEGIN IMMEDIATE');
  try {
    if (getVersion().id !== baseVersion) {
      db.exec('ROLLBACK');
      return res.status(409).json({ error: 'A newer version exists. Reload before saving.' });
    }
    const inserted = insertVersion.run(now(), JSON.stringify(rules));
    db.exec('COMMIT');
    return res.status(201).json(getVersion(Number(inserted.lastInsertRowid)));
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
});
app.post('/api/simulate', (req, res) => {
  const parsed = scenarioSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Choose a known identity, resource and action.' });
  const version = getVersion(parsed.data.version);
  if (!version) return res.status(404).json({ error: 'Policy version not found.' });
  return res.json({ ...evaluate(version.rules, parsed.data), version: version.id });
});
app.post('/api/checks', (req, res) => {
  const version = getVersion();
  const results = runContracts(version.rules);
  const createdAt = now();
  const inserted = insertRun.run(version.id, createdAt, JSON.stringify(results));
  res.status(201).json({ id: Number(inserted.lastInsertRowid), version: version.id, createdAt, results });
});
app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));
app.use(express.static(path.join(root, 'dist'), { index: 'index.html' }));
app.get('/{*route}', (req, res) => res.sendFile(path.join(root, 'dist', 'index.html')));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: 'Request could not be processed.' });
  console.error(error);
  return res.status(500).json({ error: 'An unexpected server error occurred.' });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`RoleLeak AI listening on port ${port}`));
