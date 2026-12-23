---
name: ZenQua
description: Calm Water Intelligence — editorial, WCAG 2.2 AA-verified household water conservation design system for Web (Next.js) and Mobile (Flutter iOS/Android).
colors:
  brand-primary: "#0F766E"
  brand-primary-hover: "#0B5D57"
  brand-deep: "#123B3A"
  brand-primary-soft: "#E1F2F0"
  surface-canvas: "#F5F8F6"
  surface-elevated: "#FFFFFF"
  surface-subtle: "#EBF2EE"
  surface-sidebar: "#EDF3F0"
  text-primary: "#142321"
  text-secondary: "#4B5C58"
  text-muted: "#556662"
  text-inverse: "#FFFFFF"
  border-subtle: "#D4DFDA"
  border-strong: "#7A8C87"
  status-success-fg: "#116B49"
  status-success-bg: "#E6F4EE"
  status-success-border: "#1A7F58"
  status-warning-fg: "#8A560B"
  status-warning-bg: "#FDF3E1"
  status-warning-border: "#A66A12"
  status-danger-fg: "#B33630"
  status-danger-bg: "#FCEBEA"
  status-danger-border: "#C2413B"
  status-info-fg: "#1F5693"
  status-info-bg: "#E8F1FA"
  status-info-border: "#2563A6"
  status-neutral-fg: "#475753"
  status-neutral-bg: "#E9EFEC"
  status-neutral-border: "#72847F"
  chart-measured: "#0F766E"
  chart-estimated: "#3B6E8C"
  chart-submeter: "#5C6B73"
  chart-target: "#123B3A"
  underwater-shallow: "#22A3D4"
  underwater-midwater: "#1A85BC"
  underwater-seabed: "#13699E"
  underwater-ink-primary: "#062433"
  underwater-ink-secondary: "#0F384A"
  underwater-cta-primary: "#0C4B5C"
  underwater-cta-primary-hover: "#083947"
  underwater-focus-ring: "#073042"
  glass-uw-nav: "rgba(242, 251, 255, 0.62)"
  glass-uw-hero: "rgba(242, 251, 255, 0.58)"
  glass-uw-status: "rgba(242, 251, 255, 0.64)"
  glass-uw-btn: "rgba(255, 255, 255, 0.66)"
  glass-uw-fallback: "#F2FBFF"
  glass-light-surface: "rgba(255, 255, 255, 0.78)"
typography:
  display:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  kpi:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  body-input:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  body-compact:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.01em"
  caption:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.02em"
  mono:
    fontFamily: "ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "10px"
  lg: "14px"
  fab: "16px"
  xl: "20px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.brand-primary}"
    textColor: "{colors.text-inverse}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.brand-primary-hover}"
    textColor: "{colors.text-inverse}"
  button-secondary:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.brand-deep}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
    height: "44px"
  card-default:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: "20px"
  input-default:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.text-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
    height: "44px"
  badge-warning:
    backgroundColor: "{colors.status-warning-bg}"
    textColor: "{colors.status-warning-fg}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  badge-info:
    backgroundColor: "{colors.status-info-bg}"
    textColor: "{colors.status-info-fg}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: ZenQua

> **Interim Token Source of Truth (Phase 1):** [`docs/design/tokens.json`](docs/design/tokens.json) (planned migration to `packages/design-tokens` in Phase 2). Re-run `/impeccable document` in Scan mode after Phase 4 web implementation to synchronize live component snapshots.

## Overview

**Creative North Star: "The Calm Hydrological Ledger"**

ZenQua is designed like a precision residential water instrument paired with an editorial household ledger. Standing beside a sunlit home meter on a phone or reviewing monthly household water use on a laptop, the interface replaces noisy utility clutter with quiet mineral surfaces, crisp tabular numerals, calibrated target waterlines, and candid data-sufficiency disclosures. Design ambition in ZenQua shows up as precision, legibility, and zero visual dishonesty rather than decorative water-ripple shaders or SaaS hype.

