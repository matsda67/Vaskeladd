// Små hjelpefunksjoner for vektorlikhet.

export function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Gjør en cosine-likhet (-1..1) om til en hyggeligere 0..1 "match"-score.
export function toMatchScore(cosine) {
  return Math.max(0, Math.min(1, (cosine + 1) / 2));
}
