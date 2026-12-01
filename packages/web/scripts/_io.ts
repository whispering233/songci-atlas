/**
 * 构建期脚本共用的 IO：仓库根、数据根、读 JSON。
 * 原先 `repoRoot` 在 6 个脚本里各算一次、`readJson` 有 4 份实现（报错质量还不一致）。
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
export const dataRoot = join(repoRoot, "data");

/** 读 JSON；解析失败时带上文件路径 */
export async function readJson<T>(path: string): Promise<T> {
  const text = await readFile(path, "utf8");
  try {
    return JSON.parse(text) as T;
  } catch (cause) {
    throw new Error(`${path} 不是合法 JSON：${cause instanceof Error ? cause.message : String(cause)}`, { cause });
  }
}
