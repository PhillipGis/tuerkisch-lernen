import { useState } from 'react'
import { AudioButton } from '../components/AudioButton'
import { Md } from '../components/Md'
import { GRAMMAR } from '../lib/content'
import type { Exercise, Grammar } from '../types'
import type { ExProps } from './types'

export function GrammatikKarte({ karte }: { karte: Grammar['karten'][number] }) {
  return (
    <div className="grammatik-karte">
      <h3>{karte.titel}</h3>
      <p>
        <Md text={karte.text} />
      </p>
      {karte.tabelle && (
        <table className="tabelle">
          <thead>
            <tr>
              {karte.tabelle[0].map((z, i) => (
                <th key={i}>{z}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {karte.tabelle.slice(1).map((zeile, i) => (
              <tr key={i}>
                {zeile.map((z, j) => (
                  <td key={j}>{z}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {karte.beispiele && (
        <ul className="beispiele">
          {karte.beispiele.map((b, i) => (
            <li key={i}>
              <div>
                <span lang="tr" className="bsp-tr">
                  {b.tr}
                </span>
                <AudioButton text={b.tr.split('→').pop()!.trim()} />
              </div>
              <div className="leise">
                {b.de}
                {b.hinweis && <em> – {b.hinweis}</em>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Grammatik({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'grammatik' }>>) {
  const g = GRAMMAR.get(ex.grammarId)
  const [seite, setSeite] = useState(0)
  if (!g) return <button className="btn primary gross" onClick={() => onDone('info')}>Weiter</button>
  const letzte = seite >= g.karten.length - 1
  return (
    <div className="uebung">
      <div className="uebung-typ">📘 Grammatik-Baustein</div>
      <h2 className="frage">{g.titel}</h2>
      <GrammatikKarte karte={g.karten[seite]} />
      {letzte && g.tipp && <p className="notiz">{g.tipp}</p>}
      <div className="punkte">
        {g.karten.map((_, i) => (
          <span key={i} className={i === seite ? 'aktiv' : ''} />
        ))}
      </div>
      <div className="aktionen reihe">
        {seite > 0 && (
          <button className="btn" onClick={() => setSeite(seite - 1)}>
            Zurück
          </button>
        )}
        <button className="btn primary gross" onClick={() => (letzte ? onDone('info') : setSeite(seite + 1))}>
          {letzte ? 'Jetzt üben' : 'Weiter'}
        </button>
      </div>
    </div>
  )
}
