import { useMemo } from "react";
import type { Dataset, Place, Stop } from "../../../shared/src/types/data";

/** 三个反查表：作品屏与站点屏都要用，集中建一次 */
export function useLookups(dataset: Dataset) {
  return useMemo(
    () => ({
      authorName: new Map(dataset.authors.map((author) => [author.id, author.name])),
      stopById: new Map<string, Stop>(dataset.stops.map((stop) => [stop.id, stop])),
      placeById: new Map<string, Place>(dataset.places.map((place) => [place.id, place])),
    }),
    [dataset],
  );
}
