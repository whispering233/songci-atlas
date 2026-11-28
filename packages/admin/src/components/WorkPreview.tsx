import type { Work } from "../../../shared/src/types/data";
import { Badge } from "./ui";

/** 只读预览：正文、小序、底本卷次、校勘状态，一律来自底本，不允许在编辑器里改 */
export function WorkPreview({ work }: { work: Work }) {
  return (
    <div className="border border-ink/10 bg-paper-deep/40 p-2 text-[12px] leading-6 text-ink-soft">
      {work.preface !== undefined && <p className="mb-1 text-ink">序：{work.preface}</p>}
      <p className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{work.text}</p>
      <p className="mt-1 flex items-center gap-2 text-[11px] text-ink-faint">
        <span className="min-w-0 truncate">底本：{work.source[0] ?? "—"}</span>
        <Badge tone={work.reviewed === true ? "water" : "muted"}>
          {work.reviewed === true ? "已校勘" : "未经校勘"}
        </Badge>
      </p>
    </div>
  );
}
