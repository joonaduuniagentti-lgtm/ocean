/**
 * Line drawings as short path strings, flattened into evenly spaced points: `M x y` starts a line,
 * `L`, `Q` and `C` go on as in SVG (absolute coordinates only), `Z` closes it, and `O x y r` is a
 * circle. Pure; used for the cave paintings, whose lines light up point by point.
 */
export interface Polyline {
  xs: number[];
  ys: number[];
}

const ARGS: Readonly<Record<string, number>> = { M: 2, L: 2, Q: 4, C: 6, Z: 0, O: 3 };

/** Points about `step` apart along every line of the drawing. */
export function flattenPath(d: string, step: number): Polyline[] {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const lines: Polyline[] = [];
  let raw: { x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  const flush = (): void => {
    if (raw.length > 1) lines.push(resample(raw, step));
    raw = [];
  };
  const curve = (at: (t: number) => [number, number]): void => {
    for (let i = 1; i <= 24; i++) {
      const [px, py] = at(i / 24);
      raw.push({ x: px, y: py });
    }
  };
  let i = 0;
  let cmd = '';
  while (i < tokens.length) {
    const tok = tokens[i] as string;
    if (/[A-Za-z]/.test(tok)) {
      cmd = tok;
      i++;
    } else if (cmd === '' || cmd === 'Z') throw new Error(`path: a number without a command: ${tok}`);
    const n = ARGS[cmd];
    if (n === undefined) throw new Error(`path: unknown command ${cmd}`);
    const a = tokens.slice(i, i + n).map(Number);
    if (a.length < n || a.some((v) => !Number.isFinite(v))) throw new Error(`path: ${cmd} needs ${n} numbers`);
    i += n;
    const [p, q, r, s, u, v] = a as [number, number, number, number, number, number];
    if (cmd === 'M') {
      flush();
      raw.push({ x: p, y: q });
      x = p;
      y = q;
      cmd = 'L';
    } else if (cmd === 'L') {
      raw.push({ x: p, y: q });
      x = p;
      y = q;
    } else if (cmd === 'Q') {
      const [x0, y0] = [x, y];
      curve((t) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * p + t * t * r, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * q + t * t * s]);
      x = r;
      y = s;
    } else if (cmd === 'C') {
      const [x0, y0] = [x, y];
      curve((t) => {
        const k = 1 - t;
        return [k ** 3 * x0 + 3 * k * k * t * p + 3 * k * t * t * r + t ** 3 * u, k ** 3 * y0 + 3 * k * k * t * q + 3 * k * t * t * s + t ** 3 * v];
      });
      x = u;
      y = v;
    } else if (cmd === 'Z') {
      const first = raw[0];
      if (first) {
        raw.push({ ...first });
        x = first.x;
        y = first.y;
      }
      flush();
      raw = first ? [{ ...first }] : [];
    } else {
      flush();
      for (let k = 0; k <= 20; k++) raw.push({ x: p + Math.cos((k / 20) * Math.PI * 2) * r, y: q + Math.sin((k / 20) * Math.PI * 2) * r });
      flush();
    }
  }
  flush();
  return lines;
}

function resample(p: readonly { x: number; y: number }[], step: number): Polyline {
  let total = 0;
  for (let i = 1; i < p.length; i++) total += Math.hypot((p[i] as { x: number }).x - (p[i - 1] as { x: number }).x, (p[i] as { y: number }).y - (p[i - 1] as { y: number }).y);
  const n = Math.max(2, Math.round(total / step) + 1);
  const xs: number[] = [];
  const ys: number[] = [];
  let seg = 1;
  let before = 0;
  for (let k = 0; k < n; k++) {
    const want = (total * k) / (n - 1);
    for (;;) {
      const a = p[seg - 1] as { x: number; y: number };
      const b = p[seg] as { x: number; y: number };
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (before + l >= want - 1e-6 || seg === p.length - 1) {
        const t = l > 0 ? Math.min(1, (want - before) / l) : 0;
        xs.push(a.x + (b.x - a.x) * t);
        ys.push(a.y + (b.y - a.y) * t);
        break;
      }
      before += l;
      seg++;
    }
  }
  return { xs, ys };
}
