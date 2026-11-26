// 底图网格：Web Mercator z6 的 7×6 块瓦片（1792×1536），栅格与矢量共用同一投影。
// 页面按同样的常量把经纬度投到 0..1792 / 0..1536 的用户坐标，因此烘焙图与矢量天然配准。

export const Z = 6;
export const X0 = 48;
export const Y0 = 23;
export const NX = 7;
export const NY = 6;
export const TS = 256;
export const W = NX * TS;
export const H = NY * TS;

const WORLD = TS * 2 ** Z;

export const px = (lon: number) => ((lon + 180) / 360) * WORLD - X0 * TS;
export const py = (lat: number) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * WORLD - Y0 * TS;

/** 本网格覆盖的经纬度范围（矢量据此裁剪，避免图外空跑） */
export const BBOX: [number, number, number, number] = [
  (X0 * 360) / 2 ** Z - 180,
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * (Y0 + NY)) / 2 ** Z))) * 180) / Math.PI,
  ((X0 + NX) * 360) / 2 ** Z - 180,
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * Y0) / 2 ** Z))) * 180) / Math.PI,
];

export const TILE_URL = (x: number, y: number) =>
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`;
