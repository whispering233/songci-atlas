// 底图投影：与 scripts/bake/grid.ts 必须逐字一致，否则栅格图与矢量层错位。
// 一致性由 tests/projection.test.ts 守着；改一边必须同时改另一边。

export const Z = 6;
export const X0 = 48;
export const Y0 = 23;
export const NX = 7;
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

/** 首屏视野：宋境主体（不含海南到北界的全部余量），比整幅栅格收紧一圈 */
export const SONG_VIEW: [[number, number], [number, number]] = [
  [22.5, 99.5],
  [40.5, 121.5],
];
