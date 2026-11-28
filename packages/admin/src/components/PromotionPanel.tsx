import { useCallback, useMemo, useState } from "react";
import type { Dataset, Work } from "../../../shared/src/types/data";
import { useAsync } from "../hooks/useAsync";
import { fetchRegistry, fetchTextbase, type TextbasePiece } from "../lib/api";
import { snippet } from "../lib/format";
import { Badge, Button, ErrorNote, Input, Loading, Select } from "./ui";

interface PromotionPanelProps {
  dataset: Dataset;
  works: Work[];
  initialAuthor: string;
  onPick: (authorId: string, piece: TextbasePiece, rhythmic: string) => void;
  onClose: () => void;
}

export function PromotionPanel({ dataset, works, initialAuthor, onPick, onClose }: PromotionPanelProps) {
  const [author, setAuthor] = useState(
    initialAuthor !== "" ? initialAuthor : (dataset.authors[0]?.id ?? ""),
  );
  const [query, setQuery] = useState("");

  const loadTextbase = useCallback(() => fetchTextbase(author), [author]);
  const textbase = useAsync(loadTextbase);
  const registry = useAsync(fetchRegistry);

  /** 底本原字 → 登记表规范名；没登记的条目不允许晋升（服务端也会拦） */
  const rawToKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of registry.data ?? []) {
      map.set(entry.key, entry.key);
      for (const raw of entry.raw) {
        if (!map.has(raw)) map.set(raw, entry.key);
      }
    }
    return map;
  }, [registry.data]);

  const promoted = useMemo(
    () => new Set(works.filter((work) => work.author === author).map((work) => work.text)),
    [works, author],
  );

  const pieces = useMemo(() => {
    const all = textbase.data?.pieces ?? [];
    if (query === "") return all;
    return all.filter((piece) => `${piece.rhythmic} ${piece.preface ?? ""} ${piece.text}`.includes(query));
  }, [textbase.data, query]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-ink/10 px-3 py-2">
        <div className="text-[13px]">从底本晋升</div>
        <Button onClick={onClose}>关闭</Button>
      </div>

      <div className="space-y-2 border-b border-ink/10 px-3 py-2">
        <Select value={author} onChange={(event) => setAuthor(event.target.value)}>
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
        />
        <div className="text-[11px] text-ink-faint">
          {pieces.length} 条 · 已晋升置灰 · 正文与词牌原样来自底本
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {textbase.loading && <Loading />}
        {textbase.error !== undefined && (
          <div className="p-3">
            <ErrorNote>{textbase.error}</ErrorNote>
          </div>
        )}
        {registry.loading && <div className="px-3 py-2 text-[11px] text-ink-faint">读取词牌登记表…</div>}
        {registry.error !== undefined && (
          <div className="p-3">
            <ErrorNote>{registry.error}</ErrorNote>
          </div>
        )}

        {pieces.map((piece, index) => {
          const rhythmic = rawToKey.get(piece.rhythmic);
          const isPromoted = promoted.has(piece.text);
          const disabled = isPromoted || rhythmic === undefined;
          return (
            <button
              key={`${piece.rhythmic}-${String(index)}`}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (rhythmic !== undefined) onPick(author, piece, rhythmic);
              }}
              className="block w-full border-b border-ink/5 px-3 py-2 text-left transition-colors hover:bg-paper-deep/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex items-center gap-2 text-[12px]">
                <span className="truncate">{piece.rhythmic}</span>
                {isPromoted && <Badge tone="muted">已晋升</Badge>}
                {rhythmic === undefined && <Badge tone="cinnabar">未登记</Badge>}
                <span className="ml-auto shrink-0 text-[11px] text-ink-faint">卷{piece.juan}</span>
              </div>
              <div className="mt-0.5 text-[12px] text-ink-soft">{snippet(piece.preface ?? piece.text, 36)}</div>
            </button>
          );
        })}

        {textbase.data !== undefined && pieces.length === 0 && (
          <div className="p-3 text-[12px] text-ink-faint">没有匹配的底本条目</div>
        )}
      </div>
    </div>
  );
}
