/** 年份区间显示：单年不写破折号，跨年用 en dash（站点与编辑台共用一份） */
export const yearRange = (from: number, to: number): string => (from === to ? String(from) : `${from}–${to}`);
