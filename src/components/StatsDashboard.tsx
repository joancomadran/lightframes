import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react'

/** Private maintainer dashboard over Vercel Web Analytics. Spanish only: one reader. */

const KEY_STORAGE = 'lightframes:stats-key'
const RANGES = [7, 30, 90] as const
type Range = (typeof RANGES)[number]

type Row = { name: string; count: number; visitors: number }
type DayPoint = { date: string; count: number; visitors: number }
type Stats = {
  generatedAt: string
  days: Range
  since: string
  until: string
  totals: { pageviews: number; visitors: number } | null
  daily: DayPoint[]
  editorDaily: DayPoint[]
  photoDaily: DayPoint[]
  exportDaily: DayPoint[]
  returningDaily: DayPoint[]
  lists: Record<string, Row[]>
  missing: string[]
  unreadable?: Record<string, string>
}
type Body = { ok: true; stats: Stats; cached: boolean } | { ok: false; error: string }

const SERIES = ['#338ced', '#e76624', '#00a888'] as const

/* ------------------------------------------------------------------ labels */

const TOOL_LABELS: Record<string, string> = {
  adjustments: 'Ajustes',
  color: 'Color',
  effects: 'Efectos',
  tone_curve: 'Curva',
  crop: 'Recorte',
  rotate: 'Girar',
  lens: 'Lente',
  transform: 'Transformar',
  upright: 'Enderezar',
  heal: 'Corregir manchas',
  remove_objects: 'Borrar objetos (IA)',
  liquify: 'Licuar',
  local: 'Máscaras locales',
  subject_mask: 'Máscara de sujeto (IA)',
  background: 'Fondo (IA)',
  lens_blur: 'Desenfoque de lente (IA)',
  presets: 'Preajustes',
  copy_edits: 'Copiar ajustes',
  paste_edits: 'Pegar ajustes',
  batch_apply: 'Aplicar a todas',
  xmp_import: 'Importar XMP',
  lut_import: 'Importar LUT',
  compare: 'Comparar antes/después',
  collage: 'Collage',
  carousel: 'Carrusel',
  panorama: 'Panorámica',
  parallax: '3D / parallax',
  design: 'Texto y diseño',
  upscale: 'Ampliar (IA)',
  denoise: 'Reducir ruido (IA)',
  histogram: 'Histograma',
  drop_open: 'Arrastrar y soltar',
}

const EVENT_LABELS: Record<string, string> = {
  editor_opened: 'Abren el editor',
  photo_loaded: 'Cargan una foto',
  photo_load_failed: 'Foto que no se pudo abrir',
  export_completed: 'Exportan',
  export_failed: 'Exportación fallida',
  collage_export: 'Exportan collage',
  carousel_export: 'Exportan carrusel',
  parallax_exported: 'Exportan 3D',
  returning_visit: 'Visita repetida',
  tool_used: 'Usan una herramienta',
  preset_applied: 'Aplican preajuste',
  free_pack_download: 'Descargan pack gratis',
  survey_shown: 'Encuesta mostrada',
  survey_answered: 'Encuesta respondida',
  survey_dismissed: 'Encuesta cerrada',
  referral_answered: 'Dicen cómo nos conocieron',
  why_answered: 'Dicen por qué eligieron Lightframes',
  cloud_ai_answered: 'Dicen si usarían IA en la nube',
  cloud_plan_answered: 'Eligen un plan Pro de IA en la nube',
  feedback_opened: 'Abren «¿Qué echas en falta?»',
  feedback_sent: 'Envían feedback',
  star_nudge_shown: 'Aviso de estrella mostrado',
  star_nudge_clicked: 'Clic en estrella GitHub',
  star_nudge_donate_clicked: 'Clic en café (tras exportar)',
  support_opened: 'Abren «apoyar» desde anuncio',
  support_donate_clicked: 'Clic en café (anuncio)',
  ads_hidden: 'Ocultan anuncios',
  creator_view: 'Ven la página Creator',
  creator_cta_click: 'Clic hacia Creator',
  creator_reserve_submit: 'Envían reserva Creator',
  creator_reserve_success: 'Reserva Creator hecha',
  install_prompt_shown: 'Aviso de instalar mostrado',
  install_prompt_accepted: 'Aceptan instalar',
  app_installed: 'App instalada',
  launched_standalone: 'Abren la app instalada',
  session_restored: 'Recuperan su sesión',
  ai_feature_started: 'IA lanzada',
  ai_feature_completed: 'IA completada',
  ai_feature_failed: 'IA fallida',
  pro_unlock_clicked: 'Pulsan «Desbloquear Creator»',
  pro_activated: 'Activan una clave de Creator',
}

