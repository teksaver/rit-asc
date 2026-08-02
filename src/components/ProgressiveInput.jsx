import { useEffect, useRef, useState } from 'react'
import { db, UNASSIGNED_PLANNED_DAY_ID } from '../db'
import './ProgressiveInput.css'

export function ProgressiveInput() {
  const [value, setValue] = useState('')
  const [error, setError] = useState(null)
  const [isBusy, setIsBusy] = useState(false)
  const inputRef = useRef(null)
  // Mirrors isBusy synchronously: the state read in handleKeyDown is captured
  // at last render and can't be trusted to reflect an isBusy flip that happened
  // moments (not renders) ago on very fast repeated Enter presses.
  const isBusyRef = useRef(false)

  // Runs after React has actually removed the `disabled` attribute from the
  // DOM. Calling focus() directly in the .finally() below is too early: the
  // browser blurs a focused input the instant it becomes disabled, and that
  // commit hasn't happened yet at that point in the microtask.
  useEffect(() => {
    if (!isBusy) inputRef.current?.focus()
  }, [isBusy])

  const handleKeyDown = (event) => {
    if (event.key !== 'Enter' || isBusyRef.current) return

    const title = value.trim()
    if (!title) return

    let id
    try {
      id = crypto.randomUUID()
    } catch {
      setError("La tâche n'a pas pu être enregistrée. Réessayez.")
      return
    }

    setError(null)
    setValue('')
    isBusyRef.current = true
    setIsBusy(true)

    db.tasks
      .add({
        id,
        title,
        status: 'inbox',
        createdAt: new Date().toISOString(),
        category: null,
        priority: null,
        categoryId: null,
        plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
        checklist: [],
      })
      .catch(() => {
        setValue((current) => current || title)
        setError("La tâche n'a pas pu être enregistrée. Réessayez.")
      })
      .finally(() => {
        isBusyRef.current = false
        setIsBusy(false)
      })
  }

  return (
    <div className="progressive-input">
      <input
        ref={inputRef}
        type="text"
        className="progressive-input__field"
        placeholder="Qu'avez-vous en tête ?"
        value={value}
        onChange={(event) => {
          setValue(event.target.value)
          setError(null)
        }}
        onKeyDown={handleKeyDown}
        disabled={isBusy}
        autoFocus
        aria-label="Nouvelle tâche"
      />
      {error && (
        <p className="progressive-input__hint" role="status">
          {error}
        </p>
      )}
    </div>
  )
}
