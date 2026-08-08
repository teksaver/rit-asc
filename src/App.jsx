import { useEffect, useState } from 'react'
import { ProgressiveInput } from './components/ProgressiveInput'
import { TaskList } from './components/TaskList'
import { ConfigurationView } from './components/ConfigurationView'
import { TodayView } from './components/TodayView'
import { WeekView } from './components/WeekView'
import { db, resetDatabase } from './db'
import { executeCycleJump } from './services/cycleJump'
import './App.css'

const ISO_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function toISODate(date) {
  return ISO_DATE_FORMATTER.format(date)
}

function cx(...classes) {
  return classes.filter(Boolean).join(' ')
}

// Dexie ferme d'elle-même la connexion concurrente qui bloque une upgrade (son
// handler `versionchange` par défaut), donc un `blocked` se résorbe presque
// toujours tout seul en quelques centaines de millisecondes. On laisse ce délai
// à l'auto-réparation avant d'afficher quoi que ce soit, sinon l'écran
// apparaîtrait puis disparaîtrait aussitôt dans le cas courant.
const BLOCKED_NOTICE_DELAY_MS = 1500

function viewFromHash(hash) {
  if (hash === '#/configuration') return 'configuration'
  if (hash === '#/semaine') return 'semaine'
  if (hash === '#/depot') return 'depot'
  if (hash === '#/' || hash === '#' || hash === '') return 'aujourdhui'
  return 'introuvable'
}

