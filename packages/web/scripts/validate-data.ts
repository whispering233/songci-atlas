/**
 * 数据校验入口（Node 直接执行 TS，无需构建）。
 * 用法：pnpm -F web validate:data [数据目录]，默认 data/compiled（自定义目录只跑 L1）
 */
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  validateProvenance,
  type ProvenanceRegistryEntry,
  type ProvenanceTextbase,
} from "@songci/shared/lib/provenance";
import {
  BASELINE_GAP_PREFIX,
  summarize,
  validateDataset,
  type KnownGaps,
} from "@songci/shared/lib/validate";
import type { Dataset } from "@songci/shared/types/data";
import { TEXTBASE_TO_AUTHOR } from "@songci/shared/lib/textbase";

const FILES = {
  authors: "authors.json",
  places: "places.json",
  stops: "stops.json",
  works: "works.json",
} as const satisfies Record<keyof Dataset, string>;

// 脚本在 packages/web 下执行（pnpm -F web），路径基准必须是仓库根目录
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const DEFAULT_DIR = join(repoRoot, "data/compiled");
const dataDir = resolve(repoRoot, process.argv[2] ?? "data/compiled");
/** 自定义目录是测试夹具：作品不来自真实底本，只跑 L1 */
const isDefaultDir = dataDir === DEFAULT_DIR;
/** 已知缺项基线：仓库根 data/known-gaps.json，缺文件即视为空基线 */
const KNOWN_GAPS_FILE = join(repoRoot, "data/known-gaps.json");
/** 来源校验的输入：22 部底本 + 词牌登记表，位置固定（不随 [数据目录] 参数移动） */
const TEXTBASE_DIR = join(repoRoot, "data/textbase");
const REGISTRY_FILE = join(dataDir, "rhythmics.json");

async function readJson<T>(path: string): Promise<T> {
  const raw = await readFile(path, "utf8");
  try {
    return JSON.parse(raw) as T;
  } catch (cause) {
    throw new Error(`${path} 不是合法 JSON：${(cause as Error).message}`, { cause });
  }
}

async function loadKnownGaps(): Promise<KnownGaps> {
  if (!existsSync(KNOWN_GAPS_FILE)) return {};
  return readJson<KnownGaps>(KNOWN_GAPS_FILE);
}

async function load(): Promise<Partial<Dataset>> {
  const loaded: Partial<Dataset> = {};
  for (const [key, file] of Object.entries(FILES) as [keyof Dataset, string][]) {
    const full = join(dataDir, file);
    if (!existsSync(full)) continue;
    loaded[key] = (await readJson<Dataset[keyof Dataset]>(full)) as never;
  }
  return loaded;
}

/** 来源校验的输入：底本按 TEXTBASE_TO_AUTHOR 换成 authorId，正文只留校验要用的两个字段 */
async function loadProvenance(): Promise<
  | { textbase: ProvenanceTextbase[]; registry: ProvenanceRegistryEntry[] }
  | undefined
> {
  if (!existsSync(REGISTRY_FILE) || !existsSync(TEXTBASE_DIR)) return undefined;
  const names = (await readdir(TEXTBASE_DIR)).filter(
    (name) => name.endsWith(".json") && name !== "normalize-map.json",
  );
  const textbase = await Promise.all(
    names.map(async (name) => {
      const file = name.replace(/\.json$/, "");
      const pieces = await readJson<{ rhythmic: string; text: string }[]>(join(TEXTBASE_DIR, name));
      return {
        file,
        authorId: TEXTBASE_TO_AUTHOR[file] ?? file,
        pieces: pieces.map((piece) => ({ rhythmic: piece.rhythmic, text: piece.text })),
      };
    }),
  );
  return { textbase, registry: await readJson<ProvenanceRegistryEntry[]>(REGISTRY_FILE) };
}

async function main() {
  const present = Object.keys(FILES).filter((key) => existsSync(join(dataDir, FILES[key as keyof Dataset])));
  if (present.length === 0) {
    console.log(`[validate-data] ${dataDir} 下暂无数据文件，跳过。`);
    return 0;
  }
  if (present.length !== 4) {
    const missing = Object.keys(FILES).filter((k) => !present.includes(k));
    // 数据是逐批建的（先出地名或先出作品都可能），缺文件按空集合处理，但要说清楚缺了什么
    console.warn(`[validate-data] 数据文件不完整，缺：${missing.join("、")}（按空集合处理）`);
  }

  const loaded = await load();
  const ds: Dataset = { authors: [], places: [], stops: [], works: [], ...loaded };
  const knownGaps = await loadKnownGaps();
  // 两层校验：L1 数据集（validateDataset）+ L2 来源（validateProvenance），issue 合并后一起报。
  // 自定义目录（测试夹具）只跑 L1：夹具里的作品不对应真实底本，硬跑 L2 会全是假错。
  const provenance = isDefaultDir ? await loadProvenance() : undefined;
  if (provenance === undefined) {
    console.log(
      `[validate-data] 来源校验跳过：${
        isDefaultDir ? "缺 rhythmics.json 或 data/textbase" : "自定义数据目录只跑数据集校验"
      }`,
    );
  }
  const issues =
    provenance === undefined
      ? validateDataset(ds, knownGaps)
      : [...validateDataset(ds, knownGaps), ...validateProvenance({ dataset: ds, ...provenance })];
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
