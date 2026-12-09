# Gael — Global design rule

**Slogan:** *Tu destino te despierta.*

One rule for every screen, component and asset: **Apple first-party quality, silent precision.**
If a decision is not covered here, copy what iOS (Find My, Maps, Clock, Weather, Settings) does.

## Never
- Emojis anywhere (UI, notifications, data). Use `<Icon />` (Lucide) or `<GaelMark />`.
- Thick outlines, offset "sticker" shadows, cartoon shapes, playful bounce.
- Hardcoded colors, font names, sizes or radii: always tokens from `src/theme/tokens.ts`.
- Wrapping everything in boxed cards ("carditis"). Let content breathe on the open canvas with hairline dividers.
- Rainbow icon tiles in Settings or secondary lists. Keep UI chrome monochrome; reserve color for active state and map pins.
- More than one primary (filled) button per screen.

## Always
- **Tokens:** colors from `useTheme().colors`, text through `<AppText variant>`, spacing from `space`, radii from `radius`, shadows from `elevation(1|2|3)`, motion from `springs` / `durations`.
- **Open Architecture:** screen margins 20, hairline separators (`hairline`) aligned with text columns, full-bleed maps without card frames. Use elevated surfaces only for floating controls and bottom sheets.
- **Typography (Inter):** optical hierarchy through weight, size and negative display tracking. Live numbers with `tabular`.
- **Color:** monochrome surfaces (`paper`, `card`, `ink`). `accent` (deep sapphire) only for primary actions and active switches. Mineral pin tones (`sky`, `bubble`, `mint`, `grape`, `sun`, `coral`) only on the alarm's badge, pin and geofence radius.
- **Icons:** Lucide, 18–22 px, `strokeWidth` 1.85–2. Monochrome in settings/metadata; soft mineral badge on places.
- **Motion:** Reanimated on the UI thread, critically damped springs, press scale 0.97 with haptic, staggered entrances ≤ 40 ms apart, respect `useReducedMotion()`.
- **Images:** generated with `scripts/gen-art.mjs` (SVG → PNG with sharp): obsidian/sapphire studio lighting, restrained palette, geometric precision.
- **Text:** Spanish, short, sentence case, no exclamation marks.
- **Dark mode** and accessibility (`accessibilityLabel`, minimum touch target 44 px) on every component.

## Content budget (show only what the user needs)
Every text, label or number must pass this test: **"Will the user make a decision or act differently because they see this?"** If not, remove it.

- **Per screen:** one main purpose. Home = my places on the map and whether they're armed. Editor = where and how big. Alarm = turn it off.
- **Show only when contextual:** permission banners only when permission is missing; distance only when near or inside; "last time" only in detail.
- **Per row:** title + 1 line of secondary information at most.
- **Empty states:** illustration/mark + 1 title + 1 subtitle/slogan + 1 button.
- **Progressive disclosure:** advanced options collapsed under "Más opciones".

## Before declaring something done
`npx tsc --noEmit` and `npx expo lint` with no errors, and a visual review: is there anything that would look out of place in an Apple first-party app? Remove it.
