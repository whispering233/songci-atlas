/**
 * 一次性迁移：给 `data/compiled/works.json` 的每条作品补 `evidence`（schema §4）。
 *
 * 口径：`evidence` 按 `source[1]` 的**前缀**分类——编年依据细节都以「未编年」「系地」「编年：」
 * 开头。只做前缀锚定，不看整串：`/自证/` 子串会命中 15 条「…底本无自证年份」的 `未编年`，
 * 误得自证 61。
 *
 * 只新增 `evidence` 键（插在 `precision` 之后），不动现有字段、键序、数组顺序与缩进：
 * 原文件已能用 `JSON.stringify(works, null, 2)` 逐字复现，故重写后 diff 只有新增行。
 *
 * 用法：
 *   pnpm -F web tsx scripts/migrate-evidence.ts          # dry-run，只打印分类结果
 *   pnpm -F web tsx scripts/migrate-evidence.ts --write   # 落盘
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Work, WorkEvidence } from "@shared/types/data";

const WORKS_FILE = join(fileURLToPath(new URL("../../..", import.meta.url)), "data/compiled/works.json");

/** 迁移覆盖的作品总数；对不上说明数据变了，脚本必须停下而不是猜 */
const EXPECTED_WORKS = 110;

/**
 * 按 `source[1]` 前缀判定 `evidence`；判不出来一律抛错，不静默归类。
 */
function classify(work: Work): WorkEvidence {
  const detail = work.source[1];
  if (detail === undefined) throw new Error(`${work.id} 缺 source[1]（编年依据细节），无法判定 evidence`);

  if (detail.startsWith("未编年")) return "未编年";

  // 只系地不定年：source[1] 讲系地，有无编年结论看后面的依据
  if (detail.startsWith("系地")) {
    return work.source.slice(2).some((item) => item.includes("编年")) ? "编年结论" : "未编年";
  }

  if (detail.startsWith("编年：")) {
    if (detail.includes("组词")) return "组词";
    if (detail.includes("自证")) return "自证";
    if (detail.includes("一系")) return "编年结论";
  }

  throw new Error(`${work.id} 的 source[1] 无法按前缀判定 evidence：「${detail}」`);
}

/** 在 `precision` 之后插入 `evidence`，其余键序原样保留 */
function withEvidence(work: Work, evidence: WorkEvidence): Work {
  const entries = Object.entries(work);
  const at = entries.findIndex(([key]) => key === "precision");
  if (at < 0) throw new Error(`${work.id} 缺 precision，无法定位 evidence 插入位置`);
  entries.splice(at + 1, 0, ["evidence", evidence]);
  return Object.fromEntries(entries) as Work;
}

async function main() {
  const write = process.argv.includes("--write");
  const raw = await readFile(WORKS_FILE, "utf8");
  const works = JSON.parse(raw) as Work[];
  if (works.length !== EXPECTED_WORKS) {
    throw new Error(`works.json 应为 ${EXPECTED_WORKS} 条，实为 ${works.length} 条`);
  }

  const counts = new Map<WorkEvidence, number>();
  let changed = 0;
  const migrated = works.map((work) => {
    const evidence = classify(work);
    counts.set(evidence, (counts.get(evidence) ?? 0) + 1);
    if (work.evidence === evidence) return work;
    if (work.evidence !== undefined) {
      throw new Error(`${work.id} 已有 evidence=${work.evidence}，与按 source[1] 判定的 ${evidence} 不符`);
    }
    changed += 1;
    return withEvidence(work, evidence);
  });

  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  if (total !== EXPECTED_WORKS) throw new Error(`分类合计应为 ${EXPECTED_WORKS}，实为 ${total}`);
  for (const evidence of ["自证", "编年结论", "组词", "存疑", "未编年"] as const) {
    console.log(`[migrate-evidence] ${evidence}：${counts.get(evidence) ?? 0}`);
  }
  console.log(`[migrate-evidence] 合计 ${total} 条`);

  if (changed === 0) {
    console.log("[migrate-evidence] 无待迁移条目（已回填）");
    return;
  }

  if (!write) {
    console.log(`[migrate-evidence] dry-run：${changed} 条待写入，未落盘（加 --write 落盘）`);
    return;
  }

  await writeFile(WORKS_FILE, `${JSON.stringify(migrated, null, 2)}\n`, "utf8");
  console.log(`[migrate-evidence] 已写入 ${WORKS_FILE}（${changed} 条）`);
}

main().catch((cause: unknown) => {
  console.error(`[migrate-evidence] ${cause instanceof Error ? cause.message : String(cause)}`);
  process.exit(1);
});
