/**
 * 编辑台的只读 API（T4）。只挂在开发期 dev server 上，不进站点产物。
 * 路由与安全边界见 docs/design/40-data-admin.md §5–§6。
 *
 * 依赖方向：admin → shared（相对路径），不得引用 packages/web（architecture.md §2）。
 */
import { readdirSync, readFileSync } from "node:fs";
import { Hono } from "hono";
import { validateProvenance } from "../../shared/src/lib/provenance";
import { TEXTBASE_TO_AUTHOR } from "../../shared/src/lib/textbase";
import { validateDataset, type Issue } from "../../shared/src/lib/validate";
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

const readJson = <T>(url: URL): T => JSON.parse(readFileSync(url, "utf8")) as T;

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

// ---- 安全边界：只认本机 Host / Origin + 自定义头（§6） ----

const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost"]);
/** 浏览器发 Origin 必带端口；只接受 http（dev server 不跑 https） */
const LOCAL_ORIGIN = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;
const ADMIN_HEADER = "x-admin-request";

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
  if (c.req.header(ADMIN_HEADER) !== "1") {
    return c.json({ error: "拒绝访问：缺少 X-Admin-Request: 1" }, 403);
  }
  await next();
});

// ---- 只读路由 ----

app.get("/api/dataset", (c) => c.json(loadDataset()));

app.get("/api/validate", (c) => {
  const dataset = loadDataset();
  const issues: Issue[] = [
    ...validateDataset(dataset),
    ...validateProvenance({ dataset, textbase: loadTextbase(), registry: loadRegistry() }),
  ];
  const errors = issues.filter((issue) => issue.level === "error").length;
  return c.json({ issues, errors, warnings: issues.length - errors });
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
