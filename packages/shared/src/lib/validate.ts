import {
  ADMIN_LEVELS,
  DYNASTY_STAGES,
  STOP_KINDS,
  STOP_PRECISIONS,
  WORK_EVIDENCES,
  WORK_PRECISIONS,
  YEAR_MAX,
  YEAR_MIN,
  type Dataset,
  type Stop,
} from "../types/data";

export type IssueLevel = "error" | "warning";

export interface Issue {
  level: IssueLevel;
  /** 出问题的数据位置，如 stops[3].place */
  path: string;
  message: string;
}

/** 出处不得填数据库名：产物必须是原典（reference/data/forbidden.md §2④） */
const DATABASE_NAMES = ["CBDB", "CHGIS", "DGSD", "chinese-poetry", "Kanripo"];

/** 已知缺项基线：当前只收悬空路名，写在仓库根 `data/known-gaps.json`，只减不增 */
export interface KnownGaps {
  danglingRoads?: string[];
}

/** 基线内缺项的 warning 前缀；脚本据此把警告分成「基线内 / 基线外」。勿单独改动此行 */
export const BASELINE_GAP_PREFIX = "基线内缺项";

const isNonEmptyString = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.every(isNonEmptyString);

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

const inRange = (v: number, min: number, max: number) => v >= min && v <= max;

/**
 * 校验整份数据集。纯函数，不读文件、不抛异常：所有问题以 Issue 返回。
 * 规则来源：docs/db/schema.md §5 约束。
 * `knownGaps` 为已知缺项基线（可省略）：命中基线的缺项降为 warning，已失效的基线条目也报 warning。
 */
