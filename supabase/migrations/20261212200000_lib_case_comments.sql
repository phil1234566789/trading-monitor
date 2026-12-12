-- Philips Urteil und Kommentar je Lib-Fall (Seite #/lib-dokumentation, src/libCaseComments.js). Agenten lesen offene Kommentare
-- (resolved_at is null) aus anderen Sessions; Schlüssel ist fn + Fallname (libDocsCases.js caseKey), nicht der Index, der beim Einfügen wandert.
-- Neue Tabelle, rein additiv. Schreibzugriff für anon wie laniakea_context: das Dashboard speichert direkt aus dem Browser.
create table public.lib_case_comments (
  case_key text primary key,
  fn text not null,
  case_name text not null,
  verdict text check (verdict in ('passt', 'passt_nicht')),
  comment text not null default '',
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

alter table public.lib_case_comments enable row level security;
create policy lib_case_comments_read on public.lib_case_comments for select to anon, authenticated using (true);
create policy lib_case_comments_write on public.lib_case_comments for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.lib_case_comments to anon, authenticated;
grant all on public.lib_case_comments to service_role;
