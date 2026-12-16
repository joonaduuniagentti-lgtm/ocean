/**
 * URL options (DESIGN §14): `?debug=1` shows the debug overlay; `?start=sea&x=..&depth=..`
 * starts swimming at a position (x in world units, depth in metres); `?quality=high|medium|low`
 * fixes the quality tier.
 */
export interface LaunchParams {
  debug: boolean;
  start: { x: number; depth: number } | null;
  quality: number | null;
}

export function readParams(search: string): LaunchParams {
  const q = new URLSearchParams(search);
  const num = (k: string): number | null => {
    const v = q.get(k);
    if (v === null || v.trim() === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const tiers: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const quality = q.get('quality');
  return {
    debug: q.get('debug') === '1',
    start: q.get('start') === 'sea' ? { x: num('x') ?? NaN, depth: num('depth') ?? NaN } : null,
    quality: quality !== null && quality in tiers ? (tiers[quality] as number) : null,
  };
}
