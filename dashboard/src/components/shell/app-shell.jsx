import { Link, useLocation } from "react-router-dom";
import { Briefcase, Compass, Layers, Route } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { CompassMark, Wordmark } from "@/components/shared/brand";
import { Ltr } from "@/components/shared/primitives";
import { formatDate } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { ErrorScreen, LoadingScreen } from "./system-states";
const nav = [
  { href: "/", label: "Overview", he: "\u05D4\u05E6\u05E2\u05D3 \u05D4\u05D1\u05D0", icon: Compass },
  { href: "/matches", label: "Matches", he: "\u05DE\u05E9\u05E8\u05D5\u05EA", icon: Briefcase },
  { href: "/skills", label: "Skills", he: "\u05DB\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD", icon: Layers },
  { href: "/plan", label: "Plan", he: "\u05DE\u05E1\u05DC\u05D5\u05DC", icon: Route }
];
const isActive = (path, href) => href === "/" ? !nav.slice(1).some((n) => path.startsWith(n.href)) : path.startsWith(href);
function AppShell({ children }) {
  const pathname = useLocation().pathname;
  const { status, data } = useCompass();
  return <div className="min-h-dvh lg:flex">
      <a
    href="#main"
    className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
  >
        דילוג לתוכן
      </a>

      <aside className="dark-surface sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between bg-primary px-5 py-6 text-primary-foreground lg:flex">
        <div className="flex flex-col gap-10">
          <Link to="/" className="rounded-md">
            <Wordmark tone="light" />
          </Link>
          <nav aria-label="ניווט ראשי">
            <ul className="flex flex-col gap-1">
              {nav.map((item) => {
    const active = isActive(pathname, item.href);
    return <li key={item.href}>
                    <Link
      to={item.href}
      aria-current={active ? "page" : void 0}
      className={cn(
        "group relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
        active ? "bg-primary-foreground/10 text-primary-foreground" : "text-primary-foreground/65 hover:bg-primary-foreground/5 hover:text-primary-foreground"
      )}
    >
                      <span aria-hidden className={cn("absolute inset-y-2 start-0 w-0.5 rounded-full bg-accent transition-opacity", active ? "opacity-100" : "opacity-0")} />
                      <item.icon aria-hidden className={cn("size-4", active && "text-accent")} />
                      <span dir="ltr" className="font-medium">
                        {item.label}
                      </span>
                      <span className="ms-auto text-xs text-primary-foreground/60">{item.he}</span>
                    </Link>
                  </li>;
  })}
            </ul>
          </nav>
        </div>
        <div className="flex flex-col gap-4">
          {status === "ready" && data.jobs.length > 0 && <p className="text-xs leading-relaxed text-primary-foreground/70">
              משרות עודכנו לאחרונה ב-<Ltr>{formatDate(data.jobs_last_seen_at)}</Ltr>
            </p>}
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link to="/" className="flex items-center gap-2 rounded-md text-primary" aria-label="Career Compass, מסך הבית">
          <CompassMark className="size-8" />
          <span dir="ltr" className="font-display text-base font-medium">
            Career Compass
          </span>
        </Link>
      </header>

      <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-28 outline-none lg:pb-0">
        {status === "loading" ? <LoadingScreen /> : status === "error" ? <ErrorScreen /> : children}
      </main>

      <nav aria-label="ניווט ראשי" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-4">
          {nav.map((item) => {
    const active = isActive(pathname, item.href);
    return <li key={item.href}>
                <Link
      to={item.href}
      aria-current={active ? "page" : void 0}
      className={cn("flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium", active ? "text-primary" : "text-muted-foreground")}
    >
                  <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-accent-soft")}>
                    <item.icon aria-hidden className={cn("size-5", active && "text-brand")} />
                  </span>
                  <span dir="ltr">{item.label}</span>
                </Link>
              </li>;
  })}
        </ul>
      </nav>
    </div>;
}
export {
  AppShell
};
