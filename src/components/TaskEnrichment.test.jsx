import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { TaskEnrichment } from './TaskEnrichment'
import { db } from '../db'

describe('TaskEnrichment', () => {
  beforeEach(async () => {
    await db.tasks.clear()
    await db.categories.clear()
  })

  async function addTask(overrides = {}) {
    const id = crypto.randomUUID()
    await db.tasks.add({
      id,
      title: 'Tâche test',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId: null,
      checklist: [],
      ...overrides,
    })
    return db.tasks.get(id)
  }

  it('defaults to "could" priority when the task has none set', async () => {
    const task = await addTask()
    render(<TaskEnrichment task={task} />)

    const couldPill = screen.getByRole('button', { name: 'Vraiment pas obligé' })
    expect(couldPill).toHaveAttribute('aria-pressed', 'true')
  })

  it('persists priority selection to Dexie', async () => {
    const task = await addTask()
    render(<TaskEnrichment task={task} />)

    fireEvent.click(screen.getByRole('button', { name: 'Non négociable' }))

    await waitFor(async () => {
      const updated = await db.tasks.get(task.id)
      expect(updated.priority).toBe('must')
    })
  })

  it('creates a new category on the fly and assigns it to the task', async () => {
    const task = await addTask()
    render(<TaskEnrichment task={task} />)

    const input = screen.getByLabelText('Catégorie')
    fireEvent.change(input, { target: { value: 'Maison' } })
    fireEvent.submit(input.closest('form'))

    await waitFor(async () => {
      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
      expect(categories[0]).toMatchObject({ name: 'Maison' })

      const updated = await db.tasks.get(task.id)
      expect(updated.categoryId).toBe(categories[0].id)
    })
  })

  it('ignores a "mitraillette" double-submit of the new-category form fired before the write resolves', async () => {
    const transactionSpy = vi.spyOn(db, 'transaction')
    let resolveTransaction
    transactionSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveTransaction = resolve
        }),
    )

    const task = await addTask()
    render(<TaskEnrichment task={task} />)

    const input = screen.getByLabelText('Catégorie')
    fireEvent.change(input, { target: { value: 'Maison' } })
    const form = input.closest('form')
    fireEvent.submit(form)
    expect(input).toBeDisabled()

    // A second rapid submit while the first write is still pending must not
    // start a second transaction.
    fireEvent.submit(form)
    expect(transactionSpy).toHaveBeenCalledTimes(1)

    resolveTransaction()
    await waitFor(() => expect(input).not.toBeDisabled())
    expect(transactionSpy).toHaveBeenCalledTimes(1)
  })

  it('reuses an existing category instead of creating a duplicate (case-insensitive)', async () => {
    const existingId = crypto.randomUUID()
    await db.categories.add({ id: existingId, name: 'Travail', color: '#BFDBFE' })
    const task = await addTask()
    render(<TaskEnrichment task={task} />)

    const input = await screen.findByLabelText('Catégorie')
    fireEvent.change(input, { target: { value: 'travail' } })
    fireEvent.submit(input.closest('form'))

    await waitFor(async () => {
      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)

      const updated = await db.tasks.get(task.id)
      expect(updated.categoryId).toBe(existingId)
    })
  })

  it('assigns an existing category when its chip is clicked', async () => {
    const existingId = crypto.randomUUID()
    await db.categories.add({ id: existingId, name: 'Sport', color: '#BBF7D0' })
    const task = await addTask()
    render(<TaskEnrichment task={task} />)

    const chip = await screen.findByRole('button', { name: 'Sport' })
    fireEvent.click(chip)

    await waitFor(async () => {
      const updated = await db.tasks.get(task.id)
      expect(updated.categoryId).toBe(existingId)
    })
  })

  it('adds a checklist item and persists it to Dexie', async () => {
    const task = await addTask()
    render(<TaskEnrichment task={task} />)

    const input = screen.getByLabelText('Checklist')
    fireEvent.change(input, { target: { value: 'Réserver la salle' } })
    fireEvent.submit(input.closest('form'))

    await waitFor(async () => {
      const updated = await db.tasks.get(task.id)
      expect(updated.checklist).toHaveLength(1)
      expect(updated.checklist[0]).toMatchObject({
        text: 'Réserver la salle',
        isCompleted: false,
      })
    })

    expect(input).toHaveValue('')
  })

  it('appends new checklist items without discarding existing ones', async () => {
    const existingItem = { id: crypto.randomUUID(), text: 'Déjà présent', isCompleted: true }
    const task = await addTask({ checklist: [existingItem] })
    render(<TaskEnrichment task={task} />)

    const input = screen.getByLabelText('Checklist')
    fireEvent.change(input, { target: { value: 'Nouvel item' } })
    fireEvent.submit(input.closest('form'))

    await waitFor(async () => {
      const updated = await db.tasks.get(task.id)
      expect(updated.checklist).toHaveLength(2)
      expect(updated.checklist[0]).toMatchObject(existingItem)
      expect(updated.checklist[1]).toMatchObject({ text: 'Nouvel item', isCompleted: false })
    })
  })

  it('does not add an empty checklist item', async () => {
    const task = await addTask()
    render(<TaskEnrichment task={task} />)

    const input = screen.getByLabelText('Checklist')
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.submit(input.closest('form'))

    const updated = await db.tasks.get(task.id)
    expect(updated.checklist).toHaveLength(0)
  })

  describe('Marqueur « Routine » (Story 6.2)', () => {
    beforeEach(async () => {
      await db.templateRoutines.clear()
      await db.timeBlocks.clear()
    })

    async function addActiveTimeBlock(overrides = {}) {
      const id = crypto.randomUUID()
      await db.timeBlocks.add({
        id,
        dayTemplateId: crypto.randomUUID(),
        categoryId: null,
        startTime: '09:00',
        endTime: '10:00',
        ...overrides,
      })
      return id
    }

    it('marque une tâche du Dépôt comme Routine', async () => {
      const task = await addTask()
      render(<TaskEnrichment task={task} />)

      const checkbox = screen.getByRole('checkbox', { name: /routine/i })
      expect(checkbox).not.toBeChecked()
      fireEvent.click(checkbox)

      await waitFor(async () => {
        const updated = await db.tasks.get(task.id)
        expect(updated.isRoutine).toBe(true)
      })
    })

    it('démarque une Routine sans attachement actif', async () => {
      const task = await addTask({ isRoutine: true })
      render(<TaskEnrichment task={task} />)

      const checkbox = screen.getByRole('checkbox', { name: /routine/i })
      expect(checkbox).toBeChecked()
      fireEvent.click(checkbox)

      await waitFor(async () => {
        const updated = await db.tasks.get(task.id)
        expect(updated.isRoutine).toBe(false)
      })
    })

    it('bloque le démarquage d’une Routine ayant au moins un attachement actif, avec un message explicite', async () => {
      const task = await addTask({ isRoutine: true })
      const timeBlockId = await addActiveTimeBlock()
      await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId, taskId: task.id })
      render(<TaskEnrichment task={task} />)

      const checkbox = screen.getByRole('checkbox', { name: /routine/i })
      fireEvent.click(checkbox)

      expect(await screen.findByRole('alert')).toHaveTextContent(/détachez d.abord cette routine/i)
      // Pas d'écriture : la tâche reste marquée Routine, la case reste cochée.
      const updated = await db.tasks.get(task.id)
      expect(updated.isRoutine).toBe(true)
      expect(checkbox).toBeChecked()
    })

    it('ne bloque PAS le démarquage quand le seul attachement porte sur une Plage archivée (revue du 2026-08-12)', async () => {
      const task = await addTask({ isRoutine: true })
      const timeBlockId = await addActiveTimeBlock({ archived: true })
      await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId, taskId: task.id })
      render(<TaskEnrichment task={task} />)

      const checkbox = screen.getByRole('checkbox', { name: /routine/i })
      fireEvent.click(checkbox)

      await waitFor(async () => {
        const updated = await db.tasks.get(task.id)
        expect(updated.isRoutine).toBe(false)
      })
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('empêche de marquer « Routine » un clone déjà instancié (sourceRoutineId défini)', async () => {
      const task = await addTask({ isRoutine: false, sourceRoutineId: crypto.randomUUID() })
      render(<TaskEnrichment task={task} />)

      const checkbox = screen.getByRole('checkbox', { name: /routine/i })
      expect(checkbox).not.toBeChecked()
      fireEvent.click(checkbox)

      expect(await screen.findByRole('alert')).toHaveTextContent(/clone.*ne peut pas devenir lui-même une routine/i)
      const updated = await db.tasks.get(task.id)
      expect(updated.isRoutine).toBe(false)
    })

    it('empêche de marquer « Routine » une tâche déjà assignée à une journée (plannedDayId non vide, revue round 2)', async () => {
      const task = await addTask({ isRoutine: false, plannedDayId: crypto.randomUUID(), timeBlockId: null })
      render(<TaskEnrichment task={task} />)

      const checkbox = screen.getByRole('checkbox', { name: /routine/i })
      expect(checkbox).not.toBeChecked()
      fireEvent.click(checkbox)

      expect(await screen.findByRole('alert')).toHaveTextContent(/retirez d.abord cette tâche de sa journée/i)
      const updated = await db.tasks.get(task.id)
      expect(updated.isRoutine).toBe(false)
    })

    it("un double-clic sur la case « Routine » pendant la première bascule en vol n'écrit qu'une seule fois (AD-7, revue round 2)", async () => {
      // Espionne `db.tasks.update` plutôt que `db.transaction` : Dexie ouvre
      // aussi des transactions implicites pour de simples lectures (dont
      // celles d'`useLiveQuery`), donc `db.transaction` est appelé bien plus
      // souvent que le seul toggle explicite — `update`, lui, n'est appelé que
      // par l'écriture réelle de bascule.
      const task = await addTask()
      let resolveUpdate
      const updateSpy = vi.spyOn(db.tasks, 'update').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveUpdate = resolve
          }),
      )
      render(<TaskEnrichment task={task} />)

      const checkbox = screen.getByRole('checkbox', { name: /routine/i })
      fireEvent.click(checkbox)
      expect(checkbox).toBeDisabled()

      // Un second clic pendant que la première bascule est encore en vol doit
      // être un no-op : le verrou (Set + Ref) le rejette avant même d'entrer
      // dans la transaction.
      fireEvent.click(checkbox)

      await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1))
      // Laisse une chance à un éventuel second appel concurrent de se glisser
      // avant de conclure qu'il n'y en a eu qu'un.
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(updateSpy).toHaveBeenCalledTimes(1)

      resolveUpdate()
      await waitFor(() => expect(checkbox).not.toBeDisabled())
      expect(updateSpy).toHaveBeenCalledTimes(1)
    })
  })
})
