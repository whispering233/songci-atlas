import {
  ADMIN_LEVELS,
  DYNASTY_STAGES,
  STOP_KINDS,
  STOP_PRECISIONS,
  WORK_PRECISIONS,
  YEAR_MAX,
  YEAR_MIN,
  type Dataset,
} from "@/shared/types/data";

export type IssueLevel = "error" | "warning";

export interface Issue {
  level: IssueLevel;
  /** 出问题的数据位置，如 stops[3].place */
  path: string;
  message: string;
}

/** 出处不得填数据库名：产物必须是原典（reference/data/forbidden.md §2④） */
const DATABASE_NAMES = ["CBDB", "CHGIS", "DGSD", "chinese-poetry", "Kanripo"];

const isNonEmptyString = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.every(isNonEmptyString);

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

const inRange = (v: number, min: number, max: number) => v >= min && v <= max;

/**
 * 校验整份数据集。纯函数，不读文件、不抛异常：所有问题以 Issue 返回。
 * 规则来源：docs/db/schema.md §5 约束。
 */
export function validateDataset(ds: Dataset): Issue[] {
  const issues: Issue[] = [];
  const err = (path: string, message: string) => issues.push({ level: "error", path, message });
  const warn = (path: string, message: string) => issues.push({ level: "warning", path, message });

  const authorIds = new Set<string>();
  const placeIds = new Set<string>();
  const stopIds = new Set<string>();
  const workIds = new Set<string>();
  const authorsById = new Map(ds.authors.map((a) => [a.id, a]));
  const stopsById = new Map(ds.stops.map((s) => [s.id, s]));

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

  // ---- works ----
  ds.works.forEach((w, i) => {
    const p = `works[${i}]`;
    checkUnique(workIds, w.id, `${p}.id`);
    checkSource(w.source, `${p}.source`);

    if (!authorIds.has(w.author)) err(`${p}.author`, `引用了不存在的作者：${w.author}`);
    if (!isNonEmptyString(w.rhythmic)) err(`${p}.rhythmic`, "rhythmic（词牌）必填");
    if (!isNonEmptyString(w.text)) err(`${p}.text`, "text 必填");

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

    const stop = stopsById.get(w.stop);
    if (!w.stop) {
      err(`${p}.stop`, "stop 必填：每首作品必须属于一个站点");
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

  return issues;
}

/** 正样本零 issue；错误数量单列，便于脚本判定退出码 */
export function summarize(issues: Issue[]) {
  return {
    errors: issues.filter((i) => i.level === "error").length,
    warnings: issues.filter((i) => i.level === "warning").length,
  };
}
