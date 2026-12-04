// Aussprache: Text-to-Speech (tr-TR) und – wenn verfügbar – Spracherkennung.

let stimmen: SpeechSynthesisVoice[] = []
const beobachter = new Set<() => void>()

function ladeStimmen() {
  if (!('speechSynthesis' in window)) return
  stimmen = window.speechSynthesis.getVoices()
  beobachter.forEach((f) => f())
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  ladeStimmen()
  window.speechSynthesis.addEventListener?.('voiceschanged', ladeStimmen)
}

export function ttsVerfuegbar(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function tuerkischeStimmen(): SpeechSynthesisVoice[] {
  return stimmen.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('tr'))
}

export function aufStimmenWarten(f: () => void): () => void {
  beobachter.add(f)
  return () => beobachter.delete(f)
}

let einstellungen: { tempo: number; stimme?: string } = { tempo: 0.9 }
export function sprachEinstellungen(e: { tempo: number; stimme?: string }) {
  einstellungen = { ...e }
}

/** Spricht türkischen Text. Gibt ein Promise zurück, das am Ende auflöst. */
export function sprich(text: string, opts: { langsam?: boolean } = {}): Promise<void> {
  return new Promise((resolve) => {
    if (!ttsVerfuegbar()) return resolve()
    const synth = window.speechSynthesis
    synth.cancel()
    const u = new SpeechSynthesisUtterance(text.replace(/[–—]/g, ','))
    u.lang = 'tr-TR'
    const tr = tuerkischeStimmen()
    const gewaehlt = tr.find((v) => v.voiceURI === einstellungen.stimme) ?? tr.find((v) => v.localService) ?? tr[0]
    if (gewaehlt) u.voice = gewaehlt
    u.rate = (opts.langsam ? 0.65 : 1) * einstellungen.tempo
    let fertig = false
    const ende = () => {
      if (!fertig) {
        fertig = true
        resolve()
      }
    }
    u.onend = ende
    u.onerror = ende
    // Sicherheitsnetz: manche Browser feuern onend nicht zuverlässig
    setTimeout(ende, 1500 + text.length * 180)
    synth.speak(u)
  })
}

export function stopSprechen() {
  if (ttsVerfuegbar()) window.speechSynthesis.cancel()
}

// --- Spracherkennung ---------------------------------------------------------

interface SRAlternative {
  transcript: string
}
interface SRResultEvent {
  results: ArrayLike<ArrayLike<SRAlternative>>
}
interface SRInstance {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  onresult: ((e: SRResultEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type SRConstructor = new () => SRInstance

function srKlasse(): SRConstructor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: SRConstructor; webkitSpeechRecognition?: SRConstructor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function erkennungVerfuegbar(): boolean {
  return !!srKlasse()
}

export interface Erkennung {
  ergebnis: Promise<string[]>
  stopp: () => void
}

/** Hört zu und liefert erkannte Varianten (bis zu 5). */
export function hoereZu(): Erkennung {
  const K = srKlasse()
  if (!K) return { ergebnis: Promise.reject(new Error('nicht unterstützt')), stopp: () => {} }
  const sr = new K()
  sr.lang = 'tr-TR'
  sr.interimResults = false
  sr.maxAlternatives = 5
  sr.continuous = false
  const ergebnis = new Promise<string[]>((resolve, reject) => {
    let erhalten: string[] = []
    sr.onresult = (e) => {
      erhalten = []
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]
        for (let j = 0; j < r.length; j++) erhalten.push(r[j].transcript)
      }
    }
    sr.onerror = (e) => reject(new Error(e.error))
    sr.onend = () => resolve(erhalten)
  })
  try {
    sr.start()
  } catch (e) {
    return { ergebnis: Promise.reject(e), stopp: () => {} }
  }
  return { ergebnis, stopp: () => sr.stop() }
}

export function geraet(): 'ios' | 'android' | 'andere' {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'andere'
}
