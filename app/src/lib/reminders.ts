/**
 * Meal reminders for the test run: a nudge at each usual meal time to photograph the plate before eating.
 * Kept on the phone (local notifications, no server). Planned a week ahead and re-planned whenever the app opens
 * or a meal is saved, so a meal already logged today gets no reminder.
 */
import {Capacitor} from '@capacitor/core';
import {LocalNotifications, type LocalNotificationSchema} from '@capacitor/local-notifications';
import {supabase} from './supabase';

export type Slot = 'breakfast' | 'lunch' | 'dinner';
export type ReminderSettings = {on: boolean; times: Record<Slot, string>};
export const SLOTS: {value: Slot; label: string}[] = [{value: 'breakfast', label: 'Breakfast'}, {value: 'lunch', label: 'Lunch'}, {value: 'dinner', label: 'Dinner'}];
const DEFAULTS: ReminderSettings = {on: false, times: {breakfast: '08:00', lunch: '13:00', dinner: '19:00'}};
const KEY = 'te-reminders';
const ID_BASE = 1000; // ids 1000–1099 belong to meal reminders
const DAYS = 7;
const NEAR_MS = 90 * 60e3; // a meal logged within 90 minutes of the reminder time counts as that meal

export const canRemind = () => Capacitor.isNativePlatform();

export function readSettings(): ReminderSettings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return v && typeof v.on === 'boolean' ? {on: v.on, times: {...DEFAULTS.times, ...v.times}} : DEFAULTS;
  } catch { return DEFAULTS; }
}
export function writeSettings(s: ReminderSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

/** Asks Android for permission to show notifications. Returns false if the person says no. */
export async function askPermission() {
  if (!canRemind()) return false;
  const p = await LocalNotifications.checkPermissions();
  if (p.display === 'granted') return true;
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

const TEXT: Record<Slot, {title: string; body: string}> = {
  breakfast: {title: 'Breakfast?', body: 'Snap your plate before you eat. A coin beside it helps.'},
  lunch: {title: 'Lunch?', body: 'Snap your plate before you eat. A coin beside it helps.'},
  dinner: {title: 'Dinner?', body: 'Snap your plate before you eat. A coin beside it helps.'},
};

async function cancelMine() {
  const {notifications} = await LocalNotifications.getPending();
  const mine = notifications.filter(n => n.id >= ID_BASE && n.id < ID_BASE + 100).map(n => ({id: n.id}));
  if (mine.length) await LocalNotifications.cancel({notifications: mine});
}

/** Plans the next week of reminders from the saved settings, skipping times already past or already logged. */
export async function planReminders(uid: string) {
  if (!canRemind()) return;
  try {
    await cancelMine();
    const s = readSettings();
    if (!s.on || (await LocalNotifications.checkPermissions()).display !== 'granted') return;

    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const {data} = await supabase.from('meals').select('eaten_at, meal_type').eq('user_id', uid).gte('eaten_at', midnight.toISOString());
    const logged = ((data as {eaten_at: string; meal_type: string | null}[]) ?? []).map(m => ({t: Date.parse(m.eaten_at), type: m.meal_type}));

    const now = Date.now();
    const notifications: LocalNotificationSchema[] = [];
    for (let day = 0; day < DAYS; day++) {
      SLOTS.forEach(({value: slot}, i) => {
        const [h, m] = s.times[slot].split(':').map(Number);
        const at = new Date(midnight); at.setDate(at.getDate() + day); at.setHours(h, m, 0, 0);
        if (at.getTime() <= now + 60e3) return;
        if (day === 0 && logged.some(l => l.type === slot || Math.abs(l.t - at.getTime()) < NEAR_MS)) return;
        notifications.push({id: ID_BASE + day * 10 + i, title: TEXT[slot].title, body: TEXT[slot].body,
          schedule: {at, allowWhileIdle: true}, extra: {open: 'meal', slot}, autoCancel: true});
      });
    }
    if (notifications.length) await LocalNotifications.schedule({notifications});
  } catch { /* reminders must never break the app */ }
}

/** Tapping a reminder opens Log with the meal panel. */
export function onReminderTapped(open: () => void) {
  if (!canRemind()) return () => {};
  const h = LocalNotifications.addListener('localNotificationActionPerformed', a => {
    if ((a.notification.extra as {open?: string} | undefined)?.open === 'meal') open();
  });
  return () => { h.then(x => x.remove()); };
}
