import { Notes } from './Notes'
import { useState } from 'react'
import { ArrowLeft, Heart, CloudSun, BookOpen, Compass, ChartSpline } from 'lucide-react'
import { Insights } from './Insights'
import { Reminders } from './Reminders'
import { Purpose } from './Purpose'
import { CheckIns } from './CheckIns'

export function Mind() {
  const [tab, select] = useState('Check-ins')
  return (
    <div className="well">
      <a href="#more" className="well-back">
        <ArrowLeft size={16} />
        Más
      </a>
      <header className="page-intro">
        <h1>
          Mente<span>.</span>
        </h1>
        <Reminders />
      </header>
      <nav className="well-nav" aria-label="Mente">
        {(
          [
            ['Check-ins', Heart],
            ['Ligera', CloudSun],
            ['Diario', BookOpen],
            ['Mi porqué', Compass],
            ['Análisis', ChartSpline],
          ] as const
        ).map(([label, Icon]) => (
          <button key={label} aria-pressed={tab === label} onClick={() => select(label)}>
            <Icon size={18} />
            {label}
          </button>
        ))}
      </nav>
      {tab === 'Análisis' ? (
        <Insights />
      ) : tab === 'Mi porqué' ? (
        <Purpose />
      ) : tab === 'Ligera' || tab === 'Diario' ? (
        <Notes key={tab} light={tab === 'Ligera'} />
      ) : (
        <CheckIns />
      )}
    </div>
  )
}
