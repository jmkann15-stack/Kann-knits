import { useCachedLiveQuery } from '../lib/useCached'
import { Link, useSearchParams } from 'react-router-dom'
import { db, type Counter, type Project, type ProjectStatus } from '../db'
import { STATUS_LABEL, progressOf } from '../lib/projects'
import { EmptyState, PageHeader, StitchProgress } from '../components/ui'
import { GridIcon, HandKnitsMark, PlusIcon, YarnBallArt, YarnIcon } from '../components/Icons'
import { FileImage } from '../components/FileImage'
import { InstallBanner } from './Tabs'
import { BackupReminder } from './Backup'

const FILTERS: ProjectStatus[] = ['in_progress', 'planned', 'finished']

const EMPTY_FILTER_TEXT: Record<ProjectStatus, string> = {
  in_progress: 'Nothing on the needles right now. Start a planned project, or tap + for a new one.',
  planned: 'No plans yet. Tap + to jot down your next idea.',
  finished: 'Finished pieces will show up here (and in Made with Love).',
}

/** The photo to show on a card: chosen cover, else the newest progress photo. */
export function useCoverId(p: Project) {
  return useCachedLiveQuery(`cover:${p.id}`, async () => {
    if (p.coverFileId) return p.coverFileId
    const photos = await db.files.where('[ownerType+ownerId]').equals(['project', p.id]).toArray()
    photos.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    return photos[0]?.id ?? null
  }, [p.id, p.coverFileId, p.updatedAt])
}

