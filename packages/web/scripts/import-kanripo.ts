/**
 * 四库词集（Kanripo mandoku 纯文本）→ data/textbase/<词人>.json
 *
 * 用法：`pnpm -F web exec tsx scripts/import-kanripo.ts <克隆目录>`
 * <克隆目录> 下需有 `git clone --depth 1 https://github.com/kanripo/KR4jXXXX`（分支 WYG）的结果，
 * 即 `<克隆目录>/KR4j0005/KR4j0005_001.txt`。克隆不进仓库。
 *
 * 切分规则（mandoku 书写惯例，见 docs/reference/data/songci-text.md §3.1）：
 * - `¶` 行分隔符，`<pb:…>` 页标记，`#+…` 头信息；
 * - 全角空格缩进定层级：词牌行缩进 headerIndent，小序续行更深，正文不缩进；
 * - 小序内 `/` 是换行标记，去掉即复原连排文字；
 * - `又` 表示同调再作，词牌沿用上一条；
 * - 宫调：词牌括注是宫调的（白石）、卷内独立宫调标题行的（樂章集）都进 `mode`，不进 `preface`；
 * - 校记：小序里从「○」起的部分、整段是校勘语的一律丢弃；
 * - 正文内小字夹注（括号内容）、缺字标记（□/囗）、未定字形（`&KR…;`）一律剥离；
 * - 正文里单个全角空格是上下片分隔；连续的全角空格折叠为一个，首尾去掉（不保留原样）。
 */
