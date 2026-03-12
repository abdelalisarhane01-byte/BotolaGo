import { useMemo, useState } from 'react'
import type { ScoreCorrection } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'
import { formatDate } from '@/lib/utils'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { DataTable } from '@/components/shared/DataTable'
import type { Column } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ScoreCorrectionDialog } from '@/pages/operations/ScoreCorrectionDialog'

export function ScoreOperationsPage() {
  const [processGameweek, setProcessGameweek] = useState(1)
  const [processing, setProcessing] = useState(false)
  const [processResult, setProcessResult] = useState<string | null>(null)
  const [processError, setProcessError] = useState<string | null>(null)
  const [confirmProcess, setConfirmProcess] = useState(false)
  const [correctionOpen, setCorrectionOpen] = useState(false)

  const { data: corrections, isLoading: correctionsLoading, refetch: refetchCorrections } =
    useSupabaseQuery<ScoreCorrection>('score_corrections', {
      orderBy: { column: 'created_at', ascending: false },
      pageSize: 50,
    })

  const { data: players } = useSupabaseQuery<{ id: number; name: string }>('players', {
    select: 'id, name',
    pageSize: 1000,
  })

  const playerMap = useMemo(() => {
    const map: Record<number, string> = {}
    for (const p of players) map[p.id] = p.name
    return map
  }, [players])

  async function handleProcessGameweek() {
    setProcessing(true)
    setProcessResult(null)
    setProcessError(null)

    try {
      const { data, error } = await supabase.functions.invoke('process-gameweek', {
        body: { gameweek: processGameweek },
      })

      if (error) {
        setProcessError(error.message)
      } else {
        const msg = data?.data
          ? `Processed: ${data.data.matches_scored ?? 0} matches, ${data.data.teams_processed ?? 0} teams. Top score: ${data.data.top_score ?? 'N/A'}`
          : 'Gameweek processed successfully.'
        setProcessResult(msg)
        await logAdminAction('process_gameweek', 'player_gameweek_points', `gw_${processGameweek}`)
      }
    } catch (err) {
      setProcessError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setProcessing(false)
    }
  }

  const correctionColumns: Column<ScoreCorrection>[] = [
    {
      header: 'Player',
      accessor: 'player_id',
      render: (row) => playerMap[row.player_id] ?? `Player ${row.player_id}`,
    },
    {
      header: 'Gameweek',
      accessor: 'gameweek',
    },
    {
      header: 'Original Points',
      accessor: 'original_points',
    },
    {
      header: 'Corrected Points',
      accessor: 'corrected_points',
      render: (row) => (
        <span className="font-semibold">{row.corrected_points}</span>
      ),
    },
    {
      header: 'Reason',
      accessor: 'reason',
      render: (row) => (
        <span className="max-w-[200px] truncate block" title={row.reason}>{row.reason}</span>
      ),
    },
    {
      header: 'Applied',
      accessor: 'applied',
      render: (row) => (
        <StatusBadge status={row.applied ? 'active' : 'scheduled'} />
      ),
    },
    {
      header: 'Created At',
      accessor: 'created_at',
      render: (row) => formatDate(row.created_at),
    },
  ]

  return (
    <div>
      <h2 className="text-2xl font-bold text-foreground">Score Operations</h2>
      <p className="mt-1 text-muted-foreground">Run score calculations and manage corrections.</p>

      {/* Process Gameweek Section */}
      <div className="mt-6 rounded-lg border border-border p-6">
        <h3 className="text-lg font-semibold text-foreground">Process Gameweek</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Calculate fantasy scores for all players in a given gameweek.
        </p>

        <div className="mt-4 flex items-end gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground">Gameweek</label>
            <input
              type="number"
              min={1}
              max={38}
              value={processGameweek}
              onChange={(e) => setProcessGameweek(Number(e.target.value))}
              className="mt-1 w-24 rounded border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>
          <button
            onClick={() => setConfirmProcess(true)}
            disabled={processing}
            className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {processing && (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            )}
            {processing ? 'Processing...' : 'Calculate Scores'}
          </button>
        </div>

        {processResult && (
          <div className="mt-4 rounded-md border border-green-300 bg-green-50 px-4 py-3">
            <p className="text-sm text-green-800">{processResult}</p>
          </div>
        )}
        {processError && (
          <div className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3">
            <p className="text-sm text-red-800">{processError}</p>
          </div>
        )}
      </div>

      {/* Score Corrections Section */}
      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">Score Corrections</h3>
          <button
            onClick={() => setCorrectionOpen(true)}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            New Correction
          </button>
        </div>

        <div className="mt-4">
          <DataTable
            columns={correctionColumns}
            data={corrections}
            isLoading={correctionsLoading}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirmProcess}
        onOpenChange={setConfirmProcess}
        title="Process Gameweek"
        description={`This will calculate fantasy scores for all players in Gameweek ${processGameweek}. This may take a moment. Continue?`}
        onConfirm={handleProcessGameweek}
        confirmText="Calculate Scores"
        variant="warning"
      />

      <ScoreCorrectionDialog
        open={correctionOpen}
        onOpenChange={setCorrectionOpen}
        onSaved={refetchCorrections}
      />
    </div>
  )
}
