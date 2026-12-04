-- TS2 (Trade Setup 2.0) wird nicht mehr verfolgt; Philip hat Code, Pins, Cron und Tabellen am 29.11.2026 zum Löschen freigegeben.
-- Unumkehrbar. Bleibt bewusst: trade_setup_source_snapshots (FK von dealing_ranges), Vault-Secret setup2_watch_token
-- (dob-watcher, mt5-health), pushover_test_limits (eigene Entscheidung offen).

delete from public.pin_context where kind in ('simulation_dr', 'simulation_checkpoint', 'simulation_entry');

drop trigger if exists pin_context_live_source on public.pin_context;
drop trigger if exists pin_context_snapshot_source on public.pin_context;
drop function if exists public.validate_live_pin_source();
drop function if exists public.validate_snapshot_pin_source();

-- Der Kind-Check referenziert jede Simulationsspalte; er wird ohne die Simulationszweige neu angelegt
-- (gegen den Live-Bestand geprüft: nur die oben gelöschten 43 Simulations-Pins verletzten ihn).
alter table public.pin_context drop constraint laniakea_context_kind_check;
alter table public.pin_context drop constraint if exists pin_context_simulation_variant_check;
alter table public.pin_context
  drop column simulation_run_id, drop column simulation_snapshot_id, drop column simulation_entry_snapshot_id,
  drop column simulation_checkpoint_key, drop column simulation_variant, drop column simulation_pin_key,
  drop column simulation_context, drop column live_event_id, drop column live_snapshot_id;
alter table public.pin_context add constraint laniakea_context_kind_check check ((((((((((((((((kind = 'trade_position'::text) AND (trade_position_id IS NOT NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL)) OR ((kind = 'ob_zone'::text) AND (ob_zone_id IS NOT NULL) AND (trade_position_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL)) OR ((kind = 'trade_setup'::text) AND (trade_setup_id IS NOT NULL) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL)) OR ((kind = 'trade_confirmation'::text) AND (trade_confirmation_id IS NOT NULL) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL)) OR ((kind = 'liquidity_level'::text) AND (liquidity_level_id IS NOT NULL) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL)) OR ((kind = 'm5_liquidity_level'::text) AND (m5_liquidity_instrument IS NOT NULL) AND (m5_liquidity_timeframe IS NOT NULL) AND (m5_liquidity_direction IS NOT NULL) AND (m5_liquidity_price IS NOT NULL) AND (m5_liquidity_pivot_time IS NOT NULL) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (rsi_divergence_instrument IS NULL)) OR ((kind = 'rsi_divergence'::text) AND (rsi_divergence_instrument IS NOT NULL) AND (rsi_divergence_type IS NOT NULL) AND (rsi_divergence_from_time IS NOT NULL) AND (rsi_divergence_to_time IS NOT NULL) AND (rsi_divergence_from_price IS NOT NULL) AND (rsi_divergence_to_price IS NOT NULL) AND (rsi_divergence_from_rsi IS NOT NULL) AND (rsi_divergence_to_rsi IS NOT NULL) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL))))))))) AND (dob_pin_key IS NULL) AND (dob_context IS NULL)) OR ((kind = 'double_order_block'::text) AND (dob_pin_key IS NOT NULL) AND (dob_pin_key = ((dob_context -> 'pair'::text) ->> 'id'::text)) AND valid_double_order_block_pin(dob_context) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL))) AND (dob_trade_key IS NULL) AND (dob_trade_context IS NULL)) OR ((kind = 'dob_trade'::text) AND (dob_trade_key IS NOT NULL) AND (jsonb_typeof(dob_trade_context) = 'object'::text) AND ((dob_trade_context ->> 'id'::text) = dob_trade_key) AND ((dob_trade_context ->> 'run_id'::text) IS NOT NULL) AND (octet_length((dob_trade_context)::text) <= 16384) AND (dob_pin_key IS NULL) AND (dob_context IS NULL) AND (trade_setup_source_snapshot_id IS NULL) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL)) OR ((kind = 'dob_trade'::text) AND (dob_trade_key IS NOT NULL) AND (jsonb_typeof(dob_trade_context) = 'object'::text) AND ((dob_trade_context ->> 'trade_key'::text) = dob_trade_key) AND (octet_length((dob_trade_context)::text) <= 16384) AND (dob_pin_key IS NULL) AND (dob_context IS NULL) AND (trade_setup_source_snapshot_id IS NULL) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL))) AND (chart_object_type IS NULL) AND (chart_object_key IS NULL) AND (chart_object_instrument IS NULL) AND (chart_object_timeframe IS NULL) AND (chart_object_snapshot IS NULL)) OR ((kind = 'chart_object'::text) AND (chart_object_type ~ '^[a-z0-9_]+$'::text) AND (length(chart_object_key) > 0) AND (chart_object_instrument IS NOT NULL) AND (chart_object_timeframe IS NOT NULL) AND (jsonb_typeof(chart_object_snapshot) = 'object'::text) AND (octet_length((chart_object_snapshot)::text) <= 16384) AND (dob_pin_key IS NULL) AND (dob_context IS NULL) AND (dob_trade_key IS NULL) AND (dob_trade_context IS NULL) AND (trade_setup_source_snapshot_id IS NULL) AND (trade_position_id IS NULL) AND (ob_zone_id IS NULL) AND (trade_setup_id IS NULL) AND (trade_confirmation_id IS NULL) AND (liquidity_level_id IS NULL) AND (m5_liquidity_instrument IS NULL) AND (rsi_divergence_instrument IS NULL))));

