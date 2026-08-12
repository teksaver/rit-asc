import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, UNASSIGNED_PLANNED_DAY_ID } from '../db'
import { PRIORITY_OPTIONS } from '../constants/priority'
import './TaskEnrichment.css'

const PASTEL_PALETTE = ['#FDE68A', '#BFDBFE', '#FBCFE8', '#C7D2FE', '#BBF7D0', '#FED7AA']

// Levée quand l'utilisateur tente de démarquer une Routine (`isRoutine: true`)
// qui porte encore au moins un attachement actif (Story 6.2, Boundaries &
// Constraints : « Never » démarquer sans détacher d'abord). Distinguée d'une
// erreur Dexie générique pour afficher le bon message explicite sans loguer un
// faux positif en `console.error` — même convention que
// `DuplicateTemplateNameError`/`MissingRowError` dans ConfigurationView.jsx.
class ActiveRoutineAttachmentError extends Error {
  constructor() {
    super('Détachez d’abord cette routine de ses plages horaires avant de retirer le marqueur.')
  }
}

// Levée quand l'utilisateur tente de marquer « Routine » un CLONE
// (`sourceRoutineId` déjà défini) : une Routine n'est jamais elle-même
// l'instance planifiée d'une autre Routine (spec-6-2, revue du 2026-08-12).
class CloneCannotBeRoutineError extends Error {
  constructor() {
    super("Un clone déjà instancié ne peut pas devenir lui-même une routine.")
  }
}

// Levée quand l'utilisateur tente de marquer « Routine » une tâche déjà
// assignée à une date (`plannedDayId` non vide) — symétrique de la garde
// d'assignation manuelle (WeekView.jsx/TodayView.jsx) : une Routine ne quitte
// jamais le Dépôt, donc elle ne peut pas non plus y ENTRER en étant déjà
// ailleurs (Story 6.2, revue du 2026-08-12).
class AlreadyAssignedError extends Error {
  constructor() {
    super('Retirez d’abord cette tâche de sa journée avant de la marquer routine.')
  }
}

