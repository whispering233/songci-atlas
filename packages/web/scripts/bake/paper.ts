// 纸纹：512×512 可平铺值噪声（程序生成，无外部素材）。
// 页面以 multiply 叠加、透明度 ≤0.35（docs/ui/DESIGN.md §3）。

import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const SIZE = 512;

const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
};

export async function bakePaper(outDir: URL): Promise<Record<string, number>> {
  const acc = new Float32Array(SIZE * SIZE);
  for (const [cells, amp] of [
    [6, 0.45],
    [24, 0.33],
    [96, 0.22],
  ]) {
    const rand = rng(seed(cells));
    const lattice = Float32Array.from({ length: cells * cells }, () => rand());
    const at = (a: number, b: number) => lattice[(((b % cells) + cells) % cells) * cells + (((a % cells) + cells) % cells)];
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const fx = (x / SIZE) * cells;
        const fy = (y / SIZE) * cells;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const top = at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx;
        const bot = at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx;
        acc[y * SIZE + x] += amp * (top * (1 - sy) + bot * sy);
      }
  }

  const px = Buffer.alloc(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const v = (acc[i] - 0.5) * 26; // ±13 灰阶：压住纹理，不抢地形
    px[i * 4] = 242 + v;
    px[i * 4 + 1] = 236 + v;
    px[i * 4 + 2] = 224 + v;
    px[i * 4 + 3] = 255;
  }

  const buf = await sharp(px, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .webp({ quality: 88, effort: 6 })
    .toBuffer();
  await writeFile(new URL('paper-512.webp', outDir), buf);
  return { 'paper-512.webp': buf.length };
}

const seed = (cells: number) => 11 + cells;
