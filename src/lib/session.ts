// Stellt die tägliche Session und Einheitentests zusammen.
//
// Ablauf einer Tages-Session:
//   1. Aufwärmen (~5 Min): fällige Karten + Gelerntes aus den letzten Lektionen, in wechselnden Formaten
//   2. Neuer Stoff (~12 Min): Wortgruppen mit Beispielsätzen → Paare finden → Wort im Satz → Grammatik
//   3. Anwenden (~5 Min): Dialog + Sätze bauen/nachsprechen
//   4. Bonus (~3 Min): Filmszene
import type { Exercise, Lesson, Satz, UnitContent, Vocab } from '../types'
import { CONTENT, DIALOGUES, FILMS, LESSONS, SAETZE, VOCAB } from './content'
import type { DateStr } from './dates'
import type { Ergebnis } from './evaluate'
import { satzUebung, vokabelUebung, wortImSatz } from './exercises'
import { sample, shuffle } from './random'
import { faelligeKarten, type Card } from './srs'

/** 'wiederholung' = Aufwärmen (Name bleibt für gespeicherte Sessions gleich) */
export type Phase = 'wiederholung' | 'neu' | 'anwenden' | 'bonus' | 'test'

export const PHASEN_INFO: Record<Phase, { titel: string; minuten: number }> = {
  wiederholung: { titel: 'Aufwärmen', minuten: 5 },
  neu: { titel: 'Neuer Stoff', minuten: 12 },
  anwenden: { titel: 'Anwenden', minuten: 5 },
  bonus: { titel: '🎬 Bonus', minuten: 3 },
  test: { titel: 'Test', minuten: 10 },
}

