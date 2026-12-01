import { YEAR_MAX, type Dataset, type Stop } from "@songci/shared/types/data";

/** `{author}-{place}-{from}`；同段重复时追加 -2、-3 */
export function nextStopId(stops: Stop[], author: string, place: string, from: number): string {
  const base = `${author}-${place}-${from}`;
  if (!stops.some((stop) => stop.id === base)) return base;
  let suffix = 2;
  while (stops.some((stop) => stop.id === `${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

/** 同作者同地、闭区间相交的站点；不含自身 */
export function overlappingStops(stops: Stop[], draft: Stop): Stop[] {
  return stops.filter(
    (stop) =>
      stop.id !== draft.id &&
      stop.author === draft.author &&
      stop.place === draft.place &&
      stop.from <= draft.to &&
      draft.from <= stop.to,
  );
}

/** 新站点草稿：年份接该作者最后一站，作者没有站点时取 1060 */
export function newStopDraft(dataset: Dataset, authorId: string, placeId: string): Stop {
  const last = dataset.stops
    .filter((stop) => stop.author === authorId)
    .reduce((max, stop) => Math.max(max, stop.to), 0);
  const from = last === 0 ? 1060 : Math.min(last + 1, YEAR_MAX);
  return {
    id: "",
    author: authorId,
    place: placeId,
    from,
    to: from,
    precision: "year",
    kind: "任所",
    source: [],
  };
}
