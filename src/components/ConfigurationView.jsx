import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, UNASSIGNED_PLANNED_DAY_ID } from '../db'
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

  // Édition/suppression de Journées Types et Plages Horaires (Story 6.1).
  // Verrous scopés par id (AD-7, précédent `pendingTaskIds` de WeekView.jsx) :
  // agir sur un élément de la liste ne bloque pas visuellement les autres.
  const [editingTemplateId, setEditingTemplateId] = useState(null)
  const [editingTemplateName, setEditingTemplateName] = useState('')
  // Miroir synchrone de `editingTemplateId`, mis à jour au même instant que le
  // state (Review finding "Abrupt edit form closure on concurrent save
  // completion") : `submitRenameTemplate` ne doit refermer/effacer le
  // formulaire QUE si c'est encore CET id qui est en édition au moment où son
  // écriture aboutit — sinon la fin (tardive) d'une sauvegarde referme le
  // formulaire d'un AUTRE élément que l'utilisateur a ouvert entre-temps. Un
  // ref est nécessaire ici car deux `setState` distincts (id et name) ne
  // peuvent pas se lire l'un l'autre dans leurs updaters fonctionnels.
  const editingTemplateIdRef = useRef(null)
  // Compteur de génération : incrémenté à chaque frappe dans le champ de
  // renommage (et à l'ouverture/fermeture du formulaire). `submitRenameTemplate`
  // capture la génération courante à l'envoi et ne referme le formulaire que si
  // elle n'a pas bougé depuis — sinon une frappe faite APRÈS l'envoi (avant que
  // l'écriture n'aboutisse) serait silencieusement perdue à la fermeture
  // automatique (trouvé en revue adversariale du 2026-08-10).
  const editingTemplateGenerationRef = useRef(0)
  const [pendingTemplateActionIds, setPendingTemplateActionIds] = useState(() => new Set())
  const pendingTemplateActionIdsRef = useRef(new Set())
  const [editingBlockId, setEditingBlockId] = useState(null)
  const [editingBlockStart, setEditingBlockStart] = useState('')
  const [editingBlockEnd, setEditingBlockEnd] = useState('')
  const [editingBlockCategoryId, setEditingBlockCategoryId] = useState('')
  // Même rôle que `editingTemplateIdRef` ci-dessus, pour les plages horaires.
  const editingBlockIdRef = useRef(null)
  // Même rôle que `editingTemplateGenerationRef` ci-dessus, pour les plages horaires.
  const editingBlockGenerationRef = useRef(0)
  const [pendingBlockActionIds, setPendingBlockActionIds] = useState(() => new Set())
  const pendingBlockActionIdsRef = useRef(new Set())
  // Dialogue de confirmation partagé par les deux suppressions destructives
  // (modèle ou plage), sur le modèle de `restoreDialogRef` plus bas. Le focus
  // est restitué au déclencheur à la fermeture, comme `assignDialogRef` dans
  // WeekView.jsx (Story 5.4) : un contrôle déjà `disabled` au moment du clic
  // "Annuler"/"Supprimer" ignorerait silencieusement un `.focus()` immédiat.
  const [pendingDelete, setPendingDelete] = useState(null)
  const deleteDialogRef = useRef(null)
  const deleteTriggerRef = useRef(null)
  // Repli de focus quand le déclencheur ("Supprimer X") a été démonté par la
  // suppression elle-même — cf. l'effet de restitution du focus plus bas
  // (Review finding "Zombie Focus on Deletion"). Renseigné au moment de la
  // demande de suppression avec le titre de section encore présent après coup.
  const deleteFallbackFocusRef = useRef(null)
  const templatesHeadingRef = useRef(null)
  const blocksHeadingRef = useRef(null)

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

  useEffect(() => {
    if (pendingDelete === null && deleteTriggerRef.current) {
      // Après une confirmation "Annuler", le déclencheur est toujours dans le
      // DOM : on le refocalise normalement. Après une suppression effective,
      // en revanche, l'élément de liste qui le portait ("Supprimer X") a été
      // démonté par le re-rendu — un `.focus()` sur ce nœud détaché ne fait
      // rien silencieusement, laissant le focus retomber sur <body>. On se
      // replie alors sur le titre de section, toujours présent.
      const target = deleteTriggerRef.current.isConnected
        ? deleteTriggerRef.current
        : deleteFallbackFocusRef.current
      target?.focus()
      deleteTriggerRef.current = null
      deleteFallbackFocusRef.current = null
    }
  }, [pendingDelete])

  const allDayTemplates = useLiveQuery(() => db.dayTemplates.toArray(), [], [])
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  const allTimeBlocks = useLiveQuery(
    () =>
      selectedDayTemplateId
        ? db.timeBlocks.where('dayTemplateId').equals(selectedDayTemplateId).toArray()
        : Promise.resolve([]),
    [selectedDayTemplateId],
    [],
  )

  // Un modèle/une plage "supprimé" est en réalité archivé (`archived: true`),
  // pas effacé — les tâches déjà terminées qui le référencent gardent une
  // référence valide (cf. `performArchiveDayTemplate`/`performArchiveTimeBlock`
  // plus bas). Cette vue de gestion ne doit toutefois plus les proposer.
  const dayTemplates = allDayTemplates.filter((template) => !template.archived)
  const timeBlocks = allTimeBlocks.filter((block) => !block.archived)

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

  const startRenameTemplate = (template) => {
    editingTemplateIdRef.current = template.id
    editingTemplateGenerationRef.current += 1
    setEditingTemplateId(template.id)
    setEditingTemplateName(template.name)
    setTemplateErrorMsg('')
  }

  const cancelRenameTemplate = () => {
    editingTemplateIdRef.current = null
    editingTemplateGenerationRef.current += 1
    setEditingTemplateId(null)
    setEditingTemplateName('')
  }

  const submitRenameTemplate = async (event, templateId) => {
    event.preventDefault()
    if (pendingTemplateActionIdsRef.current.has(templateId)) return
    const name = editingTemplateName.trim()
    if (!name) {
      setTemplateErrorMsg('Le nom de la journée type est requis.')
      return
    }
    // Capturée AVANT l'écriture : si l'utilisateur retape quoi que ce soit
    // dans ce même champ pendant qu'elle est en vol, `onChange` incrémente ce
    // compteur (trouvé en revue adversariale du 2026-08-10) — la fermeture
    // automatique ci-dessous ne doit alors PAS avoir lieu, sous peine
    // d'effacer une saisie plus récente que celle qui vient d'être envoyée.
    const generation = editingTemplateGenerationRef.current

    pendingTemplateActionIdsRef.current.add(templateId)
    setPendingTemplateActionIds(new Set(pendingTemplateActionIdsRef.current))
    setTemplateErrorMsg('')
    try {
      await db.dayTemplates.update(templateId, { name })
      // Ne referme/efface le formulaire que s'il porte encore sur CET id ET
      // qu'aucune frappe n'a eu lieu depuis l'envoi : l'utilisateur a pu,
      // pendant cette écriture, ouvrir l'édition d'un autre modèle, ou
      // continuer à taper dans celui-ci. Le fermer sur la foi du seul
      // `isMountedRef` écraserait alors une saisie sans rapport avec cette
      // sauvegarde, ou plus récente qu'elle.
      if (
        isMountedRef.current &&
        editingTemplateIdRef.current === templateId &&
        editingTemplateGenerationRef.current === generation
      ) {
        editingTemplateIdRef.current = null
        setEditingTemplateId(null)
        setEditingTemplateName('')
      }
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) setTemplateErrorMsg('Impossible de renommer ce modèle de journée.')
    } finally {
      pendingTemplateActionIdsRef.current.delete(templateId)
      if (isMountedRef.current) setPendingTemplateActionIds(new Set(pendingTemplateActionIdsRef.current))
    }
  }

  const startEditBlock = (block) => {
    editingBlockIdRef.current = block.id
    editingBlockGenerationRef.current += 1
    setEditingBlockId(block.id)
    setEditingBlockStart(block.startTime)
    setEditingBlockEnd(block.endTime)
    setEditingBlockCategoryId(block.categoryId)
    setBlockErrorMsg('')
  }

  const cancelEditBlock = () => {
    editingBlockIdRef.current = null
    editingBlockGenerationRef.current += 1
    setEditingBlockId(null)
    setEditingBlockStart('')
    setEditingBlockEnd('')
    setEditingBlockCategoryId('')
  }

  const submitEditBlock = async (event, blockId) => {
    event.preventDefault()
    if (pendingBlockActionIdsRef.current.has(blockId)) return

    if (!editingBlockStart || !editingBlockEnd || !editingBlockCategoryId) {
      setBlockErrorMsg('Renseignez une heure de début, une heure de fin et une catégorie.')
      return
    }

    const startMinutes = toMinutes(editingBlockStart)
    const endMinutes = toMinutes(editingBlockEnd)

    if (startMinutes === endMinutes) {
      setBlockErrorMsg("L'heure de début et l'heure de fin ne peuvent pas être identiques.")
      return
    }

    const hasOverlap = timeBlocks.some(
      (block) =>
        block.id !== blockId &&
        blocksOverlap(startMinutes, endMinutes, toMinutes(block.startTime), toMinutes(block.endTime)),
    )
    if (hasOverlap) {
      setBlockErrorMsg('Cette plage horaire chevauche une plage existante.')
      return
    }

    // Cf. `submitRenameTemplate` : capturée avant l'écriture pour détecter une
    // frappe/sélection plus récente dans ce même formulaire.
    const generation = editingBlockGenerationRef.current

    pendingBlockActionIdsRef.current.add(blockId)
    setPendingBlockActionIds(new Set(pendingBlockActionIdsRef.current))
    setBlockErrorMsg('')
    try {
      await db.timeBlocks.update(blockId, {
        startTime: editingBlockStart,
        endTime: editingBlockEnd,
        categoryId: editingBlockCategoryId,
      })
      // Même garde que `submitRenameTemplate` : ne referme le formulaire que
      // s'il porte encore sur CETTE plage et qu'aucun champ n'a bougé depuis
      // l'envoi.
      if (
        isMountedRef.current &&
        editingBlockIdRef.current === blockId &&
        editingBlockGenerationRef.current === generation
      ) {
        editingBlockIdRef.current = null
        setEditingBlockId(null)
        setEditingBlockStart('')
        setEditingBlockEnd('')
        setEditingBlockCategoryId('')
      }
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) setBlockErrorMsg('Impossible de modifier cette plage horaire.')
    } finally {
      pendingBlockActionIdsRef.current.delete(blockId)
      if (isMountedRef.current) setPendingBlockActionIds(new Set(pendingBlockActionIdsRef.current))
    }
  }

  // Suppression d'une Plage Horaire = archivage (`archived: true`), pas
  // suppression physique : une tâche déjà TERMINÉE dans cette plage garde sa
  // référence intacte (`timeBlockId` toujours résoluble) pour ne jamais
  // réécrire l'historique. Seules les tâches non terminées perdent leur
  // plage (`timeBlockId: null`) — la journée, elle, reste inchangée.
  const performArchiveTimeBlock = (blockId) =>
    db.transaction('rw', db.timeBlocks, db.tasks, async () => {
      await db.timeBlocks.update(blockId, { archived: true })
      await db.tasks
        .where('timeBlockId')
        .equals(blockId)
        .and((task) => task.status !== 'completed')
        .modify({ timeBlockId: null })
    })

  // Suppression d'une Journée Type = archivage en cascade (`archived: true`)
  // sur ses plages horaires et les `PlannedDay` qui l'utilisent — jamais de
  // suppression physique, pour ne pas corrompre l'historique des tâches déjà
  // terminées qui les référencent encore. Seules les tâches NON terminées
  // sont remises au Dépôt (aucun orphelin `plannedDayId` parmi celles-ci) ;
  // une tâche déjà terminée garde sa référence, désormais vers des lignes
  // archivées mais toujours résolubles.
  const performArchiveDayTemplate = (dayTemplateId) =>
    db.transaction('rw', db.dayTemplates, db.timeBlocks, db.plannedDays, db.tasks, async () => {
      const plannedDayIds = await db.plannedDays.where('dayTemplateId').equals(dayTemplateId).primaryKeys()
      await db.dayTemplates.update(dayTemplateId, { archived: true })
      await db.timeBlocks.where('dayTemplateId').equals(dayTemplateId).modify({ archived: true })
      await db.plannedDays.where('dayTemplateId').equals(dayTemplateId).modify({ archived: true })
      if (plannedDayIds.length > 0) {
        await db.tasks
          .where('plannedDayId')
          .anyOf(plannedDayIds)
          .and((task) => task.status !== 'completed')
          .modify({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
      }
    })

  const requestDeleteTemplate = (template, triggerElement) => {
    // Défense en profondeur : `confirmDelete` revérifie déjà ce verrou, mais
    // le faire aussi ici évite que cette fonction ne redevienne un point
    // d'entrée non protégé si un futur appelant oubliait la vérification
    // faite aujourd'hui par ses seuls boutons appelants.
    if (pendingTemplateActionIdsRef.current.has(template.id)) return
    const dialog = deleteDialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    deleteTriggerRef.current = triggerElement
    deleteFallbackFocusRef.current = templatesHeadingRef.current
    setPendingDelete({ kind: 'template', id: template.id, label: template.name })
  }

  const requestDeleteBlock = (block, triggerElement) => {
    if (pendingBlockActionIdsRef.current.has(block.id)) return
    const dialog = deleteDialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    deleteTriggerRef.current = triggerElement
    deleteFallbackFocusRef.current = blocksHeadingRef.current
    setPendingDelete({ kind: 'block', id: block.id, label: `${block.startTime} – ${block.endTime}` })
  }

  const closeDeleteConfirm = () => {
    deleteDialogRef.current?.close()
    if (isMountedRef.current) setPendingDelete(null)
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    const { kind, id } = pendingDelete
    const idsRef = kind === 'template' ? pendingTemplateActionIdsRef : pendingBlockActionIdsRef
    const setIds = kind === 'template' ? setPendingTemplateActionIds : setPendingBlockActionIds
    if (idsRef.current.has(id)) return

    idsRef.current.add(id)
    setIds(new Set(idsRef.current))
    try {
      if (kind === 'template') {
        await performArchiveDayTemplate(id)
        if (isMountedRef.current && selectedDayTemplateId === id) selectDayTemplate(null)
      } else {
        await performArchiveTimeBlock(id)
      }
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) {
        if (kind === 'template') setTemplateErrorMsg('Impossible de supprimer ce modèle.')
        else setBlockErrorMsg('Impossible de supprimer cette plage horaire.')
      }
    } finally {
      idsRef.current.delete(id)
      if (isMountedRef.current) setIds(new Set(idsRef.current))
      closeDeleteConfirm()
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
        <h2 className="configuration-view__heading" ref={templatesHeadingRef} tabIndex={-1}>
          Journées types
        </h2>
        {templateErrorMsg && (
          <div className="configuration-view__error" role="alert">
            {templateErrorMsg}
          </div>
        )}

        {dayTemplates.length === 0 && (
          <p className="configuration-view__empty">Aucune journée type pour le moment.</p>
        )}

        <ul className="configuration-view__templates" role="listbox" aria-label="Journées types">
          {dayTemplates.map((template) => {
            const isEditingTemplate = editingTemplateId === template.id
            const isTemplatePending = pendingTemplateActionIds.has(template.id)
            return (
              <li key={template.id} role="presentation" className="configuration-view__template-item">
                {isEditingTemplate ? (
                  <form
                    className="configuration-view__rename-form"
                    aria-label={`Renommer ${template.name}`}
                    aria-busy={isTemplatePending ? 'true' : undefined}
                    onSubmit={(event) => submitRenameTemplate(event, template.id)}
                  >
                    <input
                      type="text"
                      className="configuration-view__input"
                      aria-label="Nouveau nom de la journée type"
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                      value={editingTemplateName}
                      maxLength={50}
                      onChange={(event) => {
                        editingTemplateGenerationRef.current += 1
                        setEditingTemplateName(event.target.value)
                      }}
                    />
                    <button
                      type="submit"
                      className="configuration-view__submit"
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                    >
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      className="configuration-view__item-action"
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                      onClick={() => {
                        // Annuler ne peut pas interrompre l'écriture déjà en
                        // vol (Review finding "Illusion of Disabled Forms") :
                        // masquer le formulaire pendant qu'elle tourne encore
                        // donnerait l'illusion d'avoir stoppé un renommage qui
                        // s'appliquera quand même.
                        if (isTemplatePending) return
                        cancelRenameTemplate()
                      }}
                    >
                      Annuler
                    </button>
                  </form>
                ) : (
                  <>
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
                    <button
                      type="button"
                      className="configuration-view__item-action"
                      aria-label={`Modifier ${template.name}`}
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                      onClick={() => {
                        if (isTemplatePending) return
                        startRenameTemplate(template)
                      }}
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="configuration-view__item-action"
                      aria-label={`Supprimer ${template.name}`}
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                      onClick={(event) => {
                        if (isTemplatePending) return
                        requestDeleteTemplate(template, event.currentTarget)
                      }}
                    >
                      Supprimer
                    </button>
                  </>
                )}
              </li>
            )
          })}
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
          <h3 className="configuration-view__heading" ref={blocksHeadingRef} tabIndex={-1}>
            Plages horaires — {selectedDayTemplate.name}
          </h3>

          {sortedTimeBlocks.length === 0 && (
            <p className="configuration-view__empty">Aucune plage horaire pour le moment.</p>
          )}

          <ul className="configuration-view__blocks">
            {sortedTimeBlocks.map((block) => {
              const category = categoriesMap[block.categoryId]
              const isEditingBlock = editingBlockId === block.id
              const isBlockPending = pendingBlockActionIds.has(block.id)
              return (
                <li
                  key={block.id}
                  className="configuration-view__block"
                  style={{ backgroundColor: isEditingBlock ? undefined : (category?.color ?? 'var(--color-muted)') }}
                >
                  {isEditingBlock ? (
                    <form
                      className="configuration-view__form configuration-view__form--block"
                      aria-label={`Modifier la plage ${block.startTime} – ${block.endTime}`}
                      aria-busy={isBlockPending ? 'true' : undefined}
                      onSubmit={(event) => submitEditBlock(event, block.id)}
                    >
                      <label className="configuration-view__field">
                        Début
                        <input
                          type="time"
                          value={editingBlockStart}
                          aria-disabled={isBlockPending ? 'true' : undefined}
                          onChange={(event) => {
                            editingBlockGenerationRef.current += 1
                            setEditingBlockStart(event.target.value)
                          }}
                        />
                      </label>
                      <label className="configuration-view__field">
                        Fin
                        <input
                          type="time"
                          value={editingBlockEnd}
                          aria-disabled={isBlockPending ? 'true' : undefined}
                          onChange={(event) => {
                            editingBlockGenerationRef.current += 1
                            setEditingBlockEnd(event.target.value)
                          }}
                        />
                      </label>
                      <label className="configuration-view__field">
                        Catégorie
                        <select
                          value={editingBlockCategoryId}
                          aria-disabled={isBlockPending ? 'true' : undefined}
                          onChange={(event) => {
                            editingBlockGenerationRef.current += 1
                            setEditingBlockCategoryId(event.target.value)
                          }}
                        >
                          <option value="">Choisir…</option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="submit"
                        className="configuration-view__submit"
                        aria-disabled={isBlockPending ? 'true' : undefined}
                      >
                        Enregistrer
                      </button>
                      <button
                        type="button"
                        className="configuration-view__item-action"
                        aria-disabled={isBlockPending ? 'true' : undefined}
                        onClick={() => {
                          // Cf. le formulaire de renommage : annuler ne stoppe
                          // pas une écriture déjà en vol.
                          if (isBlockPending) return
                          cancelEditBlock()
                        }}
                      >
                        Annuler
                      </button>
                    </form>
                  ) : (
                    <>
                      <div className="configuration-view__block-info">
                        <span className="configuration-view__block-time">
                          {block.startTime} – {block.endTime}
                        </span>
                        <span className="configuration-view__block-category">
                          {category?.name ?? 'Sans catégorie'}
                        </span>
                      </div>
                      <div className="configuration-view__block-actions">
                        <button
                          type="button"
                          className="configuration-view__item-action"
                          aria-label={`Modifier la plage ${block.startTime} – ${block.endTime}`}
                          aria-disabled={isBlockPending ? 'true' : undefined}
                          onClick={() => {
                            if (isBlockPending) return
                            startEditBlock(block)
                          }}
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          className="configuration-view__item-action"
                          aria-label={`Supprimer la plage ${block.startTime} – ${block.endTime}`}
                          aria-disabled={isBlockPending ? 'true' : undefined}
                          onClick={(event) => {
                            if (isBlockPending) return
                            requestDeleteBlock(block, event.currentTarget)
                          }}
                        >
                          Supprimer
                        </button>
                      </div>
                    </>
                  )}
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

      <dialog
        ref={deleteDialogRef}
        className="configuration-view__dialog"
        aria-label="Confirmation de suppression"
        onClose={closeDeleteConfirm}
        onCancel={closeDeleteConfirm}
        onClick={(event) => {
          if (event.target === deleteDialogRef.current) closeDeleteConfirm()
        }}
      >
        <p>
          {pendingDelete?.kind === 'template'
            ? `Supprimer la journée type « ${pendingDelete.label} » ? Ses plages horaires ne seront plus utilisables et les tâches en attente qui lui étaient affectées reviendront au Dépôt (l'historique des tâches déjà terminées est conservé). Cette action est irréversible.`
            : `Supprimer la plage horaire ${pendingDelete?.label ?? ''} ? Les tâches en attente qui lui étaient affectées resteront dans leur journée, sans plage horaire (l'historique des tâches déjà terminées est conservé). Cette action est irréversible.`}
        </p>
        <div className="configuration-view__dialog-actions">
          <button type="button" onClick={closeDeleteConfirm}>
            Annuler
          </button>
          <button type="button" className="configuration-view__dialog-confirm" onClick={confirmDelete}>
            Supprimer
          </button>
        </div>
      </dialog>
    </div>
  )
}