export function validateDataset(ds: Dataset, knownGaps: KnownGaps = {}): Issue[] {
  const issues: Issue[] = [];
  const err = (path: string, message: string) => issues.push({ level: "error", path, message });
  const warn = (path: string, message: string) => issues.push({ level: "warning", path, message });

  const authorIds = new Set<string>();
  const placeIds = new Set<string>();
  const stopIds = new Set<string>();
  const workIds = new Set<string>();
  const authorsById = new Map(ds.authors.map((a) => [a.id, a]));
  const stopsById = new Map(ds.stops.map((s) => [s.id, s]));
  /** `places.road` 存宋名，必须命中某条 admin = 路 的 song */
  const roadNames = new Set(ds.places.filter((pl) => pl.admin === "路").map((pl) => pl.song));
  const danglingRoads = knownGaps.danglingRoads ?? [];
  /** 悬空路名 → 引用它的地名路径；同一路名只报一条 warning，括号里带引用处数 */
  const danglingRoadRefs = new Map<string, string[]>();

  const checkUnique = (ids: Set<string>, id: unknown, path: string) => {
    if (!isNonEmptyString(id)) {
      err(path, "id 必填且为非空字符串");
      return;
    }
    if (ids.has(id)) err(path, `id 重复：${id}`);
    ids.add(id);
  };

  const checkSource = (source: unknown, path: string) => {
    if (!isStringArray(source)) {
      err(path, "source 必填且为非空字符串数组");
      return;
    }
    const hits = source.filter((s) => DATABASE_NAMES.some((n) => s.includes(n)));
    if (hits.length > 0) err(path, `source 不得填数据库名（${hits.join("、")}），须写原典`);
  };

  // ---- authors ----
  ds.authors.forEach((a, i) => {
    const p = `authors[${i}]`;
    checkUnique(authorIds, a.id, `${p}.id`);
    if (!isNonEmptyString(a.name)) err(`${p}.name`, "name 必填");
    checkSource(a.source, `${p}.source`);

    for (const key of ["birth", "death"] as const) {
      const v = a[key];
      if (v !== undefined && (!isInt(v) || !inRange(v, YEAR_MIN - 60, YEAR_MAX + 60))) {
        err(`${p}.${key}`, `${key} 应为合理年份整数`);
      }
    }
    if (a.birth !== undefined && a.death !== undefined && a.birth > a.death) {
      err(`${p}`, `birth(${a.birth}) 晚于 death(${a.death})`);
    }
    if (a.dynasty_stage && !DYNASTY_STAGES.includes(a.dynasty_stage)) {
      err(`${p}.dynasty_stage`, `dynasty_stage 取值非法：${a.dynasty_stage}`);
    }
  });

  // ---- places ----
  ds.places.forEach((pl, i) => {
    const p = `places[${i}]`;
    checkUnique(placeIds, pl.id, `${p}.id`);
    if (!isNonEmptyString(pl.song)) err(`${p}.song`, "song 必填");
    if (!isNonEmptyString(pl.modern)) err(`${p}.modern`, "modern 必填");
    checkSource(pl.source, `${p}.source`);
    if (!isStringArray(pl.coord_source)) err(`${p}.coord_source`, "coord_source 必填（坐标据何核对）");

    if (typeof pl.lon !== "number" || !inRange(pl.lon, 70, 140)) err(`${p}.lon`, "lon 应在 70–140");
    if (typeof pl.lat !== "number" || !inRange(pl.lat, 15, 55)) err(`${p}.lat`, "lat 应在 15–55");
    if (pl.admin && !ADMIN_LEVELS.includes(pl.admin)) err(`${p}.admin`, `admin 取值非法：${pl.admin}`);

    if (pl.road !== undefined) {
      if (!isNonEmptyString(pl.road)) {
        err(`${p}.road`, "road 应为非空字符串（存宋名，不存 id）");
      } else if (!roadNames.has(pl.road)) {
        if (danglingRoads.includes(pl.road)) {
          const refs = danglingRoadRefs.get(pl.road) ?? [];
          refs.push(`${p}.road`);
          danglingRoadRefs.set(pl.road, refs);
        } else {
          err(`${p}.road`, `road「${pl.road}」不是已有的路级地名（须等于某条 admin = 路 的 song）`);
        }
      }
    }
  });

  // ---- stops ----
  ds.stops.forEach((s, i) => {
    const p = `stops[${i}]`;
    checkUnique(stopIds, s.id, `${p}.id`);
    checkSource(s.source, `${p}.source`);

    if (!authorIds.has(s.author)) err(`${p}.author`, `引用了不存在的作者：${s.author}`);
    if (!placeIds.has(s.place)) err(`${p}.place`, `引用了不存在的地点：${s.place}`);
    if (!STOP_PRECISIONS.includes(s.precision)) {
      err(`${p}.precision`, `站点 precision 只能取 year / uncertain，实为：${s.precision}`);
    }
    if (!STOP_KINDS.includes(s.kind)) err(`${p}.kind`, `kind 取值非法：${s.kind}`);

    if (!isInt(s.from) || !inRange(s.from, YEAR_MIN, YEAR_MAX)) {
      err(`${p}.from`, `from 应为 ${YEAR_MIN}–${YEAR_MAX} 的整数`);
    }
    if (!isInt(s.to) || !inRange(s.to, YEAR_MIN, YEAR_MAX)) {
      err(`${p}.to`, `to 应为 ${YEAR_MIN}–${YEAR_MAX} 的整数`);
    }
    if (isInt(s.from) && isInt(s.to) && s.to < s.from) {
      err(`${p}`, `to(${s.to}) 早于 from(${s.from})`);
    }
  });

  // 同一作者同一地的多个站点按 from 排序后年段不得交叠（同地去而复返可另立一段，但不得重叠）
  const stopsByAuthorPlace = new Map<string, { index: number; stop: Stop }[]>();
  ds.stops.forEach((s, i) => {
    const key = `${s.author}\u0000${s.place}`;
    const list = stopsByAuthorPlace.get(key) ?? [];
    list.push({ index: i, stop: s });
    stopsByAuthorPlace.set(key, list);
  });
  for (const list of stopsByAuthorPlace.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.stop.from - b.stop.from || a.stop.to - b.stop.to);
    for (let k = 1; k < sorted.length; k += 1) {
      const prev = sorted[k - 1]!;
      const cur = sorted[k]!;
      if (!isInt(prev.stop.from) || !isInt(prev.stop.to) || !isInt(cur.stop.from)) continue;
      if (prev.stop.to >= cur.stop.from) {
        err(
          `stops[${cur.index}]`,
          `站点 ${cur.stop.id} 的年段与站点 ${prev.stop.id} 重叠（${prev.stop.from}–${prev.stop.to} 与 ${cur.stop.from}–${cur.stop.to}）；同地去而复返须分段不重叠`,
        );
      }
    }
  }

  // ---- works ----
  ds.works.forEach((w, i) => {
    const p = `works[${i}]`;
    checkUnique(workIds, w.id, `${p}.id`);
    checkSource(w.source, `${p}.source`);

    if (!authorIds.has(w.author)) err(`${p}.author`, `引用了不存在的作者：${w.author}`);
    if (!isNonEmptyString(w.rhythmic)) err(`${p}.rhythmic`, "rhythmic（词牌）必填");
    if (!isNonEmptyString(w.text)) err(`${p}.text`, "text 必填");

    if (w.reviewed !== undefined && typeof w.reviewed !== "boolean") {
      err(`${p}.reviewed`, "reviewed 若存在必须为布尔值");
    }

    if (!WORK_PRECISIONS.includes(w.precision)) {
      err(`${p}.precision`, `precision 取值非法：${w.precision}`);
    }
    if (w.precision === "uncertain" && w.year !== undefined) {
      err(`${p}.year`, "precision=uncertain 时 year 必须留空");
    }
    if (w.precision !== "uncertain" && w.year === undefined) {
      err(`${p}.year`, `precision=${w.precision} 时 year 必填`);
    }
    if (w.year !== undefined && (!isInt(w.year) || !inRange(w.year, YEAR_MIN, YEAR_MAX))) {
      err(`${p}.year`, `year 应为 ${YEAR_MIN}–${YEAR_MAX} 的整数`);
    }

    // 编年依据分级（schema §5）：未编年只约束无 year（系地待年仍成立），存疑 / 组词须说明依据
    if (!WORK_EVIDENCES.includes(w.evidence)) {
      err(`${p}.evidence`, `evidence 必填，且只能取 ${WORK_EVIDENCES.join(" / ")}，实为：${String(w.evidence)}`);
    }
    if (w.evidence === "未编年" && w.year !== undefined) {
      err(`${p}.year`, `evidence=未编年 时 year 必须留空，实为：${w.year}`);
    }
    if ((w.evidence === "存疑" || w.evidence === "组词") && !isNonEmptyString(w.note)) {
      err(`${p}.note`, `evidence=${w.evidence} 时 note 必填（写明存疑或组词的依据）`);
    }

    // 作品三态（schema §5）：未系地 ⇒ 无 year、precision = uncertain
    const stop = w.stop ? stopsById.get(w.stop) : undefined;
    if (!w.stop) {
      if (w.precision !== "uncertain") {
        err(`${p}.precision`, `stop 缺失（未系地）时 precision 必须为 uncertain，实为：${w.precision}`);
      }
      if (w.year !== undefined) {
        err(`${p}.year`, "stop 缺失（未系地）时 year 必须留空：未系地不存在精确年份");
      }
    } else if (!stop) {
      err(`${p}.stop`, `引用了不存在的站点：${w.stop}`);
    } else {
      if (w.year !== undefined && (w.year < stop.from || w.year > stop.to)) {
        err(`${p}.year`, `year(${w.year}) 不在所属站点区间 ${stop.from}–${stop.to} 内`);
      }
      if (stop.author !== w.author) {
        err(`${p}.author`, `与所属站点 ${stop.id} 的作者（${stop.author}）不一致`);
      }
    }

    const author = authorsById.get(w.author);
    if (author?.birth !== undefined && author?.death !== undefined && w.year !== undefined) {
      if (w.year < author.birth || w.year > author.death) {
        warn(`${p}.year`, `year(${w.year}) 不在作者生卒年 ${author.birth}–${author.death} 内`);
      }
    }
  });

  // 基线棘轮：基线内缺项每条路名只报一条 warning（个数可核），路名已补齐则报“基线项已失效”
  danglingRoads.forEach((road, i) => {
    if (roadNames.has(road)) {
      warn(
        `known-gaps.danglingRoads[${i}]`,
        "基线项已失效（该路名已不再悬空），请从 data/known-gaps.json 删除",
      );
      return;
    }
    const refs = danglingRoadRefs.get(road);
    if (refs && refs.length > 0) {
      warn(refs[0]!, `${BASELINE_GAP_PREFIX}：「${road}」暂无 admin = 路 的地名条目（${refs.length} 处地名引用）`);
    }
  });

  return issues;
}

/** 正样本零 issue；错误数量单列，便于脚本判定退出码 */
export function summarize(issues: Issue[]) {
  return {
    errors: issues.filter((i) => i.level === "error").length,
    warnings: issues.filter((i) => i.level === "warning").length,
  };
}
