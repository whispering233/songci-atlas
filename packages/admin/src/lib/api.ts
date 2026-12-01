import type { Issue } from "@songci/shared/lib/validate";
import type { Author, Dataset, Stop, Work } from "@songci/shared/types/data";
import { ADMIN_REQUEST_HEADER, ADMIN_REQUEST_VALUE } from "./config";

/** 所有 /api 请求都带这个头：服务端的 Host / Origin / 自定义头三重校验之一 */
const ADMIN_HEADERS = { [ADMIN_REQUEST_HEADER]: ADMIN_REQUEST_VALUE } as const;

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { headers: ADMIN_HEADERS });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `请求失败：${response.status} ${path}`);
  }
  return (await response.json()) as T;
}

export const fetchDataset = (): Promise<Dataset> => getJson<Dataset>("/api/dataset");

export interface ValidateResult {
  issues: Issue[];
  errors: number;
  warnings: number;
}

export const fetchValidate = (): Promise<ValidateResult> => getJson<ValidateResult>("/api/validate");

/** 底本条目：与 server 的 TextbasePiece 同形；正文、小序、词牌原字只读 */
export interface TextbasePiece {
  rhythmic: string;
  preface?: string;
  text: string;
  juan: string;
  source: string;
  mode?: string;
}

export interface TextbaseAuthor {
  file: string;
  authorId: string;
  pieces: TextbasePiece[];
}

export interface TextbaseSummary {
  file: string;
  authorId: string;
  count: number;
}

export const fetchTextbaseSummaries = (): Promise<TextbaseSummary[]> =>
  getJson<TextbaseSummary[]>("/api/textbase");

export const fetchTextbase = (authorId: string): Promise<TextbaseAuthor> =>
  getJson<TextbaseAuthor>(`/api/textbase/${encodeURIComponent(authorId)}`);

export interface RhythmicEntry {
  key: string;
  slug: string;
  raw: string[];
  count: number;
  note?: string;
}

export const fetchRegistry = (): Promise<RhythmicEntry[]> => getJson<RhythmicEntry[]>("/api/registry");

export interface PutWorksResult {
  ok: true;
  works: number;
  warnings: number;
}

export interface PutStopsResult {
  ok: true;
  stops: number;
  warnings: number;
}

export interface PutAuthorsResult {
  ok: true;
  authors: number;
  warnings: number;
}

interface PutEntityResult {
  count: number;
  warnings: number;
}

/** 整份实体数组替换；400 时把前三条 issues 拼进错误文案 */
async function putEntity(entity: "works" | "stops" | "authors", items: unknown[]): Promise<PutEntityResult> {
  const response = await fetch(`/api/dataset/${entity}`, {
    method: "PUT",
    headers: { ...ADMIN_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify(items),
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    issues?: Issue[];
    warnings?: number;
  } & Record<string, unknown>;
  if (!response.ok) {
    const detail = (body.issues ?? [])
      .slice(0, 3)
      .map((issue) => `${issue.path}：${issue.message}`)
      .join("；");
    throw new Error(`${body.error ?? `保存失败：${response.status}`}${detail === "" ? "" : `（${detail}）`}`);
  }
  const count = typeof body[entity] === "number" ? body[entity] : items.length;
  return { count, warnings: body.warnings ?? 0 };
}

export async function putWorks(works: Work[]): Promise<PutWorksResult> {
  const result = await putEntity("works", works);
  return { ok: true, works: result.count, warnings: result.warnings };
}

export async function putStops(stops: Stop[]): Promise<PutStopsResult> {
  const result = await putEntity("stops", stops);
  return { ok: true, stops: result.count, warnings: result.warnings };
}

export async function putAuthors(authors: Author[]): Promise<PutAuthorsResult> {
  const result = await putEntity("authors", authors);
  return { ok: true, authors: result.count, warnings: result.warnings };
}
