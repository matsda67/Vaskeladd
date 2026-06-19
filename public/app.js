const fileInput = document.getElementById('fileInput');
const dropzone = document.getElementById('dropzone');
const dzInner = document.getElementById('dzInner');
const preview = document.getElementById('preview');
const searchBtn = document.getElementById('searchBtn');
const resetBtn = document.getElementById('resetBtn');
const statusEl = document.getElementById('status');
const summaryEl = document.getElementById('summary');
const resultsHead = document.getElementById('resultsHead');
const resultsEl = document.getElementById('results');
const sortEl = document.getElementById('sort');
const engineEl = document.getElementById('engine');

let selectedFile = null;
let lastResults = [];

// Vis aktiv søkemotor i toppen
fetch('/api/status')
  .then((r) => r.json())
  .then((s) => {
    const active = s.providers.find((p) => p.id === s.active);
    engineEl.innerHTML = `<span class="dot"></span>${active ? active.label : 'Klar'} · ${s.catalogSize} plagg`;
  })
  .catch(() => {});

function formatPrice(price, currency) {
  if (price == null) return 'Pris ukjent';
  try {
    return new Intl.NumberFormat('no-NO', { style: 'currency', currency: currency || 'NOK', maximumFractionDigits: 0 }).format(price);
  } catch {
    return `${price} ${currency || ''}`.trim();
  }
}

function setFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  selectedFile = file;
  const url = URL.createObjectURL(file);
  preview.src = url;
  preview.hidden = false;
  dzInner.hidden = true;
  searchBtn.disabled = false;
}

fileInput.addEventListener('change', (e) => setFile(e.target.files[0]));

['dragenter', 'dragover'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('drag'); })
);
['dragleave', 'drop'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('drag'); })
);
dropzone.addEventListener('drop', (e) => setFile(e.dataTransfer.files[0]));

function showStatus(msg, kind = '') {
  statusEl.textContent = msg;
  statusEl.className = 'status' + (kind ? ' ' + kind : '');
  statusEl.hidden = !msg;
}

searchBtn.addEventListener('click', async () => {
  if (!selectedFile) return;
  searchBtn.disabled = true;
  searchBtn.textContent = 'Søker …';
  showStatus('Analyserer bildet og leter etter lignende plagg …');
  summaryEl.hidden = true;
  resultsHead.hidden = true;
  resultsEl.innerHTML = '';

  try {
    const fd = new FormData();
    fd.append('image', selectedFile);
    const res = await fetch('/api/search', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Søket feilet');

    lastResults = data.results;
    showStatus(data.warning || '', data.warning ? 'warn' : '');
    renderSummary(data.summary);
    render();
    resetBtn.hidden = false;
  } catch (err) {
    showStatus(err.message, 'error');
  } finally {
    searchBtn.disabled = false;
    searchBtn.textContent = 'Finn lignende plagg';
  }
});

resetBtn.addEventListener('click', () => {
  selectedFile = null;
  lastResults = [];
  preview.hidden = true;
  dzInner.hidden = false;
  fileInput.value = '';
  searchBtn.disabled = true;
  resetBtn.hidden = true;
  summaryEl.hidden = true;
  resultsHead.hidden = true;
  resultsEl.innerHTML = '';
  showStatus('');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

sortEl.addEventListener('change', render);

function renderSummary(summary) {
  if (!summary || !summary.cheapest) { summaryEl.hidden = true; return; }
  const c = summary.cheapest;
  if (summary.savings > 0) {
    summaryEl.innerHTML = `
      <div>
        <div class="save-label">Billigst akkurat nå</div>
        <div class="cheapest">${c.name} hos ${c.store} – ${formatPrice(c.price, c.currency)}</div>
      </div>
      <div style="text-align:right">
        <div class="save-big">spar ${formatPrice(summary.savings, c.currency)}</div>
        <div class="save-label">mot dyreste lignende plagg</div>
      </div>`;
  } else {
    summaryEl.innerHTML = `
      <div>
        <div class="save-label">Billigst akkurat nå</div>
        <div class="cheapest">${c.name} hos ${c.store} – ${formatPrice(c.price, c.currency)}</div>
      </div>`;
  }
  summaryEl.hidden = false;
}

function render() {
  const items = [...lastResults];
  const mode = sortEl.value;
  if (mode === 'price-asc') items.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  else if (mode === 'price-desc') items.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
  else items.sort((a, b) => b.similarity - a.similarity);

  const cheapestPrice = Math.min(...items.filter((i) => i.price != null).map((i) => i.price));

  resultsEl.innerHTML = items.map((it) => {
    const isCheapest = it.price != null && it.price === cheapestPrice;
    const href = it.productUrl || '#';
    return `
      <article class="card">
        <a class="go" href="${href}" target="_blank" rel="noopener">
          <div class="thumb">
            <img src="${it.imageUrl}" alt="${it.name}" loading="lazy"
                 onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22250%22><rect width=%22100%25%22 height=%22100%25%22 fill=%22%23eee%22/></svg>'" />
            <span class="match">${it.similarityPct}% lik</span>
            ${isCheapest ? '<span class="cheap-tag">Billigst</span>' : ''}
          </div>
          <div class="body">
            <span class="store">${it.store}</span>
            <span class="name">${it.name}</span>
            <span class="price">${formatPrice(it.price, it.currency)}</span>
          </div>
        </a>
      </article>`;
  }).join('');

  resultsHead.hidden = items.length === 0;
}
