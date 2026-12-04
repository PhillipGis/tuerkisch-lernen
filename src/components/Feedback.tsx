import type { Ergebnis } from '../lib/evaluate'
import { AudioButton } from './AudioButton'
import { Md } from './Md'

const TEXTE: Record<Ergebnis, string[]> = {
  richtig: ['Harika! 🎉', 'Çok iyi! 👏', 'Süper! ✨', 'Aferin! 🌟', 'Bravo! 💪'],
  fast: ['Fast! 🙂', 'Beinahe richtig!', 'Sehr nah dran!'],
  falsch: ['Nicht schlimm – Fehler gehören dazu. 🙂', 'Kein Problem, das kommt gleich nochmal.', 'Weiter geht’s – so lernt man!'],
}

interface Props {
  ergebnis: Ergebnis
  loesung?: string
  loesungTr?: boolean
  hinweise?: string[]
  erklaerung?: string
  onWeiter: () => void
  weiterText?: string
}

export function Feedback({ ergebnis, loesung, loesungTr = true, hinweise = [], erklaerung, onWeiter, weiterText = 'Weiter' }: Props) {
  const text = TEXTE[ergebnis][Math.floor((loesung?.length ?? 0) % TEXTE[ergebnis].length)]
  return (
    <div className={`feedback ${ergebnis}`} role="status">
      <div className="feedback-titel">{text}</div>
      {loesung && ergebnis !== 'richtig' && (
        <div className="feedback-loesung">
          Richtig: <strong lang={loesungTr ? 'tr' : 'de'}>{loesung}</strong>
          {loesungTr && <AudioButton text={loesung} />}
        </div>
      )}
      {loesung && ergebnis === 'richtig' && loesungTr && (
        <div className="feedback-loesung">
          <span lang="tr">{loesung}</span> <AudioButton text={loesung} />
        </div>
      )}
      {hinweise.map((h, i) => (
        <div key={i} className="feedback-hinweis">
          💡 {h}
        </div>
      ))}
      {erklaerung && (
        <div className="feedback-hinweis">
          📘 <Md text={erklaerung} />
        </div>
      )}
      <button className="btn primary gross" onClick={onWeiter} autoFocus>
        {weiterText}
      </button>
    </div>
  )
}
