/**
 * Crop transparent whitespace around drawn signature strokes so PDF stamping
 * renders the actual signature clearly without shrinking from empty canvas margins.
 */
export function exportTrimmedSignatureDataUrl(canvas: HTMLCanvasElement, padding = 10): string {
  const ctx = canvas.getContext("2d");
  if (!ctx || canvas.width === 0 || canvas.height === 0) {
    return canvas.toDataURL("image/png");
  }

  const { width, height } = canvas;
  const { data } = ctx.getImageData(0, 0, width, height);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      if (data[rowOffset + x * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return canvas.toDataURL("image/png");
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const out = document.createElement("canvas");
  out.width = cropW + padding * 2;
  out.height = cropH + padding * 2;

  const outCtx = out.getContext("2d");
  if (!outCtx) {
    return canvas.toDataURL("image/png");
  }

  outCtx.drawImage(canvas, minX, minY, cropW, cropH, padding, padding, cropW, cropH);
  return out.toDataURL("image/png");
}
