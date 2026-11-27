// 底图网格：Web Mercator z6 的 10×6 块瓦片（2560×1536），栅格与矢量共用同一投影。
// 向西多取一列、向东到 140.6°E：1920 宽窗口下首屏（约 53° 经度）也盖得住，不露纸边。
// 页面按同样的常量把经纬度投到 0..2560 / 0..1536 的用户坐标，因此烘焙图与矢量天然配准。

export const Z = 6;
export const X0 = 47;
export const Y0 = 23;
export const NX = 10;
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
