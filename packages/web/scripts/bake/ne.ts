// Natural Earth 1:10m 物理数据：下载 zip → 解压（自写最小 zip reader）→ 解析 shapefile。
// zip/shp 只落 .cache/，不进包；成品是简化后的 JSON 与栅格。

import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';

const BASE = 'https://naciscdn.org/naturalearth/10m/physical/';
const CACHE = new URL('.cache/', import.meta.url);

export type Geom = {
  type: 'polygon' | 'polyline';
  /** 每段为 [lon, lat, lon, lat, ...]（WGS84） */
  parts: number[][];
  props: Record<string, string>;
};

async function cached(file: string, url: string): Promise<Buffer> {
  const path = new URL(file, CACHE);
  if (existsSync(path)) return readFile(path);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(CACHE, { recursive: true });
  await writeFile(path, buf);
  console.log(`  下载 ${file} ${(buf.length / 1024 / 1024).toFixed(1)} MB`);
  return buf;
}

function zipEntry(zip: Buffer, want: string): Buffer {
  const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('zip: 找不到 EOCD');
  const count = zip.readUInt16LE(eocd + 10);
  let off = zip.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(off) !== 0x02014b50) throw new Error('zip: 中央目录签名错');
    const method = zip.readUInt16LE(off + 10);
    const csize = zip.readUInt32LE(off + 20);
    const nameLen = zip.readUInt16LE(off + 28);
    const extraLen = zip.readUInt16LE(off + 30);
    const commentLen = zip.readUInt16LE(off + 32);
    const local = zip.readUInt32LE(off + 42);
    if (zip.toString('utf8', off + 46, off + 46 + nameLen) === want) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + csize);
      if (method === 0) return Buffer.from(data);
      if (method === 8) return inflateRawSync(data);
      throw new Error(`zip: 不支持的压缩方式 ${method}`);
    }
    off += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`zip: 没有 ${want}`);
}

function readDbf(buf: Buffer): Record<string, string>[] {
  const rows = buf.readUInt32LE(4);
  const headerLen = buf.readUInt16LE(8);
  const recLen = buf.readUInt16LE(10);
  const fields: { name: string; off: number; len: number }[] = [];
  let pos = 1;
  for (let off = 32; buf[off] !== 0x0d; off += 32) {
    const len = buf[off + 16];
    fields.push({ name: buf.toString('latin1', off, off + 11).replace(/\0.*$/, ''), off: pos, len });
    pos += len;
  }
  const out: Record<string, string>[] = [];
  for (let r = 0; r < rows; r++) {
    const base = headerLen + r * recLen;
    const row: Record<string, string> = {};
    for (const f of fields) row[f.name] = buf.toString('utf8', base + f.off, base + f.off + f.len).trim();
    out.push(row);
  }
  return out;
}

function readShp(shp: Buffer, props: Record<string, string>[]): Geom[] {
  const out: Geom[] = [];
  let off = 100;
  for (let i = 0; off + 8 <= shp.length; i++) {
    const len = shp.readUInt32BE(off + 4) * 2;
    const body = off + 8;
    const type = shp.readInt32LE(body);
    if (type === 3 || type === 5) {
      const numParts = shp.readInt32LE(body + 36);
      const numPoints = shp.readInt32LE(body + 40);
      const parts: number[][] = [];
      for (let p = 0; p < numParts; p++) {
        const from = shp.readInt32LE(body + 44 + p * 4);
        const to = p + 1 < numParts ? shp.readInt32LE(body + 48 + p * 4) : numPoints;
        const ring: number[] = [];
        for (let k = from; k < to; k++) {
          const at = body + 44 + numParts * 4 + k * 16;
          ring.push(shp.readDoubleLE(at), shp.readDoubleLE(at + 8));
        }
        parts.push(ring);
      }
      out.push({ type: type === 5 ? 'polygon' : 'polyline', parts, props: props[i] ?? {} });
    }
    off = body + len;
  }
  return out;
}

export async function naturalEarth(dataset: string): Promise<Geom[]> {
  const zip = await cached(`${dataset}.zip`, `${BASE}${dataset}.zip`);
  return readShp(zipEntry(zip, `${dataset}.shp`), readDbf(zipEntry(zip, `${dataset}.dbf`)));
}

// ---------- 几何工具（裁剪 / 简化 / 取整） ----------

export type Bbox = [number, number, number, number];

