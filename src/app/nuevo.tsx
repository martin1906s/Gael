import { Redirect, useLocalSearchParams } from 'expo-router';

import { parseSharedPlace, type SharedPlaceParams } from '@/lib/share';

export default function SharedPlaceScreen() {
  const params: SharedPlaceParams = useLocalSearchParams();
  const place = parseSharedPlace(params);

  if (!place) return <Redirect href="/" />;

  return (
    <Redirect
      href={{
        pathname: '/create',
        params: {
          lat: String(place.latitude),
          lng: String(place.longitude),
          ...(place.radius != null ? { r: String(place.radius) } : null),
          ...(place.name ? { n: place.name } : null),
          ...(place.icon ? { i: place.icon } : null),
          ...(place.color ? { c: place.color } : null),
        },
      }}
    />
  );
}
