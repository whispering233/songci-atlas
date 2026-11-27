// 地形晕渲 + 海陆分色 + 海岸描边 → terrain-<W> / terrain-<W/2>（WebP），文件名跟网格宽度走。
// DEM：AWS Open Data `elevation-tiles-prod`（Mapzen Terrarium，z6，10×6 块）。
// 海陆：Natural Earth 1:10m land（填色掩膜，模糊后用于海色）+ coastline（描边，另画）。

import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { BBOX, H, NX, NY, TS, TILE_URL, W, X0, Y0, px, py } from './grid';
import { clipPath, clipRing, naturalEarth } from './ne';

const CACHE = new URL('.cache/tiles/', import.meta.url);
const PX_M = 2000; // z6 在 30°N 附近 ≈2.1 km/px，取常数近似（只影响明暗对比，不影响几何）

async function tile(x: number, y: number): Promise<Buffer> {
  const path = new URL(`${x}/${y}.png`, CACHE);
  if (!existsSync(path)) {
    const res = await fetch(TILE_URL(x, y));
    if (!res.ok) throw new Error(`瓦片 ${x}/${y} → HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await mkdir(new URL('.', path), { recursive: true });
    await writeFile(path, buf);
  }
  return readFile(path);
}

async function mosaic(): Promise<Buffer> {
  const ids: [number, number][] = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) ids.push([X0 + i, Y0 + j]);
  const out = Buffer.alloc(W * H * 4);
  for (let at = 0; at < ids.length; at += 6) {
    const batch = await Promise.all(
      ids.slice(at, at + 6).map(async ([x, y]) => {
        const { data, info } = await sharp(await tile(x, y))
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
        if (info.width !== TS || info.height !== TS) throw new Error(`瓦片 ${x}/${y} 不是 ${TS}×${TS}`);
        return { x, y, data };
      }),
    );
    for (const t of batch) {
      const ox = (t.x - X0) * TS;
      const oy = (t.y - Y0) * TS;
      for (let row = 0; row < TS; row++) t.data.copy(out, ((oy + row) * W + ox) * 4, row * TS * 4, (row + 1) * TS * 4);
    }
  }
  return out;
}

/** Terrarium: h = R*256 + G + B/256 - 32768；海面按 0 拉平，避免水下地形抢戏 */
function elevation(rgba: Buffer): Float32Array {
  const elev = new Float32Array(W * H);
  for (let i = 0, p = 0; i < W * H; i++, p += 4) {
    const h = rgba[p] * 256 + rgba[p + 1] + rgba[p + 2] / 256 - 32768;
    elev[i] = h > 0 ? h : 0;
  }
  return elev;
}

/** 高程分级底色（褐）：低地暖纸 → 丘陵 → 山地 → 高原 */
const HYPSO: [number, number[]][] = [
  [0, [236, 225, 203]],
  [0.22, [221, 206, 179]],
  [0.55, [198, 178, 148]],
  [1, [172, 152, 124]],
];

const hypsometric = (m: number, out: number[]) => {
  const t = Math.min(1, m / 3200);
  for (let i = 1; i < HYPSO.length; i++) {
    const [t1, c1] = HYPSO[i];
    const [t0, c0] = HYPSO[i - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      for (let j = 0; j < 3; j++) out[j] = c0[j] + (c1[j] - c0[j]) * k;
      return out;
    }
  }
  out.splice(0, 3, ...HYPSO[HYPSO.length - 1][1]);
  return out;
};

/** 高程 1 px 平滑：压掉 DEM 高频颗粒，让晕渲读作"淡墨"而不是照片 */
function smooth(elev: Float32Array): Float32Array {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy < 0 || yy >= H || xx < 0 || xx >= W) continue;
          sum += elev[yy * W + xx];
          n++;
        }
      out[y * W + x] = sum / n;
    }
  return out;
}

function hillshade(raw: Float32Array): Buffer {
  const elev = smooth(raw);
  const out = Buffer.alloc(W * H * 4);
  const lx = -0.5;
  const ly = -0.5;
  const lz = 0.70711; // 西北来光，45° 高度角
  const base = [0, 0, 0];
  for (let y = 0; y < H; y++) {
    const row = y * W;
    const ym = (y > 0 ? y - 1 : 0) * W;
    const yp = (y < H - 1 ? y + 1 : H - 1) * W;
    for (let x = 0; x < W; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < W - 1 ? x + 1 : W - 1;
      const dzdx = (elev[row + xp] - elev[row + xm]) / ((xp - xm || 1) * PX_M);
      const dzdn = (elev[ym + x] - elev[yp + x]) / ((yp - ym || 1) * PX_M);
      const nx = -dzdx;
      const ny = -dzdn;
      const slope = (nx * lx + ny * ly + lz) / Math.sqrt(nx * nx + ny * ny + 1);

      let hl = (slope - 0.28) / 0.72;
      hl = hl < 0 ? 0 : hl > 1 ? 1 : hl;
      const k = 0.674 + 0.55 * hl; // 平地 ≈1.0，背光坡 ≈0.67，迎光坡 ≈1.22
      hypsometric(elev[row + x], base);
      const i = (row + x) * 4;
      out[i] = Math.min(255, base[0] * k);
      out[i + 1] = Math.min(255, base[1] * k);
      out[i + 2] = Math.min(255, base[2] * k);
      out[i + 3] = 255;
    }
  }
  return out;
}

const pathOf = (parts: number[][], closed: boolean): string =>
  parts
    .map((part) => {
      let d = `M${px(part[0]).toFixed(1)} ${py(part[1]).toFixed(1)}`;
      for (let i = 2; i < part.length; i += 2) d += `L${px(part[i]).toFixed(1)} ${py(part[i + 1]).toFixed(1)}`;
      return closed ? `${d}Z` : d;
    })
    .join('');

const svgOf = (d: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body.replace('$D', d)}</svg>`;

async function raster(svg: string): Promise<Buffer> {
  const { data, info } = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
  if (info.width !== W || info.height !== H) throw new Error('SVG 渲染尺寸不符');
  return data;
}

/** 海陆掩膜平滑：可分离盒式模糊，半径 r 像素 */
function blur(src: Buffer, r: number, stride: number, offset: number): Float32Array {
  const a = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) a[i] = src[i * stride + offset] / 255;
  const tmp = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let sum = 0;
      let n = 0;
      for (let k = -r; k <= r; k++) {
        const xx = x + k;
        if (xx < 0 || xx >= W) continue;
        sum += a[y * W + xx];
        n++;
      }
      tmp[y * W + x] = sum / n;
    }
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let sum = 0;
      let n = 0;
      for (let k = -r; k <= r; k++) {
        const yy = y + k;
        if (yy < 0 || yy >= H) continue;
        sum += tmp[yy * W + x];
        n++;
      }
      out[y * W + x] = sum / n;
    }
  return out;
}

