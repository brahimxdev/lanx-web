# Lanx design system

**Status:** Approved 2026-12-25.

Generated with UI UX Pro Max 2.15.0 (match: "Invoice & Billing Tool"), then edited for Lanx. Don't regenerate it with `--force`: that discards these edits. If `pages/<page>.md` exists, its rules override this file.

## Character

Minimal, flat and calm. Documents, amounts and the next action stand out; everything else stays quiet. No gradients, 3D effects or decorative motion.

## Colours

Components use token names, never raw hex. Text pairs meet 4.5:1.

| Token | Hex | Use |
|---|---|---|
| `primary` / `primary-foreground` | `#1E3A5F` / `#FFFFFF` | Main action on a page |
| `link` | `#2563EB` | Links, selected states |
| `background` / `foreground` | `#F8FAFC` / `#0F172A` | Page |
| `card` / `card-foreground` | `#FFFFFF` / `#0F172A` | Panels, documents |
| `muted` / `muted-foreground` | `#F1F3F5` / `#475569` | Secondary surfaces and text |
| `border` | `#E4E7EB` | Dividers, panel edges |
| `input` | `#7C8BA1` | Field borders (3:1 or better) |
| `destructive` / `destructive-foreground` | `#DC2626` / `#FFFFFF` | Delete, void |
| `ring` | `#2563EB` | Focus ring |

The generator suggested `#059669` for main buttons. White text on it is only 3.77:1, so green is kept for success states.

### Status

Always shown with a text label.

| Token | Statuses | Text | Background |
|---|---|---|---|
| `status-neutral` | Draft, archived, void | `#475569` | `#F1F3F5` |
| `status-active` | Sent, active | `#1D4ED8` | `#EFF6FF` |
| `status-success` | Accepted, signed, completed | `#047857` | `#ECFDF5` |
| `status-danger` | Declined | `#B91C1C` | `#FEF2F2` |
| `status-warning` | Expired, overdue | `#B45309` | `#FFFBEB` |

## Typography

Plus Jakarta Sans, self-hosted, one family throughout.

| Use | Size / line height | Weight |
|---|---|---|
| Page title | 24 / 32 | 600 |
| Section title | 18 / 28 | 600 |
| Body, inputs | 16 / 24 | 400 |
| Tables, labels | 14 / 20 | 400, 500 |
| Captions, badges | 12 / 16 | 500 |

Amounts align right with `tabular-nums`: without it, this font's digits have different widths.

## Space and shape

- Spacing: 4, 8, 16, 24, 32, 48 px.
- Radius: 8 px for controls, 12 px for panels.
- Panels have a border and no shadow. Only menus and dialogs have a shadow.
- Touch targets are at least 44 × 44 px on public pages and small screens.

## Behaviour

- Transitions take 150 ms and change colour only. Nothing moves on hover.
- Respect `prefers-reduced-motion`.
- Focus is always visible.
- Errors appear beside their field; long forms also get a summary at the top.
- One primary button per view. Destructive actions ask for confirmation.
- Icons are Lucide. Icon-only buttons have an accessible label.

## Layout

- App: left sidebar from 1024 px, a menu below that.
- Public pages: one column, phone first, 720 px at most.
- Check at 375, 768, 1024 and 1440 px, with no horizontal page scroll.
