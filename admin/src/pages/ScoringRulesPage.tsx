import { useState } from 'react'
import type { ScoringRule } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { DataTable } from '@/components/shared/DataTable'
import type { Column } from '@/components/shared/DataTable'

const SEASON_ID = 26027

export function ScoringRulesPage() {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editPoints, setEditPoints] = useState(0)
  const [editDescription, setEditDescription] = useState('')
  const [saving, setSaving] = useState(false)

  const { data: rules, isLoading, refetch } = useSupabaseQuery<ScoringRule>('scoring_rules', {
    filters: [{ column: 'season_id', operator: 'eq', value: SEASON_ID }],
    orderBy: { column: 'rule_key', ascending: true },
    pageSize: 100,
  })

  function startEdit(rule: ScoringRule) {
    setEditingId(rule.id)
    setEditPoints(rule.points)
    setEditDescription(rule.description ?? '')
  }

  function cancelEdit() {
    setEditingId(null)
    setEditPoints(0)
    setEditDescription('')
  }

  async function saveEdit(rule: ScoringRule) {
    setSaving(true)
    const { error } = await supabase
      .from('scoring_rules')
      .update({ points: editPoints, description: editDescription })
      .eq('id', rule.id)

    if (error) {
      alert(`Save failed: ${error.message}`)
      setSaving(false)
      return
    }

    await logAdminAction(
      'update_scoring_rule',
      'scoring_rules',
      rule.id,
      { points: rule.points, description: rule.description },
      { points: editPoints, description: editDescription }
    )

    setSaving(false)
    setEditingId(null)
    refetch()
  }

  const columns: Column<ScoringRule>[] = [
    {
      header: 'Rule Key',
      accessor: 'rule_key',
      render: (row) => (
        <span className="font-mono text-sm font-medium">{row.rule_key}</span>
      ),
    },
    {
      header: 'Position',
      accessor: 'position',
      render: (row) => (
        <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
          {row.position || 'All'}
        </span>
      ),
    },
    {
      header: 'Points',
      accessor: 'points',
      render: (row) =>
        editingId === row.id ? (
          <input
            type="number"
            value={editPoints}
            onChange={(e) => setEditPoints(Number(e.target.value))}
            className="w-20 rounded border border-border bg-card px-2 py-1 text-sm text-foreground"
          />
        ) : (
          <span className="font-semibold">{row.points}</span>
        ),
    },
    {
      header: 'Description',
      accessor: 'description',
      render: (row) =>
        editingId === row.id ? (
          <input
            type="text"
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            className="w-full rounded border border-border bg-card px-2 py-1 text-sm text-foreground"
          />
        ) : (
          <span className="text-muted-foreground">{row.description ?? '—'}</span>
        ),
    },
    {
      header: 'Actions',
      accessor: 'id',
      render: (row) =>
        editingId === row.id ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => saveEdit(row)}
              disabled={saving}
              className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button
              onClick={cancelEdit}
              className="rounded border border-border px-3 py-1 text-xs font-medium text-foreground hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => startEdit(row)}
            className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            Edit
          </button>
        ),
    },
  ]

  return (
    <div>
      <div>
        <h2 className="text-2xl font-bold text-foreground">Scoring Rules</h2>
        <p className="mt-1 text-muted-foreground">
          Configure fantasy scoring rules and point values.
        </p>
      </div>

      <div className="mt-4 rounded-md border border-yellow-300 bg-yellow-50 px-4 py-3">
        <p className="text-sm font-medium text-yellow-800">
          Changes apply to future gameweeks only. Already calculated scores are not affected.
        </p>
      </div>

      <div className="mt-4">
        <DataTable
          columns={columns}
          data={rules}
          isLoading={isLoading}
        />
      </div>
    </div>
  )
}
