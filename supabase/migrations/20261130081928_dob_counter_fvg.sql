-- Gegen-FVG-M1-Sperre je Instrument und POI-Art (src/dobGuardrails.js, counterFvg); null = aus.
alter table public.dob_guardrails add column if not exists counter_fvg jsonb;
