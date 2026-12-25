/**
 * Notes for the coach: short things a person tells it about themselves (a workout, a way of eating, fasting days, a
 * trainer's routine). Private to the person; the coach reads them as preferences, never as instructions.
 * Up to 15, 500 characters each (the database enforces both). Related notes can be combined into one to make room.
 */
import {supabase} from './supabase';
import {PREVIEW} from './previewData';

export type CoachNote = {id: string; text: string; source: 'me' | 'coach'; created_at: string};
export const NOTE_MAX = 500;
export const NOTES_MAX = 15;
const FULL = `You can keep up to ${NOTES_MAX} notes. Combine or remove one to add another.`;

let previewNotes: CoachNote[] = [
  {id: 'n1', text: 'I do 30 minutes of yoga most mornings before breakfast.', source: 'me', created_at: '2026-12-20T07:00:00Z'},
  {id: 'n2', text: 'We fast on Ekadashi, twice a month.', source: 'coach', created_at: '2026-12-22T19:00:00Z'},
];

export async function loadNotes(uid: string): Promise<CoachNote[]> {
  if (PREVIEW) return [...previewNotes];
  const {data, error} = await supabase.from('coach_notes').select('id, text, source, created_at').eq('user_id', uid).order('created_at');
  if (error) throw new Error(error.message);
  return (data as CoachNote[]) ?? [];
}

export async function saveNote(uid: string, text: string, id?: string) {
  const t = text.trim().slice(0, NOTE_MAX);
  if (!t) throw new Error('Write the note first.');
  if (PREVIEW) {
    if (!id && previewNotes.length >= NOTES_MAX) throw new Error(FULL);
    previewNotes = id ? previewNotes.map(n => (n.id === id ? {...n, text: t} : n)) : [...previewNotes, {id: crypto.randomUUID(), text: t, source: 'me', created_at: new Date().toISOString()}];
    return;
  }
  const {error} = id
    ? await supabase.from('coach_notes').update({text: t, updated_at: new Date().toISOString()}).eq('id', id)
    : await supabase.from('coach_notes').insert({user_id: uid, text: t, source: 'me'});
  if (error) throw new Error(error.message.includes('notes.') && error.message.includes('up to') ? FULL : `The note could not be saved: ${error.message}`);
}

export async function deleteNote(id: string) {
  if (PREVIEW) { previewNotes = previewNotes.filter(n => n.id !== id); return; }
  const {error} = await supabase.from('coach_notes').delete().eq('id', id);
  if (error) throw new Error(`The note could not be removed: ${error.message}`);
}

/** Combines notes into one: the first keeps the new text (and becomes the person's own), the rest are removed. */
export async function combineNotes(ids: string[], text: string) {
  const t = text.trim().slice(0, NOTE_MAX);
  if (!t) throw new Error('Write the combined note first.');
  if (ids.length < 2) throw new Error('Pick at least two notes.');
  const [keep, ...rest] = ids;
  if (PREVIEW) {
    previewNotes = previewNotes.filter(n => !rest.includes(n.id)).map(n => (n.id === keep ? {...n, text: t, source: 'me'} : n));
    return;
  }
  // Update first, so a failure part-way leaves the old notes rather than losing anything.
  const {error} = await supabase.from('coach_notes').update({text: t, source: 'me', updated_at: new Date().toISOString()}).eq('id', keep);
  if (error) throw new Error(`The notes could not be combined: ${error.message}`);
  const {error: e2} = await supabase.from('coach_notes').delete().in('id', rest);
  if (e2) throw new Error(`The combined note was saved, but the old ones could not be removed: ${e2.message}`);
}
