// Stellt die tägliche 20-Minuten-Session und Einheitentests zusammen.
import type { Exercise, Lesson, Satz, UnitContent, Vocab } from '../types'
import { CONTENT, DIALOGUES, SAETZE, VOCAB } from './content'
import type { DateStr } from './dates'
import type { Ergebnis } from './evaluate'
import { satzUebung, vokabelUebung } from './exercises'
import { sample, shuffle } from './random'
import { faelligeKarten, type Card } from './srs'

export type Phase = 'wiederholung' | 'neu' | 'anwenden' | 'test'

export const PHASEN_INFO: Record<Phase, { titel: string; minuten: number }> = {
  wiederholung: { titel: 'Wiederholung', minuten: 5 },
  neu: { titel: 'Neuer Stoff', minuten: 10 },
  anwenden: { titel: 'Anwenden', minuten: 5 },
  test: { titel: 'Test', minuten: 10 },
}

export interface Step {
  key: string
  phase: Phase
  ex: Exercise
  /** Karte, die nach dieser Übung aktualisiert wird ("v:…" oder "s:…") */
  cardId?: string
  /** Wiederholung einer falsch beantworteten Übung (zählt nicht für Spaced Repetition) */
  nochmal?: boolean
}

export interface SessionStats {
  richtig: number
  fast: number
  falsch: number
  xp: number
}

export interface Session {
  id: string
  typ: 'taeglich' | 'test'
  datum: DateStr
  lessonId: string | null
  unitId?: string
  steps: Step[]
  index: number
  aktivSek: number
  fertig: boolean
  stats: SessionStats
  ergebnisse: Record<string, Ergebnis | 'info'>
  neueWoerter: string[]
}

const MAX_WIEDERHOLUNGEN = 20

let zaehler = 0
const key = (p: string) => `${p}-${Date.now().toString(36)}-${(zaehler++).toString(36)}`

export function vokabelPool(unitId: string): Vocab[] {
  return CONTENT[unitId]?.vocab ?? []
}

function satzPool(unitId: string): Satz[] {
  return CONTENT[unitId]?.lessons.flatMap((l) => l.saetze) ?? []
}

/** Übung für eine fällige Karte */
export function uebungFuerKarte(k: Card): Exercise | null {
  if (k.typ === 'vokabel') {
    const v = VOCAB.get(k.ref)
    return v ? vokabelUebung(v, k.wiederholungen, vokabelPool(v.unit)) : null
  }
  const s = SAETZE.get(k.ref)
  return s ? satzUebung(s, k.wiederholungen, satzPool(s.unit)) : null
}

function wiederholungsSchritte(karten: Card[], heute: DateStr): Step[] {
  const steps: Step[] = []
  for (const k of faelligeKarten(karten, heute, MAX_WIEDERHOLUNGEN)) {
    const ex = uebungFuerKarte(k)
    if (ex) steps.push({ key: key('w'), phase: 'wiederholung', ex, cardId: k.id })
  }
  return shuffle(steps)
}

function neuerStoff(lesson: Lesson & { unit: string }): Step[] {
  // Falsche Antwortmöglichkeiten nur aus Wörtern dieser und früherer Lektionen
  const bekannt = new Set(CONTENT[lesson.unit]?.lessons.filter((l) => l.nr <= lesson.nr).flatMap((l) => l.neu))
  const pool = vokabelPool(lesson.unit).filter((v) => bekannt.has(v.id))
  const steps: Step[] = []
  // In Dreiergruppen: erst kennenlernen, dann gleich abfragen
  for (let i = 0; i < lesson.neu.length; i += 3) {
    const gruppe = lesson.neu.slice(i, i + 3).map((id) => VOCAB.get(id)).filter((v): v is NonNullable<typeof v> => !!v)
    for (const v of gruppe) steps.push({ key: key('k'), phase: 'neu', ex: { typ: 'karte', vocabId: v.id } })
    for (const v of shuffle(gruppe)) {
      steps.push({ key: key('n'), phase: 'neu', ex: vokabelUebung(v, 0, pool), cardId: 'v:' + v.id })
    }
  }
  if (lesson.grammatik) steps.push({ key: key('g'), phase: 'neu', ex: { typ: 'grammatik', grammarId: lesson.grammatik } })
  for (const ex of lesson.uebungen) steps.push({ key: key('u'), phase: 'neu', ex })
  return steps
}

function anwenden(lesson: Lesson & { unit: string }): Step[] {
  const steps: Step[] = []
  if (lesson.dialog && DIALOGUES.has(lesson.dialog.id)) {
    steps.push({
      key: key('d'),
      phase: 'anwenden',
      ex: lesson.dialog.modus === 'hoeren' ? { typ: 'dialog', dialogId: lesson.dialog.id } : { typ: 'rollenspiel', dialogId: lesson.dialog.id },
    })
  }
  const pool = satzPool(lesson.unit)
  lesson.saetze.forEach((s, i) => {
    const ex: Exercise =
      i % 3 === 0
        ? { typ: 'ordnen', de: s.de, tr: s.tr, trAlt: s.trAlt }
        : i % 3 === 1
          ? { typ: 'nachsprechen', tr: s.tr, de: s.de }
          : satzUebung(s, 0, pool)
    steps.push({ key: key('s'), phase: 'anwenden', ex, cardId: 's:' + s.id })
  })
  // zum Schluss ein kurzes Diktat eines neuen Wortes
  const diktatWort = VOCAB.get(sample(lesson.neu, 1)[0])
  if (diktatWort) steps.push({ key: key('t'), phase: 'anwenden', ex: vokabelUebung(diktatWort, 4, []) })
  return steps
}

