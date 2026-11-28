import { useMemo, useState } from "react";
import type { Dataset } from "../../../shared/src/types/data";
import { Empty, Input, Select, Table, Td, Th } from "../components/ui";

const ADMIN_LEVELS = ["路", "州", "县", "名胜"] as const;

export function PlacesScreen({ dataset }: { dataset: Dataset }) {
  const [admin, setAdmin] = useState("");
  const [query, setQuery] = useState("");

  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const stop of dataset.stops) {
      counts.set(stop.place, (counts.get(stop.place) ?? 0) + 1);
    }
    return counts;
  }, [dataset.stops]);

  const rows = useMemo(
    () =>
      dataset.places
        .filter((place) => {
          if (admin !== "" && place.admin !== admin) return false;
          if (query === "") return true;
          return `${place.song} ${place.aliases?.join(" ") ?? ""} ${place.modern}`.includes(query);
        })
        .slice()
        .sort((left, right) => (left.admin ?? "").localeCompare(right.admin ?? "") || left.song.localeCompare(right.song)),
    [dataset.places, admin, query],
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={admin} onChange={(event) => setAdmin(event.target.value)} className="w-28">
          <option value="">全部层级</option>
          {ADMIN_LEVELS.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </Select>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="检索宋名 / 别名 / 今地"
          className="w-64"
        />
        <span className="text-[12px] text-ink-faint">
          {rows.length} / {dataset.places.length} 条 · 只读
        </span>
      </div>
      <div className="border border-ink/10 bg-paper-deep/50 px-3 py-2 text-[12px] text-ink-soft">
        地名只读：新增须先过坐标核对（GeoNames CN）与建置沿革出处（《宋史·地理志》），不在录入台随手加。
      </div>
      <Table>
        <thead>
          <tr>
            <Th className="w-28">宋名</Th>
            <Th className="w-16">层级</Th>
            <Th className="w-24">路</Th>
            <Th>今地</Th>
            <Th className="w-32">坐标</Th>
            <Th className="w-16">站点</Th>
            <Th>出处</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((place) => (
            <tr key={place.id} className="hover:bg-paper-deep/60">
              <Td className="whitespace-nowrap">{place.song}</Td>
              <Td className="whitespace-nowrap">{place.admin ?? "—"}</Td>
              <Td className="whitespace-nowrap">{place.road ?? "—"}</Td>
              <Td className="max-w-[24rem] text-ink-soft">{place.modern}</Td>
              <Td className="whitespace-nowrap tabular-nums text-[12px] text-ink-faint">
                {place.lon.toFixed(2)}, {place.lat.toFixed(2)}
              </Td>
              <Td className="tabular-nums">{usage.get(place.id) ?? 0}</Td>
              <Td className="max-w-[20rem] text-[11px] text-ink-faint">{place.source.join("；")}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {rows.length === 0 && <Empty>没有匹配的地名</Empty>}
    </>
  );
}
