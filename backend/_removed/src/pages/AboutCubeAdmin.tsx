import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  RotateCcw,
  Save,
} from 'lucide-react'

type CubeAccent = 'pink' | 'cyan' | 'yellow'

interface CubeFaceRow {
  id: string
  sort_order: number
  title: string
  body: string
  is_visible: boolean
  created_at: string
}

const DEFAULT_MAIN_HEADING = 'A playground for people who make things.'
const SUGGESTED_BODY_LIMIT = 280
const SLOT_ACCENTS: readonly [CubeAccent, CubeAccent, CubeAccent, CubeAccent] = [
  'pink',
  'cyan',
  'yellow',
  'pink',
]

const ACCENT_META: Record<
  CubeAccent,
  {
    dotBg: string
    border: string
    glassBg: string
    glowShadow: string
    floorBg: string
  }
> = {
  pink: {
    dotBg: 'oklch(0.64 0.26 0)',
    border: 'rgba(255, 22, 138, 0.72)',
    glassBg: 'linear-gradient(155deg, rgba(255,22,138,0.14), rgba(255,255,255,0.07) 42%, rgba(6,6,10,0.82))',
    glowShadow: '0 0 28px rgba(255,22,138,0.26), inset 0 1px 0 rgba(255,255,255,0.24)',
    floorBg: 'radial-gradient(closest-side, rgba(255,22,138,0.38), transparent)',
  },
  cyan: {
    dotBg: 'oklch(0.8 0.15 220)',
    border: 'rgba(0, 217, 255, 0.72)',
    glassBg: 'linear-gradient(155deg, rgba(0,217,255,0.14), rgba(255,255,255,0.07) 42%, rgba(6,6,10,0.82))',
    glowShadow: '0 0 28px rgba(0,217,255,0.26), inset 0 1px 0 rgba(255,255,255,0.24)',
    floorBg: 'radial-gradient(closest-side, rgba(0,217,255,0.38), transparent)',
  },
  yellow: {
    dotBg: 'oklch(0.88 0.18 92)',
    border: 'rgba(255, 213, 0, 0.72)',
    glassBg: 'linear-gradient(155deg, rgba(255,213,0,0.14), rgba(255,255,255,0.07) 42%, rgba(6,6,10,0.82))',
    glowShadow: '0 0 28px rgba(255,213,0,0.22), inset 0 1px 0 rgba(255,255,255,0.24)',
    floorBg: 'radial-gradient(closest-side, rgba(255,213,0,0.35), transparent)',
  },
}

const DEFAULT_SEED_FACES = [
  {
    sort_order: 0,
    label: '01',
    title: 'Who we are',
    body: "GenZone is the college's creative and technical club — a crew of designers, coders, filmmakers, artists and curious minds who'd rather build than sit still.",
    accent: 'pink',
    is_visible: true,
  },
  {
    sort_order: 1,
    label: '02',
    title: 'What we do',
    body: 'Hands-on workshops, 24-hour hackathons, showcases and campus experiences where ideas turn into real projects.',
    accent: 'cyan',
    is_visible: true,
  },
  {
    sort_order: 2,
    label: '03',
    title: 'Our story',
    body: "[Placeholder: your club's story, mission and founding year go here.]",
    accent: 'yellow',
    is_visible: true,
  },
  {
    sort_order: 3,
    label: '04',
    title: 'Join the zone',
    body: 'Ready to make something loud? Come build, design, film, code and ship projects with GenZone this semester.',
    accent: 'pink',
    is_visible: true,
  },
] as const

