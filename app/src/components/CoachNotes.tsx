/**
 * "What the coach knows about you": short notes the person adds, or the coach saves after they say yes. Each can be
 * changed or removed here, so nothing about them is hidden. Private to the person.
 */
import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {TextArea} from '@astryxdesign/core/TextArea';
import {List, ListItem} from '@astryxdesign/core/List';
import {deleteNote, loadNotes, NOTE_MAX, NOTES_MAX, saveNote, type CoachNote} from '../lib/coachNotes';
import {track} from '../lib/analytics';
import {TapCue} from './TapCue';

export function CoachNotes({uid}: {uid: string}) {
  const [notes, setNotes] = useState<CoachNote[] | null>(null);
  const [editing, setEditing] = useState<{id?: string; text: string} | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{status: 'error' | 'success'; text: string} | null>(null);
  const load = useCallback(() => loadNotes(uid).then(setNotes, () => setNotes([])), [uid]);
  useEffect(() => { load(); }, [load]);

  const close = () => { setEditing(null); setConfirmRemove(false); };
  const save = async () => {
    if (!editing) return;
    setBusy(true); setNote(null);
    try {
      await saveNote(uid, editing.text, editing.id);
      track('coach_note_saved', {edited: !!editing.id});
      setNote({status: 'success', text: editing.id ? 'Note updated.' : 'Saved. The coach will use it from your next question.'});
      close(); load();
    } catch (e) { setNote({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
    setBusy(false);
  };
  const remove = async () => {
    if (!editing?.id) return;
    setBusy(true);
    try { await deleteNote(editing.id); track('coach_note_removed'); setNote({status: 'success', text: 'Note removed.'}); close(); load(); }
    catch (e) { setNote({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
    setBusy(false);
  };

  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>What the coach knows about you</Heading>
        <Text type="supporting">Tell the coach about your routine, so its ideas fit your life: a workout, how your family eats, fasting days, your trainer's plan. Only you and the coach see these.</Text>
      </VStack>
      {note && <Banner status={note.status} title={note.text} />}
      {notes && notes.length > 0 && (
        <List edge="outset">
          {notes.map(n => (
            <ListItem key={n.id} label={n.text} isSelected={editing?.id === n.id}
              description={n.source === 'coach' ? 'Saved by the coach when you said yes' : undefined} endContent={<TapCue />}
              onClick={() => { setNote(null); setConfirmRemove(false); setEditing({id: n.id, text: n.text}); }} />
          ))}
        </List>
      )}
      {editing ? (
        <VStack gap={2}>
          <TextArea label={editing.id ? 'Change this note' : 'New note'} value={editing.text} onChange={v => setEditing({...editing, text: v})} rows={3}
            maxLength={NOTE_MAX} placeholder="For example: We're Jain, so no onion or garlic. Or: I walk 20 minutes after lunch at work." />
          <HStack gap={2} wrap="wrap">
            <Button variant="primary" label="Save" isLoading={busy && !confirmRemove} clickAction={save} />
            {editing.id && !confirmRemove && <Button variant="ghost" label="Remove" clickAction={() => setConfirmRemove(true)} />}
            {confirmRemove && <Button variant="destructive" label="Remove for good" isLoading={busy} clickAction={remove} />}
            <Button variant="ghost" label="Cancel" clickAction={close} />
          </HStack>
        </VStack>
      ) : (
        <HStack><Button label={notes?.length ? 'Add a note' : 'Tell the coach something'} isDisabled={(notes?.length ?? 0) >= NOTES_MAX}
          clickAction={() => { setNote(null); setEditing({text: ''}); }} /></HStack>
      )}
      <Text type="supporting">The coach uses these to shape its ideas, but its safety rules still come first: it won't advise on medicine, and it suggests checking fasting plans with your doctor if you take diabetes tablets or insulin. You can also say "remember that" in the coach.</Text>
    </VStack>
  );
}
