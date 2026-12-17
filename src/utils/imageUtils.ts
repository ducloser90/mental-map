export interface ProcessedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  alt: string;
}

const MAX_IMAGE_SIDE = 1100;

/**
 * Reads an uploaded/pasted image File, resizes large bitmaps smoothly on an offscreen
 * canvas so IndexedDB/localStorage stay responsive, and returns a crisp data URL + dimensions.
 */
export async function processImageFile(file: File): Promise<ProcessedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selected file is not an image.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const baseAlt = file.name.replace(/\.[^.]+$/, '') || 'Node image';

  // Preserve vector SVGs cleanly while reading their intrinsic aspect if available
  if (file.type === 'image/svg+xml') {
    const dims = await loadImageDimensions(rawDataUrl).catch(() => ({
      width: 640,
      height: 400,
    }));
    return {
      dataUrl: rawDataUrl,
      width: dims.width,
      height: dims.height,
      alt: baseAlt,
    };
  }

  const img = await loadHtmlImage(rawDataUrl);
  const origW = img.naturalWidth || 640;
  const origH = img.naturalHeight || 400;

  let targetW = origW;
  let targetH = origH;
  if (origW > MAX_IMAGE_SIDE || origH > MAX_IMAGE_SIDE) {
    const scale = Math.min(MAX_IMAGE_SIDE / origW, MAX_IMAGE_SIDE / origH);
    targetW = Math.max(1, Math.round(origW * scale));
    targetH = Math.max(1, Math.round(origH * scale));
  }

  // If image is already compact enough and standard PNG/JPEG/WebP, return directly when small
  if (targetW === origW && targetH === origH && file.size <= 350_000 && file.type !== 'image/webp') {
    return {
      dataUrl: rawDataUrl,
      width: origW,
      height: origH,
      alt: baseAlt,
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      width: origW,
      height: origH,
      alt: baseAlt,
    };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Use PNG for lossless transparency or small assets, JPEG for photos
  const outputMime =
    file.type === 'image/png' && file.size < 650_000 ? 'image/png' : 'image/jpeg';
  const compressed =
    outputMime === 'image/png'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.88);

  return {
    dataUrl: compressed,
    width: targetW,
    height: targetH,
    alt: baseAlt,
  };
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to load image.'));
    img.src = src;
  });
}

export async function loadImageDimensions(
  src: string
): Promise<{ width: number; height: number }> {
  const img = await loadHtmlImage(src);
  return {
    width: img.naturalWidth || 640,
    height: img.naturalHeight || 400,
  };
}

/**
 * Ensures any data URL or external image URL is converted to a PNG or JPEG data URL
 * suitable for jsPDF and standalone raster/SVG embedding. Returns null if CORS blocks fetch.
 */
export async function toEmbeddableBitmapDataUrl(
  src: string
): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG'; width: number; height: number } | null> {
  if (!src) return null;

  try {
    if (src.startsWith('data:image/png')) {
      const dims = await loadImageDimensions(src);
      return { dataUrl: src, format: 'PNG', ...dims };
    }
    if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) {
      const dims = await loadImageDimensions(src);
      return { dataUrl: src, format: 'JPEG', ...dims };
    }

    // For data:image/webp, data:image/svg+xml, or https:// URLs -> rasterize via canvas if permitted
    let loadedSrc = src;
    if (!src.startsWith('data:')) {
      const resp = await fetch(src, { mode: 'cors' });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      loadedSrc = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('Read error'));
        reader.onerror = () => reject(new Error('Read error'));
        reader.readAsDataURL(blob);
      });
    }

    const img = await loadHtmlImage(loadedSrc);
    const w = img.naturalWidth || 800;
    const h = img.naturalHeight || 500;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      format: 'PNG',
      width: w,
      height: h,
    };
  } catch {
    return null;
  }
}
