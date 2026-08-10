import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useIsMounted } from '../hooks/useIsMounted'
import { exportBackup, importDatabase, INVALID_FILE_MSG as BACKUP_INVALID_FILE_MSG } from '../services/backupService'
import './ConfigurationView.css'

function cx(...classes) {
  return classes.filter(Boolean).join(' ')
}

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// A block whose end <= start crosses midnight (e.g. 22:00-01:00); split it
// into its same-day segments so overlap checks stay correct across the wrap.
function toDaySegments(start, end) {
  return start < end ? [[start, end]] : [[start, 1440], [0, end]]
}

function segmentsOverlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA
}

function blocksOverlap(startA, endA, startB, endB) {
  const segmentsA = toDaySegments(startA, endA)
  const segmentsB = toDaySegments(startB, endB)
  return segmentsA.some(([sA, eA]) =>
    segmentsB.some(([sB, eB]) => segmentsOverlap(sA, eA, sB, eB)),
  )
}

// Generous cap for a local personal task DB backup — guards against picking the wrong file.
export const BACKUP_FILE_MAX_SIZE_BYTES = 50 * 1024 * 1024
// Keeps the success message on screen for a moment before window.location.reload() wipes it.
export const BACKUP_RESTORE_RELOAD_DELAY_MS = 1200

function isValidBackupFile(file) {
  const hasJsonExtension = file.name.toLowerCase().endsWith('.json')
  // file.type is unreliable across OS/browser combos for local files (can be
  // '', 'text/json', 'application/octet-stream'…) — only reject clear mismatches.
  const hasJsonType = file.type === '' || /json/i.test(file.type)
  return hasJsonExtension && hasJsonType && file.size > 0 && file.size <= BACKUP_FILE_MAX_SIZE_BYTES
}

function backupFileName(date = new Date()) {
  const timestamp = date.toISOString().slice(0, 19).replace(/:/g, '-')
  return `routein-sauvegarde-${timestamp}.json`
}

