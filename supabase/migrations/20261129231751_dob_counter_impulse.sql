-- Gegenimpuls-Sperre je Instrument und POI-Art (src/dobGuardrails.js, counterImpulse); null = aus, Schwelle 2 H1-ATR ohne Zwischen-Pivot.
alter table public.dob_guardrails add column if not exists counter_impulse jsonb;
