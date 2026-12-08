# Avísame — Global design rule

One rule for every screen, component and asset: **Apple first-party quality, calm and precise.**
If a decision is not covered here, copy what iOS (Maps, Find My, Clock, Settings, Weather) does.

## Never
- Emojis anywhere (UI, notifications, data). Use `<Icon />` (Lucide).
- Thick outlines, offset "sticker" shadows, cartoon shapes, playful bounce.
- Hardcoded colors, font names, sizes or radii: always tokens from `src/theme/tokens.ts`.
- More than one primary (filled accent) button per screen.
- Decoration without purpose, gradients on everything, more than 2 colors on a card.

## Always
- **Tokens:** colors from `useTheme().colors`, text through `<AppText variant>`, spacing from `space`, radii from `radius`, shadows from `elevation(1|2|3)`, motion from `springs` / `durations`.
- **Layout:** screen margins 20, gap between sections 32, inside cards 16. Inset grouped lists like iOS Settings.
- **Typography (Inter):** one `largeTitle` per screen, `headline` for card titles, `body`/`callout` for text, `caption` in `inkSoft`/`inkMuted` for metadata. Live numbers with `tabular`.
- **Color:** neutral surfaces (`paper`, `card`). `accent` only for primary actions and the active state. Alarm color only on its icon tile, pin and radius.
- **Icons:** Lucide, 20–22 px, `strokeWidth` 2, inside rounded-square tiles 32–44 px with soft background (`<color>Soft`) when they represent a place or setting.
- **Surfaces:** cards radius 20, buttons 14, sheets 28. In light mode no borders (soft shadow); in dark mode a `hairline` border. Blur (`expo-blur`) only over the map or scrolling content.
- **Components:** reuse those in `src/components/ui/` (Button, switch, segmented, slider, card, list rows, icon-button) before creating new ones.
- **Motion:** Reanimated on the UI thread, critically damped springs, press scale 0.97 with haptic, staggered entrances ≤ 40 ms apart, respect `useReducedMotion()`.
- **Images:** generated with `scripts/gen-art.mjs` (SVG → PNG with sharp): soft gradients, a single light direction, muted palette + accent. No clip-art.
- **Text:** Spanish, short, sentence case, no exclamation marks except for the alarm itself.
- **Dark mode** and accessibility (`accessibilityLabel`, minimum touch target 44 px) on every new component.

## Content budget (show only what the user needs)
Every text, card, label or number has to pass this test: **"Will the user make a decision or act differently because they see this?"** If not, it goes away.

- **Per screen:** one main purpose. Home = my alarms and whether they're on. Editor = where and how big. Alarm = turn it off.
- **Remove:** explanations of how the app works, technical states (accuracy, monitoring mode, "foreground/background"), internal statistics, "creada el…", obvious subtitles, placeholder text that repeats the label, generic welcome messages.
- **Show only when it applies (contextual):** permission warnings only if a permission is missing; the Expo Go notice only once, in Settings; distance only if it's useful (near or within range); "last time" only in the detail view.
- **Cards:** at most 1 status card on Home, and only if there's something to fix (e.g. no permission). If everything is fine, no card: the list speaks for itself.
- **Per row:** title + 1 line of secondary information at most. Secondary data goes to the detail view.
- **Copy:** at most 1 sentence per explanation, ≤ 60 characters. Buttons with a verb (“Crear alarma”, “Detener”). No "¡Genial!", no emojis, no filler.
- **Empty states:** illustration + 1 title + 1 button. Nothing else.
- **Progressive disclosure:** advanced options (speak aloud, only once, note) collapsed under "Más opciones".

## Before declaring something done
`npx tsc --noEmit` and `npx expo lint` with no errors, and a visual review: is there anything that would look out of place in an Apple app? Remove it.
