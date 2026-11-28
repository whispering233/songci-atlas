import { useMemo, useState } from "react";
import type { Dataset, Stop } from "../../../shared/src/types/data";
import { StopEditor } from "../components/StopEditor";
import { StopsTable } from "../components/StopsTable";
import { Button, ErrorNote, OkNote, Select } from "../components/ui";
import { putStops } from "../lib/api";
import { useFocusTarget } from "../lib/focus";
import { newStopDraft, nextStopId } from "../lib/stop";

interface Panel {
  stop: Stop;
  isNew: boolean;
}

interface StopsScreenProps {
  dataset: Dataset;
  onSaved: () => void;
}

export function StopsScreen({ dataset, onSaved }: StopsScreenProps) {
  const [author, setAuthor] = useState("");
  const [panel, setPanel] = useState<Panel>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string }>();
  const focusId = useFocusTarget("stops");

  const rows = useMemo(
    () =>
      dataset.stops
        .filter((stop) => author === "" || stop.author === author)
        .slice()
        .sort((left, right) => left.from - right.from || left.id.localeCompare(right.id)),
    [dataset.stops, author],
  );

  const startNew = () => {
    const authorId = author !== "" ? author : (dataset.authors[0]?.id ?? "");
    const placeId =
      (dataset.places.find((place) => place.admin !== "路") ?? dataset.places[0])?.id ?? "";
    setMessage(undefined);
    setPanel({ stop: newStopDraft(dataset, authorId, placeId), isNew: true });
  };

  const handleSave = async (stop: Stop, isNew: boolean) => {
    setSaving(true);
    setMessage(undefined);
    try {
      const finalStop = isNew
        ? { ...stop, id: nextStopId(dataset.stops, stop.author, stop.place, stop.from) }
        : stop;
      const next = isNew
        ? [...dataset.stops, finalStop]
        : dataset.stops.map((item) => (item.id === finalStop.id ? finalStop : item));
      const result = await putStops(next);
      setPanel(undefined);
      setMessage({ kind: "ok", text: `已保存 ${finalStop.id}（共 ${result.stops} 站）` });
      onSaved();
    } catch (cause) {
      setMessage({ kind: "error", text: cause instanceof Error ? cause.message : String(cause) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={author} onChange={(event) => setAuthor(event.target.value)} className="w-36">
            <option value="">全部作者</option>
            {dataset.authors.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          <Button onClick={startNew}>新增站点</Button>
          <span className="text-[12px] text-ink-faint">
            {rows.length} / {dataset.stops.length} 站
          </span>
        </div>

        {message?.kind === "ok" && <OkNote>{message.text}</OkNote>}
        {message?.kind === "error" && panel === undefined && <ErrorNote>{message.text}</ErrorNote>}

        <StopsTable
          dataset={dataset}
          rows={rows}
          focusId={focusId}
          onSelect={(stop) => {
            setMessage(undefined);
            setPanel({ stop, isNew: false });
          }}
        />
      </div>

      {panel !== undefined && (
        <aside className="w-[24rem] shrink-0 overflow-hidden border border-ink/10 bg-paper">
          <StopEditor
            key={panel.stop.id === "" ? "new" : panel.stop.id}
            stop={panel.stop}
            dataset={dataset}
            isNew={panel.isNew}
            saving={saving}
            message={message?.kind === "error" ? message : undefined}
            onSave={(stop) => void handleSave(stop, panel.isNew)}
            onCancel={() => setPanel(undefined)}
          />
        </aside>
      )}
    </div>
  );
}
