// SerpApi (Google Lens) -leverandør: ekte, live treff fra hele nettets
// nettbutikker, med pris og lenke. Aktiveres automatisk når SERPAPI_KEY er satt.
//
// Google Lens slår opp på en BILDE-URL, så vi laster det opplastede bildet opp
// til en midlertidig offentlig bilde-host først (catbox.moe, med 0x0.st som
// reserve). Da virker det også lokalt uten egen offentlig server.
//
// Personvern: hvert søk sender bildet til bilde-hosten og til SerpApi/Google.

import { colorOfImageBuffer, colorOfImageUrl } from '../clip-model.js';
import { labSimilarity, classifyColor } from '../color.js';

// Vanlig nettleser-User-Agent (noen bilde-hoster avviser andre).
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/120 Safari/537.36';

function parsePrice(text) {
  if (text == null) return null;
  if (typeof text === 'number') return text;
  const cleaned = String(text).replace(/[^0-9.,]/g, '').replace(/[.,](?=\d{3}\b)/g, '');
  const value = parseFloat(cleaned.replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}

function detectCurrency(text) {
  const t = String(text || '');
  if (/kr|nok/i.test(t)) return 'NOK';
  if (t.includes('$')) return 'USD';
  if (t.includes('€')) return 'EUR';
  if (t.includes('£')) return 'GBP';
  return 'NOK';
}

// Last bildet opp til en MIDLERTIDIG offentlig URL. Begge tjenestene sletter
// bildet automatisk etter kort tid, så det ligger ikke igjen permanent.
async function hostImage(buffer) {
  // 1) litterbox (catbox sin midlertidige tjeneste) – sletter etter 1 time.
  try {
    const fd = new FormData();
    fd.append('reqtype', 'fileupload');
    fd.append('time', '1h');
    fd.append('fileToUpload', new Blob([buffer]), 'upload.jpg');
    const res = await fetch('https://litterbox.catbox.moe/resources/internals/api.php', {
      method: 'POST', body: fd, headers: { 'User-Agent': UA },
    });
    if (res.ok) {
      const url = (await res.text()).trim();
      if (url.startsWith('http')) return url;
    }
  } catch { /* prøv reserve */ }

  // 2) uguu.se (reserve) – sletter etter noen timer.
  const fd = new FormData();
  fd.append('files[]', new Blob([buffer]), 'upload.jpg');
  const res = await fetch('https://uguu.se/upload.php', {
    method: 'POST', body: fd, headers: { 'User-Agent': UA },
  });
  if (res.ok) {
    const data = await res.json().catch(() => null);
    const url = data?.files?.[0]?.url;
    if (url && url.startsWith('http')) return url;
  }
  throw new Error('Kunne ikke laste bildet opp til en offentlig URL');
}

export function createSerpapiProvider() {
  const key = process.env.SERPAPI_KEY;

  return {
    id: 'serpapi',
    label: 'Google Lens – live treff fra ekte nettbutikker',
    available: Boolean(key),
    async search(buffer, { limit = 24 } = {}) {
      if (!key) throw new Error('SERPAPI_KEY mangler');

      const imageUrl = process.env.PUBLIC_BASE_URL
        ? process.env.PUBLIC_BASE_URL // forhåndsbestemt URL hvis satt
        : await hostImage(buffer);

      const params = new URLSearchParams({
        engine: 'google_lens',
        url: imageUrl,
        api_key: key,
        hl: 'no',
        country: 'no',
      });
      const res = await fetch(`https://serpapi.com/search.json?${params}`, {
        headers: { 'User-Agent': UA },
      });
      if (!res.ok) throw new Error(`SerpApi svarte ${res.status}`);
      const data = await res.json();
      if (data.error) throw new Error(`SerpApi: ${data.error}`);

      const matches =
        data.visual_matches || data.products || data.shopping_results || [];
      const results = matches.map((m, i) => {
        const price =
          m.price?.extracted_value ??
          parsePrice(m.price?.value) ??
          parsePrice(m.price);
        return {
          product: {
            id: `serp-${i}`,
            name: m.title || 'Plagg',
            store: m.source || 'Nettbutikk',
            price,
            currency: m.price?.currency
              ? detectCurrency(m.price.currency)
              : detectCurrency(m.price?.value),
            category: null,
            color: null,
            productUrl: m.link,
            imageUrl: m.thumbnail,
          },
          // Google Lens gir treffene i visuell likhetsrekkefølge.
          similarity: Math.max(0.4, 0.98 - i * 0.02),
        };
      });

      // Behold treff med pris (det er prissammenligning vi er ute etter).
      const withPrice = results.filter((r) => r.product.price != null);
      const top = (withPrice.length ? withPrice : results).slice(0, limit);

      // Farge/type-re-rangering oppå Lens: Lens gir allerede samme plaggtype,
      // så vi trekker ut fargen fra hvert produktbilde og løfter samme farge
      // som det opplastede plagget øverst.
      return rerankByColor(buffer, top);
    },
  };
}

// Vekt mellom Lens' visuelle rekkefølge (form/type) og fargelikhet.
const LENS_WEIGHT = 0.45;
const COLOR_WEIGHT = 0.55;

export async function rerankByColor(buffer, results) {
  let queryLab;
  try {
    queryLab = await colorOfImageBuffer(buffer);
  } catch {
    return results; // klarte ikke lese farge -> behold Lens-rekkefølgen
  }

  const enriched = await Promise.all(
    results.map(async (r) => {
      let colorSim = 0.5;
      let color = null;
      try {
        if (r.product.imageUrl) {
          const lab = await colorOfImageUrl(r.product.imageUrl);
          colorSim = labSimilarity(queryLab, lab);
          color = classifyColor(lab);
        }
      } catch {
        /* uten farge: nøytral colorSim */
      }
      return {
        product: { ...r.product, color },
        colorSim,
        similarity: LENS_WEIGHT * r.similarity + COLOR_WEIGHT * colorSim,
      };
    })
  );

  enriched.sort((a, b) => b.similarity - a.similarity);
  return enriched;
}
