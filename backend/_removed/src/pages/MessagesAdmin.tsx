import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { uploadImage } from '@/lib/uploadImage'
import { toast } from 'sonner'
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import ImageDropzone from '@/components/ImageDropzone'
import ConfirmDialog from '@/components/ConfirmDialog'

type VoiceAccent = 'pink' | 'cyan' | 'yellow'

interface MessageRow {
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

interface MessageFormState {
  heading: string
  message: string
  person_name: string
  person_role: string
  accent: VoiceAccent
  is_visible: boolean
}

const DEFAULT_VOICES_LABEL = 'Voices'
const DEFAULT_VOICES_HEADING = 'Words from the people behind it.'
const SUGGESTED_MESSAGE_LIMIT = 500

const EMPTY_FORM: MessageFormState = {
  heading: '',
  message: '',
  person_name: '',
  person_role: '',
  accent: 'pink',
  is_visible: true,
}

const ACCENT_OPTIONS: Array<{
  value: VoiceAccent
  label: string
  dotBg: string
  border: string
  glassBg: string
  glowShadow: string
  badgeCls: string
}> = [
  {
    value: 'pink',
    label: 'Pink',
    dotBg: 'oklch(0.64 0.26 0)',
    border: 'rgba(255, 22, 138, 0.72)',
    glassBg: 'linear-gradient(155deg, rgba(255,22,138,0.14), rgba(255,255,255,0.08) 42%, rgba(6,6,10,0.82))',
    glowShadow: '0 0 28px rgba(255,22,138,0.24), inset 0 1px 0 rgba(255,255,255,0.22)',
    badgeCls: 'border-pink/45 bg-pink/15 text-pink',
  },
  {
    value: 'cyan',
    label: 'Cyan',
    dotBg: 'oklch(0.8 0.15 220)',
    border: 'rgba(0, 217, 255, 0.72)',
    glassBg: 'linear-gradient(155deg, rgba(0,217,255,0.14), rgba(255,255,255,0.08) 42%, rgba(6,6,10,0.82))',
    glowShadow: '0 0 28px rgba(0,217,255,0.24), inset 0 1px 0 rgba(255,255,255,0.22)',
    badgeCls: 'border-cyan/45 bg-cyan/15 text-cyan',
  },
  {
    value: 'yellow',
    label: 'Yellow',
    dotBg: 'oklch(0.88 0.18 92)',
    border: 'rgba(255, 213, 0, 0.72)',
    glassBg: 'linear-gradient(155deg, rgba(255,213,0,0.14), rgba(255,255,255,0.08) 42%, rgba(6,6,10,0.82))',
    glowShadow: '0 0 28px rgba(255,213,0,0.2), inset 0 1px 0 rgba(255,255,255,0.22)',
    badgeCls: 'border-yellow/45 bg-yellow/15 text-yellow',
  },
]

const SEED_DEFAULTS = [
  {
    sort_order: 0,
    heading: 'From the Faculty',
    message:
      'GenZone turns curiosity into craft — giving students a space where bold experiments, late-night builds, and creative teamwork thrive beyond the classroom.',
    person_name: 'Faculty Advisor',
    person_role: 'Faculty Coordinator',
    accent: 'cyan' as VoiceAccent,
    is_visible: true,
  },
  {
    sort_order: 1,
    heading: 'From the President',
    message:
      'We started with one simple promise: build things worth showing up for. Whether you code, design, film, or organize, there is a stage waiting for you here.',
    person_name: 'Club President',
    person_role: 'President, GenZone',
    accent: 'pink' as VoiceAccent,
    is_visible: true,
  },
  {
    sort_order: 2,
    heading: 'From the Vice President',
    message:
      'Every workshop, hackathon, and showcase happens because students step up with wild ideas and back each other to ship them on campus.',
    person_name: 'Vice President',
    person_role: 'Vice President, GenZone',
    accent: 'yellow' as VoiceAccent,
    is_visible: true,
  },
]

function accentMetaFor(accent: string | null | undefined) {
  return ACCENT_OPTIONS.find((a) => a.value === accent) ?? ACCENT_OPTIONS[0]!
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'GZ'
  if (parts.length === 1) return (parts[0] ?? 'GZ').slice(0, 2).toUpperCase()
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase()
}

function extractStoragePath(row: { photo_url?: string | null; photo_path?: string | null }): string | null {
  if (row.photo_path) return row.photo_path
  if (!row.photo_url) return null
  const marker = '/storage/v1/object/public/messages/'
  const idx = row.photo_url.indexOf(marker)
  if (idx === -1) return null
  return decodeURIComponent(row.photo_url.slice(idx + marker.length).split('?')[0] ?? '') || null
}

function AvatarThumb({
  url,
  name,
  accent,
  sizeCls = 'w-11 h-11 text-xs',
  hideFallback = false,
}: {
  url: string | null | undefined
  name: string
  accent: VoiceAccent
  sizeCls?: string
  hideFallback?: boolean
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const meta = accentMetaFor(accent)

  useEffect(() => {
    setImgFailed(false)
  }, [url])

  if (hideFallback && (!url || imgFailed)) {
    return null
  }

  return (
    <div
      className={`${sizeCls} rounded-full overflow-hidden shrink-0 border flex items-center justify-center bg-black/60 font-display font-bold text-white`}
      style={{ borderColor: meta.border }}
    >
      {url && !imgFailed ? (
        <img
          src={url}
          alt={name || 'Speaker portrait'}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  )
}

function VoiceCardLivePreview({
  heading,
  message,
  personName,
  personRole,
  photoUrl,
  accent,
  sectionLabel,
  sectionHeading,
}: {
  heading: string
  message: string
  personName: string
  personRole: string
  photoUrl: string | null | undefined
  accent: VoiceAccent
  sectionLabel?: string
  sectionHeading?: string
}) {
  const meta = accentMetaFor(accent)
  return (
    <div className="bg-charcoal border border-border rounded-2xl p-5 space-y-4">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
          Live Card Preview
        </p>
        {sectionLabel !== undefined && (
          <div className="mt-2 pt-2 border-t border-border/60">
            <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-cyan">
              {sectionLabel.trim() || DEFAULT_VOICES_LABEL}
            </p>
            <p className="font-display text-sm font-black uppercase text-white mt-0.5 truncate">
              {sectionHeading?.trim() || DEFAULT_VOICES_HEADING}
            </p>
          </div>
        )}
      </div>

      <div className="rounded-xl bg-[#050505] border border-white/10 p-5 flex justify-center">
        <div
          className="relative w-full max-w-[390px] min-h-[235px] rounded-2xl border p-5 flex flex-col justify-between overflow-hidden backdrop-blur-md"
          style={{
            borderColor: meta.border,
            background: meta.glassBg,
            boxShadow: meta.glowShadow,
          }}
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.02) 40%, transparent 65%)',
            }}
          />
          <div className="relative z-10 space-y-2.5">
            <div className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ background: meta.dotBg }}
              />
              <h4 className="font-display text-lg font-black uppercase leading-tight text-white">
                {heading.trim() || 'From the President'}
              </h4>
            </div>
            <p className="text-sm leading-relaxed text-white/85 line-clamp-4 whitespace-pre-line">
              {message.trim() || 'Preview of the speaker message as visitors will read it in the glass card strip.'}
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-3 border-t border-white/10 pt-3 mt-4">
            <AvatarThumb url={photoUrl} name={personName} accent={accent} sizeCls="w-10 h-10 text-xs" hideFallback />
            <div className="min-w-0">
              <p className="font-sans text-sm font-bold text-white truncate">
                {personName.trim() || 'Speaker Name'}
              </p>
              {personRole.trim() && (
                <p className="font-mono text-[10px] uppercase tracking-wider text-white/60 truncate">
                  {personRole.trim()}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function MessagesAdmin() {
  const [rows, setRows] = useState<MessageRow[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [sectionLabel, setSectionLabel] = useState(DEFAULT_VOICES_LABEL)
  const [sectionHeading, setSectionHeading] = useState(DEFAULT_VOICES_HEADING)
  const [savedSection, setSavedSection] = useState({
    label: DEFAULT_VOICES_LABEL,
    heading: DEFAULT_VOICES_HEADING,
  })
  const [savingSection, setSavingSection] = useState(false)

  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<MessageRow | null>(null)
  const [form, setForm] = useState<MessageFormState>(EMPTY_FORM)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoCleared, setPhotoCleared] = useState(false)
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<MessageRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [reordering, setReordering] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const [seeding, setSeeding] = useState(false)

  useEffect(() => {
    fetchAll()
  }, [])

  useEffect(() => {
    if (!photoFile) {
      setLocalPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(photoFile)
    setLocalPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [photoFile])

  async function fetchAll() {
    setLoading(true)
    const [msgRes, settingsRes] = await Promise.all([
      supabase
        .from('about_messages')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('settings')
        .select('key, value')
        .in('key', ['about_voices_label', 'about_voices_heading']),
    ])

    if (msgRes.error) {
      toast.error('Failed to load messages: ' + msgRes.error.message)
    } else {
      const list = (msgRes.data as MessageRow[]) ?? []
      setRows(list)
      setSelectedId((prev) => (prev && list.some((r) => r.id === prev) ? prev : list[0]?.id ?? null))
    }

    if (settingsRes.data) {
      const map = Object.fromEntries(settingsRes.data.map((r) => [r.key, r.value ?? '']))
      const lbl = map['about_voices_label']?.trim() || DEFAULT_VOICES_LABEL
      const hdg = map['about_voices_heading']?.trim() || DEFAULT_VOICES_HEADING
      setSectionLabel(lbl)
      setSectionHeading(hdg)
      setSavedSection({ label: lbl, heading: hdg })
    }
    setLoading(false)
  }

  async function saveSectionSettings(e: FormEvent) {
    e.preventDefault()
    const cleanLabel = sectionLabel.trim() || DEFAULT_VOICES_LABEL
    const cleanHeading = sectionHeading.trim() || DEFAULT_VOICES_HEADING
    setSavingSection(true)
    const { error } = await supabase.from('settings').upsert(
      [
        { key: 'about_voices_label', value: cleanLabel },
        { key: 'about_voices_heading', value: cleanHeading },
      ],
      { onConflict: 'key' },
    )
    if (error) {
      toast.error('Failed to save Voices heading: ' + error.message)
    } else {
      setSectionLabel(cleanLabel)
      setSectionHeading(cleanHeading)
      setSavedSection({ label: cleanLabel, heading: cleanHeading })
      toast.success('Voices section heading saved!')
    }
    setSavingSection(false)
  }

  function openAdd() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setPhotoFile(null)
    setPhotoCleared(false)
    setUploadError(null)
    setSheetOpen(true)
  }

  function openEdit(row: MessageRow) {
    setEditing(row)
    setForm({
      heading: row.heading ?? '',
      message: row.message ?? '',
      person_name: row.person_name ?? '',
      person_role: row.person_role ?? '',
      accent: row.accent ?? 'pink',
      is_visible: row.is_visible ?? true,
    })
    setPhotoFile(null)
    setPhotoCleared(false)
    setUploadError(null)
    setSheetOpen(true)
  }

  function closeSheet() {
    setSheetOpen(false)
    setEditing(null)
    setPhotoFile(null)
    setPhotoCleared(false)
    setUploadError(null)
  }

  async function saveMessage(e: FormEvent) {
    e.preventDefault()
    if (!form.heading.trim()) {
      toast.error('Heading is required (e.g. "From the Faculty").')
      return
    }
    if (!form.message.trim()) {
      toast.error('Message text is required.')
      return
    }
    if (!form.person_name.trim()) {
      toast.error('Person name is required.')
      return
    }

    setSaving(true)
    setUploadError(null)

    try {
      let photo_url: string | null = photoCleared ? null : (editing?.photo_url ?? null)
      let photo_path: string | null = photoCleared ? null : (editing?.photo_path ?? null)

      const oldPath = editing ? extractStoragePath(editing) : null

      if (photoFile) {
        let uploadRes
        try {
          uploadRes = await uploadImage(photoFile, 'messages', 800, 1)
        } catch (upErr: any) {
          const msg = upErr instanceof Error ? upErr.message : String(upErr)
          setUploadError(msg)
          toast.error(msg)
          setSaving(false)
          return
        }
        photo_url = uploadRes.url
        photo_path = uploadRes.path
        if (oldPath) {
          await supabase.storage.from('messages').remove([oldPath])
        }
      } else if (photoCleared && oldPath) {
        await supabase.storage.from('messages').remove([oldPath])
      }

      const payload: Record<string, any> = {
        heading: form.heading.trim(),
        message: form.message.trim(),
        person_name: form.person_name.trim(),
        person_role: form.person_role.trim() || null,
        photo_url,
        photo_path,
        accent: form.accent,
        is_visible: form.is_visible,
        sort_order: editing
          ? editing.sort_order
          : (rows.length > 0 ? Math.max(...rows.map((r) => r.sort_order)) + 1 : 0),
      }

      let dbError: any = null
      if (editing) {
        const res = await supabase.from('about_messages').update(payload).eq('id', editing.id)
        dbError = res.error
        if (dbError?.message?.includes('photo_path')) {
          const { photo_path: _omit, ...withoutPath } = payload
          const retry = await supabase.from('about_messages').update(withoutPath).eq('id', editing.id)
          dbError = retry.error
        }
      } else {
        const res = await supabase.from('about_messages').insert([payload])
        dbError = res.error
        if (dbError?.message?.includes('photo_path')) {
          const { photo_path: _omit, ...withoutPath } = payload
          const retry = await supabase.from('about_messages').insert([withoutPath])
          dbError = retry.error
        }
      }

      if (dbError) {
        throw new Error(dbError.message)
      }

      toast.success(editing ? 'Message updated!' : 'Message added!')
      closeSheet()
      await fetchAll()
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to save message.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const oldPath = extractStoragePath(deleteTarget)
      if (oldPath) {
        await supabase.storage.from('messages').remove([oldPath])
      }
      const { error } = await supabase.from('about_messages').delete().eq('id', deleteTarget.id)
      if (error) throw error
      toast.success('Message deleted.')
      setDeleteTarget(null)
      await fetchAll()
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to delete message.')
    } finally {
      setDeleting(false)
    }
  }

  async function persistOrder(nextList: MessageRow[]) {
    setReordering(true)
    const normalized = nextList.map((row, idx) => ({ ...row, sort_order: idx }))
    setRows(normalized)

    const results = await Promise.all(
      normalized.map((r) =>
        supabase.from('about_messages').update({ sort_order: r.sort_order }).eq('id', r.id),
      ),
    )

    const firstErr = results.find((r) => r.error)?.error
    if (firstErr) {
      toast.error('Failed to update order: ' + firstErr.message)
      await fetchAll()
    } else {
      toast.success('Order updated!')
    }
    setReordering(false)
  }

  async function moveRow(index: number, direction: -1 | 1) {
    const swapIdx = index + direction
    if (swapIdx < 0 || swapIdx >= rows.length || reordering) return
    const next = [...rows]
    const current = next[index]!
    next[index] = next[swapIdx]!
    next[swapIdx] = current
    await persistOrder(next)
  }

  async function handleDropOnRow(targetId: string) {
    if (!draggingId || draggingId === targetId || reordering) {
      setDraggingId(null)
      setDragOverId(null)
      return
    }
    const fromIdx = rows.findIndex((r) => r.id === draggingId)
    const toIdx = rows.findIndex((r) => r.id === targetId)
    setDraggingId(null)
    setDragOverId(null)
    if (fromIdx === -1 || toIdx === -1) return

    const next = [...rows]
    const [moved] = next.splice(fromIdx, 1)
    if (!moved) return
    next.splice(toIdx, 0, moved)
    await persistOrder(next)
  }

  async function toggleVisibility(row: MessageRow) {
    setTogglingId(row.id)
    const nextVisible = !row.is_visible
    const { error } = await supabase
      .from('about_messages')
      .update({ is_visible: nextVisible })
      .eq('id', row.id)

    if (error) {
      toast.error('Failed to update visibility: ' + error.message)
    } else {
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, is_visible: nextVisible } : r)),
      )
      toast.success(nextVisible ? 'Message set to visible.' : 'Message hidden.')
    }
    setTogglingId(null)
  }

  async function seedDefaults() {
    if (rows.length > 0) return
    setSeeding(true)
    const { error } = await supabase.from('about_messages').insert(SEED_DEFAULTS)
    if (error) {
      toast.error('Failed to add default voices: ' + error.message)
    } else {
      toast.success('Added 3 starter messages!')
      await fetchAll()
    }
    setSeeding(false)
  }

  const visibleCount = useMemo(() => rows.filter((r) => r.is_visible).length, [rows])
  const selectedRow = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? rows[0] ?? null,
    [rows, selectedId],
  )
  const sectionDirty =
    sectionLabel.trim() !== savedSection.label.trim() ||
    sectionHeading.trim() !== savedSection.heading.trim()

  const drawerPreviewPhoto = photoCleared
    ? null
    : (localPreviewUrl ?? editing?.photo_url ?? null)

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-4 animate-pulse">
        <div className="h-10 w-64 bg-charcoal rounded-xl" />
        <div className="h-32 bg-charcoal rounded-2xl border border-border" />
        <div className="h-28 bg-charcoal rounded-2xl border border-border" />
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-8">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-cyan tracking-[0.3em] uppercase mb-2">
            01 — About Voices
          </p>
          <h1 className="font-display text-3xl font-black uppercase flex items-center gap-3">
            <Quote className="text-pink" size={26} />
            Messages &amp; Voices
          </h1>
          <p className="text-muted-foreground text-sm mt-2">
            Manage messages shown directly below the About 3D cube ({visibleCount} visible ·{' '}
            {visibleCount >= 4 ? 'continuous sideways glide active' : 'centered static row when ≤ 3 visible'}).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {rows.length === 0 && (
            <button
              type="button"
              onClick={seedDefaults}
              disabled={seeding}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-cyan/50 text-cyan font-mono text-xs uppercase tracking-wider hover:bg-cyan/10 disabled:opacity-50 transition-all"
            >
              <RotateCcw size={14} />
              {seeding ? 'Seeding…' : 'Seed 3 Starters'}
            </button>
          )}
          <button
            type="button"
            onClick={openAdd}
            className="flex items-center gap-2 bg-pink/15 border border-pink/50 hover:border-pink text-pink font-mono text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl transition-all hover:bg-pink/25"
          >
            <Plus size={15} />
            Add Message
          </button>
        </div>
      </div>

      {/* Section label & heading settings */}
      <form
        onSubmit={saveSectionSettings}
        className="bg-charcoal border border-border rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="font-display text-sm font-bold uppercase text-white">
            Section Label &amp; Heading
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            settings · about_voices_*
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[0.42fr_0.58fr_auto] gap-3 items-end">
          <div>
            <label
              htmlFor="voices-section-label"
              className="block font-mono text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5"
            >
              Small Label
            </label>
            <input
              id="voices-section-label"
              type="text"
              value={sectionLabel}
              onChange={(e) => setSectionLabel(e.target.value)}
              placeholder={DEFAULT_VOICES_LABEL}
              className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all"
            />
          </div>

          <div>
            <label
              htmlFor="voices-section-heading"
              className="block font-mono text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5"
            >
              Section Heading
            </label>
            <input
              id="voices-section-heading"
              type="text"
              value={sectionHeading}
              onChange={(e) => setSectionHeading(e.target.value)}
              placeholder={DEFAULT_VOICES_HEADING}
              className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={savingSection || !sectionDirty}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-mono text-xs font-semibold uppercase tracking-widest bg-cyan text-background hover:bg-cyan/90 disabled:opacity-40 transition-all shrink-0 h-[42px]"
          >
            {savingSection ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            {savingSection ? 'Saving…' : 'Save Heading'}
          </button>
        </div>
      </form>

      {/* Messages list + live preview */}
      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] items-start">
        <div className="space-y-3">
          {rows.length === 0 ? (
            <div className="bg-charcoal border border-border rounded-2xl p-12 text-center space-y-3">
              <Quote size={34} className="text-muted-foreground mx-auto" />
              <p className="font-mono text-sm text-muted-foreground">
                No messages yet. Add your first voice or click “Seed 3 Starters”.
              </p>
            </div>
          ) : (
            rows.map((row, idx) => {
              const meta = accentMetaFor(row.accent)
              const isSelected = selectedRow?.id === row.id
              const isDragTarget = dragOverId === row.id && draggingId !== row.id

              return (
                <div
                  key={row.id}
                  draggable={!reordering}
                  onDragStart={(e: DragEvent<HTMLDivElement>) => {
                    setDraggingId(row.id)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragOver={(e: DragEvent<HTMLDivElement>) => {
                    e.preventDefault()
                    if (dragOverId !== row.id) setDragOverId(row.id)
                  }}
                  onDragLeave={() => {
                    if (dragOverId === row.id) setDragOverId(null)
                  }}
                  onDrop={(e: DragEvent<HTMLDivElement>) => {
                    e.preventDefault()
                    handleDropOnRow(row.id)
                  }}
                  onDragEnd={() => {
                    setDraggingId(null)
                    setDragOverId(null)
                  }}
                  onClick={() => setSelectedId(row.id)}
                  className={`bg-charcoal border rounded-2xl p-4 transition-all cursor-pointer ${
                    isDragTarget
                      ? 'border-cyan ring-2 ring-cyan/40'
                      : isSelected
                        ? 'border-cyan/60 ring-1 ring-cyan/25'
                        : 'border-border hover:border-white/25'
                  } ${!row.is_visible ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-start gap-3">
                    {/* Position badge + drag handle */}
                    <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
                      <span
                        title="Drag to reorder"
                        className="text-muted-foreground/60 hover:text-white cursor-grab active:cursor-grabbing"
                      >
                        <GripVertical size={14} />
                      </span>
                      <span
                        className="inline-flex items-center justify-center w-6 h-6 rounded-md border font-mono text-[11px] font-bold text-white bg-background"
                        style={{ borderColor: meta.border }}
                        aria-label={`Position ${idx + 1}`}
                      >
                        {idx + 1}
                      </span>
                    </div>

                    {/* Small photo / initials */}
                    <AvatarThumb
                      url={row.photo_url}
                      name={row.person_name}
                      accent={row.accent}
                      sizeCls="w-11 h-11 text-xs mt-0.5"
                    />

                    {/* Main summary */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: meta.dotBg }}
                        />
                        <h3 className="font-display text-sm font-bold uppercase text-white truncate">
                          {row.heading}
                        </h3>
                        <span
                          className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded border ${
                            row.is_visible
                              ? 'border-cyan/35 bg-cyan/10 text-cyan'
                              : 'border-border bg-background text-muted-foreground'
                          }`}
                        >
                          {row.is_visible ? 'Visible' : 'Hidden'}
                        </span>
                      </div>

                      <p className="font-mono text-xs text-white/85 truncate">
                        {row.person_name}
                        {row.person_role ? (
                          <span className="text-muted-foreground"> · {row.person_role}</span>
                        ) : null}
                      </p>

                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {row.message}
                      </p>
                    </div>

                    {/* Controls: order + visibility + edit + delete */}
                    <div
                      className="flex flex-wrap sm:flex-nowrap items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => moveRow(idx, -1)}
                        disabled={idx === 0 || reordering}
                        aria-label={`Move message ${idx + 1} up`}
                        className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-white disabled:opacity-30 transition-colors"
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveRow(idx, 1)}
                        disabled={idx >= rows.length - 1 || reordering}
                        aria-label={`Move message ${idx + 1} down`}
                        className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-white disabled:opacity-30 transition-colors"
                      >
                        <ChevronDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleVisibility(row)}
                        disabled={togglingId === row.id}
                        aria-label={row.is_visible ? `Hide ${row.heading}` : `Show ${row.heading}`}
                        className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-cyan hover:border-cyan/40 transition-colors"
                      >
                        {row.is_visible ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        aria-label={`Edit ${row.heading}`}
                        className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-cyan hover:border-cyan/40 transition-colors"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(row)}
                        aria-label={`Delete ${row.heading}`}
                        className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-pink hover:border-pink/40 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Sticky Live Preview for selected message */}
        <div className="lg:sticky lg:top-6">
          <VoiceCardLivePreview
            heading={selectedRow?.heading ?? 'From the Faculty'}
            message={
              selectedRow?.message ??
              'Add or select a message on the left to preview its frosted neon glass card here.'
            }
            personName={selectedRow?.person_name ?? 'Speaker Name'}
            personRole={selectedRow?.person_role ?? 'Role / Title'}
            photoUrl={selectedRow?.photo_url}
            accent={selectedRow?.accent ?? 'pink'}
            sectionLabel={sectionLabel}
            sectionHeading={sectionHeading}
          />
        </div>
      </div>

      {/* Add / Edit Slide-over Drawer */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/65 backdrop-blur-sm" onClick={closeSheet} />
          <div className="w-full max-w-2xl bg-sidebar border-l border-border flex flex-col h-full shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-border shrink-0">
              <div>
                <h2 className="font-display text-xl font-bold text-white uppercase">
                  {editing ? 'Edit Message' : 'New Message'}
                </h2>
                <p className="font-mono text-xs text-muted-foreground mt-0.5">
                  Shown inside the Voices strip below the About 3D cube
                </p>
              </div>
              <button
                type="button"
                onClick={closeSheet}
                aria-label="Close drawer"
                className="p-2 rounded-lg text-muted-foreground hover:text-white hover:bg-border/40 transition-all"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveMessage} className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid gap-6 md:grid-cols-[1.05fr_0.95fr] items-start">
                <div className="space-y-4">
                  {/* Heading */}
                  <div>
                    <label
                      htmlFor="msg-heading"
                      className="block font-mono text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5"
                    >
                      Heading <span className="text-pink">*</span>
                    </label>
                    <input
                      id="msg-heading"
                      type="text"
                      value={form.heading}
                      onChange={(e) => setForm((f) => ({ ...f, heading: e.target.value }))}
                      placeholder='e.g. "From the Faculty", "From the President"'
                      className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all"
                    />
                  </div>

                  {/* Message with 500 char counter */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="msg-body"
                        className="block font-mono text-[10px] text-muted-foreground uppercase tracking-widest"
                      >
                        Message <span className="text-pink">*</span>
                      </label>
                      <span
                        className={`font-mono text-[10px] ${
                          form.message.length > SUGGESTED_MESSAGE_LIMIT
                            ? 'text-yellow'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {form.message.length} / {SUGGESTED_MESSAGE_LIMIT} suggested
                      </span>
                    </div>
                    <textarea
                      id="msg-body"
                      rows={5}
                      value={form.message}
                      onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                      placeholder="Write their message for visitors..."
                      className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all resize-y"
                    />
                  </div>

                  {/* Person name + role */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="msg-person-name"
                        className="block font-mono text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5"
                      >
                        Person Name <span className="text-pink">*</span>
                      </label>
                      <input
                        id="msg-person-name"
                        type="text"
                        value={form.person_name}
                        onChange={(e) => setForm((f) => ({ ...f, person_name: e.target.value }))}
                        placeholder="e.g. Dr. A. Sharma"
                        className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="msg-person-role"
                        className="block font-mono text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5"
                      >
                        Role / Title
                      </label>
                      <input
                        id="msg-person-role"
                        type="text"
                        value={form.person_role}
                        onChange={(e) => setForm((f) => ({ ...f, person_role: e.target.value }))}
                        placeholder="e.g. Faculty Advisor"
                        className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all"
                      />
                    </div>
                  </div>

                  {/* Accent colour */}
                  <div>
                    <span className="block font-mono text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5">
                      Accent Colour
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {ACCENT_OPTIONS.map((opt) => {
                        const active = form.accent === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, accent: opt.value }))}
                            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 font-mono text-xs uppercase transition-all ${
                              active
                                ? opt.badgeCls
                                : 'border-border bg-background text-muted-foreground hover:text-white'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ background: opt.dotBg }}
                            />
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Visibility toggle */}
                  <div className="flex items-center justify-between bg-background border border-border rounded-xl px-4 py-3">
                    <div>
                      <p className="font-mono text-xs text-white">Visible on site</p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        Hidden messages stay saved in admin only
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.is_visible}
                      onClick={() => setForm((f) => ({ ...f, is_visible: !f.is_visible }))}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        form.is_visible ? 'bg-cyan' : 'bg-border'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-background transition-transform ${
                          form.is_visible ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Portrait upload to 'messages' bucket */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block font-mono text-[10px] text-muted-foreground uppercase tracking-widest">
                        Portrait Photo (Optional · WebP)
                      </label>
                      {drawerPreviewPhoto && (
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoFile(null)
                            setPhotoCleared(true)
                            setUploadError(null)
                          }}
                          className="font-mono text-[10px] uppercase text-pink hover:underline"
                        >
                          Remove photo
                        </button>
                      )}
                    </div>
                    <ImageDropzone
                      key={`${editing?.id ?? 'new'}-${photoCleared ? 'cleared' : 'active'}`}
                      onFile={(file) => {
                        setPhotoFile(file)
                        setPhotoCleared(false)
                        setUploadError(null)
                      }}
                      onClear={() => {
                        setPhotoFile(null)
                        setPhotoCleared(true)
                      }}
                      currentUrl={photoCleared ? undefined : (editing?.photo_url ?? undefined)}
                      label="Drop portrait or click to upload"
                      maxMB={5}
                    />
                    {photoFile && (
                      <p className="font-mono text-[10px] text-cyan">
                        Ready to compress &amp; upload to “messages”: {photoFile.name}
                      </p>
                    )}
                    {uploadError && (
                      <p className="font-mono text-xs text-pink bg-pink/10 border border-pink/35 rounded-lg px-3 py-2">
                        {uploadError}
                      </p>
                    )}
                  </div>
                </div>

                {/* Live card preview inside drawer */}
                <div className="md:sticky md:top-0">
                  <VoiceCardLivePreview
                    heading={form.heading}
                    message={form.message}
                    personName={form.person_name}
                    personRole={form.person_role}
                    photoUrl={drawerPreviewPhoto}
                    accent={form.accent}
                  />
                </div>
              </div>

              {/* Footer buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={closeSheet}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-xl border border-border font-mono text-xs uppercase text-muted-foreground hover:text-white transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan text-background font-mono text-xs font-semibold uppercase tracking-widest hover:bg-cyan/90 disabled:opacity-50 transition-all"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Message'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={handleDelete}
        title="Delete Message?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.heading}" (${deleteTarget.person_name}) permanently?`
            : undefined
        }
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  )
}
