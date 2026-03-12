import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import type { Team } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'

interface TeamFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  team?: Team
  onSaved: () => void
}

export function TeamFormDialog({ open, onOpenChange, team, onSaved }: TeamFormDialogProps) {
  const isEdit = !!team
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: '',
    short_name: '',
    logo_url: '',
    venue_name: '',
    venue_city: '',
    founded: '',
    primary_color: '#000000',
  })

  useEffect(() => {
    if (team) {
      setForm({
        name: team.name,
        short_name: team.short_name,
        logo_url: team.logo_url ?? '',
        venue_name: team.venue_name ?? '',
        venue_city: team.venue_city ?? '',
        founded: team.founded != null ? String(team.founded) : '',
        primary_color: team.primary_color ?? '#000000',
      })
    } else {
      setForm({ name: '', short_name: '', logo_url: '', venue_name: '', venue_city: '', founded: '', primary_color: '#000000' })
    }
  }, [team, open])

  function update(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSave() {
    if (!form.name || !form.short_name) return
    setSaving(true)
    const payload = {
      name: form.name,
      short_name: form.short_name,
      logo_url: form.logo_url || null,
      venue_name: form.venue_name || null,
      venue_city: form.venue_city || null,
      founded: form.founded ? Number(form.founded) : null,
      primary_color: form.primary_color || null,
    }

    if (isEdit) {
      await supabase.from('teams').update(payload).eq('id', team.id)
      await logAdminAction('update_team', 'teams', String(team.id), undefined, payload)
    } else {
      const { data } = await supabase.from('teams').insert(payload).select('id').single()
      if (data) await logAdminAction('create_team', 'teams', String(data.id), undefined, payload)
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
          <h3 className="text-lg font-semibold text-foreground">{isEdit ? 'Edit Team' : 'Add Team'}</h3>
          <button onClick={() => onOpenChange(false)} className="text-muted-foreground hover:text-foreground"><X size={20} /></button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Name *</label>
            <input className={inputClass} value={form.name} onChange={(e) => update('name', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Short Name *</label>
            <input className={inputClass} value={form.short_name} onChange={(e) => update('short_name', e.target.value)} />
          </div>
          <div className="col-span-2">
            <label className={labelClass}>Logo URL</label>
            <input className={inputClass} value={form.logo_url} onChange={(e) => update('logo_url', e.target.value)} placeholder="https://..." />
          </div>
          <div>
            <label className={labelClass}>Venue Name</label>
            <input className={inputClass} value={form.venue_name} onChange={(e) => update('venue_name', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Venue City</label>
            <input className={inputClass} value={form.venue_city} onChange={(e) => update('venue_city', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Founded</label>
            <input className={inputClass} type="number" value={form.founded} onChange={(e) => update('founded', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Primary Color</label>
            <div className="flex items-center gap-2">
              <input type="color" value={form.primary_color} onChange={(e) => update('primary_color', e.target.value)} className="h-10 w-10 cursor-pointer rounded border border-input" />
              <input className={inputClass} value={form.primary_color} onChange={(e) => update('primary_color', e.target.value)} />
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => onOpenChange(false)} className="rounded-md border border-input px-4 py-2 text-sm text-foreground hover:bg-accent transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !form.name || !form.short_name}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving...' : isEdit ? 'Update' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  )
}
