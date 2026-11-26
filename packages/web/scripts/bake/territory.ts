// 宋境示意轮廓：单一闭合面（Q17=B，见 docs/design/20-map.md §2.1）。
// 内陆侧 13 个手选锚点（历史地名取近似位置）；海岸侧 19 个锚点吸附到 Natural Earth 10m 海岸线上，
// 免得示意线在真实海岸上漂移。不绘现代国界/省界，也不绘辽、西夏、金、大理轮廓。
// 海南以 4 个顶点并入同一环（单面约束下无法另开一块），琼州海峡因此被压成一条边。

import { writeFile } from 'node:fs/promises';
import { BBOX } from './grid';
import { clipPath, naturalEarth, nearestOnPath, pathLength } from './ne';

type Anchor = [lon: number, lat: number, 名称: string, 贴海岸?: true];

// 顺时针：自北界东端沿东海、南海（贴海岸），绕海南、西南、西界，回北界。
const OUTLINE: Anchor[] = [
  [116.1, 39.2, '白沟（河北路与辽界）'],
  [117.7, 38.45, '沧州泥姑海口', true],
  [118.95, 37.85, '京东黄河口', true],
  [122.6, 37.4, '成山角', true],
  [120.4, 36.05, '胶州湾', true],
  [119.45, 34.7, '海州', true],
  [121.9, 31.4, '长江口', true],
  [121.7, 30.0, '明州', true],
  [121.4, 28.7, '台州湾', true],
  [120.8, 27.85, '温州', true],
  [119.65, 26.1, '福州', true],
  [118.66, 24.6, '泉州', true],
  [116.8, 23.25, '潮州', true],
  [114.2, 22.4, '珠江口东', true],
  [112.2, 21.65, '阳江', true],
  [110.32, 20.3, '雷州', true],
  [110.2, 20.1, '琼北', true],
  [110.95, 19.5, '琼东', true],
  [109.7, 18.25, '琼南', true],
  [108.75, 19.0, '琼西南', true],
  [109.77, 21.35, '廉州', true],
  [106.9, 22.3, '邕州西南（交趾界）'],
  [105.2, 24.4, '左右江（大理界）'],
  [106.3, 26.4, '宜州西（罗殿）'],
  [105.5, 28.4, '泸州南'],
  [102.6, 29.3, '黎州（大渡河）'],
  [103.5, 32.6, '松州'],
  [103.0, 34.6, '洮州'],
  [102.4, 36.5, '鄯州'],
  [104.9, 36.6, '会州（西夏界）'],
  [108.2, 37.2, '横山'],
  [110.4, 38.6, '麟府'],
  [112.9, 39.2, '雁门'],
];

const SNAP_MAX = 0.25; // 度：锚点离海岸线超过此值说明锚点写错了，宁可让烘焙失败
const JITTER = 0.03; // 度；1792 宽下约 2 px，只防线条读作纯折线
const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
};

export async function bakeTerritory(outDir: URL): Promise<Record<string, number>> {
  // 只留成段海岸线：小岛屿不参与吸附，避免轮廓被拉到岛上去
  const coast = (await naturalEarth('ne_10m_coastline'))
    .flatMap((g) => g.parts.flatMap((p) => clipPath(p, BBOX)))
    .filter((p) => pathLength(p) >= 1);

  let worst = 0;
  const anchors = OUTLINE.map(([lon, lat, name, onCoast]): [number, number, boolean] => {
    if (!onCoast) return [lon, lat, false];
    let best: [number, number, number] = [lon, lat, Infinity];
    for (const path of coast) {
      const hit = nearestOnPath(path, lon, lat);
      if (hit[2] < best[2]) best = hit;
    }
    if (best[2] > SNAP_MAX) throw new Error(`锚点「${name}」离海岸 ${best[2].toFixed(2)}°，超出 ${SNAP_MAX}°`);
    worst = Math.max(worst, best[2]);
    return [best[0], best[1], true];
  });
  console.log(`  song-territory：${anchors.length} 顶点，海岸吸附最大 ${worst.toFixed(3)}°`);

  // 抖动只加在内陆侧：海岸侧必须压在真实海岸线上，否则和图上的岸线错开成双线
  const rand = rng(1106); // 定种子：同一份输入总得到同一份输出
  const ring = anchors.map(([lon, lat, onCoast]) => {
    const dl = onCoast ? 0 : (rand() - 0.5) * JITTER;
    const db = onCoast ? 0 : (rand() - 0.5) * JITTER;
    return [Math.round((lon + dl) * 1000) / 1000, Math.round((lat + db) * 1000) / 1000];
  });
  ring.push(ring[0]);

  const buf = Buffer.from(
    JSON.stringify({
      type: 'Feature',
      properties: { name: '宋境', note: '示意轮廓，非测绘成果；不绘现代国界与省界，不绘并立政权' },
      geometry: { type: 'Polygon', coordinates: [ring] },
    }),
  );
  await writeFile(new URL('song-territory.json', outDir), buf);
  return { 'song-territory.json': buf.length };
}
