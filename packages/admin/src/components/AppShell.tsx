import type { ReactNode } from "react";
import { BookOpen, Landmark, MapPin, ShieldCheck, User } from "lucide-react";
import { cn } from "../lib/cn";
import { ADMIN_ORIGIN } from "../lib/config";
import { Button } from "./ui";

export type RouteKey = "works" | "stops" | "authors" | "places" | "issues";

export const NAV: { key: RouteKey; label: string; icon: typeof BookOpen }[] = [
  { key: "works", label: "作品", icon: BookOpen },
  { key: "stops", label: "站点", icon: MapPin },
  { key: "authors", label: "作者", icon: User },
  { key: "places", label: "地名", icon: Landmark },
  { key: "issues", label: "校验", icon: ShieldCheck },
];

interface AppShellProps {
  route: RouteKey;
  title: string;
  subtitle?: string;
  onRefresh: () => void;
  children: ReactNode;
}

export function AppShell({ route, title, subtitle, onRefresh, children }: AppShellProps) {
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="flex w-52 shrink-0 flex-col border-r border-ink/10 bg-paper-deep">
        <div className="border-b border-ink/10 px-4 py-4">
          <div className="text-[15px] tracking-[0.08em]">宋词舆图</div>
          <div className="mt-0.5 text-[11px] text-ink-faint">数据编辑台 · 仅本机</div>
        </div>
        <nav className="flex-1 space-y-0.5 p-2">
          {NAV.map(({ key, label, icon: Icon }) => (
            <a
              key={key}
              href={`#/${key}`}
              aria-current={route === key ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-[2px] px-2.5 py-2 text-[13px] transition-colors",
                route === key
                  ? "bg-cinnabar/10 text-cinnabar"
                  : "text-ink-soft hover:bg-ink/5 hover:text-ink",
              )}
            >
              <Icon size={15} strokeWidth={1.6} />
              {label}
            </a>
          ))}
        </nav>
        <div className="border-t border-ink/10 px-4 py-3 text-[11px] leading-5 text-ink-faint">
          {ADMIN_ORIGIN}
          <br />
          写入前跑两层校验；提交仍由人做
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-end justify-between gap-4 border-b border-ink/10 px-5 py-3">
          <div>
            <h1 className="text-[18px] leading-tight">{title}</h1>
            {subtitle !== undefined && <p className="mt-0.5 text-[12px] text-ink-faint">{subtitle}</p>}
          </div>
          <Button onClick={onRefresh}>刷新</Button>
        </header>
        <main className="flex min-h-0 flex-1 flex-col gap-3 p-4">{children}</main>
      </div>
    </div>
  );
}
