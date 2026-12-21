# Weather (P0)

Open-Meteo forecast and AQI; optional GIOS measurement P1. Default Poznan, select city and coordinate/timezone; geocoding verified from provider docs. No live location permission required. Current temp/feels-like/weather code, humidity, wind direction/speed/gust, precipitation, sunrise/sunset, UV, hourly 24–48h, daily 7–14 days subject to available range; PM2.5/PM10 and European AQI (explicit scale, model forecast vs station measured). Source/attribution, update timestamp, unit and timezone on detail. City choices stored per user. AQI missing -> no inference from PM or fabricated grade.

Outdoor conditions: match scheduled outdoor workout location (default city if not specified, labeled) and local start hour to forecast valid time. If no start/time/forecast coverage, show unavailable. Show temperature, rain probability, wind/gust and AQI; descriptive rules with thresholds clearly documented/configurable, not safety guarantees. No official severe warning claims unless official warning source integrated. Never present model AQ as measured. Forecast horizon and issued date labeled.

Acceptance: 2 cities, hourly chart, daily table, AQ source/scale, timezone, DST, past/future workout outside horizon, missing model field, stale cache, weather provider failure. Weather accessible independent of sport.
