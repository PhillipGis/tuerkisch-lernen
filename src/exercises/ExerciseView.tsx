import type { Exercise } from '../types'
import { DialogHoeren, Rollenspiel } from './Dialog'
import { Diktat, Luecke, Uebersetzen } from './Eingabe'
import { Grammatik } from './Grammatik'
import { Karteikarte, NeuesWort } from './Karten'
import { MultipleChoice } from './MultipleChoice'
import { Nachsprechen } from './Nachsprechen'
import { Ordnen } from './Ordnen'
import type { ExProps } from './types'

export function ExerciseView({ ex, onDone }: ExProps<Exercise>) {
  switch (ex.typ) {
    case 'karte':
      return <NeuesWort ex={ex} onDone={onDone} />
    case 'karteikarte':
      return <Karteikarte ex={ex} onDone={onDone} />
    case 'mc':
    case 'hoeren':
      return <MultipleChoice ex={ex} onDone={onDone} />
    case 'uebersetzen':
      return <Uebersetzen ex={ex} onDone={onDone} />
    case 'diktat':
      return <Diktat ex={ex} onDone={onDone} />
    case 'luecke':
      return <Luecke ex={ex} onDone={onDone} />
    case 'ordnen':
      return <Ordnen ex={ex} onDone={onDone} />
    case 'nachsprechen':
      return <Nachsprechen ex={ex} onDone={onDone} />
    case 'grammatik':
      return <Grammatik ex={ex} onDone={onDone} />
    case 'dialog':
      return <DialogHoeren ex={ex} onDone={onDone} />
    case 'rollenspiel':
      return <Rollenspiel ex={ex} onDone={onDone} />
  }
}
