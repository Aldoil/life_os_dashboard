"use client";

import { useMemo } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import type { FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlas from "world-atlas/countries-110m.json";
import { atlasIso, countryName } from "../countries";

const WIDTH = 960;
const HEIGHT = 480;

type Props = {
  states: Map<string, "want" | "visited">;
  locale: string;
  labels: { want: string; visited: string; aria: string };
  onPick: (code: string) => void;
};

/** Offline outline map (world-atlas 110m). Selected countries are filled blue. */
export function WorldMap({ states, locale, labels, onPick }: Props) {
  const shapes = useMemo(() => {
    const topology = atlas as unknown as Topology;
    const collection = feature(
      topology,
      topology.objects.countries as GeometryCollection<{ name: string }>,
    ) as unknown as FeatureCollection<Geometry, { name: string }>;
    const land = { ...collection, features: collection.features.filter((f) => f.properties.name !== "Antarctica") };
    const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], land);
    const path = geoPath(projection);
    return land.features.flatMap((f) => {
      const d = path(f);
      return d ? [{ key: String(f.id ?? f.properties.name), d, code: atlasIso(f.properties.name) }] : [];
    });
  }, []);

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={labels.aria} className="h-auto w-full" data-testid="world-map">
      {shapes.map(({ key, d, code }) => {
        const state = code ? states.get(code) : undefined;
        const name = code ? countryName(code, locale) : null;
        return (
          <path
            key={key}
            d={d}
            data-iso={code ?? undefined}
            data-state={state ?? "none"}
            onClick={code ? () => onPick(code) : undefined}
            className={`transition-colors ${code ? "cursor-pointer" : ""} ${
              state === "visited"
                ? "fill-emerald-500/80 hover:fill-emerald-400"
                : state === "want"
                  ? "fill-blue-500/40 hover:fill-blue-400/60"
                  : "fill-white/[0.08] hover:fill-white/20"
            }`}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={0.5}
          >
            {name ? (
              <title suppressHydrationWarning>
                {name}
                {state ? ` — ${labels[state]}` : ""}
              </title>
            ) : null}
          </path>
        );
      })}
    </svg>
  );
}
