import Dexie from 'dexie'
// Side-effect import: patches db.export()/db.import() onto the Dexie prototype.
// Lives next to the db definition (not in backupService.js) so anyone opening
// this file sees where that global patch comes from.
import 'dexie-export-import'

export const db = new Dexie('RouteInDB')

// IndexedDB keys can't be null/undefined, so the `[status+plannedDayId]` compound index
// (used to query unplanned inbox tasks without an in-memory filter) needs a real value for
// "not planned". Every write path must use this sentinel instead of null/undefined, or the
// task silently drops out of the index and disappears from the Inbox.
export const UNASSIGNED_PLANNED_DAY_ID = ''

db.version(1).stores({
  tasks: '++id, title, status, createdAt, category, priority',
})

db.version(2).stores({
  tasks: 'id, title, status, createdAt, category, priority, categoryId, plannedDayId',
})

db.version(3).stores({
  tasks: 'id, title, status, createdAt, category, priority, categoryId, plannedDayId',
  categories: 'id, name',
})

db.version(4).stores({
  tasks: 'id, title, status, createdAt, category, priority, categoryId, plannedDayId',
  categories: 'id, name',
  dayTemplates: 'id, name',
  timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
})

db.version(5).stores({
  tasks: 'id, title, status, createdAt, category, priority, categoryId, plannedDayId',
  categories: 'id, name',
  dayTemplates: 'id, name',
  timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
  plannedDays: 'id, date, dayTemplateId',
})

// plannedDays.date becomes UNIQUE in v7 (below). v6 first removes any duplicate
// dates a pre-v6 database might hold — because Dexie applies a version's index
// diff (and IndexedDB builds/validates the unique index) BEFORE running that
// version's .upgrade() callback. Deduplicating in the SAME version as `&date`
// would run too late: the unique index build would already have aborted the
// open with a ConstraintError, leaving the database unopenable. The dedupe must
// therefore live in the version *before* the one that adds the constraint.
// See src/db.migrations.test.js for the executable proof of this ordering.
db.version(6)
  .stores({
    tasks: 'id, title, status, createdAt, category, priority, categoryId, plannedDayId',
    categories: 'id, name',
    dayTemplates: 'id, name',
    timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
    plannedDays: 'id, date, dayTemplateId',
  })
  .upgrade(async (tx) => {
    const seenDates = new Set()
    await tx
      .table('plannedDays')
      .toCollection()
      .modify((plannedDay, ref) => {
        if (seenDates.has(plannedDay.date)) {
          delete ref.value
        } else {
          seenDates.add(plannedDay.date)
        }
      })
  })

db.version(7).stores({
  tasks: 'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId',
  categories: 'id, name',
  dayTemplates: 'id, name',
  timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
  plannedDays: 'id, &date, dayTemplateId',
})

