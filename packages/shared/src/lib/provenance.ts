/**
 * 来源校验（L2）：作品的正文与词牌必须与该作者底本、词牌登记表对得上。
 * 纯函数，不读文件、不抛异常：底本与登记表由调用方解析后传进来（脚本与编辑台共用一份实现）。
 * 规则来源：docs/design/40-data-admin.md §4、docs/db/schema.md §5。
 */
import type { Dataset } from "../types/data";
import type { Issue } from "./validate";

/** 一部词集的底本条目（`data/textbase/*.json` 的只读摘要）：词牌原字与正文 */
export interface ProvenanceTextbase {
  /** `authors.id`，底本文件经 TEXTBASE_TO_AUTHOR 映射后的结果 */
  authorId: string;
  /** 底本文件名（不含 .json），出错时指认是哪一部词集 */
  file: string;
  /** 正文逐字相等即同一首；「莎行」这类整词脱字靠登记表的 raw 归一，不在这里猜 */
  pieces: { rhythmic: string; text: string }[];
}

/** 词牌登记表的一条（`data/compiled/rhythmics.json`）：规范名与它收下的全部原字写法 */
export interface ProvenanceRegistryEntry {
  key: string;
  raw: string[];
}

export interface ProvenanceInput {
  dataset: Dataset;
  textbase: ProvenanceTextbase[];
  registry: ProvenanceRegistryEntry[];
}

/**
 * 校验整份数据集的来源。错误路径用 `works[i].xxx`，界面据此把问题映射到表单控件。
 * 同一字段只报第一条：一处数据缺陷不要报成两条。
 */
export function validateProvenance({ dataset, textbase, registry }: ProvenanceInput): Issue[] {
  const issues: Issue[] = [];
  const err = (path: string, message: string) => issues.push({ level: "error", path, message });

  // ---- a. 登记表：一个原字只能指向一个词牌 ----
  const keySet = new Set<string>();
  const rawToKey = new Map<string, string>();
  for (const entry of registry) {
    keySet.add(entry.key);
    // 规范名本身也是它的一种写法：底本直接写作规范名时不必再在 raw 里重列
    rawToKey.set(entry.key, entry.key);
  }
  registry.forEach((entry, i) => {
    entry.raw.forEach((raw, j) => {
      const known = rawToKey.get(raw);
      if (known !== undefined && known !== entry.key) {
        err(`registry[${i}].raw[${j}]`, `原字「${raw}」同属两个词牌（${known}、${entry.key}）：一种写法只能归一个词牌`);
        return;
      }
      rawToKey.set(raw, entry.key);
    });
  });

  const sources = new Map(textbase.map((item) => [item.authorId, item]));

  dataset.works.forEach((work, i) => {
    const p = `works[${i}]`;
    const source = sources.get(work.author);

    // ---- b/c. 正文按所属作者的底本精确匹配 ----
    const hits = (source?.pieces ?? []).filter((piece) => piece.text === work.text);
    if (hits.length === 0) {
      err(
        `${p}.text`,
        source === undefined
          ? `正文不在底本中：作者「${work.author}」没有底本文件`
          : `正文不在底本中：底本《${source.file}》里没有这 ${work.text.length} 字`,
      );
      return;
    }
    if (hits.length > 1) {
      err(`${p}.text`, `底本同一正文有 ${hits.length} 条，无法据以定词牌：先修底本的切分`);
      return;
    }
    const piece = hits[0];

    // ---- f. 规范名必须是登记表里有的词牌（与 d 同字段，已在此处拦住就不再报未归一）----
    if (!keySet.has(work.rhythmic)) {
      err(`${p}.rhythmic`, `未登记词牌：「${work.rhythmic}」不在词牌登记表的 key 里`);
      return;
    }

    // ---- d. 底本原字经登记表归一的 key 必须等于作品的规范名 ----
    const expected = rawToKey.get(piece.rhythmic);
    if (expected === undefined) {
      err(`${p}.rhythmic`, `底本词牌未登记：「${piece.rhythmic}」不在词牌登记表里，无法归一`);
      return;
    }
    if (work.rhythmic !== expected) {
      err(
        `${p}.rhythmic`,
        `rhythmic 未归一：底本作「${piece.rhythmic}」，应为「${expected}」，实为「${work.rhythmic}」`,
      );
    }

    // ---- e. 存了底本原字就必须与底本一致 ----
    if (work.rhythmic_raw !== undefined && work.rhythmic_raw !== piece.rhythmic) {
      err(`${p}.rhythmic_raw`, `rhythmic_raw「${work.rhythmic_raw}」与底本原字「${piece.rhythmic}」不一致`);
    }
  });

  return issues;
}