export function TaskEnrichment({ task }) {
  const [newCategoryName, setNewCategoryName] = useState('')
  const [newChecklistText, setNewChecklistText] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [isSubmittingCategory, setIsSubmittingCategory] = useState(false)
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  const newCategoryInputRef = useRef(null)
  const hasSubmittedCategoryRef = useRef(false)
  // Verrou scopé par id (Set + Ref), sur le modèle `pendingTemplateActionIds`/
  // `attachRoutine`/`detachRoutine` (ConfigurationView.jsx, AD-7) : empêche un
  // double-clic sur la case « Routine » de démarrer une seconde transaction de
  // bascule pendant que la première est encore en vol.
  const [pendingRoutineToggleIds, setPendingRoutineToggleIds] = useState(() => new Set())
  const pendingRoutineToggleIdsRef = useRef(new Set())

  // Same fix as ProgressiveInput: refocus only once React has actually
  // removed `disabled` from the DOM, not synchronously in the .finally()
  // below (the browser blurs a disabled input, and that commit hasn't
  // landed yet at that point in the microtask). Skipped on mount — only a
  // real submission (tracked via the ref) should steal focus back.
  useEffect(() => {
    if (!isSubmittingCategory && hasSubmittedCategoryRef.current) {
      newCategoryInputRef.current?.focus()
    }
  }, [isSubmittingCategory])

  const selectedPriority = task.priority ?? 'could'
  const isRoutine = Boolean(task.isRoutine)

  const isRoutineTogglePending = pendingRoutineToggleIds.has(task.id)

  // Marquer une tâche « Routine » est autorisé sauf pour un CLONE
  // (`sourceRoutineId` défini, une Routine n'est jamais elle-même l'instance
  // planifiée d'une autre Routine) ou une tâche déjà assignée à une date
  // (`plannedDayId` non vide) : une Routine ne quitte jamais le Dépôt, donc
  // elle ne peut pas non plus y entrer en étant déjà ailleurs (symétrique de
  // la garde d'assignation manuelle, WeekView.jsx/TodayView.jsx). Démarquer,
  // lui, exige qu'elle n'ait plus aucun attachement ACTIF — un attachement sur
  // une Plage ARCHIVÉE ne compte pas : la Plage n'instanciera plus jamais
  // rien, le bloquer figerait le marqueur sans raison (le texte de la Story a
  // toujours dit « actifs »).
  // Lecture ET écriture dans la même transaction `rw` : la re-vérification
  // atomique évite qu'un attachement (ou une assignation) créé juste après la
  // lecture pré-clic ne s'intercale, même s'il s'agit d'un cas très marginal
  // pour une app mono-utilisateur locale (même précaution que
  // ConfigurationView.jsx, AD-7). Verrou par id (Set + Ref) sur le toggle
  // lui-même : un double-clic pendant que la première transaction est en vol
  // est un no-op plutôt que de démarrer une seconde bascule concurrente.
  const toggleRoutine = async () => {
    if (pendingRoutineToggleIdsRef.current.has(task.id)) return
    pendingRoutineToggleIdsRef.current.add(task.id)
    setPendingRoutineToggleIds(new Set(pendingRoutineToggleIdsRef.current))
    setErrorMsg('')
    try {
      await db.transaction('rw', db.tasks, db.templateRoutines, db.timeBlocks, async () => {
        const currentTask = await db.tasks.get(task.id)
        if (!currentTask) return
        const nextIsRoutine = !currentTask.isRoutine
        if (nextIsRoutine) {
          if (currentTask.sourceRoutineId) throw new CloneCannotBeRoutineError()
          // Même convention que `TaskCard.jsx` (`isRemovable`) : `null`/`undefined`
          // et le sentinel `UNASSIGNED_PLANNED_DAY_ID` désignent tous deux
          // « au Dépôt ». Comparer au seul sentinel rejetterait à tort une
          // tâche dont `plannedDayId` vaut encore `null` (jamais affectée).
          const isAlreadyAssigned =
            Boolean(currentTask.plannedDayId) && currentTask.plannedDayId !== UNASSIGNED_PLANNED_DAY_ID
          if (isAlreadyAssigned) throw new AlreadyAssignedError()
        } else {
          const attachments = await db.templateRoutines.where('taskId').equals(task.id).toArray()
          if (attachments.length > 0) {
            const timeBlockIds = [...new Set(attachments.map((attachment) => attachment.timeBlockId))]
            const timeBlocks = await db.timeBlocks.bulkGet(timeBlockIds)
            const hasActiveAttachment = timeBlocks.some((block) => block && !block.archived)
            if (hasActiveAttachment) throw new ActiveRoutineAttachmentError()
          }
        }
        await db.tasks.update(task.id, { isRoutine: nextIsRoutine })
      })
    } catch (err) {
      if (
        err instanceof ActiveRoutineAttachmentError ||
        err instanceof CloneCannotBeRoutineError ||
        err instanceof AlreadyAssignedError
      ) {
        setErrorMsg(err.message)
      } else {
        console.error(err)
        setErrorMsg('Impossible de mettre à jour cette tâche.')
      }
    } finally {
      pendingRoutineToggleIdsRef.current.delete(task.id)
      setPendingRoutineToggleIds(new Set(pendingRoutineToggleIdsRef.current))
    }
  }

  const setPriority = (value) => {
    db.tasks.update(task.id, { priority: value }).catch((err) => {
      console.error(err)
      setErrorMsg("Impossible de mettre à jour la priorité.")
    })
  }

  const assignCategory = (categoryId) => {
    db.tasks.update(task.id, { categoryId }).catch((err) => {
      console.error(err)
      setErrorMsg("Impossible d'assigner la catégorie.")
    })
  }

  const createAndAssignCategory = async (event) => {
    event.preventDefault()
    if (isSubmittingCategory) return
    const name = newCategoryName.trim()
    if (!name) {
      setErrorMsg('')
      return
    }

    setErrorMsg('')
    setIsSubmittingCategory(true)
    hasSubmittedCategoryRef.current = true
    try {
      await db.transaction('rw', db.categories, db.tasks, async () => {
        let categoryId
        const existing = await db.categories.where('name').equalsIgnoreCase(name).first()
        if (existing) {
          categoryId = existing.id
        } else {
          categoryId = crypto.randomUUID()
          let hash = 0
          for (let i = 0; i < name.length; i++) {
            hash = (hash << 5) - hash + name.charCodeAt(i)
            hash |= 0
          }
          const color = PASTEL_PALETTE[Math.abs(hash) % PASTEL_PALETTE.length]
          await db.categories.add({ id: categoryId, name, color })
        }
        await db.tasks.update(task.id, { categoryId })
      })
      setNewCategoryName('')
    } catch (err) {
      console.error(err)
      setErrorMsg("Erreur lors de la création de la catégorie.")
    } finally {
      setIsSubmittingCategory(false)
    }
  }

  const addChecklistItem = async (event) => {
    event.preventDefault()
    const text = newChecklistText.trim()
    if (!text) {
      setErrorMsg('')
      return
    }

    setErrorMsg('')
    const newItem = { id: crypto.randomUUID(), text, isCompleted: false }

    try {
      await db.transaction('rw', db.tasks, async () => {
        const currentTask = await db.tasks.get(task.id)
        if (!currentTask) throw new Error("Tâche introuvable")
        const updatedChecklist = [...(currentTask.checklist ?? []), newItem]
        await db.tasks.update(task.id, { checklist: updatedChecklist })
      })
      setNewChecklistText('')
    } catch (err) {
      console.error(err)
      setErrorMsg("Impossible d'ajouter cet élément à la checklist.")
    }
  }

  return (
    <div className="task-enrichment">
      {errorMsg && <div className="task-enrichment__error" role="alert">{errorMsg}</div>}
      <div className="task-enrichment__section">
        <label className="task-enrichment__checkbox-label">
          <input
            type="checkbox"
            checked={isRoutine}
            disabled={isRoutineTogglePending}
            onChange={toggleRoutine}
          />
          Routine (reste au Dépôt et se replanifie automatiquement)
        </label>
      </div>

      <div className="task-enrichment__section">
        <p className="task-enrichment__label">Priorité</p>
        <div className="task-enrichment__pills" role="group" aria-label="Priorité de la tâche">
          {PRIORITY_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`task-enrichment__pill${
                selectedPriority === option.value ? ' task-enrichment__pill--selected' : ''
              }`}
              aria-pressed={selectedPriority === option.value}
              onClick={() => setPriority(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="task-enrichment__section">
        <label htmlFor="new-category-input" className="task-enrichment__label">Catégorie</label>
        <div className="task-enrichment__pills" role="group" aria-label="Catégories existantes">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`task-enrichment__pill${
                task.categoryId === category.id ? ' task-enrichment__pill--selected' : ''
              }`}
              style={{ backgroundColor: category.color }}
              aria-pressed={task.categoryId === category.id}
              onClick={() => assignCategory(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
        <form 
          className="task-enrichment__form" 
          aria-label="Ajouter une catégorie" 
          onSubmit={createAndAssignCategory}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          <input
            ref={newCategoryInputRef}
            id="new-category-input"
            type="text"
            className="task-enrichment__new-category"
            placeholder="Nouvelle catégorie…"
            value={newCategoryName}
            maxLength={50}
            disabled={isSubmittingCategory}
            onChange={(event) => setNewCategoryName(event.target.value)}
          />
          <button type="submit" className="task-enrichment__submit" disabled={isSubmittingCategory}>
            Ajouter
          </button>
        </form>
      </div>

      <div className="task-enrichment__section">
        <label htmlFor="new-checklist-input" className="task-enrichment__label">Checklist</label>
        <form
          className="task-enrichment__form"
          aria-label="Ajouter un élément à la checklist"
          onSubmit={addChecklistItem}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          <input
            id="new-checklist-input"
            type="text"
            className="task-enrichment__checklist-input"
            placeholder="Ajouter un prérequis…"
            value={newChecklistText}
            maxLength={200}
            onChange={(event) => setNewChecklistText(event.target.value)}
          />
          <button type="submit" className="task-enrichment__submit">Ajouter</button>
        </form>
      </div>
    </div>
  )
}
