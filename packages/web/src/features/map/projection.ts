// 底图投影：与 scripts/bake/grid.ts 必须逐字一致，否则栅格图与矢量层错位。
// 一致性由 tests/projection.test.ts 守着；改一边必须同时改另一边。

export const Z = 6;
export const X0 = 47;
export const Y0 = 23;
export const NX = 10;
export const NY = 6;

const lonAt = (x: number) => (x * 360) / 2 ** Z - 180;
const latAt = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** Z))) * 180) / Math.PI;

export const LON_MIN = lonAt(X0);
export const LON_MAX = lonAt(X0 + NX);
export const LAT_MIN = latAt(Y0 + NY);
export const LAT_MAX = latAt(Y0);

/** imageOverlay 的图幅：Web Mercator 下线性拉伸，与烘焙像素一一对应 */
export const IMAGE_BOUNDS: [[number, number], [number, number]] = [
  [LAT_MIN, LON_MIN],
  [LAT_MAX, LON_MAX],
];

/** 地形栅格文件名跟网格宽度走，避免改网格时两边文件名对不上 */
export const TERRAIN_FILE = `terrain-${NX * 256}.webp`;
export const TERRAIN_FILE_LO = `terrain-${(NX * 256) / 2}.webp`;

/**
 * 首屏视野：宋境单一外轮廓的 bbox（102.39–122.59°E / 18.26–39.21°N）四周各留 0.4°，
 * 必须包含海南（昌化军 19.74°N）——那是苏轼最重的贬所。
 * 只作 fitBounds 的目标，不参与投影换算。
 */
export const SONG_VIEW: [[number, number], [number, number]] = [
  [17.9, 102.0],
  [39.6, 123.0],
];
