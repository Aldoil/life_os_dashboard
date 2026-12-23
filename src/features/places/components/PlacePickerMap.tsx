"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";

type Props = {
  lat: number | null;
  lng: number | null;
  onPick: (lat: number, lng: number) => void;
  attribution: string;
};

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Small OSM map: click (or drag the pin) to set coordinates. */
export default function PlacePickerMap({ lat, lng, onPick, attribution }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const pick = useRef(onPick);
  const initial = useRef({ lat, lng });

  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !container.current || map.current) return;
      const start = initial.current;
      const has = start.lat != null && start.lng != null;
      const m = L.map(container.current, { worldCopyJump: true }).setView(has ? [start.lat!, start.lng!] : [50, 15], has ? 15 : 4);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution }).addTo(m);
      map.current = m;
      const icon = L.divIcon({
        className: "",
        html: '<span class="life-pin life-pin-want" data-testid="picker-pin"></span>',
        iconSize: [22, 22],
        iconAnchor: [11, 22],
      });
      const place = (la: number, ln: number) => {
        if (marker.current) marker.current.setLatLng([la, ln]);
        else {
          marker.current = L.marker([la, ln], { icon, draggable: true }).addTo(m);
          marker.current.on("dragend", () => {
            const p = marker.current!.getLatLng();
            pick.current(round(p.lat), round(p.lng));
          });
        }
      };
      if (has) place(start.lat!, start.lng!);
      m.on("click", (e) => {
        place(e.latlng.lat, e.latlng.lng);
        pick.current(round(e.latlng.lat), round(e.latlng.lng));
      });
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, [attribution]);

  // Typing coordinates by hand (or choosing a search result) moves the pin.
  useEffect(() => {
    if (lat == null || lng == null || !map.current) return;
    const current = marker.current?.getLatLng();
    if (current && round(current.lat) === round(lat) && round(current.lng) === round(lng)) return;
    import("leaflet").then(({ default: L }) => {
      if (!map.current) return;
      if (marker.current) marker.current.setLatLng([lat, lng]);
      else
        marker.current = L.marker([lat, lng], {
          draggable: true,
          icon: L.divIcon({ className: "", html: '<span class="life-pin life-pin-want"></span>', iconSize: [22, 22], iconAnchor: [11, 22] }),
        }).addTo(map.current);
      map.current.setView([lat, lng], Math.max(map.current.getZoom(), 15));
    });
  }, [lat, lng]);

  return <div ref={container} className="life-map isolate h-72 w-full overflow-hidden rounded-2xl border border-white/10" data-testid="picker-map" />;
}
