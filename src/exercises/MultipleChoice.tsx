import { useEffect, useMemo, useState } from 'react'
import { AudioButton } from '../components/AudioButton'
import { Feedback } from '../components/Feedback'
import { Md } from '../components/Md'
import { OhneTonKnopf, useOhneTon } from '../components/OhneTon'
import { VOCAB } from '../lib/content'
import { shuffle } from '../lib/random'
import { sprich } from '../lib/speech'
import type { Exercise } from '../types'
import type { ExProps } from './types'

type MC = Extract<Exercise, { typ: 'mc' }> | Extract<Exercise, { typ: 'hoeren' }>

export function MultipleChoice({ ex, onDone }: ExProps<MC>) {
  const reihenfolge = useMemo(() => shuffle(ex.optionen.map((_, i) => i)), [ex])
  const [gewaehlt, setGewaehlt] = useState<number | null>(null)
  const [ohneTon, ohneTonAn] = useOhneTon()
  const hoeren = ex.typ === 'hoeren'
  const optionenTr = ex.optionenTr ?? false
  const v = ex.vocabId ? VOCAB.get(ex.vocabId) : undefined
  // Kontextsatz bei "Was bedeutet …?" – zeigt das Wort im Satz, verrät aber die Bedeutung nicht
  const kontext = ex.typ === 'mc' && ex.tr && v ? v.bsp.tr : null

  useEffect(() => {
    if (hoeren) sprich(ex.tr, { auto: true })
  }, [ex, hoeren])

  const fertig = gewaehlt !== null
  const richtig = gewaehlt === ex.richtig

  return (
    <div className="uebung">
      <div className="uebung-typ">{hoeren && !ohneTon ? '👂 Hören & auswählen' : '✅ Auswählen'}</div>
      <h2 className="frage">
        <Md text={ex.frage ?? 'Was hörst du?'} />
      </h2>
      {hoeren && !ohneTon && (
        <>
          <div className="audio-zeile">
            <AudioButton text={ex.tr} gross />
            <AudioButton text={ex.tr} langsam gross />
          </div>
          {!fertig && <OhneTonKnopf onClick={ohneTonAn} />}
        </>
      )}
      {((hoeren && ohneTon) || (!hoeren && ex.tr)) && (
        <div className="tr-gross">
          <span lang="tr">{ex.tr}</span> <AudioButton text={ex.tr!} />
        </div>
      )}
      {kontext && (
        <div className="kontext" lang="tr">
          „{kontext}“
        </div>
      )}
      <div className="optionen">
        {reihenfolge.map((i) => {
          const klasse = !fertig ? '' : i === ex.richtig ? 'richtig' : i === gewaehlt ? 'falsch' : 'aus'
          return (
            <button
              key={i}
              className={`option ${klasse}`}
              disabled={fertig}
              lang={optionenTr ? 'tr' : 'de'}
              onClick={() => {
                setGewaehlt(i)
                if (optionenTr) sprich(ex.optionen[i], { auto: true })
              }}
            >
              {ex.optionen[i]}
            </button>
          )
        })}
      </div>
      {fertig && (
        <Feedback
          ergebnis={richtig ? 'richtig' : 'falsch'}
          loesung={hoeren ? ex.tr : optionenTr ? ex.optionen[ex.richtig] : undefined}
          hinweise={!richtig && !optionenTr ? [`Richtige Antwort: ${ex.optionen[ex.richtig]}`] : []}
          erklaerung={ex.typ === 'mc' ? ex.erklaerung : undefined}
          vocabId={ex.vocabId}
          onWeiter={() => onDone(richtig ? 'richtig' : 'falsch')}
        />
      )}
    </div>
  )
}
