import { getSettings } from '../settings';

let voices: SpeechSynthesisVoice[] = [];

function loadVoices(): void {
  try {
    voices = window.speechSynthesis?.getVoices() ?? [];
  } catch {
    voices = [];
  }
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speak(text: string): void {
  if (!canSpeak()) return;
  const lang = getSettings().voice === 'uk' ? 'en-GB' : 'en-US';
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = getSettings().speechRate === 'slow' ? 0.65 : 0.9;
  const voice =
    voices.find((v) => v.lang === lang && /natural|google|samantha|daniel/i.test(v.name)) ??
    voices.find((v) => v.lang === lang) ??
    voices.find((v) => v.lang.replace('_', '-').startsWith(lang));
  if (voice) u.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
