/**
 * 编辑台 API：只读 + 写入；只挂在开发期 dev server 上，不进站点产物。
 * 路由与安全边界见 docs/design/40-data-admin.md §5–§6。
 *
 * 依赖方向：admin → shared（相对路径），不得引用 packages/web（architecture.md §2）。
 *
 * 为什么这里是全仓唯一保留相对路径的地方：`vite.config.ts` 在 Vite 解析器就绪之前就
 * `import { app } from "./server/app"`，那时 `resolve.alias` 尚未生效，只能靠相对路径。
 * `src/**` 一律用包名 `@songci/shared/...`。
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { writeFile } from "atomically";
import { ADMIN_REQUEST_HEADER, ADMIN_REQUEST_VALUE } from "../src/lib/config";
import { validateProvenance } from "../../shared/src/lib/provenance";
import { TEXTBASE_TO_AUTHOR } from "../../shared/src/lib/textbase";
import { validateDataset, type Issue, type KnownGaps } from "../../shared/src/lib/validate";
import type { Author, Dataset, Place, Stop, Work } from "../../shared/src/types/data";

/** 底本条目（`data/textbase/*.json` 的一条）：正文、词牌与出处原样透传，界面只读 */
export interface TextbasePiece {
  /** 底本原字，未归一 */
  rhythmic: string;
  preface?: string;
  text: string;
  juan: string;
  source: string;
  mode?: string;
}

/** 词牌登记表一条（`data/compiled/rhythmics.json`），字段口径见 30-content-pages.md §2.1 */
export interface RegistryEntry {
  key: string;
  slug: string;
  raw: string[];
  count: number;
  note?: string;
}

/** 一部底本的清单行：文件名只用于读文本，authorId 用于关联编年数据 */
export interface TextbaseSummary {
  file: string;
  authorId: string;
  count: number;
}

const compiledDir = new URL("../../../data/compiled/", import.meta.url);
const textbaseDir = new URL("../../../data/textbase/", import.meta.url);
const knownGapsFile = new URL("../../../data/known-gaps.json", import.meta.url);
const worksFile = fileURLToPath(new URL("works.json", compiledDir));
const stopsFile = fileURLToPath(new URL("stops.json", compiledDir));
const authorsFile = fileURLToPath(new URL("authors.json", compiledDir));
/** 整份 works.json 约 90 KB、stops.json 更小；4 MB 足够挡住误粘贴的大文件 */
const BODY_LIMIT = 4 * 1024 * 1024;

const readJson = <T>(url: URL): T => JSON.parse(readFileSync(url, "utf8")) as T;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** 已知缺项基线（可在缺失时退化为空；与 validate:data 同口径） */
const loadKnownGaps = (): KnownGaps => {
  try {
    return readJson<KnownGaps>(knownGapsFile);
  } catch {
    return {};
  }
};

/** `normalize-map.json` 是归一表、不是底本；清单不缓存，新增底本文件后刷页即可见 */
const textbaseFiles = (): string[] =>
  readdirSync(textbaseDir)
    .filter((name) => name.endsWith(".json") && name !== "normalize-map.json")
    .sort();

const textbaseSummaries = (): TextbaseSummary[] =>
  textbaseFiles().map((name) => {
    const file = name.replace(/\.json$/, "");
    const pieces = readJson<TextbasePiece[]>(new URL(name, textbaseDir));
    return { file, authorId: TEXTBASE_TO_AUTHOR[file] ?? file, count: pieces.length };
  });

const loadDataset = (): Dataset => ({
  authors: readJson<Author[]>(new URL("authors.json", compiledDir)),
  places: readJson<Place[]>(new URL("places.json", compiledDir)),
  stops: readJson<Stop[]>(new URL("stops.json", compiledDir)),
  works: readJson<Work[]>(new URL("works.json", compiledDir)),
});

const loadRegistry = (): RegistryEntry[] => readJson<RegistryEntry[]>(new URL("rhythmics.json", compiledDir));

/** L2 的输入：22 部底本，按 authorId 归位（与 validate:data 同口径） */
const loadTextbase = () =>
  textbaseFiles().map((name) => {
    const file = name.replace(/\.json$/, "");
    const pieces = readJson<TextbasePiece[]>(new URL(name, textbaseDir));
    return { file, authorId: TEXTBASE_TO_AUTHOR[file] ?? file, pieces };
  });

/** L1 + L2 与 `validate:data` 同口径；只读校验与写入闸门共用 */
const validateAll = (dataset: Dataset): Issue[] => [
  ...validateDataset(dataset, loadKnownGaps()),
  ...validateProvenance({ dataset, textbase: loadTextbase(), registry: loadRegistry() }),
];

// ---- 安全边界：只认本机 Host / Origin + 自定义头（§6） ----

const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost"]);
/** 浏览器发 Origin 必带端口；只接受 http（dev server 不跑 https） */
const LOCAL_ORIGIN = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;
const ADMIN_HEADER = ADMIN_REQUEST_HEADER.toLowerCase();

const hostnameOf = (host: string): string => host.replace(/:\d+$/, "").toLowerCase();

