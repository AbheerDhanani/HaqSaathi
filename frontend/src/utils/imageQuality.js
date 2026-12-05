// In-browser photo preparation and quality checks for the document checker.
// Nothing here leaves the device; only the final resized JPEG is sent for the AI reading.

export const MAX_INPUT_BYTES = 15 * 1024 * 1024; // what we accept from the picker before resizing
const MAX_SIDE = 1800;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode'));
    };
    img.src = url;
  });
}

/**
 * Resizes to at most 1800px on the long side, re-encodes as JPEG (strips EXIF/location data),
 * and measures brightness, contrast and sharpness.
 */
export async function prepareDocumentImage(file) {
  if (!file) throw Object.assign(new Error('none'), { code: 'none' });
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (isPdf) throw Object.assign(new Error('pdf'), { code: 'pdf' });
  if (file.type && !file.type.startsWith('image/')) throw Object.assign(new Error('type'), { code: 'type' });
  if (file.size > MAX_INPUT_BYTES) throw Object.assign(new Error('size'), { code: 'size' });

  let loaded;
  try {
    loaded = await loadImage(file);
  } catch {
    // HEIC from iPhones cannot be decoded by most browsers.
    throw Object.assign(new Error('decode'), { code: /heic|heif/i.test(file.type + file.name) ? 'heic' : 'decode' });
  }
  const { img, url } = loaded;
  const w0 = img.naturalWidth;
  const h0 = img.naturalHeight;
  const scale = Math.min(1, MAX_SIDE / Math.max(w0, h0));
  const w = Math.round(w0 * scale);
  const h = Math.round(h0 * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(url);

  const quality = measureQuality(ctx, w, h, w0, h0);

  let q = 0.86;
  let dataUrl = canvas.toDataURL('image/jpeg', q);
  while (dataUrl.length > 4.5 * 1024 * 1024 * 1.37 && q > 0.5) {
    q -= 0.12;
    dataUrl = canvas.toDataURL('image/jpeg', q);
  }
  return { dataUrl, width: w0, height: h0, quality };
}

function measureQuality(ctx, w, h, w0, h0) {
  // Work on a small grayscale copy for speed.
  const sw = Math.min(600, w);
  const sh = Math.max(1, Math.round((h * sw) / w));
  const small = document.createElement('canvas');
  small.width = sw;
  small.height = sh;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(ctx.canvas, 0, 0, sw, sh);
  const { data } = sctx.getImageData(0, 0, sw, sh);
  const gray = new Float32Array(sw * sh);
  let sum = 0;
  let bright = 0;
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = g;
    sum += g;
    if (g > 250) bright += 1;
  }
  const mean = sum / gray.length;
  let varSum = 0;
  for (let p = 0; p < gray.length; p += 1) varSum += (gray[p] - mean) ** 2;
  const contrast = Math.sqrt(varSum / gray.length);

  // Variance of the Laplacian: low values mean a blurry photo.
  let lapSum = 0;
  let lapSq = 0;
  let n = 0;
  for (let y = 1; y < sh - 1; y += 1) {
    for (let x = 1; x < sw - 1; x += 1) {
      const i = y * sw + x;
      const lap = gray[i - sw] + gray[i + sw] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      lapSum += lap;
      lapSq += lap * lap;
      n += 1;
    }
  }
  const sharpness = n ? lapSq / n - (lapSum / n) ** 2 : 0;
  const glare = bright / gray.length;

  const checks = [];
  if (Math.min(w0, h0) < 600) checks.push({ id: 'lowRes', severity: 'high' });
  if (mean < 60) checks.push({ id: 'tooDark', severity: 'high' });
  else if (mean > 235 && contrast < 25) checks.push({ id: 'washedOut', severity: 'medium' });
  if (contrast < 18) checks.push({ id: 'lowContrast', severity: 'medium' });
  if (sharpness < 40) checks.push({ id: 'blurry', severity: 'high' });
  else if (sharpness < 90) checks.push({ id: 'slightlyBlurry', severity: 'low' });

  return { mean: Math.round(mean), contrast: Math.round(contrast), sharpness: Math.round(sharpness), glare, checks };
}
