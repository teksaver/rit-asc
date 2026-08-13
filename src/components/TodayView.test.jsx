import { describe, it, expect, beforeEach, beforeAll, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { TodayView } from './TodayView'
import { db } from '../db'

beforeAll(() => {
  window.HTMLElement.prototype.setPointerCapture = () => {}
  window.HTMLElement.prototype.releasePointerCapture = () => {}
  window.HTMLElement.prototype.hasPointerCapture = () => true
  // jsdom doesn't implement elementFromPoint at all (throws "not a function"); the
  // drag & drop hit-testing needs a stub, overridden per test for drop scenarios.
  document.elementFromPoint = () => null
})

describe('TodayView', () => {
  beforeEach(async () => {
    vi.setSystemTime(new Date('2026-07-06T10:00:00'))
    await db.tasks.clear()
    await db.categories.clear()
    await db.dayTemplates.clear()
    await db.timeBlocks.clear()
    await db.plannedDays.clear()
    await db.templateRoutines.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    document.elementFromPoint = () => null
  })

  it('silently onboards on an empty database and shows the standard day', async () => {
    render(<TodayView />)

    expect(await screen.findByText('Journée Standard')).toBeInTheDocument()
    expect(screen.getByText(/09:00.*12:00/)).toBeInTheDocument()

    const dayTemplates = await db.dayTemplates.toArray()
    expect(dayTemplates).toHaveLength(1)
  })

  it('shows the time blocks of an existing PlannedDay', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Deep Work', color: '#BFDBFE' })
    await db.timeBlocks.add({
      id: crypto.randomUUID(),
      dayTemplateId,
      categoryId,
      startTime: '10:00',
      endTime: '11:00',
    })
    await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })

    render(<TodayView />)

    expect(await screen.findByText('Télétravail')).toBeInTheDocument()
    expect(screen.getByText(/10:00.*11:00/)).toBeInTheDocument()
    expect(screen.getByText('Deep Work')).toBeInTheDocument()
  })

  it('invites to plan when no PlannedDay exists for today and it is not the first run', async () => {
    await db.categories.add({ id: crypto.randomUUID(), name: 'Travail', color: '#BFDBFE' })
    await db.dayTemplates.add({ id: crypto.randomUUID(), name: 'Télétravail' })

    render(<TodayView />)

    expect(await screen.findByText(/aucune journée.*planifiée/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /semaine/i })).toHaveAttribute('href', '#/semaine')

    const dayTemplates = await db.dayTemplates.toArray()
    expect(dayTemplates).toHaveLength(1)
  })

  it('shows the Dépôt with unassigned inbox tasks, without any blocking dialog', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const blockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: blockId,
      dayTemplateId,
      categoryId: null,
      startTime: '10:00',
      endTime: '11:00',
    })
    await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })
    await db.tasks.add({
      id: crypto.randomUUID(),
      title: 'Préparer le rapport',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId: '',
      timeBlockId: null,
      checklist: [],
    })

    render(<TodayView />)

    expect(await screen.findByText('Dépôt')).toBeInTheDocument()
    expect(screen.getByText('Préparer le rapport')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('lets the user assign an inbox task to a time block via the accessible selector', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Deep Work', color: '#BFDBFE' })
    const blockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: blockId,
      dayTemplateId,
      categoryId,
      startTime: '10:00',
      endTime: '11:00',
    })
    const plannedDayId = crypto.randomUUID()
    await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Préparer le rapport',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId: '',
      timeBlockId: null,
      checklist: [],
    })

    render(<TodayView />)

    const taskRow = (await screen.findByText('Préparer le rapport')).closest('.task-card')
    fireEvent.change(within(taskRow).getByLabelText('Affecter à'), { target: { value: blockId } })

    await waitFor(async () => {
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId, timeBlockId: blockId })
    })

    const blockRow = (await screen.findByText(/10:00.*11:00/, { selector: '.today-view__block-time' })).closest('[data-time-block]')
    expect(await within(blockRow).findByText('Préparer le rapport')).toBeInTheDocument()
  })

  it('lets the user assign an inbox task to a time block via drag & drop', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const blockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: blockId,
      dayTemplateId,
      categoryId: null,
      startTime: '10:00',
      endTime: '11:00',
    })
    const plannedDayId = crypto.randomUUID()
    await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Préparer le rapport',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId: '',
      timeBlockId: null,
      checklist: [],
    })

    render(<TodayView />)

    const blockRow = (await screen.findByText(/10:00.*11:00/, { selector: '.today-view__block-time' })).closest('[data-time-block]')
    document.elementFromPoint = () => blockRow

    const taskCard = (await screen.findByText('Préparer le rapport')).closest('.task-card')
    fireEvent.pointerDown(taskCard, { clientX: 0, clientY: 0, pointerId: 1, isPrimary: true })
    fireEvent.pointerMove(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })
    expect(blockRow.className).toContain('today-view__block--drag-over')

    fireEvent.pointerUp(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })

    await waitFor(async () => {
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId, timeBlockId: blockId })
    })
    expect(blockRow.className).not.toContain('today-view__block--drag-over')
    expect(await within(blockRow).findByText('Préparer le rapport')).toBeInTheDocument()
  })

  it('lets the user drag a task already assigned to one time block into another', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const blockAId = crypto.randomUUID()
    const blockBId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: blockAId,
      dayTemplateId,
      categoryId: null,
      startTime: '09:00',
      endTime: '10:00',
    })
    await db.timeBlocks.add({
      id: blockBId,
      dayTemplateId,
      categoryId: null,
      startTime: '10:00',
      endTime: '11:00',
    })
    const plannedDayId = crypto.randomUUID()
    await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Préparer le rapport',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId,
      timeBlockId: blockAId,
      checklist: [],
    })

    render(<TodayView />)

    const blockBRow = (await screen.findByText(/10:00.*11:00/, { selector: '.today-view__block-time' })).closest('[data-time-block]')
    document.elementFromPoint = () => blockBRow

    const taskCard = (await screen.findByText('Préparer le rapport')).closest('.task-card')
    fireEvent.pointerDown(taskCard, { clientX: 0, clientY: 0, pointerId: 1, isPrimary: true })
    fireEvent.pointerMove(taskCard, { clientX: 5, clientY: 40, pointerId: 1, isPrimary: true })
    fireEvent.pointerUp(taskCard, { clientX: 5, clientY: 40, pointerId: 1, isPrimary: true })

    await waitFor(async () => {
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId, timeBlockId: blockBId })
    })
    expect(await within(blockBRow).findByText('Préparer le rapport')).toBeInTheDocument()
  })

  it('leaves the task in the Dépôt when the drop lands outside any time block', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const blockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: blockId,
      dayTemplateId,
      categoryId: null,
      startTime: '10:00',
      endTime: '11:00',
    })
    const plannedDayId = crypto.randomUUID()
    await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Préparer le rapport',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId: '',
      timeBlockId: null,
      checklist: [],
    })

    render(<TodayView />)

    document.elementFromPoint = () => null

    const taskCard = (await screen.findByText('Préparer le rapport')).closest('.task-card')
    fireEvent.pointerDown(taskCard, { clientX: 0, clientY: 0, pointerId: 1, isPrimary: true })
    fireEvent.pointerMove(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })
    fireEvent.pointerUp(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })

    const task = await db.tasks.get(taskId)
    expect(task).toMatchObject({ plannedDayId: '', timeBlockId: null })
    expect(screen.getByText('Préparer le rapport')).toBeInTheDocument()
  })

  it('lets the user unassign a task back to the Inbox via the Retirer button', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const blockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: blockId,
      dayTemplateId,
      categoryId: null,
      startTime: '10:00',
      endTime: '11:00',
    })
    const plannedDayId = crypto.randomUUID()
    await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Préparer le rapport',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId,
      timeBlockId: blockId,
      checklist: [],
    })

    render(<TodayView />)

    const blockRow = (await screen.findByText(/10:00.*11:00/, { selector: '.today-view__block-time' })).closest('[data-time-block]')
    const taskRow = within(blockRow).getByText('Préparer le rapport').closest('.task-card')
    fireEvent.click(within(taskRow).getByRole('button', { name: 'Retirer' }))

    await waitFor(async () => {
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId: '', timeBlockId: null })
    })

    await waitFor(() => {
      expect(within(blockRow).queryByText('Préparer le rapport')).not.toBeInTheDocument()
    })
    expect(within(blockRow).getByText('Aucune tâche affectée.')).toBeInTheDocument()
  })

  it('lets the user unassign a task back to the Inbox via a leftward swipe', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const blockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: blockId,
      dayTemplateId,
      categoryId: null,
      startTime: '10:00',
      endTime: '11:00',
    })
    const plannedDayId = crypto.randomUUID()
    await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Préparer le rapport',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId,
      timeBlockId: blockId,
      checklist: [],
    })

    render(<TodayView />)

    const blockRow = (await screen.findByText(/10:00.*11:00/, { selector: '.today-view__block-time' })).closest('[data-time-block]')
    const taskCard = within(blockRow).getByText('Préparer le rapport').closest('.task-card')
    fireEvent.pointerDown(taskCard, { clientX: 90, clientY: 0, pointerId: 1, isPrimary: true })
    fireEvent.pointerUp(taskCard, { clientX: 0, clientY: 0, pointerId: 1, isPrimary: true })

    await waitFor(async () => {
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId: '', timeBlockId: null })
    })
  })

  it('shows orphaned tasks whose time block no longer exists, instead of hiding them', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const plannedDayId = crypto.randomUUID()
    await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Tâche orpheline',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId,
      timeBlockId: crypto.randomUUID(),
      checklist: [],
    })

    render(<TodayView />)

    expect(await screen.findByText('Tâche orpheline')).toBeInTheDocument()
    expect(screen.getByText(/leur plage horaire n'existe plus/i)).toBeInTheDocument()
  })

  describe('Bouton Magique (suggestions)', () => {
    it('affiche le bouton "Que pourrais-je faire ?" sur une plage vide', async () => {
      vi.setSystemTime(new Date('2026-07-06T08:00:00'))
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.timeBlocks.add({
        id: crypto.randomUUID(),
        dayTemplateId,
        categoryId: null,
        startTime: '10:00',
        endTime: '11:00',
      })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })

      render(<TodayView />)

      expect(await screen.findByRole('button', { name: 'Que pourrais-je faire ?' })).toBeInTheDocument()
    })

    it("affiche le bouton même quand la plage est remplie et n'est pas en cours, pour rouvrir les suggestions", async () => {
      vi.setSystemTime(new Date('2026-07-06T08:00:00'))
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({
        id: blockId,
        dayTemplateId,
        categoryId: null,
        startTime: '10:00',
        endTime: '11:00',
      })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })
      await db.tasks.add({
        id: crypto.randomUUID(),
        title: 'Déjà planifiée',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: null,
        priority: 'could',
        plannedDayId,
        timeBlockId: blockId,
        checklist: [],
      })

      render(<TodayView />)

      expect(await screen.findByText('Déjà planifiée')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Que pourrais-je faire ?' })).toBeInTheDocument()
    })

    it('affiche le bouton quand la plage est en cours, même remplie', async () => {
      vi.setSystemTime(new Date('2026-07-06T10:30:00'))
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({
        id: blockId,
        dayTemplateId,
        categoryId: null,
        startTime: '10:00',
        endTime: '11:00',
      })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })
      await db.tasks.add({
        id: crypto.randomUUID(),
        title: 'Déjà planifiée',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: null,
        priority: 'could',
        plannedDayId,
        timeBlockId: blockId,
        checklist: [],
      })

      render(<TodayView />)

      expect(await screen.findByRole('button', { name: 'Que pourrais-je faire ?' })).toBeInTheDocument()
    })

    it('suggère les tâches du dépôt filtrées par catégorie et triées par priorité, et permet de les affecter', async () => {
      vi.setSystemTime(new Date('2026-07-06T08:00:00'))
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      const otherCategoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Deep Work', color: '#BFDBFE' })
      await db.categories.add({ id: otherCategoryId, name: 'Admin', color: '#FBCFE8' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({
        id: blockId,
        dayTemplateId,
        categoryId,
        startTime: '10:00',
        endTime: '11:00',
      })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })

      const shouldTaskId = crypto.randomUUID()
      const mustTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: shouldTaskId,
        title: 'Tâche reportable',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId,
        priority: 'should',
        plannedDayId: '',
        timeBlockId: null,
        checklist: [],
      })
      await db.tasks.add({
        id: mustTaskId,
        title: 'Tâche non négociable',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId,
        priority: 'must',
        plannedDayId: '',
        timeBlockId: null,
        checklist: [],
      })
      await db.tasks.add({
        id: crypto.randomUUID(),
        title: "Tâche d'une autre catégorie",
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: otherCategoryId,
        priority: 'must',
        plannedDayId: '',
        timeBlockId: null,
        checklist: [],
      })

      render(<TodayView />)

      fireEvent.click(await screen.findByRole('button', { name: 'Que pourrais-je faire ?' }))

      const suggestionsPanel = document.querySelector('.today-view__suggestions')
      const mustSuggestion = await within(suggestionsPanel).findByText('Tâche non négociable')
      const shouldSuggestion = within(suggestionsPanel).getByText('Tâche reportable')
      expect(within(suggestionsPanel).queryByText("Tâche d'une autre catégorie")).not.toBeInTheDocument()

      const suggestionCards = within(suggestionsPanel)
        .getAllByRole('listitem')
        .filter((el) => el.className.includes('task-card'))
      expect(suggestionCards[0]).toContainElement(mustSuggestion)
      expect(suggestionCards[1]).toContainElement(shouldSuggestion)

      const suggestionRow = mustSuggestion.closest('.task-card')
      fireEvent.change(within(suggestionRow).getByLabelText('Affecter à'), { target: { value: blockId } })

      await waitFor(async () => {
        const task = await db.tasks.get(mustTaskId)
        expect(task).toMatchObject({ timeBlockId: blockId })
      })
    })

    it("affiche une micro-copy bienveillante quand aucune tâche ne correspond", async () => {
      vi.setSystemTime(new Date('2026-07-06T08:00:00'))
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.timeBlocks.add({
        id: crypto.randomUUID(),
        dayTemplateId,
        categoryId: null,
        startTime: '10:00',
        endTime: '11:00',
      })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })

      render(<TodayView />)

      fireEvent.click(await screen.findByRole('button', { name: 'Que pourrais-je faire ?' }))

      expect(
        await screen.findByText("Aucune tâche spécifique pour l'instant, quartier libre !", { exact: false }),
      ).toBeInTheDocument()
    })
  })

  describe('Soft delete des Journées Types et Plages Horaires (Story 6.1)', () => {
    it('traite un plannedDay archivé aujourd’hui comme "aucune journée planifiée"', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId, archived: true })

      render(<TodayView />)

      expect(
        await screen.findByText("Aucune journée n'est planifiée pour aujourd'hui. Prenez un instant pour organiser la vôtre."),
      ).toBeInTheDocument()
    })

    it('affiche la journée ACTIVE quand une ligne archivée existe aussi pour aujourd’hui', async () => {
      // Depuis que `&date` est tombé en v12 (cf. db.js), une date supprimée puis
      // replanifiée porte DEUX lignes. Le `.first()` non filtré rendait la
      // première du curseur d'index — ici l'archivée, dont l'id trie avant celui
      // de l'active — et masquait la journée réellement planifiée du jour.
      const archivedTemplateId = crypto.randomUUID()
      const activeTemplateId = crypto.randomUUID()
      await db.dayTemplates.bulkAdd([
        { id: archivedTemplateId, name: 'Ancien modèle', archived: true },
        { id: activeTemplateId, name: 'Télétravail' },
      ])
      await db.timeBlocks.add({
        id: crypto.randomUUID(),
        dayTemplateId: activeTemplateId,
        categoryId: null,
        startTime: '10:00',
        endTime: '11:00',
      })
      await db.plannedDays.bulkAdd([
        { id: 'a-archivee', date: '2026-07-06', dayTemplateId: archivedTemplateId, archived: true },
        { id: 'b-active', date: '2026-07-06', dayTemplateId: activeTemplateId },
      ])

      render(<TodayView />)

      expect(await screen.findByText('Télétravail')).toBeInTheDocument()
      expect(screen.getByText(/10:00.*11:00/)).toBeInTheDocument()
      expect(
        screen.queryByText("Aucune journée n'est planifiée pour aujourd'hui. Prenez un instant pour organiser la vôtre."),
      ).not.toBeInTheDocument()
    })

    it('n’affiche pas une plage horaire archivée dans le programme du jour', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const activeBlockId = crypto.randomUUID()
      await db.timeBlocks.bulkAdd([
        { id: activeBlockId, dayTemplateId, categoryId: null, startTime: '09:00', endTime: '10:00' },
        {
          id: crypto.randomUUID(),
          dayTemplateId,
          categoryId: null,
          startTime: '14:00',
          endTime: '15:00',
          archived: true,
        },
      ])
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })

      render(<TodayView />)

      expect(await screen.findByText(/09:00.*10:00/)).toBeInTheDocument()
      expect(screen.queryByText(/14:00.*15:00/)).not.toBeInTheDocument()
    })
  })

  describe('Une Routine ne quitte jamais le Dépôt (Story 6.2, revue round 2)', () => {
    async function seedDayWithBlock() {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({
        id: blockId,
        dayTemplateId,
        categoryId: null,
        startTime: '10:00',
        endTime: '11:00',
      })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })
      return { blockId }
    }

    async function seedRoutineTask(title = 'Prendre médicaments') {
      const id = crypto.randomUUID()
      await db.tasks.add({
        id,
        title,
        status: 'inbox',
        createdAt: new Date().toISOString(),
        category: null,
        priority: null,
        categoryId: null,
        plannedDayId: '',
        timeBlockId: null,
        checklist: [],
        isRoutine: true,
      })
      return id
    }

    it('refuse l’assignation manuelle via le sélecteur accessible', async () => {
      const { blockId } = await seedDayWithBlock()
      const taskId = await seedRoutineTask()

      render(<TodayView />)

      const taskRow = (await screen.findByText('Prendre médicaments')).closest('.task-card')
      fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
        target: { value: blockId },
      })

      // Laisse le temps à une éventuelle écriture asynchrone de se produire.
      await new Promise((resolve) => setTimeout(resolve, 0))
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId: '', timeBlockId: null })
      expect(await screen.findByText('Prendre médicaments')).toBeInTheDocument()
      // Même formulation qu'en Vue Semaine : le refus s'explique, il n'est
      // jamais silencieux (revue du 2026-08-13).
      expect(await screen.findByText(/cette routine reste dans le dépôt/i)).toBeInTheDocument()
    })

    it('refuse l’assignation manuelle par glisser-déposer', async () => {
      await seedDayWithBlock()
      const taskId = await seedRoutineTask()

      render(<TodayView />)

      const blockRow = (
        await screen.findByText(/10:00.*11:00/, { selector: '.today-view__block-time' })
      ).closest('[data-time-block]')
      document.elementFromPoint = () => blockRow

      const taskCard = (await screen.findByText('Prendre médicaments')).closest('.task-card')
      fireEvent.pointerDown(taskCard, { clientX: 0, clientY: 0, pointerId: 1, isPrimary: true })
      fireEvent.pointerMove(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })
      fireEvent.pointerUp(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })

      await new Promise((resolve) => setTimeout(resolve, 0))
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId: '', timeBlockId: null })
      expect(await screen.findByText(/cette routine reste dans le dépôt/i)).toBeInTheDocument()
    })

    it('ne propose JAMAIS une Routine dans « Que pourrais-je faire ? » (le seul résultat possible y serait un refus)', async () => {
      await seedDayWithBlock()
      await seedRoutineTask('Prendre médicaments')
      // Témoin : une tâche ordinaire du Dépôt, elle DOIT être proposée. Sans
      // elle, un panneau vide ne prouverait pas que c'est `isRoutine` qui filtre.
      await db.tasks.add({
        id: crypto.randomUUID(),
        title: 'Tâche normale',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: null,
        priority: 'must',
        plannedDayId: '',
        timeBlockId: null,
        checklist: [],
        isRoutine: false,
      })

      render(<TodayView />)

      fireEvent.click(await screen.findByRole('button', { name: 'Que pourrais-je faire ?' }))

      const suggestionsPanel = document.querySelector('.today-view__suggestions')
      expect(await within(suggestionsPanel).findByText('Tâche normale')).toBeInTheDocument()
      expect(within(suggestionsPanel).queryByText('Prendre médicaments')).not.toBeInTheDocument()
    })

    it('n’affiche AUCUN message de refus quand la tâche affectée n’est pas une Routine', async () => {
      const { blockId } = await seedDayWithBlock()
      const taskId = crypto.randomUUID()
      await db.tasks.add({
        id: taskId,
        title: 'Tâche normale',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: null,
        priority: null,
        plannedDayId: '',
        timeBlockId: null,
        checklist: [],
        isRoutine: false,
      })

      render(<TodayView />)

      const taskRow = (await screen.findByText('Tâche normale')).closest('.task-card')
      fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
        target: { value: blockId },
      })

      await waitFor(async () => {
        expect(await db.tasks.get(taskId)).toMatchObject({ timeBlockId: blockId })
      })
      expect(screen.queryByText(/cette routine reste dans le dépôt/i)).not.toBeInTheDocument()
    })
  })
})
