-- US500 (FXCM SPX500) als viertes Instrument: Kerzen, Ziel-Beobachtungen, DOB-Pin und Setup-Quelle. Alarme bleiben unberührt.
alter table public.fxcm_candles drop constraint fxcm_candles_instrument_check;
alter table public.fxcm_candles add constraint fxcm_candles_instrument_check
  check (instrument in ('GBPUSD', 'EURUSD', 'XAUUSD', 'US500'));
alter table public.checklist_target_observations drop constraint checklist_target_observations_instrument_check;
alter table public.checklist_target_observations add constraint checklist_target_observations_instrument_check
  check (instrument in ('GBPUSD', 'EURUSD', 'XAUUSD', 'US500'));

-- Nur die Instrumentliste der beiden Prüffunktionen erweitern; ihr übriger Text bleibt die Fassung in der Datenbank.
do $$
declare fn record; def text;
begin
  for fn in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('valid_double_order_block_pin', 'valid_ts_source_snapshot') loop
    def := pg_get_functiondef(fn.oid);
    if position('(''XAUUSD'',''GBPUSD'',''EURUSD'')' in def) = 0 then
      raise exception 'Instrumentliste in % nicht gefunden', fn.proname;
    end if;
    execute replace(def, '(''XAUUSD'',''GBPUSD'',''EURUSD'')', '(''XAUUSD'',''GBPUSD'',''EURUSD'',''US500'')');
  end loop;
end $$;
