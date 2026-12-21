import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { uploadImage } from '@/lib/uploadImage'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Tv,
  X,
} from 'lucide-react'
import ImageDropzone from '@/components/ImageDropzone'
import ConfirmDialog from '@/components/ConfirmDialog'

type VoiceAccent = 'pink' | 'cyan' | 'yellow'

interface TVMessageRow {
  id: string
  sort_order: number
  heading: string
  message: string
  person_name: string
  person_role: string | null
  photo_url: string | null
  photo_path?: string | null
  accent: VoiceAccent
  is_visible: boolean
  created_at: string
}

const DEFAULT_TV_HEADING = 'Broadcasting panel messages'
const SUGGESTED_LIMIT = 500

const ACCENT_STYLES: Record<VoiceAccent, { border: string; dot: string; badge: string }> = {
  cyan: {
    border: 'rgba(0, 217, 255, 0.72)',
    dot: '#00d9ff',
    badge: 'border-cyan/45 bg-cyan/15 text-cyan',
  },
  pink: {
    border: 'rgba(255, 22, 138, 0.72)',
    dot: '#ff168a',
    badge: 'border-pink/45 bg-pink/15 text-pink',
  },
  yellow: {
    border: 'rgba(255, 213, 0, 0.72)',
    dot: '#ffd500',
    badge: 'border-yellow/45 bg-yellow/15 text-yellow',
  },
}

const EMPTY_FORM = {
  heading: '',
  message: '',
  person_name: '',
  person_role: '',
  accent: 'cyan' as VoiceAccent,
  is_visible: true,
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /does not exist|could not find the table/i.test(err.message ?? '')
  )
}

