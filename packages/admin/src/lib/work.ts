import type { Stop, Work, WorkEvidence } from "../../../shared/src/types/data";
import type { TextbasePiece } from "./api";

/** 作品三态：由 stop / year 推导（schema §5），不另设字段 */
export type WorkState = "dated" | "placedUndated" | "undated";

export const workState = (work: Pick<Work, "stop" | "year">): WorkState => {
  if (work.stop === undefined) return "undated";
  return work.year === undefined ? "placedUndated" : "dated";
};

/** 已编年时「未编年」升级为「编年结论」；清空编年时「编年结论/自证」降回「未编年」 */
const syncEvidence = (work: Work, dated: boolean): WorkEvidence => {
  if (dated) return work.evidence === "未编年" ? "编年结论" : work.evidence;
  return work.evidence === "编年结论" || work.evidence === "自证" ? "未编年" : work.evidence;
};

/** 切换三态：未编年清空站点/年份；只系地保留站点清年份；已编年带出站点与起始年 */
export const applyState = (work: Work, state: WorkState, stops: Stop[]): Work => {
  if (state === "undated") {
    return {
      ...work,
      stop: undefined,
      year: undefined,
      precision: "uncertain",
      evidence: syncEvidence(work, false),
    };
  }
  const stop = stops.find((item) => item.id === work.stop) ?? stops[0];
  if (state === "placedUndated") {
    return { ...work, stop: stop?.id, year: undefined, precision: "uncertain" };
  }
  return {
    ...work,
    stop: stop?.id,
    year: work.year ?? stop?.from,
    precision: work.precision === "month" ? "month" : "year",
    evidence: syncEvidence(work, true),
  };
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
    source: [piece.source, "编年依据待补"],
  };
}

export const evidencePrefix = (evidence: WorkEvidence): string =>
  evidence === "未编年" ? "未编年" : "编年";

const SOURCE_PREFIX = /^(编年|未编年|系地)[：:]\s*/;

/**
 * 「编年依据细节」文本框 → `source[1..]`：每行一条；「编年/未编年」前缀按 evidence 重写，
 * 「系地：」保留，无前缀行自动补。`source[0]`（底本卷次）始终来自底本，不接受手改。
 */
export function buildSource(base: string, details: string, evidence: WorkEvidence): string[] {
  const prefix = evidencePrefix(evidence);
  const lines = details
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => {
      const match = SOURCE_PREFIX.exec(line);
      if (match === null) return `${prefix}：${line}`;
      const body = line.slice(match[0].length).trim();
      if (body === "") return "";
      // 「系地：」独立于编年依据，保留；「编年/未编年」按当前 evidence 重写，避免改依据后留旧前缀
      return match[1] === "系地" ? `系地：${body}` : `${prefix}：${body}`;
    })
    .filter((line) => line !== "");
  return [base, ...lines].filter((line) => line !== "");
}
