import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import type { Player, Team } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'

interface PlayerFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  player?: Player
  teams: Team[]
  onSaved: () => void
}

const POSITIONS = ['GK', 'DEF', 'MID', 'FWD']

export function PlayerFormDialog({ open, onOpenChange, player, teams, onSaved }: PlayerFormDialogProps) {
  const isEdit = !!player
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: '',
    firstname: '',
    lastname: '',
    team_id: '',
    position: 'MID',
    number: '',
    nationality: '',
    age: '',
    photo_url: '',
  })

  useEffect(() => {
    if (player) {
      setForm({
        name: player.name,
        firstname: player.firstname,
        lastname: player.lastname,
        team_id: String(player.team_id),
        position: player.position,
        number: player.number != null ? String(player.number) : '',
        nationality: player.nationality,
        age: String(player.age),
        photo_url: player.photo_url ?? '',
      })
    } else {
      setForm({ name: '', firstname: '', lastname: '', team_id: '', position: 'MID', number: '', nationality: '', age: '', photo_url: '' })
    }
  }, [player, open])

  function update(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSave() {
    if (!form.name || !form.team_id) return
    setSaving(true)
    const payload = {
      name: form.name,
      firstname: form.firstname,
      lastname: form.lastname,
      team_id: Number(form.team_id),
      position: form.position,
      number: form.number ? Number(form.number) : null,
      nationality: form.nationality,
      age: form.age ? Number(form.age) : 0,
      photo_url: form.photo_url || null,
    }

    if (isEdit) {
      await supabase.from('players').update(payload).eq('id', player.id)
      await logAdminAction('update_player', 'players', String(player.id), undefined, payload)
    } else {
      const { data } = await supabase.from('players').insert(payload).select('id').single()
      if (data) await logAdminAction('create_player', 'players', String(data.id), undefined, payload)
    }

    setSaving(false)
    onSaved()
    onOpenChange(false)
  }

  if (!open) return null

  const inputClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring'
  const labelClass = 'block text-sm font-medium text-foreground mb-1'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={() => onOpenChange(false)} />
      <div className="relative z-10 w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-foreground">{isEdit ? 'Edit Player' : 'Add Player'}</h3>
          <button onClick={() => onOpenChange(false)} className="text-muted-foreground hover:text-foreground"><X size={20} /></button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Display Name *</label>
            <input className={inputClass} value={form.name} onChange={(e) => update('name', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>First Name</label>
            <input className={inputClass} value={form.firstname} onChange={(e) => update('firstname', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Last Name</label>
            <input className={inputClass} value={form.lastname} onChange={(e) => update('lastname', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Team *</label>
            <select className={inputClass} value={form.team_id} onChange={(e) => update('team_id', e.target.value)}>
              <option value="">Select team</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Position</label>
            <select className={inputClass} value={form.position} onChange={(e) => update('position', e.target.value)}>
              {POSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Number</label>
            <input className={inputClass} type="number" value={form.number} onChange={(e) => update('number', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Nationality</label>
            <input className={inputClass} value={form.nationality} onChange={(e) => update('nationality', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Age</label>
            <input className={inputClass} type="number" value={form.age} onChange={(e) => update('age', e.target.value)} />
          </div>
          <div className="col-span-2">
            <label className={labelClass}>Photo URL</label>
            <input className={inputClass} value={form.photo_url} onChange={(e) => update('photo_url', e.target.value)} placeholder="https://..." />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => onOpenChange(false)} className="rounded-md border border-input px-4 py-2 text-sm text-foreground hover:bg-accent transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !form.name || !form.team_id}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving...' : isEdit ? 'Update' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  )
}
