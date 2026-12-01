import { useMemo, useState } from "react";
import { YEAR_MAX, YEAR_MIN, type Dataset, type Work } from "@songci/shared/types/data";
import { suggestYears } from "@songci/shared/lib/era";
import { yearRange } from "../lib/format";
import { applyState, buildSource, workState, type WorkState } from "../lib/work";
import { Button, ErrorNote, Field, Select } from "./ui";
import { WorkEvidenceFields } from "./WorkEvidenceFields";
import { WorkPreview } from "./WorkPreview";
import { WorkStatePicker } from "./WorkStatePicker";
import { WorkYearField } from "./WorkYearField";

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

  const profile = dataset.authors.find((item) => item.id === draft.author);
  // 卒年无考时按 birth + 90 截断：否则同一个干支会在 1155–1279 里给出 1246 这类不合理候选
  const birth = profile?.birth;
  const death = profile?.death ?? (birth === undefined ? undefined : birth + 90);
  const hints = useMemo(
    () => suggestYears(draft.preface ?? "", birth ?? YEAR_MIN, death ?? YEAR_MAX),
    [draft.preface, birth, death],
  );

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

        <WorkYearField year={draft.year} hints={hints} onChange={(year) => update({ year })} />

        <WorkEvidenceFields
          evidence={draft.evidence}
          note={draft.note}
          details={details}
          onEvidenceChange={(evidence) => update({ evidence })}
          onNoteChange={(note) => update({ note })}
          onDetailsChange={setDetails}
        />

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
