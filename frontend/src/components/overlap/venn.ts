/** Area where two circles of radius r1 and r2 overlap when their centers are d apart. */
export function lensArea(r1: number, r2: number, d: number): number {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const a = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const b = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const c = 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return a + b - c;
}

/**
 * Two-circle layout where each circle's area is proportional to its audience and the
 * overlapping area is proportional to the shared consumers (found by bisection).
 */
export function vennLayout(sizeA: number, sizeB: number, shared: number, maxRadius = 80) {
  const largest = Math.max(sizeA, sizeB, 1);
  const scale = (maxRadius * maxRadius * Math.PI) / largest; // area units per consumer
  const r1 = Math.sqrt((sizeA * scale) / Math.PI);
  const r2 = Math.sqrt((sizeB * scale) / Math.PI);
  const target = shared * scale;
  let lo = Math.abs(r1 - r2);
  let hi = r1 + r2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (lensArea(r1, r2, mid) > target) lo = mid;
    else hi = mid;
  }
  return { r1, r2, d: (lo + hi) / 2 };
}
