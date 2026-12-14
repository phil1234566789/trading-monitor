-- Gold-Short 12.11.2026, Entry 14:09 Berlin (Lauf dob-setup-v4): Philips Mustertrade-Pin zeigt auf seine Dealing Range.
-- Verknüpft wird über den laufunabhängigen dob_trade_key, ein Neulauf lässt sie stehen.
update public.pin_context set dealing_range_id=152
where kind='dob_trade' and dob_trade_key='XAUUSD:short:1794488940:3938:3948.35' and dealing_range_id is null;
