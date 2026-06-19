// CLIP-leverandør: ekte visuell likhet, kjørt lokalt med Transformers.js,
// nå farge- og kategoribevisst slik at treffene blir SAMME plaggtype og
// SÅ LIK FARGE som mulig.
//
// Strategi:
//   1. Regn ut CLIP-likhet (form/utseende) og fargelikhet (CIELAB) for hvert plagg.
//   2. Forutsi plaggtypen ved flertallsvalg blant de mest visuelt like.
//   3. Behold samme plaggtype, og ranger den på en kombinasjon der farge
//      vektes høyt – så samme farge havner øverst.

import { cosineSimilarity, toMatchScore } from '../similarity.js';
import { classifyColor, colorNameScore } from '../color.js';
import { analyzeImageBuffer } from '../clip-model.js';

// Hvor mye farge vs. form teller i den endelige rangeringen innen plaggtypen.
const COLOR_WEIGHT = 0.5;
const SHAPE_WEIGHT = 0.5;
// Hvor mange av de mest like plaggene som "stemmer" på plaggtype.
const VOTE_K = 8;

export function createClipProvider(catalog, embeddings) {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const entries = embeddings
    ? Object.entries(embeddings)
        .filter(([id]) => byId.has(id))
        // bakoverkompatibel: gammelt format var bare en vektor
        .map(([id, v]) => ({
          id,
          product: byId.get(id),
          e: Array.isArray(v) ? v : v.e,
          c: Array.isArray(v) ? null : v.c,
        }))
    : [];

  function predictCategory(scored) {
    const sorted = [...scored].sort((a, b) => b.shape - a.shape);
    const best = sorted[0]?.shape ?? 0;
    // Bare plagg som er nesten like nær som det aller nærmeste får stemme,
    // og stemmen vektes bratt (shape^8) slik at de nærmeste dominerer.
    const votes = new Map();
    for (const s of sorted.slice(0, VOTE_K)) {
      if (!s.product.category) continue;
      if (s.shape < best - 0.06) break;
      votes.set(s.product.category, (votes.get(s.product.category) || 0) + s.shape ** 8);
    }
    let winner = null, bestVotes = -1;
    for (const [cat, v] of votes) {
      if (v > bestVotes) { winner = cat; bestVotes = v; }
    }
    return winner;
  }

  return {
    id: 'clip',
    label: 'CLIP – samme type og farge (lokal)',
    available: entries.length > 0,
    async search(buffer, { limit = 12 } = {}) {
      const { embedding, colorLab } = await analyzeImageBuffer(buffer);
      const queryColor = classifyColor(colorLab);

      const scored = entries.map((entry) => {
        const shape = toMatchScore(cosineSimilarity(embedding, entry.e));
        const color = colorNameScore(queryColor, entry.product.color);
        return { product: entry.product, shape, color };
      });

      const predicted = predictCategory(scored);

      // Behold samme plaggtype; fall bare tilbake hvis kategorien er (nesten) tom.
      let pool = predicted ? scored.filter((s) => s.product.category === predicted) : scored;
      if (pool.length < 2) pool = scored;

      const ranked = pool
        .map((s) => ({
          product: s.product,
          shape: s.shape,
          color: s.color,
          similarity: SHAPE_WEIGHT * s.shape + COLOR_WEIGHT * s.color,
        }))
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, limit);

      return ranked.map((r) => ({
        product: r.product,
        similarity: r.similarity,
        colorSim: r.color,
        shapeSim: r.shape,
      }));
    },
  };
}
