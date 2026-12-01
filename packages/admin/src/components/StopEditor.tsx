import { useState } from "react";
import {
  STOP_KINDS,
  STOP_PRECISIONS,
  type Dataset,
  type Stop,
  type StopKind,
  type StopPrecision,
} from "@songci/shared/types/data";
import { YEAR_MAX, YEAR_MIN } from "@songci/shared/types/data";
import { yearRange } from "../lib/format";
import { overlappingStops } from "../lib/stop";
import { PlaceSelect } from "./PlaceSelect";
import { Button, ErrorNote, Field, Input, Select, Textarea } from "./ui";

interface StopEditorProps {
  stop: Stop;
  dataset: Dataset;
  isNew: boolean;
  saving: boolean;
  message?: { kind: "ok" | "error"; text: string };
  onSave: (stop: Stop) => void;
  onCancel: () => void;
}

export function StopEditor({ stop, dataset, isNew, saving, message, onSave, onCancel }: StopEditorProps) {
  const [draft, setDraft] = useState<Stop>(stop);
  const [sourceText, setSourceText] = useState(stop.source.join("\n"));
  const [localError, setLocalError] = useState<string>();

  const update = (patch: Partial<Stop>) => setDraft((current) => ({ ...current, ...patch }));
  const conflicts = overlappingStops(dataset.stops, draft);
  const place = dataset.places.find((item) => item.id === draft.place);
  const author = dataset.authors.find((item) => item.id === draft.author);

  const save = () => {
    const source = sourceText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
    if (source.length === 0) {
      setLocalError("出处必填：写原典（书名 + 卷/篇）");
      return;
    }
    if (draft.from < YEAR_MIN || draft.to > YEAR_MAX) {
      setLocalError(`年份须在 ${YEAR_MIN}–${YEAR_MAX}`);
      return;
    }
    if (draft.from > draft.to) {
      setLocalError("结束年不能早于起始年");
      return;
    }
    setLocalError(undefined);
    onSave({ ...draft, note: draft.note?.trim() || undefined, source });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-ink/10 px-3 py-2">
        <div className="min-w-0">
          <div className="text-[13px]">{isNew ? "新增站点" : "编辑站点"}</div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-ink-faint">
            {isNew ? "保存时生成 id" : draft.id}
          </div>
        </div>
        <Button onClick={onCancel}>关闭</Button>
      </div>

      <div className="flex-1 space-y-3 overflow-auto px-3 py-3">
        <Field label="作者" hint={isNew ? "站点建好后作者不可改" : "作者不可改"}>
          {isNew ? (
            <Select value={draft.author} onChange={(event) => update({ author: event.target.value })}>
              {dataset.authors.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          ) : (
            <div className="rounded-[2px] border border-ink/15 bg-paper-deep/40 px-2 py-1 text-[12px] text-ink-soft">
              {author?.name ?? draft.author}
            </div>
          )}
        </Field>

        <Field label="地名" hint="只读地名库；新增地名须过坐标与沿革核对">
          <PlaceSelect
            places={dataset.places}
            value={draft.place}
            onChange={(placeId) => update({ place: placeId })}
          />
          {place !== undefined && (
            <span className="mt-1 block text-[11px] text-ink-faint">
              {place.song} · {place.road ?? "路级地名"}
            </span>
          )}
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field label="起始年">
            <Input
              type="number"
              min={YEAR_MIN}
              max={YEAR_MAX}
              value={draft.from === 0 ? "" : draft.from}
              onChange={(event) => update({ from: Number(event.target.value) || 0 })}
            />
          </Field>
          <Field label="结束年" hint="单年时与起始年相同">
            <Input
              type="number"
              min={YEAR_MIN}
              max={YEAR_MAX}
              value={draft.to === 0 ? "" : draft.to}
              onChange={(event) => update({ to: Number(event.target.value) || 0 })}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="精度">
            <Select
              value={draft.precision}
              onChange={(event) => update({ precision: event.target.value as StopPrecision })}
            >
              {STOP_PRECISIONS.map((item) => (
                <option key={item} value={item}>
                  {item === "year" ? "确切年" : "存疑"}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="类型">
            <Select value={draft.kind} onChange={(event) => update({ kind: event.target.value as StopKind })}>
              {STOP_KINDS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="备注" hint="分段依据；同地去而复返必写">
          <Textarea
            rows={2}
            value={draft.note ?? ""}
            onChange={(event) => update({ note: event.target.value === "" ? undefined : event.target.value })}
          />
        </Field>

        <Field label="出处" hint="每行一条；写原典（书名 + 卷/篇），不写数据库名">
          <Textarea rows={3} value={sourceText} onChange={(event) => setSourceText(event.target.value)} />
        </Field>

        {conflicts.length > 0 && (
          <ErrorNote>
            与 {conflicts.map((item) => `${item.id}（${yearRange(item.from, item.to)}）`).join("、")} 重叠；
            保存会被拒。
          </ErrorNote>
        )}
        {localError !== undefined && <ErrorNote>{localError}</ErrorNote>}
        {message?.kind === "error" && <ErrorNote>{message.text}</ErrorNote>}

        <div className="flex items-center gap-2 pb-2">
          <Button
            onClick={save}
            disabled={saving}
            className="border-cinnabar/40 bg-cinnabar/10 text-cinnabar hover:bg-cinnabar/15"
          >
            {saving ? "保存中…" : "保存"}
          </Button>
          <Button onClick={onCancel}>取消</Button>
        </div>
      </div>
    </div>
  );
}
