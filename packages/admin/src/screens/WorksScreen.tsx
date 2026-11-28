import { useMemo, useState } from "react";
import type { Dataset, Work } from "../../../shared/src/types/data";
import { PromotionPanel } from "../components/PromotionPanel";
import { WorkEditor } from "../components/WorkEditor";
import { WorksTable } from "../components/WorksTable";
import { Button, ErrorNote, Input, OkNote, Select } from "../components/ui";
import { putWorks, type TextbasePiece } from "../lib/api";
import { useFocusTarget } from "../lib/focus";
import { draftFromTextbase, nextWorkId } from "../lib/work";

type Panel =
  | { kind: "edit"; work: Work; isNew: boolean }
  | { kind: "promote"; author: string };

interface WorksScreenProps {
  dataset: Dataset;
  onSaved: () => void;
}

export function WorksScreen({ dataset, onSaved }: WorksScreenProps) {
  const [author, setAuthor] = useState("");
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<Panel>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string }>();
  const focusId = useFocusTarget("works");

  const rows = useMemo(
    () =>
      dataset.works.filter((work) => {
        if (author !== "" && work.author !== author) return false;
        if (query === "") return true;
        return `${work.rhythmic} ${work.rhythmic_raw ?? ""} ${work.preface ?? ""} ${work.text}`.includes(query);
      }),
    [dataset.works, author, query],
  );

  const handlePick = (authorId: string, piece: TextbasePiece, rhythmic: string) => {
    const work = draftFromTextbase({ author: authorId, piece, rhythmic, works: dataset.works });
    setMessage(undefined);
    setPanel({ kind: "edit", work, isNew: true });
  };

  const handleSave = async (work: Work, isNew: boolean) => {
    setSaving(true);
    setMessage(undefined);
    try {
      // 新作品草稿先按「未编年」发 id；保存时已定年则换成 {author}-{year}-NN（既有作品不改 id）
      const finalWork =
        isNew && work.year !== undefined && work.id.includes("-nc-")
          ? { ...work, id: nextWorkId(dataset.works, work.author, work.year) }
          : work;
      const next = isNew
        ? [...dataset.works, finalWork]
        : dataset.works.map((item) => (item.id === finalWork.id ? finalWork : item));
      const result = await putWorks(next);
      setPanel(undefined);
      setMessage({ kind: "ok", text: `已保存 ${finalWork.id}（共 ${result.works} 首）` });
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
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="检索词牌 / 小序 / 正文"
            className="w-60"
          />
          <Button
            onClick={() =>
              setPanel({
                kind: "promote",
                author: author !== "" ? author : (dataset.authors[0]?.id ?? ""),
              })
            }
          >
            从底本晋升
          </Button>
          <span className="text-[12px] text-ink-faint">
            {rows.length} / {dataset.works.length} 首
          </span>
        </div>

        {message?.kind === "ok" && <OkNote>{message.text}</OkNote>}
        {message?.kind === "error" && panel?.kind !== "edit" && <ErrorNote>{message.text}</ErrorNote>}

        <WorksTable
          dataset={dataset}
          rows={rows}
          focusId={focusId}
          onSelect={(work) => {
            setMessage(undefined);
            setPanel({ kind: "edit", work, isNew: false });
          }}
        />
      </div>

      {panel !== undefined && (
        <aside className="w-[24rem] shrink-0 overflow-hidden border border-ink/10 bg-paper">
          {panel.kind === "promote" ? (
            <PromotionPanel
              dataset={dataset}
              works={dataset.works}
              initialAuthor={panel.author}
              onPick={handlePick}
              onClose={() => setPanel(undefined)}
            />
          ) : (
            <WorkEditor
              key={panel.work.id}
              work={panel.work}
              dataset={dataset}
              saving={saving}
              message={message?.kind === "error" ? message : undefined}
              onSave={(work) => void handleSave(work, panel.isNew)}
              onCancel={() => setPanel(undefined)}
            />
          )}
        </aside>
      )}
    </div>
  );
}
