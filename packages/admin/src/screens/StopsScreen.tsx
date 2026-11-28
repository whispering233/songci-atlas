import { useMemo, useState } from "react";
import type { Dataset } from "../../../shared/src/types/data";
import { Badge, Empty, Select, Table, Td, Th } from "../components/ui";
import { yearRange } from "../lib/format";
import { useLookups } from "../lib/lookups";

export function StopsScreen({ dataset }: { dataset: Dataset }) {
  const [author, setAuthor] = useState("");
  const { authorName, placeById } = useLookups(dataset);

  const workCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const work of dataset.works) {
      if (work.stop === undefined) continue;
      counts.set(work.stop, (counts.get(work.stop) ?? 0) + 1);
    }
    return counts;
  }, [dataset.works]);

  const rows = useMemo(
    () =>
      dataset.stops
        .filter((stop) => author === "" || stop.author === author)
        .slice()
        .sort((left, right) => left.from - right.from || left.id.localeCompare(right.id)),
    [dataset.stops, author],
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={author} onChange={(event) => setAuthor(event.target.value)} className="w-36">
          <option value="">全部作者</option>
          {dataset.authors.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
        <span className="text-[12px] text-ink-faint">
          {rows.length} / {dataset.stops.length} 站
        </span>
      </div>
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
              <tr key={stop.id} className="hover:bg-paper-deep/60">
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
