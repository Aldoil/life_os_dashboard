"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LeafletMap, LayerGroup, Marker } from "leaflet";
import type { Place } from "../types";
import { withCoordinates } from "../places";

type Props = {
  places: Place[];
  focusId: string | null;
  onSelect: (id: string) => void;
  attribution: string;
};

/** Detailed OpenStreetMap map (zoomable). Pins are plain CSS markers: no image assets are needed. */
export default function PlacesMap({ places, focusId, onSelect, attribution }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    const markerStore = markers.current;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !container.current || map.current) return;
      map.current = L.map(container.current, { worldCopyJump: true }).setView([50, 15], 4);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution,
      }).addTo(map.current);
      layer.current = L.layerGroup().addTo(map.current);
      map.current.fire("life:ready");
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      layer.current = null;
      markerStore.clear();
    };
  }, [attribution]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      // The map may still be initialising on first render: retry shortly.
      for (let i = 0; i < 20 && !layer.current && !cancelled; i += 1) await new Promise((r) => setTimeout(r, 50));
      if (cancelled || !map.current || !layer.current) return;
      layer.current.clearLayers();
      markers.current.clear();
      const pins = withCoordinates(places);
      for (const place of pins) {
        const marker = L.marker([place.lat, place.lng], {
          title: place.name,
          icon: L.divIcon({
            className: "",
            html: `<span class="life-pin life-pin-${place.status}" data-testid="pin"></span>`,
            iconSize: [22, 22],
            iconAnchor: [11, 22],
            popupAnchor: [0, -20],
          }),
        });
        const body = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = place.name;
        body.append(title);
        const detail = [place.city, place.cuisine, place.venueStyle].filter(Boolean).join(" · ");
        if (detail) {
          const small = document.createElement("div");
          small.textContent = detail;
          body.append(small);
        }
        marker.bindPopup(body);
        marker.on("click", () => select.current(place.id));
        marker.addTo(layer.current);
        markers.current.set(place.id, marker);
      }
      if (pins.length) {
        map.current.fitBounds(
          L.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number])),
          { padding: [40, 40], maxZoom: 13 },
        );
      } else {
        map.current.setView([50, 15], 4);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [places]);

  useEffect(() => {
    if (!focusId || !map.current) return;
    const marker = markers.current.get(focusId);
    if (!marker) return;
    map.current.setView(marker.getLatLng(), Math.max(map.current.getZoom(), 14));
    marker.openPopup();
  }, [focusId]);

  return <div ref={container} className="life-map isolate h-[26rem] w-full overflow-hidden rounded-3xl border border-white/10" data-testid="places-map" />;
}