import { access, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export interface TextbaseWork {
  rhythmic: string;
  preface?: string;
  mode?: string;
  text: string;
  juan: string;
  source: string;
}

export interface Book {
  /** 词人 id，即产物文件名 */
  author: string;
  repo: string;
  title: string;
  /** 参与解析的卷（文件号）；提要卷、非词卷、跋、与他卷重复的卷不列 */
  juan: string[];
  /** 词牌行的全角缩进数（東坡/稼軒 2，白石 3） */
  headerIndent: number;
  /** 底本里书名的另写（页眉页脚的书名行按它丢弃）；缺省即 title */
  titles?: string[];
  /** 该行之后已非词（《安陸集》"詩"、《漱玉詞》"附"） */
  stopAt?: string[];
  /** 文件号 → 卷次；缺省即文件号。漱玉詞无提要卷，文件 000 就是卷一 */
  volumes?: Record<string, string>;
}

export const BOOKS: Book[] = [
  { author: "yanshu", repo: "KR4j0001", title: "珠玉詞", juan: ["001"], headerIndent: 2 },
  { author: "ouyangxiu", repo: "KR4j0002", title: "六一詞", juan: ["001"], headerIndent: 2 },
  { author: "liuyong", repo: "KR4j0003", title: "樂章集", juan: ["001"], headerIndent: 2 },
  { author: "zhangxian", repo: "KR4j0004", title: "安陸集", juan: ["001"], headerIndent: 2, stopAt: ["詩"] },
  { author: "sushi", repo: "KR4j0005", title: "東坡詞", juan: ["001"], headerIndent: 2 },
  { author: "huangtingjian", repo: "KR4j0006", title: "山谷詞", juan: ["001"], headerIndent: 2 },
  { author: "qinguan", repo: "KR4j0008", title: "淮海詞", juan: ["001"], headerIndent: 2 },
  // 卷末是晏幾道自序（補亡一編…），其下已无词
  { author: "yanjidao", repo: "KR4j0010", title: "小山詞", juan: ["001"], headerIndent: 2, stopAt: ["補亡一編"] },
  { author: "maopang", repo: "KR4j0014", title: "東堂詞", juan: ["001"], headerIndent: 2 },
  { author: "zhoubangyan", repo: "KR4j0015", title: "片玉詞", juan: ["001", "002", "003"], headerIndent: 2 },
  { author: "yemengde", repo: "KR4j0020", title: "石林詞", juan: ["001"], headerIndent: 2 },
  { author: "xiangziyin", repo: "KR4j0025", title: "酒邊詞", juan: ["001", "002"], headerIndent: 2 },
  { author: "chenyuyi", repo: "KR4j0026", title: "無住詞", juan: ["001"], headerIndent: 2 },
  {
    author: "liqingzhao",
    repo: "KR4j0027",
    title: "漱玉詞",
    juan: ["000"],
    headerIndent: 2,
    titles: ["漱玉詞", "潄玉詞"],
    stopAt: ["附"],
    volumes: { "000": "1" },
  },
  { author: "zhangxiaoxiang", repo: "KR4j0033", title: "于湖詞", juan: ["001", "002", "003"], headerIndent: 2 },
  { author: "jiaxuan", repo: "KR4j0040", title: "稼軒詞", juan: ["001", "002", "003", "004"], headerIndent: 2 },
  { author: "luyou", repo: "KR4j0043", title: "放翁詞", juan: ["001"], headerIndent: 2 },
  // 白石卷一为鐃歌、越九歌、琴曲（非词，且带旁谱），只取卷二至卷五
  { author: "baishi", repo: "KR4j0047", title: "白石道人歌曲", juan: ["002", "003", "004", "005"], headerIndent: 3 },
  // 絶筆、補遺两卷的正文并見丁稿卷四，另立文件是重复，只取甲乙丙丁四稿
  { author: "wuwenying", repo: "KR4j0048", title: "夢窗稿", juan: ["001", "002", "003", "004"], headerIndent: 2, titles: ["夢窗"] },
  { author: "liuguo", repo: "KR4j0050", title: "龍洲詞", juan: ["001"], headerIndent: 2 },
  { author: "jiangjie", repo: "KR4j0053", title: "竹山詞", juan: ["001"], headerIndent: 2 },
  { author: "shidazu", repo: "KR4j0055", title: "梅溪詞", juan: ["001"], headerIndent: 2 },
];

const HAN = /\p{Script=Han}/u;

/**
 * 宫调名：`中吕宫` / `黄鍾商` / `正平調近` / `仙吕調犯商調` / `俗名大石`。
 * 白石写在词牌括注里，樂章集按宫调分立标题行；两者都整段是宫调，不掺小序。
 */
const MODE = /^(?:(?:[\p{Script=Han}]{1,3}(?:宮|宫|調|调|商|角|羽)){1,2}(?:近)?|俗名[\p{Script=Han}]{2,4})$/u;

/** 校勘语：小序里的编者校记，不是底本文字 */
const GLOSS = /(舊刻|舊重刻|元刻|時刻|一刻|或刻|重出|依宋本|刪去|删去|不載|原闕|原缺|攷)/;

/**
 * 页眉页脚与旁谱行：不是词句，也不能当作缺字留在正文里。
 * 白石的旁谱在 WYG 转写里只剩 `□` 和工尺的 `一`，整行都是记号而非文字。
 */
function isFurniture(line: string): boolean {
  return (
    !HAN.test(line) ||
    /^[□囗一\s\u3000]*$/u.test(line) ||
    /^欽定四庫全書$/.test(line) ||
    /[巻卷][一二三四五六七八九十]+$/.test(line) ||
    /撰$/.test(line)
  );
}

/**
 * 正文里也会夹小字注（如「(原闕/)」「(平/聲)」），其中的 `/` 同样是换行标记，不是底本文字
 */
function dropBreaks(raw: string): string {
  return raw.replace(/\//g, "");
}

/**
 * 正文夹注与缺字标记：括号内容（可跨行、可嵌套）、`□`/`囗`、未定字形一律剥离，
 * 剥离后正文不留括号。返回剥掉了几处。
 */
export function stripNotes(raw: string): { text: string; removed: number } {
  let text = "";
  let depth = 0;
  let removed = 0;
  for (const char of raw.replace(/&KR\d+;/g, "")) {
    if (char === "(" || char === "（") {
      depth += 1;
      removed += 1;
      continue;
    }
    if (char === ")" || char === "）") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth > 0) continue;
    if (char === "□" || char === "囗") {
      removed += 1;
      continue;
    }
    text += char;
  }
  return { text, removed };
}

/**
 * 小序：跨行时四库本每行重开一对括号，逐行去掉；从「○」起的校勘语丢弃，
 * 剩下整段是校勘语的也丢弃。
 */
export function cleanPreface(parts: string[]): { text: string; cut: boolean } {
  // 跨行时每行重开一对括号，先逐行去掉；小序里还会再夹一层小字注（「濩索(一曰濩弦)」）
  const raw = stripNotes(
    parts.map((part) => dropBreaks(part).replace(/^\(/, "").replace(/\)$/, "")).join(""),
  ).text;
  const at = raw.indexOf("○");
  const head = at >= 0 ? raw.slice(0, at) : raw;
  const editorial = GLOSS.test(head) || head.startsWith("案");
  return { text: editorial ? "" : head, cut: editorial || at >= 0 };
}

interface Draft {
  /** 词牌行原文（"又" 原样保留，用于统计同调再作条数） */
  name: string;
  rhythmic: string;
  mode?: string;
  /** 宫调来源：括注（就近者优先）/ 卷内标题行 */
  modeFrom?: "paren" | "heading";
  preface: string[];
  text: string[];
}

/** 解析一卷 → 词条草稿；notes 收集需要人看的结构异常 */
export function parseJuan(raw: string, book: Book): { drafts: Draft[]; notes: string[] } {
  const drafts: Draft[] = [];
  const notes: string[] = [];
  const titles = book.titles ?? [book.title];
  let lastRhythmic = "";
  let headingMode: string | undefined;
  let current: Draft | undefined;

  for (const rawLine of raw.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    if (line.startsWith("#+") || line.startsWith("<pb:") || line.startsWith("# -*-")) continue;
    const indent = line.length - line.replace(/^\u3000+/, "").length;
    const body = line.slice(indent).replace(/¶\s*$/, "").trimEnd();
    // 页眉页脚、旁谱行在各缩进层都有（于湖詞的书名行、撰者行与词牌同缩进）
    if (!body || isFurniture(body)) continue;

    if (indent < book.headerIndent) {
      // 不缩进与单缩进都是正文；单缩进即上下片之间
      if (book.stopAt?.some((heading) => body.startsWith(heading))) break;
      if (titles.some((title) => body.startsWith(title))) continue;
      if (MODE.test(body)) {
        // 樂章集按宫调编排：标题行只更新当前宫调，本身不产生词条、不进正文
        headingMode = body;
        continue;
      }
      if (!current) continue;
      current.text.push((indent === 1 ? "\u3000" : "") + dropBreaks(body));
      continue;
    }

    if (indent === book.headerIndent) {
      const match = /^([^(]+?)(?:\((.*))?$/.exec(body);
      if (!match) {
        notes.push(`词牌行无法解析：${body}`);
        current = undefined;
        continue;
      }
      // 词牌名最长七字（《凤凰台上忆吹箫》），阈值取十字留余量；超过十字的行按正文处理
      // （于湖詞每首正文首行与词牌同缩进，只能靠长度区分）
      if (match[1].length > 10) {
        current?.text.push(dropBreaks(match[1]) + (match[2] === undefined ? "" : `(${match[2]}`));
        continue;
      }
      lastRhythmic = mergeTail(drafts) ?? lastRhythmic;
      const name = match[1].replace(/&KR\d+;/g, "");
      if (name === "又" && !lastRhythmic) notes.push(`首条即「又」，无词牌可沿用：${body}`);
      else if (name !== "又") lastRhythmic = name;
      const paren = match[2] === undefined ? undefined : dropBreaks(match[2]).replace(/\)$/, "");
      const parenMode = paren !== undefined && MODE.test(paren) ? paren : undefined;
      if (parenMode && headingMode && parenMode !== headingMode) {
        notes.push(`宫调冲突：${lastRhythmic} 括注 ${parenMode} / 标题行 ${headingMode}`);
      }
      current = {
        name,
        rhythmic: lastRhythmic,
        ...(parenMode ? { mode: parenMode, modeFrom: "paren" as const } : headingMode ? { mode: headingMode, modeFrom: "heading" as const } : {}),
        preface: match[2] === undefined || parenMode ? [] : [match[2]],
        text: [],
      };
      drafts.push(current);
      continue;
    }

    // 小序续行：東坡/稼軒 以小括号续行，白石直接用更深一层缩进
    if (!current) continue;
    if (current.text.length > 0) {
      // 正文已起，这层缩进多是底本页面排版（夹注行、卷尾题名），仍属正文
      current.text.push(dropBreaks(body));
      continue;
    }
    current.preface.push(body);
  }

  // 卷尾也可能落一条没跟出正文的候选词牌
  mergeTail(drafts);
  return { drafts, notes };
}

/**
 * 没跟出正文的候选词牌其实是上一条的下片末行：
 * 于湖詞每首下片末行与词牌同缩进（「水碧湘樓閣」「竚為誰攀折」），只能靠「其后无正文」判出。
 */
function mergeTail(drafts: Draft[]): string | undefined {
  const tail = drafts.at(-1);
  const host = drafts.at(-2);
  if (!tail || !host || tail.text.length) return undefined;
  host.text.push("\u3000" + tail.name);
  drafts.pop();
  return host.rhythmic;
}

/** 卷号既取文件名也取 `#+PROPERTY: JUAN`，两者不一致说明卷次错位 */
function checkJuan(raw: string, juan: string, notes: string[]) {
  const declared = /^#\+PROPERTY: JUAN\s+巻?(\S+)/m.exec(raw)?.[1];
  const numeral = "一二三四五六七八九十";
  if (declared && declared.length === 1 && numeral.includes(declared)) {
    const n = numeral.indexOf(declared) + 1;
    if (String(n).padStart(3, "0") !== juan) notes.push(`卷号不一致：文件名 ${juan} / 头信息 ${declared}`);
  }
}

export interface ParseStats {
  /** 小序里剥掉的校记条数 */
  gloss: number;
  /** 正文里剥掉的夹注/缺字标记处数 */
  notes: number;
  /** 宫调来源：括注 / 标题行 */
  modeFromParen: number;
  modeFromHeading: number;
}

/** 《淮海詞》的《調笑令》是轉踏：詩＋詞共十組，底本以「右某」標記每組結束。
 *  詩 8 句 × 7 字 = 56；詞定格 38 字。長度不吻合就整條不動，宁可不拆。 */
const ZHUANTA = { rhythmic: "調笑令", poem: 56, ci: 38, units: 10 };

/** 轉踏裡「詞」的起點：调笑令必然以詩末二字頂針開頭。
 *  只在「詩應有的長度」附近找，不全文掃——詩本身就常有疊字（崔鶯鶯、𣺌𣺌），全文掃會誤命中。 */
function junctionOf(body: string): number {
  const from = ZHUANTA.poem - 6;
  const to = Math.min(body.length - 6, ZHUANTA.poem + 10);
  for (let i = from; i <= to; i++) {
    if (body.slice(i, i + 2) === body.slice(i - 2, i)) return i;
  }
  return -1;
}

/** 把轉踏拆成單首；任一組定位失敗或長度誇張就整條回退，不冒險切。 */
function splitZhuanTa(work: TextbaseWork): TextbaseWork[] {
  if (!work.rhythmic.includes(ZHUANTA.rhythmic) || !work.text.includes("右")) return [work];
  const parts = work.text.split(/右([^\u3000]{1,10})/);
  if (parts.length < 3) return [work];

  const out: TextbaseWork[] = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const body = (parts[i] ?? "").replace(/\u3000/g, "");
    const name = (parts[i + 1] ?? "").trim();
    if (!name || body.length === 0) return [work];
    const cut = junctionOf(body);
    if (cut < 0) return [work];
    const poem = [...body.slice(0, cut)].length;
    const ci = [...body.slice(cut)].length;
    if (poem < 50 || poem > 62 || ci < 32 || ci > 46) return [work];
    out.push({ ...work, preface: name, text: body.slice(cut) });
  }
  return out.length === ZHUANTA.units ? out : [work];
}

export function toWorks(drafts: Draft[], book: Book, juan: string): { works: TextbaseWork[]; stats: ParseStats } {
  const source = `《${book.title}》四庫本 ${book.repo} 卷${book.volumes?.[juan] ?? Number(juan)}`;
  const stats: ParseStats = { gloss: 0, notes: 0, modeFromParen: 0, modeFromHeading: 0 };
  const works = drafts.flatMap((draft) => {
    const preface = cleanPreface(draft.preface);
    if (preface.cut) stats.gloss += 1;
    if (draft.modeFrom === "paren") stats.modeFromParen += 1;
    if (draft.modeFrom === "heading") stats.modeFromHeading += 1;
    const text = stripNotes(draft.text.join(""));
    stats.notes += text.removed;
    return splitZhuanTa({
      rhythmic: draft.rhythmic,
      ...(preface.text ? { preface: preface.text } : {}),
      ...(draft.mode ? { mode: draft.mode } : {}),
      text: text.text.replace(/\u3000{2,}/g, "\u3000").replace(/^\u3000+|\u3000+$/g, ""),
      juan,
      source,
    });
  });
  return { works, stats };
}

export async function parseBook(root: string, book: Book) {
  const works: TextbaseWork[] = [];
  const notes: string[] = [];
  const stats: ParseStats = { gloss: 0, notes: 0, modeFromParen: 0, modeFromHeading: 0 };
  let reused = 0;
  for (const juan of book.juan) {
    const file = join(root, book.repo, `${book.repo}_${juan}.txt`);
    const raw = await readFile(file, "utf8");
    checkJuan(raw, juan, notes);
    const { drafts, notes: juanNotes } = parseJuan(raw, book);
    notes.push(...juanNotes.map((note) => `${juan}：${note}`));
    reused += drafts.filter((draft) => draft.name === "又").length;
    const parsed = toWorks(drafts, book, juan);
    works.push(...parsed.works);
    stats.gloss += parsed.stats.gloss;
    stats.notes += parsed.stats.notes;
    stats.modeFromParen += parsed.stats.modeFromParen;
    stats.modeFromHeading += parsed.stats.modeFromHeading;
    if (!parsed.works.length) notes.push(`${juan}：本卷没切出词条`);
  }
  return { works, reused, notes, stats };
}

export function summarize(name: string, works: TextbaseWork[], reused: number, stats: ParseStats) {
  const withPreface = works.filter((work) => work.preface).length;
  const withMode = works.filter((work) => work.mode).length;
  const empty = works.filter((work) => !work.text).length;
  const len = works.reduce((sum, work) => sum + work.text.length, 0);
  const rate = ((withPreface / works.length) * 100).toFixed(1);
  return {
    name,
    total: works.length,
    withPreface,
    rate,
    reused,
    withMode,
    stats,
    empty,
    avgLen: works.length ? (len / works.length).toFixed(1) : "0",
    rhythmicCount: new Set(works.map((work) => work.rhythmic)).size,
  };
}

/** 产物自检：空正文或残留标记都说明切分或清洗出了问题 */
function assertSanity(name: string, works: TextbaseWork[]) {
  for (const work of works) {
    if (!work.rhythmic) throw new Error(`${name}：有词条缺词牌`);
    if (!work.text) throw new Error(`${name}：${work.rhythmic} 正文为空`);
    if (work.preface !== undefined && !work.preface) throw new Error(`${name}：${work.rhythmic} 小序为空字符串`);
    if (/[¶<]/.test(work.text + (work.preface ?? ""))) throw new Error(`${name}：${work.rhythmic} 残留 mandoku 标记`);
    if (/[()（）○□囗]|&KR\d+;/.test(work.text + (work.preface ?? ""))) {
      throw new Error(`${name}：${work.rhythmic} 残留括号/缺字/校记`);
    }
  }
}

/** 每个词集都要有第一卷，缺文件说明这本没克隆下来 */
async function hasSource(root: string, book: Book) {
  try {
    await access(join(root, book.repo, `${book.repo}_${book.juan[0]}.txt`));
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const src = resolve(process.argv[2] ?? join(process.env.TEMP ?? "/tmp", "kanripo"));
  const outDir = resolve(fileURLToPath(new URL("../../..", import.meta.url)), "data/textbase");
  const map = JSON.parse(await readFile(join(outDir, "normalize-map.json"), "utf8")) as Record<string, string>;
  let corpus = "";

  for (const book of BOOKS) {
    if (!(await hasSource(src, book))) {
      console.log(`${book.author} 跳过：${src} 下没有 ${book.repo}/${book.repo}_${book.juan[0]}.txt`);
      continue;
    }
    const { works, reused, notes, stats } = await parseBook(src, book);
    assertSanity(book.author, works);
    await writeFile(join(outDir, `${book.author}.json`), `${JSON.stringify(works, null, 2)}\n`);
    corpus += works.map((work) => work.text + (work.preface ?? "") + work.rhythmic).join("");
    const s = summarize(book.author, works, reused, stats);
    const perJuan = book.juan.map((j) => `${Number(j)}卷 ${works.filter((w) => w.juan === j).length}`).join(" / ");
    console.log(
      `${s.name} ${s.total} 条（${perJuan}）/ 小序 ${s.withPreface}（${s.rate}%）` +
        ` / 宫调 ${s.withMode}（括注 ${stats.modeFromParen} 标题行 ${stats.modeFromHeading}）` +
        ` / 校记剥离 ${stats.gloss} / 夹注剥离 ${stats.notes}` +
        ` / 词牌 ${s.rhythmicCount} 种 / 「又」${s.reused} / 均长 ${s.avgLen}`,
    );
    for (const note of notes) console.log(`  ! ${note}`);
  }

  // 归一映射只服务于将来的检索，这里只校验每条都被正文真正用上，不往产物里写
  const absent = Object.keys(map).filter((variant) => !corpus.includes(variant));
  if (absent.length) throw new Error(`归一映射有底本中不存在的字：${absent.join("")}`);
  const covered = [...corpus].filter((char) => map[char]).length;
  console.log(`归一映射 ${Object.keys(map).length} 条，覆盖底本 ${covered} / ${corpus.length} 字`);
}

// 测试要 import 上面的纯函数，所以只在被直接执行时跑命令行
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((cause: unknown) => {
    console.error(cause instanceof Error ? cause.message : String(cause));
    process.exit(1);
  });
}
