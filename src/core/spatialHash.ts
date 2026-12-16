/**
 * Uniform-grid spatial hash for neighbour queries (schooling). Rebuilt each frame from awake
 * entities; fixed-size typed arrays, no allocations after construction.
 */
export class SpatialHash {
  private readonly heads: Int32Array;
  private readonly next: Int32Array;
  private readonly cellX: Int32Array;
  private readonly cellY: Int32Array;
  private readonly mask: number;

  constructor(
    readonly cellSize: number,
    readonly maxItems: number,
    tableBits = 10,
  ) {
    this.heads = new Int32Array(1 << tableBits).fill(-1);
    this.mask = (1 << tableBits) - 1;
    this.next = new Int32Array(maxItems).fill(-1);
    this.cellX = new Int32Array(maxItems);
    this.cellY = new Int32Array(maxItems);
  }

  private bucket(cx: number, cy: number): number {
    return (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663)) & this.mask;
  }

  clear(): void {
    this.heads.fill(-1);
  }

  /** `id` must be in [0, maxItems). */
  insert(id: number, x: number, y: number): void {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    const b = this.bucket(cx, cy);
    this.cellX[id] = cx;
    this.cellY[id] = cy;
    this.next[id] = this.heads[b] as number;
    this.heads[b] = id;
  }

  /** Writes ids whose cell overlaps the query square into `out`; returns how many. */
  query(x: number, y: number, radius: number, out: Int32Array): number {
    const x0 = Math.floor((x - radius) / this.cellSize);
    const x1 = Math.floor((x + radius) / this.cellSize);
    const y0 = Math.floor((y - radius) / this.cellSize);
    const y1 = Math.floor((y + radius) / this.cellSize);
    let n = 0;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        let id = this.heads[this.bucket(cx, cy)] as number;
        while (id >= 0) {
          if (this.cellX[id] === cx && this.cellY[id] === cy) {
            if (n >= out.length) return n;
            out[n++] = id;
          }
          id = this.next[id] as number;
        }
      }
    }
    return n;
  }
}
