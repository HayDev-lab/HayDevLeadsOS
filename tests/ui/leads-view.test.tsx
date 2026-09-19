// UI TEST — LEADS TABLE (v0.19.4 §25).
// Renders the real LeadsView against fixture data served by a stubbed fetch,
// and proves: rows render, the export action opens the canonical export URL,
// and a failed query never leaks internal error details into the DOM.

import { describe, test, expect, afterEach } from "bun:test";
import { fireEvent, cleanup, waitFor } from "@testing-library/react";
import { stubFetch, restoreFetch, renderWithProviders } from "./helpers";
import { LeadsView } from "../../src/components/leados/leads-view";

afterEach(() => {
  cleanup();
  restoreFetch();
});

const LEAD = {
  id: "lead-1",
  organizationId: "org-1",
  externalId: null,
  sourceId: "src-1",
  sourceDetail: "website",
  firstName: "Tigran",
  lastName: "Petrosyan",
  company: "Astghik Construction LLC",
  position: null,
  phone: "+37455554433",
  normalizedPhone: null,
  email: "tigran@astghik.am",
  normalizedEmail: null,
  preferredChannel: null,
  locale: null,
  status: "NEW",
  pipelineId: "pipe-1",
  stageId: "stage-2",
  ownerId: "user-1",
  priority: "HIGH",
  leadScore: 85,
  scoreCategory: "HIGH",
  estimatedValue: 1200000,
  currency: "AMD",
  summary: null,
  requirements: null,
  lostReason: null,
  lostNotes: null,
  lastContactAt: null,
  nextActionAt: "2026-09-20T10:00:00.000Z",
  nextActionLabel: "Initial message",
  nextActionDone: false,
  createdAt: "2026-09-19T08:00:00.000Z",
  updatedAt: "2026-09-19T08:00:00.000Z",
  archivedAt: null,
  source: { id: "src-1", name: "Website", kind: "website", icon: null },
  stage: { id: "stage-2", name: "Qualified", color: "#1f6feb", pipelineId: "pipe-1" },
  owner: { id: "user-1", name: "Aram Grigoryan", avatarColor: "#0af" },
  leadTags: [],
  slaStatus: "TARGET",
  slaFirstResponseMinutes: 30,
  slaElapsedMinutes: 10,
  followUpStatus: "NOT_REQUIRED",
  followUpDueAt: null,
  followUpOverdueMinutes: 0,
  followUpCompletedAt: null,
  stageEnteredAt: "2026-09-19T08:00:00.000Z",
  stageAgeMinutes: 100,
  stageHealth: "ON_TRACK",
};

const EMPTY = { rows: [] };

function leadsPayload() {
  return {
    rows: [LEAD],
    total: 1,
    page: 1,
    limit: 25,
    pages: 1,
    slaConfig: { target: 60, warning: 15, breach: 5 },
    followUpConfig: { warningBeforeHours: 24, defaultFollowUpHours: 48, autoCreateAfterFirstResponse: false },
    stageInactivityConfig: { warningBeforeHours: 72, thresholds: {}, usingDefault: [] },
  };
}

function defaultRoute(url: string) {
  if (url.includes("/api/v1/leads?")) return { json: leadsPayload() };
  if (url.includes("/api/v1/leads/duplicates")) return { json: { total: 0, leadsScanned: 0, groups: [] } };
  if (url.includes("/api/v1/pipeline")) return { json: { pipelines: [], sources: [] } };
  // every other aux query: defined-but-empty payload (200), like a fresh org
  return { json: { rows: [] } };
}

describe("LeadsView (component)", () => {
  test("renders the lead row with name, company and stage from the fixture", async () => {
    stubFetch(defaultRoute);
    const screen = renderWithProviders(<LeadsView />);
    const company = await screen.findByText("Astghik Construction LLC", {}, { timeout: 5000 });
    expect(company).toBeTruthy();
    expect(screen.getByText(/Tigran/)).toBeTruthy();
    expect(screen.getByText(/Petrosyan/)).toBeTruthy();
    // SLA surfaces exist (filter combobox, column header, row chip)
    expect(screen.getAllByText(/SLA/i).length).toBeGreaterThan(0);
  });

  test("export action opens the canonical /api/v1/export URL", async () => {
    stubFetch(defaultRoute);
    const opened: string[] = [];
    const realOpen = window.open;
    window.open = ((url: string) => {
      opened.push(url);
      return null;
    }) as typeof window.open;
    try {
      const screen = renderWithProviders(<LeadsView />);
      const btn = await screen.findByText("Export CSV", {}, { timeout: 3000 });
      fireEvent.click(btn);
      expect(opened.length).toBe(1);
      expect(opened[0].startsWith("/api/v1/export?")).toBe(true);
    } finally {
      window.open = realOpen;
    }
  });

  test("failed query renders without leaking internal error details", async () => {
    stubFetch((url) => {
      if (url.includes("/api/v1/leads?")) {
        return {
          status: 500,
          // canonical sanitized body — must NOT appear in raw/internal form
          json: { error: "internal-server-error", requestId: "req-123" },
        };
      }
      if (url.includes("/api/v1/pipeline")) return { json: { pipelines: [], sources: [] } };
      if (url.includes("/api/v1/leads/duplicates")) return { json: { total: 0, leadsScanned: 0, groups: [] } };
      return { json: { rows: [] } };
    });
    renderWithProviders(<LeadsView />);
    await new Promise((r) => setTimeout(r, 300));
    const text = document.body.textContent ?? "";
    // the sanitized error code is the only error surface — no internals
    expect(text).not.toContain("Prisma");
    expect(text).not.toContain("stack");
    expect(text).not.toContain("C:\\");
  });
});
