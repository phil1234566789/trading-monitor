-- Route d (M1-Engulfing am zweiten M5-OB, Trade-Setup 3.0 / Lauf dob-setup-v4) neben a und b zulassen.
alter table public.dob_trade_setups drop constraint dob_trade_setups_route_check;
alter table public.dob_trade_setups add constraint dob_trade_setups_route_check check (route in ('a','b','d'));
