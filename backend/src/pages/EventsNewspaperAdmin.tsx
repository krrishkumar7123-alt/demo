import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Loader2,
  Newspaper,
  RotateCcw,
  Save,
  UploadCloud,
} from 'lucide-react'

interface NewspaperConfig {
  mastheadTitle: string
  topLeftBrand: string
  topLeftCampus: string
  issueLabel: string
  dateLine: string
  autoDate: boolean
  subRibbon: string
  mainHeadline: string
  pastPageLabel: string
  currentPageLabel: string
  emptyCurrentHeading: string
  emptyCurrentBody: string
  archiveLimitMobile: number
  registerLabel: string
  closedLabel: string
  autoArchive: boolean
  graceDays: number
  pastPaperTint: string
  currentPaperTint: string
  grainOpacity: number
  foldOpacity: number
  archiveContrast: number
  archiveBrightness: number
  mastheadFont: 'ultra' | 'old-standard' | 'oswald'
  headlineFont: 'oswald' | 'ultra' | 'old-standard'
  bodyFont: 'old-standard' | 'space-grotesk'
}

const DEFAULT_CONFIG: NewspaperConfig = {
  mastheadTitle: 'THE GENZONE TIMES',
  topLeftBrand: 'GENZONE',
  topLeftCampus: 'VIT BHOPAL',
  issueLabel: 'VOL. 1 · ISSUE 1',
  dateLine: 'NOV 2025',
  autoDate: true,
  subRibbon: 'EVENTS · CULTURE · COMMUNITY',
  mainHeadline: 'GENZONE EVENT WAS A SUCCESS',
  pastPageLabel: 'PAST EVENTS',
  currentPageLabel: 'CURRENT EVENT',
  emptyCurrentHeading: 'NEXT EDITION COMING SOON',
  emptyCurrentBody:
    'Our newsroom is putting the finishing touches on the upcoming campus event. Watch this column for dates, venue, and registration.',
  archiveLimitMobile: 3,
  registerLabel: 'REGISTER NOW',
  closedLabel: 'REGISTRATION CLOSED',
  autoArchive: true,
  graceDays: 0,
  pastPaperTint: '#e9e9e6',
  currentPaperTint: '#f2ebdc',
  grainOpacity: 0.22,
  foldOpacity: 0.28,
  archiveContrast: 1.3,
  archiveBrightness: 0.95,
  mastheadFont: 'ultra',
  headlineFont: 'oswald',
  bodyFont: 'old-standard',
}

