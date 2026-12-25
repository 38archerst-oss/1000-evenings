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
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {combineNotes, deleteNote, loadNotes, NOTE_MAX, NOTES_MAX, saveNote, type CoachNote} from '../lib/coachNotes';
import {track} from '../lib/analytics';
import {TapCue} from './TapCue';

export function CoachNotes({uid}: {uid: string}) {
  const [notes, setNotes] = useState<CoachNote[] | null>(null);
  const [editing, setEditing] = useState<{id?: string; text: string} | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{status: 'error' | 'success'; text: string} | null>(null);
  // Combining: first tick the notes (text null), then edit them into one (text set).
  const [combining, setCombining] = useState<{ids: string[]; text: string | null} | null>(null);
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

  const combine = async () => {
    if (!combining?.text) return;
    setBusy(true); setNote(null);
    try {
      const ids = (notes ?? []).filter(n => combining.ids.includes(n.id)).map(n => n.id);
      await combineNotes(ids, combining.text);
      track('coach_notes_combined', {count: ids.length});
      setNote({status: 'success', text: `Combined ${ids.length} notes into one.`});
      setCombining(null); load();
    } catch (e) { setNote({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
    setBusy(false);
  };
  const picked = (notes ?? []).filter(n => combining?.ids.includes(n.id));
  const isFull = (notes?.length ?? 0) >= NOTES_MAX;

  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>What the coach knows about you</Heading>
        <Text type="supporting">Tell the coach about your routine, so its ideas fit your life: a workout, how your family eats, fasting days, your trainer's plan. Only you and the coach see these.</Text>
      </VStack>
      {note && <Banner status={note.status} title={note.text} />}
      {combining ? (
        combining.text === null ? (
          <VStack gap={2}>
            <Text>Tick the notes that belong together, such as your workouts.</Text>
            {(notes ?? []).map(n => (
              <CheckboxInput key={n.id} label={n.text} value={combining.ids.includes(n.id)}
                onChange={on => setCombining({ids: on ? [...combining.ids, n.id] : combining.ids.filter(i => i !== n.id), text: null})} />
            ))}
            <HStack gap={2} wrap="wrap">
              <Button variant="primary" label={picked.length >= 2 ? `Combine ${picked.length} notes` : 'Pick at least 2'} isDisabled={picked.length < 2}
                clickAction={() => setCombining({ids: combining.ids, text: picked.map(n => n.text.trim()).join(' ').slice(0, NOTE_MAX)})} />
              <Button variant="ghost" label="Cancel" clickAction={() => setCombining(null)} />
            </HStack>
          </VStack>
        ) : (
          <VStack gap={2}>
            <TextArea label={`One note from ${picked.length}`} value={combining.text} onChange={v => setCombining({...combining, text: v})} rows={6}
              maxLength={NOTE_MAX} description="Tidy it so it reads as one note. The old notes are replaced by this one." />
            <HStack gap={2} wrap="wrap">
              <Button variant="primary" label="Save combined note" isLoading={busy} isDisabled={!combining.text.trim()} clickAction={combine} />
              <Button variant="ghost" label="Back" clickAction={() => setCombining({ids: combining.ids, text: null})} />
              <Button variant="ghost" label="Cancel" clickAction={() => setCombining(null)} />
            </HStack>
          </VStack>
        )
      ) : (
        <>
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
            <VStack gap={2}>
              {isFull && <Text type="supporting">{`That's all ${NOTES_MAX} notes. Combine notes that belong together to make room.`}</Text>}
              <HStack gap={2} wrap="wrap">
                <Button label={notes?.length ? 'Add a note' : 'Tell the coach something'} isDisabled={isFull}
                  clickAction={() => { setNote(null); setEditing({text: ''}); }} />
                {(notes?.length ?? 0) >= 2 && <Button variant={isFull ? 'primary' : 'ghost'} label="Combine notes"
                  clickAction={() => { setNote(null); setCombining({ids: [], text: null}); }} />}
              </HStack>
            </VStack>
          )}
        </>
      )}
      <Text type="supporting">The coach uses these to shape its ideas, but its safety rules still come first: it won't advise on medicine, and it suggests checking fasting plans with your doctor if you take diabetes tablets or insulin. You can also say "remember that" in the coach.</Text>
    </VStack>
  );
}
