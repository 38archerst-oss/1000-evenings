/**
 * "Say your meal": the phone's own speech recogniser (Android, via the speech-recognition plugin). The words come back
 * as text that the person can check and change before the AI reads it. Nothing is recorded or kept.
 * In a web browser there's no microphone here; the keyboard's own microphone still works in the text box.
 */
import {Capacitor} from '@capacitor/core';
import {SpeechRecognition} from '@capacitor-community/speech-recognition';

export async function canSpeak(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try { return (await SpeechRecognition.available()).available; } catch { return false; }
}

/** Listens once (the phone shows its own "listening" window) and returns what was said, or '' if nothing. */
export async function listen(): Promise<string> {
  const perm = await SpeechRecognition.checkPermissions();
  if (perm.speechRecognition !== 'granted') {
    const asked = await SpeechRecognition.requestPermissions();
    if (asked.speechRecognition !== 'granted') throw new Error('The app needs the microphone to hear your meal. You can still type it.');
  }
  const r = await SpeechRecognition.start({language: 'en-AU', maxResults: 1, popup: true, partialResults: false,
    prompt: 'Say what you ate, for example: two roti, dhal and a bowl of curd'});
  return r.matches?.[0]?.trim() ?? '';
}
