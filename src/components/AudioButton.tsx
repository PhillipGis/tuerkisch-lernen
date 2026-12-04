import { useState } from 'react'
import { sprich } from '../lib/speech'

export function AudioButton({ text, langsam, gross, label }: { text: string; langsam?: boolean; gross?: boolean; label?: string }) {
  // Antippen spielt immer ab – auch im Ohne-Ton-Modus
  const [spielt, setSpielt] = useState(false)
  const abspielen = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setSpielt(true)
    await sprich(text, { langsam })
    setSpielt(false)
  }
  return (
    <button
      type="button"
      className={`audio-btn ${gross ? 'gross' : ''} ${spielt ? 'spielt' : ''}`}
      onClick={abspielen}
      aria-label={label ?? (langsam ? 'Langsam anhören' : 'Anhören')}
    >
      {langsam ? '🐢' : '🔊'}
    </button>
  )
}

/** Türkischer Text mit Lautsprecher daneben */
export function TrText({ text, gross }: { text: string; gross?: boolean }) {
  return (
    <span className={`tr-text ${gross ? 'gross' : ''}`}>
      <span lang="tr">{text}</span>
      <AudioButton text={text} />
    </span>
  )
}
