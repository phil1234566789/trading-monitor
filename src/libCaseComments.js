// Philips Urteil + Kommentar je Lib-Fall (Tabelle lib_case_comments). Agenten lesen offene: resolved_at is null.
import { supabase } from './supabaseClient.js';
import { fetchAllRows } from './dbReadPaging.js';

export const VERDICTS = { passt: 'passt', passt_nicht: 'passt nicht' };

export async function fetchLibCaseComments() {
  const { data, error } = await fetchAllRows((from, to) => supabase.from('lib_case_comments').select('*').order('case_key').range(from, to));
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.case_key, r]));
}

// Leeres Urteil und leerer Text löschen den Eintrag; jede Änderung von Philip öffnet ihn wieder (resolved_at null).
export async function saveLibCaseComment({ key, fn, name }, { verdict, comment }) {
  const text = comment.trim();
  if (!verdict && !text) {
    const { error } = await supabase.from('lib_case_comments').delete().eq('case_key', key);
    if (error) throw error;
    return null;
  }
  const row = { case_key: key, fn, case_name: name, verdict: verdict || null, comment: text, updated_at: new Date().toISOString(), resolved_at: null };
  const { data, error } = await supabase.from('lib_case_comments').upsert(row, { onConflict: 'case_key' }).select().single();
  if (error) throw error;
  return data;
}
