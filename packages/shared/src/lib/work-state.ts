import type { Work } from "../types/data";

/**
 * 作品的三种状态（docs/db/schema.md §5）：三栏各取其一，不合并。
 * - 已编年：有 `stop` 且有 `year` → 按年排序，投影到地图；
 * - 只系地待年：有 `stop` 无 `year` → 标「年期不详」，只进十年及以上粒度视图；
 * - 未编年：无 `stop` → 不显示年份、不投影到地图，按词牌排序。
 *
 * 判别以 `stop` 为主键：未系地 ⟺ 无站点。有 `year` 而无 `stop` 属非法数据
 * （`validate.ts` 会拦），这里按未系地处理，不猜。
 */
export type WorkState = "dated" | "placedUndated" | "undated";

export const workState = (work: Pick<Work, "stop" | "year">): WorkState => {
  if (work.stop === undefined) return "undated";
  return work.year === undefined ? "placedUndated" : "dated";
};
