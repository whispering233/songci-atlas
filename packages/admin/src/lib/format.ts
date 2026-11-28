/** 年份区间：单年不写破折号，跨年用 en dash（与站点一致） */
export const yearRange = (from: number, to: number): string =>
  from === to ? `${from}` : `${from}–${to}`;

/** 列表里的正文摘要：按字数截断，不做句读 */
export const snippet = (text: string, max = 28): string =>
  text.length > max ? `${text.slice(0, max)}…` : text;

/** 生卒：缺项用 em dash，不猜 */
export const lifespan = (birth?: number, death?: number): string => {
  if (birth === undefined && death === undefined) return "—";
  return `${birth ?? "?"}–${death ?? "?"}`;
};