/** 闭合环按 bbox 四边做 Sutherland–Hodgman 裁剪（bbox 是凸的，适用） */
export function clipRing(ring: number[], b: Bbox): number[] {
  let pts: number[][] = [];
  for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
  const edges: [(p: number[]) => boolean, (a: number[], c: number[]) => number[]][] = [
    [(p) => p[0] >= b[0], (a, c) => cut(a, c, 0, b[0])],
    [(p) => p[0] <= b[2], (a, c) => cut(a, c, 0, b[2])],
    [(p) => p[1] >= b[1], (a, c) => cut(a, c, 1, b[1])],
    [(p) => p[1] <= b[3], (a, c) => cut(a, c, 1, b[3])],
  ];
  for (const [inside, hit] of edges) {
    const next: number[][] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const c = pts[(i + 1) % pts.length];
      const ai = inside(a);
      const ci = inside(c);
      if (ai) next.push(c ? c : hit(a, c));
      else if (ci) {
        next.push(hit(a, c), c);
      }
    }
    pts = next;
    if (pts.length === 0) break;
  }
  return pts.flat();
}

function cut(a: number[], c: number[], axis: number, value: number): number[] {
  const t = (value - a[axis]) / (c[axis] - a[axis]);
  return axis === 0 ? [value, a[1] + (c[1] - a[1]) * t] : [a[0] + (c[0] - a[0]) * t, value];
}

/** 开放折线按 bbox 逐段裁剪（Liang–Barsky），出界即断开，不会在出界处连线 */
export function clipPath(path: number[], b: Bbox): number[][] {
  const runs: number[][] = [];
  let run: number[] | null = null;
  for (let i = 0; i + 3 < path.length; i += 2) {
    const seg = clipSegment(path[i], path[i + 1], path[i + 2], path[i + 3], b);
    if (!seg) {
      run = null;
      continue;
    }
    if (!run || Math.abs(run[run.length - 2] - seg[0]) > 1e-9 || Math.abs(run[run.length - 1] - seg[1]) > 1e-9) {
      run = [seg[0], seg[1]];
      runs.push(run);
    }
    run.push(seg[2], seg[3]);
    if (seg[2] !== path[i + 2] || seg[3] !== path[i + 3]) run = null;
  }
  return runs.filter((r) => r.length >= 4);
}

function clipSegment(x0: number, y0: number, x1: number, y1: number, b: Bbox): number[] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const checks: [number, number][] = [
    [-dx, x0 - b[0]],
    [dx, b[2] - x0],
    [-dy, y0 - b[1]],
    [dy, b[3] - y0],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  return [x0 + dx * t0, y0 + dy * t0, x0 + dx * t1, y0 + dy * t1];
}

/** Ramer–Douglas–Peucker，容差单位为度 */
export function simplify(path: number[], tol: number): number[] {
  const n = path.length / 2;
  if (n < 3) return path;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, c] = stack.pop()!;
    let best = -1;
    let bestD = tol;
    for (let i = a + 1; i < c; i++) {
      const d = pointSegDist(path[i * 2], path[i * 2 + 1], path[a * 2], path[a * 2 + 1], path[c * 2], path[c * 2 + 1]);
      if (d > bestD) [best, bestD] = [i, d];
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, c]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(path[i * 2], path[i * 2 + 1]);
  return out;
}

function pointSegDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/** 坐标取 3 位小数（≈100 m），并去掉取整后的重复点 */
export function round3(path: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < path.length; i += 2) {
    const x = Math.round(path[i] * 1000) / 1000;
    const y = Math.round(path[i + 1] * 1000) / 1000;
    if (out.length >= 2 && out[out.length - 2] === x && out[out.length - 1] === y) continue;
    out.push(x, y);
  }
  return out;
}

export function pathLength(path: number[]): number {
  let sum = 0;
  for (let i = 0; i + 3 < path.length; i += 2) sum += Math.hypot(path[i + 2] - path[i], path[i + 3] - path[i + 1]);
  return sum;
}

/** 折线上距 (x, y) 最近的点（按线段投影），返回 [lon, lat, 距离] */
export function nearestOnPath(path: number[], x: number, y: number): [number, number, number] {
  let best: [number, number, number] = [path[0], path[1], Math.hypot(path[0] - x, path[1] - y)];
  for (let i = 0; i + 3 < path.length; i += 2) {
    const ax = path[i];
    const ay = path[i + 1];
    const dx = path[i + 2] - ax;
    const dy = path[i + 3] - ay;
    const len = dx * dx + dy * dy;
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len));
    const qx = ax + dx * t;
    const qy = ay + dy * t;
    const d = Math.hypot(qx - x, qy - y);
    if (d < best[2]) best = [qx, qy, d];
  }
  return best;
}
