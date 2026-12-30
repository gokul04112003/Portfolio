export interface StippleOptions {
  /** Background CSS fill behind dots */
  backgroundColor: string;
  /** RGB tuple for foreground stipple dots */
  dotColor: [number, number, number];
  /** Invert luminance mapping (true = bright areas get dots on dark bg; false = dark areas get dots on light bg) */
  brightDotsOnDark: boolean;
  /** Optional horizontal half crop: "full" | "left" | "right" | "eyes" */
  cropMode?: "full" | "left" | "right" | "eyes";
  /** Dot density multiplier (1 = default) */
  density?: number;
  /** Bottom vertical fade-out fraction (0 = none, 0.45 = fade bottom 45%) */
  bottomFade?: number;
  /** Optional explicit source/destination rectangles for pixel-exact split alignment */
  explicitRects?: {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    dx: number;
    dy: number;
    dw: number;
    dh: number;
  };
}

/**
 * Generates an authentic stochastic stippled dither image onto a destination canvas
 * from a loaded HTMLImageElement, replicating the editorial pointillist dither look.
 */
export function renderStippleToCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  opts: StippleOptions,
): void {
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;

  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  let drawX = 0;
  let drawY = 0;
  let drawW = targetWidth;
  let drawH = targetHeight;

  if (opts.explicitRects) {
    ({ sx, sy, sw, sh, dx: drawX, dy: drawY, dw: drawW, dh: drawH } = opts.explicitRects);
  } else {
    if (opts.cropMode === "left") {
      sw = Math.floor(iw * 0.5);
    } else if (opts.cropMode === "right") {
      sx = Math.floor(iw * 0.48);
      sw = Math.floor(iw * 0.52);
    } else if (opts.cropMode === "eyes") {
      sx = Math.floor(iw * 0.24);
      sw = Math.floor(iw * 0.52);
      sy = Math.floor(ih * 0.22);
      sh = Math.floor(ih * 0.24);
    }

    const srcAspect = sw / sh;
    const dstAspect = targetWidth / targetHeight;
    if (srcAspect > dstAspect) {
      drawH = targetHeight;
      drawW = targetHeight * srcAspect;
      drawX = (targetWidth - drawW) * 0.5;
    } else {
      drawW = targetWidth;
      drawH = targetWidth / srcAspect;
      drawY = (targetHeight - drawH) * 0.5;
    }
  }

  const offscreen = document.createElement("canvas");
  offscreen.width = targetWidth;
  offscreen.height = targetHeight;
  const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!offCtx) return;

  offCtx.fillStyle = opts.brightDotsOnDark ? "#000000" : "#ffffff";
  offCtx.fillRect(0, 0, targetWidth, targetHeight);
  offCtx.drawImage(img, sx, sy, sw, sh, drawX, drawY, drawW, drawH);

  const srcData = offCtx.getImageData(0, 0, targetWidth, targetHeight);
  const pixels = srcData.data;

  ctx.fillStyle = opts.backgroundColor;
  ctx.fillRect(0, 0, targetWidth, targetHeight);

  const outImg = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const out = outImg.data;
  const [dr, dg, db] = opts.dotColor;
  const density = opts.density ?? 1.0;
  const fadeStart = opts.bottomFade ? targetHeight * (1 - opts.bottomFade) : targetHeight + 1;

  const step = 2;
  for (let y = 0; y < targetHeight; y += step) {
    const rawFade =
      y > fadeStart ? Math.max(0, 1 - (y - fadeStart) / (targetHeight - fadeStart)) : 1;
    const fadeFactor = rawFade * rawFade * (3 - 2 * rawFade);

    for (let x = 0; x < targetWidth; x += step) {
      const i = (y * targetWidth + x) * 4;
      const lum = (0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]) / 255;

      const contrasted = Math.max(0, Math.min(1, (lum - 0.5) * 1.35 + 0.5));
      const rawProb = opts.brightDotsOnDark ? contrasted : 1 - contrasted;
      const prob = Math.pow(rawProb, 1.15) * density * fadeFactor;

      const ign =
        (52.9829189 * (((0.06711056 * x + 0.00583715 * y) % 1 + 1) % 1)) % 1;

      if (prob > ign + 0.06) {
        const dotSize = prob > 0.72 ? 2 : 1;
        for (let dy = 0; dy < dotSize && y + dy < targetHeight; dy++) {
          for (let dx = 0; dx < dotSize && x + dx < targetWidth; dx++) {
            const oi = ((y + dy) * targetWidth + (x + dx)) * 4;
            out[oi] = dr;
            out[oi + 1] = dg;
            out[oi + 2] = db;
            out[oi + 3] = 255;
          }
        }
      }
    }
  }

  ctx.putImageData(outImg, 0, 0);
}
