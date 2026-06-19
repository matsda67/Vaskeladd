// Mock-leverandør: krever ingen modell eller API-nøkkel og fungerer alltid.
// Den "analyserer" ikke bildet på ekte, men velger deterministisk en
// plaggkategori ut fra bildets innhold, slik at flyten kan demonstreres:
// last opp bilde -> få lignende plagg på tvers av butikker, sortert på pris.

import { createHash } from 'node:crypto';

function hashToInt(buffer) {
  const hex = createHash('sha1').update(buffer).digest('hex').slice(0, 8);
  return parseInt(hex, 16);
}

export function createMockProvider(catalog) {
  const categories = [...new Set(catalog.map((p) => p.category))];

  return {
    id: 'mock',
    label: 'Demo-modus (uten ekte bildegjenkjenning)',
    available: true,
    async search(buffer, { limit = 12 } = {}) {
      const seed = hashToInt(buffer);
      const primary = categories[seed % categories.length];
      const secondary = categories[(seed >> 3) % categories.length];

      const scored = catalog.map((product) => {
        let base;
        if (product.category === primary) base = 0.9;
        else if (product.category === secondary) base = 0.55;
        else base = 0.2;
        // litt deterministisk variasjon per plagg
        const jitter = ((hashToInt(Buffer.from(product.id + seed)) % 100) / 1000);
        return { product, similarity: Math.min(0.99, base + jitter) };
      });

      scored.sort((a, b) => b.similarity - a.similarity);
      return scored.slice(0, limit);
    },
  };
}
