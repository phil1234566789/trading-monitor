-- US500 in der DOB-Statistik: je POI-Art eine Konfigzeile „nichts gesperrt, TP 2R“. Alarm aus, weil der Spalten-Default „an“ ist und
-- die Seite sonst einen Alarm anzeigt, den es für US500 nicht gibt.
insert into public.dob_guardrails (instrument, poi_type, counter_dob_mode, counter_candles_mode, alarm_enabled)
values ('US500', 'htf_ob', 'off', 'off', false), ('US500', 'lq_sweep', 'off', 'off', false)
on conflict (instrument, poi_type) do nothing;
