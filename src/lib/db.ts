// Speicherung im Browser (IndexedDB) + Export/Import als JSON-Backup.
import { openDB, type IDBPDatabase } from 'idb'
import type { Card } from './srs'

const DB_NAME = 'tuerkisch-lernen'
const DB_VERSION = 1

export interface DayLog {
  datum: string
  sekunden: number
  xp: number
  sessions: number
}

let dbPromise: Promise<IDBPDatabase> | null = null

function db() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(d) {
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv')
        if (!d.objectStoreNames.contains('cards')) d.createObjectStore('cards', { keyPath: 'id' })
        if (!d.objectStoreNames.contains('days')) d.createObjectStore('days', { keyPath: 'datum' })
      },
    })
  }
  return dbPromise
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await db()).get('kv', key)
}
export async function kvSet<T>(key: string, value: T): Promise<void> {
  await (await db()).put('kv', value, key)
}
export async function kvDelete(key: string): Promise<void> {
  await (await db()).delete('kv', key)
}

export async function alleKarten(): Promise<Card[]> {
  return (await db()).getAll('cards')
}
export async function karteSpeichern(k: Card): Promise<void> {
  await (await db()).put('cards', k)
}

export async function alleTage(): Promise<DayLog[]> {
  return (await db()).getAll('days')
}
export async function tagSpeichern(t: DayLog): Promise<void> {
  await (await db()).put('days', t)
}

export interface Backup {
  app: 'tuerkisch-lernen'
  version: 1
  exportiert: string
  kv: Record<string, unknown>
  cards: Card[]
  days: DayLog[]
}

export async function exportieren(): Promise<Backup> {
  const d = await db()
  const keys = (await d.getAllKeys('kv')) as string[]
  const kv: Record<string, unknown> = {}
  for (const k of keys) kv[k] = await d.get('kv', k)
  return {
    app: 'tuerkisch-lernen',
    version: 1,
    exportiert: new Date().toISOString(),
    kv,
    cards: await d.getAll('cards'),
    days: await d.getAll('days'),
  }
}

export function istBackup(x: unknown): x is Backup {
  const b = x as Backup
  return !!b && b.app === 'tuerkisch-lernen' && Array.isArray(b.cards) && Array.isArray(b.days) && typeof b.kv === 'object'
}

export async function importieren(b: Backup): Promise<void> {
  const d = await db()
  const tx = d.transaction(['kv', 'cards', 'days'], 'readwrite')
  await Promise.all([tx.objectStore('kv').clear(), tx.objectStore('cards').clear(), tx.objectStore('days').clear()])
  for (const [k, v] of Object.entries(b.kv)) await tx.objectStore('kv').put(v, k)
  for (const c of b.cards) await tx.objectStore('cards').put(c)
  for (const t of b.days) await tx.objectStore('days').put(t)
  await tx.done
}

export async function allesLoeschen(): Promise<void> {
  const d = await db()
  const tx = d.transaction(['kv', 'cards', 'days'], 'readwrite')
  await Promise.all([tx.objectStore('kv').clear(), tx.objectStore('cards').clear(), tx.objectStore('days').clear()])
  await tx.done
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen. */
export async function dauerhaftSpeichern(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist()
  } catch {
    /* ignorieren */
  }
  return false
}