function App() {
  const [view, setView] = useState(() => viewFromHash(window.location.hash))
  // 'opening' → 'ready' | 'error' | 'blocked'. Gating the app on an explicit
  // db.open() means a failed open (e.g. an aborted migration) surfaces a recovery
  // screen instead of leaving every useLiveQuery hanging silently on a blank page.
  // 'blocked' couvre le cas voisin où l'upgrade n'échoue pas mais *attend* un
  // autre client qui ne se ferme pas : db.open() ne résout ni ne rejette jamais.
  const [dbState, setDbState] = useState('opening')

  useEffect(() => {
    const handleHashChange = () => setView(viewFromHash(window.location.hash))
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    let cancelled = false
    let dbReady = false
    let lastCycleJumpDateISO = null

    // Sans ce garde-fou, une PWA laissée ouverte au-delà de minuit ne
    // relancerait jamais le saut de cycle : on le rejoue donc à chaque retour
    // au premier plan si la date système a changé depuis la dernière passe.
    const runCycleJumpIfNeeded = () => {
      if (!dbReady || cancelled) return
      const todayISO = toISODate(new Date())
      if (todayISO === lastCycleJumpDateISO) return
      lastCycleJumpDateISO = todayISO
      // Non-bloquant à dessein : l'amnésie bienveillante ne doit jamais retarder
      // l'affichage de l'application, ses résultats se reflètent via useLiveQuery.
      executeCycleJump(db, todayISO)
    }

    // Une upgrade de schéma bloquée par un client gelé (onglet mis en veille,
    // fenêtre PWA suspendue par l'OS) ne rejette jamais : sans ce garde-fou,
    // l'application resterait indéfiniment sur ses états de chargement, sans
    // message ni porte de sortie. Le handler `blocked` de Dexie ne fait, lui,
    // qu'un console.warn.
    let blockedNoticeTimeoutId
    const handleBlocked = () => {
      clearTimeout(blockedNoticeTimeoutId)
      blockedNoticeTimeoutId = setTimeout(() => {
        if (!cancelled) setDbState('blocked')
      }, BLOCKED_NOTICE_DELAY_MS)
    }
    db.on('blocked', handleBlocked)

    db.open()
      .then(() => {
        // Impératif : sans ce clear, un `blocked` résorbé juste avant l'ouverture
        // laisserait son timer repasser l'état à 'blocked' après coup.
        clearTimeout(blockedNoticeTimeoutId)
        if (cancelled) return
        setDbState('ready')
        dbReady = true
        runCycleJumpIfNeeded()
      })
      .catch((err) => {
        clearTimeout(blockedNoticeTimeoutId)
        console.error(err)
        if (!cancelled) setDbState('error')
      })

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') runCycleJumpIfNeeded()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // Filet de sécurité pour l'onglet qui reste au premier plan sans jamais
    // passer par 'visibilitychange' (poste kiosque, écran toujours actif) :
    // on revérifie périodiquement, sans jamais bloquer ni solliciter le réseau.
    const rolloverCheckIntervalId = setInterval(runCycleJumpIfNeeded, 5 * 60 * 1000)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      clearInterval(rolloverCheckIntervalId)
      clearTimeout(blockedNoticeTimeoutId)
      db.on('blocked').unsubscribe(handleBlocked)
    }
  }, [])

  const navigate = (nextView) => {
    const hashByView = {
      depot: '#/depot',
      configuration: '#/configuration',
      semaine: '#/semaine',
      aujourdhui: '#/',
    }
    const nextHash = hashByView[nextView] ?? '#/'
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash
    }
  }

  const titlesByView = {
    aujourdhui: "Aujourd'hui",
    depot: 'Dépôt',
    configuration: 'Configuration',
    semaine: 'Semaine',
    introuvable: 'Page introuvable',
  }

  if (dbState === 'blocked') {
    return (
      <div className="app app--db-error">
        <div className="app__db-error" role="alert">
          <h1 className="app__db-error-title">Une autre fenêtre de RouteIn est ouverte</h1>
          <p className="app__db-error-text">
            La mise à jour de vos données attend que les autres onglets ou fenêtres de RouteIn se
            ferment. Fermez-les, puis rechargez cette page — vos données sont intactes.
          </p>
          <button
            type="button"
            className="app__db-error-button"
            onClick={() => window.location.reload()}
          >
            Recharger
          </button>
        </div>
      </div>
    )
  }

  if (dbState === 'error') {
    return (
      <div className="app app--db-error">
        <div className="app__db-error" role="alert">
          <h1 className="app__db-error-title">Vos données n'ont pas pu être ouvertes</h1>
          <p className="app__db-error-text">
            La base de données locale de votre navigateur n'a pas pu être chargée. Vous pouvez la
            réinitialiser pour repartir sur une base saine.
          </p>
          <p className="app__db-error-text app__db-error-warning">
            Attention : cette action efface les données enregistrées sur cet appareil.
          </p>
          <button type="button" className="app__db-error-button" onClick={resetDatabase}>
            Réinitialiser les données
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="app__header">
        <h1 className="app__title">{titlesByView[view]}</h1>
        <nav
          className="app__nav"
          aria-label="Navigation principale"
          // Depuis que le bandeau défile horizontalement (Story 5.6, App.css),
          // le navigateur n'amène pas toujours de lui-même l'onglet focalisé
          // dans le champ visible : mesuré à 390px sur Chromium, Firefox et
          // WebKit, tabuler jusqu'au dernier onglet le laissait ~46px hors du
          // bandeau, donc un utilisateur au clavier perdait de vue sa cible.
          // `onFocus` de React repose sur `focusin`, qui remonte : un seul
          // gestionnaire sur le bandeau suffit pour les quatre boutons.
          onFocus={(event) => {
            // Optionnel : jsdom n'implémente pas scrollIntoView.
            event.target.scrollIntoView?.({ inline: 'nearest', block: 'nearest' })
          }}
        >
          <button
            type="button"
            className={cx('app__nav-button', view === 'aujourdhui' && 'app__nav-button--active')}
            aria-current={view === 'aujourdhui' ? 'page' : undefined}
            onClick={() => navigate('aujourdhui')}
          >
            Aujourd'hui
          </button>
          <button
            type="button"
            className={cx('app__nav-button', view === 'semaine' && 'app__nav-button--active')}
            aria-current={view === 'semaine' ? 'page' : undefined}
            onClick={() => navigate('semaine')}
          >
            Semaine
          </button>
          <button
            type="button"
            className={cx('app__nav-button', view === 'depot' && 'app__nav-button--active')}
            aria-current={view === 'depot' ? 'page' : undefined}
            onClick={() => navigate('depot')}
          >
            Dépôt
          </button>
          <button
            type="button"
            className={cx('app__nav-button', view === 'configuration' && 'app__nav-button--active')}
            aria-current={view === 'configuration' ? 'page' : undefined}
            onClick={() => navigate('configuration')}
          >
            Configuration
          </button>
        </nav>
      </header>
      <main className="app__main">
        {view === 'aujourdhui' && <TodayView />}
        {view === 'semaine' && <WeekView />}
        {view === 'depot' && (
          <>
            <TaskList />
            <ProgressiveInput />
          </>
        )}
        {view === 'configuration' && <ConfigurationView />}
        {view === 'introuvable' && (
          <div className="app__not-found">
            <p>Cette page n'existe pas.</p>
            <a href="#/">Retour à Aujourd'hui</a>
          </div>
        )}
      </main>
    </div>
  )
}

export default App
