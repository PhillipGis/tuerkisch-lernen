// Für Hörübungen: Umschalter "Kein Ton? Text zeigen"
import { useState } from 'react'
import { useStore } from '../store'

/** true = Übung ohne Ton (globaler Modus oder per Knopf in dieser Übung) */
export function useOhneTon(): [boolean, () => void] {
  const { settings } = useStore()
  const [lokal, setLokal] = useState(false)
  return [settings.ohneTon || lokal, () => setLokal(true)]
}

export function OhneTonKnopf({ onClick }: { onClick: () => void }) {
  return (
    <button className="btn link klein" onClick={onClick}>
      🔇 Kein Ton? Ohne Ton weitermachen
    </button>
  )
}
