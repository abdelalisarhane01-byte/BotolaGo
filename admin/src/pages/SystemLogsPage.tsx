import { useState } from 'react'
import type { AuditLog, ScoreCalculationLog } from '@/lib/types'
import { formatDate, cn } from '@/lib/utils'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { DataTable } from '@/components/shared/DataTable'
import type { Column } from '@/components/shared/DataTable'

type Tab = 'audit' | 'scoring'

export function SystemLogsPage() {
  const [tab, setTab] = useState<Tab>('audit')

  return (
    <div>
      <div>
        <h2 className="text-2xl font-bold text-foreground">System Logs</h2>
        <p className="mt-1 text-muted-foreground">View admin audit logs and score calculation history.</p>
      </div>

      <div className="mt-6 flex gap-1 rounded-lg border border-border p-1 w-fit">
        <button onClick={() => setTab('audit')}
          className={cn('rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
            tab === 'audit' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
          Audit Log
        </button>
        <button onClick={() => setTab('scoring')}
          className={cn('rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
            tab === 'scoring' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
          Score Calculation Log
        </button>
      </div>

      <div className="mt-4">
        {tab === 'audit' ? <AuditLogTab /> : <ScoringLogTab />}
      </div>
    </div>
  )
}

function AuditLogTab() {
  const [page, setPage] = useState(1)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const filters = [
    ...(dateFrom ? [{ column: 'created_at', operator: 'gte', value: dateFrom }] : []),
    ...(dateTo ? [{ column: 'created_at', operator: 'lte', value: `${dateTo}T23:59:59` }] : []),
  ]

  const { data, count, isLoading } = useSupabaseQuery<AuditLog>('admin_audit_log', {
    orderBy: { column: 'created_at', ascending: false },
    filters: filters.length > 0 ? filters : undefined,
    page,
    pageSize: 20,
  })

  const columns: Column<AuditLog>[] = [
    { header: 'Timestamp', accessor: 'created_at', render: (row) => {
      const d = new Date(row.created_at)
      return `${formatDate(row.created_at)} ${d.toLocaleTimeString()}`
    }},
    { header: 'Admin', accessor: 'admin_id', render: (row) => (
      <span className="text-xs font-mono truncate max-w-[120px] block" title={row.admin_id}>{row.admin_id.slice(0, 8)}...</span>
    )},
    { header: 'Action', accessor: 'action', render: (row) => (
      <span className="font-medium">{row.action}</span>
    )},
    { header: 'Target Table', accessor: 'target_table', render: (row) => row.target_table ?? '—' },
    { header: 'Target ID', accessor: 'target_id', render: (row) => row.target_id
      ? <span className="text-xs font-mono truncate max-w-[120px] block" title={row.target_id}>{row.target_id.slice(0, 8)}...</span>
      : '—'
    },
  ]

  return (
    <div>
      <div className="mb-4 flex items-center gap-4">
        <div>
          <label className="block text-xs text-muted-foreground mb-1">From</label>
          <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1) }}
            className="rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1">To</label>
          <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1) }}
            className="rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        {(dateFrom || dateTo) && (
          <button onClick={() => { setDateFrom(''); setDateTo(''); setPage(1) }}
            className="mt-4 text-sm text-muted-foreground hover:text-foreground">
            Clear
          </button>
        )}
      </div>
      <DataTable columns={columns} data={data} isLoading={isLoading}
        page={page} pageSize={20} totalCount={count} onPageChange={setPage} />
    </div>
  )
}

function ScoringLogTab() {
  const [page, setPage] = useState(1)
  const [gameweek, setGameweek] = useState('')

  const filters = gameweek ? [{ column: 'gameweek', operator: 'eq', value: Number(gameweek) }] : undefined

  const { data, count, isLoading } = useSupabaseQuery<ScoreCalculationLog>('score_calculation_log', {
    orderBy: { column: 'calculated_at', ascending: false },
    filters,
    page,
    pageSize: 20,
  })

  const columns: Column<ScoreCalculationLog>[] = [
    { header: 'Gameweek', accessor: 'gameweek' },
    { header: 'Fixture ID', accessor: 'fixture_id' },
    { header: 'Player ID', accessor: 'player_id' },
    { header: 'Position', accessor: 'position', render: (row) => <span className="capitalize">{row.position}</span> },
    { header: 'Total Points', accessor: 'total_points', render: (row) => (
      <span className="font-semibold">{row.total_points}</span>
    )},
    { header: 'Bonus Points', accessor: 'bonus_points' },
    { header: 'Engine Version', accessor: 'engine_version', render: (row) => (
      <span className="text-xs font-mono">{row.engine_version}</span>
    )},
    { header: 'Calculated At', accessor: 'calculated_at', render: (row) => formatDate(row.calculated_at) },
  ]

  return (
    <div>
      <div className="mb-4 flex items-center gap-4">
        <div>
          <label className="block text-xs text-muted-foreground mb-1">Gameweek</label>
          <input type="number" min={1} value={gameweek} onChange={(e) => { setGameweek(e.target.value); setPage(1) }}
            placeholder="All" className="w-24 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        {gameweek && (
          <button onClick={() => { setGameweek(''); setPage(1) }}
            className="mt-4 text-sm text-muted-foreground hover:text-foreground">
            Clear
          </button>
        )}
      </div>
      <DataTable columns={columns} data={data} isLoading={isLoading}
        page={page} pageSize={20} totalCount={count} onPageChange={setPage} />
    </div>
  )
}
