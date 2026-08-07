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
})
