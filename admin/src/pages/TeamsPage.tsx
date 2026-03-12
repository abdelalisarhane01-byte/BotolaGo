import { useState, useCallback, useMemo } from 'react'
import { Plus, Users } from 'lucide-react'
import type { Team } from '@/lib/types'

import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { SearchInput } from '@/components/shared/SearchInput'
import { DataTable } from '@/components/shared/DataTable'
import type { Column } from '@/components/shared/DataTable'
import { TeamFormDialog } from './teams/TeamFormDialog'
import { TeamSquadSheet } from './teams/TeamSquadSheet'

export function TeamsPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [sortColumn, setSortColumn] = useState('name')
  const [sortAsc, setSortAsc] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTeam, setEditingTeam] = useState<Team | undefined>()
  const [squadTeam, setSquadTeam] = useState<{ id: number; name: string } | null>(null)

  const { data: teams, count, isLoading, refetch } = useSupabaseQuery<Team>('teams', {
    search: search ? { column: 'name', value: search } : undefined,
    orderBy: { column: sortColumn, ascending: sortAsc },
    page,
    pageSize: 20,
  })

  const handleSearch = useCallback((v: string) => { setSearch(v); setPage(1) }, [])
  const handleSort = useCallback((col: string, asc: boolean) => { setSortColumn(col); setSortAsc(asc) }, [])

  const columns: Column<Team>[] = useMemo(() => [
    {
      header: 'Logo',
      accessor: 'logo_url',
      render: (row) =>
        row.logo_url
          ? <img src={row.logo_url} alt={row.name} className="h-8 w-8 rounded object-contain" />
          : <div className="h-8 w-8 rounded bg-muted" />,
    },
    { header: 'Name', accessor: 'name', sortable: true },
    { header: 'Short Name', accessor: 'short_name' },
    { header: 'Venue', accessor: 'venue_name', render: (row) => row.venue_name ?? '—' },
    { header: 'Founded', accessor: 'founded', sortable: true, render: (row) => row.founded ?? '—' },
    {
      header: 'Actions',
      accessor: 'id',
      render: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); openEdit(row) }}
            className="rounded px-2 py-1 text-xs text-primary hover:bg-primary/10 transition-colors"
          >
            Edit
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setSquadTeam({ id: row.id, name: row.name }) }}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs text-primary hover:bg-primary/10 transition-colors"
          >
            <Users size={12} /> Squad
          </button>
        </div>
      ),
    },
  ], [])

  function openCreate() {
    setEditingTeam(undefined)
    setDialogOpen(true)
  }

  function openEdit(team: Team) {
    setEditingTeam(team)
    setDialogOpen(true)
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Teams</h2>
          <p className="mt-1 text-muted-foreground">Manage Botola Pro teams.</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus size={16} /> Add Team
        </button>
      </div>

      <div className="mt-6 w-64">
        <SearchInput onChange={handleSearch} placeholder="Search teams..." />
      </div>

      <div className="mt-4">
        <DataTable
          columns={columns}
          data={teams}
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

      <TeamFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        team={editingTeam}
        onSaved={refetch}
      />

      <TeamSquadSheet
        open={!!squadTeam}
        onOpenChange={(open) => { if (!open) setSquadTeam(null) }}
        teamId={squadTeam?.id ?? 0}
        teamName={squadTeam?.name ?? ''}
      />
    </div>
  )
}
