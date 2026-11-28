import { useMemo, useState } from "react";
import type { Place } from "../../../shared/src/types/data";
import { Input, Select } from "./ui";

interface PlaceSelectProps {
  places: Place[];
  value: string;
  onChange: (placeId: string) => void;
}

/** 地名只读选择器：按宋名 / 今名 / 别名 / 所属路过滤，不新建地名 */
export function PlaceSelect({ places, value, onChange }: PlaceSelectProps) {
  const [query, setQuery] = useState("");
  const selected = places.find((place) => place.id === value);

  const options = useMemo(() => {
    const keyword = query.trim();
    const matched =
      keyword === ""
        ? places
        : places.filter((place) =>
            `${place.song} ${place.modern} ${place.road ?? ""} ${(place.aliases ?? []).join(" ")}`.includes(
              keyword,
            ),
          );
    if (selected !== undefined && !matched.some((place) => place.id === selected.id)) {
      return [selected, ...matched];
    }
    return matched;
  }, [places, query, selected]);

  return (
    <>
      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="检索宋名 / 今名 / 别名"
      />
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((place) => (
          <option key={place.id} value={place.id}>
            {place.song} · {place.modern}
            {place.admin === undefined ? "" : ` · ${place.admin}`}
          </option>
        ))}
      </Select>
    </>
  );
}
