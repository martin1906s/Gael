/**
 * Background task definitions. MUST be evaluated at module top level on every
 * JS launch — including headless launches where the OS wakes the app only to
 * deliver a location/geofence event — so it's imported for its side effects
 * by `src/engine/index.ts`, which the root layout imports.
 */
import * as BackgroundTask from 'expo-background-task';
import * as Location from 'expo-location';
import { LocationGeofencingEventType } from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { GEOFENCE_TASK, LOCATION_TASK, REARM_TASK, STOP_ACTION_ID } from './constants';
import { stopRinging } from './ringing';
import { syncNow } from './monitor';
import { processFix, processRegionEvent } from './process';
import { setEngineLocation } from './status';
import { backgroundSupported } from './support';

interface LocationTaskData {
  locations: Location.LocationObject[];
}
interface GeofenceTaskData {
  eventType: Location.LocationGeofencingEventType;
  region: Location.LocationRegion;
}

export { backgroundSupported };

// "Detener" on the alarm notification. Registered here (module top level) so it
// also works when the app has no screen: the location service keeps the JS alive.
Notifications.addNotificationResponseReceivedListener((res) => {
  if (res.actionIdentifier === STOP_ACTION_ID) {
    stopRinging().catch((e) => console.warn('[engine] stop', e));
  }
});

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

  if (!TaskManager.isTaskDefined(REARM_TASK)) {
    TaskManager.defineTask(REARM_TASK, async () => {
      try {
        await syncNow();
        return BackgroundTask.BackgroundTaskResult.Success;
      } catch (e) {
        console.warn('[engine] rearm', e);
        return BackgroundTask.BackgroundTaskResult.Failed;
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
