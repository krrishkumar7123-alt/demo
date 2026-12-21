import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import {
  Save,
  RotateCcw,
  UploadCloud,
  CheckCircle2,
  FileEdit,
} from 'lucide-react'

interface TextEntry {
  group: string
  key: string
  shortKey: string
  defaultText: string
}

const TEXT_ENTRIES: TextEntry[] = [
  {
    group: 'HERO',
    key: 'text.hero.line1',
    shortKey: 'hero.line1',
    defaultText: 'NOT ANOTHER',
  },
  {
    group: 'HERO',
    key: 'text.hero.line2',
    shortKey: 'hero.line2',
    defaultText: 'CLUB. THIS IS',
  },
  {
    group: 'HERO',
    key: 'text.hero.line3',
    shortKey: 'hero.line3',
    defaultText: 'GENZONE.',
  },
  {
    group: 'HERO',
    key: 'text.hero.subtitle',
    shortKey: 'hero.subtitle',
    defaultText: 'Where creativity gets louder, ideas get bolder, and possibilities have no limits.',
  },
]

const HERO_TEXT_KEYS = TEXT_ENTRIES.map((e) => e.key)

export default function TextTypography() {
  const [values, setValues] = useState<Record<string, string>>({})
  const [publishedValues, setPublishedValues] = useState<Record<string, string>>({})
  const [draftKeys, setDraftKeys] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [publishingAll, setPublishingAll] = useState(false)

  useEffect(() => {
    fetchTexts()
  }, [])

  async function fetchTexts() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('site_config')
        .select('key, status, value')
        .in('key', HERO_TEXT_KEYS)

      if (error) throw error

      const valMap: Record<string, string> = {}
      const pubMap: Record<string, string> = {}
      const drafts = new Set<string>()

      TEXT_ENTRIES.forEach((e) => {
        valMap[e.key] = e.defaultText
        pubMap[e.key] = e.defaultText
      })

      if (data) {
        data.forEach((row) => {
          const textVal = row.value?.text
          if (typeof textVal === 'string') {
            if (row.status === 'published') {
              pubMap[row.key] = textVal
              valMap[row.key] = textVal
            } else if (row.status === 'draft') {
              valMap[row.key] = textVal
              drafts.add(row.key)
            }
          }
        })
      }

      setValues(valMap)
      setPublishedValues(pubMap)
      setDraftKeys(drafts)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      console.warn('Error fetching hero text overrides from site_config:', msg)
      const defaults: Record<string, string> = {}
      TEXT_ENTRIES.forEach((e) => {
        defaults[e.key] = e.defaultText
      })
      setValues(defaults)
      setPublishedValues(defaults)
    } finally {
      setLoading(false)
    }
  }

  function handleTextChange(key: string, newText: string) {
    setValues((prev) => ({ ...prev, [key]: newText }))
    setDraftKeys((prev) => new Set(prev).add(key))
  }

  async function saveAsDraft(key: string) {
    setSavingKey(key)
    try {
      const textVal = values[key] ?? ''
      const { error } = await supabase.from('site_config').upsert(
        {
          key,
          status: 'draft',
          value: { text: textVal },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key,status' },
      )
      if (error) throw error
      setDraftKeys((prev) => new Set(prev).add(key))
      toast.success('Saved as draft!')
    } catch (err: unknown) {
      toast.error('Failed to save draft: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setSavingKey(null)
    }
  }

  async function publishSingle(key: string) {
    setSavingKey(key)
    try {
      const textVal = values[key] ?? ''
      const now = new Date().toISOString()
      const { error: pubError } = await supabase.from('site_config').upsert(
        {
          key,
          status: 'published',
          value: { text: textVal },
          updated_at: now,
        },
        { onConflict: 'key,status' },
      )
      if (pubError) throw pubError

      await supabase.from('site_config').delete().eq('key', key).eq('status', 'draft')

      setPublishedValues((prev) => ({ ...prev, [key]: textVal }))
      setDraftKeys((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
      toast.success('Published live!')
    } catch (err: unknown) {
      toast.error('Failed to publish: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setSavingKey(null)
    }
  }

  function resetToDefault(key: string) {
    const entry = TEXT_ENTRIES.find((e) => e.key === key)
    if (!entry) return
    handleTextChange(key, entry.defaultText)
    toast.info(`Reset "${entry.shortKey}" to default`)
  }

  async function publishAllDrafts() {
    const keysToPublish = Array.from(draftKeys)
    if (keysToPublish.length === 0) {
      toast.info('No pending drafts to publish.')
      return
    }

    setPublishingAll(true)
    try {
      const rows = keysToPublish.map((key) => ({
        key,
        status: 'published',
        value: { text: values[key] ?? '' },
        updated_at: new Date().toISOString(),
      }))

      const { error } = await supabase.from('site_config').upsert(rows, { onConflict: 'key,status' })
      if (error) throw error

      await supabase.from('site_config').delete().in('key', keysToPublish).eq('status', 'draft')

      const updatedPub = { ...publishedValues }
      keysToPublish.forEach((k) => {
        updatedPub[k] = values[k]
      })
      setPublishedValues(updatedPub)
      setDraftKeys(new Set())
      toast.success(`Published all ${keysToPublish.length} drafts!`)
    } catch (err: unknown) {
      toast.error('Failed to publish all drafts: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setPublishingAll(false)
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-xs text-cyan tracking-[0.3em] uppercase mb-1">
            Site Design — Hero Text Style
          </p>
          <h1 className="font-display text-3xl font-black uppercase">Hero Text Style</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Override the 4 live Hero headline and subtitle strings with draft &amp; publish control.
            Values published here take priority over the fallback fields in Hero.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={publishAllDrafts}
            disabled={publishingAll || draftKeys.size === 0}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-cyan text-background hover:bg-cyan/90 text-xs font-mono font-semibold uppercase tracking-widest disabled:opacity-40 transition-all shadow-lg shadow-cyan/10"
          >
            <UploadCloud size={16} />
            {publishingAll ? 'Publishing…' : `Publish All Drafts (${draftKeys.size})`}
          </button>
        </div>
      </div>

      {/* Rows */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="animate-pulse h-28 bg-charcoal/50 rounded-xl border border-border" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {TEXT_ENTRIES.map((item) => {
            const currentVal = values[item.key] ?? ''
            const isDraft = draftKeys.has(item.key)
            const isSaving = savingKey === item.key
            const isLong = item.key.includes('subtitle')

            return (
              <div
                key={item.key}
                className={`p-5 rounded-xl border bg-charcoal/40 transition-all ${
                  isDraft ? 'border-yellow/50 bg-yellow/[0.02]' : 'border-border'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2.5 py-0.5 rounded-md bg-black/60 border border-border font-mono text-[10px] text-cyan uppercase font-bold tracking-wider">
                      {item.group}
                    </span>
                    <span className="font-mono text-xs text-foreground font-semibold">
                      {item.shortKey}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isDraft ? (
                      <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-yellow font-bold bg-yellow/10 border border-yellow/30 px-2 py-0.5 rounded">
                        <FileEdit size={11} /> Unsaved Draft
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-green-400 bg-green-500/10 border border-green-500/30 px-2 py-0.5 rounded">
                        <CheckCircle2 size={11} /> Published
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  {isLong ? (
                    <textarea
                      rows={3}
                      value={currentVal}
                      onChange={(e) => handleTextChange(item.key, e.target.value)}
                      placeholder={item.defaultText}
                      className="w-full bg-black/50 border border-border rounded-lg p-3 text-sm font-sans text-foreground focus:outline-none focus:border-cyan transition-all resize-y"
                    />
                  ) : (
                    <input
                      type="text"
                      value={currentVal}
                      onChange={(e) => handleTextChange(item.key, e.target.value)}
                      placeholder={item.defaultText}
                      className="w-full bg-black/50 border border-border rounded-lg px-3 py-2.5 text-sm font-sans text-foreground focus:outline-none focus:border-cyan transition-all"
                    />
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <p className="font-mono text-[11px] text-muted-foreground/70 truncate max-w-md">
                      Default: <span className="italic">{item.defaultText}</span>
                    </p>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => resetToDefault(item.key)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-[11px] font-mono uppercase tracking-wider text-muted-foreground hover:text-white hover:bg-border/30 transition-all"
                      >
                        <RotateCcw size={12} />
                        Default
                      </button>

                      <button
                        type="button"
                        onClick={() => saveAsDraft(item.key)}
                        disabled={isSaving}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-yellow/40 text-yellow hover:bg-yellow/10 text-[11px] font-mono uppercase tracking-wider transition-all"
                      >
                        <Save size={12} />
                        Draft
                      </button>

                      <button
                        type="button"
                        onClick={() => publishSingle(item.key)}
                        disabled={isSaving}
                        className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-cyan text-background hover:bg-cyan/90 text-[11px] font-mono font-semibold uppercase tracking-wider transition-all"
                      >
                        <UploadCloud size={12} />
                        Publish
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
