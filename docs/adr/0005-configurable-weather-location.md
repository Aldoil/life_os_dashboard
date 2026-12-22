# ADR-0005 — Configurable weather location and nearest GIOŚ station

Status: accepted by owner, 2026-12-22.

## Context

G2 initially fixed weather and measured air quality to Poznań. The owner requested manual city selection
and optional device location without continuous tracking. GIOŚ remains useful only when a sufficiently
nearby station has current particulate measurements.

## Decision

- Keep Poznań as the explicit default and reset option.
- Allow manual city search through the server-only Open-Meteo geocoding adapter.
- Request browser geolocation only after an explicit click, save the result and never track location on
  startup or in the background.
- Store authenticated preferences in the owner-scoped, AAL2-protected `owner_profile` row. Local preview
  uses a first-party cookie/local storage and never writes anonymously to hosted Supabase.
- For Polish or device-derived coordinates, try GIOŚ stations ordered by Haversine distance, accepting
  only current PM2.5/PM10 measurements within 50 km. Show station name and distance.
- Fall back to clearly labelled Open-Meteo/CAMS model data when no qualifying measurement is available.
  Weather remains usable if GIOŚ fails.

## Consequences

- Device coordinates are shared with Open-Meteo for weather and, server-side, compared with the public
  GIOŚ station list. The privacy note is visible before the user chooses geolocation.
- GIOŚ station and sensor metadata may be cached for 24 hours; current measurements and index are not
  cached.
- A selected foreign city skips GIOŚ. A device location with unknown country may attempt station lookup,
  but the 50 km radius prevents an unrelated Polish measurement from being shown.
