import { fail } from '../http.js';

const TEST_ORIGIN = { name: 'Abatta, Carrefour Cyber', latitude: 5.35035, longitude: -3.92352 };

export function deliveryFeeForDistance(distanceKm) {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) fail(400, 'Distance de livraison invalide');
  return 500 + Math.max(0, Math.ceil(distanceKm - 1)) * 100;
}

export function deliveryOrigin() {
  return {
    name: process.env.DELIVERY_ORIGIN_NAME || TEST_ORIGIN.name,
    latitude: Number(process.env.DELIVERY_ORIGIN_LATITUDE ?? TEST_ORIGIN.latitude),
    longitude: Number(process.env.DELIVERY_ORIGIN_LONGITUDE ?? TEST_ORIGIN.longitude),
  };
}

export async function quoteDelivery(destination, origin = deliveryOrigin()) {
  if (!Number.isFinite(destination?.latitude) || !Number.isFinite(destination?.longitude))
    fail(400, 'Ajoute la position GPS du client pour calculer le trajet.');
  if (!Number.isFinite(origin.latitude) || !Number.isFinite(origin.longitude))
    fail(503, 'Le dépôt de départ n’est pas configuré.');

  const routeUrl = new URL(`https://router.project-osrm.org/route/v1/driving/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`);
  routeUrl.searchParams.set('overview', 'false');
  let response;
  try {
    response = await fetch(routeUrl, { signal: AbortSignal.timeout(12000) });
  } catch {
    fail(503, 'Le calcul de trajet est momentanément indisponible. Réessaie dans un instant.');
  }
  if (!response.ok) fail(503, 'Le calcul de trajet est momentanément indisponible.');
  const result = await response.json();
  const meters = result.code === 'Ok' ? result.routes?.[0]?.distance : null;
  if (!Number.isFinite(meters)) fail(400, 'Aucun trajet routier trouvé pour cette position.');

  const distanceKm = Number((meters / 1000).toFixed(2));
  return {
    origin: origin.name,
    origin_latitude: origin.latitude,
    origin_longitude: origin.longitude,
    distance_km: distanceKm,
    delivery_fee: deliveryFeeForDistance(distanceKm),
  };
}
