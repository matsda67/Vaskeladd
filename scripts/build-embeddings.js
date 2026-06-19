// Forhåndsberegner CLIP-embeddings for alle plagg i katalogen og lagrer dem
// i data/embeddings.json. Kjør én gang (krever internett til modell + bilder):
//
//   npm run embed
//
// Etterpå bruker serveren CLIP-leverandøren for ekte visuell likhet.

import { writeFileSync } from 'node:fs';
import { loadCatalog, EMBEDDINGS_PATH } from '../src/catalog.js';
import { analyzeImageUrl } from '../src/clip-model.js';

const catalog = loadCatalog();
const embeddings = {};

console.log(`Lager embeddings for ${catalog.length} plagg ...`);
for (const product of catalog) {
  process.stdout.write(`  ${product.id} (${product.store}) ... `);
  try {
    const { embedding, colorLab } = await analyzeImageUrl(product.imageUrl);
    embeddings[product.id] = { e: embedding, c: colorLab };
    console.log('ok');
  } catch (err) {
    console.log(`HOPPET OVER (${err.message})`);
  }
}

writeFileSync(EMBEDDINGS_PATH, JSON.stringify(embeddings));
console.log(`\nLagret ${Object.keys(embeddings).length} embeddings til ${EMBEDDINGS_PATH}`);