/** Extra-Training, wenn alle verfügbaren Lektionen geschafft sind. */
function extraTraining(karten: Card[], unitIds: string[]): Step[] {
  const vok = karten
    .filter((k) => k.typ === 'vokabel' && unitIds.includes(k.unit))
    .sort((a, b) => a.ease - b.ease)
    .slice(0, 10)
  const steps: Step[] = []
  for (const k of shuffle(vok)) {
    const ex = uebungFuerKarte(k)
    if (ex) steps.push({ key: key('x'), phase: 'neu', ex, cardId: k.id })
  }
  const dialoge = unitIds.flatMap((u) => CONTENT[u]?.dialogues ?? [])
  if (dialoge.length) steps.push({ key: key('d'), phase: 'anwenden', ex: { typ: 'rollenspiel', dialogId: sample(dialoge, 1)[0].id } })
  for (const s of sample(unitIds.flatMap(satzPool), 3)) {
    steps.push({ key: key('s'), phase: 'anwenden', ex: satzUebung(s, 1, []), cardId: 's:' + s.id })
  }
  return steps
}

export function neueSession(
  opts: { karten: Card[]; heute: DateStr; lesson: (Lesson & { unit: string }) | null; freieUnits: string[] },
): Session {
  const steps: Step[] = [...wiederholungsSchritte(opts.karten, opts.heute)]
  if (opts.lesson) steps.push(...neuerStoff(opts.lesson), ...anwenden(opts.lesson))
  else steps.push(...extraTraining(opts.karten, opts.freieUnits))
  return {
    id: key('session'),
    typ: 'taeglich',
    datum: opts.heute,
    lessonId: opts.lesson?.id ?? null,
    unitId: opts.lesson?.unit,
    steps,
    index: 0,
    aktivSek: 0,
    fertig: false,
    stats: { richtig: 0, fast: 0, falsch: 0, xp: 0 },
    ergebnisse: {},
    neueWoerter: opts.lesson?.neu ?? [],
  }
}

export function testSession(unit: UnitContent, heute: DateStr): Session {
  const steps: Step[] = []
  for (const ex of unit.test.uebungen) steps.push({ key: key('t'), phase: 'test', ex })
  for (const v of sample(unit.vocab, unit.test.zufallsVokabeln)) {
    steps.push({ key: key('t'), phase: 'test', ex: vokabelUebung(v, 1 + Math.floor(Math.random() * 3), unit.vocab) })
  }
  const saetze = unit.lessons.flatMap((l) => l.saetze)
  for (const s of sample(saetze, unit.test.zufallsSaetze)) {
    steps.push({ key: key('t'), phase: 'test', ex: satzUebung(s, Math.random() < 0.5 ? 0 : 2, saetze) })
  }
  return {
    id: key('test'),
    typ: 'test',
    datum: heute,
    lessonId: null,
    unitId: unit.meta.id,
    steps: shuffle(steps).filter((s) => s.ex.typ !== 'nachsprechen' && s.ex.typ !== 'karteikarte'),
    index: 0,
    aktivSek: 0,
    fertig: false,
    stats: { richtig: 0, fast: 0, falsch: 0, xp: 0 },
    ergebnisse: {},
    neueWoerter: [],
  }
}

/** Übungen ohne Bewertung (Infokarten) */
export function istInfo(ex: Exercise): boolean {
  return ex.typ === 'karte' || ex.typ === 'grammatik'
}

/** Nach einer falschen Antwort: dieselbe Übung am Ende der aktuellen Phase nochmal. */
export function nochmalEinreihen(s: Session, step: Step): Session {
  if (s.typ === 'test' || step.nochmal) return s
  // hinter die letzte Übung derselben Phase (mindestens direkt nach der aktuellen)
  let pos = s.index + 1
  for (let i = s.steps.length - 1; i > s.index; i--) {
    if (s.steps[i].phase === step.phase) {
      pos = i + 1
      break
    }
  }
  const kopie: Step = { ...step, key: step.key + '-n', nochmal: true }
  const steps = [...s.steps]
  steps.splice(pos, 0, kopie)
  return { ...s, steps }
}

/** Test-Ergebnis 0–1: richtig = 1, fast = 0,5 */
export function testQuote(s: Session): number {
  const werte = Object.values(s.ergebnisse).filter((e) => e !== 'info')
  if (!werte.length) return 0
  const punkte = werte.reduce((sum, e) => sum + (e === 'richtig' ? 1 : e === 'fast' ? 0.5 : 0), 0)
  return punkte / werte.length
}
