import type { Issue } from "../../../shared/src/lib/validate";
import type { Dataset } from "../../../shared/src/types/data";

/** 所有 /api 请求都带这个头：服务端的 Host / Origin / 自定义头三重校验之一 */
const ADMIN_HEADERS = { "X-Admin-Request": "1" } as const;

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
