// XP und Level
export const XP = {
  richtig: 10,
  fast: 6,
  falsch: 2, // Dranbleiben zählt auch!
  sessionFertig: 30,
  testBestanden: 50,
  bonus: 15, // Filmszene
}

/** Level n braucht insgesamt 50·n·(n−1) XP: L2 = 100, L3 = 300, L4 = 600 … */
export function xpFuerLevel(level: number): number {
  return 50 * level * (level - 1)
}

export function levelAus(xp: number): number {
  let l = 1
  while (xpFuerLevel(l + 1) <= xp) l++
  return l
}

export function levelFortschritt(xp: number): { level: number; imLevel: number; bisNaechstes: number } {
  const level = levelAus(xp)
  const start = xpFuerLevel(level)
  const ende = xpFuerLevel(level + 1)
  return { level, imLevel: xp - start, bisNaechstes: ende - start }
}

const TITEL = [
  'Yeni başlayan', // Anfänger:in
  'Merak eden', // Neugierige:r
  'Öğrenci', // Schüler:in
  'Gezgin', // Reisende:r
  'Konuşkan', // Gesprächige:r
  'Usta', // Meister:in
]

export function levelTitel(level: number): string {
  return TITEL[Math.min(TITEL.length - 1, Math.floor((level - 1) / 3))]
}
