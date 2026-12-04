// Zentraler App-Zustand: lädt alles aus IndexedDB und speichert jede Änderung sofort.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ALLE_LEKTIONEN, CONTENT, LESSONS, SAETZE, UNITS, VOCAB } from './lib/content'
import { toDateStr, type DateStr } from './lib/dates'
import * as db from './lib/db'
import type { DayLog } from './lib/db'
import type { Ergebnis } from './lib/evaluate'
import { istInfo, neueSession, nochmalEinreihen, testQuote, testSession, type Session, type Step } from './lib/session'
import { sprachEinstellungen } from './lib/speech'
import { neueKarte, qualitaetAus, wiederhole, type Card } from './lib/srs'
import { berechneStreak } from './lib/streak'
import { XP } from './lib/xp'

export interface Settings {
  theme: 'system' | 'hell' | 'dunkel'
  tempo: number
  stimme?: string
  wochenziel: number
  jokerProWoche: number
  erinnerung: string
  spracherkennung: boolean
  autoplay: boolean
  /** Ohne Ton üben: kein automatisches Vorlesen, Hörübungen zeigen den Text */
  ohneTon: boolean
  /** ausgeblendete Hinweise */
  ausgeblendet?: string[]
}

export interface Progress {
  xp: number
  abgeschlossen: string[]
  tests: Record<string, { beste: number; bestanden: boolean; datum: DateStr }>
  sicherheit: Record<string, { wert: number; n: number }>
  gestartet?: DateStr
}

export const STANDARD_SETTINGS: Settings = {
  theme: 'system',
  tempo: 0.9,
  wochenziel: 5,
  jokerProWoche: 2,
  erinnerung: '19:00',
  spracherkennung: true,
  autoplay: true,
  ohneTon: false,
}

const LEER_PROGRESS: Progress = { xp: 0, abgeschlossen: [], tests: {}, sicherheit: {} }

export type SessionArt = 'taeglich' | 'test'

interface Store {
  geladen: boolean
  heute: DateStr
  settings: Settings
  progress: Progress
  karten: Map<string, Card>
  tage: Map<DateStr, DayLog>
  session: Session | null
  test: Session | null
  freieUnits: string[]
  naechsteLektion: (typeof ALLE_LEKTIONEN)[number] | null
  lerntage: DateStr[]
  setSettings: (s: Partial<Settings>) => void
  starteTaeglich: () => Session
  starteTest: (unitId: string) => Session
  antwort: (art: SessionArt, step: Step, ergebnis: Ergebnis | 'info', qualitaet?: number, details?: Record<string, Ergebnis>) => void
  zeit: (art: SessionArt, sekunden: number) => void
  beenden: (art: SessionArt) => void
  verwerfen: (art: SessionArt) => void
  neuLaden: () => Promise<void>
}

const Ctx = createContext<Store | null>(null)

