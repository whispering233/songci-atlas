import { useMemo, useState } from "react";
import type { Dataset } from "../../../shared/src/types/data";
import { Badge, Empty, Input, Select, Table, Td, Th } from "../components/ui";
import { snippet } from "../lib/format";
import { useLookups } from "../lib/lookups";

export function WorksScreen({ dataset }: { dataset: Dataset }) {
  const [author, setAuthor] = useState("");
  const [query, setQuery] = useState("");
  const { authorName, stopById, placeById } = useLookups(dataset);

  const rows = useMemo(
    () =>
      dataset.works.filter((work) => {
        if (author !== "" && work.author !== author) return false;
        if (query === "") return true;
        return `${work.rhythmic} ${work.rhythmic_raw ?? ""} ${work.preface ?? ""} ${work.text}`.includes(query);
      }),
    [dataset.works, author, query],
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
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="检索词牌 / 小序 / 正文"
          className="w-64"
        />
        <span className="text-[12px] text-ink-faint">
          {rows.length} / {dataset.works.length} 首
        </span>
      </div>
      <Table>
        <thead>
          <tr>
            <Th className="w-16">年份</Th>
            <Th className="w-20">作者</Th>
            <Th className="w-36">词牌</Th>
            <Th className="w-28">站点</Th>
            <Th className="w-20">依据</Th>
            <Th>小序 / 正文</Th>
            <Th className="w-36">id</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((work) => {
            const stop = work.stop !== undefined ? stopById.get(work.stop) : undefined;
            const place = stop !== undefined ? placeById.get(stop.place) : undefined;
            return (
              <tr key={work.id} className="hover:bg-paper-deep/60">
                <Td className="whitespace-nowrap tabular-nums">{work.year ?? "—"}</Td>
                <Td className="whitespace-nowrap">{authorName.get(work.author) ?? work.author}</Td>
                <Td className="whitespace-nowrap">
                  {work.rhythmic}
                  {work.rhythmic_raw !== undefined && work.rhythmic_raw !== work.rhythmic && (
                    <span className="ml-1 text-[11px] text-ink-faint">底本作《{work.rhythmic_raw}》</span>
                  )}
                </Td>
                <Td className="whitespace-nowrap">
                  {place?.song ?? stop?.place ?? <span className="text-ink-faint">未系地</span>}
                </Td>
                <Td>
                  <Badge
                    tone={
                      work.evidence === "未编年" ? "muted" : work.evidence === "自证" ? "cinnabar" : "ink"
                    }
                  >
                    {work.evidence}
                  </Badge>
                </Td>
                <Td className="max-w-[30rem] text-ink-soft">{snippet(work.preface ?? work.text)}</Td>
                <Td className="whitespace-nowrap text-[11px] text-ink-faint">{work.id}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {rows.length === 0 && <Empty>没有匹配的作品</Empty>}
    </>
  );
}
