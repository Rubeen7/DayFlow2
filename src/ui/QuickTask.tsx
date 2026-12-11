import { useState, type SubmitEvent } from 'react'
import { Plus, CornerDownLeft } from 'lucide-react'
import { dayKey } from '../core/model'
import { newId } from '../core/id'
import { useStore } from '../core/store'
export function QuickTask({ date = dayKey() }: { date?: string }) {
  const [title, setTitle] = useState('')
  const { upsertTask } = useStore()
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!title.trim()) return
    upsertTask({
      id: newId(),
      title: title.trim(),
      date,
      minutes: 25,
      category: 'Personal',
      required: true,
      priority: false,
    })
    setTitle('')
  }
  return (
    <form className="quick-task" onSubmit={submit}>
      <Plus size={18} aria-hidden="true" />
      <input
        aria-label="Título de tarea rápida"
        placeholder="Añadir una tarea…"
        maxLength={140}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <button
        className="icon-button"
        aria-label="Añadir tarea rápida"
        disabled={!title.trim()}
        type="submit"
      >
        <CornerDownLeft size={18} />
      </button>
    </form>
  )
}
