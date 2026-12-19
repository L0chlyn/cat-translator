// On-device models: a cat-sound check (YAMNet) and photo learning
// (cat detector + image fingerprint + nearest-neighbour memory).
// Everything here runs on the phone; nothing is uploaded.
import {FilesetResolver, AudioClassifier} from './vendor/mediapipe/audio_bundle.mjs';
import {FilesetResolver as VisionFiles, ObjectDetector, ImageEmbedder} from './vendor/mediapipe/vision_bundle.mjs';

const FILES = [
  {url: './vendor/mediapipe/audio-wasm/audio_wasm_internal.wasm', size: 23062221},
  {url: './vendor/mediapipe/vision-wasm/vision_wasm_internal.wasm', size: 14936533},
  {url: './models/yamnet.tflite', size: 4126810, key: 'yamnet'},
  {url: './models/mobilenet_v3_small.tflite', size: 4117670, key: 'embed'},
  {url: './models/efficientdet_lite0.tflite', size: 13836895, key: 'detect'},
];
const CAT_SOUNDS = ['Meow', 'Purr', 'Hiss', 'Caterwaul', 'Cat'];

let audio = null, detector = null, embedder = null, loading = null;

export const ready = () => !!(audio && detector && embedder);

// Download everything once (reporting progress), then start the three models.
export function load(onProgress = () => {}) {
  if (loading) return loading;
  loading = (async () => {
    const total = FILES.reduce((n, f) => n + f.size, 0);
    let got = 0;
    const bufs = {};
    for (const f of FILES) {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error('Could not download ' + f.url);
      const reader = res.body.getReader(), parts = [];
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        onProgress(Math.min(got / total, 0.99));
      }
      if (f.key) {
        const n = parts.reduce((s, p) => s + p.length, 0), all = new Uint8Array(n);
        let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
        bufs[f.key] = all;
      }
    }
    const af = await FilesetResolver.forAudioTasks('./vendor/mediapipe/audio-wasm');
    audio = await AudioClassifier.createFromOptions(af, {baseOptions: {modelAssetBuffer: bufs.yamnet}, maxResults: 10});
    const vf = await VisionFiles.forVisionTasks('./vendor/mediapipe/vision-wasm');
    detector = await ObjectDetector.createFromOptions(vf, {
      baseOptions: {modelAssetBuffer: bufs.detect}, runningMode: 'IMAGE', scoreThreshold: 0.25, categoryAllowlist: ['cat']});
    embedder = await ImageEmbedder.createFromOptions(vf, {
      baseOptions: {modelAssetBuffer: bufs.embed}, runningMode: 'IMAGE', l2Normalize: true, quantize: false});
    onProgress(1);
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

// How cat-like is this sound? Returns the strongest cat class and the overall top class.
// Quiet sounds are boosted to a standard loudness first, and short ones padded to the
// model's one-second window, so a meow from across the room is judged like a close one.
export function hearSound(samples, sampleRate) {
  if (!audio) return null;
  let pk = 0, e = 0;
  for (let i = 0; i < samples.length; i++) { const v = Math.abs(samples[i]); if (v > pk) pk = v; e += v * v; }
  const n = Math.max(samples.length, Math.round(sampleRate * 1.0)), x = new Float32Array(n), off = (n - samples.length) >> 1;
  const g = pk > 1e-5 ? Math.min(0.5 / pk, 200) : 1;
  for (let i = 0; i < samples.length; i++) x[off + i] = samples[i] * g;
  const best = {};
  for (const r of audio.classify(x, sampleRate)) {
    for (const c of r.classifications?.[0]?.categories || []) {
      best[c.categoryName] = Math.max(best[c.categoryName] || 0, c.score);
    }
  }
  let cat = 0, kind = '';
  for (const n of CAT_SOUNDS) if ((best[n] || 0) > cat) { cat = best[n]; kind = n; }
  const top = Object.entries(best).sort((a, b) => b[1] - a[1])[0] || ['Silence', 0];
  return {cat, kind, top: top[0], topScore: top[1], scores: best};
}

// Find the cat, crop to it, and turn the crop into a fingerprint (embedding).
export function seeImage(img) {
  if (!detector || !embedder) return null;
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  const d = detector.detect(img).detections
    .map(x => ({box: x.boundingBox, score: x.categories?.[0]?.score || 0}))
    .sort((a, b) => b.score - a.score)[0];
  let sx = 0, sy = 0, sw = W, sh = H;
  if (d?.box) {
    const m = 0.12, b = d.box;
    sx = Math.max(0, b.originX - b.width * m); sy = Math.max(0, b.originY - b.height * m);
    sw = Math.min(W - sx, b.width * (1 + 2 * m)); sh = Math.min(H - sy, b.height * (1 + 2 * m));
  }
  const c = document.createElement('canvas'), side = 256;
  const k = side / Math.max(sw, sh);
  c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const emb = Float32Array.from(embedder.embed(c).embeddings[0].floatEmbedding);
  const t = document.createElement('canvas'), ts = 96 / Math.max(c.width, c.height);
  t.width = Math.round(c.width * ts); t.height = Math.round(c.height * ts);
  t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  // A 224px copy of the crop is kept too, so the memory can be rebuilt from a backup.
  const k2 = 224 / Math.max(c.width, c.height), cc = document.createElement('canvas');
  cc.width = Math.round(c.width * k2); cc.height = Math.round(c.height * k2);
  cc.getContext('2d').drawImage(c, 0, 0, cc.width, cc.height);
  return {catFound: !!d, catScore: d?.score || 0, emb, thumb: t.toDataURL('image/jpeg', 0.7), crop: cc.toDataURL('image/jpeg', 0.8)};
}

// Rebuild a fingerprint from a saved crop (or the small thumbnail for older looks).
export async function embedPicture(dataUrl) {
  if (!embedder || !dataUrl) return null;
  const img = new Image(); img.src = dataUrl; await img.decode();
  const c = document.createElement('canvas'), k = 256 / Math.max(img.width, img.height);
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return Float32Array.from(embedder.embed(c).embeddings[0].floatEmbedding);
}

/* ---------- photo memory (IndexedDB on this phone) ---------- */
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open('catTranslator', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('looks', {keyPath: 'id'});
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = async (mode, fn) => {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('looks', mode), s = t.objectStore('looks'), out = fn(s);
    t.oncomplete = () => res(out?.result); t.onerror = () => rej(t.error);
  });
};
export const allLooks = () => tx('readonly', s => s.getAll());
export const saveLook = look => tx('readwrite', s => s.put(look));
export const forgetLooks = () => tx('readwrite', s => s.clear());
export const saveLooks = looks => tx('readwrite', s => { for (const l of looks) s.put(l); });

// Nearest neighbours by cosine similarity (embeddings are already normalised).
// Your own labels count double; Gemini's count by its confidence.
export function predict(emb, looks, ids) {
  const usable = looks.filter(l => l.label && l.emb);
  const classes = new Set(usable.map(l => l.label));
  if (usable.length < 6 || classes.size < 2) return {ready: false, n: usable.length};
  const near = usable.map(l => {
    let s = 0; for (let i = 0; i < emb.length; i++) s += emb[i] * l.emb[i];
    return {l, s};
  }).sort((a, b) => b.s - a.s).slice(0, 7);
  const p = {}; ids.forEach(id => p[id] = 0.01);
  for (const {l, s} of near) {
    const w = Math.exp((s - 1) * 8) * (l.src === 'you' ? 2 : {high: 1, medium: 0.7, low: 0.4}[l.conf] || 0.7);
    p[l.label] = (p[l.label] || 0) + w;
  }
  const sum = Object.values(p).reduce((a, b) => a + b, 0);
  for (const k in p) p[k] /= sum;
  const top = Object.entries(p).sort((a, b) => b[1] - a[1])[0];
  return {ready: true, n: usable.length, p, top: top[0], conf: top[1], closest: near[0]?.s || 0};
}
