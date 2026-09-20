"use client";

// DASHBOARD HERO (design system v1) — calm §30 dashboard version of the
// reference hero: layered ambient background, HUD labels, two-tone editorial
// heading, and the lazily-loaded TechnologyCore3D on the right.
// Everything is decorative (aria-hidden) and driven by REAL app data only.

import { Suspense, lazy } from "react";
import { useDashboard } from "@/hooks/leados/use-api";

// WebGL bundle is loaded ONLY when this hero mounts on the dashboard (§29).
const TechnologyCore3D = lazy(() => import("./technology-core-3d"));

export function DashboardHero({ title, subtitle, locale }: { title: string; subtitle: string; locale: string }) {
  const dash = useDashboard();
  const active = dash.data?.metrics?.totalActive ?? 0;
  const sources = dash.data?.bySource?.length ?? 0;

  // two-tone heading: everything except the last word stays foreground,
  // the last word goes lime. Single-word titles render fully lime.
  const words = title.split(" ").filter(Boolean);
  const head = words.length > 1 ? words.slice(0, -1).join(" ") : "";
  const tail = words.join(" ");

  return (
    <section
      className="leados-page-in relative overflow-hidden rounded-xl border border-[var(--glass-border)] min-h-[240px] md:min-h-[280px]"
      style={{ background: "var(--glass-bg), var(--glass-bg-flat)", boxShadow: "var(--shadow-card)", backdropFilter: "blur(var(--blur-md)) saturate(125%)" }}
    >
      {/* layered ambient background (§10) */}
      <div className="ambient-bg dark:block hidden" aria-hidden="true" />

      <div className="relative z-10 flex h-full items-center justify-between gap-6 px-5 py-6 md:px-8">
        <div className="max-w-xl space-y-3">
          <div className="hud-label">
            HAYDEV LEADOS · {locale.toUpperCase()} · {new Date().getFullYear()}
          </div>
          <h1 className="heading-accent text-3xl md:text-4xl font-medium tracking-tight leading-[1.08]" style={{ letterSpacing: "-0.03em" }}>
            {head && <>{head} </>}
            <em>{tail}</em>
          </h1>
          <p className="text-sm text-muted-foreground md:text-base">{subtitle}</p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <span className="hud-label hud-label--dim">{active} · ACTIVE</span>
            <span className="hud-label hud-label--dim">{sources} / SOURCES</span>
            <span className="hud-label hud-label--dim text-primary" style={{ color: "var(--primary)" }}>
              ● SYSTEM ONLINE
            </span>
          </div>
        </div>

        {/* WebGL core — right side desktop, background visual on mobile (§25) */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute right-0 top-0 h-full w-[46%] md:w-[42%] [mask-image:radial-gradient(ellipse_at_60%_50%,black_55%,transparent_78%)]"
        >
          <Suspense fallback={<div className="h-full w-full animate-pulse rounded-xl" style={{ background: "radial-gradient(circle at 60% 50%, var(--glow-primary), transparent 60%)" }} />}>
            <TechnologyCore3D className="h-full w-full" />
          </Suspense>
        </div>
      </div>

      {/* HUD corner labels (§17) */}
      <div className="hud-label hud-label--dim absolute right-4 top-3 hidden md:inline-flex" aria-hidden="true">
        TECHNOLOGY CORE
      </div>
      <div className="tech-divider absolute bottom-0 left-0 right-0" aria-hidden="true" />
    </section>
  );
}
