// Eingabefeld mit Leiste für türkische Sonderzeichen.
import { useRef } from 'react'
import { SONDERZEICHEN } from '../lib/turkish'

interface Props {
  value: string
  onChange: (v: string) => void
  onEnter?: () => void
  placeholder?: string
  disabled?: boolean
  zeichen?: boolean
  lang?: 'tr' | 'de'
  autoFocus?: boolean
}

export function TurkishInput({ value, onChange, onEnter, placeholder, disabled, zeichen = true, lang = 'tr', autoFocus }: Props) {
  const ref = useRef<HTMLInputElement>(null)

  const einfuegen = (z: string) => {
    const el = ref.current
    if (!el) return onChange(value + z)
    const start = el.selectionStart ?? value.length
    const ende = el.selectionEnd ?? value.length
    const neu = value.slice(0, start) + z + value.slice(ende)
    onChange(neu)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + z.length, start + z.length)
    })
  }

  return (
    <div className="tr-input">
      <input
        ref={ref}
        type="text"
        lang={lang}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus={autoFocus}
        enterKeyHint="done"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault()
            onEnter()
          }
        }}
      />
      {zeichen && !disabled && (
        <div className="zeichen-leiste" role="toolbar" aria-label="Türkische Buchstaben">
          {SONDERZEICHEN.map((z) => (
            <button
              key={z}
              type="button"
              // pointerdown + preventDefault: die Tastatur bleibt offen
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => einfuegen(z)}
            >
              {z}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
