import { useMemo, useState } from 'react'
import type { Fixture } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'
import { formatDate } from '@/lib/utils'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { DataTable } from '@/components/shared/DataTable'
import type { Column } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'

const STATUSES = ['scheduled', 'live', 'completed', 'postponed', 'cancelled'] as const

export function MatchesPage() {
  const [gameweek, setGameweek] = useState(1)
  const [confirm, setConfirm] = useState<{
    open: boolean
    title: string
    description: string
    onConfirm: () => void
  }>({ open: false, title: '', description: '', onConfirm: () => {} })

  const { data: teams } = useSupabaseQuery<{ id: number; name: string }>('teams', {
    select: 'id, name',
    pageSize: 100,
  })

  const teamMap = useMemo(() => {
    const map: Record<number, string> = {}
    for (const t of teams) map[t.id] = t.name
    return map
  }, [teams])

  const { data: fixtures, isLoading, refetch } = useSupabaseQuery<Fixture>('cached_fixtures', {
    filters: [{ column: 'round', operator: 'eq', value: String(gameweek) }],
    orderBy: { column: 'starting_at', ascending: true },
    pageSize: 50,
  })

  async function updateFixture(
    fixtureId: number,
    updates: Partial<Pick<Fixture, 'status' | 'transfer_locked'>>,
    actionLabel: string
  ) {
    const original = fixtures.find((f) => f.fixture_id === fixtureId)
    const { error } = await supabase
      .from('cached_fixtures')
      .update(updates)
      .eq('fixture_id', fixtureId)

    if (error) {
      alert(`Update failed: ${error.message}`)
      return
    }

    await logAdminAction(
      actionLabel,
      'cached_fixtures',
      String(fixtureId),
      original as unknown as Record<string, unknown>,
      updates as Record<string, unknown>
    )
    refetch()
  }

  function handleStatusChange(fixture: Fixture, newStatus: string) {
    setConfirm({
      open: true,
      title: 'Change Match Status',
      description: `Change status of ${teamMap[fixture.home_team] ?? fixture.home_team} vs ${teamMap[fixture.away_team] ?? fixture.away_team} from "${fixture.status}" to "${newStatus}"?`,
      onConfirm: () => updateFixture(fixture.fixture_id, { status: newStatus }, `status_change_to_${newStatus}`),
    })
  }

  function handleTransferToggle(fixture: Fixture) {
    const newLocked = !fixture.transfer_locked
    setConfirm({
      open: true,
      title: newLocked ? 'Lock Transfers' : 'Unlock Transfers',
      description: `${newLocked ? 'Lock' : 'Unlock'} transfers for ${teamMap[fixture.home_team] ?? fixture.home_team} vs ${teamMap[fixture.away_team] ?? fixture.away_team}?`,
      onConfirm: () => updateFixture(fixture.fixture_id, { transfer_locked: newLocked }, `transfer_${newLocked ? 'lock' : 'unlock'}`),
    })
  }

  function handleBulkLock(lock: boolean) {
    setConfirm({
      open: true,
      title: lock ? 'Lock All Transfers' : 'Unlock All Transfers',
      description: `${lock ? 'Lock' : 'Unlock'} transfers for all matches in Gameweek ${gameweek}?`,
      onConfirm: async () => {
        const { error } = await supabase
          .from('cached_fixtures')
          .update({ transfer_locked: lock })
          .eq('round', String(gameweek))

        if (error) {
          alert(`Bulk update failed: ${error.message}`)
          return
        }

        await logAdminAction(`bulk_transfer_${lock ? 'lock' : 'unlock'}`, 'cached_fixtures', `gw_${gameweek}`)
        refetch()
      },
    })
  }

  const columns: Column<Fixture>[] = [
    {
      header: 'Home Team',
      accessor: 'home_team',
      render: (row) => teamMap[row.home_team] ?? `Team ${row.home_team}`,
    },
    {
      header: 'Score',
      accessor: 'home_score',
      render: (row) =>
        row.home_score !== null && row.away_score !== null
          ? `${row.home_score} - ${row.away_score}`
          : '- vs -',
    },
    {
      header: 'Away Team',
      accessor: 'away_team',
      render: (row) => teamMap[row.away_team] ?? `Team ${row.away_team}`,
    },
    {
      header: 'Date',
      accessor: 'starting_at',
      render: (row) => formatDate(row.starting_at),
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (row) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={row.status} />
          <select
            value={row.status}
            onChange={(e) => handleStatusChange(row, e.target.value)}
            className="rounded border border-border bg-card px-2 py-1 text-xs text-foreground"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      ),
    },
    {
      header: 'Transfer Locked',
      accessor: 'transfer_locked',
      render: (row) => (
        <label className="relative inline-flex cursor-pointer items-center">
          <input
            type="checkbox"
            checked={row.transfer_locked}
            onChange={() => handleTransferToggle(row)}
            className="peer sr-only"
          />
          <div className="h-5 w-9 rounded-full bg-gray-300 after:absolute after:left-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:bg-blue-600 peer-checked:after:translate-x-full" />
        </label>
      ),
    },
  ]

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Matches</h2>
          <p className="mt-1 text-muted-foreground">Manage fixtures and match results.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleBulkLock(true)}
            className="rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Lock All Transfers
          </button>
          <button
            onClick={() => handleBulkLock(false)}
            className="rounded-md border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-accent"
          >
            Unlock All
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <label className="text-sm font-medium text-foreground">Gameweek</label>
        <select
          value={gameweek}
          onChange={(e) => setGameweek(Number(e.target.value))}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground"
        >
          {Array.from({ length: 38 }, (_, i) => i + 1).map((gw) => (
            <option key={gw} value={gw}>
              Gameweek {gw}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        <DataTable
          columns={columns}
          data={fixtures}
          isLoading={isLoading}
        />
      </div>

      <ConfirmDialog
        open={confirm.open}
        onOpenChange={(open) => setConfirm((prev) => ({ ...prev, open }))}
        title={confirm.title}
        description={confirm.description}
        onConfirm={confirm.onConfirm}
        confirmText="Confirm"
        variant="warning"
      />
    </div>
  )
}
