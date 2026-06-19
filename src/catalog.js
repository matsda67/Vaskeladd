import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

export const CATALOG_PATH = join(ROOT, 'data', 'catalog.json');
export const EMBEDDINGS_PATH = join(ROOT, 'data', 'embeddings.json');

export function loadCatalog() {
  return JSON.parse(readFileSync(CATALOG_PATH, 'utf8'));
}

// Forhåndsberegnede CLIP-embeddings, hvis de finnes (lag dem med `npm run embed`).
export function loadEmbeddings() {
  if (!existsSync(EMBEDDINGS_PATH)) return null;
  try {
    return JSON.parse(readFileSync(EMBEDDINGS_PATH, 'utf8'));
  } catch {
    return null;
  }
}