export default function Scene2TVAdmin() {
  const [loading, setLoading] = useState(true)
  const [missingSql, setMissingSql] = useState(false)

  const [tvHeading, setTvHeading] = useState(DEFAULT_TV_HEADING)
  const [autoplay, setAutoplay] = useState(true)
  const [savingSettings, setSavingSettings] = useState(false)

  const [rows, setRows] = useState<TVMessageRow[]>([])

  const [modalOpen, setModalOpen] = useState(false)
  const [editingRow, setEditingRow] = useState<TVMessageRow | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [photoCleared, setPhotoCleared] = useState(false)
  const [savingRow, setSavingRow] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<TVMessageRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function loadAll() {
    setLoading(true)
    try {
      const [settingsRes, msgRes] = await Promise.all([
        supabase
          .from('settings')
          .select('key, value')
          .in('key', ['scene2_tv_heading', 'scene2_tv_autoplay']),
        supabase
          .from('about_messages')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
      ])

      if (!settingsRes.error && Array.isArray(settingsRes.data)) {
        for (const r of settingsRes.data as Array<{ key: string; value: string }>) {
          if (r.key === 'scene2_tv_heading' && typeof r.value === 'string' && r.value.trim()) {
            setTvHeading(r.value)
          }
          if (r.key === 'scene2_tv_autoplay') {
            setAutoplay(r.value !== 'false')
          }
        }
      }

      setMissingSql(isMissingTableError(msgRes.error))
      if (!msgRes.error && Array.isArray(msgRes.data)) {
        setRows(msgRes.data as TVMessageRow[])
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault()
    setSavingSettings(true)
    const { error } = await supabase.from('settings').upsert(
      [
        { key: 'scene2_tv_heading', value: tvHeading.trim() || DEFAULT_TV_HEADING },
        { key: 'scene2_tv_autoplay', value: autoplay ? 'true' : 'false' },
      ],
      { onConflict: 'key' },
    )
    setSavingSettings(false)
    if (error) {
      toast.error(`Could not save TV settings: ${error.message}`)
      return
    }
    toast.success('TV broadcast settings saved.')
  }

  function openNew() {
    setEditingRow(null)
    setForm(EMPTY_FORM)
    setPendingFile(null)
    setPhotoCleared(false)
    setModalOpen(true)
  }

  function openEdit(row: TVMessageRow) {
    setEditingRow(row)
    setForm({
      heading: row.heading,
      message: row.message,
      person_name: row.person_name,
      person_role: row.person_role ?? '',
      accent: row.accent,
      is_visible: row.is_visible,
    })
    setPendingFile(null)
    setPhotoCleared(false)
    setModalOpen(true)
  }

  async function handleSaveRow(e: FormEvent) {
    e.preventDefault()
    if (!form.heading.trim() || !form.message.trim() || !form.person_name.trim()) {
      toast.error('Heading, message, and person name are required.')
      return
    }
    setSavingRow(true)
    try {
      let photo_url = photoCleared ? null : (editingRow?.photo_url ?? null)
      let photo_path = photoCleared ? null : (editingRow?.photo_path ?? null)

      if (pendingFile) {
        const uploaded = await uploadImage(pendingFile, 'messages', 800, 0.5)
        photo_url = uploaded.url
        photo_path = uploaded.path
      }

      const payload = {
        heading: form.heading.trim(),
        message: form.message.trim(),
        person_name: form.person_name.trim(),
        person_role: form.person_role.trim() || null,
        accent: form.accent,
        is_visible: form.is_visible,
        photo_url,
        photo_path,
      }

      const res = editingRow
        ? await supabase.from('about_messages').update(payload).eq('id', editingRow.id)
        : await supabase.from('about_messages').insert({ ...payload, sort_order: rows.length })

      if (res.error) throw new Error(res.error.message)

      toast.success(editingRow ? 'TV message updated.' : 'TV message added.')
      setModalOpen(false)
      loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save message.')
    } finally {
      setSavingRow(false)
    }
  }

  async function moveRow(idx: number, dir: -1 | 1) {
    const swapIdx = idx + dir
    const a = rows[idx]
    const b = rows[swapIdx]
    if (!a || !b) return
    const [r1, r2] = await Promise.all([
      supabase.from('about_messages').update({ sort_order: swapIdx }).eq('id', a.id),
      supabase.from('about_messages').update({ sort_order: idx }).eq('id', b.id),
    ])
    if (r1.error || r2.error) {
      toast.error('Could not reorder TV messages.')
      return
    }
    loadAll()
  }

  async function toggleVisible(row: TVMessageRow) {
    const { error } = await supabase
      .from('about_messages')
      .update({ is_visible: !row.is_visible })
      .eq('id', row.id)
    if (error) {
      toast.error(`Could not toggle visibility: ${error.message}`)
      return
    }
    loadAll()
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('about_messages').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    setDeleteTarget(null)
    if (error) {
      toast.error(`Delete failed: ${error.message}`)
      return
    }
    toast.success('TV message deleted.')
    loadAll()
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <div>
        <div className="flex items-center gap-2.5 text-cyan font-mono text-xs uppercase tracking-[0.22em]">
          <Tv size={15} />
          Scene 2 · Part B
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-black text-white mt-1">
          TV Panel Messages
        </h1>
        <p className="font-mono text-xs text-muted-foreground mt-1">
          Controls the RGB Retro TV heading, default scroll state, and carousel cards (shared with{' '}
          <code className="text-white">public.about_messages</code>).
        </p>
      </div>

      {missingSql && (
        <div className="rounded-2xl border border-yellow/45 bg-yellow/10 p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-yellow shrink-0 mt-0.5" />
          <div className="font-mono text-xs text-yellow/95 leading-relaxed">
            <strong>Table <code className="text-white">about_messages</code> missing on this Supabase project.</strong>{' '}
            Run <code className="px-1.5 py-0.5 rounded bg-black/40 text-white">database/19_scene2.sql</code>{' '}
            in the TEST Supabase SQL Editor (`foifnuwpshspbomopgfy`), then refresh.
          </div>
        </div>
      )}

      {/* Broadcast Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-border bg-charcoal p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-white">TV Broadcast Settings</h2>
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan/15 border border-cyan/45 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-50"
          >
            {savingSettings ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save Settings
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <label className="sm:col-span-2 space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              TV Heading
            </span>
            <input
              value={tvHeading}
              onChange={(e) => setTvHeading(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
            />
          </label>

          <label className="flex items-center gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoplay}
              onChange={(e) => setAutoplay(e.target.checked)}
            />
            <span className="font-mono text-xs text-white">Auto-scroll on load</span>
          </label>
        </div>
      </form>

      {/* Messages List */}
      <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-white">
            Broadcast Cards ({rows.length})
          </h2>
          <button
            type="button"
            onClick={openNew}
            disabled={missingSql}
            className="inline-flex items-center gap-2 rounded-xl bg-pink/15 border border-pink/45 px-4 py-2 font-mono text-xs text-pink hover:bg-pink/25 disabled:opacity-40"
          >
            <Plus size={14} /> Add Message
          </button>
        </div>

        {loading ? (
          <div className="py-10 flex justify-center text-muted-foreground">
            <Loader2 size={20} className="animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rows.map((row, idx) => {
              const st = ACCENT_STYLES[row.accent] ?? ACCENT_STYLES.pink
              return (
                <div
                  key={row.id}
                  className="rounded-2xl bg-[#07070f]/95 p-4 flex flex-col justify-between gap-4 border"
                  style={{ borderColor: st.border }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-white/70">
                        <span className="h-2 w-2 rounded-full" style={{ background: st.dot }} />
                        #{idx + 1} · {row.accent.toUpperCase()}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveRow(idx, -1)}
                          aria-label="Move up"
                          className="p-1 text-muted-foreground hover:text-white disabled:opacity-30"
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === rows.length - 1}
                          onClick={() => moveRow(idx, 1)}
                          aria-label="Move down"
                          className="p-1 text-muted-foreground hover:text-white disabled:opacity-30"
                        >
                          <ChevronDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleVisible(row)}
                          aria-label="Toggle visibility"
                          className="p-1 text-muted-foreground hover:text-cyan"
                        >
                          {row.is_visible ? <Eye size={14} /> : <EyeOff size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          aria-label="Edit message"
                          className="p-1 text-muted-foreground hover:text-white"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          aria-label="Delete message"
                          className="p-1 text-muted-foreground hover:text-pink"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <h3 className="font-display text-sm font-black uppercase text-white">
                      {row.heading}
                    </h3>
                    <p className="font-sans text-xs text-white/80 mt-2 line-clamp-4 leading-relaxed">
                      {row.message}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 border-t border-white/10 pt-2.5">
                    {row.photo_url && (
                      <img
                        src={row.photo_url}
                        alt={row.person_name}
                        className="h-8 w-8 rounded-full object-cover border"
                        style={{ borderColor: st.border }}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-sans text-xs font-bold text-white truncate">
                        {row.person_name}
                      </p>
                      {row.person_role && (
                        <p className="font-mono text-[10px] uppercase text-muted-foreground truncate">
                          {row.person_role}
                        </p>
                      )}
                    </div>
                    {!row.is_visible && (
                      <span className="font-mono text-[10px] text-yellow uppercase">Hidden</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveRow}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-charcoal p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {editingRow ? 'Edit TV Message' : 'New TV Message'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">Heading</span>
                <input
                  value={form.heading}
                  onChange={(e) => setForm({ ...form, heading: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">Accent</span>
                <select
                  value={form.accent}
                  onChange={(e) => setForm({ ...form, accent: e.target.value as VoiceAccent })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan"
                >
                  <option value="cyan">Cyan</option>
                  <option value="pink">Pink</option>
                  <option value="yellow">Yellow</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">Message</span>
                <span
                  className={`font-mono text-[10px] ${
                    form.message.length > SUGGESTED_LIMIT ? 'text-yellow' : 'text-muted-foreground'
                  }`}
                >
                  {form.message.length} / {SUGGESTED_LIMIT}
                </span>
              </div>
              <textarea
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  Person Name
                </span>
                <input
                  value={form.person_name}
                  onChange={(e) => setForm({ ...form, person_name: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  Role / Title
                </span>
                <input
                  value={form.person_role}
                  onChange={(e) => setForm({ ...form, person_role: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
                />
              </label>
            </div>

            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase text-muted-foreground">
                Portrait Photo (Optional, uploads to &lsquo;messages&rsquo; bucket)
              </span>
              <ImageDropzone
                onFile={(file) => {
                  setPendingFile(file)
                  setPhotoCleared(false)
                }}
                onClear={() => {
                  setPendingFile(null)
                  setPhotoCleared(true)
                }}
                currentUrl={photoCleared ? undefined : (editingRow?.photo_url ?? undefined)}
                label="Drop portrait image or click to upload"
              />
            </div>

            <label className="inline-flex items-center gap-2 font-mono text-xs text-white">
              <input
                type="checkbox"
                checked={form.is_visible}
                onChange={(e) => setForm({ ...form, is_visible: e.target.checked })}
              />
              Visible on TV carousel
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 font-mono text-xs text-muted-foreground hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRow}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan/15 border border-cyan/50 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-50"
              >
                {savingRow && <Loader2 size={13} className="animate-spin" />}
                Save Message
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete TV message?"
        description={`Remove "${deleteTarget?.heading ?? ''}" from the broadcast carousel?`}
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  )
}
