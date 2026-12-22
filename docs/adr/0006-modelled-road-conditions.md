# ADR-0006 — Modelled road conditions in G2

Status: accepted by owner, 2026-12-22.

## Context

The owner requested road weather conditions. Two official paths were verified:

- Open-Meteo's ECMWF endpoint provides global forecast fields including surface temperature,
  precipitation type (including freezing rain/drizzle), precipitation, snowfall and wind gusts.
- GDDKiA's Krajowy Punkt Dostępowy publishes actual national-road conditions via DATEX II, but requires
  registration, client-certificate authentication and a substantially larger SOAP/WebService adapter.

GDDKiA covers national roads rather than every street near the selected weather location.

## Decision

- Add a compact, global road-conditions forecast using the official Open-Meteo ECMWF endpoint.
- Label it as a model forecast, not a road-surface measurement or safety guarantee.
- Derive neutral condition labels with deterministic rules:
  - active freezing rain/drizzle: high;
  - snow: caution, or high from 1 cm/h;
  - precipitation with forecast surface temperature at or below 0.5°C: possible icing;
  - gusts from 50 km/h or any other active precipitation: caution;
  - no active rule: no elevated risk detected;
  - absent fields remain unknown, never zero.
- Require positive forecast precipitation before acting on `precipitation_type`, because ECMWF may retain
  a type code while the hourly amount is zero.
- Keep failure isolated: road data must never make the general weather response unavailable.
- Defer GDDKiA DATEX II to a later optional adapter after the owner obtains access and a client certificate.

## Consequences

The card is useful worldwide and requires no new secret. It describes the model grid around the selected
location, not a particular road segment. Actual GDDKiA conditions may later supplement it for Polish
national roads, with separate source, timestamp and coverage labels.
