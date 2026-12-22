# ADR-0004 — GIOŚ measured air quality in G2

Status: accepted by owner, 2026-12-22.

## Context

The initial G2 weather screen used Open-Meteo/CAMS modelled air quality. The owner requested a cleaner
weather experience and measured air quality where available. `docs/modules/weather.md` originally placed
GIOŚ in P1, so using it in G2 is an explicit reprioritisation.

Official GIOŚ documentation was verified at `https://powietrze.gios.gov.pl/pjp/content/api`. The legacy
API was retired on 2025-06-30; LIFE OS uses only the current `/pjp-api/v1/rest/...` endpoints.

Verified live on 2026-12-22:

- station `WpPoznDabrow` (ID 944), Poznań, ul. Dąbrowskiego;
- automatic hourly PM10 sensor 6085 and PM2.5 sensor 20176;
- official Polish air-quality index endpoint for station 944;
- current values are preliminary measurements and GIOŚ may verify them later.

## Decision

- Use GIOŚ measured PM2.5, PM10 and the official Polish index as the primary air-quality source for
  Poznań.
- Keep Open-Meteo/CAMS only as a labelled model fallback when GIOŚ is unavailable.
- Never present model output as a station measurement.
- Show the station and preliminary-data caveat in the UI.
- Keep the adapter server-only, validate responses with Zod and use bounded timeouts/no-store requests.

## Consequences

- Air quality is more locally relevant and clearly sourced, but represents one station rather than the
  whole city.
- Additional cities require explicit station discovery and sensor verification; no station IDs may be
  invented or inferred.
- GIOŚ availability must not block weather: forecast remains usable with a clearly labelled fallback.
