/**
 * 干支与宋代年号（公有领域：《宋史》本纪年号）。
 *
 * 用途：录入时把小序里的「丙午」「淳熙丙申」换算成候选年，避免人脑算干支出错
 * （已知 4 例底本讹字：己已/丁已/已亥/庚戍，全是换算环节的错）。
 * 只给候选，不自动填；年号跨年且首末年可能重叠，`eraOf` 取表中靠前的一条。
 */

const GAN = "甲乙丙丁戊己庚辛壬癸";
const ZHI = "子丑寅卯辰巳午未申酉戌亥";

/** 六十甲子；索引 0 为甲子。公元 4 年为甲子，故 (year - 4) mod 60 */
const GANZHI: string[] = Array.from(
  { length: 60 },
  (_, index) => `${GAN[index % 10] ?? ""}${ZHI[index % 12] ?? ""}`,
);

export const ganzhiOf = (year: number): string => GANZHI[(((year - 4) % 60) + 60) % 60] ?? "";

export interface Era {
  name: string;
  start: number;
  end: number;
}

/** 北宋九朝 + 南宋，960–1279；同一年可能落在两个年号的交界，取靠前一条 */
const SONG_ERAS: Era[] = [
  { name: "建隆", start: 960, end: 963 },
  { name: "乾德", start: 963, end: 968 },
  { name: "开宝", start: 968, end: 976 },
  { name: "太平兴国", start: 976, end: 984 },
  { name: "雍熙", start: 984, end: 987 },
  { name: "端拱", start: 988, end: 989 },
  { name: "淳化", start: 990, end: 994 },
  { name: "至道", start: 995, end: 997 },
  { name: "咸平", start: 998, end: 1003 },
  { name: "景德", start: 1004, end: 1007 },
  { name: "大中祥符", start: 1008, end: 1016 },
  { name: "天禧", start: 1017, end: 1021 },
  { name: "乾兴", start: 1022, end: 1022 },
  { name: "天圣", start: 1023, end: 1032 },
  { name: "明道", start: 1032, end: 1033 },
  { name: "景祐", start: 1034, end: 1038 },
  { name: "宝元", start: 1038, end: 1040 },
  { name: "康定", start: 1040, end: 1041 },
  { name: "庆历", start: 1041, end: 1048 },
  { name: "皇祐", start: 1049, end: 1054 },
  { name: "至和", start: 1054, end: 1056 },
  { name: "嘉祐", start: 1056, end: 1063 },
  { name: "治平", start: 1064, end: 1067 },
  { name: "熙宁", start: 1068, end: 1077 },
  { name: "元丰", start: 1078, end: 1085 },
  { name: "元祐", start: 1086, end: 1094 },
  { name: "绍圣", start: 1094, end: 1098 },
  { name: "元符", start: 1098, end: 1100 },
  { name: "建中靖国", start: 1101, end: 1101 },
  { name: "崇宁", start: 1102, end: 1106 },
  { name: "大观", start: 1107, end: 1110 },
  { name: "政和", start: 1111, end: 1118 },
  { name: "重和", start: 1118, end: 1119 },
  { name: "宣和", start: 1119, end: 1125 },
  { name: "靖康", start: 1126, end: 1127 },
  { name: "建炎", start: 1127, end: 1130 },
  { name: "绍兴", start: 1131, end: 1162 },
  { name: "隆兴", start: 1163, end: 1164 },
  { name: "乾道", start: 1165, end: 1173 },
  { name: "淳熙", start: 1174, end: 1189 },
  { name: "绍熙", start: 1190, end: 1194 },
  { name: "庆元", start: 1195, end: 1200 },
  { name: "嘉泰", start: 1201, end: 1204 },
  { name: "开禧", start: 1205, end: 1207 },
  { name: "嘉定", start: 1208, end: 1224 },
  { name: "宝庆", start: 1225, end: 1227 },
  { name: "绍定", start: 1228, end: 1233 },
  { name: "端平", start: 1234, end: 1236 },
  { name: "嘉熙", start: 1237, end: 1240 },
  { name: "淳祐", start: 1241, end: 1252 },
  { name: "宝祐", start: 1253, end: 1258 },
  { name: "开庆", start: 1259, end: 1259 },
  { name: "景定", start: 1260, end: 1264 },
  { name: "咸淳", start: 1265, end: 1274 },
  { name: "德祐", start: 1275, end: 1276 },
  { name: "景炎", start: 1276, end: 1278 },
  { name: "祥兴", start: 1278, end: 1279 },
];

export const eraOf = (year: number): Era | undefined =>
  SONG_ERAS.find((era) => year >= era.start && year <= era.end);

/** 四库本小序是繁体；年号匹配前先归一，免得「紹熙」「開禧」认不出 */
const TRADITIONAL_TO_SIMPLIFIED: Record<string, string> = {
  紹: "绍",
  慶: "庆",
  開: "开",
  寶: "宝",
  興: "兴",
  寧: "宁",
  豐: "丰",
  聖: "圣",
  國: "国",
  觀: "观",
  曆: "历",
  熈: "熙",
  厯: "历",
  寳: "宝",
  寜: "宁",
  寕: "宁",
  祐: "祐",
};

const normalizeEraText = (text: string): string =>
  [...text].map((char) => TRADITIONAL_TO_SIMPLIFIED[char] ?? char).join("");

const GANZHI_PATTERN = /([甲乙丙丁戊己庚辛壬癸])([子丑寅卯辰巳午未申酉戌亥])/g;

export interface YearHint {
  year: number;
  /** 例如「淳熙丙申」「丙午」 */
  label: string;
}

/**
 * 从小序里找干支（可带年号前缀），在 [minYear, maxYear] 内给出候选年。
 * 带年号时限定到该年号区间；不带年号时只用作者生卒范围。只给提示，不写数据。
 */
export function suggestYears(text: string, minYear: number, maxYear: number): YearHint[] {
  const normalized = normalizeEraText(text);
  const hints = new Map<number, YearHint>();

  for (const match of normalized.matchAll(GANZHI_PATTERN)) {
    const ganzhi = `${match[1] ?? ""}${match[2] ?? ""}`;
    const index = match.index ?? 0;
    const prefix = normalized.slice(Math.max(0, index - 5), index);
    const era = SONG_ERAS.find((item) => prefix.endsWith(item.name));
    const lower = Math.max(minYear, era?.start ?? minYear);
    const upper = Math.min(maxYear, era?.end ?? maxYear);

    for (let year = lower; year <= upper; year += 1) {
      if (ganzhiOf(year) !== ganzhi) continue;
      hints.set(year, { year, label: `${era?.name ?? ""}${ganzhi}` });
    }
  }

  return [...hints.values()].sort((left, right) => left.year - right.year).slice(0, 8);
}
