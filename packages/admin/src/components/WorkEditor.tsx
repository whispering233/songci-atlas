import { useMemo, useState } from "react";
import {
  WORK_EVIDENCES,
  type Dataset,
  type Work,
  type WorkEvidence,
} from "../../../shared/src/types/data";
import { yearRange } from "../lib/format";
import { applyState, buildSource, workState, type WorkState } from "../lib/work";
import { Button, ErrorNote, Field, Input, Select, Textarea } from "./ui";
import { WorkPreview } from "./WorkPreview";
import { WorkStatePicker } from "./WorkStatePicker";

interface WorkEditorProps {
  work: Work;
  dataset: Dataset;
  saving: boolean;
  message?: { kind: "ok" | "error"; text: string };
  onSave: (work: Work) => void;
  onCancel: () => void;
}

export function WorkEditor({ work, dataset, saving, message, onSave, onCancel }: WorkEditorProps) {
  const [draft, setDraft] = useState<Work>(work);
  const [details, setDetails] = useState(work.source.slice(1).join("\n"));

  const stops = useMemo(
    () =>
      dataset.stops
        .filter((stop) => stop.author === draft.author)
        .slice()
        .sort((left, right) => left.from - right.from),
    [dataset.stops, draft.author],
  );

  const placeName = (placeId: string) =>
    dataset.places.find((place) => place.id === placeId)?.song ?? placeId;

  const state = workState(draft);
  const canPlace = stops.length > 0;
  const update = (patch: Partial<Work>) => setDraft((current) => ({ ...current, ...patch }));
  const changeState = (next: WorkState) => setDraft((current) => applyState(current, next, stops));

  const save = () =>
    onSave({ ...draft, source: buildSource(draft.source[0] ?? "", details, draft.evidence) });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-ink/10 px-3 py-2">
        <div className="min-w-0">
          <div className="truncate text-[13px]">
            {draft.rhythmic}
            {draft.rhythmic_raw !== undefined && draft.rhythmic_raw !== draft.rhythmic && (
              <span className="ml-1 text-[11px] text-ink-faint">底本作《{draft.rhythmic_raw}》</span>
            )}
          </div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-ink-faint">{draft.id}</div>
        </div>
        <Button onClick={onCancel}>关闭</Button>
      </div>

      <div className="flex-1 space-y-3 overflow-auto px-3 py-3">
        <WorkPreview work={draft} />

        <WorkStatePicker state={state} canPlace={canPlace} onChange={changeState} />

        <Field label="站点" hint="只列该作者的站点；未系地时留空">
          <Select
            value={draft.stop ?? ""}
            onChange={(event) => update({ stop: event.target.value === "" ? undefined : event.target.value })}
          >
            <option value="">（未系地）</option>
            {stops.map((stop) => (
              <option key={stop.id} value={stop.id}>
                {placeName(stop.place)} · {yearRange(stop.from, stop.to)} · {stop.kind}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="年份"
          hint={
            draft.year === undefined
              ? "未填年份 → precision = uncertain"
              : `precision = ${draft.precision}；年份须落在站点区间内`
          }
        >
          <Input
            type="number"
            min={960}
            max={1279}
            value={draft.year ?? ""}
            onChange={(event) => {
              const value = Number(event.target.value);
              update({ year: event.target.value === "" || !Number.isFinite(value) ? undefined : value });
            }}
          />
        </Field>

        <Field label="编年依据" hint="存疑 / 组词 时备注必填；未编年必须无年份">
          <Select
            value={draft.evidence}
            onChange={(event) => update({ evidence: event.target.value as WorkEvidence })}
          >
            {WORK_EVIDENCES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="备注" hint="编年争议、分段依据、校正说明写在这里">
          <Textarea
            rows={2}
            value={draft.note ?? ""}
            onChange={(event) => update({ note: event.target.value === "" ? undefined : event.target.value })}
          />
        </Field>

        <Field label="编年依据细节" hint="每行一条；无前缀的行按上面的依据自动补「编年：」或「未编年：」">
          <Textarea rows={3} value={details} onChange={(event) => setDetails(event.target.value)} />
        </Field>

        {message !== undefined && message.kind === "error" && <ErrorNote>{message.text}</ErrorNote>}

        <div className="flex items-center gap-2 pb-2">
          <Button
            onClick={save}
            disabled={saving}
            className="border-cinnabar/40 bg-cinnabar/10 text-cinnabar hover:bg-cinnabar/15"
          >
            {saving ? "保存中…" : "保存"}
          </Button>
          <span className="text-[11px] text-ink-faint">保存前跑 L1 + L2；失败不落盘</span>
        </div>
      </div>
    </div>
  );
}
