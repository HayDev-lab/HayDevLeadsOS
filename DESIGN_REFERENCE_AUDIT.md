# DESIGN REFERENCE AUDIT — HayDev premium dark / glass / WebGL language

Reference: `https://t1dv279js550-d.space-z.ai` (HayDev marketing landing).
Method: live DOM inspection — full `:root` custom-property dump, computed
styles of header / h1 / h2 / CTA / mono labels, canvas probe, full-page
screenshot at 1600×1000. Values below are MEASURED, not guessed — the
fallback palette from the brief was not needed except for the cyan accent
(the reference uses lime as primary; cyan appears in the 3D scene and charts).

## 1. Color system (measured from reference `:root`)

| Token (reference) | Value | Role |
|---|---|---|
| `--background` | `#0b100e` | page base (near-black, green undertone) |
| body painted bg | `rgb(8,10,11)` | actual rendered base layer |
| `--foreground` | `#e4efe4` | primary text |
| `--card` | `#111815` | card surface |
| `--popover` | `#0f1512` | dropdown/popover surface |
| `--muted` | `#141a16` | muted surface |
| `--muted-foreground` | `#9fae9f` | secondary text |
| `--primary` | `#c5f563` | **lime** accent (buttons, links, rings) |
| `--primary-foreground` | `#10180c` | text on lime |
| `--accent` | `#1a241d` | accent surface |
| `--secondary` | `#161d19` | secondary surface |
| `--border` | `#28352c` | solid border |
| `--input` | `#33413a` | input border |
| `--ring` | `#c5f563` | focus ring (lime) |
| `--glass-edge` | `#d5faa69e` | lime-tinted glass edge |
| chart series | `#c5f563 #8fd7a0 #e3c797 #8fd7d2 #b3a7e8` | chart palette (cyan = `#8fd7d2`) |
| hero secondary text | `rgb(158,189,168)` | mono HUD labels |

Brief's cyan `#37DDEB` / lime `#D9FF57` are NOT used literally; the shipped
system is close to but distinct from the fallback (lime `#c5f563`, cyan
appears in charts and the WebGL scene lines). **Decision: follow the
measured reference** — lime primary, cyan secondary/chart accent — because
§2 requires keeping HayDev branding and this IS the HayDev visual language.

## 2. Typography (measured)

- Headings + body: system sans stack (renders like neutral grotesk);
  our build maps this to **Geist Sans** (already self-hosted) — same
  geometric-neutral role, no new license.
- Technical labels: `ui-monospace, SFMono-Regular, Consolas, monospace`,
  12px, letter-spacing **1.3px**, uppercase, color `rgb(158,189,168)`.
- H1: **73.44px @1600w** (≈ clamp(44px, 4.6vw, 84px)), weight **500**,
  line-height 1.1, letter-spacing **-2.8px** (≈ -0.038em).
- H2: 49px, weight 500, letter-spacing -2px (≈ -0.04em).
- Body: 16px / 24px line-height. Buttons 14px / 600.
- Two-tone headings: first segment white (`#e4efe4`), continuation lime.

## 3. Glass & surfaces (measured)

- Page header: `rgba(8,10,11,.85)` + `border-bottom: 1px solid
  rgba(205,239,229,.1)`; sticky; height 88px. No backdrop-filter — the
  reference achieves "glass" with translucent fills over dark bg; we may add
  restrained `backdrop-filter: blur(14–18px)` for our app shell.
- Primary CTA: bg `rgba(29,46,23,.9)`, border `1px solid
  rgba(213,250,166,.62)`, radius **12px**, padding **13px 24px**,
  box-shadow: inset top highlight `rgba(249,255,230,.62) 0 1px 0`,
  inset bottom `rgba(188,240,121,.14) 0 -1px 0`, drop `rgba(15,28,9,.98)
  0 3px 0` + `rgba(0,0,0,.3) 0 10px 24px` + lime glow
  `rgba(180,236,104,.07) 0 0 22px`. Transition **0.18s** on
  color/background/border/box-shadow/transform.
- Nav search chip: dark pill, 1px border, mono `Ctrl K` hint.
- Secondary link-button: text + arrow, no fill.

## 4. Layout (measured + observed)

- Container ~1200–1280px, generous hero top padding; sticky top nav.
- Hero: text LEFT, **WebGL core RIGHT** (canvas ~560px square), HUD labels
  above the scene (`HAYDEV TECHNOLOGY CORE`, `10 / ПОДКЛЮЧЕНО`).
- Right-edge vertical dot navigation for sections.
- Section index labels pattern: `HAYDEV / SOFTWARE · AI · DIGITAL PRODUCTS`.
- Scene state switcher under the core: `ЯДРО / РАЗРАБОТКА / АВТОМАТИЗАЦИЯ /
  ПРОДУКТЫ` + `←/→` hint.

## 5. WebGL scene (observed from screenshot + DOM)

- Dark wireframe sphere (cyan mesh lines) at center.
- Two orbit rings: outer segmented lime ring, inner cyan arc ring,
  slightly tilted; small satellite dots (lime/cyan) on orbits.
- Tiny ambient particles; soft dark halo behind the sphere; no bloom.
- Extremely slow rotation; state buttons morph the scene.
- Implemented in our build as an ORIGINAL procedural composition
  (no assets copied): wireframe icosphere + tilted torus rings + points,
  cyan/lime lines only.

## 6. Motion (measured/observed)

- Buttons/links: 0.18s ease on color/bg/border/shadow/transform.
- Scene: continuous slow rotation; hover states subtle.
- No bounce/overshoot anywhere; transitions are short and restrained.
- Our system: `150–220ms` hovers, `350–600ms` entrances,
  easing `cubic-bezier(.22,1,.36,1)`, `prefers-reduced-motion` kills
  parallax/decorative animation.

## 7. Application mapping (LeadOS = dashboard product → §30 calm version)

- Dark theme becomes the DEFAULT for the app shell (next-themes), light
  theme kept functional.
- Dashboard overview gets: AmbientBackground (layered radial gradients +
  fine grid), TechnologyCore3D hero panel with HUD labels and scene-state
  buttons; working pages (leads/tables/forms) get calm surfaces: near-black
  base, glass cards, thin borders, lime accents ≤5–10% of surface.
- Tables: dark, thin separators, sticky header, subtle hover, status pills
  with alpha fills. Charts: lime primary series, cyan secondary, muted gray.