const LOAD_FAIL_LABELS: Record<string, string> = {
  unsupported: 'Formato no compatible',
  decode_error: 'No se pudo decodificar',
  too_large: 'Demasiado grande / sin memoria',
  unknown: 'Desconocido',
}

const SURVEY_LABELS: Record<string, string> = {
  hobby: 'Sus fotos, por afición',
  pro: 'Trabajo de fotógrafo',
  social: 'Redes o su marca',
  learning: 'Aprendiendo fotografía',
}

const WHY_LABELS: Record<string, string> = {
  free: 'Gratis y sin registro',
  local: 'Las fotos no se suben',
  once: 'Pago único',
  ai: 'IA local',
  presets: 'Presets y LUTs',
  raw: 'Abrir RAW',
}

const CLOUD_AI_LABELS: Record<string, string> = {
  yes: 'Sí, sin problema',
  local_only: 'Solo si funciona en local',
  no: 'No',
}

const CLOUD_PLAN_LABELS: Record<string, string> = {
  none: 'No lo usaría',
  monthly_150: '9,99 €/mes · 150 ediciones',
  monthly_120_byok: '9,99 €/mes · 120 + su clave',
  monthly_300: '19 €/mes · 300 ediciones',
}

const REFERRAL_LABELS: Record<string, string> = {
  google: 'Google',
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  perplexity: 'Perplexity',
  x: 'X (Twitter)',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  reddit: 'Reddit',
  github: 'GitHub',
  friend: 'Recomendación',
  other: 'Otro',
}

const RETURN_LABELS: Record<string, string> = {
  '1': 'Al día siguiente',
  '2-7': 'Entre 2 y 7 días',
  '8-30': 'Entre 8 y 30 días',
  '30+': 'Más de 30 días',
}

const VISIT_LABELS: Record<string, string> = { new: 'Primera vez', returning: 'Vuelven' }

const DEVICE_LABELS: Record<string, string> = { desktop: 'Ordenador', mobile: 'Móvil', tablet: 'Tablet' }

const AI_LABELS: Record<string, string> = {
  remove_objects: 'Borrar objetos',
  cutout: 'Recortar sujeto / fondo',
  upscale: 'Ampliar',
  lens_blur: 'Desenfoque de lente',
  denoise: 'Reducir ruido',
}

const PRO_LABELS: Record<string, string> = {
  size: 'Al pasar de 2048 px',
  batch: 'Al reducir el ruido de un lote',
  strength: 'Al cambiar la intensidad',
  panel: 'Desde el panel de ruido',
  denoiseExport: 'Al exportar sin ruido',
  upscale4: 'Al pedir ampliar ×4',
  upscaleBatch: 'Al ampliar un lote',
  collageLayout: 'Layout de collage',
}

const PRESET_LABELS: Record<string, string> = {
  builtin: 'Incluidos',
  saved: 'Guardados por el usuario',
  imported: 'Importados',
  free_pack: 'Pack gratis',
}

const CREATOR_LABELS: Record<string, string> = {
  export: 'Tras exportar',
  footer: 'Pie de página',
  header: 'Menú superior',
  filmstrip: 'Tarjeta del carrete',
  sidebar: 'Tarjeta de la barra lateral',
  fab: 'Botón flotante del móvil',
  pro: 'Diálogo de Creator del editor',
  direct: 'Directo',
}

const REFERRER_FALLBACK = 'Directo / sin referencia'

