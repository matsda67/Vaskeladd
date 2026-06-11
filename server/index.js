const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const db = new Database(path.join(__dirname, 'calling.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    company TEXT,
    email TEXT,
    type TEXT NOT NULL CHECK(type IN ('B2B','B2C')),
    call_type TEXT NOT NULL CHECK(call_type IN ('cold','warm')),
    status TEXT NOT NULL DEFAULT 'ny' CHECK(status IN ('ny','interessert','ikke_interessert','rappell','avtale','ferdig')),
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    last_called_at TEXT
  );

  CREATE TABLE IF NOT EXISTS call_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    outcome TEXT NOT NULL CHECK(outcome IN ('interessert','ikke_interessert','rappell','avtale','ikke_svar','feil_nummer')),
    notes TEXT,
    called_at TEXT DEFAULT (datetime('now'))
  );
`);

// Contacts
app.get('/api/contacts', (req, res) => {
  const { type, call_type, status, search } = req.query;
  let sql = 'SELECT * FROM contacts WHERE 1=1';
  const params = [];
  if (type) { sql += ' AND type = ?'; params.push(type); }
  if (call_type) { sql += ' AND call_type = ?'; params.push(call_type); }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  if (search) { sql += ' AND (name LIKE ? OR phone LIKE ? OR company LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  sql += ' ORDER BY created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/contacts', (req, res) => {
  const { name, phone, company, email, type, call_type, notes } = req.body;
  if (!name || !phone || !type || !call_type) return res.status(400).json({ error: 'Manglende felt' });
  const result = db.prepare(
    'INSERT INTO contacts (name, phone, company, email, type, call_type, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(name, phone, company || null, email || null, type, call_type, notes || null);
  res.json(db.prepare('SELECT * FROM contacts WHERE id = ?').get(result.lastInsertRowid));
});

app.put('/api/contacts/:id', (req, res) => {
  const { name, phone, company, email, type, call_type, status, notes } = req.body;
  db.prepare(
    'UPDATE contacts SET name=?, phone=?, company=?, email=?, type=?, call_type=?, status=?, notes=? WHERE id=?'
  ).run(name, phone, company || null, email || null, type, call_type, status, notes || null, req.params.id);
  res.json(db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id));
});

app.delete('/api/contacts/:id', (req, res) => {
  db.prepare('DELETE FROM contacts WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Call logs
app.get('/api/contacts/:id/logs', (req, res) => {
  res.json(db.prepare('SELECT * FROM call_logs WHERE contact_id = ? ORDER BY called_at DESC').all(req.params.id));
});

app.post('/api/contacts/:id/logs', (req, res) => {
  const { outcome, notes } = req.body;
  if (!outcome) return res.status(400).json({ error: 'Manglende utfall' });
  const result = db.prepare(
    'INSERT INTO call_logs (contact_id, outcome, notes) VALUES (?, ?, ?)'
  ).run(req.params.id, outcome, notes || null);
  db.prepare("UPDATE contacts SET last_called_at = datetime('now'), status = ? WHERE id = ?").run(
    ['avtale','ferdig'].includes(outcome) ? outcome : outcome === 'ikke_interessert' ? 'ikke_interessert' : outcome === 'rappell' ? 'rappell' : outcome === 'interessert' ? 'interessert' : 'ny',
    req.params.id
  );
  res.json(db.prepare('SELECT * FROM call_logs WHERE id = ?').get(result.lastInsertRowid));
});

// Stats
app.get('/api/stats', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) as n FROM contacts').get().n;
  const byStatus = db.prepare('SELECT status, COUNT(*) as n FROM contacts GROUP BY status').all();
  const byType = db.prepare('SELECT type, COUNT(*) as n FROM contacts GROUP BY type').all();
  const callsToday = db.prepare("SELECT COUNT(*) as n FROM call_logs WHERE date(called_at)=date('now')").get().n;
  res.json({ total, byStatus, byType, callsToday });
});

const PORT = 3001;
app.listen(PORT, () => console.log(`Server kjørt på port ${PORT}`));
