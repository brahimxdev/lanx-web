# Lanx design system

**Status:** Approved 2026-12-25. Colours, logo and auth pages changed 2026-12-28 (ADR-0006).

Generated with UI UX Pro Max 2.15.0 (match: "Invoice & Billing Tool"), then edited for Lanx. Don't regenerate it with `--force`: that discards these edits. If `pages/<page>.md` exists, its rules override this file.

## Character

Minimal, flat and calm. Documents, amounts and the next action stand out; everything else stays quiet. No gradients, 3D effects or decorative motion.

One exception: the auth pages are dark, with a slow moving light behind the card. It stops under `prefers-reduced-motion`.

## Colours

Components use token names, never raw hex. Text pairs meet 4.5:1.

| Token | Hex | Use |
|---|---|---|
| `primary` / `primary-foreground` | `#0E6B73` / `#FFFFFF` | Main action on a page |
| `link` | `#0E6B73` | Links, selected states |
| `background` / `foreground` | `#FFFFFF` / `#14201F` | Page |
| `sidebar` | `#F4F7F6` | App sidebar |
| `card` / `card-foreground` | `#FFFFFF` / `#14201F` | Panels, documents |
| `muted` / `muted-foreground` | `#EDF2F1` / `#5C6B6A` | Secondary surfaces and text |
| `border` | `#E3E9E8` | Dividers, panel edges; hover and selected items in the sidebar and app menu, where `muted` is too faint |
| `input` | `#7F8F8D` | Field borders (3:1 or better) |
| `destructive` / `destructive-foreground` | `#B4232F` / `#FFFFFF` | Delete, void |
| `ring` | `#0E6B73` | Focus ring |

The generator suggested `#059669` for main buttons. White text on it is only 3.77:1, so green is kept for success states.

### Status

Always shown with a text label.

| Token | Statuses | Text | Background |
|---|---|---|---|
| `status-neutral` | Draft, archived, void | `#5C6B6A` | `#EDF2F1` |
| `status-active` | Sent, active | `#2A5DA8` | `#E9F0FA` |
| `status-success` | Accepted, signed, completed | `#1B7040` | `#E5F4EB` |
| `status-danger` | Declined | `#B4232F` | `#FCEBEC` |
| `status-warning` | Expired, overdue | `#8A4B08` | `#FDF2DF` |

## Logo

The pan: an L whose foot is a scale pan, with a coin above it. Use the `Logo` component, never text.

- `full` is the pan and the name. `mark` is the pan alone, for small or square spaces.
- The pan and letters take the text colour; the coin takes `link`. Don't recolour, stretch, outline or add effects.
- 28 px high in the app, 36 px on message pages. Never below 16 px.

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
