import type { AppData } from './model'
import { lookup, timeInMadrid } from './wellness'
function minutes(value: string) {
  const [hour, min] = value.split(':').map(Number)
  return hour * 60 + min
}
// Orientación para horarios diurnos de adultos. Reglas y fuentes en docs/WELLNESS.md.
export function napAdvice(
  hours: number | undefined,
  energy: number | undefined,
  time: string,
  bedtime?: string,
) {
  if (hours === undefined || energy === undefined)
    return {
      title: 'Faltan datos para orientarte.',
      reason: 'Necesitamos las horas de sueño y la energía de esta mañana.',
    }
  const now = minutes(time)
  const untilBed = bedtime ? (minutes(bedtime) - now + 1440) % 1440 : Infinity
  // Reservar tiempo para terminar la pausa, incluyendo si se consulta por la mañana.
  const wait = Math.max(0, 12 * 60 - now)
  if (now + 20 > 15 * 60 || now < 6 * 60 || untilBed <= wait + 20 + 6 * 60)
    return {
      title: 'Mejor reservar el descanso para la noche.',
      reason: 'Por la hora, una siesta podría interferir con tu sueño nocturno.',
    }
  if (energy <= 2 || (hours < 7 && energy === 3))
    return {
      title: 'Una siesta corta podría ayudarte.',
      reason:
        (hours < 7 ? 'Dormiste menos de siete horas. ' : 'Tu energía esta mañana era baja. ') +
        (now < 12 * 60
          ? 'Si lo necesitas, al principio de la tarde, antes de las 15:00.'
          : 'Si lo necesitas, procura terminar antes de las 15:00.'),
      duration: '10–20 min',
    }
  if (hours < 7 || energy === 3)
    return {
      title: 'Podría convenirte descansar.',
      reason: 'Una pausa tranquila sin dormir también es una opción.',
    }
  return {
    title: 'No parece necesaria una siesta.',
    reason: 'Has indicado que tienes energía. Descansa si te apetece.',
  }
}
export function adviceFor(d: AppData, date: string) {
  return napAdvice(
    lookup(d, 'sleep', date)?.hours,
    lookup(d, 'morning', date)?.energy,
    timeInMadrid(),
    lookup(d, 'reminders')?.bedtime,
  )
}
