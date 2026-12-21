# Logical PostgreSQL data model

This is a schema specification, not an executable migration. G1 creates shared tables; each domain gate adds its tables, constraints and RLS. Generate types from migrations. UUID PK, `user_id uuid not null references auth.users(id)` on every private row; composite FK `(user_id, parent_id)` to parent's unique `(user_id,id)` to prevent cross-owner links. Timestamps `timestamptz` UTC; date-only local calendar days `date`; timestamps for original source and ingestion separately. Monetary values `numeric(24,8)` with ISO currency, quantity `numeric(24,10)`, never floats for money; round only UI. Distance meters, duration seconds, HR bpm, HRV ms, stress native scale, null unknown. JSONB only for bounded validated metadata; no raw payload dumps by default.

## Shared
| Table | Columns beyond common id/user_id/created_at/updated_at | Constraints |
|---|---|---|
| profiles | locale, timezone, base_currency, default_city_id, units, week_start | one/user |
| dashboard_widgets | mode, widget_key, position, size, visible, privacy_level, config | unique user/mode/key; supported sizes |
| integration_connections | provider, external_account_ref, enabled, state, capabilities, expires_at, last_success_at, next_due_at | unique user/provider/account |
| integration_secrets | connection_id, encrypted_blob, nonce, key_version | one/connection; server role only; encrypted AEAD |
| sync_checkpoints | connection_id, scope, cursor, coverage_start/end, lease_until, lease_owner | unique connection/scope |
| sync_runs | connection_id, scope, started_at, ended_at, status, counts, sanitized_error_code | index connection/started_at |
| import_batches | domain, source, file_sha256, status, row_count, error_count | unique user/domain/source/file hash; no original bank file stored |
| import_issues | batch_id, row_index, error_code, candidate_id, resolved_at | no sensitive payload in logs |

## Sport
| Table | Key fields | Constraints |
|---|---|---|
| activities | sport_type, start_at, local_date, elapsed_sec, moving_sec, distance_m, avg_hr, max_hr, elevation_m, avg_power_w, title, source, external_id | unique provider/account/external id, nonnegative metrics |
| activity_sources | activity_id, connection_id, provider_external_id, source_rank | unique connection/provider_external_id |
| health_daily | local_date, provider, sleep_sec, sleep_score, resting_hr, avg_stress, hrv_ms, body_battery_latest, body_battery_at, steps | unique user/provider/date, score bounds where documented |
| sleep_sessions | source_id, start_at, end_at, wake_date, duration_sec, phases, score | unique provider/source id; end > start |
| performance_metrics | metric_type, sport_type, observed_at, local_date, value, unit, provider | unique provider/metric/sport/observation key |
| training_weeks | week_start, title, version, status, notes | unique user/week/version, one active per week |
| planned_workouts | training_week_id, client_ref, local_date, start_at nullable, sport_type, title, target_duration_sec, target_distance_m, intensity, notes, status | unique week/client_ref, check >=0 |
| workout_matches | planned_workout_id, activity_id, match_method, confirmed_at | one activity linked at most once; one workout can have multiple explicitly confirmed activities |
| races | title, sport_type, race_date, start_at nullable, location, distance_m, target_time_sec, status, result_activity_id | race_date required |

## Planner
| Table | Key fields | Constraints |
|---|---|---|
| calendars | connection_id, external_id, name, color, selected, sync_cursor | unique connection/external_id |
| calendar_events | calendar_id, external_uid, recurrence_id, start_at/end_at nullable, all_day, start_date/end_date nullable, title, status, source_updated_at | unique calendar/uid/recurrence key (non-null sentinel); exclusive all-day end |
| tasks | title, notes, priority, status, due_date, due_at, completed_at, goal_id nullable | consistent completed status |
| goals | title, parent_id nullable, period_start/end, metric_key nullable, target, unit, status, manual_progress | same-owner parent; detect cycles; target >0 where numeric |
| habits | title, cadence, target_count, active | P1 |
| habit_logs | habit_id, local_date, count | unique habit/date; P1 |
| reminders | task_id nullable, fire_at, status, fired_at | P0 in-app; dedup by id |

## Finance
| Table | Key fields | Constraints |
|---|---|---|
| bank_accounts | connection_id nullable, external_id, institution, display_name, currency, account_type, include_in_totals, is_manual | provider key unique; no full IBAN needed |
| balance_snapshots | account_id, observed_at, amount, balance_kind, currency, source | unique account/time/kind/source; current vs available not conflated |
| transactions | account_id, external_id nullable, booked_date, value_date nullable, booked_at nullable, amount_signed, currency, original_amount/currency nullable, merchant, description, status, category_id, categorization_origin, fingerprint | provider ID unique per account when available; candidate fingerprint not hard unique |
| categories | name_pl, name_en, type, color, parent_id | seed defaults; editable |
| category_rules | priority, normalized_match, category_id, enabled | deterministic ordered rules |
| transfer_links | debit_tx_id, credit_tx_id, method, confirmed_at, confidence | each side in at most one confirmed transfer; both owner |
| refund_links | refund_tx_id, expense_tx_id, confirmed_at | manual/verified matching; no double counting |

## Markets
| Table | Key fields | Constraints |
|---|---|---|
| instruments | symbol, exchange/MIC, currency, ISIN nullable, asset_type, name, provider_mapping, enabled | identity includes exchange + currency; provider mapping validated |
| watchlist_items | instrument_id, position, group_name | unique user/instrument |
| market_quotes | instrument_id, provider, observed_at, price, currency, delay_type | unique instrument/provider/time |
| market_bars | instrument_id, provider, interval, bar_at, open, high, low, close, volume nullable, adjustment | unique instrument/provider/interval/bar_at; validate OHLC |
| portfolios | name, broker, base_currency | default XTB |
| portfolio_events | portfolio_id, instrument_id nullable, kind, event_at, quantity nullable, unit_price nullable, trade_currency, gross_amount, fee_amount, fee_currency, cash_amount, source_ref, import_batch_id | unique broker event ID when present; kinds buy/sell/dividend/fee/deposit/withdrawal/split/opening_balance; validate by kind |
| fx_rates | currency, base_currency, rate_date, rate, provider | unique currency/base/date/provider; positive rate |
| portfolio_snapshots | portfolio_id, as_of_date, value_pln, cash_pln, coverage_status, missing_instruments | derived, recomputable; only if licensed data storage permits |

## Weather
`weather_locations(id,user_id,name,lat,lon,timezone)`; `weather_snapshots(location_id,provider,fetched_at,forecast_payload,aq_payload,expires_at)` bounded validated fields; retain recent forecasts only (e.g. 7 days). Source/model and forecast issue time if available.

## Privacy and indices
RLS SELECT/INSERT/UPDATE/DELETE require `auth.uid() = user_id` and approved owner + MFA where required; integration secrets/checkpoints and cron-only tables inaccessible to browser; server uses privileged role only for narrow sync paths after verified owner/connection. Index every FK and user/date range used by lists. Views use security_invoker or authenticated server service; avoid definer leakage. No unbounded SELECT or provider raw payload. Currency conversions preserve original transaction and rate provenance. Local calendar dates calculated in configured timezone (event's own timezone when appropriate). Tests for DST, duplicate imports, overlapping sync and cross-owner FK.
