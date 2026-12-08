/**
 * Icon choices for an alarm place. Keys are persisted with each alarm;
 * values are lucide-react-native component names rendered by <Icon />.
 */
export const alarmIcons = [
  'pin',
  'home',
  'work',
  'train',
  'bus',
  'car',
  'plane',
  'cart',
  'coffee',
  'school',
  'gym',
  'park',
  'beach',
  'hospital',
  'heart',
  'star',
] as const;

export type AlarmIcon = (typeof alarmIcons)[number];

export const alarmIconLabels: Record<AlarmIcon, string> = {
  pin: 'Lugar',
  home: 'Casa',
  work: 'Trabajo',
  train: 'Estación',
  bus: 'Parada',
  car: 'Auto',
  plane: 'Aeropuerto',
  cart: 'Compras',
  coffee: 'Café',
  school: 'Estudio',
  gym: 'Gimnasio',
  park: 'Parque',
  beach: 'Playa',
  hospital: 'Salud',
  heart: 'Favorito',
  star: 'Destacado',
};

/** Migration from the v1 emoji field. */
export const emojiToIcon: Record<string, AlarmIcon> = {
  '📍': 'pin',
  '🏠': 'home',
  '🏢': 'work',
  '🚉': 'train',
  '🚌': 'bus',
  '🛒': 'cart',
  '🏫': 'school',
  '☕️': 'coffee',
  '☕': 'coffee',
  '🏋️': 'gym',
  '🌳': 'park',
  '🏖️': 'beach',
  '✈️': 'plane',
};

export const isAlarmIcon = (v: unknown): v is AlarmIcon =>
  typeof v === 'string' && (alarmIcons as readonly string[]).includes(v);
