/**
 * 数据校验入口（Node 直接执行 TS，无需构建）。
 * 用法：node scripts/validate-data.ts [数据目录]，默认 data/compiled
 */
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASELINE_GAP_PREFIX,
  summarize,
  validateDataset,
  type KnownGaps,
} from "@/shared/lib/validate";
import type { Dataset } from "@/shared/types/data";

const FILES = {
  authors: "authors.json",
  places: "places.json",
  stops: "stops.json",
  works: "works.json",
} as const satisfies Record<keyof Dataset, string>;

// 脚本在 packages/web 下执行（pnpm -F web），路径基准必须是仓库根目录
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const dataDir = resolve(repoRoot, process.argv[2] ?? "data/compiled");
/** 已知缺项基线：仓库根 data/known-gaps.json，缺文件即视为空基线 */
const KNOWN_GAPS_FILE = join(repoRoot, "data/known-gaps.json");

async function loadKnownGaps(): Promise<KnownGaps> {
  if (!existsSync(KNOWN_GAPS_FILE)) return {};
  const raw = await readFile(KNOWN_GAPS_FILE, "utf8");
  try {
    return JSON.parse(raw) as KnownGaps;
  } catch (cause) {
    throw new Error(`${KNOWN_GAPS_FILE} 不是合法 JSON：${(cause as Error).message}`, { cause });
  }
}

async function load(): Promise<Partial<Dataset>> {
  const loaded: Partial<Dataset> = {};
  for (const [key, file] of Object.entries(FILES) as [keyof Dataset, string][]) {
    const full = join(dataDir, file);
    if (!existsSync(full)) continue;
    const raw = await readFile(full, "utf8");
    try {
      loaded[key] = JSON.parse(raw) as never;
    } catch (cause) {
      throw new Error(`${full} 不是合法 JSON：${(cause as Error).message}`, { cause });
    }
  }
  return loaded;
}

async function main() {
  const present = Object.keys(FILES).filter((key) => existsSync(join(dataDir, FILES[key as keyof Dataset])));
  if (present.length === 0) {
    console.log(`[validate-data] ${dataDir} 下暂无数据文件（T3/T4 产出后启用），跳过。`);
    return 0;
  }
  if (present.length !== 4) {
    const missing = Object.keys(FILES).filter((k) => !present.includes(k));
    // 数据是逐批建的（T3 先出地名、T4 再出作品），缺文件按空集合处理，但要说清楚缺了什么
    console.warn(`[validate-data] 数据文件不完整，缺：${missing.join("、")}（按空集合处理）`);
  }

  const loaded = await load();
  const ds: Dataset = { authors: [], places: [], stops: [], works: [], ...loaded };
  const knownGaps = await loadKnownGaps();
  const issues = validateDataset(ds, knownGaps);
  const { errors, warnings } = summarize(issues);
  const inBaseline = issues.filter((i) => i.level === "warning" && i.message.startsWith(BASELINE_GAP_PREFIX)).length;

  for (const issue of issues) {
    const line = `${issue.level === "error" ? "✗" : "!"} ${issue.path}：${issue.message}`;
    if (issue.level === "error") console.error(line);
    else console.warn(line);
  }

  console.log(
    `[validate-data] ${ds.authors.length} 作者 / ${ds.places.length} 地名 / ${ds.stops.length} 站点 / ${ds.works.length} 作品 → ${errors} 错误，${warnings} 警告（基线内 ${inBaseline} / 基线外 ${warnings - inBaseline}）`,
  );
  return errors > 0 ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (cause: unknown) => {
    console.error(`[validate-data] ${cause instanceof Error ? cause.message : String(cause)}`);
    process.exit(1);
  },
);
