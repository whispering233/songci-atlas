/**
 * 四库词集（Kanripo mandoku 纯文本）→ data/textbase/<词人>.json
 *
 * 用法：`pnpm -F web exec tsx scripts/import-kanripo.ts <克隆目录>`
 * <克隆目录> 下需有 `git clone --depth 1 https://github.com/kanripo/KR4jXXXX` 的结果，
 * 即 `<克隆目录>/KR4j0005/KR4j0005_001.txt`。克隆不进仓库。
 *
 * 切分规则（mandoku 书写惯例，见 docs/reference/data/songci-text.md）：
 * - `¶` 行分隔符，`<pb:…>` 页标记，`#+…` 头信息；
 * - 全角空格缩进定层级：词牌行缩进 headerIndent，小序续行更深，正文不缩进；
 * - 小序内 `/` 是换行标记，去掉即复原连排文字；
 * - `又` 表示同调再作，词牌沿用上一条；
 * - 正文里单个全角空格是上下片分隔，原样保留（不改写）。
 */
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export interface TextbaseWork {
  rhythmic: string;
  preface?: string;
  text: string;
  juan: string;
  source: string;
}

export interface Book {
  /** 词人 id，即产物文件名 */
  author: string;
  repo: string;
  title: string;
  /** 参与解析的卷；提要卷、非词卷、跋不列 */
  juan: string[];
  /** 词牌行的全角缩进数（東坡/稼軒 2，白石 3） */
  headerIndent: number;
}

export const BOOKS: Book[] = [
  { author: "sushi", repo: "KR4j0005", title: "東坡詞", juan: ["001"], headerIndent: 2 },
  { author: "jiaxuan", repo: "KR4j0040", title: "稼軒詞", juan: ["001", "002", "003", "004"], headerIndent: 2 },
  // 白石卷一为鐃歌、越九歌、琴曲（非词，且带旁谱），只取卷二至卷五
  { author: "baishi", repo: "KR4j0047", title: "白石道人歌曲", juan: ["002", "003", "004", "005"], headerIndent: 3 },
];

const HAN = /\p{Script=Han}/u;

/**
 * 页眉页脚与旁谱行：不是词句，也不能当作缺字留在正文里。
 * 白石的旁谱在 WYG 转写里只剩 `□` 和工尺的 `一`，整行都是记号而非文字。
 */
function isFurniture(line: string): boolean {
  return (
    !HAN.test(line) ||
    /^[□一\s\u3000]*$/u.test(line) ||
    /^欽定四庫全書$/.test(line) ||
    /巻[一二三四五六七八九十]+$/.test(line) ||
    /撰$/.test(line)
  );
}

/**
 * 正文里也会夹小字注（如「(原闕/)」「(平/聲)」），其中的 `/` 同样是换行标记，不是底本文字
 */