export interface Step {
  key: string
  phase: Phase
  ex: Exercise
  /** Karte, die nach dieser Übung aktualisiert wird ("v:…" oder "s:…") */
  cardId?: string
  /** Zweite Chance nach einer falschen Antwort (zählt nicht für Spaced Repetition) */
  nochmal?: boolean
  /** Zusatzübung beim Aufwärmen (Karte war noch nicht fällig): nur Fehler zählen */
  extra?: boolean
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

const AUFWAERMEN_ZIEL = 8 // Übungen ≈ 5 Minuten
const AUFWAERMEN_MAX = 14
const GRAMMATIK_UEBUNGEN_MAX = 4

let zaehler = 0
const key = (p: string) => `${p}-${Date.now().toString(36)}-${(zaehler++).toString(36)}`

export function vokabelPool(unitId: string): Vocab[] {
  return CONTENT[unitId]?.vocab ?? []
}

/**
 * Wörter der Einheit bis einschließlich der Lektion, in der `v` eingeführt wurde.
 * So tauchen als falsche Antwortmöglichkeiten keine Wörter auf, die man noch gar nicht kennt.
 */
export function bekannterPool(v: Vocab & { unit: string }): Vocab[] {
  const lessons = CONTENT[v.unit]?.lessons ?? []
  const nr = lessons.find((l) => l.neu.includes(v.id))?.nr ?? Infinity
  const ids = new Set(lessons.filter((l) => l.nr <= nr).flatMap((l) => l.neu))
  return vokabelPool(v.unit).filter((p) => ids.has(p.id))
}

function satzPool(unitId: string): Satz[] {
  return CONTENT[unitId]?.lessons.flatMap((l) => l.saetze) ?? []
}

/** Übung für eine Karte. */
export function uebungFuerKarte(k: Card, vermeiden?: Exercise['typ']): Exercise | null {
  if (k.typ === 'vokabel') {
    const v = VOCAB.get(k.ref)
    return v ? vokabelUebung(v, k.wiederholungen, bekannterPool(v), vermeiden) : null
  }
  const s = SAETZE.get(k.ref)
  return s ? satzUebung(s, k.wiederholungen, satzPool(s.unit), vermeiden) : null
}

/** Karten-Übungen so anordnen, dass nicht zweimal hintereinander dasselbe Format kommt. */
function abwechslungsreich(karten: Card[], phase: Phase, extra: boolean): Step[] {
  const steps: Step[] = []
  let letzter: Exercise['typ'] | undefined
  for (const k of karten) {
    const ex = uebungFuerKarte(k, letzter)
    if (!ex) continue
    letzter = ex.typ
    steps.push({ key: key('w'), phase, ex, cardId: k.id, extra: extra || undefined })
  }
  return steps
}

/**
 * Aufwärmen: fällige Karten. Ist wenig fällig, wird mit kürzlich Gelerntem aufgefüllt
 * (schwierigste zuerst), damit jeden Tag ca. 5 Minuten Wiederholung zusammenkommen.
 * Neue/unsichere Vokabeln werden zu "Paare finden" gebündelt – das spart Schritte.
 */
export function aufwaermen(karten: Card[], heute: DateStr, abgeschlossen: string[]): Step[] {
  const faellig = faelligeKarten(karten, heute, AUFWAERMEN_MAX)
  const faelligIds = new Set(faellig.map((k) => k.id))
  const auffuellen = karten
    .filter((k) => !faelligIds.has(k.id) && k.zuletzt && k.zuletzt < heute)
    .sort((a, b) => a.ease - b.ease || (b.zuletzt ?? '').localeCompare(a.zuletzt ?? ''))
    .slice(0, Math.max(0, AUFWAERMEN_ZIEL - faellig.length))

  const steps: Step[] = []
  // Frische Vokabeln (Stufe 0–1) als Paare-Übung bündeln (je 4)
  const frisch = faellig.filter((k) => k.typ === 'vokabel' && k.wiederholungen <= 1)
  const rest = faellig.filter((k) => !frisch.includes(k))
  for (let i = 0; i + 2 < frisch.length; i += 4) {
    const gruppe = frisch.slice(i, i + 4)
    steps.push({ key: key('z'), phase: 'wiederholung', ex: { typ: 'zuordnen', vocabIds: gruppe.map((k) => k.ref) } })
  }
  const unbuendelbar = frisch.length % 4 > 0 && frisch.length % 4 < 3 ? frisch.slice(frisch.length - (frisch.length % 4)) : []
  steps.push(...abwechslungsreich(shuffle([...rest, ...unbuendelbar]), 'wiederholung', false))
  steps.push(...abwechslungsreich(shuffle(auffuellen), 'wiederholung', true))

  // Eine Grammatik-Übung aus bereits abgeschlossenen Lektionen
  if (steps.length) {
    const grammatik = abgeschlossen
      .flatMap((id) => LESSONS.get(id)?.uebungen ?? [])
      .filter((e) => e.thema && (e.typ === 'luecke' || e.typ === 'mc'))
    if (grammatik.length) steps.splice(Math.floor(steps.length / 2), 0, { key: key('g'), phase: 'wiederholung', ex: sample(grammatik, 1)[0] })
  }
  return steps
}

/** Wörter in Gruppen von höchstens 5 teilen (9 → 5 + 4) */
export function gruppieren<T>(liste: T[], max = 5): T[][] {
  const anzahl = Math.ceil(liste.length / max)
  const groesse = Math.ceil(liste.length / Math.max(1, anzahl))
  const gruppen: T[][] = []
  for (let i = 0; i < liste.length; i += groesse) gruppen.push(liste.slice(i, i + groesse))
  return gruppen
}

function neuerStoff(lesson: Lesson & { unit: string }): Step[] {
  // Falsche Antwortmöglichkeiten nur aus Wörtern dieser und früherer Lektionen
  const bekannt = new Set(CONTENT[lesson.unit]?.lessons.filter((l) => l.nr <= lesson.nr).flatMap((l) => l.neu))
  const pool = vokabelPool(lesson.unit).filter((v) => bekannt.has(v.id))
  const steps: Step[] = []

  for (const gruppe of gruppieren(lesson.neu.filter((id) => VOCAB.has(id)))) {
    // 1. Alle Wörter der Gruppe mit Beispielsätzen auf einer Seite
    steps.push({ key: key('k'), phase: 'neu', ex: { typ: 'woerter', vocabIds: gruppe } })
    // 2. Paare finden – zählt als erste Wiederholung für alle Wörter der Gruppe
    steps.push({ key: key('z'), phase: 'neu', ex: { typ: 'zuordnen', vocabIds: gruppe } })
    // 3. Ein Wort der Gruppe im Satzzusammenhang
    for (const id of shuffle(gruppe)) {
      const ex = wortImSatz(VOCAB.get(id)!, pool)
      if (ex) {
        steps.push({ key: key('n'), phase: 'neu', ex, cardId: 'v:' + id })
        break
      }
    }
  }

  if (lesson.grammatik) steps.push({ key: key('g'), phase: 'neu', ex: { typ: 'grammatik', grammarId: lesson.grammatik } })
  // Höchstens 4 Grammatik-Übungen pro Session (die übrigen kommen später beim Aufwärmen)
  const uebungen =
    lesson.uebungen.length <= GRAMMATIK_UEBUNGEN_MAX
      ? lesson.uebungen
      : sample(
          lesson.uebungen.map((e, i) => ({ e, i })),
          GRAMMATIK_UEBUNGEN_MAX,
        )
          .sort((a, b) => a.i - b.i)
          .map((x) => x.e)
  for (const ex of uebungen) steps.push({ key: key('u'), phase: 'neu', ex })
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
  // zwei Sätze der Lektion: einmal bauen, einmal sprechen oder übersetzen
  const [a, b] = shuffle(lesson.saetze)
  if (a) steps.push({ key: key('s'), phase: 'anwenden', ex: { typ: 'ordnen', de: a.de, tr: a.tr, trAlt: a.trAlt }, cardId: 's:' + a.id })
  if (b) {
    const ex: Exercise = Math.random() < 0.5 ? { typ: 'nachsprechen', tr: b.tr, de: b.de } : { typ: 'uebersetzen', richtung: 'tr-de', frage: b.tr, antworten: [b.de, ...(b.deAlt ?? [])] }
    steps.push({ key: key('s'), phase: 'anwenden', ex, cardId: 's:' + b.id })
  }
  return steps
}

function bonus(lesson: Lesson & { unit: string }): Step[] {
  return lesson.film && FILMS.has(lesson.film) ? [{ key: key('f'), phase: 'bonus', ex: { typ: 'film', filmId: lesson.film } }] : []
}

/** Extra-Training, wenn alle verfügbaren Lektionen geschafft sind. */
function extraTraining(karten: Card[], unitIds: string[]): Step[] {
  const vok = karten
    .filter((k) => k.typ === 'vokabel' && unitIds.includes(k.unit))
    .sort((a, b) => a.ease - b.ease)
    .slice(0, 8)
  const steps = abwechslungsreich(shuffle(vok), 'neu', true)
  const dialoge = unitIds.flatMap((u) => CONTENT[u]?.dialogues ?? [])
  if (dialoge.length) steps.push({ key: key('d'), phase: 'anwenden', ex: { typ: 'rollenspiel', dialogId: sample(dialoge, 1)[0].id } })
  for (const s of sample(unitIds.flatMap(satzPool), 2)) {
    steps.push({ key: key('s'), phase: 'anwenden', ex: satzUebung(s, 1, []), cardId: 's:' + s.id, extra: true })
  }
  const filme = unitIds.flatMap((u) => CONTENT[u]?.films ?? [])
  if (filme.length) steps.push({ key: key('f'), phase: 'bonus', ex: { typ: 'film', filmId: sample(filme, 1)[0].id } })
  return steps
}

export function neueSession(opts: {
  karten: Card[]
  heute: DateStr
  lesson: (Lesson & { unit: string }) | null
  freieUnits: string[]
  abgeschlossen?: string[]
}): Session {
  const steps: Step[] = [...aufwaermen(opts.karten, opts.heute, opts.abgeschlossen ?? [])]
  if (opts.lesson) steps.push(...neuerStoff(opts.lesson), ...anwenden(opts.lesson), ...bonus(opts.lesson))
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
    steps.push({ key: key('t'), phase: 'test', ex: vokabelUebung(v, 1 + Math.floor(Math.random() * 3), unit.vocab, 'karteikarte') })
  }
  const saetze = unit.lessons.flatMap((l) => l.saetze)
  for (const s of sample(saetze, unit.test.zufallsSaetze)) {
    steps.push({ key: key('t'), phase: 'test', ex: satzUebung(s, Math.random() < 0.5 ? 0 : 2, saetze, 'nachsprechen') })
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

/** Übungen ohne Bewertung (Infoseiten) */
export function istInfo(ex: Exercise): boolean {
  return ex.typ === 'karte' || ex.typ === 'grammatik' || ex.typ === 'woerter'
}

/**
 * Zweite Chance nach einem Fehler – möglichst in einem ANDEREN Format.
 * Grammatik-Fragen, Dialoge und Bonus werden nicht wiederholt.
 */
export function zweiteChance(step: Step, details?: Record<string, Ergebnis>): Step[] {
  if (step.nochmal || step.phase === 'test' || step.phase === 'bonus') return []
  const neu = (ex: Exercise, cardId?: string): Step => ({ key: key('n'), phase: step.phase, ex, cardId, nochmal: true })

  if (step.ex.typ === 'zuordnen') {
    // nur die verwechselten Wörter nochmal, einzeln
    const falsch = Object.entries(details ?? {})
      .filter(([, e]) => e === 'falsch')
      .map(([id]) => VOCAB.get(id))
      .filter((v): v is NonNullable<typeof v> => !!v)
      .slice(0, 2)
    return falsch.map((v) => neu(vokabelUebung(v, 0, bekannterPool(v), 'zuordnen'), 'v:' + v.id))
  }
  if (step.cardId?.startsWith('v:')) {
    const v = VOCAB.get(step.cardId.slice(2))
    return v ? [neu(vokabelUebung(v, 1, bekannterPool(v), step.ex.typ), step.cardId)] : []
  }
  if (step.cardId?.startsWith('s:')) {
    const s = SAETZE.get(step.cardId.slice(2))
    return s ? [neu(satzUebung(s, 0, satzPool(s.unit), step.ex.typ), step.cardId)] : []
  }
  if (step.ex.typ === 'luecke' || step.ex.typ === 'ordnen' || step.ex.typ === 'uebersetzen') return [neu(step.ex)]
  return []
}

/** Nach einer falschen Antwort: Wiederholung(en) am Ende der aktuellen Phase einreihen. */
export function nochmalEinreihen(s: Session, step: Step, details?: Record<string, Ergebnis>): Session {
  if (s.typ === 'test') return s
  const neue = zweiteChance(step, details)
  if (!neue.length) return s
  // hinter die letzte Übung derselben Phase (mindestens direkt nach der aktuellen)
  let pos = s.index + 1
  for (let i = s.steps.length - 1; i > s.index; i--) {
    if (s.steps[i].phase === step.phase) {
      pos = i + 1
      break
    }
  }
  const steps = [...s.steps]
  steps.splice(pos, 0, ...neue)
  return { ...s, steps }
}

/** Test-Ergebnis 0–1: richtig = 1, fast = 0,5 */
export function testQuote(s: Session): number {
  const werte = Object.values(s.ergebnisse).filter((e) => e !== 'info')
  if (!werte.length) return 0
  const punkte = werte.reduce((sum, e) => sum + (e === 'richtig' ? 1 : e === 'fast' ? 0.5 : 0), 0)
  return punkte / werte.length
}