Surface modes govern visual intensity across ZenQua's 18 screens (`DEC-024` Approved Option A):
- **Persuade & Entry (Screen 1 Public Landing & Screens 2–4 Auth):** Full-screen photorealistic underwater atmosphere (`100vw x 100vh`) calibrated to `underwater.avif` via a single-pass raw WebGL2 GLSL fragment shader (**`<= 8 KB` gzipped** budget; measured **`7.62 KB` gzipped**, zero Three.js/R3F per `DEC-024` amended) on Web and Flutter native `FragmentProgram` on Mobile — featuring glossy Snell-refracted ocean surface waves above, sunlit tropical cerulean midwater + feathered diagonal volumetric god rays, receding coral-sand seabed with Beer-Lambert absorption and domain-warped Voronoi caustic filaments + RGB chromatic dispersion below, and interactive pointer/touch refraction ripples, paired with **luminous light Apple HIG Liquid Glass** on floating navigation bars, menus, and buttons.
- **Operate (Screens 5–17: Onboarding, Dashboard, Meter Logging, Analytics/Reports, Alerts, Recommendations, Tirta AI, Settings):** Preserves 100% of ZenQua's daylight-first **Calm Hydrological Ledger** — solid pure-white data cards, charts, tables, and forms with guaranteed WCAG 2.2 AA contrast and zero background shader loops — carrying water-theme continuity strictly through **Liquid Glass on the floating Navigation & Control layer** (top sticky bar, floating pills, iOS Cupertino translucent tab bar) and a quiet static depth accent.
- **Read (Screen 18: Help, Methodology & Privacy):** Comfortable 65–68ch daylight prose with solid surfaces and calm wayfinding.

Visual & Green Computing rejections confirmed against [`docs/design/REFERENCES.md`](docs/design/REFERENCES.md) and `DEC-024`: no `three` / `@react-three/fiber` ~180–200 KB bundles, no multi-pass FBO 60 FPS water physics behind data tables, no looping hero videos, **no Liquid Glass on content cards/tables/charts** (per official Apple HIG), no neon/indigo AI clichés, no fake daily charts from sparse readings, and no compressed desktop layouts ported onto mobile.

