// Datentypen für Lerninhalte (JSON) und Übungen.

export interface Beispiel {
  tr: string
  de: string
  hinweis?: string
}

export interface Vocab {
  id: string
  tr: string
  trAlt?: string[]
  de: string
  deAlt?: string[]
  typ: string // Nomen, Verb, Ausdruck …
  bsp: Beispiel
  notiz?: string
  /** Gesetzt, wenn die Angabe von einer Muttersprachlerin / einem Muttersprachler geprüft werden sollte */
  pruefen?: string
}

export interface Satz {
  id: string
  tr: string
  trAlt?: string[]
  de: string
  deAlt?: string[]
  pruefen?: string
}

export interface GrammarCard {
  titel: string
  text: string
  beispiele?: Beispiel[]
  tabelle?: string[][]
}

export interface Grammar {
  id: string
  thema: string // Statistik-Kategorie, z. B. "vokalharmonie"
  titel: string
  karten: GrammarCard[]
  tipp?: string
  pruefen?: string
}

export interface DialogLine {
  sprecher: string
  tr: string
  de: string
  /** Diese Zeile spreche ich im Rollenspiel */
  ich?: boolean
  /** Falsche Antwortmöglichkeiten fürs Rollenspiel */
  falsch?: string[]
}

export interface Frage {
  frage: string
  optionen: string[]
  richtig: number
}

export interface Dialogue {
  id: string
  titel: string
  situation: string
  zeilen: DialogLine[]
  fragen: Frage[]
  pruefen?: string
}

export interface Lesson {
  id: string
  nr: number
  titel: string
  ziel: string
  neu: string[]
  saetze: Satz[]
  grammatik?: string
  uebungen: Exercise[]
  dialog?: { id: string; modus: 'hoeren' | 'rollenspiel' }
  /** Bonus-Filmszene am Ende der Session */
  film?: string
}

/** Kurze Szene, inspiriert von einem berühmten Film – Bonus am Ende einer Session */
export interface FilmSzene {
  id: string
  titel: string
  film: string
  jahr: number
  /** Worum es in der Originalszene geht (auf Deutsch) */
  inspiration: string
  /** Berühmtes Zitat: Original + unsere Übersetzung */
  zitat?: { original: string; tr: string; de: string }
  zeilen: DialogLine[]
  umgangssprache?: { tr: string; de: string; erklaerung: string }[]
  pruefen?: string
}

export interface UnitMeta {
  id: string
  nr: number
  titel: string
  thema: string
  grammatik: string[]
  wortfelder: string
  verfuegbar: boolean
}

export interface UnitTest {
  bestehenAb: number // 0–1
  zufallsVokabeln: number
  zufallsSaetze: number
  uebungen: Exercise[]
}

export interface UnitContent {
  meta: UnitMeta
  vocab: Vocab[]
  grammar: Grammar[]
  dialogues: Dialogue[]
  lessons: Lesson[]
  films: FilmSzene[]
  test: UnitTest
}

interface Basis {
  /** Grammatik-Thema für die Statistik "Sicherheit pro Thema" */
  thema?: string
  /** Vokabel, zu der die Übung gehört – dann wird nach der Antwort der Beispielsatz gezeigt */
  vocabId?: string
}

export type Exercise = Basis &
  (
    | { typ: 'karte'; vocabId: string }
    /** Mehrere neue Wörter auf einer Seite, jeweils mit Beispielsatz */
    | { typ: 'woerter'; vocabIds: string[] }
    /** Paare finden: Türkisch ↔ Deutsch */
    | { typ: 'zuordnen'; vocabIds: string[] }
    | { typ: 'karteikarte'; vocabId: string; richtung: 'tr-de' | 'de-tr' }
    | { typ: 'mc'; frage: string; tr?: string; optionen: string[]; richtig: number; erklaerung?: string; optionenTr?: boolean }
    | { typ: 'hoeren'; tr: string; frage?: string; optionen: string[]; richtig: number; optionenTr?: boolean }
    | { typ: 'diktat'; tr: string; trAlt?: string[]; de: string }
    | { typ: 'ordnen'; de: string; tr: string; trAlt?: string[]; extra?: string[] }
    | {
        typ: 'luecke'
        /** Satz mit ___ an der Stelle der Lücke */
        satz: string
        loesung: string
        loesungAlt?: string[]
        optionen?: string[]
        de?: string
        erklaerung?: string
        /** 'wort': ein ganzes Wort fehlt (tolerant); Standard 'suffix': eine Endung fehlt (streng) */
        art?: 'suffix' | 'wort'
        /** Vollständiger Satz in Originalschreibung (für die Anzeige nach der Antwort) */
        voll?: string
      }
    | { typ: 'uebersetzen'; richtung: 'de-tr' | 'tr-de'; frage: string; antworten: string[]; hinweis?: string }
    | { typ: 'nachsprechen'; tr: string; de: string }
    | { typ: 'grammatik'; grammarId: string }
    | { typ: 'dialog'; dialogId: string }
    | { typ: 'rollenspiel'; dialogId: string }
    | { typ: 'film'; filmId: string }
  )

export type ExerciseTyp = Exercise['typ']
