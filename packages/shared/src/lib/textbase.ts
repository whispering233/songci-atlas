/**
 * textbase 文件名 → `authors.id` 的对应表。
 *
 * 两套命名不同源：`baishi` 是《白石道人歌曲》的书名键，人物 id 是 `jiangkui`；
 * 《稼軒詞》同理（`jiaxuan` → `xinqiji`）。其余 20 家两套同名，仍逐条列出——
 * 表就是清单，新增词集必须在这里登记 id，`resolveTextbaseAuthors` 会校验。
 */
export const TEXTBASE_TO_AUTHOR: Record<string, string> = {
  baishi: "jiangkui", // 《白石道人歌曲》
  chenyuyi: "chenyuyi", // 《無住詞》
  huangtingjian: "huangtingjian", // 《山谷詞》
  jiangjie: "jiangjie", // 《竹山詞》
  jiaxuan: "xinqiji", // 《稼軒詞》
  liqingzhao: "liqingzhao", // 《漱玉詞》
  liuguo: "liuguo", // 《龍洲詞》
  liuyong: "liuyong", // 《樂章集》
  luyou: "luyou", // 《放翁詞》
  maopang: "maopang", // 《東堂詞》
  ouyangxiu: "ouyangxiu", // 《六一词》
  qinguan: "qinguan", // 《淮海詞》
  shidazu: "shidazu", // 《梅溪詞》
  sushi: "sushi", // 《東坡詞》
  wuwenying: "wuwenying", // 《夢窗稿》
  xiangziyin: "xiangziyin", // 《酒邊詞》
  yanjidao: "yanjidao", // 《小山詞》
  yanshu: "yanshu", // 《珠玉詞》
  yemengde: "yemengde", // 《石林詞》
  zhangxian: "zhangxian", // 《安陸集》
  zhangxiaoxiang: "zhangxiaoxiang", // 《于湖詞》
  zhoubangyan: "zhoubangyan", // 《片玉詞》
};

export interface TextbaseAuthor {
  /** textbase 文件名（不含 .json），只用于读文本 */
  file: string;
  /** 作者 id，用于取编年数据、入 URL */
  authorId: string;
}

export interface TextbaseAuthorOptions {
  /** `data/textbase/*.json` 的文件名（不含 normalize-map.json） */
  textbaseFiles: string[];
  /** `data/compiled/authors.json` 里的 id */
  compiledAuthorIds: string[];
  /** 有常用名的作者 id（authors.json 的 name 或 src/content/author-names.ts） */
  namedAuthorIds: string[];
}

/**
 * 校验两套命名一一对应，返回 `{ file, authorId }`：
 * - textbase 文件没登记映射 → 报错（新补的词集必须先定 id）；
 * - 映射到的 id 既不在 authors.json 也没有常用名 → 报错（拼错 id 会静默出一张空页）；
 * - 两个文件映射到同一个 id → 报错（一张词人页只能对一份词集）；
 * - authors.json 里有作者却没有词集文件 → 报错（他的编年数据会从内容页消失）。
 */
export function resolveTextbaseAuthors(options: TextbaseAuthorOptions): TextbaseAuthor[] {
  const { textbaseFiles, compiledAuthorIds, namedAuthorIds } = options;
  const named = new Set(namedAuthorIds);
  const problems: string[] = [];
  const seen = new Map<string, string>();

  const resolved = textbaseFiles.map((name) => {
    const file = name.replace(/\.json$/, "");
    const authorId = TEXTBASE_TO_AUTHOR[file];
    if (authorId === undefined) {
      problems.push(
        `data/textbase/${name} 没有登记作者 id：补 packages/shared/src/lib/textbase.ts 的 TEXTBASE_TO_AUTHOR`,
      );
      return { file, authorId: file };
    }
    if (!named.has(authorId) && !compiledAuthorIds.includes(authorId)) {
      problems.push(`${name} 映射到不存在的作者 id「${authorId}」：authors.json 与 author-names.ts 都没有这个名字`);
    }
    const clash = seen.get(authorId);
    if (clash !== undefined) problems.push(`${clash} 与 ${name} 映射到同一个作者 id「${authorId}」`);
    seen.set(authorId, name);
    return { file, authorId };
  });

  for (const id of compiledAuthorIds) {
    if (!seen.has(id)) problems.push(`authors.json 的「${id}」没有对应词集文件：他的编年数据不会出现在内容页`);
  }

  if (problems.length > 0) throw new Error(`textbase 与作者 id 未一一对应：\n${problems.join("\n")}`);
  return resolved;
}

/** 底本清单的判定：`data/textbase/` 下的底本 JSON（排除检索用的归一表） */
export const isTextbaseFile = (name: string): boolean => name.endsWith(".json") && name !== "normalize-map.json";

/**
 * 底本文件名 → 作者 id。未登记直接报错，**不静默退化为文件名**：
 * 退化会把“忘了登记”变成一个查不出来的空页，正是 resolveTextbaseAuthors 第一条要防的错。
 */
export const authorIdOfTextbaseFile = (file: string): string => {
  const id = TEXTBASE_TO_AUTHOR[file];
  if (id === undefined) {
    throw new Error(
      `data/textbase/${file}.json 没有登记作者 id：补 packages/shared/src/lib/textbase.ts 的 TEXTBASE_TO_AUTHOR`,
    );
  }
  return id;
};
