import { useEffect, useMemo, useState } from "react";
import { AppShell, NAV, type RouteKey } from "./components/AppShell";
import { ErrorNote, Loading } from "./components/ui";
import { useAsync } from "./hooks/useAsync";
import { fetchDataset } from "./lib/api";
import { AuthorsScreen } from "./screens/AuthorsScreen";
import { IssuesScreen } from "./screens/IssuesScreen";
import { PlacesScreen } from "./screens/PlacesScreen";
import { StopsScreen } from "./screens/StopsScreen";
import { WorksScreen } from "./screens/WorksScreen";

const readRoute = (): RouteKey => {
  const key = window.location.hash.replace(/^#\/?/, "");
  return NAV.some((item) => item.key === key) ? (key as RouteKey) : "works";
};

export function App() {
  const [route, setRoute] = useState<RouteKey>(readRoute);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const dataset = useAsync(fetchDataset);

  const subtitle = useMemo(() => {
    if (dataset.data === undefined) return undefined;
    const { authors, places, stops, works } = dataset.data;
    return `${authors.length} 作者 · ${places.length} 地名 · ${stops.length} 站点 · ${works.length} 作品`;
  }, [dataset.data]);

  const label = NAV.find((item) => item.key === route)?.label ?? "作品";

  return (
    <AppShell route={route} title={label} subtitle={subtitle} onRefresh={dataset.reload}>
      {dataset.error !== undefined && <ErrorNote>{dataset.error}</ErrorNote>}
      {dataset.loading && dataset.data === undefined && <Loading />}
      {dataset.data !== undefined && (
        <>
          {route === "works" && <WorksScreen dataset={dataset.data} onSaved={dataset.reload} />}
          {route === "stops" && <StopsScreen dataset={dataset.data} onSaved={dataset.reload} />}
          {route === "authors" && <AuthorsScreen dataset={dataset.data} onSaved={dataset.reload} />}
          {route === "places" && <PlacesScreen dataset={dataset.data} />}
        </>
      )}
      {route === "issues" && <IssuesScreen dataset={dataset.data} />}
    </AppShell>
  );
}
