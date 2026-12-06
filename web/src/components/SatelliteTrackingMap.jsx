import React, { useEffect, useRef } from 'react';

const DEMO_RIDER = [5.35035, -3.92352]; // Abatta, Carrefour Cyber
const DEMO_DESTINATION = [5.3672, -3.9584];

export default function SatelliteTrackingMap() {
  const element = useRef(null);

  useEffect(() => {
    if (!element.current || !window.L) return undefined;
    const L = window.L;
    const map = L.map(element.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true });
    const rider = L.latLng(...DEMO_RIDER);
    const destination = L.latLng(...DEMO_DESTINATION);

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: 'Imagerie © Esri, Maxar, Earthstar Geographics et la communauté GIS',
    }).addTo(map);
    map.setView([(rider.lat + destination.lat) / 2, (rider.lng + destination.lng) / 2], 14);

    const riderIcon = L.divIcon({
      className: 'tracking-marker-wrap',
      html: '<span class="tracking-marker tracking-marker-rider" aria-label="Moto du livreur">🏍️</span>',
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });
    const destinationIcon = L.divIcon({
      className: 'tracking-marker-wrap',
      html: '<span class="tracking-marker tracking-marker-destination" aria-label="Destination"><svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 1C5.9 1 1 5.8 1 11.7 1 19.2 12 29 12 29s11-9.8 11-17.3C23 5.8 18.1 1 12 1Z"/><circle cx="12" cy="11" r="4"/></svg></span>',
      iconSize: [38, 44],
      iconAnchor: [19, 40],
    });
    L.marker(rider, { icon: riderIcon, title: 'Moto du livreur' }).addTo(map);
    L.marker(destination, { icon: destinationIcon, title: 'Destination de livraison' }).addTo(map);

    const routeLayer = L.polyline([rider, destination], { color: '#ffffff', weight: 8, opacity: 0.9 }).addTo(map);
    const route = L.polyline([rider, destination], { color: '#1044bb', weight: 4, opacity: 1 }).addTo(map);
    const controller = new AbortController();
    const url = `https://router.project-osrm.org/route/v1/driving/${rider.lng},${rider.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
    fetch(url, { signal: controller.signal }).then((response) => response.ok ? response.json() : null).then((data) => {
      const points = data?.code === 'Ok' ? data.routes?.[0]?.geometry?.coordinates : null;
      if (points?.length) {
        const latLngs = points.map(([lng, lat]) => [lat, lng]);
        routeLayer.setLatLngs(latLngs);
        route.setLatLngs(latLngs);
        map.fitBounds(route.getBounds(), { padding: [38, 38], maxZoom: 15 });
      }
    }).catch(() => {});

    return () => { controller.abort(); map.remove(); };
  }, []);

  return <section className="tracking-map-card" aria-label="Carte satellite du suivi de livraison">
    <div className="tracking-map-heading"><b>Suivi de livraison</b><span>Démo</span></div>
    <div className="route-map" ref={element} />
    <div className="tracking-map-legend">
      <span><i className="legend-rider">🏍</i> Moto du livreur</span>
      <span><i className="legend-destination"><b /></i> Destination</span>
    </div>
  </section>;
}
