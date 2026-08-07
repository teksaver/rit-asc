import { describe, it, expect, beforeEach, vi } from 'vitest'
import { db } from '../db'
import { exportBackup, importDatabase } from './backupService'

describe('backupService', () => {
  beforeEach(async () => {
    await db.tasks.clear()
    await db.categories.clear()
    await db.dayTemplates.clear()
    await db.timeBlocks.clear()
    await db.plannedDays.clear()
  })

  describe('exportBackup', () => {
    it('returns a Blob', async () => {
      const blob = await exportBackup(db)
      expect(blob).toBeInstanceOf(Blob)
    })

    it('includes data from every table of the current schema', async () => {
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      await db.tasks.add({
        id: crypto.randomUUID(),
        title: 'Tâche',
        status: 'todo',
        createdAt: Date.now(),
        categoryId,
        priority: 'should',
        plannedDayId: '',
      })
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.timeBlocks.add({
        id: crypto.randomUUID(),
        dayTemplateId,
        categoryId,
        startTime: '09:00',
        endTime: '12:00',
      })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-10', dayTemplateId })

      const blob = await exportBackup(db)
      const json = JSON.parse(await blob.text())
      const tableNames = json.data.data.map((table) => table.tableName)

      expect(tableNames).toEqual(
        expect.arrayContaining(['tasks', 'categories', 'dayTemplates', 'timeBlocks', 'plannedDays']),
      )
      const tasksTable = json.data.data.find((table) => table.tableName === 'tasks')
      expect(tasksTable.rows).toHaveLength(1)
    })

    it('does not mutate the database', async () => {
      await db.categories.add({ id: crypto.randomUUID(), name: 'Travail', color: '#BFDBFE' })

      await exportBackup(db)

      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
    })
  })

  describe('importDatabase', () => {
    it('replaces the data of a table', async () => {
      const oldId = crypto.randomUUID()
      await db.categories.add({ id: oldId, name: 'Ancienne', color: '#BFDBFE' })

      const blob = await exportBackup(db)
      await db.categories.clear()
      const newId = crypto.randomUUID()
      await db.categories.add({ id: newId, name: 'Nouvelle', color: '#FCA5A5' })

      await importDatabase(db, blob)

      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
      expect(categories[0]).toMatchObject({ id: oldId, name: 'Ancienne' })
    })

    it('rejects a malformed JSON file and leaves the existing database untouched', async () => {
      await db.categories.add({ id: crypto.randomUUID(), name: 'Travail', color: '#BFDBFE' })
      const invalidBlob = new Blob(['not valid json {{{'], { type: 'application/json' })

      await expect(importDatabase(db, invalidBlob)).rejects.toThrow(
        "Le fichier sélectionné n'est pas une sauvegarde valide.",
      )

      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
    })

    it('rejects an empty file and leaves the existing database untouched', async () => {
      await db.categories.add({ id: crypto.randomUUID(), name: 'Travail', color: '#BFDBFE' })
      const emptyBlob = new Blob([], { type: 'application/json' })

      await expect(importDatabase(db, emptyBlob)).rejects.toThrow(
        "Le fichier sélectionné n'est pas une sauvegarde valide.",
      )

      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
    })

    it('clears a local table that is entirely absent from the backup file', async () => {
      await db.categories.add({ id: crypto.randomUUID(), name: 'Travail', color: '#BFDBFE' })
      const blob = await exportBackup(db)
      const exported = JSON.parse(await blob.text())
      exported.data.data = exported.data.data.filter((table) => table.tableName !== 'tasks')
      const partialBlob = new Blob([JSON.stringify(exported)], { type: 'application/json' })

      await db.tasks.add({
        id: crypto.randomUUID(),
        title: 'Tâche orpheline',
        status: 'todo',
        createdAt: Date.now(),
        priority: 'should',
        plannedDayId: '',
      })

      await importDatabase(db, partialBlob)

      const tasks = await db.tasks.toArray()
      expect(tasks).toHaveLength(0)
    })

    it('throws when clearing a stale table fails, without discarding the already-imported data', async () => {
      await db.categories.add({ id: crypto.randomUUID(), name: 'Travail', color: '#BFDBFE' })
      const blob = await exportBackup(db)
      const exported = JSON.parse(await blob.text())
      exported.data.data = exported.data.data.filter((table) => table.tableName !== 'tasks')
      const partialBlob = new Blob([JSON.stringify(exported)], { type: 'application/json' })

      // importDatabase iterates db.tables, not db.tasks — Dexie creates a
      // distinct Table instance for each, so the spy must target the one
      // actually used by the SUT or the mock silently never fires.
      const tasksTable = db.tables.find((table) => table.name === 'tasks')
      const clearSpy = vi.spyOn(tasksTable, 'clear').mockRejectedValueOnce(new Error('quota exceeded'))

      await expect(importDatabase(db, partialBlob)).rejects.toThrow(
        "Le fichier sélectionné n'est pas une sauvegarde valide.",
      )

      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)

      clearSpy.mockRestore()
    })

    it('rejects a JSON file with an incompatible schema', async () => {
      await db.categories.add({ id: crypto.randomUUID(), name: 'Travail', color: '#BFDBFE' })
      const wrongSchemaBlob = new Blob([JSON.stringify({ foo: 'bar' })], { type: 'application/json' })

      await expect(importDatabase(db, wrongSchemaBlob)).rejects.toThrow(
        "Le fichier sélectionné n'est pas une sauvegarde valide.",
      )

      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
    })
  })
})
