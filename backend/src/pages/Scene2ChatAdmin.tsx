import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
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
  Smartphone,
  Trash2,
  X,
} from 'lucide-react'
import ConfirmDialog from '@/components/ConfirmDialog'

type TurnKind = 'out' | 'in' | 'separator' | 'cards'

interface ChatTurnRow {
  id: string
  sort_order: number
  kind: TurnKind
  text: string | null
  seen_label: boolean
  threshold: number
  pre_delay_ms: number
  typing_ms: number
  is_visible: boolean
  created_at: string
}

interface InfoCardRow {
  id: string
  sort_order: number
  card_number: string
  title: string
  teaser: string
  body: string
  is_visible: boolean
  created_at: string
}

interface ProfileSettings {
  scene2_profile_name: string
  scene2_profile_status: string
  scene2_timestamp_label: string
  scene2_input_placeholder: string
}

const DEFAULT_PROFILE: ProfileSettings = {
  scene2_profile_name: 'GenZone',
  scene2_profile_status: 'Active now',
  scene2_timestamp_label: 'TODAY',
  scene2_input_placeholder: 'Message…',
}

const KIND_BADGES: Record<TurnKind, string> = {
  out: 'border-purple-400/40 bg-purple-500/15 text-purple-200',
  in: 'border-cyan/40 bg-cyan/15 text-cyan',
  separator: 'border-yellow/40 bg-yellow/15 text-yellow',
  cards: 'border-pink/40 bg-pink/15 text-pink',
}

const EMPTY_TURN_FORM = {
  kind: 'out' as TurnKind,
  text: '',
  seen_label: false,
  threshold: '0.50',
  pre_delay_ms: '600',
  typing_ms: '1000',
  is_visible: true,
}

