// UI TEST INFRASTRUCTURE (v0.19.4) — happy-dom + @testing-library/react.
//
// The component suites render REAL view components and drive them through
// REAL react-query data fetching, with global fetch stubbed by a URL router
// serving captured production-shaped fixtures. No component internals are
// mocked — only the network boundary.

import { GlobalRegistrator } from "@happy-dom/global-registrator";

// bun test runs every file in one process; register the DOM exactly once.
if (!(globalThis as Record<string, unknown>).window) {
  GlobalRegistrator.register();
}

import { render, type RenderOptions } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleProvider } from "../../src/lib/leados/locale";
import type { ReactElement, ReactNode } from "react";

/** One route table per test file; see stubFetch(). */
export type FetchRoute = (url: string, init: RequestInit | undefined) => { json: unknown; status?: number } | undefined;

let activeRoute: FetchRoute | null = null;

/** Install a global fetch that answers from the given route table. */
export function stubFetch(route: FetchRoute): void {
  activeRoute = route;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const matched = activeRoute?.(url, init);
    if (!matched) {
      return new Response(JSON.stringify({ error: "no-fixture-for-url", url }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify(matched.json), {
      status: matched.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
}

export function restoreFetch(): void {
  activeRoute = null;
}

/** Render a view inside the same provider stack the app uses. */
export function renderWithProviders(ui: ReactElement, options?: Omit<RenderOptions, "wrapper">) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <LocaleProvider initialLocale="en">{children}</LocaleProvider>
      </QueryClientProvider>
    );
  }
  return render(ui, { wrapper: Wrapper, ...options });
}

/** Wait until react-query settles and RTL flushes. */
export async function settle(ms = 250): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}