function mergeConfig(raw: unknown): NewspaperConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const str = (k: keyof NewspaperConfig, fb: string) =>
    typeof obj[k] === 'string' && (obj[k] as string).trim() ? (obj[k] as string) : fb
  const num = (k: keyof NewspaperConfig, fb: number, min: number, max: number) => {
    const v = Number(obj[k])
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb
  }
  const bool = (k: keyof NewspaperConfig, fb: boolean) =>
    typeof obj[k] === 'boolean' ? (obj[k] as boolean) : fb

  return {
    mastheadTitle: str('mastheadTitle', DEFAULT_CONFIG.mastheadTitle),
    topLeftBrand: str('topLeftBrand', DEFAULT_CONFIG.topLeftBrand),
    topLeftCampus: str('topLeftCampus', DEFAULT_CONFIG.topLeftCampus),
    issueLabel: str('issueLabel', DEFAULT_CONFIG.issueLabel),
    dateLine: str('dateLine', DEFAULT_CONFIG.dateLine),
    autoDate: bool('autoDate', DEFAULT_CONFIG.autoDate),
    subRibbon: str('subRibbon', DEFAULT_CONFIG.subRibbon),
    mainHeadline: str('mainHeadline', DEFAULT_CONFIG.mainHeadline),
    pastPageLabel: str('pastPageLabel', DEFAULT_CONFIG.pastPageLabel),
    currentPageLabel: str('currentPageLabel', DEFAULT_CONFIG.currentPageLabel),
    emptyCurrentHeading: str('emptyCurrentHeading', DEFAULT_CONFIG.emptyCurrentHeading),
    emptyCurrentBody: str('emptyCurrentBody', DEFAULT_CONFIG.emptyCurrentBody),
    archiveLimitMobile: Math.round(
      num('archiveLimitMobile', DEFAULT_CONFIG.archiveLimitMobile, 1, 12),
    ),
    registerLabel: str('registerLabel', DEFAULT_CONFIG.registerLabel),
    closedLabel: str('closedLabel', DEFAULT_CONFIG.closedLabel),
    autoArchive: bool('autoArchive', DEFAULT_CONFIG.autoArchive),
    graceDays: Math.round(num('graceDays', DEFAULT_CONFIG.graceDays, 0, 14)),
    pastPaperTint: str('pastPaperTint', DEFAULT_CONFIG.pastPaperTint),
    currentPaperTint: str('currentPaperTint', DEFAULT_CONFIG.currentPaperTint),
    grainOpacity: num('grainOpacity', DEFAULT_CONFIG.grainOpacity, 0, 0.5),
    foldOpacity: num('foldOpacity', DEFAULT_CONFIG.foldOpacity, 0, 0.6),
    archiveContrast: num('archiveContrast', DEFAULT_CONFIG.archiveContrast, 1, 1.8),
    archiveBrightness: num('archiveBrightness', DEFAULT_CONFIG.archiveBrightness, 0.7, 1.2),
    mastheadFont:
      obj.mastheadFont === 'old-standard' || obj.mastheadFont === 'oswald'
        ? obj.mastheadFont
        : 'ultra',
    headlineFont:
      obj.headlineFont === 'ultra' || obj.headlineFont === 'old-standard'
        ? obj.headlineFont
        : 'oswald',
    bodyFont: obj.bodyFont === 'space-grotesk' ? 'space-grotesk' : 'old-standard',
  }
}

function fontFamilyFor(key: string): string {
  if (key === 'ultra') return "'Ultra', Georgia, serif"
  if (key === 'oswald') return "'Oswald', 'Arial Narrow', sans-serif"
  if (key === 'space-grotesk') return "'Space Grotesk', system-ui, sans-serif"
  return "'Old Standard TT', Georgia, 'Times New Roman', serif"
}

function isNeutralHex(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return true
  const r = parseInt(m[1].slice(0, 2), 16)
  const g = parseInt(m[1].slice(2, 4), 16)
  const b = parseInt(m[1].slice(4, 6), 16)
  return Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b)) <= 6
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /does not exist|could not find the table/i.test(err.message ?? '')
  )
}

const inputCls =
  'w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan transition-colors'
const labelCls = 'block font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1'

function RangeRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (val: number) => void
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-cyan tabular-nums">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-cyan cursor-pointer"
      />
    </div>
  )
}