function dropBreaks(raw: string): string {
  return raw.replace(/\//g, "");
}

/** 小序片段：去掉行内换行标记 `/` 与包裹的圆括号（四库本跨行时每行重开括号） */
function prefacePart(raw: string): string {
  let s = dropBreaks(raw);
  if (s.startsWith("(")) s = s.slice(1);
  if (s.endsWith(")")) s = s.slice(0, -1);
  return s;
}

interface Draft {
  /** 词牌行原文（"又" 原样保留，用于统计同调再作条数） */
  name: string;
  rhythmic: string;
  preface: string[];
  text: string[];
}

/** 解析一卷 → 词条草稿；notes 收集需要人看的结构异常 */
export function parseJuan(raw: string, book: Book): { drafts: Draft[]; notes: string[] } {
  const drafts: Draft[] = [];
  const notes: string[] = [];
  let lastRhythmic = "";
  let current: Draft | undefined;

  for (const rawLine of raw.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    if (line.startsWith("#+") || line.startsWith("<pb:") || line.startsWith("# -*-")) continue;
    const indent = line.length - line.replace(/^\u3000+/, "").length;
    const body = line.slice(indent).replace(/¶\s*$/, "").trimEnd();

    if (indent < 2) {
      // 不缩进与单缩进都是正文；单缩进即上下片之间
      if (!current || !body || isFurniture(body)) continue;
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
      const name = match[1];
      if (name === "又" && !lastRhythmic) notes.push(`首条即「又」，无词牌可沿用：${body}`);
      else if (name !== "又") lastRhythmic = name;
      current = { name, rhythmic: lastRhythmic, preface: match[2] === undefined ? [] : [match[2]], text: [] };
      drafts.push(current);
      continue;
    }

    if (indent > book.headerIndent) {
      // 小序续行：東坡/稼軒 以小括号续行，白石直接用更深一层缩进
      if (!current) continue;
      if (current.text.length > 0) {
        // 正文已起，说明这层缩进是底本页面排版（如夹注「原闕」后另起一行），仍属正文
        notes.push(`正文中途缩进异常，按正文收：${body}`);
        current.text.push(dropBreaks(body));
        continue;
      }
      current.preface.push(body);
      continue;
    }

    notes.push(`缩进 ${indent} 的行夹在词牌与小序之间，已跳过：${body}`);
  }

  return { drafts, notes };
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

export function toWorks(drafts: Draft[], book: Book, juan: string): TextbaseWork[] {
  const source = `《${book.title}》四庫本 ${book.repo} 卷${Number(juan)}`;
  return drafts.map((draft) => {
    const preface = draft.preface.map(prefacePart).join("").trim();
    return {
      rhythmic: draft.rhythmic,
      ...(preface ? { preface } : {}),
      text: draft.text.join("").replace(/\u3000{2,}/g, "\u3000").replace(/^\u3000+|\u3000+$/g, ""),
      juan,
      source,
    };
  });
}

export async function parseBook(root: string, book: Book) {
  const works: TextbaseWork[] = [];
  const notes: string[] = [];
  let reused = 0;
  for (const juan of book.juan) {
    const file = join(root, book.repo, `${book.repo}_${juan}.txt`);
    const raw = await readFile(file, "utf8");
    checkJuan(raw, juan, notes);
    const { drafts, notes: juanNotes } = parseJuan(raw, book);
    notes.push(...juanNotes.map((note) => `${juan}：${note}`));
    reused += drafts.filter((draft) => draft.name === "又").length;
    works.push(...toWorks(drafts, book, juan));
  }
  return { works, reused, notes };
}

export function summarize(name: string, works: TextbaseWork[], reused: number) {
  const withPreface = works.filter((work) => work.preface).length;
  const gloss = works.filter((work) => work.preface?.includes("○")).length;
  const empty = works.filter((work) => !work.text).length;
  const len = works.reduce((sum, work) => sum + work.text.length, 0);
  const rate = ((withPreface / works.length) * 100).toFixed(1);
  return {
    name,
    total: works.length,
    withPreface,
    rate,
    reused,
    gloss,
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
  }
}

async function main() {
  const src = resolve(process.argv[2] ?? join(process.env.TEMP ?? "/tmp", "kanripo"));
  const outDir = resolve(fileURLToPath(new URL("../../..", import.meta.url)), "data/textbase");
  const map = JSON.parse(await readFile(join(outDir, "normalize-map.json"), "utf8")) as Record<string, string>;
  let corpus = "";

  for (const book of BOOKS) {
    const { works, reused, notes } = await parseBook(src, book);
    assertSanity(book.author, works);
    await writeFile(join(outDir, `${book.author}.json`), `${JSON.stringify(works, null, 2)}\n`);
    corpus += works.map((work) => work.text + (work.preface ?? "")).join("");
    const s = summarize(book.author, works, reused);
    const perJuan = book.juan.map((j) => `${Number(j)}卷 ${works.filter((w) => w.juan === j).length}`).join(" / ");
    console.log(
      `${s.name} ${s.total} 条（${perJuan}）/ 小序 ${s.withPreface}（${s.rate}%）/ 校记混入 ${s.gloss}` +
        ` / 空正文 ${s.empty} / 词牌 ${s.rhythmicCount} 种 / 「又」${s.reused} / 均长 ${s.avgLen}`,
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
