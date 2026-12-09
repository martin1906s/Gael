import { Platform } from 'react-native';

import { isExpoGo } from '@/lib/env';

/** Background tasks don't exist in Expo Go or on web. */
export const backgroundSupported = !isExpoGo && Platform.OS !== 'web';