export default function EventsNewspaperAdmin() {
  const [config, setConfig] = useState<NewspaperConfig>(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)
  const [hasDraft, setHasDraft] = useState(false)
  const [missingSql, setMissingSql] = useState(false)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [latestPastTitle, setLatestPastTitle] = useState('MIDNIGHT JAM')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const [cfgRes, evRes] = await Promise.all([
          supabase.from('site_config').select('*').eq('key', 'events.newspaper'),
          supabase
            .from('events')
            .select('title, event_date, is_published')
            .eq('is_published', true)
            .order('event_date', { ascending: false, nullsFirst: false })
            .limit(5),
        ])

        if (!active) return
        if (cfgRes.error) {
          setMissingSql(isMissingTableError(cfgRes.error))
        } else if (Array.isArray(cfgRes.data) && cfgRes.data.length > 0) {
          const draftRow = cfgRes.data.find((r) => r.status === 'draft')
          const pubRow = cfgRes.data.find((r) => r.status === 'published')
          if (draftRow?.value) {
            setConfig(mergeConfig(draftRow.value))
            setHasDraft(true)
          } else if (pubRow?.value) {
            setConfig(mergeConfig(pubRow.value))
            setHasDraft(false)
          }
        }

        if (!evRes.error && Array.isArray(evRes.data) && evRes.data[0]?.title) {
          setLatestPastTitle(String(evRes.data[0].title).toUpperCase())
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  function set<K extends keyof NewspaperConfig>(key: K, val: NewspaperConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: val }))
  }

  async function handleSaveDraft() {
    setSaving(true)
    try {
      const { error } = await supabase.from('site_config').upsert(
        {
          key: 'events.newspaper',
          status: 'draft',
          value: config,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key,status' },
      )
      if (error) {
        if (isMissingTableError(error)) setMissingSql(true)
        throw error
      }
      setHasDraft(true)
      toast.success('Newspaper settings saved as draft.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save draft.')
    } finally {
      setSaving(false)
    }
  }

  async function handlePublish() {
    setPublishing(true)
    try {
      const { error } = await supabase.from('site_config').upsert(
        {
          key: 'events.newspaper',
          status: 'published',
          value: config,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key,status' },
      )
      if (error) {
        if (isMissingTableError(error)) setMissingSql(true)
        throw error
      }
      await supabase
        .from('site_config')
        .delete()
        .eq('key', 'events.newspaper')
        .eq('status', 'draft')
      setHasDraft(false)
      toast.success('The GenZone Times published live!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to publish.')
    } finally {
      setPublishing(false)
    }
  }

  function handleReset() {
    setConfig(DEFAULT_CONFIG)
    toast.info('Reset to defaults (click Save Draft or Publish to persist).')
  }

  const previewDate = useMemo(() => {
    if (!config.autoDate) return config.dateLine || 'NOV 2025'
    return new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase()
  }, [config.autoDate, config.dateLine])

  const previewHeadline = config.mainHeadline
    .replace(/\{event\}/gi, latestPastTitle)
    .toUpperCase()

  const pastTintWarning = !isNeutralHex(config.pastPaperTint)

  if (loading) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="py-20 flex justify-center text-muted-foreground">
          <Loader2 size={24} className="animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:text-cyan mb-2"
          >
            <ArrowLeft size={13} /> Events
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
              <Newspaper size={26} className="text-cyan" />
              The GenZone Times
            </h1>
            {hasDraft && (
              <span className="font-mono text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full border border-yellow/45 bg-yellow/10 text-yellow">
                Draft Changes
              </span>
            )}
          </div>
          <p className="font-mono text-xs text-muted-foreground mt-1">
            Configure masthead, headline, archive automation, paper styling, and typography.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 font-mono text-xs text-muted-foreground hover:text-white"
          >
            <Calendar size={14} /> Manage Events
          </Link>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 font-mono text-xs text-muted-foreground hover:text-white"
          >
            <RotateCcw size={14} /> Reset
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={saving || publishing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-yellow/45 bg-yellow/10 px-4 py-2 font-mono text-xs text-yellow hover:bg-yellow/20 disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save Draft
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving || publishing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan/45 bg-cyan/15 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-50"
          >
            {publishing ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
            Publish Live
          </button>
        </div>
      </div>

      {missingSql && (
        <div className="rounded-2xl border border-yellow/45 bg-yellow/10 p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-yellow shrink-0 mt-0.5" />
          <div className="font-mono text-xs text-yellow/95 leading-relaxed">
            <strong>
              <code className="text-white">site_config</code> missing on this Supabase project.
            </strong>{' '}
            Run{' '}
            <code className="px-1.5 py-0.5 rounded bg-black/40 text-white">
              database/20_events_newspaper.sql
            </code>{' '}
            in the TEST Supabase SQL Editor (<code className="text-white">foifnuwpshspbomopgfy</code>),
            then refresh.
          </div>
        </div>
      )}

      {/* Main Split: Form Left / Sticky Live Mini-Preview Right */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_430px] gap-6 items-start">
        <div className="space-y-5">
          {/* Masthead & Banner Headline */}
          <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
            <h2 className="font-mono text-xs font-bold text-cyan uppercase tracking-wider border-b border-border/60 pb-2">
              Masthead &amp; Banner Headline
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelCls}>Masthead Title</label>
                <input
                  value={config.mastheadTitle}
                  onChange={(e) => set('mastheadTitle', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Top-Left Brand</label>
                <input
                  value={config.topLeftBrand}
                  onChange={(e) => set('topLeftBrand', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Top-Left Campus</label>
                <input
                  value={config.topLeftCampus}
                  onChange={(e) => set('topLeftCampus', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Issue Label</label>
                <input
                  value={config.issueLabel}
                  onChange={(e) => set('issueLabel', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Tagline Ribbon</label>
                <input
                  value={config.subRibbon}
                  onChange={(e) => set('subRibbon', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5">
                <div>
                  <p className="font-mono text-xs text-white">Auto Dateline</p>
                  <p className="font-mono text-[10px] text-muted-foreground">Use current month/year</p>
                </div>
                <button
                  type="button"
                  onClick={() => set('autoDate', !config.autoDate)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.autoDate ? 'bg-cyan' : 'bg-border'}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${config.autoDate ? 'translate-x-6' : 'translate-x-1'}`}
                  />
                </button>
              </div>
              <div>
                <label className={labelCls}>Manual Date Line</label>
                <input
                  value={config.dateLine}
                  disabled={config.autoDate}
                  onChange={(e) => set('dateLine', e.target.value)}
                  placeholder="NOV 2025"
                  className={`${inputCls} disabled:opacity-45`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelCls}>
                  Main Banner Headline{' '}
                  <span className="text-muted-foreground/70 lowercase">(supports &#123;event&#125;)</span>
                </label>
                <input
                  value={config.mainHeadline}
                  onChange={(e) => set('mainHeadline', e.target.value)}
                  placeholder="GENZONE EVENT WAS A SUCCESS"
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* Page Labels, Buttons & Empty State */}
          <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
            <h2 className="font-mono text-xs font-bold text-cyan uppercase tracking-wider border-b border-border/60 pb-2">
              Page Headers, Buttons &amp; Empty State
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Left Page Label (B&amp;W)</label>
                <input
                  value={config.pastPageLabel}
                  onChange={(e) => set('pastPageLabel', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Right Page Label (Colour)</label>
                <input
                  value={config.currentPageLabel}
                  onChange={(e) => set('currentPageLabel', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Default Register Label</label>
                <input
                  value={config.registerLabel}
                  onChange={(e) => set('registerLabel', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Default Closed Label</label>
                <input
                  value={config.closedLabel}
                  onChange={(e) => set('closedLabel', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelCls}>Empty Current Event Heading</label>
                <input
                  value={config.emptyCurrentHeading}
                  onChange={(e) => set('emptyCurrentHeading', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Empty Current Event Body</label>
                <textarea
                  rows={2}
                  value={config.emptyCurrentBody}
                  onChange={(e) => set('emptyCurrentBody', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* Archive Rules */}
          <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
            <h2 className="font-mono text-xs font-bold text-cyan uppercase tracking-wider border-b border-border/60 pb-2">
              Archive Rules
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5">
                <div>
                  <p className="font-mono text-xs text-white">Auto-Archive</p>
                  <p className="font-mono text-[10px] text-muted-foreground">Past dates move left</p>
                </div>
                <button
                  type="button"
                  onClick={() => set('autoArchive', !config.autoArchive)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.autoArchive ? 'bg-cyan' : 'bg-border'}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${config.autoArchive ? 'translate-x-6' : 'translate-x-1'}`}
                  />
                </button>
              </div>

              <RangeRow
                label="Grace Days"
                value={config.graceDays}
                min={0}
                max={14}
                step={1}
                onChange={(v) => set('graceDays', v)}
              />

              <RangeRow
                label="Mobile Archive Cap"
                value={config.archiveLimitMobile}
                min={1}
                max={12}
                step={1}
                onChange={(v) => set('archiveLimitMobile', v)}
              />
            </div>

            <p className="font-mono text-[11px] text-muted-foreground leading-relaxed">
              Undated events (no event date) never auto-become Current — they sit at the end of the
              Past Archive with no dateline unless pinned to <code className="text-white">current</code>{' '}
              inside the event editor.
            </p>
          </section>

          {/* Paper Styling & Typography */}
          <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
            <h2 className="font-mono text-xs font-bold text-cyan uppercase tracking-wider border-b border-border/60 pb-2">
              Paper, Texture &amp; Typography
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Past Page Paper Tint (B&amp;W)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={config.pastPaperTint}
                    onChange={(e) => set('pastPaperTint', e.target.value)}
                    className="h-9 w-11 rounded border border-border bg-background cursor-pointer"
                  />
                  <input
                    value={config.pastPaperTint}
                    onChange={(e) => set('pastPaperTint', e.target.value)}
                    className={inputCls}
                  />
                </div>
                {pastTintWarning && (
                  <p className="font-mono text-[10px] text-yellow mt-1">
                    Tip: keep R=G=B (e.g. #e9e9e6) so the Past page stays strictly monochrome.
                  </p>
                )}
              </div>

              <div>
                <label className={labelCls}>Current Page Paper Tint (Warm)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={config.currentPaperTint}
                    onChange={(e) => set('currentPaperTint', e.target.value)}
                    className="h-9 w-11 rounded border border-border bg-background cursor-pointer"
                  />
                  <input
                    value={config.currentPaperTint}
                    onChange={(e) => set('currentPaperTint', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <RangeRow
                label="Grain Opacity"
                value={config.grainOpacity}
                min={0}
                max={0.5}
                step={0.02}
                onChange={(v) => set('grainOpacity', v)}
              />
              <RangeRow
                label="Fold Crease Opacity"
                value={config.foldOpacity}
                min={0}
                max={0.6}
                step={0.02}
                onChange={(v) => set('foldOpacity', v)}
              />
              <RangeRow
                label="Archive Photo Contrast"
                value={config.archiveContrast}
                min={1}
                max={1.8}
                step={0.05}
                onChange={(v) => set('archiveContrast', v)}
              />
              <RangeRow
                label="Archive Photo Brightness"
                value={config.archiveBrightness}
                min={0.7}
                max={1.2}
                step={0.05}
                onChange={(v) => set('archiveBrightness', v)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <label className={labelCls}>Masthead Font</label>
                <select
                  value={config.mastheadFont}
                  onChange={(e) =>
                    set('mastheadFont', e.target.value as NewspaperConfig['mastheadFont'])
                  }
                  className={inputCls}
                >
                  <option value="ultra">Ultra (Heavy Serif)</option>
                  <option value="oswald">Oswald (Condensed)</option>
                  <option value="old-standard">Old Standard TT</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Headline Font</label>
                <select
                  value={config.headlineFont}
                  onChange={(e) =>
                    set('headlineFont', e.target.value as NewspaperConfig['headlineFont'])
                  }
                  className={inputCls}
                >
                  <option value="oswald">Oswald (Condensed)</option>
                  <option value="ultra">Ultra (Heavy Serif)</option>
                  <option value="old-standard">Old Standard TT</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Body Font</label>
                <select
                  value={config.bodyFont}
                  onChange={(e) => set('bodyFont', e.target.value as NewspaperConfig['bodyFont'])}
                  className={inputCls}
                >
                  <option value="old-standard">Old Standard TT (Serif)</option>
                  <option value="space-grotesk">Space Grotesk (Sans)</option>
                </select>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Live Mini-Preview */}
        <aside className="xl:sticky xl:top-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-widest text-cyan">
              Live Broadsheet Preview
            </span>
            <span className="font-mono text-[10px] text-muted-foreground">Scaled view</span>
          </div>

          <div
            className="relative overflow-hidden border-2 border-[#161616] p-3 text-[#111111] shadow-2xl"
            style={{ backgroundColor: '#ebe3d3' }}
          >
            {/* Simulated fold crease */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                opacity: config.foldOpacity,
                background:
                  'linear-gradient(to right, transparent 48%, rgba(0,0,0,0.28) 49.8%, rgba(255,255,255,0.45) 50.2%, transparent 52%)',
              }}
            />

            <div className="relative space-y-2">
              <div className="flex items-center justify-between border-y border-[#161616] py-0.5 text-[8px] font-bold uppercase tracking-wider">
                <span>
                  {config.topLeftBrand} · {config.topLeftCampus}
                </span>
                <span>
                  {config.issueLabel} · {previewDate}
                </span>
              </div>

              <p
                className="text-center text-lg leading-none uppercase"
                style={{ fontFamily: fontFamilyFor(config.mastheadFont) }}
              >
                {config.mastheadTitle}
              </p>

              <p className="border-y border-[#161616] py-0.5 text-center text-[7px] font-bold uppercase tracking-[0.2em]">
                {config.subRibbon}
              </p>

              <p
                className="text-center text-sm font-bold uppercase leading-tight"
                style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
              >
                {previewHeadline}
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                {/* Left B&W miniature page */}
                <div
                  className="border border-[#161616] p-1.5 space-y-1.5"
                  style={{
                    backgroundColor: config.pastPaperTint,
                    fontFamily: fontFamilyFor(config.bodyFont),
                  }}
                >
                  <div className="bg-[#141414] py-0.5 text-center text-[7px] font-bold uppercase tracking-widest text-[#efefef]">
                    {config.pastPageLabel}
                  </div>
                  <div
                    className="h-16 w-full border border-[#222] bg-gradient-to-br from-[#333] via-[#999] to-[#111]"
                    style={{
                      filter: `grayscale(1) contrast(${config.archiveContrast}) brightness(${config.archiveBrightness})`,
                    }}
                  />
                  <p
                    className="text-[10px] font-bold uppercase leading-tight"
                    style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
                  >
                    {latestPastTitle}
                  </p>
                  <p className="text-[7px] leading-snug text-[#262626]">
                    Archive stories appear in strict black &amp; white print.
                  </p>
                </div>

                {/* Right full-colour miniature page */}
                <div
                  className="border border-[#161616] p-1.5 space-y-1.5"
                  style={{
                    backgroundColor: config.currentPaperTint,
                    fontFamily: fontFamilyFor(config.bodyFont),
                  }}
                >
                  <div className="bg-[#141414] py-0.5 text-center text-[7px] font-bold uppercase tracking-widest text-[#f5f0e6]">
                    {config.currentPageLabel}
                  </div>
                  <div className="h-16 w-full border border-[#222] bg-gradient-to-br from-[#ff168a] via-[#7c3aed] to-[#00d9ff]" />
                  <p
                    className="text-[10px] font-bold uppercase leading-tight"
                    style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
                  >
                    Upcoming Edition
                  </p>
                  <span className="block rounded-full bg-[#141210] py-1 text-center text-[7px] font-bold uppercase tracking-wider text-[#f9f5eb]">
                    {config.registerLabel} →
                  </span>
                </div>
              </div>
            </div>
          </div>

          <p className="font-mono text-[10px] text-muted-foreground leading-relaxed">
            Grain overlay opacity: <strong className="text-white">{config.grainOpacity}</strong>.
            Public site falls back to built-in defaults safely if{' '}
            <code className="text-white">events.newspaper</code> is not yet saved.
          </p>
        </aside>
      </div>
    </div>
  )
}
