import { addDays, WOCHENTAGE_KURZ, weekday } from '../lib/dates'
import { GRAMMATIK_THEMEN, VOCAB } from '../lib/content'
import { stufe } from '../lib/srs'
import { levelFortschritt } from '../lib/xp'
import { useStore, useStreak } from '../store'

export function Statistik() {
  const { karten, tage, heute, progress, lerntage } = useStore()
  const streak = useStreak()
  const vok = [...karten.values()].filter((k) => k.typ === 'vokabel')
  const zaehl = { neu: 0, lernend: 0, sicher: 0 }
  vok.forEach((k) => zaehl[stufe(k)]++)
  const gesamtWoerter = VOCAB.size
  const saetze = [...karten.values()].filter((k) => k.typ === 'satz').length

  const letzte14 = Array.from({ length: 14 }, (_, i) => addDays(heute, i - 13))
  const minuten = letzte14.map((d) => Math.round((tage.get(d)?.sekunden ?? 0) / 60))
  const maxMin = Math.max(20, ...minuten)
  const gesamtMin = Math.round([...tage.values()].reduce((s, t) => s + t.sekunden, 0) / 60)
  const lv = levelFortschritt(progress.xp)

  return (
    <div className="seite">
      <header className="kopf">
        <h1>Statistik</h1>
      </header>

      <div className="kacheln-stat">
        <div>
          <strong>{vok.length}</strong>
          <span>Wörter gelernt</span>
        </div>
        <div>
          <strong>{streak.aktuell}</strong>
          <span>Tage Serie</span>
        </div>
        <div>
          <strong>{Math.floor(gesamtMin / 60)}h {gesamtMin % 60}m</strong>
          <span>Lernzeit</span>
        </div>
        <div>
          <strong>{lv.level}</strong>
          <span>Level · {progress.xp} XP</span>
        </div>
      </div>

      <section className="karte">
        <h3>Wortschatz</h3>
        <p className="leise">Ziel A1: ca. 600–800 Wörter · bisher verfügbar: {gesamtWoerter}</p>
        <div className="stapel">
          <div className="sicher" style={{ flex: zaehl.sicher || 0.0001 }} />
          <div className="lernend" style={{ flex: zaehl.lernend || 0.0001 }} />
          <div className="neu" style={{ flex: zaehl.neu || 0.0001 }} />
          <div className="rest" style={{ flex: Math.max(0, 700 - vok.length) }} />
        </div>
        <div className="legende">
          <span><i className="sicher" /> sicher {zaehl.sicher}</span>
          <span><i className="lernend" /> lernend {zaehl.lernend}</span>
          <span><i className="neu" /> neu {zaehl.neu}</span>
        </div>
        <p className="leise klein">„Sicher“ = du wiederholst das Wort nur noch alle 3+ Wochen. Dazu {saetze} geübte Sätze.</p>
      </section>

      <section className="karte">
        <h3>Sicherheit pro Grammatikthema</h3>
        {Object.keys(GRAMMATIK_THEMEN).map((t) => {
          const s = progress.sicherheit[t]
          return (
            <div key={t} className="thema-zeile">
              <div className="zeile">
                <span>{GRAMMATIK_THEMEN[t]}</span>
                <span className="leise">{s ? `${Math.round(s.wert * 100)} %` : '–'}</span>
              </div>
              <div className="balken">
                <div style={{ width: `${(s?.wert ?? 0) * 100}%` }} />
              </div>
            </div>
          )
        })}
      </section>

      <section className="karte">
        <h3>Lernzeit – letzte 14 Tage</h3>
        <div className="saeulen">
          {letzte14.map((d, i) => (
            <div key={d} className="saeule" title={`${d}: ${minuten[i]} Min.`}>
              <div className="saeule-wert">{minuten[i] || ''}</div>
              <div className={`saeule-balken ${lerntage.includes(d) ? 'gelernt' : ''}`} style={{ height: `${(minuten[i] / maxMin) * 100}%` }} />
              <div className="saeule-tag">{WOCHENTAGE_KURZ[weekday(d)].slice(0, 1)}</div>
            </div>
          ))}
        </div>
        <p className="leise klein">Ziel: etwa 20 Minuten pro Tag – aber jede Minute zählt!</p>
      </section>
    </div>
  )
}
