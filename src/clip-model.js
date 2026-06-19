// Tynt lag rundt Transformers.js for å analysere et bilde lokalt:
// både CLIP-bilde-embedding (visuell likhet) og dominerende farge (CIELAB).
// Modellen lastes ned første gang og caches på disk. Hvis pakken eller
// nedlastingen ikke er tilgjengelig, kaster funksjonene en feil som
// kalleren håndterer (og faller tilbake til mock-modus).

import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dominantLabFromPixels } from './color.js';

const MODEL_ID = 'Xenova/clip-vit-base-patch32';

let _modulePromise = null;
let _processor = null;
let _model = null;
let _RawImage = null;

async function loadTransformers() {
  if (_modulePromise) return _modulePromise;
  _modulePromise = (async () => {
    const tf = await import('@xenova/transformers');
    tf.env.allowLocalModels = false;
    const { AutoProcessor, CLIPVisionModelWithProjection, RawImage } = tf;
    _processor = await AutoProcessor.from_pretrained(MODEL_ID);
    _model = await CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, {
      quantized: true,
    });
    _RawImage = RawImage;
  })();
  return _modulePromise;
}

// Lett laster som bare henter RawImage-klassen (ingen modellnedlasting) – brukt
// til ren fargeuttrekking, f.eks. på live produktbilder.
let _rawImagePromise = null;
async function loadRawImage() {
  if (_RawImage) return _RawImage;
  if (!_rawImagePromise) {
    _rawImagePromise = (async () => {
      const tf = await import('@xenova/transformers');
      tf.env.allowLocalModels = false;
      _RawImage = tf.RawImage;
      return _RawImage;
    })();
  }
  return _rawImagePromise;
}

async function colorOfRawImage(image) {
  const small = await image.clone().rgb().resize(48, 48);
  return dominantLabFromPixels(small.data, small.width, small.height);
}

// Dominerende farge (CIELAB) fra en bilde-URL – kun dekoding, ingen modell.
export async function colorOfImageUrl(url) {
  const RawImage = await loadRawImage();
  return colorOfRawImage(await RawImage.read(url));
}

// Dominerende farge (CIELAB) fra en bildebuffer – kun dekoding, ingen modell.
export async function colorOfImageBuffer(buffer) {
  const RawImage = await loadRawImage();
  const dir = mkdtempSync(join(tmpdir(), 'plagg-'));
  const file = join(dir, 'upload.img');
  try {
    writeFileSync(file, buffer);
    return colorOfRawImage(await RawImage.read(file));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Returnerer { embedding: number[], colorLab: [L,a,b] } fra ett bildedekode.
async function analyzeRawImage(rawImage) {
  const inputs = await _processor(rawImage);
  const { image_embeds } = await _model(inputs);
  const embedding = Array.from(image_embeds.data);

  const small = await rawImage.clone().rgb().resize(48, 48);
  const colorLab = dominantLabFromPixels(small.data, small.width, small.height);

  return { embedding, colorLab };
}

export async function analyzeImageUrl(url) {
  await loadTransformers();
  const image = await _RawImage.read(url);
  return analyzeRawImage(image);
}

export async function analyzeImageBuffer(buffer) {
  await loadTransformers();
  // RawImage leser enklest fra fil – skriv bufferen til en temp-fil.
  const dir = mkdtempSync(join(tmpdir(), 'plagg-'));
  const file = join(dir, 'upload.img');
  try {
    writeFileSync(file, buffer);
    const image = await _RawImage.read(file);
    return analyzeRawImage(image);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