**Key Characteristics:**
- Mode-scoped photorealistic underwater immersion on Landing/Auth (`<= 30 FPS`, `dpr <= 1.5`, auto-pause off-screen/hidden tab, and instant **"Hemat Baterai"** zero-GPU toggle).
- Luminous light Apple HIG-compliant Liquid Glass strictly on floating Navigation & Control chrome (`backdrop-filter: blur(22px) saturate(185%)` + crisp specular rim + automatic solid `#F2FBFF` fallback under `prefers-reduced-transparency` and `Hemat Baterai`).
- Daylight-first mineral-mist canvas (`surface-canvas`) paired with solid pure elevated ledger cards (`surface-elevated`) and 1px hairline structure (`border-subtle`) across all Operate screens.
- Strictly WCAG 2.2 AA/AAA verified text and UI contrast across all base, sidebar, tinted badge, luminous underwater Liquid Glass (`5.78:1`–`16.06:1` across darkest wave trough `#0D558B` to pure `#FFFFFF` caustic peak, `28/28` checks), and daylight Liquid Glass (`>= 5.30:1`–`15.98:1`) pairings (zero failing pairs).
- Explicit visual grammar separating **`Catatan Langsung`** (solid teal marks) from **`Perkiraan Harian`** (diagonal-hatched steel-blue marks + dashed projection) and `Target harian` (deep pine horizontal dashed waterline), strictly following the single glossary in [`docs/design/UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md).
- Native mobile architecture: Apple HIG (`DEC-008`) on iOS and Material Design 3 on Android, mapped from the same semantic token layer, with zero external webfont downloads.

## Colors

A restrained daylight mineral-teal palette anchored by deep estuarine ink, mist-tinted neutrals, and WCAG 2.2 AA-hardened semantic status triads (foreground text/icon, tinted fill, and 3:1+ border stroke). All token hex values live normatively in the frontmatter above and in [`docs/design/tokens.json`](docs/design/tokens.json).

### Primary
- **Estuarine Teal** (`brand-primary`): Primary actions (`Catat Meteran`, `Simpan`), active navigation indicators, keyboard focus rings, and solid measured consumption bars (`5.12:1` on `surface-canvas`, `5.47:1` on `surface-elevated`, `5.47:1` with `text-inverse`).
- **Deep Estuarine Teal** (`brand-primary-hover`): Hover and pressed interactive states on primary controls (`7.73:1` with `text-inverse`).
- **Abyssal Pine** (`brand-deep`): Brand anchor, prominent editorial headlines, secondary button text, and the horizontal dashed household daily target waterline (`11.47:1` on `surface-canvas`, `12.26:1` on `surface-elevated`).
- **Shallow Mist Tint** (`brand-primary-soft`): Selected navigation pill background, active filter chip fill, and quiet highlight containers (`brand-primary` text achieves `4.73:1` on this tint).

### Secondary
- **Status Success Triad** (`status-success-fg` / `status-success-bg` / `status-success-border`): On-target daily usage, valid readings, and `READY` per-meter baseline status. Revised from starter `#16845B` (which failed AA on `surface-canvas` at `4.38:1` and on tinted badges at `4.13:1`) to deeper botanical jade (`6.09:1` on canvas, `6.52:1` on white, `5.75:1` on tint).
- **Status Warning Triad** (`status-warning-fg` / `status-warning-bg` / `status-warning-border`): Unusual usage / possible anomaly (`pemakaian tidak biasa / kemungkinan anomali`), `RESET_PENDING`, `LOW_CONFIDENCE` forecast, and `[DEMO MODE — Email Not Sent]` notices. Revised from starter `#B7791F` (which failed AA text on every light surface: `3.40:1` canvas, `3.64:1` white, `3.31:1` tint) to deep mineral ochre (`5.75:1` on canvas, `6.15:1` on white, `5.59:1` on tint).
- **Status Danger Triad** (`status-danger-fg` / `status-danger-bg` / `status-danger-border`): High-severity anomaly highlight, form validation errors, and destructive confirmations (remove member, deactivate meter). Deepened from starter `#C2413B` (which failed on tinted badge fill at `4.43:1`) to terracotta-crimson (`5.63:1` canvas, `6.02:1` white, `5.22:1` tint), retaining `#C2413B` for non-text border strokes (`4.77:1` / `5.11:1`).
- **Status Info Triad** (`status-info-fg` / `status-info-bg` / `status-info-border`): **`Perkiraan Harian`** markers, methodology callouts, and Tirta AI fallback/limit notices (`6.99:1` canvas, `7.47:1` white, `6.54:1` tint).
- **Data Visualization Secondary Series** (`chart-estimated` steel blue with diagonal hatch for estimates/forecasts at `5.53:1` on white; `chart-submeter` slate for non-aggregated sub-meters at `5.52:1` on white).

### Neutral
- **Mineral Mist Canvas** (`surface-canvas`): Primary application background.
- **Pure Ledger Paper** (`surface-elevated`): Elevated cards, report tables, sheets, and form controls.
- **Tinted Panel Neutral** (`surface-subtle`) & **Sidebar Mineral Neutral** (`surface-sidebar`): Secondary structural layer separating web navigation rails, table headers, and grouped panels from active content cards.
- **Deep Slate Ink** (`text-primary`): Headlines, primary body prose, and numeric KPIs (`15.20:1` canvas, `16.25:1` white).
- **Forest Charcoal** (`text-secondary`) & **Muted Sage** (`text-muted`): Revised from starter `#61716D` (`4.51:1` razor-thin on `surface-subtle`) to guarantee `>= 6.22:1` (`text-secondary`) and `>= 5.33:1` (`text-muted`) across every light surface including sidebars and tinted containers.
- **Hairline Mineral Stroke** (`border-subtle`) & **Control Outline** (`border-strong`): Subtle dividers vs. interactive input boundaries (`3.54:1` on white, `3.31:1` on canvas — WCAG 1.4.11 non-text AA pass).
- **Status Neutral Triad** (`status-neutral-fg` / `status-neutral-bg` / `status-neutral-border`): **`Pola normal: X dari 7 catatan`** progress pills, **`Perkiraan Belum Tersedia`** state, inactive meters, and **`Meteran Tambahan`** badges (`6.54:1` on tint).

### Underwater Atmosphere & Liquid Glass (`DEC-024` Second Amendment — Unified Cross-Platform `1A + 2A`)
- **Photorealistic Sunlit Ocean Canvas** (`underwater-shallow` -> `underwater-midwater` -> `underwater-seabed`, calibrated to user reference `underwater.avif`): Both Web (`apps/web` WebGL2 `5.96 KB` gz) and Mobile (`apps/mobile` native Impeller/Skia `FragmentProgram` `3.30 KB` gz) mount one persistent root-level underwater backdrop spanning all routes continuously without route-change shader recompilation. Single-pass GLSL renders analytical 3-octave value-noise (`noised`) ocean surface swells (liquid-mercury sky arcs adjacent to deep-cobalt total-internal-reflection troughs), luminous cerulean midwater with diagonal volumetric god rays, a receding coral-sand seabed with Beer-Lambert absorption and a single `3×3` domain-warped Voronoi caustic pass + organic ridge filaments + foreground RGB dispersion, plus interactive pointer/touch refraction ripples at native VSync (`0` `setState` widget rebuilds on Flutter; adaptive DPR `<= 1.0` mobile / `<= 1.5` desktop + `0.72×` thermal step-down on Web) with automatic pause (`visibilitychange` / `WidgetsBindingObserver` / `prefers-reduced-motion` / `MediaQuery.disableAnimations` / `Hemat Baterai`) and `@media print` suppression.
- **Luminous Light Underwater Liquid Glass** (`glass-uw-nav` `alpha 0.62`, `glass-uw-hero` `alpha 0.58`, `glass-uw-status` `alpha 0.64`, hairline glass button `.glass-uw-btn`, solid fallback `glass-uw-fallback` `#F2FBFF`): Translucent frosted crystal glass lets the bright ocean shine behind Landing/Welcome & Auth chrome while pairing deep-ocean ink (`underwater-ink-primary` `#062433` and `underwater-ink-secondary` `#0F384A`) and calm deep-ocean primary CTAs (`underwater-cta-primary` `#0C4B5C` with `#FFFFFF` text at `9.65:1`).
- **Daylight Operate Glass Chrome & Solid Data Cards** (`glass-light`, frosted `.app-sidebar` & `.page-header` on Web; translucent AppBar/`CupertinoTabBar`/`NavigationBar`/`NavigationRail` & `OceanSectionHeader` on Mobile; solid `surface-elevated` fallback): Translucent navigation/header chrome frames the continuous ocean backdrop on Operate routes, while all data `Card` panels, charts, tables, and meter-reading forms stay 100% solid `surface-elevated` WCAG 2.2 AA and drop translucency cleanly under `prefers-reduced-transparency`, high contrast, or **"Hemat Baterai"**.
- **Plain-Language UX Copy Contract:** All UI strings follow [`docs/design/UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md) — zero developer/backend/HTTP/statistical jargon inside end-user screens.

### Named Rules
- **The Non-Color Status Rule.** No color ever carries meaning alone. Every semantic status badge, banner, or chart highlight pairs its color with an explicit Bahasa Indonesia text label and a distinct shape, icon, or line pattern (solid vs. hatched vs. dashed).
- **The Liquid Glass Navigation-Only Rule (`DEC-024` & Apple HIG).** Liquid Glass belongs exclusively to the floating Navigation & Control layer (top bars, floating menus, action pills, buttons). Content cards, charts, tables, and meter-reading forms stay 100% solid `surface-elevated` and automatically drop blur under `prefers-reduced-transparency` or **"Hemat Baterai"**.
- **The Restrained Accent Rule.** `brand-primary` occupies `<= 15%` of any Operate screen, reserved strictly for primary actions, active navigation, focus rings, and measured consumption marks — never decorative card backgrounds.
- **The Future-Theme Slot Rule (`DEC-022` Approved Option A).** Light theme only ships in MVP; components reference semantic token names (`surface-canvas`, `text-primary`, `status-warning-fg`), never raw hex literals, so post-MVP dark mode can map one new theme table without touching screen layouts.

## Typography

**Display Font:** Native OS UI Sans Stack (`system-ui`, `-apple-system`, `Segoe UI`, `Roboto`, `Noto Sans`)  
**Body Font:** Native OS UI Sans Stack (Web) · SF Pro Dynamic Type (iOS) · Roboto `sp` scale (Android)  
**Label/Mono Font:** Native OS Monospace Stack (`ui-monospace`, `Cascadia Mono`, `SFMono-Regular`, `Consolas`) for invite codes, request IDs, and audit timestamps only.

**Character:** Disciplined, zero-latency system typography chosen intentionally for Operate clarity and Green Computing restraint (0 KB external webfont downloads, zero FOIT/CLS). Hierarchy is driven by crisp weight separation, controlled step ratios, and mandatory tabular numerals rather than ornamental display serifs.

### Hierarchy
- **Display** (`700`, `2rem` / `32px`, line-height `1.2`, tracking `-0.02em`): Public Landing (Screen 1) hero headline only.
- **KPI Numeral** (`700`, `1.75rem` / `28px`, line-height `1.15`, `tabular-nums`): Primary dashboard metrics (`412 L/hari`, `12.450 L`), always paired inline with its explicit unit (`L`, `m³`, `L/hari`).
- **Headline** (`600`, `1.375rem` / `22px`, line-height `1.3`): One `<h1>` screen title per page (collapsing Large Title on iOS top-level tabs).
- **Title** (`600`, `1.0625rem` / `17px`, line-height `1.35`): Card titles, section headings (`<h2>`), and modal sheet headers.
- **Body** (`400`, `0.9375rem` / `15px` web; `16px` inside mobile web inputs to prevent iOS Safari zoom; `17pt` iOS `.body`; `15sp` Android `bodyLarge`, line-height `1.55`, max-width `68ch`): Explanations, Tirta AI answers, methodology prose, and empty-state guidance.
- **Label** (`600`, `0.8125rem` / `13px`, line-height `1.3`, tracking `0.01em`): Form labels, buttons, navigation items, status badges, and inline chart annotations.
- **Caption** (`500`, `0.75rem` / `12px` floor — never smaller on Web; `11pt` floor iOS; `12sp` floor Android): Timestamps, chart axis ticks, and synthetic/data-freshness footnotes.

### Named Rules
- **The Tabular Ledger Rule.** Every meter reading, consumption delta, liter total, percentage, date, and table column MUST use `font-variant-numeric: tabular-nums lining-nums` so numbers align cleanly and never shift horizontally during state updates.
- **The Unit-Coupled Number Rule.** Never render a bare consumption number without its explicit unit (`L`, `L/hari`, `m³`) and, when derived from multi-day intervals, its **`Catatan Langsung`** or **`Perkiraan Harian`** qualification.

## Layout

ZenQua uses a calm, predictable structural grid rather than fluid marketing gymnastics. All spacing follows a strict `4px` base unit (`4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64px`).

- **Web Desktop (`>= 1024px`, tested up to `1440px`):** Fixed `248px` left sidebar (`surface-sidebar`, separated by a `1px` `border-subtle` hairline) + main scrollable content workspace (`max-width: 1120px`, `24px–32px` page padding). Top header holds household selector, screen title, freshness timestamp, and the single primary action (`Catat Meteran`). Dashboard uses an intentional asymmetric 12-column grid (8-column primary usage & target chart + 4-column target/forecast/anomaly status stack — never an undifferentiated wall of equal cards).
- **Web Tablet (`768px–1023px`) & Mobile Web (`320px–767px`):** Collapsible sidebar drawer triggered by an accessible labeled menu button + compact sticky top bar; grids collapse cleanly to 2 columns (`768px`) and single column (`320px–639px`) with zero horizontal overflow; tables switch to stacked key-value ledger rows below `640px`.
- **iOS Native (Flutter — Apple HIG):** 5-tab Cupertino bottom tab bar (`Ringkasan`, `Meteran`, `Analitik`, `Tirta AI`, `Lainnya`), native `CupertinoNavigationBar` with collapsing Large Titles on top-level tabs, modal sheets for Add Reading/Meter, inset grouped list sections for Settings/Profile, strict safe-area insets (`notch`, `Dynamic Island`, `home indicator`), and minimum `44x44 pt` hit targets.
- **Android Native (Flutter — Material Design 3):** Compact bottom `NavigationBar` (5 destinations, upgrading to `NavigationRail` on expanded/tablet width `>= 600dp`), top app bar with screen context, one contextual `FloatingActionButton` (`Catat Meteran`) on primary tracking screens, `ModalBottomSheet` with `48dp` drag handle, predictive system Back support, edge-to-edge window + IME insets, and minimum `48x48 dp` hit targets with `8dp` separation.

## Elevation & Depth

ZenQua uses **flat-by-default tonal layering** inspired by architectural ledgers (`REF-05`, `REF-07`): `surface-canvas` establishes the ground plane, `surface-sidebar` / `surface-subtle` frame persistent chrome and grouped table headers, and `surface-elevated` cards sit flush with a crisp `1px` `border-subtle` hairline rather than heavy drop shadows. Diffuse elevation appears exclusively when an element truly floats above the plane (dropdown popovers, confirmation dialogs, sticky headers, and mobile bottom sheets).

- **Resting Card Elevation:** Subtle hairline border (`1px solid border-subtle`) plus optional whisper shadow (`0 1px 2px rgba(20, 35, 33, 0.05)`) — never heavy dark shadows.
- **Floating Overlays, Liquid Glass Chrome & Modals:** `0 8px 24px rgba(18, 59, 58, 0.10), 0 2px 6px rgba(20, 35, 33, 0.06)` over `scrim` (`rgba(20, 35, 33, 0.44)`). Floating Liquid Glass controls pair `backdrop-filter: blur(14px–22px) saturate(140%–185%)` with a crisp specular inset top highlight (`inset 0 1.5px 0 rgba(255, 255, 255, 0.92)` on underwater luminous glass; `inset 0 1px 0 rgba(255, 255, 255, 0.48)` on daylight glass), collapsing to solid opacity with zero backdrop blur under `@media (prefers-reduced-transparency: reduce)` or **"Hemat Baterai"**.
- **Mobile Bottom Sheets:** `0 -4px 20px rgba(18, 59, 58, 0.12)` (iOS uses native Cupertino translucent/Liquid Glass system bars & detents respecting Reduce Transparency; Android uses Material 3 tonal surface elevation without heavy per-card `BackdropFilter`).

### Named Rules
- **The Flat-By-Default Rule.** Content cards stay flat at rest. Elevation is earned only by layering or floating interruption (modals, popovers, bottom sheets) — never stacked shadow-on-shadow inside cards.

## Shapes

Corner geometry follows a disciplined hierarchy so nested elements stay optically concentric and immediately readable:
- **Chart Bars & Code Chips (`xs`, `4px`):** Rounded top-only corners (`4px 4px 0 0`) on vertical usage bars (`REF-08` HIG Charts).
- **Form Inputs & Selects (`sm`, `6px`):** Crisp rectangular input fields communicating precision entry.
- **Buttons, Inline Banners & List Tiles (`md`, `10px`):** Approachable interactive controls without pillowy over-rounding.
- **Primary Cards, Report Panels & Chat Bubbles (`lg`, `14px`):** Quiet container framing for metrics, charts, and Tirta AI messages.
- **Dialogs & Bottom Sheets (`xl`, `20px`):** Top-only `20px` radius on mobile sheets; full `20px` radius on modal dialogs.
- **Status Badges, Filter Chips & Progress Tracks (`pill`, `9999px`):** Instant visual distinction between metadata pills and action buttons.

## Components

Every interactive component specifies default, hover, keyboard `:focus-visible` (`2px solid border-focus` + `2px` offset), active, disabled, loading (skeleton preferred over centered spinner), and error states. Motion is restricted to `120–240ms` (`cubic-bezier(0.2, 0, 0, 1)`) for state transitions only, collapsing to `0ms` / instant crossfade under `prefers-reduced-motion`.

### Buttons
- **Shape:** Gently rounded (`md`, `10px`), minimum `44px` height on Web (`44pt` iOS / `48dp` Android).
- **Primary (`button-primary`):** Filled `brand-primary` with `text-inverse` label (`5.47:1`), darkening to `brand-primary-hover` (`7.73:1`) on hover. One primary button per viewport/dialog.
- **Secondary (`button-secondary`):** `surface-elevated` background, `1px` `border-strong` stroke, `brand-deep` text.
- **Destructive:** `status-danger-fg` fill with `text-inverse` (`6.02:1`), always gated behind a plain-language confirmation dialog.
- **Ghost / Text:** Transparent resting surface, `brand-primary` label, `brand-primary-soft` hover fill.

### Chips & Status Badges
- **Style:** Pill silhouette (`pill`, `9999px`), `4px 10px` padding, `1px` semantic border (`status-*-border`), tinted background (`status-*-bg`), AA+ foreground text (`status-*-fg`), plus leading geometric icon/dot.
- **Required Semantic Variants (per single glossary in [`UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md)):** **`Catatan Langsung`** (primary-soft / brand-primary), **`Perkiraan Harian`** (info), **`Sesuai Target`** (success), **`Pemakaian tidak biasa (kemungkinan anomali)`** (warning or danger), **`Pola normal: X dari 7 catatan`** (neutral), **`Perlu Konfirmasi Meteran`** (warning), **`[DEMO MODE — Email Not Sent]`** (warning), **`Saran praktis (tanpa AI)`** (info).