export function ConfigurationView() {
  const [newDayTemplateName, setNewDayTemplateName] = useState('')
  const [selectedDayTemplateId, setSelectedDayTemplateId] = useState(null)
  const [newBlockStart, setNewBlockStart] = useState('')
  const [newBlockEnd, setNewBlockEnd] = useState('')
  const [newBlockCategoryId, setNewBlockCategoryId] = useState('')
  const [templateErrorMsg, setTemplateErrorMsg] = useState('')
  const [blockErrorMsg, setBlockErrorMsg] = useState('')
  const [isSubmittingTemplate, setIsSubmittingTemplate] = useState(false)
  const [isSubmittingBlock, setIsSubmittingBlock] = useState(false)
  const [backupErrorMsg, setBackupErrorMsg] = useState('')
  const [backupSuccessMsg, setBackupSuccessMsg] = useState('')
  const [isSubmittingBackup, setIsSubmittingBackup] = useState(false)
  const [pendingRestoreFile, setPendingRestoreFile] = useState(null)
  const restoreInputRef = useRef(null)
  const restoreDialogRef = useRef(null)
  const dayTemplateNameInputRef = useRef(null)
  const hasSubmittedTemplateRef = useRef(false)
  const blockStartInputRef = useRef(null)
  const hasSubmittedBlockRef = useRef(false)
  const isMountedRef = useIsMounted()

  // Same fix as ProgressiveInput/TaskEnrichment: now that these fields are
  // actually disabled during submission, a real browser blurs them the
  // instant that happens, and refocusing directly in the .finally() below is
  // too early (that commit hasn't landed in the DOM yet). Gated on a "has
  // submitted" ref so mounting/selecting a day template doesn't itself steal
  // focus.
  useEffect(() => {
    if (!isSubmittingTemplate && hasSubmittedTemplateRef.current) {
      dayTemplateNameInputRef.current?.focus()
    }
  }, [isSubmittingTemplate])

  useEffect(() => {
    if (!isSubmittingBlock && hasSubmittedBlockRef.current) {
      blockStartInputRef.current?.focus()
    }
  }, [isSubmittingBlock])

  const dayTemplates = useLiveQuery(() => db.dayTemplates.toArray(), [], [])
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  const timeBlocks = useLiveQuery(
    () =>
      selectedDayTemplateId
        ? db.timeBlocks.where('dayTemplateId').equals(selectedDayTemplateId).toArray()
        : Promise.resolve([]),
    [selectedDayTemplateId],
    [],
  )

  const categoriesMap = categories.reduce((acc, category) => {
    acc[category.id] = category
    return acc
  }, {})

  const selectedDayTemplate = dayTemplates.find((template) => template.id === selectedDayTemplateId)
  const sortedTimeBlocks = [...timeBlocks].sort((a, b) =>
    a.startTime < b.startTime ? -1 : a.startTime > b.startTime ? 1 : 0,
  )

  const selectDayTemplate = (id) => {
    setSelectedDayTemplateId(id)
    setNewBlockStart('')
    setNewBlockEnd('')
    setNewBlockCategoryId('')
    setBlockErrorMsg('')
  }

  const createDayTemplate = async (event) => {
    event.preventDefault()
    if (isSubmittingTemplate) return
    const name = newDayTemplateName.trim()
    if (!name) {
      setTemplateErrorMsg('Le nom de la journée type est requis.')
      return
    }

    setIsSubmittingTemplate(true)
    hasSubmittedTemplateRef.current = true
    setTemplateErrorMsg('')
    try {
      const id = crypto.randomUUID()
      await db.dayTemplates.add({ id, name })
      if (isMountedRef.current) {
        setNewDayTemplateName('')
        selectDayTemplate(id)
      }
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) setTemplateErrorMsg('Impossible de créer ce modèle de journée.')
    } finally {
      if (isMountedRef.current) setIsSubmittingTemplate(false)
    }
  }

  const addTimeBlock = async (event) => {
    event.preventDefault()
    if (isSubmittingBlock || !selectedDayTemplateId) return

    if (!newBlockStart || !newBlockEnd || !newBlockCategoryId) {
      setBlockErrorMsg('Renseignez une heure de début, une heure de fin et une catégorie.')
      return
    }

    const startMinutes = toMinutes(newBlockStart)
    const endMinutes = toMinutes(newBlockEnd)

    if (startMinutes === endMinutes) {
      setBlockErrorMsg("L'heure de début et l'heure de fin ne peuvent pas être identiques.")
      return
    }

    const hasOverlap = timeBlocks.some((block) =>
      blocksOverlap(startMinutes, endMinutes, toMinutes(block.startTime), toMinutes(block.endTime)),
    )
    if (hasOverlap) {
      setBlockErrorMsg('Cette plage horaire chevauche une plage existante.')
      return
    }

    setIsSubmittingBlock(true)
    hasSubmittedBlockRef.current = true
    setBlockErrorMsg('')
    try {
      await db.timeBlocks.add({
        id: crypto.randomUUID(),
        dayTemplateId: selectedDayTemplateId,
        categoryId: newBlockCategoryId,
        startTime: newBlockStart,
        endTime: newBlockEnd,
      })
      if (isMountedRef.current) {
        setNewBlockStart('')
        setNewBlockEnd('')
      }
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) setBlockErrorMsg("Impossible d'ajouter cette plage horaire.")
    } finally {
      if (isMountedRef.current) setIsSubmittingBlock(false)
    }
  }

  const downloadBackup = async () => {
    if (isSubmittingBackup) return
    setIsSubmittingBackup(true)
    setBackupErrorMsg('')
    setBackupSuccessMsg('')
    try {
      const blob = await exportBackup(db)
      const url = URL.createObjectURL(blob)
      try {
        const link = document.createElement('a')
        link.href = url
        link.download = backupFileName()
        // Must be attached to the document for the click to reliably trigger
        // a download in every browser (notably older Firefox).
        document.body.appendChild(link)
        link.click()
        link.remove()
      } finally {
        // Deferred, not immediate: revoking synchronously can cancel the
        // download before the browser has actually read the blob.
        setTimeout(() => URL.revokeObjectURL(url), 0)
      }
      if (isMountedRef.current) setBackupSuccessMsg('Sauvegarde téléchargée.')
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) setBackupErrorMsg('Impossible de générer la sauvegarde.')
    } finally {
      if (isMountedRef.current) setIsSubmittingBackup(false)
    }
  }

  const triggerRestore = () => {
    if (isSubmittingBackup) return
    restoreInputRef.current?.click()
  }

  const restoreBackup = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || isSubmittingBackup) return

    if (!isValidBackupFile(file)) {
      setBackupErrorMsg(BACKUP_INVALID_FILE_MSG)
      setBackupSuccessMsg('')
      return
    }

    setBackupErrorMsg('')
    setBackupSuccessMsg('')
    setPendingRestoreFile(file)
    restoreDialogRef.current?.showModal()
  }

  const closeRestoreConfirm = () => {
    if (!isMountedRef.current) return
    setPendingRestoreFile(null)
    restoreDialogRef.current?.close()
  }

  const confirmRestore = async () => {
    if (!pendingRestoreFile || isSubmittingBackup) return
    const file = pendingRestoreFile

    setIsSubmittingBackup(true)
    setBackupErrorMsg('')
    setBackupSuccessMsg('')
    try {
      await importDatabase(db, file)
      if (isMountedRef.current) setBackupSuccessMsg('Données restaurées avec succès.')
      // Hors de la garde de montage, volontairement : la base vient d'être
      // remplacée sur disque. Si l'utilisateur quitte l'onglet Configuration
      // pendant l'import, l'application tournerait sur des données périmées
      // sans jamais recharger — le rechargement doit survivre au démontage.
      setTimeout(() => {
        window.location.reload()
      }, BACKUP_RESTORE_RELOAD_DELAY_MS)
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) {
        setBackupErrorMsg(err.message)
        setIsSubmittingBackup(false)
      }
    } finally {
      closeRestoreConfirm()
    }
  }

  return (
    <div className="configuration-view">
      <section className="configuration-view__section">
        <h2 className="configuration-view__heading">Journées types</h2>
        {templateErrorMsg && (
          <div className="configuration-view__error" role="alert">
            {templateErrorMsg}
          </div>
        )}

        {dayTemplates.length === 0 && (
          <p className="configuration-view__empty">Aucune journée type pour le moment.</p>
        )}

        <ul className="configuration-view__templates" role="listbox" aria-label="Journées types">
          {dayTemplates.map((template) => (
            <li key={template.id} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={template.id === selectedDayTemplateId}
                className={cx(
                  'configuration-view__template',
                  template.id === selectedDayTemplateId && 'configuration-view__template--selected',
                )}
                onClick={() => selectDayTemplate(template.id)}
              >
                {template.name}
              </button>
            </li>
          ))}
        </ul>

        <form
          className="configuration-view__form"
          aria-label="Créer une journée type"
          aria-busy={isSubmittingTemplate ? 'true' : undefined}
          onSubmit={createDayTemplate}
        >
          <input
            ref={dayTemplateNameInputRef}
            type="text"
            className="configuration-view__input"
            placeholder="Nouvelle journée type…"
            aria-label="Nom de la journée type"
            value={newDayTemplateName}
            maxLength={50}
            disabled={isSubmittingTemplate}
            onChange={(event) => setNewDayTemplateName(event.target.value)}
          />
          <button type="submit" className="configuration-view__submit" disabled={isSubmittingTemplate}>
            Créer
          </button>
        </form>
      </section>

      {selectedDayTemplate && (
        <section className="configuration-view__section">
          <h3 className="configuration-view__heading">Plages horaires — {selectedDayTemplate.name}</h3>

          {sortedTimeBlocks.length === 0 && (
            <p className="configuration-view__empty">Aucune plage horaire pour le moment.</p>
          )}

          <ul className="configuration-view__blocks">
            {sortedTimeBlocks.map((block) => {
              const category = categoriesMap[block.categoryId]
              return (
                <li
                  key={block.id}
                  className="configuration-view__block"
                  style={{ backgroundColor: category?.color ?? 'var(--color-muted)' }}
                >
                  <span className="configuration-view__block-time">
                    {block.startTime} – {block.endTime}
                  </span>
                  <span className="configuration-view__block-category">
                    {category?.name ?? 'Sans catégorie'}
                  </span>
                </li>
              )
            })}
          </ul>

          {blockErrorMsg && (
            <div className="configuration-view__error" role="alert">
              {blockErrorMsg}
            </div>
          )}

          <form
            className="configuration-view__form configuration-view__form--block"
            aria-label="Ajouter une plage horaire"
            aria-busy={isSubmittingBlock ? 'true' : undefined}
            onSubmit={addTimeBlock}
          >
            <label className="configuration-view__field">
              Début
              <input
                ref={blockStartInputRef}
                type="time"
                value={newBlockStart}
                disabled={isSubmittingBlock}
                onChange={(event) => setNewBlockStart(event.target.value)}
              />
            </label>
            <label className="configuration-view__field">
              Fin
              <input
                type="time"
                value={newBlockEnd}
                disabled={isSubmittingBlock}
                onChange={(event) => setNewBlockEnd(event.target.value)}
              />
            </label>
            <label className="configuration-view__field">
              Catégorie
              <select
                value={newBlockCategoryId}
                disabled={isSubmittingBlock}
                onChange={(event) => setNewBlockCategoryId(event.target.value)}
              >
                <option value="">Choisir…</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="configuration-view__submit" disabled={isSubmittingBlock}>
              Ajouter
            </button>
          </form>
        </section>
      )}

      <section className="configuration-view__section configuration-view__backup">
        <h2 className="configuration-view__heading">Sauvegarde &amp; Restauration</h2>
        <p className="configuration-view__empty">
          Téléchargez une copie complète de vos données, ou restaurez-les depuis un fichier de sauvegarde.
        </p>

        <div
          className={cx(
            backupErrorMsg && 'configuration-view__error',
            backupSuccessMsg && 'configuration-view__success',
          )}
          role="alert"
        >
          {backupErrorMsg || backupSuccessMsg}
        </div>

        <div
          className="configuration-view__backup-actions"
          aria-busy={isSubmittingBackup ? 'true' : undefined}
        >
          <button
            type="button"
            className="configuration-view__submit"
            onClick={downloadBackup}
            disabled={isSubmittingBackup}
          >
            Sauvegarder
          </button>
          <button
            type="button"
            className="configuration-view__submit"
            onClick={triggerRestore}
            disabled={isSubmittingBackup}
          >
            Restaurer
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json"
            hidden
            aria-hidden="true"
            tabIndex={-1}
            onChange={restoreBackup}
          />
        </div>
      </section>

      <dialog
        ref={restoreDialogRef}
        className="configuration-view__dialog"
        onCancel={closeRestoreConfirm}
        onClick={(event) => {
          if (event.target === restoreDialogRef.current) closeRestoreConfirm()
        }}
      >
        <p>
          Cette opération remplace l&rsquo;intégralité de vos données actuelles par le contenu du fichier
          sélectionné. Cette action est irréversible.
        </p>
        <div className="configuration-view__dialog-actions">
          <button type="button" onClick={closeRestoreConfirm} disabled={isSubmittingBackup}>
            Annuler
          </button>
          <button
            type="button"
            className="configuration-view__dialog-confirm"
            onClick={confirmRestore}
            disabled={isSubmittingBackup}
          >
            Confirmer
          </button>
        </div>
      </dialog>
    </div>
  )
}