db.version(8)
  .stores({
    tasks:
      'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
    categories: 'id, name',
    dayTemplates: 'id, name',
    timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
    plannedDays: 'id, &date, dayTemplateId',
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

// categories.name and dayTemplates.name become UNIQUE in v10 (below), so a
// double-submit that slips past the UI's isBusy guard is still rejected at
// the schema level. As with plannedDays.date in v6/v7, the dedupe must run in
// the version BEFORE the one adding the constraint, and — unlike plannedDays —
// removed duplicates are referenced elsewhere (tasks.categoryId,
// timeBlocks.categoryId/dayTemplateId, plannedDays.dayTemplateId), so every
// reference to a merged-away row is repointed to the surviving row first to
// avoid creating orphans.
// Known, deferred limitations (see deferred-work.md): the survivor among
// same-name duplicates is whichever row toArray() returns first (primary-key
// order, not creation time), so the loser's other fields (e.g. a category's
// color) are dropped arbitrarily; and matching is an exact string match, so
// pre-existing case-only duplicates ("Travail" vs "travail") are not merged.
function mergeDuplicatesByName(tx, table, referencingFields) {
  return tx
    .table(table)
    .toArray()
    .then(async (rows) => {
      const survivorIdByName = new Map()
      const duplicateToSurvivor = new Map()
      for (const row of rows) {
        if (!survivorIdByName.has(row.name)) {
          survivorIdByName.set(row.name, row.id)
        } else {
          duplicateToSurvivor.set(row.id, survivorIdByName.get(row.name))
        }
      }
      if (duplicateToSurvivor.size === 0) return

      // .where(refField).anyOf(duplicateIds) uses the index on refField to
      // touch only the rows that actually reference a merged-away row,
      // instead of a full-table .toCollection().modify() scan — the latter
      // is O(table size) even though duplicates (and their referrers) are
      // normally a handful of rows at most.
      const duplicateIds = [...duplicateToSurvivor.keys()]
      for (const [refTable, refField] of referencingFields) {
        await tx
          .table(refTable)
          .where(refField)
          .anyOf(duplicateIds)
          .modify((record) => {
            record[refField] = duplicateToSurvivor.get(record[refField])
          })
      }

      await tx.table(table).bulkDelete(duplicateIds)
    })
}

db.version(9)
  .stores({
    tasks:
      'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
    categories: 'id, name',
    dayTemplates: 'id, name',
    timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
    plannedDays: 'id, &date, dayTemplateId',
  })
  .upgrade(async (tx) => {
    await mergeDuplicatesByName(tx, 'categories', [
      ['tasks', 'categoryId'],
      ['timeBlocks', 'categoryId'],
    ])
    await mergeDuplicatesByName(tx, 'dayTemplates', [
      ['timeBlocks', 'dayTemplateId'],
      ['plannedDays', 'dayTemplateId'],
    ])
  })

db.version(10).stores({
  tasks:
    'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
  categories: 'id, &name',
  dayTemplates: 'id, &name',
  timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
  plannedDays: 'id, &date, dayTemplateId',
})

// dayTemplates.name perd son unicité en v11 (Story 6.1, soft delete).
// Supprimer une journée type ne l'efface pas : `performArchiveDayTemplate`
// (ConfigurationView.jsx) l'archive (`archived: true`) pour que les tâches
// déjà terminées qui la référencent gardent une référence résoluble. Mais
// `&name` (v10) porte sur TOUTE la table, lignes archivées incluses : après
// avoir supprimé « Télétravail », recréer une journée type de ce nom levait
// une ConstraintError — le soft delete transformait la suppression en
// interdiction définitive de réutiliser le nom. v11 retire donc cette
// contrainte ; l'unicité entre lignes ACTIVES est désormais vérifiée côté
// applicatif dans ConfigurationView.jsx (`createDayTemplate`,
// `submitRenameTemplate`), avec une re-vérification atomique à l'intérieur de
// la transaction d'écriture. Aucun `.upgrade()` : retirer une contrainte ne
// migre aucune donnée, et elle était respectée par construction jusqu'ici
// (v10 l'imposait déjà) — il ne peut pas déjà exister de doublon actif à
// nettoyer.
db.version(11).stores({
  tasks:
    'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
  categories: 'id, &name',
  dayTemplates: 'id, name',
  timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
  plannedDays: 'id, &date, dayTemplateId',
})

// plannedDays.date perd son unicité en v12, pour la même raison qui a fait
// tomber `&name` en v11 : un index unique Dexie porte sur TOUTE la table,
// lignes archivées comprises, alors que le soft delete (Story 6.1) laisse la
// ligne en place. Conséquences avec `&date` : replanifier une date dont la
// journée a été supprimée était impossible sans ressusciter la ligne archivée
// (donc réécrire son `dayTemplateId` et perdre l'historique qu'elle existe
// pour préserver), et importer une sauvegarde contenant à la fois la ligne
// archivée et la ligne active d'une même date échouait. L'unicité entre
// lignes ACTIVES est désormais vérifiée côté applicatif, dans la transaction
// d'écriture (`upsertPlannedDay`, WeekView.jsx). Aucun `.upgrade()` : retirer
// une contrainte ne migre aucune donnée — les lignes existantes respectent
// déjà, par construction, la contrainte plus stricte imposée jusqu'en v11.
db.version(12).stores({
  tasks:
    'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
  categories: 'id, &name',
  dayTemplates: 'id, name',
  timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
  plannedDays: 'id, date, dayTemplateId',
})

// v13 ajoute `templateRoutines` (Story 6.2, AD-9) : associe une Routine
// (`taskId`, une tâche du Dépôt marquée `isRoutine: true`) à une Plage
// Horaire (`timeBlockId`) d'une Journée Type, sans jamais référencer de date.
// Migration purement additive — une nouvelle table vide ne migre aucune
// donnée existante, donc aucun `.upgrade()`. Pas d'index unique : plusieurs
// Routines peuvent être attachées à la même Plage, et une Routine peut être
// attachée à plusieurs Plages (cf. spec-6-2, Boundaries & Constraints).
db.version(13).stores({
  tasks:
    'id, title, status, createdAt, category, priority, categoryId, plannedDayId, timeBlockId, [status+plannedDayId]',
  categories: 'id, &name',
  dayTemplates: 'id, name',
  timeBlocks: 'id, dayTemplateId, categoryId, startTime, endTime',
  plannedDays: 'id, date, dayTemplateId',
  templateRoutines: 'id, timeBlockId, taskId',
})

// Last-resort recovery for a database that cannot be opened (e.g. a corrupted
// store or a migration that aborted). Deletes the local database and reloads so
// it is recreated from scratch at the current schema version. Data is lost, but
// the app is never left permanently stuck on a blank screen with no way out.
export async function resetDatabase() {
  try {
    db.close()
  } catch {
    // ignore — closing a database that never opened is fine
  }
  await db.delete()
  window.location.reload()
}
