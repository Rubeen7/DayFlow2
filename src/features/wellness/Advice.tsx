import { Coffee } from 'lucide-react'
import { useStore } from '../../core/store'
import { dayKey } from '../../core/model'
import { adviceFor } from '../../core/recovery'

export function Advice() {
  const { data } = useStore()
  const info = adviceFor(data, dayKey())
  return (
    <section className="nap-advice" aria-label="Orientación de siesta" aria-live="polite">
      <span>
        <Coffee size={17} />
        Siesta · Orientación para adultos
      </span>
      <h3>
        {info.title} {info.duration}
      </h3>
      <p>{info.reason}</p>
      <small>
        No sustituye el sueño nocturno. Si te cuesta dormir por la noche, evita la siesta.
      </small>
    </section>
  )
}
