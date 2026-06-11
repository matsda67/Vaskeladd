import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API = 'http://localhost:3001/api';

const STATUS_LABELS = {
  ny: 'Ny',
  interessert: 'Interessert',
  ikke_interessert: 'Ikke interessert',
  rappell: 'Rappell',
  avtale: 'Avtale',
  ferdig: 'Ferdig',
};

const STATUS_COLORS = {
  ny: '#6c757d',
  interessert: '#28a745',
  ikke_interessert: '#dc3545',
  rappell: '#fd7e14',
  avtale: '#007bff',
  ferdig: '#6610f2',
};

const OUTCOME_OPTIONS = [
  { value: 'interessert', label: 'Interessert' },
  { value: 'ikke_interessert', label: 'Ikke interessert' },
  { value: 'rappell', label: 'Rappell' },
  { value: 'avtale', label: 'Avtale!' },
  { value: 'ikke_svar', label: 'Ikke svar' },
  { value: 'feil_nummer', label: 'Feil nummer' },
];

function Badge({ value, labels, colors }) {
  return (
    <span className="badge" style={{ background: colors[value] || '#888' }}>
      {labels[value] || value}
    </span>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div className="stat-card" style={{ borderTop: `4px solid ${color}` }}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function ContactForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial || {
    name: '', phone: '', company: '', email: '',
    type: 'B2C', call_type: 'cold', notes: '',
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{initial ? 'Rediger kontakt' : 'Ny kontakt'}</h2>
        <div className="form-grid">
          <label>Navn *<input value={form.name} onChange={e => set('name', e.target.value)} /></label>
          <label>Telefon *<input value={form.phone} onChange={e => set('phone', e.target.value)} /></label>
          <label>Firma<input value={form.company} onChange={e => set('company', e.target.value)} /></label>
          <label>E-post<input value={form.email} onChange={e => set('email', e.target.value)} /></label>
          <label>Type
            <select value={form.type} onChange={e => set('type', e.target.value)}>
              <option value="B2C">B2C</option>
              <option value="B2B">B2B</option>
            </select>
          </label>
          <label>Kall-type
            <select value={form.call_type} onChange={e => set('call_type', e.target.value)}>
              <option value="cold">Cold</option>
              <option value="warm">Warm</option>
            </select>
          </label>
          <label className="full">Notater<textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={3} /></label>
        </div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onCancel}>Avbryt</button>
          <button className="btn-primary" onClick={() => onSave(form)}>Lagre</button>
        </div>
      </div>
    </div>
  );
}

