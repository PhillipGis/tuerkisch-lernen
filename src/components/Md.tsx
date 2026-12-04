// Sehr kleiner Formatierer: **fett** wird hervorgehoben.
export function Md({ text }: { text: string }) {
  const teile = text.split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {teile.map((t, i) => (t.startsWith('**') && t.endsWith('**') ? <strong key={i}>{t.slice(2, -2)}</strong> : <span key={i}>{t}</span>))}
    </>
  )
}
