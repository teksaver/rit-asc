import 'dexie-export-import'

// Replaces the entire database content with the given backup blob. Options
// force a full overwrite regardless of schema-name/version metadata drift
// between the backup and the current db (AD-1: import always replaces).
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
  try {
    await db.import(blob, IMPORT_OPTIONS)
  } catch {
    throw new Error("Le fichier sélectionné n'est pas une sauvegarde valide.")
  }
}
