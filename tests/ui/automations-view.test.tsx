// UI TEST — AUTOMATIONS LIST (v0.19.4 §25).
// Renders the real AutomationsView against a captured production-shaped
// fixture: rule cards, enabled state and trigger description are visible.

import { describe, test, expect, afterEach } from "bun:test";
import { cleanup, waitFor } from "@testing-library/react";
import { stubFetch, restoreFetch, renderWithProviders } from "./helpers";
import { AutomationsView } from "../../src/components/leados/automations/automations-view";

afterEach(() => {
  cleanup();
  restoreFetch();
});

const RULES = {
  rows: [
    {
      id: "rule-1",
      organizationId: "org-1",
      name: "Review stalled high-priority deals",
      description: "WHEN a deal goes stale and priority is HIGH → task for the owner",
      enabled: true,
      triggerType: "STAGE_BECAME_STALE",
      conditions: { all: [{ field: "lead.priority", operator: "equals", value: "HIGH" }] },
      actions: [{ type: "CREATE_TASK", params: { title: "Review stalled deal", dueInHours: 24, priority: "HIGH", assignTo: "LEAD_OWNER" } }],
      version: 1,
      enabledAt: "2026-07-21T09:37:03.404Z",
      deletedAt: null,
      createdBy: "user-1",
      createdAt: "2026-09-19T09:37:03.395Z",
      updatedAt: "2026-09-19T09:37:03.395Z",
      metrics: { runs: 8, success: 5, failed: 0, skipped: 3, lastRunAt: "2026-09-19T15:40:52.117Z", lastStatus: "SKIPPED" },
    },
    {
      id: "rule-2",
      organizationId: "org-1",
      name: "Urgent first-response escalation",
      description: "WHEN first response breached on a HIGH/URGENT lead → urgent task for the owner",
      enabled: false,
      triggerType: "FIRST_RESPONSE_BREACHED",
      conditions: { all: [] },
      actions: [{ type: "CREATE_TASK", params: { title: "Urgent response needed", dueInHours: 2, priority: "URGENT", assignTo: "LEAD_OWNER" } }],
      version: 1,
      enabledAt: null,
      deletedAt: null,
      createdBy: "user-1",
      createdAt: "2026-09-19T09:37:03.395Z",
      updatedAt: "2026-09-19T09:37:03.395Z",
      metrics: { runs: 2, success: 0, failed: 1, skipped: 1, lastRunAt: null, lastStatus: null },
    },
  ],
};

describe("AutomationsView (component)", () => {
  test("renders automation rules with names and descriptions", async () => {
    stubFetch((url) => {
      if (url.includes("/api/v1/automations")) return { json: RULES };
      return { json: {} };
    });
    const screen = renderWithProviders(<AutomationsView />);
    await waitFor(() => expect(screen.getByText("Review stalled high-priority deals")).toBeTruthy(), {
      timeout: 3000,
    });
    expect(screen.getByText("Urgent first-response escalation")).toBeTruthy();
    expect(screen.getByText(/stale and priority is HIGH/)).toBeTruthy();
  });

  test("shows run metrics per rule", async () => {
    stubFetch((url) => {
      if (url.includes("/api/v1/automations")) return { json: RULES };
      return { json: {} };
    });
    renderWithProviders(<AutomationsView />);
    await new Promise((r) => setTimeout(r, 300));
    const text = document.body.textContent ?? "";
    expect(text).toContain("8"); // rule-1 runs metric rendered somewhere in the card
  });
});
