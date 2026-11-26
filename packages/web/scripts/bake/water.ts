// 水系（矢量）：Natural Earth 1:10m 河流 + 湖泊，按底图网格裁剪、简化、取 3 位小数。
// 河道取自公开数据，不手绘（见 docs/design/20-map.md §2.1 第 2 条）。

import { writeFile } from 'node:fs/promises';
import { BBOX } from './grid';
import { clipPath, clipRing, naturalEarth, pathLength, round3, simplify } from './ne';

const RIVER_MIN_DEG = 0.9; // 更短的支流在 1792 宽下只剩几像素
const RIVER_TOL_DEG = 0.012;
const LAKE_MIN_AREA = 0.05; // 平方度，约 600 km²；再小的湖在底图上是个点
const LAKE_TOL_DEG = 0.008;

const strokeOf = (scalerank: string) => {
  const sr = Number(scalerank);
  return sr <= 3 ? 3.2 : sr <= 6 ? 2.3 : 1.6;
};

const area = (ring: number[]) => {
  let s = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    s += ring[i * 2] * ring[j * 2 + 1] - ring[j * 2] * ring[i * 2 + 1];
  }
  return Math.abs(s) / 2;
};

export async function bakeWater(outDir: URL): Promise<Record<string, number>> {
  const rivers = (await naturalEarth('ne_10m_rivers_lake_centerlines'))
    .flatMap((g) =>
      g.parts
        .flatMap((p) => clipPath(p, BBOX))
        .filter((run) => pathLength(run) >= RIVER_MIN_DEG)
        .map((run) => ({ w: strokeOf(g.props.scalerank), p: round3(simplify(run, RIVER_TOL_DEG)) })),
    )
    .filter((r) => r.p.length >= 4);

  const lakes = (await naturalEarth('ne_10m_lakes'))
    .flatMap((g) => g.parts.map((p) => clipRing(p, BBOX)))
    .filter((ring) => ring.length >= 8 && area(ring) >= LAKE_MIN_AREA)
    .map((ring) => round3(simplify(ring, LAKE_TOL_DEG)));

  const write = async (name: string, body: unknown) => {
    const buf = Buffer.from(JSON.stringify(body));
    await writeFile(new URL(name, outDir), buf);
    console.log(`  ${name}：${rivers.length} 河 / ${lakes.length} 湖，${buf.length} 字节`);
    return buf.length;
  };

  return {
    'rivers.json': await write('rivers.json', {
      source: 'Natural Earth 1:10m rivers + lake centerlines（公有领域）',
      w: '线宽，按 1792 宽用户单位',
      rivers,
    }),
    'lakes.json': await write('lakes.json', {
      source: 'Natural Earth 1:10m lakes（公有领域）',
      note: '每项为一个闭合环，坐标为 WGS84 度',
      lakes,
    }),
  };
}
