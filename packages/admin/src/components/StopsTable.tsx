import { useEffect, useMemo, useRef } from "react";
import type { Dataset, Stop } from "../../../shared/src/types/data";
import { cn } from "../lib/cn";
import { yearRange } from "../lib/format";
import { useLookups } from "../lib/lookups";
import { Badge, Empty, Table, Td, Th } from "./ui";

interface StopsTableProps {
  dataset: Dataset;
  rows: Stop[];
  focusId?: string;
  onSelect: (stop: Stop) => void;
}

export function StopsTable({ dataset, rows, focusId, onSelect }: StopsTableProps) {
  const { authorName, placeById } = useLookups(dataset);
  const focusedRow = useRef<HTMLTableRowElement | null>(null);

  useEffect(() => {
    focusedRow.current?.scrollIntoView({ block: "center" });
  }, [focusId]);

  const workCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const work of dataset.works) {
      if (work.stop === undefined) continue;
      counts.set(work.stop, (counts.get(work.stop) ?? 0) + 1);
    }
    return counts;
  }, [dataset.works]);

  return (
    <>
      <Table>
        <thead>
          <tr>
            <Th className="w-20">作者</Th>
            <Th className="w-32">地名</Th>
            <Th className="w-24">年段</Th>
            <Th className="w-16">类型</Th>
            <Th className="w-16">作品</Th>
            <Th>依据</Th>
            <Th className="w-44">id</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((stop) => {
            const place = placeById.get(stop.place);
            const count = workCount.get(stop.id) ?? 0;
            return (
              <tr
                key={stop.id}
                ref={
                  stop.id === focusId
                    ? (node) => {
                        focusedRow.current = node;
                      }
                    : undefined
                }
                data-focus={stop.id === focusId ? "true" : undefined}
                onClick={() => onSelect(stop)}
                className={cn(
                  "cursor-pointer hover:bg-paper-deep/60",
                  stop.id === focusId && "bg-cinnabar/10",
                )}
              >
                <Td className="whitespace-nowrap">{authorName.get(stop.author) ?? stop.author}</Td>
                <Td className="whitespace-nowrap">{place?.song ?? stop.place}</Td>
                <Td className="whitespace-nowrap tabular-nums">{yearRange(stop.from, stop.to)}</Td>
                <Td className="whitespace-nowrap">
                  <Badge tone={stop.kind === "贬所" ? "cinnabar" : "ink"}>{stop.kind}</Badge>
                </Td>
                <Td className="tabular-nums">{count === 0 ? "—" : count}</Td>
                <Td className="max-w-[32rem] text-ink-soft">{stop.note ?? "—"}</Td>
                <Td className="whitespace-nowrap text-[11px] text-ink-faint">{stop.id}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {rows.length === 0 && <Empty>没有匹配的站点</Empty>}
    </>
  );
}