/* ---------------------------------------------------------------- helpers */

const nf = new Intl.NumberFormat('es-ES')
const fmt = (n: number) => nf.format(Math.round(n))
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)} %` : '—')

function relabel(rows: Row[] | undefined, labels: Record<string, string>, fallback?: string): Row[] {
  return (rows ?? []).map((row) => ({
    ...row,
    name: row.name === '(none)' && fallback ? fallback : (labels[row.name] ?? (row.name === 'Others' ? 'Otros' : row.name)),
  }))
}

/** File types and formats in capitals, except Vercel's `(none)` bucket. */
function upper(rows: Row[] | undefined): Row[] {
  return (rows ?? []).map((row) => ({ ...row, name: row.name === '(none)' ? row.name : row.name.toUpperCase() }))
}

function eventRow(stats: Stats, name: string): Row {
  return stats.lists.events?.find((row) => row.name === name) ?? { name, count: 0, visitors: 0 }
}

function dayRange(since: string, until: string): string[] {
  const out: string[] = []
  const end = until.slice(0, 10)
  for (let t = Date.parse(since.slice(0, 10)); out.length < 400; t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10)
    if (day > end) break
    out.push(day)
  }
  return out
}

function byDate(points: DayPoint[], field: 'visitors' | 'count'): Map<string, number> {
  return new Map(points.map((point) => [point.date, point[field]]))
}

const shortDate = (day: string) => {
  const [, m, d] = day.split('-')
  return `${Number(d)}/${Number(m)}`
}

/* ----------------------------------------------------------------- charts */

type Series = { label: string; color: string; values: number[] }

function LineChart({ days, series, title }: { days: string[]; series: Series[]; title: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const ref = useRef<SVGSVGElement>(null)
  const box = useRef<HTMLDivElement>(null)
  // Drawn at the box's real width so axis text keeps its size on every screen.
  const [width, setWidth] = useState(720)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const height = width < 520 ? 200 : 260
  const pad = { top: 12, right: 16, bottom: 26, left: 40 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const max = Math.max(1, ...series.flatMap((s) => s.values))
  const step = niceStep(max)
  const top = Math.ceil(max / step) * step
  const x = (i: number) => pad.left + (days.length <= 1 ? innerW / 2 : (i / (days.length - 1)) * innerW)
  const y = (v: number) => pad.top + innerH - (v / top) * innerH
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const labelEvery = Math.max(1, Math.ceil(days.length / Math.max(3, Math.floor(innerW / 70))))
  const showLabel = (i: number) =>
    i % labelEvery === 0 || (i === days.length - 1 && i % labelEvery >= Math.ceil(labelEvery / 2))

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box || days.length === 0) return
    const px = ((event.clientX - box.left) / box.width) * width
    const i = days.length <= 1 ? 0 : Math.round(((px - pad.left) / innerW) * (days.length - 1))
    setHover(Math.max(0, Math.min(days.length - 1, i)))
  }

  return (
    <figure className="stats-chart">
      <div className="stats-legend" aria-hidden="true">
        {series.map((s) => (
          <span key={s.label}>
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="stats-chart__plot" ref={box}>
        <svg
          ref={ref}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={title}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} className="stats-grid" />
              <text x={pad.left - 8} y={y(tick) + 4} textAnchor="end" className="stats-axis">
                {fmt(tick)}
              </text>
            </g>
          ))}
          {days.map((day, i) =>
            showLabel(i) ? (
              <text key={day} x={x(i)} y={height - 6} textAnchor="middle" className="stats-axis">
                {shortDate(day)}
              </text>
            ) : null,
          )}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + innerH} className="stats-cross" />}
          {series.map((s) => (
            <polyline
              key={s.label}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            />
          ))}
          {hover !== null &&
            series.map((s) => (
              <circle key={s.label} cx={x(hover)} cy={y(s.values[hover] ?? 0)} r={4.5} fill={s.color} className="stats-dot" />
            ))}
        </svg>
        {hover !== null && (
          <div
            className="stats-tip"
            style={{ left: `${(x(hover) / width) * 100}%`, transform: hover > days.length / 2 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }}
          >
            <div className="stats-tip__date">{days[hover]}</div>
            {series.map((s) => (
              <div key={s.label} className="stats-tip__row">
                <i style={{ background: s.color }} />
                <strong>{fmt(s.values[hover] ?? 0)}</strong>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <details className="stats-table">
        <summary>Ver tabla</summary>
        <table>
          <thead>
            <tr>
              <th>Día</th>
              {series.map((s) => (
                <th key={s.label}>{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day, i) => (
              <tr key={day}>
                <td>{day}</td>
                {series.map((s) => (
                  <td key={s.label}>{fmt(s.values[i] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

function niceStep(max: number): number {
  const rough = max / 4
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1)))
  const scaled = rough / power
  const nice = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10
  return Math.max(1, nice * power)
}

function BarList({
  rows,
  measure = 'count',
  empty = 'Sin datos en este periodo.',
  limit = 10,
}: {
  rows: Row[]
  measure?: 'count' | 'visitors'
  empty?: string
  limit?: number
}) {
  const shown = rows.filter((row) => row[measure] > 0).slice(0, limit)
  if (shown.length === 0) return <p className="stats-empty">{empty}</p>
  const max = Math.max(...shown.map((row) => row[measure]))
  const total = rows.reduce((sum, row) => sum + row[measure], 0)
  return (
    <ul className="stats-bars">
      {shown.map((row) => (
        <li key={row.name} title={`${row.name}: ${fmt(row[measure])} (${pct(row[measure], total)})`}>
          <span className="stats-bars__label">{row.name}</span>
          <span className="stats-bars__track">
            <span className="stats-bars__fill" style={{ width: `${Math.max(2, (row[measure] / max) * 100)}%` }} />
          </span>
          <span className="stats-bars__value">
            {fmt(row[measure])}
            <small>{pct(row[measure], total)}</small>
          </span>
        </li>
      ))}
    </ul>
  )
}

function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const first = steps[0]?.value ?? 0
  return (
    <ol className="stats-funnel">
      {steps.map((step, i) => (
        <li key={step.label}>
          <span className="stats-funnel__label">{step.label}</span>
          <span className="stats-bars__track">
            <span className="stats-bars__fill" style={{ width: `${first > 0 ? Math.max(2, (step.value / first) * 100) : 0}%` }} />
          </span>
          <span className="stats-bars__value">
            {fmt(step.value)}
            <small>{i === 0 ? '100 %' : `${pct(step.value, steps[i - 1].value)} del paso anterior`}</small>
          </span>
        </li>
      ))}
    </ol>
  )
}

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="stats-kpi">
      <span className="stats-kpi__label">{label}</span>
      <strong className="stats-kpi__value">{value}</strong>
      {note && <span className="stats-kpi__note">{note}</span>}
    </div>
  )
}

function Card({ title, note, children, wide }: { title: string; note?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={wide ? 'stats-card stats-card--wide' : 'stats-card'}>
      <h2>{title}</h2>
      {note && <p className="stats-card__note">{note}</p>}
      {children}
    </section>
  )
}

/* ------------------------------------------------------------------- page */

function readKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? ''
  } catch {
    return ''
  }
}

function storeKey(key: string | null): void {
  try {
    if (key) localStorage.setItem(KEY_STORAGE, key)
    else localStorage.removeItem(KEY_STORAGE)
  } catch {
    // Private mode: the key lasts for this page only.
  }
}

const ERRORS: Record<string, string> = {
  unauthorized: 'Clave incorrecta.',
  rate: 'Demasiados intentos. Espera 10 minutos.',
  unavailable: 'Faltan variables en Vercel: STATS_KEY, VERCEL_ANALYTICS_TOKEN y el id del proyecto.',
  failed: 'Vercel no devolvió datos. Revisa el token, el proyecto y el equipo.',
  invalid: 'Petición no válida.',
  network: 'No hay conexión con el servidor.',
}

export default function StatsDashboard() {
  // client:only, so localStorage is there on the first render.
  const [key, setKey] = useState(readKey)
  const [draft, setDraft] = useState('')
  const [days, setDays] = useState<Range>(30)
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (useKey: string, range: Range) => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`/api/stats?days=${range}`, { headers: { authorization: `Bearer ${useKey}` } })
      const body = (await response.json().catch(() => null)) as Body | null
      if (body?.ok) {
        setStats(body.stats)
        storeKey(useKey)
        return
      }
      const code = body && !body.ok ? body.error : 'failed'
      setError(ERRORS[code] ?? ERRORS.failed)
      if (code === 'unauthorized' || code === 'rate') {
        storeKey(null)
        setKey('')
        setStats(null)
      }
    } catch {
      setError(ERRORS.network)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (key) void load(key, days)
  }, [key, days, load])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = draft.trim()
    if (!value) return
    setDraft('')
    setKey(value)
  }

  const logout = () => {
    storeKey(null)
    setKey('')
    setStats(null)
    setError('')
  }

  if (!key) {
    return (
      <main className="stats stats--login">
        <form className="stats-login" onSubmit={submit}>
          <h1>Estadísticas de Lightframes</h1>
          <label htmlFor="stats-key">Clave</label>
          <input
            id="stats-key"
            type="password"
            autoComplete="current-password"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            autoFocus
          />
          <button type="submit" className="stats-button" disabled={!draft.trim()}>
            Entrar
          </button>
          {error && (
            <p className="stats-error" role="alert">
              {error}
            </p>
          )}
        </form>
      </main>
    )
  }

  return (
    <main className={loading && stats ? 'stats stats--loading' : 'stats'}>
      <header className="stats-header">
        <h1>Estadísticas de Lightframes</h1>
        <div className="stats-controls">
          <div className="stats-range" role="group" aria-label="Periodo">
            {RANGES.map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={days === range}
                className={days === range ? 'is-active' : undefined}
                onClick={() => setDays(range)}
              >
                {range} días
              </button>
            ))}
          </div>
          <button type="button" className="stats-link" onClick={logout}>
            Salir
          </button>
        </div>
      </header>
      {error && (
        <p className="stats-error" role="alert">
          {error}
        </p>
      )}
      {!stats && loading && <p className="stats-empty">Cargando…</p>}
      {stats && <Dashboard stats={stats} />}
    </main>
  )
}

function Dashboard({ stats }: { stats: Stats }) {
  const days = useMemo(() => dayRange(stats.since, stats.until), [stats.since, stats.until])
  const line = (points: DayPoint[], field: 'visitors' | 'count' = 'visitors') => {
    const map = byDate(points, field)
    return days.map((day) => map.get(day) ?? 0)
  }

  const web = stats.totals?.visitors ?? stats.daily.reduce((sum, d) => sum + d.visitors, 0)
  const pageviews = stats.totals?.pageviews ?? stats.daily.reduce((sum, d) => sum + d.count, 0)
  const editor = eventRow(stats, 'editor_opened')
  const photo = eventRow(stats, 'photo_loaded')
  const exported = eventRow(stats, 'export_completed')
  const returning = eventRow(stats, 'returning_visit')
  const visitType = relabel(stats.lists.visitType, VISIT_LABELS)
  const opens = (stats.lists.visitType ?? []).reduce((sum, row) => sum + row.count, 0)
  const back = stats.lists.visitType?.find((row) => row.name === 'returning')?.count ?? 0
  const updated = new Date(stats.generatedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

  const support: Row[] = [
    'feedback_sent',
    'survey_answered',
    'star_nudge_clicked',
    'star_nudge_donate_clicked',
    'support_donate_clicked',
    'ads_hidden',
    'creator_cta_click',
    'creator_reserve_success',
    'pro_unlock_clicked',
    'pro_activated',
    'app_installed',
  ].map((name) => ({ ...eventRow(stats, name), name: EVENT_LABELS[name] ?? name }))

  const problems: Row[] = ['photo_load_failed', 'export_failed', 'ai_feature_failed'].map((name) => ({
    ...eventRow(stats, name),
    name: EVENT_LABELS[name] ?? name,
  }))

  const loadFailed = eventRow(stats, 'photo_load_failed')
  const surveyShown = eventRow(stats, 'survey_shown').count

  return (
    <>
      <p className="stats-meta">
        {days[0]} → {days[days.length - 1]} · actualizado a las {updated}
        {stats.missing.length > 0 && <> · sin datos de: {stats.missing.join(', ')}</>}
      </p>
      {stats.unreadable && Object.keys(stats.unreadable).length > 0 && (
        <p className="stats-meta">
          Formato no reconocido en:{' '}
          {Object.entries(stats.unreadable)
            .map(([id, shape]) => `${id} (${shape || 'vacío'})`)
            .join(' · ')}
        </p>
      )}

      <div className="stats-kpis">
        <Kpi label="Visitantes web" value={fmt(web)} note={`${fmt(pageviews)} páginas vistas`} />
        <Kpi label="Abren el editor" value={fmt(editor.visitors)} note={`${fmt(editor.count)} aperturas`} />
        <Kpi label="Cargan una foto" value={fmt(photo.visitors)} note={`${fmt(photo.count)} fotos`} />
        <Kpi label="Exportan" value={fmt(exported.visitors)} note={`${fmt(exported.count)} exportaciones`} />
        <Kpi label="Vuelven al editor" value={pct(back, opens)} note={`${fmt(returning.count)} visitas repetidas`} />
      </div>

      <div className="stats-grid-cards">
        <Card
          title="Usuarios diarios"
          note="Visitantes únicos por día. Vercel no usa cookies: la misma persona en dos días cuenta dos veces."
          wide
        >
          <LineChart
            title="Usuarios diarios"
            days={days}
            series={[
              { label: 'Visitantes web', color: SERIES[0], values: line(stats.daily) },
              { label: 'Abren el editor', color: SERIES[1], values: line(stats.editorDaily) },
              { label: 'Exportan', color: SERIES[2], values: line(stats.exportDaily) },
            ]}
          />
        </Card>

        <Card title="Embudo" note="Visitantes en el periodo, sumados día a día.">
          <Funnel
            steps={[
              { label: 'Visitan la web', value: web },
              { label: 'Abren el editor', value: editor.visitors },
              { label: 'Cargan una foto', value: photo.visitors },
              { label: 'Exportan', value: exported.visitors },
            ]}
          />
        </Card>

        <Card title="Retención" note="Aperturas del editor de quien ya había venido otro día, y cuánto tardó en volver.">
          <BarList rows={visitType} />
          <h3>Vuelven…</h3>
          <BarList rows={relabel(stats.lists.returning, RETURN_LABELS)} />
        </Card>

        <Card title="Herramientas más usadas" note="Personas-día que usaron cada herramienta al menos una vez." wide>
          <BarList rows={relabel(stats.lists.tools, TOOL_LABELS)} measure="visitors" limit={30} />
        </Card>

        <Card title="De dónde vienen">
          <BarList rows={relabel(stats.lists.referrers, {}, REFERRER_FALLBACK)} measure="visitors" limit={12} />
        </Card>

        <Card title="Páginas más vistas">
          <BarList rows={stats.lists.pages ?? []} limit={15} />
        </Card>

        <Card title="Países">
          <BarList rows={stats.lists.countries ?? []} measure="visitors" limit={12} />
        </Card>

        <Card title="Dispositivo y sistema">
          <BarList rows={relabel(stats.lists.devices, DEVICE_LABELS)} measure="visitors" />
          <h3>Sistema operativo</h3>
          <BarList rows={stats.lists.os ?? []} measure="visitors" limit={8} />
        </Card>

        <Card title="Fotos y exportación">
          <h3>Tipo de archivo abierto</h3>
          <BarList rows={upper(stats.lists.fileTypes)} />
          <h3>Formato exportado</h3>
          <BarList rows={upper(stats.lists.exportFormats)} />
          <h3>Fotos por exportación</h3>
          <BarList rows={stats.lists.batchSizes ?? []} />
        </Card>

        <Card title="IA en el dispositivo" note="Lanzadas cuenta cada vez que alguien la pone en marcha, termine o no.">
          <h3>Lanzadas</h3>
          <BarList rows={relabel(stats.lists.aiStarted, AI_LABELS)} empty="Nada todavía." />
          <h3>Completadas</h3>
          <BarList rows={relabel(stats.lists.ai, AI_LABELS)} />
          <h3>Fallidas</h3>
          <BarList rows={relabel(stats.lists.aiFailed, AI_LABELS)} empty="Ningún fallo." />
          <h3>Preajustes aplicados</h3>
          <BarList rows={relabel(stats.lists.presets, PRESET_LABELS)} />
        </Card>

        <Card title="Para qué lo usan" note={`Encuesta tras exportar: mostrada ${fmt(surveyShown)} veces.`}>
          <BarList rows={relabel(stats.lists.survey, SURVEY_LABELS)} empty="Nadie ha respondido todavía." />
        </Card>

        <Card title="Cómo nos conocieron" note="Misma tarjeta tras exportar, en el paso de «¡Gracias!».">
          <BarList rows={relabel(stats.lists.referral, REFERRAL_LABELS)} limit={14} empty="Nadie ha respondido todavía." />
        </Card>

        <Card title="Por qué eligieron Lightframes" note="Opcional, en el mismo paso de «¡Gracias!».">
          <BarList rows={relabel(stats.lists.why, WHY_LABELS)} empty="Nadie ha respondido todavía." />
        </Card>

        <Card title="IA en la nube" note="Opcional. Nano Banana enviaría la foto a Google.">
          <BarList rows={relabel(stats.lists.cloudAi, CLOUD_AI_LABELS)} empty="Nadie ha respondido todavía." />
        </Card>

        <Card title="Plan Pro de IA en la nube" note="Opcional, en el mismo paso de «¡Gracias!».">
          <BarList rows={relabel(stats.lists.cloudPlan, CLOUD_PLAN_LABELS)} empty="Nadie ha respondido todavía." />
        </Card>

        <Card title="Apoyo y Creator">
          <BarList rows={support} limit={20} empty="Nada todavía." />
          <h3>Clics hacia Creator, por origen</h3>
          <BarList rows={relabel(stats.lists.creator, CREATOR_LABELS)} empty="Nada todavía." />
          <h3>Piden Creator, por límite</h3>
          <BarList rows={relabel(stats.lists.proUnlock, PRO_LABELS)} empty="Nada todavía." />
        </Card>

        <Card
          title="Problemas"
          note={`Fallan ${pct(loadFailed.count, loadFailed.count + photo.count)} de los intentos de abrir una foto. Cada aviso puede agrupar varios archivos de la misma extensión y motivo, así que son avisos, no fotos.`}
        >
          <BarList rows={problems} empty="Ningún error registrado." />
          <h3>Fotos que no se abren, por tipo</h3>
          <BarList rows={upper(stats.lists.loadFailTypes)} empty="Ningún fallo." />
          <h3>Fotos que no se abren, por motivo</h3>
          <BarList rows={relabel(stats.lists.loadFailReasons, LOAD_FAIL_LABELS)} empty="Ningún fallo." />
        </Card>

        <Card title="Todos los eventos" wide>
          <details className="stats-table">
            <summary>Ver tabla</summary>
            <table>
              <thead>
                <tr>
                  <th>Evento</th>
                  <th>Veces</th>
                  <th>Visitantes</th>
                </tr>
              </thead>
              <tbody>
                {(stats.lists.events ?? []).map((row) => (
                  <tr key={row.name}>
                    <td>
                      {EVENT_LABELS[row.name] ?? row.name}
                      {EVENT_LABELS[row.name] && <small> · {row.name}</small>}
                    </td>
                    <td>{fmt(row.count)}</td>
                    <td>{fmt(row.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Card>
      </div>
    </>
  )
}
