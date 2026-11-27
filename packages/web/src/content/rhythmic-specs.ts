/**
 * 词牌页清单：本卡只做 5 个高频词牌的「繁体底本写法 → 简体规范名 + 拼音 slug」。
 * TODO(T9)：557 个词牌全量生成（构建期用 opencc 词典 + 人工核差异条目），
 * 本卡不引新依赖、不造轮子，未映射的词牌在页面上按底本原字显示。
 */
import type { RhythmicSpec } from "@/shared/lib/content-pages";

export const RHYTHMIC_SPECS: RhythmicSpec[] = [
  { slug: "huan-xi-sha", name: "浣溪沙", raw: "浣溪沙" },
  { slug: "zhe-gu-tian", name: "鹧鸪天", raw: "鷓鴣天" },
  { slug: "yu-lou-chun", name: "玉楼春", raw: "玉樓春" },
  { slug: "die-lian-hua", name: "蝶恋花", raw: "蝶戀花" },
  { slug: "qing-ping-yue", name: "清平乐", raw: "清平樂" },
];
