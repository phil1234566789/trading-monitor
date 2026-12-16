-- Schalter „Eine Position gleichzeitig“ je Instrument + POI-Art (src/dobOnePosition.js dobRowsGuardrailReasons). Default an = bisheriges Verhalten.
alter table public.dob_guardrails add column if not exists one_position boolean not null default true;
comment on column public.dob_guardrails.one_position is 'Eine Position gleichzeitig (src/dobOnePosition.js): aus = kein Sperrgrund openPosition';