### Cards / Containers
- **Corner Style:** `lg` (`14px`) on desktop/mobile; `surface-elevated` background over `surface-canvas`; `1px solid border-subtle` stroke; `20px` internal padding (`16px` on compact mobile `< 640px`).
- **Printable Report Variant (Screen 11):** Collapses background tints and removes navigation chrome under `@media print` so households and UAS reviewers can print or save clean A4 PDF reports directly from the browser.

### Inputs / Fields
- **Style:** `surface-elevated` fill, `1px solid border-strong` outline (`3.54:1` AA non-text), `sm` (`6px`) radius, `44px` minimum height, persistent visible `<label>` above field (never placeholder-only).
- **Meter Reading Composite Field:** Large `tabular-nums` decimal input paired with a non-ambiguous locked/selectable unit suffix (`m³` or `L`) and live read-only canonical conversion helper below (`= 142.500 L`, plus previous valid reading reference `"Catatan terakhir: 141,200 m³ pada 5 Des"` so the user never relies on working memory).
- **Focus / Error:** Focus upgrades border to `2px solid brand-primary` + focus ring; error applies `2px solid status-danger-border`, `status-danger-bg` subtle wash, and inline Bahasa Indonesia recovery message linked via `aria-describedby`.

### Navigation
- **Web:** Persistent left sidebar (`surface-sidebar`) with labeled icons (never icon-only), active item highlighted via `brand-primary-soft` fill + full `1px` `brand-primary` subtle outline + bold `brand-deep` text; collapses into slide-over drawer `< 1024px`.
- **Mobile:** Native iOS Cupertino Tab Bar vs. Android Material 3 NavigationBar/Rail as specified in Layout and tracked in [`docs/platform-parity.md`](docs/platform-parity.md).

