import { describe, it, expect } from 'vitest'
import Dexie from 'dexie'
import { db } from './db'

// These tests characterize the IndexedDB/Dexie *migration* contract that
// src/db.js depends on — the version-to-version upgrade path that the rest of
// the suite never exercises (every other test opens the database directly at
// its latest version, so the upgrade code in src/db.js is otherwise untested).
//
// They deliberately use standalone, uniquely-named databases (never the app's
// `RouteInDB` singleton) so each test can drive an exact version sequence in
// isolation. Each test references the src/db.js line it protects.

let counter = 0
function freshName(label) {
  counter += 1
  return `MigrationTest_${label}_${counter}_${Date.now()}`
}

// Dedupe helper matching the fix pattern: keep the first row seen per date,
// drop the rest. Used inside an .upgrade() callback.
function dedupeByDate() {
  const seen = new Set()
  return (row, ref) => {
    if (seen.has(row.date)) {
      delete ref.value
    } else {
      seen.add(row.date)
    }
  }
}

describe('plannedDays: adding the unique &date index (src/db.js:44)', () => {
  it('FAILS to open when a legacy store already holds two rows with the same date', async () => {
    const name = freshName('v5dupes')

    // A "v5" database, where `date` is a plain, NON-unique index.
    const legacy = new Dexie(name)
    legacy.version(5).stores({ plannedDays: 'id, date, dayTemplateId' })
    await legacy.open()
    await legacy.plannedDays.bulkAdd([
      { id: 'a', date: '2026-07-06', dayTemplateId: 't1' },
      { id: 'b', date: '2026-07-06', dayTemplateId: 't2' }, // duplicate date
    ])
    legacy.close()

    // Re-open with v6 turning `date` unique — exactly what src/db.js:44 does.
    const upgraded = new Dexie(name)
    upgraded.version(5).stores({ plannedDays: 'id, date, dayTemplateId' })
    upgraded.version(6).stores({ plannedDays: 'id, &date, dayTemplateId' })

    try {
      await expect(upgraded.open()).rejects.toThrow()
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })

  it('is NOT fixed by adding a dedupe .upgrade() in the SAME version as the unique index', async () => {
    // The intuitive fix — add `&date` and a dedupe .upgrade() together in v6 —
    // does not work: Dexie applies the index diff (and IndexedDB builds/validates
    // the unique index) BEFORE the .upgrade() callback runs, so the build has
    // already aborted by the time dedupe would execute.
    const name = freshName('naivefix')

    const legacy = new Dexie(name)
    legacy.version(5).stores({ plannedDays: 'id, date, dayTemplateId' })
    await legacy.open()
    await legacy.plannedDays.bulkAdd([
      { id: 'a', date: '2026-07-06', dayTemplateId: 't1' },
      { id: 'b', date: '2026-07-06', dayTemplateId: 't2' },
    ])
    legacy.close()

    const upgraded = new Dexie(name)
    upgraded.version(5).stores({ plannedDays: 'id, date, dayTemplateId' })
    upgraded
      .version(6)
      .stores({ plannedDays: 'id, &date, dayTemplateId' })
      .upgrade(async (tx) => {
        await tx.table('plannedDays').toCollection().modify(dedupeByDate())
      })

    try {
      await expect(upgraded.open()).rejects.toThrow()
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })

  it('upgrades cleanly when dedupe runs in an EARLIER version than the one adding &date', async () => {
    // The correct sequencing: dedupe in version N (date still non-unique), then
    // add the unique &date in version N+1.
    const name = freshName('twostepfix')

    const legacy = new Dexie(name)
    legacy.version(5).stores({ plannedDays: 'id, date, dayTemplateId' })
    await legacy.open()
    await legacy.plannedDays.bulkAdd([
      { id: 'a', date: '2026-07-06', dayTemplateId: 't1' },
      { id: 'b', date: '2026-07-06', dayTemplateId: 't2' },
      { id: 'c', date: '2026-07-07', dayTemplateId: 't3' },
    ])
    legacy.close()

    const upgraded = new Dexie(name)
    upgraded.version(5).stores({ plannedDays: 'id, date, dayTemplateId' })
    upgraded
      .version(6)
      .stores({ plannedDays: 'id, date, dayTemplateId' })
      .upgrade(async (tx) => {
        await tx.table('plannedDays').toCollection().modify(dedupeByDate())
      })
    upgraded.version(7).stores({ plannedDays: 'id, &date, dayTemplateId' })

    try {
      await upgraded.open()
      const rows = await upgraded.plannedDays.orderBy('date').toArray()
      expect(rows.map((r) => r.date)).toEqual(['2026-07-06', '2026-07-07'])
      // The survivor for the duplicated date is the first one seen.
      expect(rows.find((r) => r.date === '2026-07-06').id).toBe('a')
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })
})

describe('the REAL app database (src/db.js) — regression guard', () => {
  it('upgrades a legacy v5 database that holds duplicate dates, without failing to open', async () => {
    // This is bound to the actual src/db.js schema (not a standalone mirror):
    // it fails the moment the v6 dedupe is removed or the constraint is moved
    // back into the same version as the index.
    await Dexie.delete('RouteInDB')

    // Recreate the exact pre-fix situation: a v5 database with two plannedDays
    // sharing a date (impossible to create today, but reachable before v6 shipped).
    const legacy = new Dexie('RouteInDB')
    legacy.version(5).stores({
      tasks: 'id, title, status, createdAt, category, priority, categoryId, plannedDayId',
      categories: 'id, name',
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
      plannedDays: 'id, date, dayTemplateId',
    })
    await legacy.open()
    await legacy.plannedDays.bulkAdd([
      { id: 'a', date: '2026-07-06', dayTemplateId: 't1' },
      { id: 'b', date: '2026-07-06', dayTemplateId: 't2' }, // duplicate
    ])
    legacy.close()

    // Opening the real app db must run v6 (dedupe) then v7 (&date) cleanly.
    await expect(db.open()).resolves.toBeDefined()
    const rows = await db.plannedDays.where('date').equals('2026-07-06').toArray()
    expect(rows).toHaveLength(1)
  })
})

describe('tasks: the plannedDayId sentinel upgrade (src/db.js:64)', () => {
  it('rewrites null/undefined plannedDayId to the "" sentinel so the task is found via [status+plannedDayId]', async () => {
    const name = freshName('sentinel')

    // A "v7" database whose tasks predate the sentinel: plannedDayId is
    // null/undefined, which IndexedDB cannot index in a compound key.
    const legacy = new Dexie(name)
    legacy.version(7).stores({ tasks: 'id, status, plannedDayId, timeBlockId' })
    await legacy.open()
    await legacy.tasks.bulkAdd([
      { id: 't1', status: 'inbox', title: 'undefined plannedDayId' },
      { id: 't2', status: 'inbox', plannedDayId: null, title: 'null plannedDayId' },
      { id: 't3', status: 'inbox', plannedDayId: 'pd-1', title: 'already planned' },
    ])
    legacy.close()

    // v8 adds the compound index and rewrites the sentinel — mirrors src/db.js:55-73.
    const upgraded = new Dexie(name)
    upgraded.version(7).stores({ tasks: 'id, status, plannedDayId, timeBlockId' })
    upgraded
      .version(8)
      .stores({
        tasks: 'id, status, plannedDayId, timeBlockId, [status+plannedDayId]',
      })
      .upgrade(async (tx) => {
        await tx
          .table('tasks')
          .toCollection()
          .modify((task) => {
            if (task.plannedDayId === null || task.plannedDayId === undefined) {
              task.plannedDayId = ''
            }
          })
      })

    try {
      await upgraded.open()
      const inbox = await upgraded.tasks
        .where('[status+plannedDayId]')
        .equals(['inbox', ''])
        .toArray()
      // Without the sentinel rewrite, t1 and t2 would silently drop out of this index.
      expect(inbox.map((t) => t.id).sort()).toEqual(['t1', 't2'])
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })
})

describe('categories/dayTemplates: adding the unique &name index (src/db.js:9x)', () => {
  it('FAILS to open when a legacy store already holds two categories with the same name', async () => {
    const name = freshName('v8catdupes')

    const legacy = new Dexie(name)
    legacy.version(8).stores({ categories: 'id, name' })
    await legacy.open()
    await legacy.categories.bulkAdd([
      { id: 'c1', name: 'Travail', color: '#BFDBFE' },
      { id: 'c2', name: 'Travail', color: '#FDE68A' }, // duplicate name
    ])
    legacy.close()

    const upgraded = new Dexie(name)
    upgraded.version(8).stores({ categories: 'id, name' })
    upgraded.version(9).stores({ categories: 'id, &name' })

    try {
      await expect(upgraded.open()).rejects.toThrow()
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })

  it('merges duplicate categories by name, repointing tasks.categoryId and timeBlocks.categoryId to the survivor', async () => {
    const name = freshName('catmerge')

    const legacy = new Dexie(name)
    legacy.version(8).stores({
      tasks: 'id, categoryId',
      categories: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId',
    })
    await legacy.open()
    await legacy.categories.bulkAdd([
      { id: 'c1', name: 'Travail', color: '#BFDBFE' },
      { id: 'c2', name: 'Travail', color: '#FDE68A' }, // duplicate, created later
    ])
    await legacy.tasks.bulkAdd([
      { id: 't1', categoryId: 'c1' },
      { id: 't2', categoryId: 'c2' }, // points at the duplicate that must be merged away
    ])
    await legacy.timeBlocks.bulkAdd([{ id: 'b1', dayTemplateId: 'd1', categoryId: 'c2' }])
    legacy.close()

    const upgraded = new Dexie(name)
    upgraded.version(8).stores({
      tasks: 'id, categoryId',
      categories: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId',
    })
    upgraded
      .version(9)
      .stores({
        tasks: 'id, categoryId',
        categories: 'id, name',
        timeBlocks: 'id, dayTemplateId, categoryId',
      })
      .upgrade(async (tx) => {
        const rows = await tx.table('categories').toArray()
        const survivorIdByName = new Map()
        const duplicateToSurvivor = new Map()
        for (const row of rows) {
          if (!survivorIdByName.has(row.name)) {
            survivorIdByName.set(row.name, row.id)
          } else {
            duplicateToSurvivor.set(row.id, survivorIdByName.get(row.name))
          }
        }
        for (const [refTable, refField] of [
          ['tasks', 'categoryId'],
          ['timeBlocks', 'categoryId'],
        ]) {
          await tx
            .table(refTable)
            .toCollection()
            .modify((record) => {
              const survivorId = duplicateToSurvivor.get(record[refField])
              if (survivorId !== undefined) record[refField] = survivorId
            })
        }
        await tx.table('categories').bulkDelete([...duplicateToSurvivor.keys()])
      })
    upgraded.version(10).stores({
      tasks: 'id, categoryId',
      categories: 'id, &name',
      timeBlocks: 'id, dayTemplateId, categoryId',
    })

    try {
      await upgraded.open()
      const categories = await upgraded.categories.toArray()
      expect(categories).toHaveLength(1)
      const survivorId = categories[0].id

      const tasks = await upgraded.tasks.toArray()
      expect(tasks.every((t) => t.categoryId === survivorId)).toBe(true)

      const blocks = await upgraded.timeBlocks.toArray()
      expect(blocks[0].categoryId).toBe(survivorId)
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })

  it('merges duplicate dayTemplates by name, repointing timeBlocks.dayTemplateId and plannedDays.dayTemplateId to the survivor', async () => {
    const name = freshName('templatemerge')

    const legacy = new Dexie(name)
    legacy.version(8).stores({
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId',
      plannedDays: 'id, &date, dayTemplateId',
    })
    await legacy.open()
    await legacy.dayTemplates.bulkAdd([
      { id: 'd1', name: 'Standard' },
      { id: 'd2', name: 'Standard' }, // duplicate, created later
    ])
    await legacy.timeBlocks.bulkAdd([{ id: 'b1', dayTemplateId: 'd2', categoryId: 'c1' }])
    await legacy.plannedDays.bulkAdd([{ id: 'p1', date: '2026-08-01', dayTemplateId: 'd2' }])
    legacy.close()

    const upgraded = new Dexie(name)
    upgraded.version(8).stores({
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId',
      plannedDays: 'id, &date, dayTemplateId',
    })
    upgraded
      .version(9)
      .stores({
        dayTemplates: 'id, name',
        timeBlocks: 'id, dayTemplateId, categoryId',
        plannedDays: 'id, &date, dayTemplateId',
      })
      .upgrade(async (tx) => {
        const rows = await tx.table('dayTemplates').toArray()
        const survivorIdByName = new Map()
        const duplicateToSurvivor = new Map()
        for (const row of rows) {
          if (!survivorIdByName.has(row.name)) {
            survivorIdByName.set(row.name, row.id)
          } else {
            duplicateToSurvivor.set(row.id, survivorIdByName.get(row.name))
          }
        }
        for (const [refTable, refField] of [
          ['timeBlocks', 'dayTemplateId'],
          ['plannedDays', 'dayTemplateId'],
        ]) {
          await tx
            .table(refTable)
            .toCollection()
            .modify((record) => {
              const survivorId = duplicateToSurvivor.get(record[refField])
              if (survivorId !== undefined) record[refField] = survivorId
            })
        }
        await tx.table('dayTemplates').bulkDelete([...duplicateToSurvivor.keys()])
      })
    upgraded.version(10).stores({
      dayTemplates: 'id, &name',
      timeBlocks: 'id, dayTemplateId, categoryId',
      plannedDays: 'id, &date, dayTemplateId',
    })

    try {
      await upgraded.open()
      const templates = await upgraded.dayTemplates.toArray()
      expect(templates).toHaveLength(1)
      const survivorId = templates[0].id

      const blocks = await upgraded.timeBlocks.toArray()
      expect(blocks[0].dayTemplateId).toBe(survivorId)

      const plannedDays = await upgraded.plannedDays.toArray()
      expect(plannedDays[0].dayTemplateId).toBe(survivorId)
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })
})

describe('the REAL app database (src/db.js) — categories/dayTemplates unique name regression guard', () => {
  it('upgrades a legacy v8 database with duplicate category/dayTemplate names, merging references without failing to open', async () => {
    await Dexie.delete('RouteInDB')

    const legacy = new Dexie('RouteInDB')
    legacy.version(8).stores({
      tasks:
        'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
      categories: 'id, name',
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
      plannedDays: 'id, &date, dayTemplateId',
    })
    await legacy.open()
    await legacy.categories.bulkAdd([
      { id: 'c1', name: 'Travail', color: '#BFDBFE' },
      { id: 'c2', name: 'Travail', color: '#FDE68A' },
    ])
    await legacy.dayTemplates.bulkAdd([
      { id: 'd1', name: 'Standard' },
      { id: 'd2', name: 'Standard' },
    ])
    await legacy.tasks.add({
      id: 't1',
      title: 'x',
      status: 'inbox',
      categoryId: 'c2',
      plannedDayId: '',
    })
    await legacy.timeBlocks.add({ id: 'b1', dayTemplateId: 'd2', categoryId: 'c2', startTime: '09:00', endTime: '10:00' })
    await legacy.plannedDays.add({ id: 'p1', date: '2026-08-01', dayTemplateId: 'd2' })
    legacy.close()

    await expect(db.open()).resolves.toBeDefined()

    const categories = await db.categories.toArray()
    expect(categories).toHaveLength(1)
    const dayTemplates = await db.dayTemplates.toArray()
    expect(dayTemplates).toHaveLength(1)

    const task = await db.tasks.get('t1')
    expect(task.categoryId).toBe(categories[0].id)

    const block = await db.timeBlocks.get('b1')
    expect(block.categoryId).toBe(categories[0].id)
    expect(block.dayTemplateId).toBe(dayTemplates[0].id)

    const plannedDay = await db.plannedDays.get('p1')
    expect(plannedDay.dayTemplateId).toBe(dayTemplates[0].id)
  })
})

describe('plannedDays: dropping the unique &date index for soft delete (src/db.js v12)', () => {
  it('REFUSES an active row on a date already held by an archived row while &date is still unique', async () => {
    // The situation v12 exists to unblock: deleting a planned day archives it
    // (Story 6.1 soft delete) instead of erasing it, but a Dexie unique index
    // spans the whole table — so the date stays taken forever.
    const name = freshName('v11archiveddate')

    const legacy = new Dexie(name)
    legacy.version(11).stores({ plannedDays: 'id, &date, dayTemplateId' })
    await legacy.open()
    await legacy.plannedDays.add({
      id: 'archived',
      date: '2026-08-12',
      dayTemplateId: 't1',
      archived: true,
    })

    try {
      await expect(
        legacy.plannedDays.add({ id: 'active', date: '2026-08-12', dayTemplateId: 't2' }),
      ).rejects.toThrow()
    } finally {
      legacy.close()
      await Dexie.delete(name)
    }
  })

  it('lets an archived and an active row share a date after upgrading to a plain date index', async () => {
    const name = freshName('v12dropunique')

    const legacy = new Dexie(name)
    legacy.version(11).stores({ plannedDays: 'id, &date, dayTemplateId' })
    await legacy.open()
    await legacy.plannedDays.bulkAdd([
      { id: 'archived', date: '2026-08-12', dayTemplateId: 't1', archived: true },
      { id: 'other', date: '2026-08-13', dayTemplateId: 't1' },
    ])
    legacy.close()

    // v12 only drops the constraint — no .upgrade() callback, since removing a
    // constraint migrates no data (the existing rows already satisfy the
    // stricter contract v11 enforced).
    const upgraded = new Dexie(name)
    upgraded.version(11).stores({ plannedDays: 'id, &date, dayTemplateId' })
    upgraded.version(12).stores({ plannedDays: 'id, date, dayTemplateId' })

    try {
      await upgraded.open()
      await expect(
        upgraded.plannedDays.add({ id: 'active', date: '2026-08-12', dayTemplateId: 't2' }),
      ).resolves.toBe('active')

      const sameDate = await upgraded.plannedDays.where('date').equals('2026-08-12').toArray()
      expect(sameDate.map((row) => row.id).sort()).toEqual(['active', 'archived'])
      // The archived row survives the upgrade untouched — no data is lost or
      // rewritten, which is the whole point of soft delete.
      expect(await upgraded.plannedDays.get('archived')).toMatchObject({
        archived: true,
        dayTemplateId: 't1',
      })
      expect(await upgraded.plannedDays.count()).toBe(3)
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })
})

describe('the REAL app database (src/db.js) — plannedDays soft delete regression guard', () => {
  it('upgrades a legacy v11 database holding an archived plannedDay, then lets a new active row take its date', async () => {
    // Bound to the actual src/db.js schema: it fails the moment v12 is removed
    // or `&date` comes back on plannedDays.
    await Dexie.delete('RouteInDB')

    const legacy = new Dexie('RouteInDB')
    legacy.version(11).stores({
      tasks:
        'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
      categories: 'id, &name',
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
      plannedDays: 'id, &date, dayTemplateId',
    })
    await legacy.open()
    await legacy.dayTemplates.add({ id: 'd1', name: 'Télétravail' })
    await legacy.plannedDays.add({
      id: 'p-archived',
      date: '2026-08-12',
      dayTemplateId: 'd1',
      archived: true,
    })
    await legacy.tasks.add({
      id: 't-done',
      title: 'Rapport déjà rendu',
      status: 'completed',
      plannedDayId: 'p-archived',
      timeBlockId: null,
    })
    legacy.close()

    await expect(db.open()).resolves.toBeDefined()

    // Re-planning that same date is exactly what &date used to make impossible.
    await expect(
      db.plannedDays.add({ id: 'p-active', date: '2026-08-12', dayTemplateId: 'd1' }),
    ).resolves.toBe('p-active')

    const rows = await db.plannedDays.where('date').equals('2026-08-12').toArray()
    expect(rows).toHaveLength(2)
    // The completed task still resolves its archived planned day: history intact.
    expect(await db.plannedDays.get('p-archived')).toMatchObject({ archived: true })
    expect(await db.tasks.get('t-done')).toMatchObject({ plannedDayId: 'p-archived' })
  })
})

// NOTE: this guarantee belongs to v6→v11 only. src/db.js v12 drops `&date`
// (soft delete, see above), so the app database no longer rejects a concurrent
// second write at the schema level — uniqueness between ACTIVE rows moved into
// upsertPlannedDay's transaction (WeekView.jsx), backed by the synchronous UI
// lock. Same trade-off as `&name` on dayTemplates in v11, accepted for a
// single-user local app. This test is kept as the executable record of what
// the index used to buy.
describe('plannedDays: cross-tab concurrency as &date guarded it in v6→v11 (historical, NOT the current app)', () => {
  it('lets only ONE of two concurrent connections plan the same date', async () => {
    const name = freshName('crosstab')

    const seed = new Dexie(name)
    seed.version(6).stores({ plannedDays: 'id, &date, dayTemplateId' })
    await seed.open()
    seed.close()

    // Two independent connections = two browser tabs.
    const tabA = new Dexie(name)
    tabA.version(6).stores({ plannedDays: 'id, &date, dayTemplateId' })
    const tabB = new Dexie(name)
    tabB.version(6).stores({ plannedDays: 'id, &date, dayTemplateId' })
    await Promise.all([tabA.open(), tabB.open()])

    const results = await Promise.allSettled([
      tabA.plannedDays.add({ id: 'a', date: '2026-07-06', dayTemplateId: 't' }),
      tabB.plannedDays.add({ id: 'b', date: '2026-07-06', dayTemplateId: 't' }),
    ])

    try {
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
      expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1)

      const rows = await tabA.plannedDays.where('date').equals('2026-07-06').toArray()
      expect(rows).toHaveLength(1)
    } finally {
      tabA.close()
      tabB.close()
      await Dexie.delete(name)
    }
  })
})

describe('templateRoutines: additive v13 table (src/db.js v13, Story 6.2)', () => {
  it('upgrades cleanly from v12 without an .upgrade() callback, since a brand-new table migrates no data', async () => {
    const name = freshName('v13additive')

    const legacy = new Dexie(name)
    legacy.version(12).stores({
      tasks: 'id, status, plannedDayId, timeBlockId',
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
      plannedDays: 'id, date, dayTemplateId',
    })
    await legacy.open()
    const dayTemplateId = 'd1'
    const timeBlockId = 'b1'
    const taskId = 't1'
    await legacy.dayTemplates.add({ id: dayTemplateId, name: 'Standard' })
    await legacy.timeBlocks.add({
      id: timeBlockId,
      dayTemplateId,
      categoryId: 'c1',
      startTime: '09:00',
      endTime: '10:00',
    })
    await legacy.tasks.add({ id: taskId, status: 'inbox', plannedDayId: '', timeBlockId: null, isRoutine: true })
    legacy.close()

    // v13 only adds the new table — mirrors src/db.js exactly, no .upgrade().
    const upgraded = new Dexie(name)
    upgraded.version(12).stores({
      tasks: 'id, status, plannedDayId, timeBlockId',
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
      plannedDays: 'id, date, dayTemplateId',
    })
    upgraded.version(13).stores({
      tasks: 'id, status, plannedDayId, timeBlockId',
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
      plannedDays: 'id, date, dayTemplateId',
      templateRoutines: 'id, timeBlockId, taskId',
    })

    try {
      await expect(upgraded.open()).resolves.toBeDefined()
      // Pre-existing data survives untouched.
      expect(await upgraded.tasks.get(taskId)).toMatchObject({ isRoutine: true })
      expect(await upgraded.timeBlocks.get(timeBlockId)).toMatchObject({ dayTemplateId })
      // The new table is usable immediately.
      await upgraded.templateRoutines.add({ id: 'tr1', timeBlockId, taskId })
      const rows = await upgraded.templateRoutines.toArray()
      expect(rows).toEqual([{ id: 'tr1', timeBlockId, taskId }])
    } finally {
      upgraded.close()
      await Dexie.delete(name)
    }
  })
})

describe('the REAL app database (src/db.js) — templateRoutines regression guard', () => {
  it('upgrades a legacy v12 database to v13, exposing an empty, usable templateRoutines table', async () => {
    // Bound to the actual src/db.js schema: fails the moment v13 is removed
    // or `templateRoutines` is dropped/renamed.
    await Dexie.delete('RouteInDB')

    const legacy = new Dexie('RouteInDB')
    legacy.version(12).stores({
      tasks:
        'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
      categories: 'id, &name',
      dayTemplates: 'id, name',
      timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
      plannedDays: 'id, date, dayTemplateId',
    })
    await legacy.open()
    await legacy.dayTemplates.add({ id: 'd1', name: 'Standard' })
    legacy.close()

    await expect(db.open()).resolves.toBeDefined()

    expect(await db.templateRoutines.count()).toBe(0)
    await db.templateRoutines.add({ id: 'tr1', timeBlockId: 'b1', taskId: 't1' })
    expect(await db.templateRoutines.get('tr1')).toMatchObject({ timeBlockId: 'b1', taskId: 't1' })
    // Pre-existing data is untouched by the additive migration.
    expect(await db.dayTemplates.get('d1')).toMatchObject({ name: 'Standard' })
  })
})
