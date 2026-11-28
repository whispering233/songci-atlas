import { useState } from "react";
import {
  DYNASTY_STAGES,
  type Author,
  type Dataset,
  type DynastyStage,
} from "../../../shared/src/types/data";
import type { TextbaseSummary } from "../lib/api";
import { Button, ErrorNote, Field, Input, Select, Textarea } from "./ui";

interface AuthorEditorProps {
  author: Author;
  dataset: Dataset;
  files: TextbaseSummary[];
  isNew: boolean;
  saving: boolean;
  message?: { kind: "ok" | "error"; text: string };
  onSave: (author: Author) => void;
  onCancel: () => void;
}

const BIO_LIMIT = 120;

export function AuthorEditor({
  author,
  dataset,
  files,
  isNew,
  saving,
  message,
  onSave,
  onCancel,
}: AuthorEditorProps) {
  const [draft, setDraft] = useState<Author>(author);
  const [file, setFile] = useState(
    isNew ? "" : (files.find((item) => item.authorId === author.id)?.file ?? ""),
  );
  const [aliasesText, setAliasesText] = useState((author.aliases ?? []).join("、"));
  const [sourceText, setSourceText] = useState(author.source.join("\n"));
  const [localError, setLocalError] = useState<string>();

  const update = (patch: Partial<Author>) => setDraft((current) => ({ ...current, ...patch }));
  const available = files.filter(
    (item) => !dataset.authors.some((current) => current.id === item.authorId),
  );

  const chooseFile = (fileName: string) => {
    setFile(fileName);
    const summary = files.find((item) => item.file === fileName);
    setDraft((current) => ({ ...current, id: summary?.authorId ?? "" }));
  };

  const save = () => {
    const name = draft.name.trim();
    const source = sourceText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
    const aliases = aliasesText
      .split(/[、,，]/)
      .map((item) => item.trim())
      .filter((item) => item !== "");
    const bio = draft.bio_short?.trim();

    if (isNew && draft.id === "") {
      setLocalError("先选择一部未被占用的底本文件");
      return;
    }
    if (name === "") {
      setLocalError("姓名必填");
      return;
    }
    if (source.length === 0) {
      setLocalError("出处必填：写原典（书名 + 卷/篇）");
      return;
    }
    for (const [label, value] of [
      ["生年", draft.birth],
      ["卒年", draft.death],
    ] as const) {
      if (value !== undefined && (value < 900 || value > 1339)) {
        setLocalError(`${label}须在 900–1339`);
        return;
      }
    }
    if (draft.birth !== undefined && draft.death !== undefined && draft.birth > draft.death) {
      setLocalError("生年不能晚于卒年");
      return;
    }
    if (bio !== undefined && bio.length > BIO_LIMIT) {
      setLocalError(`简介不超过 ${BIO_LIMIT} 字`);
      return;
    }

    setLocalError(undefined);
    onSave({
      ...draft,
      name,
      aliases: aliases.length > 0 ? aliases : undefined,
      bio_short: bio === "" ? undefined : bio,
      source,
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-ink/10 px-3 py-2">
        <div className="min-w-0">
          <div className="text-[13px]">{isNew ? "新增作者" : "编辑作者"}</div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-ink-faint">
            {draft.id === "" ? "先选底本文件" : draft.id}
          </div>
        </div>
        <Button onClick={onCancel}>关闭</Button>
      </div>

      <div className="flex-1 space-y-3 overflow-auto px-3 py-3">
        <Field
          label="底本文件"
          hint={isNew ? "只列未被占用的底本；id 由映射决定" : "id 与底本映射一一对应，建后不可改"}
        >
          {isNew ? (
            <>
              <Select value={file} onChange={(event) => chooseFile(event.target.value)}>
                <option value="">选择底本文件…</option>
                {available.map((item) => (
                  <option key={item.file} value={item.file}>
                    {item.file}（{item.count} 条）· {item.authorId}
                  </option>
                ))}
              </Select>
              {available.length === 0 && (
                <span className="mt-1 block text-[11px] text-ink-faint">所有底本文件都已有作者档案</span>
              )}
            </>
          ) : (
            <div className="rounded-[2px] border border-ink/15 bg-paper-deep/40 px-2 py-1 text-[12px] text-ink-soft">
              {file === "" ? "无对应底本文件（保存会被构建拒绝）" : `data/textbase/${file}.json`}
            </div>
          )}
        </Field>

        <Field label="id" hint="由 TEXTBASE_TO_AUTHOR 决定；要与文件名不同，先改映射并重启">
          <div className="rounded-[2px] border border-ink/15 bg-paper-deep/40 px-2 py-1 font-mono text-[12px] text-ink-soft">
            {draft.id === "" ? "先选底本文件" : draft.id}
          </div>
        </Field>

        <Field label="姓名">
          <Input value={draft.name} onChange={(event) => update({ name: event.target.value })} />
        </Field>

        <Field label="别名" hint="多个用「、」分隔；可选">
          <Input value={aliasesText} onChange={(event) => setAliasesText(event.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field label="生年">
            <Input
              type="number"
              min={900}
              max={1339}
              value={draft.birth ?? ""}
              onChange={(event) =>
                update({ birth: event.target.value === "" ? undefined : Number(event.target.value) })
              }
            />
          </Field>
          <Field label="卒年">
            <Input
              type="number"
              min={900}
              max={1339}
              value={draft.death ?? ""}
              onChange={(event) =>
                update({ death: event.target.value === "" ? undefined : Number(event.target.value) })
              }
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="生年精度">
            <Select
              value={draft.birth_precision ?? ""}
              onChange={(event) =>
                update({
                  birth_precision:
                    event.target.value === "" ? undefined : (event.target.value as "year" | "uncertain"),
                })
              }
            >
              <option value="">未填</option>
              <option value="year">确切年</option>
              <option value="uncertain">存疑</option>
            </Select>
          </Field>
          <Field label="阶段">
            <Select
              value={draft.dynasty_stage ?? ""}
              onChange={(event) =>
                update({
                  dynasty_stage:
                    event.target.value === "" ? undefined : (event.target.value as DynastyStage),
                })
              }
            >
              <option value="">未填</option>
              {DYNASTY_STAGES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="简介" hint={`≤ ${BIO_LIMIT} 字；会进词人页`}>
          <Textarea
            rows={3}
            maxLength={BIO_LIMIT}
            value={draft.bio_short ?? ""}
            onChange={(event) => update({ bio_short: event.target.value })}
          />
          <span className="mt-1 block text-right text-[11px] text-ink-faint">
            {(draft.bio_short ?? "").length} / {BIO_LIMIT}
          </span>
        </Field>

        <Field label="出处" hint="每行一条；写原典（书名 + 卷/篇），不写数据库名">
          <Textarea rows={3} value={sourceText} onChange={(event) => setSourceText(event.target.value)} />
        </Field>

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
