// Aussprache: Text-to-Speech (tr-TR) und – wenn verfügbar – Spracherkennung.

let stimmen: SpeechSynthesisVoice[] = []
const beobachter = new Set<() => void>()

function ladeStimmen() {
  if (!ttsVerfuegbar()) return
  stimmen = window.speechSynthesis.getVoices()
  beobachter.forEach((f) => f())
}

export function ttsVerfuegbar(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

/** Diagnosewerte für den Ton-Check in den Einstellungen */
export const diagnose = {
  gestartet: 0,
  beendet: 0,
  fehler: 0,
  letzterFehler: '',
  entsperrt: false,
  ersatzStimme: false,
}

// iPhone/Safari spielt Sprache erst ab, nachdem einmal innerhalb einer Berührung gesprochen wurde.
// Deshalb beim allerersten Antippen eine stumme Äußerung "freischalten".
function entsperren() {
  if (diagnose.entsperrt || !ttsVerfuegbar()) return
  diagnose.entsperrt = true
  try {
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    window.speechSynthesis.speak(u)
  } catch {
    /* egal */
  }
}

if (ttsVerfuegbar()) {
  ladeStimmen()
  const synth = window.speechSynthesis as SpeechSynthesis & { addEventListener?: SpeechSynthesis['addEventListener'] }
  if (synth.addEventListener) synth.addEventListener('voiceschanged', ladeStimmen)
  else (synth as SpeechSynthesis).onvoiceschanged = ladeStimmen
  // Manche Browser liefern die Stimmen erst verzögert
  setTimeout(ladeStimmen, 500)
  setTimeout(ladeStimmen, 2000)
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) {
    window.addEventListener(ev, entsperren, { capture: true, once: true })
  }
}

export function tuerkischeStimmen(): SpeechSynthesisVoice[] {
  return stimmen.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('tr'))
}

export function alleStimmenAnzahl(): number {
  return stimmen.length
}

export function aufStimmenWarten(f: () => void): () => void {
  beobachter.add(f)
  return () => beobachter.delete(f)
}

let einstellungen: { tempo: number; stimme?: string; ohneTon?: boolean } = { tempo: 0.9 }
export function sprachEinstellungen(e: { tempo: number; stimme?: string; ohneTon?: boolean }) {
  einstellungen = { ...e }
}

export function ohneTonModus(): boolean {
  return !!einstellungen.ohneTon
}

// Referenz behalten: Chrome räumt die Äußerung sonst manchmal weg, bevor sie fertig ist.
let aktuelleAeusserung: SpeechSynthesisUtterance | null = null

function bereinigen(text: string): string {
  return text.replace(/…/g, '').replace(/[–—]/g, ',').replace(/\s+/g, ' ').trim()
}

/**
 * Spricht türkischen Text. Löst auf, wenn fertig (oder nach einer Sicherheitszeit).
 * auto: automatisches Vorlesen – entfällt im Ohne-Ton-Modus. Antippen eines 🔊-Knopfs spielt immer.
 */
export function sprich(text: string, opts: { langsam?: boolean; auto?: boolean } = {}): Promise<void> {
  if (!ttsVerfuegbar() || !text.trim()) return Promise.resolve()
  if (opts.auto && einstellungen.ohneTon) return Promise.resolve()
  const synth = window.speechSynthesis
  const sauber = bereinigen(text)

  return new Promise((resolve) => {
    let fertig = false
    const ende = () => {
      if (!fertig) {
        fertig = true
        resolve()
      }
    }
    const los = (mitTuerkisch: boolean) => {
      const u = new SpeechSynthesisUtterance(sauber)
      if (mitTuerkisch) {
        u.lang = 'tr-TR'
        const tr = tuerkischeStimmen()
        const gewaehlt = tr.find((v) => v.voiceURI === einstellungen.stimme) ?? tr.find((v) => v.localService) ?? tr[0]
        if (gewaehlt) u.voice = gewaehlt
      }
      u.rate = (opts.langsam ? 0.65 : 1) * einstellungen.tempo
      u.volume = 1
      u.pitch = 1
      u.onstart = () => {
        diagnose.gestartet++
      }
      u.onend = () => {
        diagnose.beendet++
        ende()
      }
      u.onerror = (e) => {
        const err = (e as SpeechSynthesisErrorEvent).error ?? 'unbekannt'
        if (err === 'interrupted' || err === 'canceled') return ende()
        diagnose.fehler++
        diagnose.letzterFehler = err
        // Keine türkische Stimme auf dem Gerät? Dann wenigstens mit der Standardstimme vorlesen.
        if (mitTuerkisch && (err === 'language-unavailable' || err === 'voice-unavailable' || err === 'synthesis-unavailable')) {
          diagnose.ersatzStimme = true
          los(false)
          return
        }
        ende()
      }
      aktuelleAeusserung = u
      try {
        // Chrome bleibt manchmal im Pause-Zustand hängen
        synth.resume()
        synth.speak(u)
      } catch (err) {
        diagnose.fehler++
        diagnose.letzterFehler = String(err)
        ende()
      }
    }
    // Sicherheitsnetz: manche Browser melden das Ende nicht
    setTimeout(ende, 2500 + sauber.length * 200 * (opts.langsam ? 1.5 : 1))

    if (synth.speaking || synth.pending) {
      // Sofortiges speak() nach cancel() wird von Safari/Chrome oft verschluckt → kurz warten
      synth.cancel()
      setTimeout(() => los(true), 120)
    } else {
      los(true)
    }
  })
}

export function aktuellGesprochen(): SpeechSynthesisUtterance | null {
  return aktuelleAeusserung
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
