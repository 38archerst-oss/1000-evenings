/**
 * Product usage stats (PostHog, EU servers): which screens are opened and which actions are used, nothing else.
 *
 * Never sent: readings, meals, food names, photos, notes, coach messages, names, email addresses or any other health
 * data. Events take only the small, fixed properties typed below, so nothing else can slip in by accident.
 * No autocapture (it could pick up text on screen), no session recording, no person profiles. Each install gets
 * a random id; it isn't linked to the account. Off in development so testing doesn't count.
 */
import posthog from 'posthog-js';

const KEY = 'phc_qSu8PszJgX3WVqNFqwivBHmhtm2FP3rRsbUUge29wyMH'; // public project key, same project as the website
let ready = false;

export function initAnalytics() {
  if (ready || import.meta.env.DEV) return;
  posthog.init(KEY, {
    api_host: 'https://eu.i.posthog.com',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    disable_surveys: true,
    person_profiles: 'never',
    persistence: 'localStorage',
    mask_all_text: true,
    mask_all_element_attributes: true,
    advanced_disable_feature_flags: true,
  });
  posthog.register({app: 'staging-android'});
  ready = true;
}

type Props = {tab?: string; ok?: boolean; with_photo?: boolean; edited?: boolean; source?: string; count?: number};

export type Event =
  | 'screen_viewed' | 'meal_photo_taken' | 'meal_estimated' | 'meal_saved' | 'fingerprick_saved' | 'fingerprick_edited' | 'coach_starter_used' | 'report_read' | 'body_saved' | 'labs_saved' | 'coach_followup_used' | 'fingerprick_deleted' | 'goal_saved' | 'goal_removed' | 'coach_note_saved' | 'coach_note_removed' | 'coach_notes_combined' | 'meal_repeated' | 'meal_spoken' | 'barcode_scanned' | 'challenge_started' | 'story_request_copied' | 'story_read' | 'story_saved'
  | 'coach_message_sent' | 'coach_cleared' | 'insights_meal_opened' | 'health_connect_synced' | 'dexcom_connect_started'
  | 'clarity_imported' | 'fit_imported' | 'family_invite_created' | 'family_invite_accepted' | 'family_view_switched' | 'appearance_changed' | 'feedback_sent' | 'reminders_changed' | 'reminder_opened' | 'setup_step_skipped' | 'setup_hidden' | 'coach_report_filed' | 'insights_compare' | 'insights_compare_opened' | 'insights_food_opened';

export function track(event: Event, props: Props = {}) {
  if (!ready) return;
  try { posthog.capture(event, props); } catch { /* stats must never break the app */ }
}