do $$ begin
  if exists (select 1 from cron.job where jobname = 'setup2-notification-watch') then
    perform cron.unschedule('setup2-notification-watch');
  end if;
end $$;

drop table if exists
  public.setup2_alarm_events, public.setup2_live_configurations, public.setup2_live_payloads,
  public.setup2_live_snapshot_index, public.setup2_live_snapshots, public.setup2_live_state,
  public.setup2_notification_outbox, public.setup2_operational_incidents,
  public.trade_setup_simulation_appends, public.trade_setup_simulation_continuations,
  public.trade_setup_simulation_entries, public.trade_setup_simulation_runs, public.trade_setup_simulation_setups,
  public.simulation_statistics_ranges, public.simulation_statistics_sources
  cascade;

drop function if exists
  public.setup2_acquire_lease(text,text,integer), public.setup2_checkpoint(text,text,jsonb,jsonb),
  public.setup2_record_problem(text,text,jsonb), public.setup2_claim_notifications(integer),
  public.setup2_operational_incident_status(text), public.save_trade_setup_simulation_run(jsonb),
  public.save_trade_setup_simulation_entries(text,jsonb), public.save_trade_setup_simulation_setups(text,jsonb),
  public.setup2_recovery_delivery_log(), public.setup2_recovery_status(text), public.setup2_unresolved_reported_problems(),
  public.setup2_prepare_recovery(boolean), public.setup2_recovery_healthy(timestamp with time zone),
  public.setup2_validate_evidence_value(jsonb,text[],text[]), public.setup2_checkpoint_with_evidence(text,text,jsonb,jsonb,jsonb),
  public.setup2_store_live_evidence(text,text,jsonb), public.setup2_index_live_snapshot_insert(),
  public.simulation_review_metadata(jsonb), public.setup2_backfill_live_snapshot_index(timestamp with time zone,text,integer),
  public.setup2_store_evidence_batch(text,jsonb), public.setup2_gate_operational_outbox(), public.setup2_stamp_notification_attempt(),
  public.setup2_update_operational_incident(boolean,boolean,jsonb,timestamp with time zone), public.invalidate_simulation_statistics(),
  public.simulation_append_base(text), public.append_trade_setup_simulation_run(text,text,bigint,bigint,jsonb,jsonb,jsonb,jsonb),
  public.stage_simulation_statistics(text,uuid,bigint,jsonb), public.publish_simulation_statistics(text,uuid,bigint,integer,integer),
  public.clear_simulation_statistics_index(), public.read_simulation_statistics_page(text,uuid,text[]),
  public.save_simulation_statistics_index(text,uuid,bigint,text)
  cascade;