const EMPTY_CARD_FORM = {
  card_number: '05',
  title: '',
  teaser: '',
  body: '',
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

export default function Scene2ChatAdmin() {
  const [loading, setLoading] = useState(true)
  const [missingSql, setMissingSql] = useState(false)

  const [profile, setProfile] = useState<ProfileSettings>(DEFAULT_PROFILE)
  const [savingProfile, setSavingProfile] = useState(false)

  const [turns, setTurns] = useState<ChatTurnRow[]>([])
  const [cards, setCards] = useState<InfoCardRow[]>([])

  // Turn modal/inline editor
  const [editingTurnId, setEditingTurnId] = useState<string | null>(null)
  const [turnFormOpen, setTurnFormOpen] = useState(false)
  const [turnForm, setTurnForm] = useState(EMPTY_TURN_FORM)
  const [savingTurn, setSavingTurn] = useState(false)
  const [deleteTurnTarget, setDeleteTurnTarget] = useState<ChatTurnRow | null>(null)

  // Card editor
  const [editingCardId, setEditingCardId] = useState<string | null>(null)
  const [cardFormOpen, setCardFormOpen] = useState(false)
  const [cardForm, setCardForm] = useState(EMPTY_CARD_FORM)
  const [savingCard, setSavingCard] = useState(false)
  const [deleteCardTarget, setDeleteCardTarget] = useState<InfoCardRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function loadAll() {
    setLoading(true)
    try {
      const [settingsRes, turnsRes, cardsRes] = await Promise.all([
        supabase
          .from('settings')
          .select('key, value')
          .in('key', [
            'scene2_profile_name',
            'scene2_profile_status',
            'scene2_timestamp_label',
            'scene2_input_placeholder',
          ]),
        supabase
          .from('scene2_chat_turns')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('scene2_info_cards')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
      ])

      if (!settingsRes.error && Array.isArray(settingsRes.data)) {
        const next: ProfileSettings = { ...DEFAULT_PROFILE }
        for (const row of settingsRes.data as Array<{ key: string; value: string }>) {
          if (row.key in next && typeof row.value === 'string') {
            next[row.key as keyof ProfileSettings] = row.value
          }
        }
        setProfile(next)
      }

      const missing = isMissingTableError(turnsRes.error) || isMissingTableError(cardsRes.error)
      setMissingSql(missing)

      if (!turnsRes.error && Array.isArray(turnsRes.data)) {
        setTurns(turnsRes.data as ChatTurnRow[])
      }
      if (!cardsRes.error && Array.isArray(cardsRes.data)) {
        setCards(cardsRes.data as InfoCardRow[])
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault()
    setSavingProfile(true)
    const rows = Object.entries(profile).map(([key, value]) => ({ key, value: value.trim() }))
    const { error } = await supabase.from('settings').upsert(rows, { onConflict: 'key' })
    setSavingProfile(false)
    if (error) {
      toast.error(`Failed to save profile settings: ${error.message}`)
      return
    }
    toast.success('Phone profile & labels saved.')
  }

  function openNewTurn() {
    setEditingTurnId(null)
    const lastThresh = turns[turns.length - 1]?.threshold ?? 0.05
    setTurnForm({
      ...EMPTY_TURN_FORM,
      threshold: Math.min(0.9, Number(lastThresh) + 0.08).toFixed(2),
    })
    setTurnFormOpen(true)
  }

  function openEditTurn(row: ChatTurnRow) {
    setEditingTurnId(row.id)
    setTurnForm({
      kind: row.kind,
      text: row.text ?? '',
      seen_label: row.seen_label,
      threshold: String(row.threshold),
      pre_delay_ms: String(row.pre_delay_ms),
      typing_ms: String(row.typing_ms),
      is_visible: row.is_visible,
    })
    setTurnFormOpen(true)
  }

  async function handleSaveTurn(e: FormEvent) {
    e.preventDefault()
    if (turnForm.kind !== 'cards' && !turnForm.text.trim()) {
      toast.error('Message text is required for chat turns.')
      return
    }
    setSavingTurn(true)
    const payload = {
      kind: turnForm.kind,
      text: turnForm.kind === 'cards' ? null : turnForm.text.trim(),
      seen_label: turnForm.kind === 'out' ? turnForm.seen_label : false,
      threshold: Math.max(0.02, Math.min(0.9, Number(turnForm.threshold) || 0.1)),
      pre_delay_ms: Math.max(0, Math.min(5000, Number(turnForm.pre_delay_ms) || 600)),
      typing_ms: Math.max(0, Math.min(5000, Number(turnForm.typing_ms) || 1000)),
      is_visible: turnForm.is_visible,
    }

    const res = editingTurnId
      ? await supabase.from('scene2_chat_turns').update(payload).eq('id', editingTurnId)
      : await supabase.from('scene2_chat_turns').insert({ ...payload, sort_order: turns.length })

    setSavingTurn(false)
    if (res.error) {
      toast.error(`Failed to save turn: ${res.error.message}`)
      return
    }
    toast.success(editingTurnId ? 'Chat turn updated.' : 'Chat turn added.')
    setTurnFormOpen(false)
    loadAll()
  }

  async function moveTurn(idx: number, dir: -1 | 1) {
    const swapIdx = idx + dir
    const a = turns[idx]
    const b = turns[swapIdx]
    if (!a || !b) return
    const [r1, r2] = await Promise.all([
      supabase.from('scene2_chat_turns').update({ sort_order: swapIdx }).eq('id', a.id),
      supabase.from('scene2_chat_turns').update({ sort_order: idx }).eq('id', b.id),
    ])
    if (r1.error || r2.error) {
      toast.error('Could not reorder chat turns.')
      return
    }
    loadAll()
  }

  async function toggleTurnVisibility(row: ChatTurnRow) {
    const { error } = await supabase
      .from('scene2_chat_turns')
      .update({ is_visible: !row.is_visible })
      .eq('id', row.id)
    if (error) {
      toast.error(`Could not update visibility: ${error.message}`)
      return
    }
    loadAll()
  }

  async function confirmDeleteTurn() {
    if (!deleteTurnTarget) return
    setDeleting(true)
    const { error } = await supabase.from('scene2_chat_turns').delete().eq('id', deleteTurnTarget.id)
    setDeleting(false)
    setDeleteTurnTarget(null)
    if (error) {
      toast.error(`Delete failed: ${error.message}`)
      return
    }
    toast.success('Chat turn deleted.')
    loadAll()
  }

  function openNewCard() {
    setEditingCardId(null)
    const nextNum = String(cards.length + 1).padStart(2, '0')
    setCardForm({ ...EMPTY_CARD_FORM, card_number: nextNum })
    setCardFormOpen(true)
  }

  function openEditCard(row: InfoCardRow) {
    setEditingCardId(row.id)
    setCardForm({
      card_number: row.card_number,
      title: row.title,
      teaser: row.teaser,
      body: row.body,
      is_visible: row.is_visible,
    })
    setCardFormOpen(true)
  }

  async function handleSaveCard(e: FormEvent) {
    e.preventDefault()
    if (!cardForm.title.trim() || !cardForm.body.trim()) {
      toast.error('Title and expanded body are required.')
      return
    }
    setSavingCard(true)
    const payload = {
      card_number: cardForm.card_number.trim() || '01',
      title: cardForm.title.trim(),
      teaser: cardForm.teaser.trim(),
      body: cardForm.body.trim(),
      is_visible: cardForm.is_visible,
    }
    const res = editingCardId
      ? await supabase.from('scene2_info_cards').update(payload).eq('id', editingCardId)
      : await supabase.from('scene2_info_cards').insert({ ...payload, sort_order: cards.length })

    setSavingCard(false)
    if (res.error) {
      toast.error(`Failed to save card: ${res.error.message}`)
      return
    }
    toast.success(editingCardId ? 'Info card updated.' : 'Info card added.')
    setCardFormOpen(false)
    loadAll()
  }

  async function moveCard(idx: number, dir: -1 | 1) {
    const swapIdx = idx + dir
    const a = cards[idx]
    const b = cards[swapIdx]
    if (!a || !b) return
    const [r1, r2] = await Promise.all([
      supabase.from('scene2_info_cards').update({ sort_order: swapIdx }).eq('id', a.id),
      supabase.from('scene2_info_cards').update({ sort_order: idx }).eq('id', b.id),
    ])
    if (r1.error || r2.error) {
      toast.error('Could not reorder cards.')
      return
    }
    loadAll()
  }

  async function toggleCardVisibility(row: InfoCardRow) {
    const { error } = await supabase
      .from('scene2_info_cards')
      .update({ is_visible: !row.is_visible })
      .eq('id', row.id)
    if (error) {
      toast.error(`Could not update visibility: ${error.message}`)
      return
    }
    loadAll()
  }

  async function confirmDeleteCard() {
    if (!deleteCardTarget) return
    setDeleting(true)
    const { error } = await supabase.from('scene2_info_cards').delete().eq('id', deleteCardTarget.id)
    setDeleting(false)
    setDeleteCardTarget(null)
    if (error) {
      toast.error(`Delete failed: ${error.message}`)
      return
    }
    toast.success('Info card deleted.')
    loadAll()
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 text-cyan font-mono text-xs uppercase tracking-[0.22em]">
            <Smartphone size={15} />
            Scene 2 · Part A
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-white mt-1">
            Phone Chat &amp; Info Cards
          </h1>
          <p className="font-mono text-xs text-muted-foreground mt-1">
            Manage the DM header labels, scroll-triggered conversation turns, and expandable cards.
          </p>
        </div>
      </div>

      {missingSql && (
        <div className="rounded-2xl border border-yellow/45 bg-yellow/10 p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-yellow shrink-0 mt-0.5" />
          <div className="font-mono text-xs text-yellow/95 leading-relaxed">
            <strong>Database tables missing on this Supabase project.</strong> Run{' '}
            <code className="px-1.5 py-0.5 rounded bg-black/40 text-white">database/19_scene2.sql</code>{' '}
            in the TEST Supabase SQL Editor (`foifnuwpshspbomopgfy`), then refresh this page.
          </div>
        </div>
      )}

      {/* 1. Phone Profile & Labels */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-border bg-charcoal p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-white">Phone Header &amp; Labels</h2>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan/15 border border-cyan/45 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 transition-all disabled:opacity-50"
          >
            {savingProfile ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save Labels
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Profile Name
            </span>
            <input
              value={profile.scene2_profile_name}
              onChange={(e) => setProfile({ ...profile, scene2_profile_name: e.target.value })}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white focus:border-cyan outline-none"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Status Line
            </span>
            <input
              value={profile.scene2_profile_status}
              onChange={(e) => setProfile({ ...profile, scene2_profile_status: e.target.value })}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white focus:border-cyan outline-none"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Timestamp Label
            </span>
            <input
              value={profile.scene2_timestamp_label}
              onChange={(e) => setProfile({ ...profile, scene2_timestamp_label: e.target.value })}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white focus:border-cyan outline-none"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Input Placeholder
            </span>
            <input
              value={profile.scene2_input_placeholder}
              onChange={(e) => setProfile({ ...profile, scene2_input_placeholder: e.target.value })}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white focus:border-cyan outline-none"
            />
          </label>
        </div>
      </form>

      {/* 2. Chat Sequence */}
      <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Chat Turns ({turns.length})</h2>
            <p className="font-mono text-[11px] text-muted-foreground">
              Include one <code className="text-pink">cards</code> turn where the 4 expandable cards appear.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewTurn}
            disabled={missingSql}
            className="inline-flex items-center gap-2 rounded-xl bg-pink/15 border border-pink/45 px-4 py-2 font-mono text-xs text-pink hover:bg-pink/25 transition-all disabled:opacity-40"
          >
            <Plus size={14} /> Add Turn
          </button>
        </div>

        {loading ? (
          <div className="py-10 flex justify-center text-muted-foreground">
            <Loader2 size={20} className="animate-spin" />
          </div>
        ) : (
          <div className="space-y-2">
            {turns.map((row, idx) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/70 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs text-muted-foreground w-5">{idx + 1}</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase shrink-0 ${KIND_BADGES[row.kind]}`}
                  >
                    {row.kind}
                  </span>
                  <div className="min-w-0">
                    <p className="font-sans text-sm text-white truncate">
                      {row.kind === 'cards' ? '[Expandable Info Cards Slot]' : row.text}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      Scroll ≥ {Number(row.threshold).toFixed(2)}
                      {row.seen_label ? ' · Seen' : ''}
                      {!row.is_visible ? ' · Hidden' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveTurn(idx, -1)}
                    aria-label="Move up"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-white disabled:opacity-30"
                  >
                    <ChevronUp size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === turns.length - 1}
                    onClick={() => moveTurn(idx, 1)}
                    aria-label="Move down"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-white disabled:opacity-30"
                  >
                    <ChevronDown size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTurnVisibility(row)}
                    aria-label="Toggle visibility"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-cyan"
                  >
                    {row.is_visible ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditTurn(row)}
                    aria-label="Edit turn"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-white"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTurnTarget(row)}
                    aria-label="Delete turn"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-pink"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Expandable Info Cards */}
      <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Info Cards ({cards.length})</h2>
            <p className="font-mono text-[11px] text-muted-foreground">
              Shown inside the phone DM chat. Visitors can expand multiple cards at once.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCard}
            disabled={missingSql}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan/15 border border-cyan/45 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 transition-all disabled:opacity-40"
          >
            <Plus size={14} /> Add Card
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map((card, idx) => (
            <div
              key={card.id}
              className="rounded-2xl border border-white/12 bg-[#1c1024]/75 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-purple-200">{card.card_number}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveCard(idx, -1)}
                      aria-label="Move card up"
                      className="p-1 text-muted-foreground hover:text-white disabled:opacity-30"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === cards.length - 1}
                      onClick={() => moveCard(idx, 1)}
                      aria-label="Move card down"
                      className="p-1 text-muted-foreground hover:text-white disabled:opacity-30"
                    >
                      <ChevronDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCardVisibility(card)}
                      aria-label="Toggle card visibility"
                      className="p-1 text-muted-foreground hover:text-cyan"
                    >
                      {card.is_visible ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditCard(card)}
                      aria-label="Edit card"
                      className="p-1 text-muted-foreground hover:text-white"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCardTarget(card)}
                      aria-label="Delete card"
                      className="p-1 text-muted-foreground hover:text-pink"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <h3 className="font-sans text-sm font-bold text-white mt-1">{card.title}</h3>
                <p className="font-sans text-xs text-purple-200/80 mt-0.5">{card.teaser}</p>
                <p className="font-sans text-xs text-white/75 mt-2 line-clamp-3 leading-relaxed">
                  {card.body}
                </p>
              </div>
              {!card.is_visible && (
                <span className="font-mono text-[10px] uppercase text-yellow">Hidden</span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Turn Editor Modal */}
      {turnFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveTurn}
            className="w-full max-w-lg rounded-2xl border border-border bg-charcoal p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {editingTurnId ? 'Edit Chat Turn' : 'New Chat Turn'}
              </h3>
              <button
                type="button"
                onClick={() => setTurnFormOpen(false)}
                className="text-muted-foreground hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">Type</span>
                <select
                  value={turnForm.kind}
                  onChange={(e) => setTurnForm({ ...turnForm, kind: e.target.value as TurnKind })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan"
                >
                  <option value="out">out (right purple)</option>
                  <option value="in">in (left dark + typing)</option>
                  <option value="separator">separator (centered)</option>
                  <option value="cards">cards (info cards slot)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  Scroll Threshold (0–0.9)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.02"
                  max="0.9"
                  value={turnForm.threshold}
                  onChange={(e) => setTurnForm({ ...turnForm, threshold: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan"
                />
              </label>
            </div>

            {turnForm.kind !== 'cards' && (
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">Text</span>
                <textarea
                  rows={2}
                  value={turnForm.text}
                  onChange={(e) => setTurnForm({ ...turnForm, text: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  Typing / Pre Delay (ms)
                </span>
                <input
                  type="number"
                  value={turnForm.kind === 'in' ? turnForm.typing_ms : turnForm.pre_delay_ms}
                  onChange={(e) =>
                    setTurnForm(
                      turnForm.kind === 'in'
                        ? { ...turnForm, typing_ms: e.target.value }
                        : { ...turnForm, pre_delay_ms: e.target.value },
                    )
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan"
                />
              </label>

              <div className="flex flex-col justify-end gap-2 pb-1">
                {turnForm.kind === 'out' && (
                  <label className="inline-flex items-center gap-2 font-mono text-xs text-white">
                    <input
                      type="checkbox"
                      checked={turnForm.seen_label}
                      onChange={(e) => setTurnForm({ ...turnForm, seen_label: e.target.checked })}
                    />
                    Show &ldquo;Seen&rdquo; label
                  </label>
                )}
                <label className="inline-flex items-center gap-2 font-mono text-xs text-white">
                  <input
                    type="checkbox"
                    checked={turnForm.is_visible}
                    onChange={(e) => setTurnForm({ ...turnForm, is_visible: e.target.checked })}
                  />
                  Visible
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTurnFormOpen(false)}
                className="rounded-xl border border-border px-4 py-2 font-mono text-xs text-muted-foreground hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingTurn}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan/15 border border-cyan/50 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-50"
              >
                {savingTurn && <Loader2 size={13} className="animate-spin" />}
                Save Turn
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Card Editor Modal */}
      {cardFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveCard}
            className="w-full max-w-lg rounded-2xl border border-border bg-charcoal p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {editingCardId ? 'Edit Info Card' : 'New Info Card'}
              </h3>
              <button
                type="button"
                onClick={() => setCardFormOpen(false)}
                className="text-muted-foreground hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">No.</span>
                <input
                  value={cardForm.card_number}
                  onChange={(e) => setCardForm({ ...cardForm, card_number: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan"
                />
              </label>
              <label className="col-span-3 space-y-1">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">Title</span>
                <input
                  value={cardForm.title}
                  onChange={(e) => setCardForm({ ...cardForm, title: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-mono text-[10px] uppercase text-muted-foreground">Teaser</span>
              <input
                value={cardForm.teaser}
                onChange={(e) => setCardForm({ ...cardForm, teaser: e.target.value })}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  Expanded Body
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {cardForm.body.length} chars
                </span>
              </div>
              <textarea
                rows={4}
                value={cardForm.body}
                onChange={(e) => setCardForm({ ...cardForm, body: e.target.value })}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-sm text-white outline-none focus:border-cyan"
              />
            </label>

            <label className="inline-flex items-center gap-2 font-mono text-xs text-white">
              <input
                type="checkbox"
                checked={cardForm.is_visible}
                onChange={(e) => setCardForm({ ...cardForm, is_visible: e.target.checked })}
              />
              Visible
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCardFormOpen(false)}
                className="rounded-xl border border-border px-4 py-2 font-mono text-xs text-muted-foreground hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCard}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan/15 border border-cyan/50 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-50"
              >
                {savingCard && <Loader2 size={13} className="animate-spin" />}
                Save Card
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTurnTarget)}
        onOpenChange={(open) => !open && setDeleteTurnTarget(null)}
        onConfirm={confirmDeleteTurn}
        title="Delete chat turn?"
        description="This removes the message from the phone DM conversation sequence."
        confirmLabel="Delete"
        loading={deleting}
      />

      <ConfirmDialog
        open={Boolean(deleteCardTarget)}
        onOpenChange={(open) => !open && setDeleteCardTarget(null)}
        onConfirm={confirmDeleteCard}
        title="Delete info card?"
        description={`Remove "${deleteCardTarget?.title ?? ''}" from the phone cards?`}
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  )
}
