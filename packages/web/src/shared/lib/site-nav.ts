import type { PagePaths } from "@/shared/lib/content-pages";

/** 四个入口的目标地址。内容页按自身深度算出，地图页与关于页用根相对表 */
export interface SiteNavHrefs {
  map: string;
  poets: string;
  rhythmics: string;
  about: string;
}

export type SiteSection = "map" | "poets" | "rhythmics" | "about";

/** 入口清单：加一个入口只改这里（导航条、内容页顶栏、关于页顶栏共用） */
export const SITE_NAV: { key: SiteSection; label: string }[] = [
  { key: "map", label: "舆图" },
  { key: "poets", label: "词人" },
  { key: "rhythmics", label: "词牌" },
  { key: "about", label: "关于" },
];

/** 站点根下的默认地址表：地图页（`./`）与关于页（`./`）用 */
export const ROOT_NAV_HREFS: SiteNavHrefs = {
  map: "./",
  poets: "author/",
  rhythmics: "rhythmic/",
  about: "about.html",
};

/** 内容页的 `PagePaths` → 导航地址（按页面深度回写前缀，见 build-content.ts） */
export const navHrefsFrom = (paths: PagePaths): SiteNavHrefs => ({
  map: paths.rootPrefix,
  poets: paths.poetsIndexHref,
  rhythmics: paths.rhythmicIndexHref,
  about: paths.aboutHref,
});
