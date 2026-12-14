-- Eine Position gleichzeitig im dob-watcher: Position eines echten Entry-Alarms (Richtung, Entry, SL, SL-Algo-Stopp, TP in R,
-- SL auf Entry ab R). Der Watcher liest die letzte gesendete je Instrument und POI-Familie und sperrt neue Entry-Alarme, solange
-- sie läuft (status suppressed, error openPosition). Alte Zeilen bleiben ohne Position und sperren nichts.
alter table public.dob_alarm_events add column position jsonb;