export async function bakeTerrain(outDir: URL): Promise<Record<string, number>> {
  const land = await naturalEarth('ne_10m_land');
  const coast = await naturalEarth('ne_10m_coastline');

  const landRings = land.flatMap((g) => g.parts.map((p) => clipRing(p, BBOX))).filter((p) => p.length >= 8);
  const coastLines = coast.flatMap((g) => g.parts.flatMap((p) => clipPath(p, BBOX))).filter((p) => p.length >= 4);
  const landD = pathOf(landRings, true);
  const coastD = pathOf(coastLines, false);

  const mask = await raster(
    svgOf(landD, `<path d="$D" fill="#fff" fill-rule="evenodd"/>`),
  );
  const stroke = await raster(
    svgOf(
      coastD,
      `<path d="$D" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>`,
    ),
  );

  const landMask = blur(mask, 2, 4, 0); // 海陆掩膜平滑后再分色
  const coastAlpha = blur(stroke, 0, 4, 0);

  const base = hillshade(elevation(await mosaic()));
  const SEA = [109, 139, 150]; // --water #6d8b96
  const INK = [42, 38, 34]; // --ink #2a2622
  for (let i = 0; i < W * H; i++) {
    const w = (1 - Math.min(1, landMask[i])) * 0.34;
    const c = Math.min(1, coastAlpha[i]) * 0.6;
    const p = i * 4;
    for (let k = 0; k < 3; k++) {
      const sea = base[p + k] * (1 - w) + SEA[k] * w;
      base[p + k] = sea * (1 - c) + INK[k] * c;
    }
  }

  const sizes: Record<string, number> = {};
  const write = async (name: string, width: number, quality: number) => {
    const img = sharp(base, { raw: { width: W, height: H, channels: 4 } });
    const buf = await (width === W ? img : img.resize(width, Math.round((width * H) / W), { kernel: 'lanczos3' }))
      .webp({ quality, effort: 6 })
      .toBuffer();
    await writeFile(new URL(name, outDir), buf);
    sizes[name] = buf.length;
  };
  await write(`terrain-${W}.webp`, W, 74);
  await write(`terrain-${W / 2}.webp`, W / 2, 62);
  return sizes;
}
