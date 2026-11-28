import { useEffect, useMemo, useRef } from "react";
import type { Author, Dataset } from "../../../shared/src/types/data";
import { cn } from "../lib/cn";
import { lifespan } from "../lib/format";
import { Empty, Table, Td, Th } from "./ui";

interface AuthorsTableProps {
  dataset: Dataset;
  focusId?: string;
  onSelect: (author: Author) => void;
}

export function AuthorsTable({ dataset, focusId, onSelect }: AuthorsTableProps) {
  const focusedRow = useRef<HTMLTableRowElement | null>(null);

  useEffect(() => {
    focusedRow.current?.scrollIntoView({ block: "center" });
  }, [focusId]);
  const stats = useMemo(() => {
    const stops = new Map<string, number>();
    const works = new Map<string, number>();
    for (const stop of dataset.stops) stops.set(stop.author, (stops.get(stop.author) ?? 0) + 1);
    for (const work of dataset.works) works.set(work.author, (works.get(work.author) ?? 0) + 1);
    return { stops, works };
  }, [dataset]);

  return (
    <>
      <Table>
        <thead>
          <tr>
            <Th className="w-32">id</Th>
            <Th className="w-24">姓名</Th>
            <Th className="w-24">生卒</Th>
            <Th className="w-28">阶段</Th>
            <Th className="w-16">站点</Th>
            <Th className="w-16">作品</Th>
            <Th>简介</Th>
            <Th>出处</Th>
          </tr>
        </thead>
        <tbody>
          {dataset.authors.map((author) => (
            <tr
              key={author.id}
              ref={
                author.id === focusId
                  ? (node) => {
                      focusedRow.current = node;
                    }
                  : undefined
              }
              data-focus={author.id === focusId ? "true" : undefined}
              onClick={() => onSelect(author)}
              className={cn(
                "cursor-pointer hover:bg-paper-deep/60",
                author.id === focusId && "bg-cinnabar/10",
              )}
            >
              <Td className="whitespace-nowrap text-[11px] text-ink-faint">{author.id}</Td>
              <Td className="whitespace-nowrap">{author.name}</Td>
              <Td className="whitespace-nowrap tabular-nums">{lifespan(author.birth, author.death)}</Td>
              <Td className="whitespace-nowrap">{author.dynasty_stage ?? "—"}</Td>
              <Td className="tabular-nums">{stats.stops.get(author.id) ?? 0}</Td>
              <Td className="tabular-nums">{stats.works.get(author.id) ?? 0}</Td>
              <Td className="max-w-[26rem] text-ink-soft">{author.bio_short ?? "—"}</Td>
              <Td className="max-w-[20rem] text-[11px] text-ink-faint">{author.source.join("；")}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {dataset.authors.length === 0 && <Empty>authors.json 还没有条目</Empty>}
    </>
  );
}
