// Fargeverktøy: trekker ut dominerende farge fra et OPPLASTET bilde, klassifiserer
// den til et fargenavn, og sammenligner mot katalogens håndlagde fargemerkelapper.
//
// Hvorfor merkelapper for katalogen? Mange katalogbilder viser plagget på en modell,
// og hud/hår "stjeler" fargeuttrekket. Katalogens `color`-felt er derimot korrekt.
// Vi trenger derfor bare å bestemme fargen på det bildet brukeren laster opp.

function srgbToLinear(c) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function rgbToLab(r, g, b) {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  let x = R * 0.4124 + G * 0.3576 + B * 0.1805;
  let y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let z = R * 0.0193 + G * 0.1192 + B * 0.9505;
  x /= 0.95047; z /= 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labDistance(a, b) {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

// 0..1 der 1 = identisk farge. Brukes når begge fargene er trukket ut fra
// ekte bilder på samme måte (f.eks. opplastet bilde vs. live produktbilde).
export function labSimilarity(a, b) {
  return Math.max(0, 1 - labDistance(a, b) / 50);
}

// Navngitte farger (samme navn som brukes i data/catalog.json) -> representativ RGB.
const COLOR_RGB = {
  svart: [25, 25, 28],
  hvit: [245, 245, 245],
  kremhvit: [236, 226, 202],
  beige: [206, 186, 151],
  tan: [192, 150, 110],
  brun: [110, 76, 50],
  grå: [140, 140, 142],
  grønn: [70, 115, 85],
  blå: [95, 140, 195],
  marineblå: [38, 50, 90],
  rosa: [232, 170, 190],
  rød: [180, 45, 45],
  gul: [222, 200, 70],
  oransje: [220, 130, 50],
  lilla: [120, 80, 150],
};
const CENTROIDS = Object.fromEntries(
  Object.entries(COLOR_RGB).map(([name, rgb]) => [name, rgbToLab(...rgb)])
);

// Fargefamilier som regnes som "ganske like".
const FAMILIES = [
  ['blå', 'marineblå'],
  ['beige', 'tan', 'kremhvit', 'brun'],
  ['svart', 'grå'],
  ['hvit', 'kremhvit', 'grå'],
];
function related(a, b) {
  return FAMILIES.some((f) => f.includes(a) && f.includes(b));
}

// Mønstre der fargematch ikke gir mening – la formen avgjøre.
const PATTERNS = new Set(['blomstret', 'stripet']);

// Klassifiser en LAB-farge til nærmeste navngitte farge.
export function classifyColor(lab) {
  let best = null, bestD = Infinity;
  for (const [name, c] of Object.entries(CENTROIDS)) {
    const d = labDistance(lab, c);
    if (d < bestD) { bestD = d; best = name; }
  }
  return best;
}

// Score 0..1 for hvor godt fargen på opplastet bilde matcher et katalogplagg.
export function colorNameScore(queryColor, itemColor) {
  if (!itemColor || PATTERNS.has(itemColor)) return 0.55; // mønster: nøytral
  if (!queryColor) return 0.5;
  if (queryColor === itemColor) return 1;
  if (related(queryColor, itemColor)) return 0.6;
  const a = CENTROIDS[queryColor], b = CENTROIDS[itemColor];
  if (a && b) return Math.max(0.1, 0.5 * (1 - labDistance(a, b) / 120));
  return 0.2;
}

function median(arr) {
  const s = [...arr].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
}

// Anslå bakgrunnsfargen fra de fire hjørnene.
function cornerBackground(data, width, height) {
  const s = 0.08;
  let L = 0, A = 0, B = 0, n = 0;
  for (const [bx, by] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x0 = bx ? Math.floor((1 - s) * width) : 0;
    const x1 = bx ? width : Math.ceil(s * width);
    const y0 = by ? Math.floor((1 - s) * height) : 0;
    const y1 = by ? height : Math.ceil(s * height);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * width + x) * 3;
        const lab = rgbToLab(data[i], data[i + 1], data[i + 2]);
        L += lab[0]; A += lab[1]; B += lab[2]; n++;
      }
    }
  }
  return n ? [L / n, A / n, B / n] : null;
}

// Dominerende farge fra rå RGB-piksler (Uint8, w*h*3).
// Tar medianen i et sentralt plagg-område, men dropper piksler som ligner
// bakgrunnen (anslått fra hjørnene). Dette håndterer både lyst plagg på mørk
// bakgrunn og omvendt, og lar hud/hår/bakgrunn ikke styre fargen.
export function dominantLabFromPixels(data, width, height) {
  const bg = cornerBackground(data, width, height);
  const collect = (x0, x1, y0, y1, bgDist) => {
    const Ls = [], As = [], Bs = [];
    for (let y = Math.floor(y0 * height); y < y1 * height; y++) {
      for (let x = Math.floor(x0 * width); x < x1 * width; x++) {
        const i = (y * width + x) * 3;
        const lab = rgbToLab(data[i], data[i + 1], data[i + 2]);
        if (bg && bgDist > 0 && labDistance(lab, bg) < bgDist) continue;
        Ls.push(lab[0]); As.push(lab[1]); Bs.push(lab[2]);
      }
    }
    return Ls.length >= 8 ? [median(Ls), median(As), median(Bs)] : null;
  };
  // Sentralt plagg-område med bakgrunnsfjerning, så bredere, så uten fjerning.
  return (
    collect(0.28, 0.72, 0.34, 0.82, 16) ||
    collect(0.2, 0.8, 0.2, 0.9, 16) ||
    collect(0.28, 0.72, 0.34, 0.82, 0) ||
    collect(0, 1, 0, 1, 0) ||
    [50, 0, 0]
  );
}