export function StatusPill({ status }: { status: ProjectStatus }) {
  const cls = {
    planned: 'bg-heather-soft text-heather',
    in_progress: 'bg-rose-soft text-rose-dark',
    finished: 'bg-[#e5ede2] text-sage',
  }[status]
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-bold ${cls}`}>{STATUS_LABEL[status]}</span>
  )
}

const metaLine = (p: Project) => [p.type, p.madeFor && `for ${p.madeFor}`].filter(Boolean).join(' · ') || p.craft

function Cover({ p, className, art }: { p: Project; className: string; art: number }) {
  const coverId = useCoverId(p)
  return (
    <div className={`overflow-hidden bg-rose-soft ${className}`}>
      {coverId ? (
        <FileImage fileId={coverId} className="h-full w-full" />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <YarnBallArt size={art} />
        </div>
      )}
    </div>
  )
}

/** The one project she's actually knitting right now: big count, one tap to the counter. */
function OnTheNeedles({ p, mainCounter }: { p: Project; mainCounter?: Counter }) {
  const progress = progressOf(p, mainCounter)
  const rows = mainCounter?.count ?? 0
  const total = p.progressMode === 'rows' && p.rowsTotal > 0 ? p.rowsTotal : 0
  return (
    <section className="px-5 pt-4" aria-label="On the needles">
      <div className="overflow-hidden rounded-3xl border border-line bg-paper shadow-[0_8px_24px_rgba(61,48,48,0.06)]">
        <Link to={`/projects/${p.id}`} className="block transition-colors active:bg-oat">
          <Cover p={p} className="h-40 w-full" art={96} />
          <div className="px-5 pt-4">
            <p className="text-sm font-semibold text-rose-dark">On the needles</p>
            <h2 className="mt-1 line-clamp-2 text-2xl leading-tight font-semibold break-words">
              {p.name || 'Untitled project'}
            </h2>
            <p className="mt-1 truncate text-ink-soft">{metaLine(p)}</p>
          </div>
        </Link>
        <div className="px-5 pt-4 pb-5">
          <div className="flex items-baseline gap-2">
            {rows > 0 ? (
              <>
                <span className="font-serif text-5xl leading-none font-semibold tabular-nums">{rows}</span>
                <span className="text-lg text-ink-soft">{total ? `of ${total} rows` : rows === 1 ? 'row' : 'rows'}</span>
              </>
            ) : (
              <span className="text-lg text-ink-soft">No rows counted yet</span>
            )}
            {progress !== null && (
              <span className="ml-auto text-ink-soft tabular-nums">{Math.round(progress * 100)}%</span>
            )}
          </div>
          {progress !== null && <StitchProgress value={progress} stitches={14} className="mt-4" />}
          <Link
            to={`/projects/${p.id}/counter`}
            className="mt-5 flex min-h-14 items-center justify-center rounded-2xl bg-rose text-lg font-semibold text-white transition-[background-color,transform] active:scale-[0.98] active:bg-rose-dark"
          >
            Count rows
          </Link>
        </div>
      </div>
    </section>
  )
}

function ProjectRow({ p, mainCounter }: { p: Project; mainCounter?: Counter }) {
  const progress = progressOf(p, mainCounter)
  return (
    <Link
      to={`/projects/${p.id}`}
      className="flex items-center gap-4 rounded-2xl border border-line bg-paper p-3 transition-colors active:bg-oat"
    >
      <Cover p={p} className="h-18 w-18 shrink-0 rounded-xl" art={48} />
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 text-lg leading-tight font-semibold break-words">{p.name || 'Untitled project'}</h3>
        <p className="truncate text-ink-soft">{metaLine(p)}</p>
        {progress !== null && p.status !== 'finished' && (
          <div className="mt-2 flex items-center gap-3">
            <StitchProgress value={progress} stitches={10} className="flex-1" />
            <span className="w-10 shrink-0 text-right text-sm text-ink-soft tabular-nums">{Math.round(progress * 100)}%</span>
          </div>
        )}
      </div>
    </Link>
  )
}

export function ProjectsScreen() {
  const [params, setParams] = useSearchParams()
  const filter = (FILTERS.includes(params.get('f') as ProjectStatus) ? params.get('f') : 'in_progress') as ProjectStatus

  const data = useCachedLiveQuery('projects-list', async () => {
    const [projects, counters] = await Promise.all([db.projects.toArray(), db.counters.toArray()])
    const main = new Map<string, Counter>()
    // When she last touched a project: an edit, or a tap on any of its counters.
    const worked = new Map<string, number>()
    for (const c of counters) {
      const cur = main.get(c.projectId)
      if (!cur || c.order < cur.order) main.set(c.projectId, c)
      worked.set(c.projectId, Math.max(worked.get(c.projectId) ?? 0, c.updatedAt))
    }
    for (const p of projects) worked.set(p.id, Math.max(worked.get(p.id) ?? 0, p.updatedAt))
    return { projects, main, worked }
  }, [])

  const all = data?.projects ?? []
  const counts = Object.fromEntries(FILTERS.map((f) => [f, all.filter((p) => p.status === f).length])) as Record<
    ProjectStatus,
    number
  >
  const shown = all
    .filter((p) => p.status === filter)
    .sort((a, b) =>
      filter === 'finished'
        ? (b.finishDate ?? '').localeCompare(a.finishDate ?? '') || b.updatedAt - a.updatedAt
        : (data?.worked.get(b.id) ?? 0) - (data?.worked.get(a.id) ?? 0),
    )
  // The most recently worked project gets the big card; the rest are a quiet list.
  const featured = filter === 'in_progress' ? shown[0] : undefined
  const rest = featured ? shown.slice(1) : shown

  return (
    <>
      <PageHeader
        title="Projects"
        eyebrow={<HandKnitsMark size={26} className="-mb-0.5 text-lg" />}
        action={
          <Link
            to="/designs"
            className="-mr-2 mb-1 flex min-h-12 shrink-0 items-center gap-2 rounded-xl px-3 font-semibold text-rose-dark transition-colors active:bg-rose-soft"
          >
            <GridIcon size={20} />
            Designs
          </Link>
        }
      />
      <InstallBanner />
      <BackupReminder />

      {!data ? null : all.length === 0 ? (
        <EmptyState art={<YarnIcon size={56} strokeWidth={1.4} />} title="No projects yet">
          Tap <b className="text-rose">+</b> to start your first one. Your patterns, yarn and row counts will all live
          here.
          <Link
            to="/settings/backup"
            className="mt-6 flex min-h-12 items-center justify-center text-base font-semibold text-heather underline"
          >
            Moving from another phone? Restore a backup
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="px-5 pt-4">
            <div className="flex rounded-2xl bg-oat p-1" role="tablist">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setParams(f === 'in_progress' ? {} : { f }, { replace: true })}
                  className={`min-h-11 flex-1 rounded-xl px-2 text-[15px] font-semibold whitespace-nowrap transition-colors ${
                    filter === f ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-ink-soft'
                  }`}
                >
                  {STATUS_LABEL[f]}
                  <span className="ml-1.5 font-normal text-ink-soft tabular-nums">{counts[f]}</span>
                </button>
              ))}
            </div>
          </div>

          {featured && <OnTheNeedles p={featured} mainCounter={data.main.get(featured.id)} />}

          <div className="px-5 pt-6 pb-28">
            {featured && rest.length > 0 && <h2 className="mb-3 px-1 text-lg font-semibold text-ink-soft">Also on the needles</h2>}
            <div className="space-y-3">
              {rest.map((p) => (
                <ProjectRow key={p.id} p={p} mainCounter={data.main.get(p.id)} />
              ))}
            </div>
            {shown.length === 0 && (
              <p className="px-4 pt-6 text-center text-lg leading-relaxed text-ink-soft">{EMPTY_FILTER_TEXT[filter]}</p>
            )}
          </div>
        </>
      )}

      <Link
        to={`/projects/new${filter !== 'in_progress' ? `?status=${filter}` : ''}`}
        aria-label="New project"
        className="fixed right-5 z-20 flex h-16 w-16 items-center justify-center rounded-full bg-rose text-white shadow-[0_8px_24px_rgba(0,0,0,0.14)] transition-[background-color,transform] active:scale-[0.97] active:bg-rose-dark"
        style={{ bottom: 'calc(5.25rem + env(safe-area-inset-bottom))' }}
      >
        <PlusIcon size={32} strokeWidth={2.2} />
      </Link>
    </>
  )
}
