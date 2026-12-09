import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { alarmColorLabels, darkPalette, palette, type AlarmColor } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

type Colors = typeof palette | typeof darkPalette;

const MAX_ADDRESS = 32;

export function pickWidgetAlarm(alarms: GeoAlarm[]): GeoAlarm | undefined {
  const favorite = alarms.find((a) => a.favorite === true);
  if (favorite) return favorite;
  const enabled = alarms.filter((a) => a.enabled);
  if (enabled.length > 0) return enabled.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
  return alarms[0];
}

const pinSvg = (stroke: string, fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">` +
  `<circle cx="20" cy="20" r="20" fill="${fill}"/>` +
  `<g transform="translate(8 8)" fill="none" stroke="${stroke}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">` +
  `<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/>` +
  `<circle cx="12" cy="10" r="3"/></g></svg>`;

function secondaryLine(alarm: GeoAlarm): string {
  const address = alarm.address?.trim();
  if (address && address.length <= MAX_ADDRESS) return address;
  return alarm.enabled ? 'Vigilando' : 'En pausa';
}

function Surface({ c, alarm }: { c: Colors; alarm?: GeoAlarm }) {
  if (!alarm) {
    return (
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'gael://create' }}
        accessibilityLabel="Crear un destino"
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: c.card,
          borderRadius: 24,
          padding: 16,
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'flex-start',
        }}
      >
        <SvgWidget svg={pinSvg(c.inkMuted, c.fill)} style={{ width: 36, height: 36, marginBottom: 10 }} />
        <TextWidget
          text="Sin destinos"
          maxLines={1}
          style={{ fontSize: 16, fontWeight: '600', color: c.ink, letterSpacing: -0.2 }}
        />
        <TextWidget
          text="Toca para crear uno"
          maxLines={1}
          style={{ fontSize: 13, color: c.inkSoft, marginTop: 2 }}
        />
      </FlexWidget>
    );
  }

  const tone = alarm.color as AlarmColor;
  const pin = c[tone] ?? c.accent;
  const soft = c[`${tone}Soft` as const] ?? c.accentSoft;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${alarm.name}. Abrir Gael`}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: c.card,
        borderRadius: 24,
        padding: 16,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <SvgWidget
          svg={pinSvg(pin, soft)}
          accessibilityLabel={alarmColorLabels[tone] ?? ''}
          style={{ width: 36, height: 36, marginRight: 12 }}
        />
        <FlexWidget style={{ flex: 1, flexDirection: 'column', justifyContent: 'center' }}>
          <TextWidget
            text={alarm.name}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 16, fontWeight: '600', color: c.ink, letterSpacing: -0.2 }}
          />
          <TextWidget
            text={secondaryLine(alarm)}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 13, color: c.inkSoft }}
          />
        </FlexWidget>
      </FlexWidget>
      <FlexWidget
        clickAction="TOGGLE"
        clickActionData={{ id: alarm.id }}
        accessibilityLabel={alarm.enabled ? 'Pausar destino' : 'Activar destino'}
        style={{
          width: 'match_parent',
          height: 40,
          borderRadius: 20,
          backgroundColor: alarm.enabled ? c.fill : c.accent,
          justifyContent: 'center',
          alignItems: 'center',
          flexDirection: 'row',
        }}
      >
        <TextWidget
          text={alarm.enabled ? 'Pausar' : 'Activar'}
          style={{
            fontSize: 14,
            fontWeight: '600',
            color: alarm.enabled ? c.ink : '#FFFFFF',
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

export function DestinoWidget({ alarms }: { alarms: GeoAlarm[] }) {
  return <Surface c={palette} alarm={pickWidgetAlarm(alarms)} />;
}

export function destinoWidgetRepresentation(alarms: GeoAlarm[]) {
  const alarm = pickWidgetAlarm(alarms);
  return {
    light: <Surface c={palette} alarm={alarm} />,
    dark: <Surface c={darkPalette} alarm={alarm} />,
  };
}
