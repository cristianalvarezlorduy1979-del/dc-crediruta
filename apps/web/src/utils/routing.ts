export interface RoutableStop {
  id: string;
  label: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
}

export type TravelMode = 'driving' | 'two-wheeler' | 'walking';

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Distancia aproximada en kilómetros entre dos puntos GPS (fórmula Haversine).
 */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Ordena las paradas usando el algoritmo del vecino más cercano desde la ubicación actual del cobrador.
 * Las paradas sin GPS quedan al final conservando su orden relativo.
 */
export function optimizeStopsByProximity<T extends RoutableStop>(
  stops: T[],
  originLat: number,
  originLng: number
): { ordered: T[]; totalDistanceKm: number } {
  const withGps = stops.filter(
    (s) => typeof s.latitude === 'number' && typeof s.longitude === 'number'
  );
  const withoutGps = stops.filter(
    (s) => typeof s.latitude !== 'number' || typeof s.longitude !== 'number'
  );

  const remaining = [...withGps];
  const orderedGps: T[] = [];
  let curLat = originLat;
  let curLng = originLng;
  let totalDistanceKm = 0;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const dist = haversineKm(curLat, curLng, remaining[i].latitude!, remaining[i].longitude!);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    orderedGps.push(next);
    totalDistanceKm += bestDist;
    curLat = next.latitude!;
    curLng = next.longitude!;
  }

  return {
    ordered: [...orderedGps, ...withoutGps],
    totalDistanceKm: Number(totalDistanceKm.toFixed(1)),
  };
}

function formatStopLocation(stop: RoutableStop): string {
  if (typeof stop.latitude === 'number' && typeof stop.longitude === 'number') {
    return `${stop.latitude},${stop.longitude}`;
  }
  return stop.address;
}

/**
 * Construye enlaces de Google Maps multi-parada (en tramos de hasta 10 paradas, que es el máximo
 * soportado de forma confiable por Google Maps en Android e iOS: 9 waypoints + 1 destino).
 */
export function buildGoogleMapsRouteUrls(
  stops: RoutableStop[],
  options: {
    origin?: { lat: number; lng: number } | null;
    travelMode?: TravelMode;
  } = {}
): { label: string; url: string; count: number }[] {
  if (stops.length === 0) return [];

  const travelMode = options.travelMode || 'driving';
  const maxPerLeg = 10;
  const legs: { label: string; url: string; count: number }[] = [];

  for (let start = 0; start < stops.length; start += maxPerLeg) {
    const chunk = stops.slice(start, start + maxPerLeg);
    const destination = formatStopLocation(chunk[chunk.length - 1]);
    const waypoints = chunk.slice(0, -1).map(formatStopLocation);

    const params = new URLSearchParams();
    params.set('api', '1');
    params.set('destination', destination);
    params.set('travelmode', travelMode);

    if (start === 0 && options.origin) {
      params.set('origin', `${options.origin.lat},${options.origin.lng}`);
    } else if (start > 0) {
      // El tramo siguiente arranca desde la última parada del tramo anterior
      params.set('origin', formatStopLocation(stops[start - 1]));
    }

    if (waypoints.length > 0) {
      params.set('waypoints', waypoints.join('|'));
    }

    const fromNum = start + 1;
    const toNum = start + chunk.length;
    legs.push({
      label:
        stops.length <= maxPerLeg
          ? `Abrir Ruta Completa (${chunk.length} paradas)`
          : `Tramo ${legs.length + 1} (Paradas ${fromNum} a ${toNum})`,
      url: `https://www.google.com/maps/dir/?${params.toString()}`,
      count: chunk.length,
    });
  }

  return legs;
}
