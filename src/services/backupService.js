import { peakImportFile } from 'dexie-export-import'

export const INVALID_FILE_MSG = "Le fichier sélectionné n'est pas une sauvegarde valide."

// Options force a full overwrite regardless of schema-name/version metadata
// drift between the backup and the current db (AD-1: import always replaces).
const IMPORT_OPTIONS = {
  overwriteValues: true,
  clearTablesBeforeImport: true,
  acceptMissingTables: true,
  acceptVersionDiff: true,
  acceptNameDiff: true,
  acceptChangedPrimaryKey: true,
}

export async function exportBackup(db) {
  return db.export()
}

export async function importDatabase(db, blob) {
  let backupTableNames
  try {
    const meta = await peakImportFile(blob)
    backupTableNames = new Set(meta.data.tables.map((table) => table.name))
  } catch (err) {
    console.error(err)
    throw new Error(INVALID_FILE_MSG)
  }

  try {
    // clearTablesBeforeImport only clears tables that are present in the
    // backup file. A backup missing a table entirely (older export, partial
    // file) would otherwise leave that table's local data in place —
    // violating AD-1's "import always fully replaces". db.import can't be
    // wrapped in our own transaction to clear those tables atomically
    // alongside it (it reads the blob across ticks, which breaks IndexedDB's
    // one-transaction-per-macrotask rule), so once the (already atomic)
    // import has succeeded, clear any local table the backup didn't cover.
    await db.import(blob, IMPORT_OPTIONS)
    const staleTables = db.tables.filter((table) => !backupTableNames.has(table.name))
    if (staleTables.length > 0) {
      // allSettled (not all): a rejection from one clear() must not skip the
      // others — every stale table still gets a chance to be wiped.
      const results = await Promise.allSettled(staleTables.map((table) => table.clear()))
      const failure = results.find((result) => result.status === 'rejected')
      if (failure) throw failure.reason
    }
  } catch (err) {
    console.error(err)
    throw new Error(INVALID_FILE_MSG)
  }
}
