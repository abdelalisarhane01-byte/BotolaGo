import { useState, useCallback, useMemo } from 'react'
import { Plus } from 'lucide-react'
import type { Player, Team } from '@/lib/types'
import { formatDate } from '@/lib/utils'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { SearchInput } from '@/components/shared/SearchInput'
import { DataTable } from '@/components/shared/DataTable'
import type { Column } from '@/components/shared/DataTable'
import { PlayerFormDialog } from './players/PlayerFormDialog'

export function PlayersPage() {
  const [search, setSearch] = useState('')
  const [position, setPosition] = useState('')
  const [teamFilter, setTeamFilter] = useState('')
  const [page, setPage] = useState(1)
  const [sortColumn, setSortColumn] = useState('name')
  const [sortAsc, setSortAsc] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingPlayer, setEditingPlayer] = useState<Player | undefined>()

  const filters = useMemo(() => {
    const f = []
    if (position) f.push({ column: 'position', operator: 'eq', value: position })
    if (teamFilter) f.push({ column: 'team_id', operator: 'eq', value: Number(teamFilter) })
    return f
  }, [position, teamFilter])

  const { data: players, count, isLoading, refetch } = useSupabaseQuery<Player>('players', {
    search: search ? { column: 'name', value: search } : undefined,
    filters: filters.length > 0 ? filters : undefined,
    orderBy: { column: sortColumn, ascending: sortAsc },
    page,
    pageSize: 20,
  })

  const { data: teams } = useSupabaseQuery<Team>('teams', {
    select: 'id,name',
    orderBy: { column: 'name', ascending: true },
    pageSize: 50,
  })

  const teamMap = useMemo(() => {
    const m = new Map<number, string>()
    for (const t of teams) m.set(t.id, t.name)
    return m
  }, [teams])

  const handleSearch = useCallback((v: string) => { setSearch(v); setPage(1) }, [])
  const handleSort = useCallback((col: string, asc: boolean) => { setSortColumn(col); setSortAsc(asc) }, [])

  const columns: Column<Player>[] = useMemo(() => [
    { header: 'Name', accessor: 'name', sortable: true },
    { header: 'Team', accessor: 'team_id', render: (row) => teamMap.get(row.team_id) ?? '—' },
    { header: 'Position', accessor: 'position', sortable: true },
    { header: 'Number', accessor: 'number', render: (row) => row.number ?? '—' },
    { header: 'Rating', accessor: 'rating', sortable: true, render: (row) => row.rating?.toFixed(1) ?? '—' },
    { header: 'Updated', accessor: 'updated_at', sortable: true, render: (row) => formatDate(row.updated_at) },
  ], [teamMap])

  function openCreate() {
    setEditingPlayer(undefined)
    setDialogOpen(true)
  }


  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Players</h2>
          <p className="mt-1 text-muted-foreground">Manage player data and statistics.</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus size={16} /> Add Player
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="w-64">
          <SearchInput onChange={handleSearch} placeholder="Search players..." />
        </div>
        <select
          value={position}
          onChange={(e) => { setPosition(e.target.value); setPage(1) }}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">All Positions</option>
          <option value="GK">GK</option>
          <option value="DEF">DEF</option>
          <option value="MID">MID</option>
          <option value="FWD">FWD</option>
        </select>
        <select
          value={teamFilter}
          onChange={(e) => { setTeamFilter(e.target.value); setPage(1) }}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">All Teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        <DataTable
          columns={columns}
          data={players}
          isLoading={isLoading}
          sortColumn={sortColumn}
          sortAscending={sortAsc}
          onSort={handleSort}
          page={page}
          pageSize={20}
          totalCount={count}
          onPageChange={setPage}
        />
      </div>

      {/* Row click for editing */}
      {!isLoading && players.length > 0 && (
        <div className="mt-[-1px]">
          {/* Overlay invisible click targets aligned with table rows */}
        </div>
      )}

      <PlayerFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        player={editingPlayer}
        teams={teams}
        onSaved={refetch}
      />
    </div>
  )
}