### Signature Component: Hydrological Usage Chart & Target Waterline
Combines `REF-04`, `REF-06`, `REF-07`, and `REF-08` into lightweight inline SVG (Web) / custom canvas-free vector bars (Flutter):
- Slim rounded-top vertical bars (`4px` top radius): **solid `chart-measured`** for direct measured intervals, **diagonal-hatched `chart-estimated`** for multi-day averaged/estimated spans and dashed future forecast extension.
- **Horizontal dashed `chart-target` waterline** (`stroke-dasharray="6 4"`) spanning the full plot with an inline callout pill (`Target: 450 L/hari`) anchored in clear headroom above the baseline bars — zero bar collision and zero detached-legend eye ping-pong.
- Sparse right-aligned Y-axis ticks (`0`, `250`, `500`, `750 L`), weekly hairline markers, highlighted `chart-anomaly` ring + inline annotation when an interval exceeds per-meter baseline, and a synchronized screen-reader accessible data summary table/toggle.

### Signature Component: Per-Meter Pattern Readiness (`Pola normal: X dari 7 catatan`) & Forecast Sufficiency Card
- Never merges forecasting and anomaly readiness into one misleading status.
- Displays **`Perkiraan Bulan Ini`** with explicit `forecast_sufficiency_status` (**`Perkiraan Belum Tersedia`** with `—` / no fabricated figure | **`Perkiraan Awal`** | **`Perkiraan Bulan Ini`**) alongside measured day count.
- Displays per-meter readiness with a 7-segment discrete progress track (**`Pola normal: 4 dari 7 catatan`**) when `INSUFFICIENT_BASELINE`, warning banner (**`Perlu Konfirmasi Meteran`**) when `RESET_PENDING`, or **`Pemantauan Aktif`** when `READY`.

