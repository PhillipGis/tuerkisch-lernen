// Lädt alle Lerninhalte. Die JSON-Dateien werden mitgebaut und vom Service Worker
// offline gespeichert. Neue Einheiten: Ordner src/content/unit-XX/ anlegen und in
// units.json auf "verfuegbar": true setzen.
import type { Dialogue, FilmSzene, Grammar, Lesson, UnitContent, UnitMeta, UnitTest, Vocab } from '../types'
import unitsJson from '../content/units.json'

const dateien = import.meta.glob('../content/unit-*/*.json', { eager: true, import: 'default' })

function datei<T>(unitId: string, name: string): T | undefined {
  const nr = unitId.replace('u', '')
  return dateien[`../content/unit-${nr}/${name}.json`] as T | undefined
}

export const UNITS: UnitMeta[] = unitsJson as UnitMeta[]

export const CONTENT: Record<string, UnitContent> = {}
for (const meta of UNITS) {
  const lessons = datei<Lesson[]>(meta.id, 'lessons')
  if (!meta.verfuegbar || !lessons) continue
  CONTENT[meta.id] = {
    meta,
    lessons,
    vocab: datei<Vocab[]>(meta.id, 'vocab') ?? [],
    grammar: datei<Grammar[]>(meta.id, 'grammar') ?? [],
    dialogues: datei<Dialogue[]>(meta.id, 'dialogues') ?? [],
    films: datei<FilmSzene[]>(meta.id, 'films') ?? [],
    test: datei<UnitTest>(meta.id, 'test') ?? { bestehenAb: 0.7, zufallsVokabeln: 10, zufallsSaetze: 3, uebungen: [] },
  }
}

// Schnellzugriff per ID
export const VOCAB = new Map<string, Vocab & { unit: string }>()
export const GRAMMAR = new Map<string, Grammar & { unit: string }>()
export const DIALOGUES = new Map<string, Dialogue & { unit: string }>()
export const FILMS = new Map<string, FilmSzene & { unit: string }>()
export const LESSONS = new Map<string, Lesson & { unit: string }>()
export const SAETZE = new Map<string, Lesson['saetze'][number] & { unit: string; lesson: string }>()

for (const [unit, c] of Object.entries(CONTENT)) {
  c.vocab.forEach((v) => VOCAB.set(v.id, { ...v, unit }))
  c.grammar.forEach((g) => GRAMMAR.set(g.id, { ...g, unit }))
  c.dialogues.forEach((d) => DIALOGUES.set(d.id, { ...d, unit }))
  c.films.forEach((f) => FILMS.set(f.id, { ...f, unit }))
  c.lessons.forEach((l) => {
    LESSONS.set(l.id, { ...l, unit })
    l.saetze.forEach((s) => SAETZE.set(s.id, { ...s, unit, lesson: l.id }))
  })
}

/** Alle Lektionen in Kursreihenfolge */
export const ALLE_LEKTIONEN = UNITS.flatMap((u) => CONTENT[u.id]?.lessons.map((l) => ({ ...l, unit: u.id })) ?? [])

export const GRAMMATIK_THEMEN: Record<string, string> = {
  aussprache: 'Aussprache & Alphabet',
  vokalharmonie: 'Vokalharmonie',
  hoeflichkeit: 'Du & Sie (sen / siz)',
  satzbau: 'Satzbau',
  personalendungen: 'Ich bin, du bist … (Endungen)',
  verneinung: 'Verneinung mit değil',
  herkunft: 'Herkunft & Sprachen (-li, -ce)',
}
