# Weather (P0)

Open-Meteo forecast; GIOŚ measured PM2.5/PM10 + official Polish index for Poznań (promoted from P1 to G2 by ADR-0004), with Open-Meteo/CAMS AQ only as a labelled fallback. Default Poznan, select city and coordinate/timezone; geocoding verified from provider docs. No live location permission required. Current temp/feels-like/weather code, humidity, wind direction/speed/gust, precipitation, sunrise/sunset, UV, hourly 24–48h, daily 7–14 days subject to available range; source/attribution, station, update timestamp, unit and timezone on detail. City choices stored per user. AQI missing -> no inference from PM or fabricated grade.

Outdoor conditions: match scheduled outdoor workout location (default city if not specified, labeled) and local start hour to forecast valid time. If no start/time/forecast coverage, show unavailable. Show temperature, rain probability, wind/gust and AQI; descriptive rules with thresholds clearly documented/configurable, not safety guarantees. No official severe warning claims unless official warning source integrated. Never present model AQ as measured. Forecast horizon and issued date labeled.

Road conditions: a separate Open-Meteo ECMWF model forecast uses surface temperature, precipitation type,
precipitation, snowfall and gusts. Deterministic labels and thresholds are recorded in ADR-0006. It is not
a road-station measurement or safety guarantee. Missing fields remain unknown and this optional request
must not fail the main weather response. Actual GDDKiA DATEX II conditions are deferred until registered
client-certificate access is available.

Acceptance: 2 cities, hourly chart, daily table, AQ source/scale, timezone, DST, road model source/time and
null fallback, past/future workout outside horizon, missing model field, stale cache, weather provider
failure. Weather accessible independent of sport.
