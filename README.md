# Gael

**Tu destino te despierta.**

Alarmas por ubicación con precisión silenciosa, diseñadas con estética Apple first-party sobre Expo y React Native.

## Comandos

```bash
npm install
npx expo start          # servidor de desarrollo
npx tsc --noEmit        # verificación de tipos
npx expo lint           # linter
node scripts/gen-art.mjs # regenerar isotipo, iconos e ilustraciones
```

## Arquitectura visual

- **Identidad:** isotipo vectorial `<GaelMark />` y logotipo `<GaelLogo />` en `src/components/ui/brand-mark.tsx`.
- **Tokens:** paleta monocromática alabastro/negro OLED, acento zafiro óptico y tonos minerales sobrios en `src/theme/tokens.ts`.
- **Lienzo abierto:** listas, formularios y telemetría separados por líneas finas (`hairline`), sin encerrar cada elemento en tarjetas.
- **Cartografía:** estilo desaturado en modo claro y oscuro (`src/components/map/map-style.ts`), retícula de precisión al arrastrar y conmutador de vista satélite.
