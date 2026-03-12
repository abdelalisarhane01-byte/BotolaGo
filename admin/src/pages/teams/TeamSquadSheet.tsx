import { X } from 'lucide-react'
import type { Player } from '@/lib/types'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'

interface TeamSquadSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  teamId: number
  teamName: string
}

const POSITION_ORDER = ['GK', 'DEF', 'MID', 'FWD'] as const
const POSITION_LABELS: Record<string, string> = {
  GK: 'Goalkeepers',
  DEF: 'Defenders',
  MID: 'Midfielders',
  FWD: 'Forwards',
}

export function TeamSquadSheet({ open, onOpenChange, teamId, teamName }: TeamSquadSheetProps) {
  const { data: players, isLoading } = useSupabaseQuery<Player>('players', {
    select: 'id,name,number,position,rating',
    filters: [{ column: 'team_id', operator: 'eq', value: teamId }],
    orderBy: { column: 'position', ascending: true },
    pageSize: 100,
    enabled: open && teamId > 0,
  })

  const grouped = POSITION_ORDER.reduce<Record<string, Player[]>>((acc, pos) => {
    acc[pos] = players.filter((p) => p.position === pos)
    return acc
  }, {} as Record<string, Player[]>)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/50" onClick={() => onOpenChange(false)} />
      <div className="relative z-10 h-full w-full max-w-md overflow-y-auto border-l border-border bg-card shadow-lg">
        <div className="sticky top-0 flex items-center justify-between border-b border-border bg-card px-6 py-4">
          <h3 className="text-lg font-semibold text-foreground">{teamName} Squad</h3>
          <button onClick={() => onOpenChange(false)} className="text-muted-foreground hover:text-foreground"><X size={20} /></button>
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i}>
                  <div className="h-5 w-24 animate-pulse rounded bg-muted mb-2" />
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, j) => (
                      <div key={j} className="h-10 animate-pulse rounded bg-muted" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : players.length === 0 ? (
            <p className="text-center text-muted-foreground py-12">No players found for this team.</p>
          ) : (
            <div className="space-y-6">
              {POSITION_ORDER.map((pos) => {
                const group = grouped[pos]
                if (group.length === 0) return null
                return (
                  <div key={pos}>
                    <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                      {POSITION_LABELS[pos]} ({group.length})
                    </h4>
                    <div className="space-y-1">
                      {group.map((p) => (
                        <div key={p.id} className="flex items-center justify-between rounded-md px-3 py-2 hover:bg-muted/50 transition-colors">
                          <div className="flex items-center gap-3">
                            <span className="w-6 text-center text-sm font-medium text-muted-foreground">{p.number ?? '—'}</span>
                            <span className="text-sm text-foreground">{p.name}</span>
                          </div>
                          <span className="text-sm text-muted-foreground">{p.rating?.toFixed(1) ?? '—'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
