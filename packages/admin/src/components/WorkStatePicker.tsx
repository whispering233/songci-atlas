import { cn } from "../lib/cn";
import type { WorkState } from "../lib/work";

const STATES: { key: WorkState; label: string }[] = [
  { key: "dated", label: "已编年" },
  { key: "placedUndated", label: "只系地待年" },
  { key: "undated", label: "未编年" },
];

interface WorkStatePickerProps {
  state: WorkState;
  /** 作者没有站点时，已编年 / 只系地都无从谈起 */
  canPlace: boolean;
  onChange: (state: WorkState) => void;
}

export function WorkStatePicker({ state, canPlace, onChange }: WorkStatePickerProps) {
  return (
    <div>
      <span className="mb-1 block text-[11px] tracking-wide text-ink-faint">状态</span>
      <div className="flex gap-1">
        {STATES.map((item) => (
          <button
            key={item.key}
            type="button"
            disabled={item.key !== "undated" && !canPlace}
            onClick={() => onChange(item.key)}
            className={cn(
              "flex-1 rounded-[2px] border px-2 py-1 text-[12px] transition-colors disabled:cursor-not-allowed disabled:opacity-40",
              state === item.key
                ? "border-cinnabar/40 bg-cinnabar/10 text-cinnabar"
                : "border-ink/15 bg-paper text-ink-soft hover:border-ink/30",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {!canPlace && (
        <span className="mt-1 block text-[11px] leading-4 text-ink-faint">
          该作者还没有站点；先去「站点」屏新建，再回来系地。
        </span>
      )}
    </div>
  );
}