export const app = new Hono();

app.use("/api/*", async (c, next) => {
  const host = c.req.header("host");
  if (host === undefined || !LOCAL_HOSTNAMES.has(hostnameOf(host))) {
    return c.json({ error: `拒绝访问：Host「${host ?? ""}」不是本机地址` }, 403);
  }
  const origin = c.req.header("origin");
  if (origin !== undefined && !LOCAL_ORIGIN.test(origin)) {
    return c.json({ error: `拒绝访问：Origin「${origin}」不在本机白名单` }, 403);
  }
  if (c.req.header(ADMIN_HEADER) !== ADMIN_REQUEST_VALUE) {
    return c.json({ error: `拒绝访问：缺少 ${ADMIN_REQUEST_HEADER}: ${ADMIN_REQUEST_VALUE}` }, 403);
  }
  await next();
});

// ---- 只读路由 ----

app.get("/api/dataset", (c) => c.json(loadDataset()));

app.get("/api/validate", (c) => {
  const dataset = loadDataset();
  const issues = validateAll(dataset);
  const errors = issues.filter((issue) => issue.level === "error").length;
  return c.json({ issues, errors, warnings: issues.length - errors });
});

/**
 * 写入通道：整份实体数组替换 → 两层校验 → 失败不落盘 → 原子写。
 * 只写白名单内的文件。
 */
const WRITABLE = {
  works: { file: worksFile, label: "作品" },
  stops: { file: stopsFile, label: "站点" },
  authors: { file: authorsFile, label: "作者" },
} as const;

app.put("/api/dataset/:entity", async (c) => {
  const entity = c.req.param("entity");
  if (entity !== "works" && entity !== "stops" && entity !== "authors") {
    return c.json({ error: `未知实体「${entity}」` }, 404);
  }
  const config = WRITABLE[entity];

  const contentType = (c.req.header("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return c.json({ error: "Content-Type 必须是 application/json" }, 415);
  }

  const declared = Number(c.req.header("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > BODY_LIMIT) {
    return c.json({ error: "请求体过大（上限 4 MB）" }, 413);
  }

  // 无 content-length（chunked）时也要卡住：读完后按 UTF-8 字节数再验一次
  const text = await c.req.text().catch(() => undefined);
  if (text === undefined) {
    return c.json({ error: "请求体读取失败" }, 400);
  }
  if (Buffer.byteLength(text, "utf8") > BODY_LIMIT) {
    return c.json({ error: "请求体过大（上限 4 MB）" }, 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = undefined;
  }
  if (!Array.isArray(body) || !body.every(isRecord)) {
    return c.json({ error: `请求体必须是${config.label}对象数组` }, 400);
  }

  const base = loadDataset();
  // SAFETY: 元素已逐个确认是对象（isRecord）；字段口径由 validateDataset / validateProvenance 全量校验，
  // 这里只把 unknown[] 桥接成实体类型，不做任何字段假设。
  const dataset: Dataset =
    entity === "works"
      ? { ...base, works: body as unknown as Work[] }
      : entity === "stops"
        ? { ...base, stops: body as unknown as Stop[] }
        : { ...base, authors: body as unknown as Author[] };
  const issues = validateAll(dataset);
  const errors = issues.filter((issue) => issue.level === "error").length;
  if (errors > 0) {
    return c.json({ error: "校验未通过，未落盘", errors, issues }, 400);
  }

  // 新增作者必须有对应底本文件。这里只覆盖 resolveTextbaseAuthors 的一条：
  // 「authors.json 的 id 没有词集文件」；「底本未登记映射」与「两个文件映射到同一 id」由构建期拦。
  if (entity === "authors") {
    const known = new Set(textbaseSummaries().map((item) => item.authorId));
    const missing = dataset.authors
      .map((author, index) => ({ author, index }))
      .filter(({ author }) => !known.has(author.id));
    if (missing.length > 0) {
      return c.json(
        {
          error: "作者 id 没有对应底本文件，未落盘",
          errors: missing.length,
          issues: missing.map(({ author, index }) => ({
            level: "error" as const,
            path: `authors[${index}].id`,
            message: `作者 id「${author.id}」没有对应底本文件；新增作者必须先有 data/textbase`,
          })),
        },
        400,
      );
    }
  }

  await writeFile(config.file, `${JSON.stringify(body, null, 2)}\n`, { encoding: "utf8" });
  return c.json({ ok: true, [entity]: body.length, warnings: issues.length });
});

app.get("/api/textbase", (c) => c.json(textbaseSummaries()));

app.get("/api/textbase/:authorId", (c) => {
  const { authorId } = c.req.param();
  const summary = textbaseSummaries().find((item) => item.authorId === authorId);
  if (summary === undefined) {
    return c.json({ error: `未知作者 id「${authorId}」` }, 404);
  }
  const pieces = readJson<TextbasePiece[]>(new URL(`${summary.file}.json`, textbaseDir));
  return c.json({ file: summary.file, authorId: summary.authorId, pieces });
});

app.get("/api/registry", (c) => c.json(loadRegistry()));
