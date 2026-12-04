// Diagnose: Warum kommt kein Ton? Zeigt, was der Browser kann, und testet die Sprachausgabe.
import { useEffect, useState } from 'react'
import { alleStimmenAnzahl, aufStimmenWarten, diagnose, geraet, sprich, ttsVerfuegbar, tuerkischeStimmen } from '../lib/speech'

type Status = { text: string; ok: boolean | null }

export function TonCheck() {
  const [, setTick] = useState(0)
  const [status, setStatus] = useState<Status | null>(null)
  useEffect(() => aufStimmenWarten(() => setTick((t) => t + 1)), [])
  const g = geraet()
  const tr = tuerkischeStimmen()

  const testen = () => {
    const vorher = { ...diagnose }
    setStatus({ text: 'Spiele „Merhaba“ ab …', ok: null })
    let gestartet = false
    const pruefeStart = setInterval(() => {
      if (diagnose.gestartet > vorher.gestartet) gestartet = true
    }, 100)
    sprich('Merhaba! Nasılsın?').then(() => {
      clearInterval(pruefeStart)
      if (diagnose.fehler > vorher.fehler) {
        setStatus({ text: `Fehler der Sprachausgabe: „${diagnose.letzterFehler}“`, ok: false })
      } else if (gestartet || diagnose.beendet > vorher.beendet) {
        setStatus({
          text: diagnose.ersatzStimme
            ? 'Die Sprachausgabe läuft – aber ohne türkische Stimme. Installiere eine (siehe unten).'
            : 'Die Sprachausgabe hat gesprochen. Hörst du nichts, liegt es an Lautstärke oder Stummschaltung (siehe Tipps).',
          ok: true,
        })
      } else {
        setStatus({ text: 'Die Sprachausgabe hat nicht gestartet. Probier die Tipps unten.', ok: false })
      }
    })
  }

  return (
    <div className="ton-check">
      <ul className="check-liste">
        <li>{ttsVerfuegbar() ? '✅' : '❌'} Sprachausgabe im Browser {ttsVerfuegbar() ? 'vorhanden' : 'nicht vorhanden'}</li>
        <li>
          {alleStimmenAnzahl() > 0 ? '✅' : '⚠️'} {alleStimmenAnzahl()} Stimmen gefunden
        </li>
        <li>
          {tr.length > 0 ? '✅' : '❌'} Türkische Stimme: {tr.length > 0 ? tr.map((v) => v.name).join(', ') : 'keine'}
        </li>
      </ul>
      <button className="btn primary gross" onClick={testen}>
        🔊 Ton testen
      </button>
      {status && <div className={`notiz ${status.ok === false ? 'fehler' : ''}`}>{status.text}</div>}
      <details className="aufklapp-klein" open={status?.ok === false}>
        <summary>Tipps, wenn kein Ton kommt</summary>
        {g === 'ios' ? (
          <ol>
            <li>
              <strong>Stumm-Schalter</strong> (bzw. Aktionstaste) am iPhone prüfen: Im Stumm-Modus bleibt die Sprachausgabe von Websites oft still.
            </li>
            <li>Während der Wiedergabe die <strong>Lautstärke-Taste</strong> drücken (Medienlautstärke).</li>
            <li>
              Die App in <strong>Safari</strong> öffnen bzw. vom Home-Bildschirm starten – nicht im Browser einer anderen App (z. B. GitHub- oder Mail-App).
            </li>
            <li>
              Türkische Stimme laden: <strong>Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Türkisch</strong>. Danach die App
              komplett schließen und neu öffnen.
            </li>
          </ol>
        ) : (
          <ol>
            <li>
              <strong>Medienlautstärke</strong> hochdrehen (Lautstärke-Taste → Medien).
            </li>
            <li>
              Die App in <strong>Chrome</strong> öffnen. Manche andere Browser (z. B. Firefox, In-App-Browser) haben keine Sprachausgabe.
            </li>
            <li>
              Türkisch installieren: <strong>Einstellungen → Bedienungshilfen → Text-in-Sprache-Ausgabe → Bevorzugte Engine: Google</strong> → ⚙️
              → <strong>Sprachdaten installieren → Türkisch</strong>. Danach Chrome komplett schließen und neu öffnen.
            </li>
          </ol>
        )}
        <p className="leise klein">Klappt es trotzdem nicht: Schalte „Ohne Ton üben“ ein – alle Übungen funktionieren auch ohne Ton.</p>
      </details>
    </div>
  )
}