/** Ein Tag zählt für die Serie, wenn eine Session beendet oder ≥ 10 Minuten gelernt wurde. */
export function istLerntag(t: DayLog): boolean {
  return t.sessions > 0 || t.sekunden >= 600
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [geladen, setGeladen] = useState(false)
  const [heute, setHeute] = useState(toDateStr())
  const [settings, setSettingsState] = useState<Settings>(STANDARD_SETTINGS)
  const [progress, setProgress] = useState<Progress>(LEER_PROGRESS)
  const [karten, setKarten] = useState<Map<string, Card>>(new Map())
  const [tage, setTage] = useState<Map<DateStr, DayLog>>(new Map())
  const [session, setSession] = useState<Session | null>(null)
  const [test, setTest] = useState<Session | null>(null)

  // Refs, damit schnelle aufeinanderfolgende Updates nichts überschreiben
  const ref = useRef({ progress, karten, tage, session, test })
  ref.current = { progress, karten, tage, session, test }

  const neuLaden = useCallback(async () => {
    const [s, p, k, t, ses, tst] = await Promise.all([
      db.kvGet<Settings>('settings'),
      db.kvGet<Progress>('progress'),
      db.alleKarten(),
      db.alleTage(),
      db.kvGet<Session>('session'),
      db.kvGet<Session>('test'),
    ])
    setSettingsState({ ...STANDARD_SETTINGS, ...s })
    setProgress({ ...LEER_PROGRESS, ...p })
    setKarten(new Map(k.map((c) => [c.id, c])))
    setTage(new Map(t.map((d) => [d.datum, d])))
    setSession(ses ?? null)
    setTest(tst ?? null)
    setGeladen(true)
  }, [])

  useEffect(() => {
    neuLaden()
    db.dauerhaftSpeichern()
    // Datum aktualisieren, falls die App über Mitternacht offen bleibt
    const t = setInterval(() => setHeute(toDateStr()), 60_000)
    const sichtbar = () => document.visibilityState === 'visible' && setHeute(toDateStr())
    document.addEventListener('visibilitychange', sichtbar)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', sichtbar)
    }
  }, [neuLaden])

  // Theme anwenden
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = settings.theme
    sprachEinstellungen({ tempo: settings.tempo, stimme: settings.stimme, ohneTon: settings.ohneTon || !settings.autoplay })
  }, [settings])

  const setSettings = useCallback((s: Partial<Settings>) => {
    setSettingsState((alt) => {
      const neu = { ...alt, ...s }
      db.kvSet('settings', neu)
      return neu
    })
  }, [])

  const speichereProgress = (p: Progress) => {
    ref.current.progress = p
    setProgress(p)
    db.kvSet('progress', p)
  }

  const speichereSession = (art: SessionArt, s: Session | null) => {
    if (art === 'taeglich') {
      ref.current.session = s
      setSession(s)
      if (s) db.kvSet('session', s)
      else db.kvDelete('session')
    } else {
      ref.current.test = s
      setTest(s)
      if (s) db.kvSet('test', s)
      else db.kvDelete('test')
    }
  }

  const tagAktualisieren = (f: (t: DayLog) => DayLog) => {
    const d = toDateStr()
    const alt = ref.current.tage.get(d) ?? { datum: d, sekunden: 0, xp: 0, sessions: 0 }
    const neu = f(alt)
    const m = new Map(ref.current.tage)
    m.set(d, neu)
    ref.current.tage = m
    setTage(m)
    db.tagSpeichern(neu)
  }

  const freieUnits = useMemo(() => {
    const frei: string[] = []
    for (const u of UNITS) {
      if (!CONTENT[u.id]) break
      frei.push(u.id)
      if (!progress.tests[u.id]?.bestanden) break
    }
    return frei
  }, [progress.tests])

  const naechsteLektion = useMemo(
    () => ALLE_LEKTIONEN.find((l) => freieUnits.includes(l.unit) && !progress.abgeschlossen.includes(l.id)) ?? null,
    [freieUnits, progress.abgeschlossen],
  )

  const starteTaeglich = useCallback(() => {
    const d = toDateStr()
    const vorhanden = ref.current.session
    if (vorhanden && !vorhanden.fertig && vorhanden.datum === d) return vorhanden
    // Angefangene Lektion von gestern? Dann dieselbe Lektion neu zusammenstellen.
    const lesson = vorhanden && !vorhanden.fertig && vorhanden.lessonId ? (LESSONS.get(vorhanden.lessonId) ?? naechsteLektion) : naechsteLektion
    const s = neueSession({ karten: [...ref.current.karten.values()], heute: d, lesson, freieUnits, abgeschlossen: ref.current.progress.abgeschlossen })
    if (!ref.current.progress.gestartet) speichereProgress({ ...ref.current.progress, gestartet: d })
    speichereSession('taeglich', s)
    return s
  }, [naechsteLektion, freieUnits])

  const starteTest = useCallback((unitId: string) => {
    const vorhanden = ref.current.test
    if (vorhanden && !vorhanden.fertig && vorhanden.unitId === unitId) return vorhanden
    const s = testSession(CONTENT[unitId], toDateStr())
    speichereSession('test', s)
    return s
  }, [])

  /** Spaced Repetition für eine Karte aktualisieren */
  const karteAktualisieren = (cardId: string, ergebnis: Ergebnis, qualitaet: number | undefined, nurFehler: boolean) => {
    const d = toDateStr()
    const vorhanden = ref.current.karten.get(cardId)
    // Am selben Tag schon geübt? Dann zählt nur noch ein Fehler (sonst würde das Intervall doppelt wachsen).
    if (vorhanden?.zuletzt === d && ergebnis !== 'falsch') return
    // Zusatzübung (noch nicht fällig): nur Fehler holen die Karte früher zurück
    if (nurFehler && vorhanden && ergebnis !== 'falsch') return
    const typ = cardId.startsWith('v:') ? 'vokabel' : 'satz'
    const refId = cardId.slice(2)
    const unit = typ === 'vokabel' ? VOCAB.get(refId)?.unit : SAETZE.get(refId)?.unit
    if (!unit) return
    const basis = vorhanden ?? neueKarte(typ, refId, unit, d)
    const neu = wiederhole(basis, qualitaet ?? qualitaetAus(ergebnis), d)
    const m = new Map(ref.current.karten)
    m.set(neu.id, neu)
    ref.current.karten = m
    setKarten(m)
    db.karteSpeichern(neu)
  }

  const antwort = useCallback(
    (art: SessionArt, step: Step, ergebnis: Ergebnis | 'info', qualitaet?: number, details?: Record<string, Ergebnis>) => {
      let s = art === 'taeglich' ? ref.current.session : ref.current.test
      if (!s || s.steps[s.index]?.key !== step.key) return
      let xp = 0
      s = { ...s, ergebnisse: { ...s.ergebnisse, [step.key]: ergebnis }, stats: { ...s.stats } }

      if (ergebnis !== 'info') {
        s.stats[ergebnis]++
        xp = step.phase === 'bonus' ? XP.bonus : XP[ergebnis]
        s.stats.xp += xp

        // Spaced Repetition (nicht bei Tests und nicht bei der zweiten Chance)
        if (art === 'taeglich' && !step.nochmal) {
          if (step.cardId) karteAktualisieren(step.cardId, ergebnis, qualitaet, !!step.extra)
          if (details) for (const [vocabId, e] of Object.entries(details)) karteAktualisieren('v:' + vocabId, e, undefined, !!step.extra)
        }

        // Sicherheit pro Grammatikthema (gleitender Mittelwert)
        const thema = step.ex.thema
        if (thema) {
          const p = ref.current.progress
          const alt = p.sicherheit[thema] ?? { wert: 0.5, n: 0 }
          const punkte = ergebnis === 'richtig' ? 1 : ergebnis === 'fast' ? 0.6 : 0
          const gewicht = Math.max(0.15, 1 / (alt.n + 2))
          speichereProgress({
            ...p,
            sicherheit: { ...p.sicherheit, [thema]: { wert: alt.wert * (1 - gewicht) + punkte * gewicht, n: alt.n + 1 } },
          })
        }

        const verwechselt = details && Object.values(details).includes('falsch')
        if (ergebnis === 'falsch' || verwechselt) s = nochmalEinreihen(s, step, details)
      }

      s.index++
      speichereSession(art, s)
      if (xp) {
        speichereProgress({ ...ref.current.progress, xp: ref.current.progress.xp + xp })
        tagAktualisieren((t) => ({ ...t, xp: t.xp + xp }))
      }
    },
    [],
  )

  const zeit = useCallback((art: SessionArt, sekunden: number) => {
    const s = art === 'taeglich' ? ref.current.session : ref.current.test
    if (!s || s.fertig) return
    speichereSession(art, { ...s, aktivSek: s.aktivSek + sekunden })
    tagAktualisieren((t) => ({ ...t, sekunden: t.sekunden + sekunden }))
  }, [])

  const beenden = useCallback((art: SessionArt) => {
    const s = art === 'taeglich' ? ref.current.session : ref.current.test
    if (!s || s.fertig) return
    let p = ref.current.progress
    let bonus = 0
    if (art === 'taeglich') {
      bonus = XP.sessionFertig
      if (s.lessonId && !p.abgeschlossen.includes(s.lessonId)) p = { ...p, abgeschlossen: [...p.abgeschlossen, s.lessonId] }
      tagAktualisieren((t) => ({ ...t, sessions: t.sessions + 1, xp: t.xp + bonus }))
    } else if (s.unitId) {
      const quote = testQuote(s)
      const unit = CONTENT[s.unitId]
      const bestanden = quote >= (unit?.test.bestehenAb ?? 0.7)
      const alt = p.tests[s.unitId]
      if (bestanden && !alt?.bestanden) bonus = XP.testBestanden
      p = {
        ...p,
        tests: {
          ...p.tests,
          [s.unitId]: { beste: Math.max(alt?.beste ?? 0, quote), bestanden: bestanden || !!alt?.bestanden, datum: toDateStr() },
        },
      }
      if (bonus) tagAktualisieren((t) => ({ ...t, xp: t.xp + bonus }))
    }
    speichereProgress({ ...p, xp: p.xp + bonus })
    speichereSession(art, { ...s, fertig: true, stats: { ...s.stats, xp: s.stats.xp + bonus } })
  }, [])

  const verwerfen = useCallback((art: SessionArt) => speichereSession(art, null), [])

  const lerntage = useMemo(() => [...tage.values()].filter(istLerntag).map((t) => t.datum), [tage])

  const wert: Store = {
    geladen,
    heute,
    settings,
    progress,
    karten,
    tage,
    session,
    test,
    freieUnits,
    naechsteLektion,
    lerntage,
    setSettings,
    starteTaeglich,
    starteTest,
    antwort,
    zeit,
    beenden,
    verwerfen,
    neuLaden,
  }
  return <Ctx.Provider value={wert}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore außerhalb von AppProvider')
  return s
}

export function useStreak() {
  const { lerntage, heute, settings } = useStore()
  return useMemo(() => berechneStreak(lerntage, heute, settings.jokerProWoche), [lerntage, heute, settings.jokerProWoche])
}

export { istInfo }
