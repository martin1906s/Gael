import {
  AlarmClock,
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  Briefcase,
  Bus,
  Calendar,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  CirclePause,
  Clock,
  Coffee,
  Compass,
  Dumbbell,
  Ellipsis,
  ExternalLink,
  Footprints,
  GraduationCap,
  Heart,
  History,
  Hospital,
  House,
  Info,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MapPinOff,
  Mic,
  Minus,
  Moon,
  Navigation,
  Pencil,
  Plane,
  Play,
  Plus,
  Radar,
  Repeat,
  Route,
  Search,
  Settings,
  Share,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Sun,
  Target,
  Timer,
  TrainFront,
  Trash2,
  TreePalm,
  Trees,
  Undo2,
  Vibrate,
  Volume2,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import type { AlarmIcon } from '@/theme/alarm-icons';
import { useTheme } from '@/theme/use-theme';

/** UI glyphs (keys kept from v1 so existing call sites stay valid). */
const UI_ICONS = {
  settings: Settings,
  history: History,
  add: Plus,
  minus: Minus,
  trash: Trash2,
  back: ChevronLeft,
  forward: ChevronRight,
  down: ChevronDown,
  edit: Pencil,
  play: Play,
  close: X,
  location: Navigation,
  locate: LocateFixed,
  locationOff: MapPinOff,
  bell: BellRing,
  bellIdle: Bell,
  bellOff: BellOff,
  alarm: AlarmClock,
  map: MapIcon,
  check: Check,
  volume: Volume2,
  vibration: Vibrate,
  voice: Mic,
  sun: Sun,
  moon: Moon,
  info: Info,
  external: ExternalLink,
  arrowUpRight: ArrowUpRight,
  shield: ShieldCheck,
  undo: Undo2,
  timer: Timer,
  clock: Clock,
  calendar: Calendar,
  pause: CirclePause,
  radius: CircleDashed,
  radar: Radar,
  target: Target,
  bolt: Zap,
  repeat: Repeat,
  route: Route,
  search: Search,
  layers: Layers,
  compass: Compass,
  sparkles: Sparkles,
  more: Ellipsis,
  walk: Footprints,
  share: Share,
} as const satisfies Record<string, LucideIcon>;

/** Place icons an alarm can use (keys persisted in GeoAlarm.icon). */
export const PLACE_ICONS: Record<AlarmIcon, LucideIcon> = {
  pin: MapPin,
  home: House,
  work: Briefcase,
  train: TrainFront,
  bus: Bus,
  car: Car,
  plane: Plane,
  cart: ShoppingCart,
  coffee: Coffee,
  school: GraduationCap,
  gym: Dumbbell,
  park: Trees,
  beach: TreePalm,
  hospital: Hospital,
  heart: Heart,
  star: Star,
};

export type UiIconName = keyof typeof UI_ICONS;
export type IconName = UiIconName | AlarmIcon;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  /** Stroke width; Apple-like default 2 (use 1.75 for large glyphs, 2.5 for tiny ones). */
  strokeWidth?: number;
  /** Fill the glyph with the color at low opacity (duotone look). */
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Lucide line icon — identical on iOS, Android and web, works in Expo Go (react-native-svg). */
export function Icon({ name, size = 22, color, strokeWidth, filled, style }: IconProps) {
  const { colors } = useTheme();
  const Glyph: LucideIcon =
    (UI_ICONS as Record<string, LucideIcon>)[name] ?? PLACE_ICONS[name as AlarmIcon] ?? MapPin;
  const tint = color ?? colors.ink;
  return (
    <Glyph
      size={size}
      color={tint}
      strokeWidth={strokeWidth ?? (size >= 28 ? 1.75 : 2)}
      fill={filled ? tint : 'none'}
      fillOpacity={filled ? 0.18 : undefined}
      style={style}
    />
  );
}
