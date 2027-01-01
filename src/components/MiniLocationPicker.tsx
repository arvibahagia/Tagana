'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function MiniLocationPicker({
  latitude,
  longitude,
  radiusMeters,
  onChange,
  interactive = true,
  heightClass = 'h-52',
}: {
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  onChange?: (lat: number, lng: number) => void;
  interactive?: boolean;
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: radiusMeters ? 16 : 14,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OSM',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.circleMarker([latitude, longitude], {
      radius: 8,
      color: '#FFFFFF',
      weight: 2,
      fillColor: '#EA580C',
      fillOpacity: 1,
    }).addTo(map);

    if (radiusMeters && radiusMeters > 0) {
      circleRef.current = L.circle([latitude, longitude], {
        radius: radiusMeters,
        color: '#1D4ED8',
        weight: 1.5,
        fillColor: '#1D4ED8',
        fillOpacity: 0.12,
      }).addTo(map);
    }

    if (interactive && onChange) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    marker.setLatLng([latitude, longitude]);
    map.setView([latitude, longitude]);
    if (circleRef.current) {
      circleRef.current.setLatLng([latitude, longitude]);
      if (radiusMeters) circleRef.current.setRadius(radiusMeters);
    }
  }, [latitude, longitude, radiusMeters]);

  return <div ref={containerRef} className={`w-full ${heightClass} border border-slate-200 bg-slate-100`} />;
}
