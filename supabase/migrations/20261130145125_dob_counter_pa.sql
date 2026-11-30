alter table public.dob_guardrails add column if not exists counter_pa jsonb;
comment on column public.dob_guardrails.counter_pa is 'Gegen-Price-Action vor Entry (src/dobGuardrails.js counterPa): {enabled, window 1-5 M5, min:{hammer,star}}';
-- Merkmal features.counter_pa der Läufe v3d (XAU/GBP/EUR) einmalig aus fxcm_candles nachgetragen (dobTradeFeatures), Trades unverändert.
