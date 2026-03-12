import { useEffect, useRef, useState } from 'react'
import type { Player } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'

interface ScoreCorrectionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function ScoreCorrectionDialog({ open, onOpenChange, onSaved }: ScoreCorrectionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<Player[]>([])
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null)
  const [gameweek, setGameweek] = useState(1)
  const [originalPoints, setOriginalPoints] = useState<number | null>(null)
  const [correctedPoints, setCorrectedPoints] = useState(0)
  const [reason, setReason] = useState('')
  const [applyImmediately, setApplyImmediately] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fetchingOriginal, setFetchingOriginal] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (!search || search.length < 2) {
      setResults([])
      return
    }
    const timeout = setTimeout(async () => {
      const { data } = await supabase
        .from('players')
        .select('id, name, firstname, lastname, age, nationality, photo_url, team_id, position, number, rating, updated_at')
        .ilike('name', `%${search}%`)
        .limit(10)
      setResults((data as Player[]) ?? [])
    }, 300)
    return () => clearTimeout(timeout)
  }, [search])

  useEffect(() => {
    if (!selectedPlayer) return
    setFetchingOriginal(true)
    supabase
      .from('player_gameweek_points')
      .select('total_points')
      .eq('player_id', selectedPlayer.id)
      .eq('gameweek', gameweek)
      .maybeSingle()
      .then(({ data }) => {
        setOriginalPoints(data?.total_points ?? null)
        setFetchingOriginal(false)
      })
  }, [selectedPlayer, gameweek])

  function resetForm() {
    setSearch('')
    setResults([])
    setSelectedPlayer(null)
    setGameweek(1)
    setOriginalPoints(null)
    setCorrectedPoints(0)
    setReason('')
    setApplyImmediately(false)
  }

  function handleClose() {
    resetForm()
    onOpenChange(false)
  }

  async function handleSave() {
    if (!selectedPlayer || !reason.trim()) return
    setSaving(true)

    const correction = {
      player_id: selectedPlayer.id,
      gameweek,
      season_id: 26027,
      fixture_id: 0,
      original_points: originalPoints ?? 0,
      corrected_points: correctedPoints,
      reason: reason.trim(),
      applied: applyImmediately,
      applied_at: applyImmediately ? new Date().toISOString() : null,
    }

    const { error } = await supabase.from('score_corrections').insert(correction)

    if (error) {
      alert(`Failed to save: ${error.message}`)
      setSaving(false)
      return
    }

    if (applyImmediately) {
      await supabase
        .from('player_gameweek_points')
        .update({ total_points: correctedPoints })
        .eq('player_id', selectedPlayer.id)
        .eq('gameweek', gameweek)
    }

    await logAdminAction('score_correction', 'score_corrections', String(selectedPlayer.id), undefined, correction)

    setSaving(false)
    resetForm()
    onOpenChange(false)
    onSaved()
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      className="rounded-lg border border-border bg-card p-0 shadow-lg backdrop:bg-black/50"
    >
      <div className="w-full max-w-lg p-6">
        <h2 className="text-lg font-semibold text-foreground">New Score Correction</h2>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground">Player</label>
            {selectedPlayer ? (
              <div className="mt-1 flex items-center justify-between rounded border border-border px-3 py-2">
                <span className="text-sm">{selectedPlayer.name} ({selectedPlayer.position})</span>
                <button onClick={() => { setSelectedPlayer(null); setSearch('') }} className="text-xs text-red-600 hover:underline">Change</button>
              </div>
            ) : (
              <div className="relative mt-1">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search player by name..."
                  className="w-full rounded border border-border bg-card px-3 py-2 text-sm text-foreground"
                />
                {results.length > 0 && (
                  <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-auto rounded border border-border bg-card shadow-lg">
                    {results.map((p) => (
                      <li
                        key={p.id}
                        onClick={() => { setSelectedPlayer(p); setResults([]); setSearch(p.name) }}
                        className="cursor-pointer px-3 py-2 text-sm hover:bg-muted"
                      >
                        {p.name} — {p.position}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground">Gameweek</label>
            <input
              type="number"
              min={1}
              max={38}
              value={gameweek}
              onChange={(e) => setGameweek(Number(e.target.value))}
              className="mt-1 w-24 rounded border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground">Original Points</label>
            <p className="mt-1 text-sm text-muted-foreground">
              {fetchingOriginal ? 'Loading...' : originalPoints !== null ? originalPoints : 'No record found'}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground">Corrected Points</label>
            <input
              type="number"
              value={correctedPoints}
              onChange={(e) => setCorrectedPoints(Number(e.target.value))}
              className="mt-1 w-24 rounded border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground">Reason</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
              placeholder="Explain the reason for this correction..."
              className="mt-1 w-full rounded border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={applyImmediately}
              onChange={(e) => setApplyImmediately(e.target.checked)}
              className="rounded border-border"
            />
            <span className="text-sm text-foreground">Apply immediately</span>
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={handleClose}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!selectedPlayer || !reason.trim() || saving}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Correction'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