### Signature Component: Tirta AI Grounded Chat & Deterministic Fallback Banner
- Header displays working name `Tirta AI`, concise grounding scope (`"Mengacu pada ringkasan pemakaian rumah tangga Anda"`), and subtle `info` badge.
- User bubbles align right (`brand-primary-soft` / `text-primary` — calm, readable, non-garish); assistant bubbles align left (`surface-elevated` + `1px border-subtle`), separating factual household numbers from conservation suggestions and embedding a compact non-diagnosis disclaimer when anomaly topics appear.
- When Groq returns HTTP 429, timeout, 5xx, budget cap, or is disabled, displays a non-blocking `status-info` banner (**`"Tirta AI sedang sibuk — lihat saran praktis di bawah."`**) while keeping deterministic **`Saran praktis (tanpa AI)`** and all core tracking links immediately clickable.

## Do's and Don'ts

### Do:
- **Do** pair every semantic color with an explicit Bahasa Indonesia text label from [`UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md) and an icon/pattern (**The Non-Color Status Rule**).
- **Do** use the WCAG-revised foreground tokens (`#8A560B` warning, `#116B49` success, `#B33630` danger, `#1F5693` info, `#4B5C58` secondary text) across all light surfaces and tinted badges.
- **Do** apply `tabular-nums lining-nums` and explicit volume units (`L`, `m³`, `L/hari`) on every meter value, chart label, and KPI card.
- **Do** visually encode direct daily readings as solid bars (**`Catatan Langsung`**) and multi-day averaged/projected values as hatched or dashed marks (**`Perkiraan Harian`**).
- **Do** preserve native OS conventions on Flutter (Cupertino tab bar/sheets/Dynamic Type/`44pt` on iOS; Material 3 NavigationBar/FAB/bottom sheets/`sp`/`48dp` on Android).
- **Do** show explicit **`Pola normal: X dari 7 catatan`** progress during cold start and **`Pemakaian tidak biasa (kemungkinan anomali)`** wording when triggered.
- **Do** honor `prefers-reduced-motion`, `prefers-reduced-transparency`, and the official **`"Hemat Baterai"`** control by pausing underwater WebGL2/Flutter shaders (`0%` GPU fallback), disabling `backdrop-filter` blur, and preserving full solid WCAG 2.2 AA contrast.
- **Do** keep both Web (`5.96 KB` gz) and Mobile (`3.30 KB` gz) single-pass underwater shaders (`<= 8 KB` gz) root-mounted across routes with native VSync, hidden/background auto-pause, `@media print` suppression (Web), and solid `surface-elevated` data cards; keep Liquid Glass / translucency strictly on navigation, sidebar, and section-header chrome.

### Don't:
- **Don't** use raw PRD starter `#B7791F` (fails AA at `3.40:1`–`3.64:1`) or `#16845B` on Surface `#F5F8F6` (fails AA at `4.38:1`) as text colors.
- **Don't** render fake daily measured bars from a single multi-day cumulative reading without **`Perkiraan Harian`** hatched encoding.
- **Don't** write `"Pipa bocor terdeteksi"` or claim physical IoT sensor detection anywhere in UI copy, alerts, or Tirta AI responses.
- **Don't** import heavy `three` / `@react-three/fiber` (~180–200 KB gzipped) bundles, run un-throttled full-scroll WebGL simulations, apply translucent overlays directly behind data tables/charts/inputs (`.card` stays solid), or load external webfont CDN bundles.
- **Don't** show `"Aman / Tidak ada anomali"` while `anomaly_baseline_status` is `INSUFFICIENT_BASELINE` or `RESET_PENDING`.
- **Don't** ship a compressed desktop sidebar layout onto mobile phones or transplant iOS Cupertino controls onto Android.
- **Don't** claim an invitation email was sent when SMTP is unconfigured — always display `[DEMO MODE — Email Not Sent]`.