function CallLogModal({ contact, onClose }) {
  const [logs, setLogs] = useState([]);
  const [outcome, setOutcome] = useState('interessert');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    axios.get(`${API}/contacts/${contact.id}/logs`).then(r => setLogs(r.data));
  }, [contact.id]);

  const save = async () => {
    await axios.post(`${API}/contacts/${contact.id}/logs`, { outcome, notes });
    const r = await axios.get(`${API}/contacts/${contact.id}/logs`);
    setLogs(r.data);
    setNotes('');
    onClose(true);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal wide">
        <h2>Ring — {contact.name}</h2>
        <div className="phone-big">📞 {contact.phone}</div>
        {contact.company && <div className="contact-meta">{contact.company} · {contact.type} · {contact.call_type}</div>}
        {contact.notes && <div className="script-box"><strong>Notater:</strong> {contact.notes}</div>}

        <div className="script-box">
          <strong>Script ({contact.call_type === 'cold' ? 'Cold call' : 'Warm call'} — {contact.type})</strong>
          <p>{contact.call_type === 'cold'
            ? `Hei, jeg heter [navn] og ringer fra Vaskeladd. Grunnen til at jeg ringer er at vi ${contact.type === 'B2B' ? 'jobber med bedrifter som din for å tilby...' : 'kontakter deg fordi du kan spare tid og penger på...'}`
            : `Hei ${contact.name.split(' ')[0]}, hyggelig å ta kontakt igjen! Sist vi snakket diskuterte vi... Har du hatt tid til å tenke på det?`
          }</p>
        </div>

        <h3>Logg utfall</h3>
        <div className="outcome-grid">
          {OUTCOME_OPTIONS.map(o => (
            <button
              key={o.value}
              className={`outcome-btn ${outcome === o.value ? 'selected' : ''}`}
              onClick={() => setOutcome(o.value)}
            >{o.label}</button>
          ))}
        </div>
        <textarea placeholder="Notater til denne samtalen..." value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="full-width" />

        <h3>Tidligere samtaler</h3>
        {logs.length === 0 ? <p className="muted">Ingen samtaler ennå</p> : (
          <ul className="log-list">
            {logs.map(l => (
              <li key={l.id}>
                <span className="badge" style={{ background: '#444' }}>{OUTCOME_OPTIONS.find(o => o.value === l.outcome)?.label || l.outcome}</span>
                <span className="log-date">{l.called_at?.slice(0, 16).replace('T', ' ')}</span>
                {l.notes && <span className="log-notes"> — {l.notes}</span>}
              </li>
            ))}
          </ul>
        )}

        <div className="modal-actions">
          <button className="btn-secondary" onClick={() => onClose(false)}>Lukk</button>
          <button className="btn-primary" onClick={save}>Lagre samtale</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [contacts, setContacts] = useState([]);
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({ type: '', call_type: '', status: '', search: '' });
  const [showForm, setShowForm] = useState(false);
  const [editContact, setEditContact] = useState(null);
  const [callContact, setCallContact] = useState(null);
  const [view, setView] = useState('contacts');

  const load = async () => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    const [cr, sr] = await Promise.all([
      axios.get(`${API}/contacts`, { params }),
      axios.get(`${API}/stats`),
    ]);
    setContacts(cr.data);
    setStats(sr.data);
  };

  useEffect(() => { load(); }, [filters]);

  const saveContact = async (form) => {
    if (editContact) await axios.put(`${API}/contacts/${editContact.id}`, form);
    else await axios.post(`${API}/contacts`, form);
    setShowForm(false);
    setEditContact(null);
    load();
  };

  const deleteContact = async (id) => {
    if (!window.confirm('Slett kontakten?')) return;
    await axios.delete(`${API}/contacts/${id}`);
    load();
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-title">📞 Vaskeladd Calling</div>
        <nav>
          <button className={view === 'contacts' ? 'nav-active' : ''} onClick={() => setView('contacts')}>Kontakter</button>
          <button className={view === 'stats' ? 'nav-active' : ''} onClick={() => setView('stats')}>Statistikk</button>
        </nav>
      </header>

      {view === 'stats' && stats && (
        <div className="content">
          <h2>Statistikk</h2>
          <div className="stats-grid">
            <StatCard label="Totalt kontakter" value={stats.total} color="#007bff" />
            <StatCard label="Samtaler i dag" value={stats.callsToday} color="#28a745" />
            {stats.byStatus.map(s => (
              <StatCard key={s.status} label={STATUS_LABELS[s.status]} value={s.n} color={STATUS_COLORS[s.status]} />
            ))}
          </div>
          <h2>Fordeling type</h2>
          <div className="stats-grid">
            {stats.byType.map(t => (
              <StatCard key={t.type} label={t.type} value={t.n} color={t.type === 'B2B' ? '#6610f2' : '#fd7e14'} />
            ))}
          </div>
        </div>
      )}

      {view === 'contacts' && (
        <div className="content">
          <div className="toolbar">
            <input
              className="search"
              placeholder="Søk navn, tlf, firma..."
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
            />
            <select value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}>
              <option value="">Alle typer</option>
              <option value="B2C">B2C</option>
              <option value="B2B">B2B</option>
            </select>
            <select value={filters.call_type} onChange={e => setFilters(f => ({ ...f, call_type: e.target.value }))}>
              <option value="">Cold & Warm</option>
              <option value="cold">Cold</option>
              <option value="warm">Warm</option>
            </select>
            <select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
              <option value="">Alle statuser</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button className="btn-primary" onClick={() => { setEditContact(null); setShowForm(true); }}>+ Ny kontakt</button>
          </div>

          <div className="contact-count">{contacts.length} kontakter</div>

          <div className="contact-list">
            {contacts.map(c => (
              <div key={c.id} className="contact-card">
                <div className="contact-main">
                  <div className="contact-name">{c.name}</div>
                  <div className="contact-sub">{c.phone}{c.company ? ` · ${c.company}` : ''}</div>
                  {c.last_called_at && <div className="contact-sub muted">Sist ringt: {c.last_called_at.slice(0, 16).replace('T', ' ')}</div>}
                </div>
                <div className="contact-badges">
                  <span className="badge type-badge">{c.type}</span>
                  <span className={`badge call-badge ${c.call_type}`}>{c.call_type}</span>
                  <Badge value={c.status} labels={STATUS_LABELS} colors={STATUS_COLORS} />
                </div>
                <div className="contact-actions">
                  <button className="btn-call" onClick={() => setCallContact(c)}>📞 Ring</button>
                  <button className="btn-icon" onClick={() => { setEditContact(c); setShowForm(true); }}>✏️</button>
                  <button className="btn-icon danger" onClick={() => deleteContact(c.id)}>🗑️</button>
                </div>
              </div>
            ))}
            {contacts.length === 0 && <div className="empty">Ingen kontakter funnet. Legg til en ny!</div>}
          </div>
        </div>
      )}

      {(showForm || editContact) && (
        <ContactForm
          initial={editContact}
          onSave={saveContact}
          onCancel={() => { setShowForm(false); setEditContact(null); }}
        />
      )}

      {callContact && (
        <CallLogModal
          contact={callContact}
          onClose={(changed) => { setCallContact(null); if (changed) load(); }}
        />
      )}
    </div>
  );
}
