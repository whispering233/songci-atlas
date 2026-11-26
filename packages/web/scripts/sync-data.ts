// 把 data/compiled/ 的产物同步到 web 可发布目录。
// 源数据按来源分目录存放（许可边界），发布位置只按消费需要合并——见 docs/design/architecture.md §5。
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const from = fileURLToPath(new URL("../../../data/compiled/", import.meta.url));
const to = fileURLToPath(new URL("../public/data/", import.meta.url));

await mkdir(to, { recursive: true });
const files = (await readdir(from)).filter((name) => name.endsWith(".json"));
if (files.length === 0) throw new Error(`data/compiled 下没有 JSON：${from}`);

await Promise.all(files.map((name) => copyFile(`${from}${name}`, `${to}${name}`)));
console.log(`[sync-data] ${files.length} 个文件 → public/data/（${files.join("、")}）`);
