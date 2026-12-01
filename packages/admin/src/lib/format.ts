import { yearRange } from "@songci/shared/lib/format";

/** 年份区间：单一实现在 packages/shared/src/lib/format.ts，这里转发给编辑台 */
export { yearRange };

/** 列表里的正文摘要：按字数截断，不做句读 */
export const snippet = (text: string, max = 28): string =>
  text.length > max ? `${text.slice(0, max)}…` : text;

/** 生卒：缺项用 em dash，不猜 */
export const lifespan = (birth?: number, death?: number): string => {
  if (birth === undefined && death === undefined) return "—";
  return `${birth ?? "?"}–${death ?? "?"}`;
};
