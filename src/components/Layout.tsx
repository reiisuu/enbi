import { Suspense, useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import EnbiLogo from "./EnbiLogo.tsx";
import Footer from "./Footer.tsx";
import ThemeToggle from "./ThemeToggle.tsx";

const NAV = [
  { to: "/", label: "Home", end: true },
  { to: "/learn", label: "Academy", end: false },
  { to: "/simulate", label: "Sandbox", end: false },
  { to: "/market", label: "Market", end: false },
] as const;

function navClass({ isActive }: { isActive: boolean }) {
  return `whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3.5 sm:py-2 sm:text-sm ${
    isActive ? "bg-brand-soft text-brand-ink" : "text-ink-muted hover:bg-surface-2 hover:text-ink"
  }`;
}

export default function Layout() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    const timer = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 50);
    return () => window.clearTimeout(timer);
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow"
      >
        Skip to Content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3">
          <NavLink to="/" className="shrink-0" aria-label="Enbi Home">
            <EnbiLogo
              size={36}
              showWordmark
              className="gap-0 sm:gap-[0.675rem] [&_svg]:size-8 sm:[&_svg]:size-9"
              wordmarkClassName="hidden sm:inline"
            />
          </NavLink>
          <nav aria-label="Main" className="min-w-0 flex-1">
            <ul className="no-scrollbar flex items-center gap-1 overflow-x-auto whitespace-nowrap sm:gap-2">
              {NAV.map((item) => (
                <li key={item.to} className="shrink-0">
                  <NavLink to={item.to} end={item.end} className={navClass}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="shrink-0">
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="main" className="flex-1 overflow-x-clip">
        <Suspense
          fallback={
            <div className="flex min-h-[50vh] items-center justify-center text-ink-muted" role="status">
              Loading…
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
