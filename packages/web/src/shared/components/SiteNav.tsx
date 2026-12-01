import { SITE_NAV, type SiteNavHrefs, type SiteSection } from "@/shared/lib/site-nav";

interface Props {
  hrefs: SiteNavHrefs;
  /** 当前栏目 */
  current: SiteSection;
  /**
   * 当前页就是该栏目自身时传它：渲染成 `<span aria-current="page">`，不做导航。
   * 地图页点「舆图」若渲染成链接会丢掉查询串（等于重置首屏）。
   */
  self?: SiteSection;
}

/**
 * 全站导航条：地图页、153 个内容页、关于页共用一份 DOM 与一份样式。
 * 样式走普通类名（`shared/styles/site-head.css`），因为内容页零 JS 只链一张样式表，
 * CSS Modules 的哈希无法跨三条构建支线对齐（architecture.md §4）。
 */
export default function SiteNav({ hrefs, current, self }: Props) {
  return (
    <nav className="site__nav" aria-label="站内导航">
      {SITE_NAV.map((item) => {
        const active = item.key === current;
        if (active && item.key === self) {
          return (
            <span className="site__nav-link" aria-current="page" key={item.key}>
              {item.label}
            </span>
          );
        }
        return (
          <a
            className="site__nav-link"
            href={hrefs[item.key]}
            aria-current={active ? "true" : undefined}
            key={item.key}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}
