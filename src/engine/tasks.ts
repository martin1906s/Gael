/**
 * Background task definitions. MUST be evaluated at module top level on every
 * JS launch — including headless launches where the OS wakes the app only to
 * deliver a location/geofence event — so it's imported for its side effects
 * by `src/engine/index.ts`, which the root layout imports.
 */
import * as Location from 'expo-location';
import { LocationGeofencingEventType } from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { isExpoGo } from '@/lib/env';

import { GEOFENCE_TASK, LOCATION_TASK } from './constants';
import { processFix, processRegionEvent } from './process';
import { setEngineLocation } from './status';

interface LocationTaskData {
  locations: Location.LocationObject[];
}
interface GeofenceTaskData {
  eventType: Location.LocationGeofencingEventType;
  region: Location.LocationRegion;
}

/** Background tasks don't exist in Expo Go or on web. */
export const backgroundSupported = !isExpoGo && Platform.OS !== 'web';

if (backgroundSupported) {
  if (!TaskManager.isTaskDefined(LOCATION_TASK)) {
    TaskManager.defineTask<LocationTaskData>(LOCATION_TASK, async ({ data, error }) => {
      if (error) {
        console.warn('[engine] location task', error.message);
        return;
      }
      // Batched (deferred) updates arrive oldest → newest; replay the last few
      // in order so a quick in-and-out is still seen as a transition.
      const locations = (data?.locations ?? []).slice(-5);
      for (const l of locations) {
        await processFix(l.coords);
      }
      const last = locations.at(-1);
      if (last) {
        setEngineLocation(
          {
            latitude: last.coords.latitude,
            longitude: last.coords.longitude,
            accuracy: last.coords.accuracy,
            heading: last.coords.heading,
          },
          last.timestamp,
        );
      }
    });
  }

  if (!TaskManager.isTaskDefined(GEOFENCE_TASK)) {
    TaskManager.defineTask<GeofenceTaskData>(GEOFENCE_TASK, async ({ data, error }) => {
      if (error) {
        console.warn('[engine] geofence task', error.message);
        return;
      }
      const id = data?.region?.identifier;
      if (!id) return;
      const state = data.eventType === LocationGeofencingEventType.Enter ? 'inside' : 'outside';
      await processRegionEvent(id, state);
    });
  }
}
