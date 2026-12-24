import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Switch} from '@astryxdesign/core/Switch';
import {Banner} from '@astryxdesign/core/Banner';
import {Grid} from '@astryxdesign/core/Grid';
import {TimeInput} from '@astryxdesign/core/TimeInput';
import type {ISOTimeString} from '@astryxdesign/core/TimeInput';
import {SLOTS, askPermission, canRemind, planReminders, readSettings, writeSettings, type ReminderSettings, type Slot} from '../lib/reminders';
import {track} from '../lib/analytics';

/** Me tab: switch meal reminders on and set the three times. Re-plans the week's reminders on every change. */
export function MealReminders({uid}: {uid: string}) {
  const [s, setS] = useState<ReminderSettings>(readSettings);
  const [denied, setDenied] = useState(false);

  const apply = (next: ReminderSettings) => { setS(next); writeSettings(next); planReminders(uid); };

  const toggle = async (on: boolean) => {
    setDenied(false);
    if (on && !(await askPermission())) { setDenied(true); return; }
    apply({...s, on});
    track('reminders_changed', {ok: on});
  };

  return (
    <VStack gap={3}>
      <Heading level={2}>Meal reminders</Heading>
      <Switch label="Remind me to photograph meals" value={s.on} onChange={toggle} labelSpacing="spread" isDisabled={!canRemind()} />
      {!canRemind() && <Text size="sm" color="secondary">Reminders work in the phone app.</Text>}
      {denied && <Banner status="warning" title="Notifications are off for 1000 Evenings. Turn them on in Android settings, then try again." />}
      {s.on && (
        <>
          <Grid columns={3} gap={2}>
            {SLOTS.map(({value, label}) => (
              <TimeInput key={value} label={label} value={s.times[value] as ISOTimeString}
                onChange={(v?: ISOTimeString | null) => v && apply({...s, times: {...s.times, [value as Slot]: v.slice(0, 5)}})} />
            ))}
          </Grid>
          <Text size="sm" color="secondary">No reminder if you've already logged that meal.</Text>
        </>
      )}
    </VStack>
  );
}
