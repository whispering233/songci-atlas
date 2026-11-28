import { useState } from "react";
import type { Author, Dataset } from "../../../shared/src/types/data";
import { AuthorEditor } from "../components/AuthorEditor";
import { AuthorsTable } from "../components/AuthorsTable";
import { Button, ErrorNote, OkNote } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchTextbaseSummaries, putAuthors } from "../lib/api";
import { useFocusTarget } from "../lib/focus";

interface Panel {
  author: Author;
  isNew: boolean;
}

interface AuthorsScreenProps {
  dataset: Dataset;
  onSaved: () => void;
}

export function AuthorsScreen({ dataset, onSaved }: AuthorsScreenProps) {
  const textbase = useAsync(fetchTextbaseSummaries);
  const [panel, setPanel] = useState<Panel>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string }>();
  const focusId = useFocusTarget("authors");

  const startNew = () => {
    setMessage(undefined);
    setPanel({ author: { id: "", name: "", source: [] }, isNew: true });
  };

  const handleSave = async (author: Author, isNew: boolean) => {
    setSaving(true);
    setMessage(undefined);
    try {
      const next = isNew
        ? [...dataset.authors, author]
        : dataset.authors.map((item) => (item.id === author.id ? author : item));
      const result = await putAuthors(next);
      setPanel(undefined);
      setMessage({ kind: "ok", text: `已保存 ${author.id}（共 ${result.authors} 位）` });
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
          <Button onClick={startNew} disabled={textbase.data === undefined}>
            新增作者
          </Button>
          <span className="text-[12px] text-ink-faint">
            {dataset.authors.length} 家有档案 · {textbase.data?.length ?? "…"} 部底本
          </span>
        </div>

        {textbase.error !== undefined && <ErrorNote>读取底本清单失败：{textbase.error}</ErrorNote>}
        {message?.kind === "ok" && <OkNote>{message.text}</OkNote>}
        {message?.kind === "error" && panel === undefined && <ErrorNote>{message.text}</ErrorNote>}

        <AuthorsTable
          dataset={dataset}
          focusId={focusId}
          onSelect={(author) => {
            setMessage(undefined);
            setPanel({ author, isNew: false });
          }}
        />
      </div>

      {panel !== undefined && (
        <aside className="w-[24rem] shrink-0 overflow-hidden border border-ink/10 bg-paper">
          <AuthorEditor
            key={panel.author.id === "" ? "new" : panel.author.id}
            author={panel.author}
            dataset={dataset}
            files={textbase.data ?? []}
            isNew={panel.isNew}
            saving={saving}
            message={message?.kind === "error" ? message : undefined}
            onSave={(author) => void handleSave(author, panel.isNew)}
            onCancel={() => setPanel(undefined)}
          />
        </aside>
      )}
    </div>
  );
}
