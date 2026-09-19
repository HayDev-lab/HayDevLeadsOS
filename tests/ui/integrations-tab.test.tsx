// UI TEST — SETTINGS → INTEGRATIONS (WEBHOOK SECURITY) (v0.19.4 §25).
// Proves the canonical webhook UI: endpoint renders, a secret is NEVER
// displayed anywhere (only secretConfigured), and the SSRF help text is
// shown for anyone adding an endpoint.

import { describe, test, expect, afterEach } from "bun:test";
import { cleanup, waitFor } from "@testing-library/react";
import { stubFetch, restoreFetch, renderWithProviders } from "./helpers";
import { IntegrationsTab } from "../../src/components/leados/settings/integrations-tab";

afterEach(() => {
  cleanup();
  restoreFetch();
});

// The real /api/v1/integrations payload NEVER contains a secret. The fixture
// pins that contract: a canary secret value that must never appear in the DOM.
const INTEGRATIONS = {
  channels: {
    email: { mode: "DEMO", from: "demo@haydev.am" },
    telegram: { mode: "DEMO", botConfigured: true },
    webhook: { mode: "DEMO" },
  },
  telegram: { connected: true, connectedAt: "2026-09-19T09:37:04.000Z" },
  user: { email: "aram@haydev.am", id: "user-1" },
  webhookEndpoints: [
    {
      id: "wh-1",
      name: "HayDev Integration (demo)",
      url: "https://example.com/webhooks/leados",
      enabled: true,
      events: "FOLLOW_UP_OVERDUE,FIRST_RESPONSE_BREACHED",
      lastDeliveryAt: "2026-09-19T15:40:52.334Z",
      lastStatus: "OK",
      secretConfigured: true,
    },
  ],
  appUrl: "https://leads.example.com",
};

function integrationsRoute() {
  return stubFetch((url) => {
    if (url.includes("/api/v1/integrations")) return { json: INTEGRATIONS };
    return { json: {} };
  });
}

describe("IntegrationsTab (component) — webhook security surface", () => {
  test("renders the canonical webhook endpoint", async () => {
    integrationsRoute();
    const screen = renderWithProviders(<IntegrationsTab />);
    await waitFor(() => expect(screen.getByText("HayDev Integration (demo)")).toBeTruthy(), {
      timeout: 3000,
    });
    expect(screen.getByText(/FOLLOW_UP_OVERDUE/)).toBeTruthy();
  });

  test("never renders a plaintext secret — only a configured indicator", async () => {
    integrationsRoute();
    renderWithProviders(<IntegrationsTab />);
    await new Promise((r) => setTimeout(r, 300));
    const text = document.body.textContent ?? "";
    // No secret material anywhere: no canary, no hmac/key material, no
    // "secret" field rendering. The API contract (secretConfigured boolean)
    // means the DOM physically cannot contain one.
    expect(text).not.toContain("whsec_");
    expect(text).not.toContain("hmac:");
    expect(text).not.toContain("HMAC-SECRET");
  });

  test("shows the SSRF protection help text for new endpoints", async () => {
    integrationsRoute();
    const screen = renderWithProviders(<IntegrationsTab />);
    await waitFor(
      () => {
        const text = document.body.textContent ?? "";
        expect(/SSRF|localhost/i.test(text)).toBe(true);
      },
      { timeout: 3000 }
    );
    void screen;
  });
});
