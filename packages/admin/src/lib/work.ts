import type { Stop, Work, WorkEvidence } from "../../../shared/src/types/data";
import type { TextbasePiece } from "./api";

/** 作品三态：由 stop / year 推导（schema §5），不另设字段 */
export type WorkState = "dated" | "placedUndated" | "undated";

export const workState = (work: Pick<Work, "stop" | "year">): WorkState => {
  if (work.stop === undefined) return "undated";
  return work.year === undefined ? "placedUndated" : "dated";
};

/** 切换三态：未编年清空站点/年份；只系地保留站点清年份；已编年带出站点与起始年 */
export const applyState = (work: Work, state: WorkState, stops: Stop[]): Work => {
  if (state === "undated") {
    return { ...work, stop: undefined, year: undefined, precision: "uncertain" };
  }
  const stop = stops.find((item) => item.id === work.stop) ?? stops[0];
  if (state === "placedUndated") {
    return { ...work, stop: stop?.id, year: undefined, precision: "uncertain" };
  }
  return { ...work, stop: stop?.id, year: work.year ?? stop?.from, precision: "year" };
};

/** `{author}-{year|nc}-{NN}`：与既有 id 同构；改年份不改 id（id 是不透明主键） */
export function nextWorkId(works: Work[], author: string, year: number | undefined): string {
  const segment = year === undefined ? "nc" : String(year);
  const prefix = `${author}-${segment}-`;
  const highest = works
    .filter((work) => work.id.startsWith(prefix))
    .reduce((max, work) => Math.max(max, Number.parseInt(work.id.slice(prefix.length), 10) || 0), 0);
  return `${prefix}${String(highest + 1).padStart(2, "0")}`;
}

export interface DraftInput {
  author: string;
  piece: TextbasePiece;
  /** 底本原字经登记表归一的规范名（PromotionPanel 传入） */
  rhythmic: string;
  works: Work[];
}

/** 从底本条目生成草稿：正文/小序/宫调/卷次原样带入，编年留空 */
export function draftFromTextbase({ author, piece, rhythmic, works }: DraftInput): Work {
  return {
    id: nextWorkId(works, author, undefined),
    author,
    rhythmic,
    ...(piece.rhythmic === rhythmic ? {} : { rhythmic_raw: piece.rhythmic }),
    ...(piece.preface === undefined ? {} : { preface: piece.preface }),
    ...(piece.mode === undefined ? {} : { mode: piece.mode }),
    text: piece.text,
    precision: "uncertain",
    evidence: "未编年",
    source: [piece.source, "底本无自序年月，待补编年依据"],
  };
}

export const evidencePrefix = (evidence: WorkEvidence): string =>
  evidence === "未编年" ? "未编年" : "编年";

/**
 * 「编年依据细节」文本框 → `source[1..]`：每行一条，已有前缀（编年/未编年/系地）的保留，
 * 其余按 evidence 补前缀。`source[0]`（底本卷次）始终来自底本，不接受手改。
 */
export function buildSource(base: string, details: string, evidence: WorkEvidence): string[] {
  const lines = details
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => (/^(编年|未编年|系地)：/.test(line) ? line : `${evidencePrefix(evidence)}：${line}`));
  return [base, ...lines].filter((line) => line !== "");
}
