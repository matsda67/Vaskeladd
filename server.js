import express from 'express';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { loadCatalog, loadEmbeddings } from './src/catalog.js';
import { createMockProvider } from './src/providers/mock.js';
import { createClipProvider } from './src/providers/clip.js';
import { createSerpapiProvider } from './src/providers/serpapi.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

const catalog = loadCatalog();
const embeddings = loadEmbeddings();

const mock = createMockProvider(catalog);
const clip = createClipProvider(catalog, embeddings);
const serpapi = createSerpapiProvider();

// Rekkefølge = prioritet når klienten ikke ber om en spesifikk leverandør.
const providers = [serpapi, clip, mock];

function pickProvider(requested) {
  if (requested) {
    const p = providers.find((x) => x.id === requested);
    if (p && p.available) return p;
  }
  return providers.find((p) => p.available) || mock;
}

// Bygg et lite sammendrag for prissammenligning – aller helst på tvers av
// butikker for SAMME plaggtype og SAMME farge som det øverste treffet.
function buildSummary(results) {
  if (results.length === 0) return null;
  const top = results[0];
  const topCategory = top.category;
  let group = topCategory
    ? results.filter((r) => r.category === topCategory)
    : results;
  // Snevre inn til samme fargefamilie hvis vi har fargescore.
  if (typeof top.colorSim === 'number') {
    const sameColor = group.filter(
      (r) => typeof r.colorSim === 'number' && r.colorSim >= top.colorSim - 0.12
    );
    if (sameColor.length >= 2) group = sameColor;
  }
  const withPrice = group.filter((r) => typeof r.price === 'number');
  if (withPrice.length === 0) return { topCategory, count: group.length };

  const cheapest = withPrice.reduce((a, b) => (b.price < a.price ? b : a));
  const dearest = withPrice.reduce((a, b) => (b.price > a.price ? b : a));
  return {
    topCategory,
    count: group.length,
    cheapest: { id: cheapest.id, name: cheapest.name, store: cheapest.store, price: cheapest.price, currency: cheapest.currency },
    dearest: { id: dearest.id, name: dearest.name, store: dearest.store, price: dearest.price, currency: dearest.currency },
    savings: dearest.price - cheapest.price,
  };
}

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
});

app.use(express.static(join(__dirname, 'public')));

app.get('/api/status', (req, res) => {
  res.json({
    catalogSize: catalog.length,
    providers: providers.map((p) => ({ id: p.id, label: p.label, available: p.available })),
    active: pickProvider().id,
  });
});

app.post('/api/search', upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Ingen bildefil lastet opp (felt: image).' });
  }
  const provider = pickProvider(req.body.provider || req.query.provider);

  try {
    const scored = await provider.search(req.file.buffer, { limit: 12 });
    const results = scored.map(({ product, similarity, colorSim }) => ({
      ...product,
      similarity,
      colorSim,
      similarityPct: Math.round(similarity * 100),
    }));
    res.json({
      provider: { id: provider.id, label: provider.label },
      results,
      summary: buildSummary(results),
    });
  } catch (err) {
    console.error('Søk feilet:', err);
    // Fall tilbake til neste tilgjengelige motor (helst CLIP, ellers mock).
    const fallback = [clip, mock].find((p) => p.available && p.id !== provider.id);
    if (fallback) {
      try {
        const scored = await fallback.search(req.file.buffer, { limit: 12 });
        const results = scored.map(({ product, similarity, colorSim }) => ({
          ...product,
          similarity,
          colorSim,
          similarityPct: Math.round(similarity * 100),
        }));
        return res.json({
          provider: { id: fallback.id, label: fallback.label + ' (reserve)' },
          results,
          summary: buildSummary(results),
          warning: `«${provider.label}» feilet (${err.message}). Viser ${fallback.label} i stedet.`,
        });
      } catch {
        /* faller gjennom */
      }
    }
    res.status(500).json({ error: 'Søket feilet: ' + err.message });
  }
});

app.listen(PORT, () => {
  const active = pickProvider();
  console.log(`\n  Plaggjakt kjører på  http://localhost:${PORT}`);
  console.log(`  Katalog: ${catalog.length} plagg`);
  console.log(`  Aktiv søkemotor: ${active.label}`);
  console.log(`  Tilgjengelige motorer: ${providers.filter((p) => p.available).map((p) => p.id).join(', ') || 'ingen'}\n`);
});
