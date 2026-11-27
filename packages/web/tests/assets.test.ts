import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { NX, NY, TERRAIN_FILE, TERRAIN_FILE_LO } from '@/features/map/projection';

const ASSETS = new URL('../public/assets/', import.meta.url);
const bytes = async (name: string) => (await stat(new URL(name, ASSETS))).size;

// 移动首屏：地形（最低级）+ 纸纹 + 水系 + 疆域（docs/design/20-map.md §7）
const MOBILE_FIRST_SCREEN = [TERRAIN_FILE_LO, 'paper-512.webp', 'rivers.json', 'lakes.json', 'song-territory.json'];

// 取 JSON.stringify 的最短表示判断小数位：多余位会以 119.46400000000001 之类露出来
const over3Decimals = (value: unknown): string[] => {
  const bad: string[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (typeof node === 'number' && (String(node).split('.')[1] ?? '').length > 3) bad.push(String(node));
  };
  walk(value);
  return bad;
};

describe('底图成品资产（packages/web/public/assets）', () => {
  it('移动首屏合计 ≤ 400 KB', async () => {
    const total = (await Promise.all(MOBILE_FIRST_SCREEN.map(bytes))).reduce((a, b) => a + b, 0);
    expect(total).toBeLessThanOrEqual(400 * 1024);
  });

  it('宋境是单个闭合 Polygon，≤ 4 KB，坐标 3 位小数', async () => {
    const buf = await readFile(new URL('song-territory.json', ASSETS));
    const feature = JSON.parse(buf.toString('utf8'));
    expect(buf.length).toBeLessThanOrEqual(4096);
    expect(feature.geometry.type).toBe('Polygon');
    expect(feature.geometry.coordinates).toHaveLength(1);
    const ring: number[][] = feature.geometry.coordinates[0];
    expect(ring.length).toBeGreaterThanOrEqual(10);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    expect(over3Decimals(ring)).toEqual([]);
  });

  it('水系是 Natural Earth 简化后的矢量，坐标 3 位小数', async () => {
    const rivers = JSON.parse((await readFile(new URL('rivers.json', ASSETS))).toString('utf8'));
    const lakes = JSON.parse((await readFile(new URL('lakes.json', ASSETS))).toString('utf8'));
    expect(rivers.rivers.length).toBeGreaterThan(0);
    expect(lakes.lakes.length).toBeGreaterThan(0);
    expect(over3Decimals(rivers.rivers.map((r: { p: number[] }) => r.p))).toEqual([]);
    expect(over3Decimals(lakes.lakes)).toEqual([]);
  });

  it('两档地形与纸纹是 WebP，且尺寸与档位一致', async () => {
    // 文件名与尺寸都跟网格宽度走：改网格常量不用改这份测试
    const W = NX * 256;
    const H = NY * 256;
    const expectSize: Record<string, [number, number]> = {
      [TERRAIN_FILE]: [W, H],
      [TERRAIN_FILE_LO]: [W / 2, H / 2],
      'paper-512.webp': [512, 512],
    };
    for (const [name, [width, height]] of Object.entries(expectSize)) {
      const meta = await sharp(fileURLToPath(new URL(name, ASSETS))).metadata();
      expect([name, meta.format, meta.width, meta.height]).toEqual([name, 'webp', width, height]);
    }
  });
});
