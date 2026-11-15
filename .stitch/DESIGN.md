---
name: SafeRide Dispatch
colors:
  surface: '#0f121a'
  surface-dim: '#0b0d14'
  surface-bright: '#1e2432'
  surface-container-lowest: '#0b0d14'
  surface-container-low: '#0f121a'
  surface-container: '#161a24'
  surface-container-high: '#1e2432'
  surface-container-highest: '#262d3d'
  on-surface: '#eef0f5'
  on-surface-variant: '#a3a9b8'
  outline: '#7a8296'
  outline-variant: 'rgba(238,240,245,0.08)'
  primary: '#FCD34D'
  on-primary: '#0b0d14'
  primary-container: '#FCD34D'
  on-primary-container: '#0b0d14'
  secondary: '#4cc38a'
  on-secondary: '#0b0d14'
  tertiary: '#f59e0b'
  on-tertiary: '#0b0d14'
  error: '#e5484d'
  on-error: '#eef0f5'
  background: '#0f121a'
  on-background: '#eef0f5'
  surface-variant: '#1e2432'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: '0'
  body-base:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: '0'
  body-medium:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: '0'
  label-mono:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: '0'
  stat-lg:
    fontFamily: JetBrains Mono
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: '0'
rounded:
  control: 8px
  card: 12px
  panel: 16px
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
---

# Design System: SafeRide

## 1. Visual Theme & Atmosphere
SafeRide is a **night-shift transit dispatch console meets school-crossing safety signage**. Designed for school transport coordinators, drivers, and parents under pressure, it replaces decorative glows, heavy shadows, and UI emojis with a calm, high-legibility dark-ink instrument surface.

Quiet graphite surfaces and crisp 8% hairline dividers keep navigation and forms restrained so the live Leaflet fleet map, trip replay scrubber, and route-delay analytics command immediate focus.

## 2. Color Palette & Roles
### Primary Foundation
- **Deepest Ink (`#0b0d14`)**: Sidebar rail, top bar, and ink text on amber fills.
- **Night Canvas (`#0f121a`)**: Page background and Leaflet map base.
- **Console Card (`#161a24`)**: Cards, modals, and telemetry panels.
- **Raised Row (`#1e2432`)**: Table rows, inputs, and secondary controls.
- **Hairline Border (`rgba(238,240,245,0.08)`)**: Structural 1px dividers without shadows.

### Accent & Interactive
- **Crossing Amber (`#FCD34D`)**: Used sparingly for primary CTAs, active routes, selected markers, and key figures. Always paired with `#0b0d14` dark ink (`>= 4.5:1` contrast); zero glows or ambient borders.

### Typography & Text Hierarchy
- **Signal White (`#eef0f5`)**: Headings, primary labels, active figures.
- **Slate Mist (`#a3a9b8`)**: Secondary metadata, stop names, nav links.
- **Instrument Muted (`#7a8296`)**: Axis ticks, placeholders, empty-state hints.

### Functional States
- **Clear Green (`#4cc38a`)**: On-time buses, boarded students, live socket.
- **SOS Crimson (`#e5484d`)**: Emergency SOS alerts and destructive actions.
- **Caution Amber (`#f59e0b`)**: Overspeed warnings and route delays.

## 3. Typography Rules
### Hierarchy & Weights
- **UI Sans (`Inter`)**: Weights capped at `400` (body), `500` (labels, buttons, nav), and `600` (headings, KPIs). Zero `700–900` weights or uppercase-tracked micro-labels.
- **Telemetry Mono (`JetBrains Mono`)**: Uses `tabular-nums` on speeds, `.toFixed(4)` coordinates, ETAs, timestamps, and live counters.

### Spacing Principles
- Line height `20px` on `14px` body, left-aligned labels, concise copy without exclamation marks or trailing periods.

## 4. Component Stylings
### Buttons
- **Primary**: `#FCD34D` fill, `#0b0d14` weight-500 text, `8px` radius, `36px–40px` height (`44px+` on driver actions), no glow.
- **Secondary / Ghost**: `#1e2432` or transparent with `rgba(238,240,245,0.08)` border and `#eef0f5` text.

### Cards & Telemetry Panels
- Flat `#161a24` surface, `1px` hairline border, `12px` radius (`16px` outer shell), zero `shadow-xl` or color washes.

### Navigation
- **Top Bar (`56px`)**: `#0b0d14` bar with Lucide `Bus` mark (`strokeWidth={1.5}`), `SafeRide` wordmark, quiet mono role label, and `LogOut`.
- **Admin Sidebar (`256px`)**: `#0b0d14` rail with compact `36px` rows (`8px` radius).

### Inputs & Forms
- `#1e2432` fill, `8px` radius, `1px` hairline, `focus-visible:ring-2` in `#FCD34D`, explicit `htmlFor` labels.

### Domain-Specific Components
- **Stop-Sequence Indicator (`●──●──●`)**: Compact node track connecting completed (`#4cc38a`), active (`#FCD34D`), and upcoming (`#7a8296`) stops.
- **Live Map & Trip Replay**: Shared emoji-free SVG/HTML Leaflet markers with unified `[0.5x, 1x, 2x, 4x, 8x]` scrubber.
- **Fleet Analytics**: Wide (`2/3`) route-delay bar chart (`#FCD34D`) paired with a `1/3` semantic alerts breakdown list.

## 5. Layout Principles
### Grid & Structure
- Full-viewport dispatch shell (`max-w-[1600px]`): `256px` sidebar + `grid-cols-12` workspace (`16px–24px` gaps) prioritizing map and primary chart.

### Whitespace Strategy
- Strict `4px` grid (`4, 8, 12, 16, 24, 32px`). Nested radii: `control 8px` inside `card 12px` inside `panel 16px`.

### Alignment & Visual Balance
- Uniform `h-full` 4-column KPI rows; left-aligned labels, right-aligned `tabular-nums` figures.

### Responsive Behavior & Touch
- Sidebar collapses on mobile; driver SOS, trip toggles, and QR scanner maintain `44px+` touch targets.

## 6. Design System Notes for Stitch Generation
### Language to Use
- **"Quiet dark-ink transit dispatch console with school-bus amber highlights, tabular monospace telemetry, 8% hairline borders, and zero glows or emojis."**

### Color References
- `#0b0d14` sidebar/ink, `#0f121a` canvas, `#161a24` cards, `#1e2432` inputs, `#eef0f5` text, `#FCD34D` amber CTA/active, `#4cc38a` positive, `#f59e0b` warning, `#e5484d` SOS.

### Component Prompts
- **Admin Live Dispatch**: *"Desktop dispatch console on #0f121a canvas with 256px #0b0d14 sidebar, 4 uniform tabular-nums KPI cards, wide dark Leaflet fleet map with amber active bus markers, and stop-sequence bus list on #161a24 cards with 1px rgba(238,240,245,0.08) borders."*

### Incremental Iteration
- Enforce `Inter` (`400/500/600`) + `JetBrains Mono` (`tabular-nums`), `4px` grid, zero `animate-pulse` on static banners, and semantic-only status hues.
