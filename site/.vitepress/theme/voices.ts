// Preferred reading voice per language, chosen on the voices page and stored in this browser only.
export const voiceKey = (lang: string) => `sg-voice-${lang}`

export function preferredVoice(lang: string): string {
  try { return localStorage.getItem(voiceKey(lang)) || '' } catch { return '' }
}
