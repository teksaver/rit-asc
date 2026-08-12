import { describe, it, expect, beforeEach } from 'vitest'
import { db } from './db'

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

describe('db', () => {
  beforeEach(async () => {
    await db.tasks.clear()
    // categories/dayTemplates now carry a &name unique index (Story 4.7): tests
    // across this file reuse fixed names like "Travail" or "Télétravail", so
    // leftovers from a prior test would collide with a fresh add() here.
    await db.categories.clear()
    await db.dayTemplates.clear()
  })

  it('exposes a tasks table with the expected schema fields', async () => {
    const id = crypto.randomUUID()
    await db.tasks.add({
      id,
      title: 'Acheter du pain',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId: null,
      checklist: [],
    })

    const task = await db.tasks.get(id)

    expect(task).toMatchObject({
      id,
      title: 'Acheter du pain',
      status: 'inbox',
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId: null,
      checklist: [],
    })
    expect(task.id).toMatch(UUID_V4_REGEX)
    expect(task.createdAt).toBeTypeOf('string')
  })

  it('exposes a categories table with UUID v4 ids, a name, and a color', async () => {
    const id = crypto.randomUUID()
    await db.categories.add({ id, name: 'Maison', color: '#FDE68A' })

    const category = await db.categories.get(id)

    expect(category).toMatchObject({ id, name: 'Maison', color: '#FDE68A' })
    expect(category.id).toMatch(UUID_V4_REGEX)
  })

  it('lets a task reference a category via categoryId', async () => {
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Préparer la réunion',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId,
      plannedDayId: null,
      checklist: [],
    })

    const task = await db.tasks.get(taskId)
    expect(task.categoryId).toBe(categoryId)
  })

  it('exposes a dayTemplates table with UUID v4 ids and a name', async () => {
    const id = crypto.randomUUID()
    await db.dayTemplates.add({ id, name: 'Télétravail' })

    const dayTemplate = await db.dayTemplates.get(id)

    expect(dayTemplate).toMatchObject({ id, name: 'Télétravail' })
    expect(dayTemplate.id).toMatch(UUID_V4_REGEX)
  })

  it('exposes a timeBlocks table linked to a dayTemplate and a category', async () => {
    await db.timeBlocks.clear()

    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

    const timeBlockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: timeBlockId,
      dayTemplateId,
      categoryId,
      startTime: '09:00',
      endTime: '12:00',
    })

    const timeBlock = await db.timeBlocks.get(timeBlockId)

    expect(timeBlock).toMatchObject({
      id: timeBlockId,
      dayTemplateId,
      categoryId,
      startTime: '09:00',
      endTime: '12:00',
    })
    expect(timeBlock.id).toMatch(UUID_V4_REGEX)
  })

  it('lets a task reference a timeBlock via timeBlockId', async () => {
    await db.timeBlocks.clear()

    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

    const timeBlockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: timeBlockId,
      dayTemplateId,
      categoryId: null,
      startTime: '09:00',
      endTime: '12:00',
    })

    const taskId = crypto.randomUUID()
    await db.tasks.add({
      id: taskId,
      title: 'Préparer le rapport',
      status: 'inbox',
      createdAt: new Date().toISOString(),
      category: null,
      priority: null,
      categoryId: null,
      plannedDayId: null,
      timeBlockId,
      checklist: [],
    })

    const task = await db.tasks.get(taskId)
    expect(task.timeBlockId).toBe(timeBlockId)
  })

  it('exposes a plannedDays table linked to a dayTemplate for a given date', async () => {
    await db.plannedDays.clear()

    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

    const plannedDayId = crypto.randomUUID()
    await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

    const plannedDay = await db.plannedDays.get(plannedDayId)

    expect(plannedDay).toMatchObject({
      id: plannedDayId,
      date: '2026-07-06',
      dayTemplateId,
    })
    expect(plannedDay.id).toMatch(UUID_V4_REGEX)
  })

  // plannedDays.date lost its unique index in v12 (Story 6.1 soft delete): a
  // Dexie unique index covers archived rows too, so it turned "delete a planned
  // day" into "never plan that date again", and made a backup holding both rows
  // impossible to import. Uniqueness between ACTIVE rows moved to the
  // application, inside upsertPlannedDay's transaction (WeekView.jsx); this test
  // pins the schema half of that contract.
  it('accepts an archived and an active plannedDay on the same date', async () => {
    await db.plannedDays.clear()

    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const archivedId = crypto.randomUUID()
    await db.plannedDays.add({ id: archivedId, date: '2026-07-06', dayTemplateId, archived: true })

    const activeId = crypto.randomUUID()
    await expect(
      db.plannedDays.add({ id: activeId, date: '2026-07-06', dayTemplateId }),
    ).resolves.toBe(activeId)

    const rows = await db.plannedDays.where('date').equals('2026-07-06').toArray()
    expect(rows).toHaveLength(2)
    // The archived row is untouched: same id, still archived.
    expect(await db.plannedDays.get(archivedId)).toMatchObject({ archived: true, dayTemplateId })
  })
})
