import { Sparkles } from 'lucide-react'
import { earnedXp } from '../core/model'
import { useStore } from '../core/store'
export function LevelProgress() {
  const { data } = useStore()
  const xp = earnedXp(data)
  const progress = xp % 200
  const level = Math.floor(xp / 200) + 1
  return (
    <section className="level-panel" aria-label="Tu nivel y experiencia">
      <div className="level-emblem" aria-hidden="true">
        <svg viewBox="0 0 64 64">
          <circle className="ring-track" cx="32" cy="32" r="27" />
          <circle
            className="ring-value"
            cx="32"
            cy="32"
            r="27"
            pathLength="100"
            strokeDasharray={`${progress / 2} 100`}
          />
        </svg>
        <span>{level}</span>
      </div>
      <div className="level-copy">
        <div className="level-heading">
          <h2>Nivel {level}</h2>
          <span>
            <Sparkles size={14} />
            {xp} XP
          </span>
        </div>
        <div
          className="progress-track gold-track"
          role="progressbar"
          aria-label="Avance al siguiente nivel"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={200}
        >
          <span style={{ width: `${progress / 2}%` }} />
        </div>
        <p>
          {200 - progress} XP para el nivel {level + 1}
        </p>
      </div>
    </section>
  )
}
