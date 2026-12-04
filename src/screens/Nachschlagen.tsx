// Wortliste und Grammatik einer Einheit zum Nachschlagen
import { AudioButton } from '../components/AudioButton'
import { navigate } from '../components/router'
import { GrammatikKarte } from '../exercises/Grammatik'
import { CONTENT } from '../lib/content'
import { stufe } from '../lib/srs'
import { useStore } from '../store'

const STUFE_TEXT = { neu: 'neu', lernend: 'lernend', sicher: 'sicher' }

export function Woerter({ unitId }: { unitId: string }) {
  const { karten } = useStore()
  const c = CONTENT[unitId]
  if (!c) return null
  return (
    <div className="seite">
      <header className="kopf">
        <button className="btn icon" onClick={() => navigate('/pfad')} aria-label="Zurück">
          ←
        </button>
        <h1>Wörter · {c.meta.titel}</h1>
      </header>
      {c.lessons.map((l) => (
        <section key={l.id} className="karte">
          <h3>{l.titel}</h3>
          <ul className="wortliste">
            {l.neu.map((id) => {
              const v = c.vocab.find((x) => x.id === id)
              if (!v) return null
              const k = karten.get('v:' + id)
              const st = k ? stufe(k) : null
              return (
                <li key={id}>
                  <div>
                    <strong lang="tr">{v.tr}</strong> <AudioButton text={v.tr.replace('…', '')} />
                    <div className="leise">{v.de}</div>
                    <div className="wl-satz">
                      <span lang="tr">{v.bsp.tr}</span> <AudioButton text={v.bsp.tr} />
                      <div className="leise klein">{v.bsp.de}</div>
                    </div>
                  </div>
                  {st && <span className={`stufe ${st}`}>{STUFE_TEXT[st]}</span>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function GrammatikListe({ unitId }: { unitId: string }) {
  const c = CONTENT[unitId]
  if (!c) return null
  return (
    <div className="seite">
      <header className="kopf">
        <button className="btn icon" onClick={() => navigate('/pfad')} aria-label="Zurück">
          ←
        </button>
        <h1>Grammatik · {c.meta.titel}</h1>
      </header>
      {c.grammar.map((g) => (
        <details key={g.id} className="karte aufklapp">
          <summary>{g.titel}</summary>
          {g.karten.map((k, i) => (
            <GrammatikKarte key={i} karte={k} />
          ))}
          {g.tipp && <p className="notiz">{g.tipp}</p>}
        </details>
      ))}
    </div>
  )
}
