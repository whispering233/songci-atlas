import { eraOf, ganzhiOf, type YearHint } from "@songci/shared/lib/era";
import { YEAR_MAX, YEAR_MIN } from "@songci/shared/types/data";
import { Field, Input } from "./ui";

interface WorkYearFieldProps {
  year: number | undefined;
  hints: YearHint[];
  onChange: (year: number | undefined) => void;
}

/** 年份输入 + 小序干支候选；候选只提示，点击才写入 */
export function WorkYearField({ year, hints, onChange }: WorkYearFieldProps) {
  return (
    <Field
      label="年份"
      hint={
        year === undefined
          ? "未填年份 → precision = uncertain"
          : "年份须落在站点区间内"
      }
    >
      <Input
        type="number"
        min={YEAR_MIN}
        max={YEAR_MAX}
        value={year ?? ""}
        onChange={(event) => {
          const value = Number(event.target.value);
          onChange(event.target.value === "" || !Number.isFinite(value) ? undefined : value);
        }}
      />
      {hints.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {hints.map((hint) => (
            <button
              key={hint.year}
              type="button"
              onClick={() => onChange(hint.year)}
              className="rounded-[2px] border border-water/40 px-1.5 py-0.5 text-[11px] text-water transition-colors hover:bg-water/10"
            >
              {hint.year}（{hint.label}）
            </button>
          ))}
        </div>
      )}
      {year !== undefined && (
        <span className="mt-1 block text-[11px] text-ink-faint">
          {ganzhiOf(year)} · {eraOf(year)?.name ?? "—"}
        </span>
      )}
    </Field>
  );
}