function CubeYMiniPreview({
  mainHeading,
  faces,
  selectedIndex,
}: {
  mainHeading: string
  faces: CubeFaceRow[]
  selectedIndex: number
}) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (selectedIndex >= 0 && selectedIndex < 4) {
      setStep(selectedIndex)
    }
  }, [selectedIndex])

  const visible = useMemo(() => faces.filter((f) => f.is_visible).slice(0, 4), [faces])
  const slots = useMemo(
    () => [0, 1, 2, 3].map((slot) => visible[slot] ?? visible[slot % Math.max(1, visible.length)] ?? null),
    [visible],
  )

  const currentIdx = ((step % 4) + 4) % 4
  const cubeWidth = 220
  const apothem = cubeWidth / 2
  const currentAccent = ACCENT_META[SLOT_ACCENTS[currentIdx] ?? 'pink']

  return (
    <div className="bg-charcoal border border-border rounded-2xl p-5 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
            Live Mini-Preview
          </p>
          <p className="font-mono text-[10px] text-muted-foreground/75 mt-0.5">
            Sideways Y-turn · Face {currentIdx + 1} / 4
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Preview previous face"
            onClick={() => setStep((s) => s - 1)}
            className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-white hover:border-cyan transition-colors"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            aria-label="Preview next face"
            onClick={() => setStep((s) => s + 1)}
            className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-white hover:border-cyan transition-colors"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Section preview container */}
      <div className="rounded-xl bg-[#050505] border border-white/10 px-4 py-6 overflow-hidden space-y-5">
        <h3 className="font-display text-lg font-black uppercase leading-tight text-white break-words">
          {mainHeading.trim() || DEFAULT_MAIN_HEADING}
        </h3>

        <div
          className="relative h-[225px] flex items-center justify-center"
          style={{ perspective: '760px' }}
        >
          <div
            className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 w-44 h-9 blur-xl opacity-75 transition-all duration-500"
            style={{ background: currentAccent.floorBg }}
          />
          <div
            className="relative h-[196px] transition-transform duration-500 ease-out"
            style={{
              width: `${cubeWidth}px`,
              transformStyle: 'preserve-3d',
              transform: `rotateY(${-step * 90}deg)`,
            }}
          >
            {slots.map((face, slot) => {
              const accentKey = SLOT_ACCENTS[slot] ?? 'pink'
              const accent = ACCENT_META[accentKey]
              const isFront = slot === currentIdx
              return (
                <div
                  key={slot}
                  className="absolute inset-0 rounded-xl border backdrop-blur-sm transition-opacity duration-300"
                  style={{
                    borderColor: accent.border,
                    background: accent.glassBg,
                    boxShadow: isFront ? accent.glowShadow : 'none',
                    opacity: isFront ? 1 : 0.14,
                    transform: `rotateY(${slot * 90}deg) translateZ(${apothem}px)`,
                    backfaceVisibility: 'visible',
                  }}
                >
                  <div
                    className="h-full w-full p-4 flex flex-col justify-between"
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      opacity: isFront ? 1 : 0,
                      transition: 'opacity 220ms ease',
                    }}
                  >
                    <div className="flex justify-end">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/65">
                        <Maximize2 size={10} />
                      </span>
                    </div>

                    {face ? (
                      <div className="rounded-lg bg-black/45 px-2.5 py-2 space-y-1.5">
                        <h4 className="font-display text-xs font-black uppercase text-white line-clamp-2">
                          {face.title.trim() || 'Face heading'}
                        </h4>
                        <p className="text-[11px] leading-snug text-white/80 line-clamp-4">
                          {face.body.trim() || 'Face info text'}
                        </p>
                      </div>
                    ) : (
                      <div className="m-auto text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                        Hidden Face
                      </div>
                    )}

                    <div className="pt-1 border-t border-white/10 text-right">
                      <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/55">
                        Tap to enlarge
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AboutCubeAdmin() {
  const [mainHeading, setMainHeading] = useState('')
  const [savedHeading, setSavedHeading] = useState('')
  const [savingHeading, setSavingHeading] = useState(false)

  const [faces, setFaces] = useState<CubeFaceRow[]>([])
  const [dirtyMap, setDirtyMap] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [seeding, setSeeding] = useState(false)
  const [reorderingId, setReorderingId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [selectedIdx, setSelectedIdx] = useState(0)

  useEffect(() => {
    fetchAll()
  }, [])

  async function fetchAll() {
    setLoading(true)
    const [headingRes, facesRes] = await Promise.all([
      supabase.from('settings').select('value').eq('key', 'about_heading').maybeSingle(),
      supabase
        .from('about_cube_faces')
        .select('id, sort_order, title, body, is_visible, created_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
    ])

    if (headingRes.error) {
      toast.error('Failed to load main heading: ' + headingRes.error.message)
    } else {
      const val = headingRes.data?.value ?? ''
      setMainHeading(val)
      setSavedHeading(val)
    }

    if (facesRes.error) {
      toast.error('Failed to load cube faces: ' + facesRes.error.message)
    } else {
      setFaces((facesRes.data ?? []) as CubeFaceRow[])
      setDirtyMap({})
    }

    setLoading(false)
  }

  const visibleFaces = useMemo(() => faces.filter((f) => f.is_visible), [faces])

  async function saveMainHeading(e: React.FormEvent) {
    e.preventDefault()
    setSavingHeading(true)
    const trimmed = mainHeading.trim()
    const { error } = await supabase
      .from('settings')
      .upsert([{ key: 'about_heading', value: trimmed }], { onConflict: 'key' })

    if (error) {
      toast.error('Failed to save main heading: ' + error.message)
    } else {
      setMainHeading(trimmed)
      setSavedHeading(trimmed)
      toast.success('Main heading saved!')
    }
    setSavingHeading(false)
  }

  function updateLocalFace(id: string, field: 'title' | 'body', value: string) {
    setFaces((prev) => prev.map((f) => (f.id === id ? { ...f, [field]: value } : f)))
    setDirtyMap((prev) => ({ ...prev, [id]: true }))
  }

  async function saveFace(face: CubeFaceRow) {
    if (!face.title.trim() || !face.body.trim()) {
      toast.error('Face heading and info are both required.')
      return
    }
    setSavingId(face.id)
    const { error } = await supabase
      .from('about_cube_faces')
      .update({
        title: face.title.trim(),
        body: face.body.trim(),
      })
      .eq('id', face.id)

    if (error) {
      toast.error('Failed to save face: ' + error.message)
    } else {
      setDirtyMap((prev) => ({ ...prev, [face.id]: false }))
      toast.success('Cube face saved!')
    }
    setSavingId(null)
  }

  async function toggleVisibility(face: CubeFaceRow) {
    setTogglingId(face.id)
    const nextVisible = !face.is_visible
    const { error } = await supabase
      .from('about_cube_faces')
      .update({ is_visible: nextVisible })
      .eq('id', face.id)

    if (error) {
      toast.error('Failed to toggle visibility: ' + error.message)
    } else {
      setFaces((prev) =>
        prev.map((f) => (f.id === face.id ? { ...f, is_visible: nextVisible } : f)),
      )
      toast.success(nextVisible ? 'Face set to visible.' : 'Face hidden.')
    }
    setTogglingId(null)
  }

  async function moveFace(index: number, direction: -1 | 1) {
    const swapIdx = index + direction
    if (swapIdx < 0 || swapIdx >= faces.length) return
    const current = faces[index]
    const target = faces[swapIdx]
    if (!current || !target) return

    setReorderingId(current.id)
    const nextList = [...faces]
    nextList[index] = target
    nextList[swapIdx] = current
    const normalized = nextList.map((row, idx) => ({ ...row, sort_order: idx }))
    setFaces(normalized)
    setSelectedIdx(swapIdx)

    const results = await Promise.all(
      normalized
        .filter((r) => r.id === current.id || r.id === target.id)
        .map((r) =>
          supabase
            .from('about_cube_faces')
            .update({ sort_order: r.sort_order })
            .eq('id', r.id),
        ),
    )

    const err = results.find((r) => r.error)?.error
    if (err) {
      toast.error('Failed to reorder: ' + err.message)
      await fetchAll()
    } else {
      toast.success('Face order updated!')
    }
    setReorderingId(null)
  }

  async function seedMissingFaces() {
    if (faces.length >= 4) return
    setSeeding(true)
    const needed = DEFAULT_SEED_FACES.slice(faces.length).map((row, offset) => ({
      ...row,
      sort_order: faces.length + offset,
    }))
    const { error } = await supabase.from('about_cube_faces').insert(needed)
    if (error) {
      toast.error('Failed to seed faces: ' + error.message)
    } else {
      toast.success('Added default faces!')
      await fetchAll()
    }
    setSeeding(false)
  }

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-6xl mx-auto">
        <div className="animate-pulse space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-charcoal rounded-2xl border border-border" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-8">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-cyan tracking-[0.3em] uppercase mb-2">
            01 — About Cube
          </p>
          <h1 className="font-display text-3xl font-black uppercase flex items-center gap-3">
            <Box className="text-pink" size={28} />
            About Section & Cube
          </h1>
          <p className="text-muted-foreground text-sm mt-2">
            Edit the main About heading and the 4 cube faces shown on the sideways rotating glass cube.
          </p>
        </div>

        {faces.length < 4 && (
          <button
            type="button"
            onClick={seedMissingFaces}
            disabled={seeding}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-cyan/50 text-cyan font-mono text-xs uppercase tracking-wider hover:bg-cyan/10 disabled:opacity-50 transition-all"
          >
            <RotateCcw size={14} />
            {seeding ? 'Seeding…' : `Populate ${4 - faces.length} Face${4 - faces.length === 1 ? '' : 's'}`}
          </button>
        )}
      </div>

      {/* Visibility note banner */}
      {visibleFaces.length !== 4 ? (
        <div className="rounded-2xl border border-yellow/50 bg-yellow/10 px-5 py-4 flex items-start gap-3 text-yellow">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <div className="text-sm space-y-1">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider">
              {visibleFaces.length} visible face{visibleFaces.length === 1 ? '' : 's'} active (the cube expects exactly 4)
            </p>
            <p className="text-xs text-white/80 leading-relaxed">
              The sideways 3D cube rotates across 4 faces. Toggle visibility below so exactly 4 faces are active.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-cyan/40 bg-cyan/10 px-5 py-3.5 flex items-center gap-3 text-cyan">
          <CheckCircle2 size={17} className="shrink-0" />
          <p className="font-mono text-xs uppercase tracking-wider">
            4 of 4 visible faces active — all four cube sides are ready.
          </p>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] items-start">
        <div className="space-y-6">
          {/* Main heading setting (saves to settings.about_heading) */}
          <form
            onSubmit={saveMainHeading}
            className="bg-charcoal border border-border rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <label
                htmlFor="about-main-heading"
                className="font-display text-sm font-bold uppercase text-white"
              >
                Main heading
              </label>
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                settings.about_heading
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="about-main-heading"
                type="text"
                value={mainHeading}
                onChange={(e) => setMainHeading(e.target.value)}
                placeholder={DEFAULT_MAIN_HEADING}
                className="flex-1 bg-background border border-border rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all"
              />
              <button
                type="submit"
                disabled={savingHeading || mainHeading.trim() === savedHeading.trim()}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-mono text-xs font-semibold uppercase tracking-widest bg-cyan text-background hover:bg-cyan/90 disabled:opacity-40 transition-all shrink-0"
              >
                {savingHeading ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {savingHeading ? 'Saving…' : 'Save Heading'}
              </button>
            </div>
          </form>

          {/* 4 Face cards (Face 1 to 4) */}
          <div className="space-y-4">
            {faces.map((face, idx) => {
              const accentKey = SLOT_ACCENTS[idx % 4] ?? 'pink'
              const accent = ACCENT_META[accentKey]
              const charCount = face.body.length
              const overLimit = charCount > SUGGESTED_BODY_LIMIT
              const isDirty = Boolean(dirtyMap[face.id])

              return (
                <div
                  key={face.id}
                  onFocus={() => setSelectedIdx(idx)}
                  onClick={() => setSelectedIdx(idx)}
                  className={`bg-charcoal border rounded-2xl p-5 space-y-4 transition-all ${
                    selectedIdx === idx ? 'border-cyan/70 ring-1 ring-cyan/25' : 'border-border'
                  } ${!face.is_visible ? 'opacity-65' : ''}`}
                >
                  {/* Card header: face number, reorder, visibility, save */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: accent.dotBg }}
                      />
                      <span className="font-display text-sm font-bold uppercase text-white">
                        Face {idx + 1}
                      </span>
                      <span
                        className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded border ${
                          face.is_visible
                            ? 'border-cyan/35 bg-cyan/10 text-cyan'
                            : 'border-border bg-background text-muted-foreground'
                        }`}
                      >
                        {face.is_visible ? 'Visible' : 'Hidden'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveFace(idx, -1)}
                        disabled={idx === 0 || reorderingId !== null}
                        aria-label={`Move Face ${idx + 1} up`}
                        className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-white disabled:opacity-30 transition-colors"
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveFace(idx, 1)}
                        disabled={idx >= faces.length - 1 || reorderingId !== null}
                        aria-label={`Move Face ${idx + 1} down`}
                        className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-white disabled:opacity-30 transition-colors"
                      >
                        <ChevronDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleVisibility(face)}
                        disabled={togglingId === face.id}
                        aria-label={face.is_visible ? `Hide Face ${idx + 1}` : `Show Face ${idx + 1}`}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-[10px] uppercase transition-colors ${
                          face.is_visible
                            ? 'border-cyan/40 text-cyan hover:bg-cyan/10'
                            : 'border-border text-muted-foreground hover:text-white'
                        }`}
                      >
                        {face.is_visible ? <Eye size={13} /> : <EyeOff size={13} />}
                        {face.is_visible ? 'Shown' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => saveFace(face)}
                        disabled={savingId === face.id || !isDirty}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan text-background font-mono text-[11px] font-semibold uppercase tracking-wider hover:bg-cyan/90 disabled:opacity-35 transition-all"
                      >
                        {savingId === face.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Save size={12} />
                        )}
                        Save
                      </button>
                    </div>
                  </div>

                  {/* Face heading */}
                  <div>
                    <label
                      htmlFor={`face-title-${face.id}`}
                      className="block font-mono text-xs text-muted-foreground uppercase tracking-widest mb-1.5"
                    >
                      Face heading
                    </label>
                    <input
                      id={`face-title-${face.id}`}
                      type="text"
                      value={face.title}
                      onChange={(e) => updateLocalFace(face.id, 'title', e.target.value)}
                      placeholder={`Face ${idx + 1} heading`}
                      className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all"
                    />
                  </div>

                  {/* Info textarea + suggested ~280 char counter */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor={`face-body-${face.id}`}
                        className="block font-mono text-xs text-muted-foreground uppercase tracking-widest"
                      >
                        Info
                      </label>
                      <span
                        className={`font-mono text-[10px] ${
                          overLimit ? 'text-yellow' : 'text-muted-foreground'
                        }`}
                      >
                        {charCount} / {SUGGESTED_BODY_LIMIT} suggested
                      </span>
                    </div>
                    <textarea
                      id={`face-body-${face.id}`}
                      rows={3}
                      value={face.body}
                      onChange={(e) => updateLocalFace(face.id, 'body', e.target.value)}
                      placeholder="Write concise info text for this cube face..."
                      className="w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan/50 focus:border-cyan transition-all resize-y"
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Sticky live Y-axis mini-preview */}
        <div className="lg:sticky lg:top-6">
          <CubeYMiniPreview
            mainHeading={mainHeading}
            faces={faces}
            selectedIndex={selectedIdx}
          />
        </div>
      </div>
    </div>
  )
}
