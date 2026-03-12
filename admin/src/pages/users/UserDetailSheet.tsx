import { useEffect, useRef } from 'react'
import { ShieldBan, ShieldCheck, X } from 'lucide-react'
import type { Profile, FantasyTeam, FantasyTransfer } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'
import { formatDate, formatNumber } from '@/lib/utils'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { StatusBadge } from '@/components/shared/StatusBadge'

interface UserDetailSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string | null
  onAction?: () => void
}

export function UserDetailSheet({ open, onOpenChange, userId, onAction }: UserDetailSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  const { data: profiles, isLoading: profileLoading, refetch: refetchProfile } = useSupabaseQuery<Profile>('profiles', {
    filters: userId ? [{ column: 'id', operator: 'eq', value: userId }] : undefined,
    enabled: !!userId,
  })

  const { data: teams } = useSupabaseQuery<FantasyTeam>('fantasy_teams', {
    filters: userId ? [{ column: 'user_id', operator: 'eq', value: userId }] : undefined,
    enabled: !!userId,
    pageSize: 1,
  })

  const { data: transfers } = useSupabaseQuery<FantasyTransfer>('fantasy_transfers', {
    filters: userId ? [{ column: 'user_id', operator: 'eq', value: userId }] : undefined,
    orderBy: { column: 'transferred_at', ascending: false },
    enabled: !!userId,
    pageSize: 10,
  })

  const profile = profiles[0] ?? null
  const team = teams[0] ?? null

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onOpenChange(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open, onOpenChange])

  async function handleBlockToggle() {
    if (!profile) return
    const blocked = !profile.blocked
    const updates = blocked
      ? { blocked: true, blocked_at: new Date().toISOString() }
      : { blocked: false, blocked_at: null }

    await supabase.from('profiles').update(updates).eq('id', profile.id)
    await logAdminAction(
      blocked ? 'user_blocked' : 'user_unblocked',
      'profiles',
      profile.id,
      { blocked: profile.blocked },
      updates
    )
    refetchProfile()
    onAction?.()
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/30">
      <div ref={panelRef} className="absolute right-0 top-0 h-full w-full max-w-md overflow-y-auto border-l border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h3 className="text-lg font-semibold text-foreground">User Details</h3>
          <button onClick={() => onOpenChange(false)} className="rounded p-1 text-muted-foreground hover:bg-accent">
            <X size={18} />
          </button>
        </div>

        {profileLoading || !profile ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-4 w-3/4 animate-pulse rounded bg-muted" />)}
          </div>
        ) : (
          <div className="p-6 space-y-6">
            <div className="space-y-3">
              <InfoRow label="Username" value={profile.username} />
              <InfoRow label="Email" value={profile.email} />
              <InfoRow label="Created" value={formatDate(profile.created_at)} />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Admin</span>
                <span>{profile.is_admin ? <StatusBadge status="active" /> : <span className="text-sm text-muted-foreground">No</span>}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <StatusBadge status={profile.blocked ? 'blocked' : 'active'} />
              </div>
            </div>

            <button onClick={handleBlockToggle}
              className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium text-white ${profile.blocked ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}>
              {profile.blocked ? <><ShieldCheck size={16} /> Unblock User</> : <><ShieldBan size={16} /> Block User</>}
            </button>

            {team && (
              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Fantasy Team</h4>
                <div className="rounded-lg border border-border p-3 space-y-2 text-sm">
                  <InfoRow label="Team Name" value={team.team_name} />
                  <InfoRow label="Total Points" value={formatNumber(team.total_points)} />
                  <InfoRow label="Overall Rank" value={team.overall_rank ? formatNumber(team.overall_rank) : '—'} />
                  <InfoRow label="Bank" value={`${team.bank.toFixed(1)}M`} />
                  <InfoRow label="Gameweek" value={String(team.current_gameweek)} />
                </div>
              </div>
            )}

            {transfers.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Recent Transfers</h4>
                <div className="space-y-2">
                  {transfers.map((t) => (
                    <div key={t.id} className="rounded border border-border p-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-green-600">IN: {t.player_in_name}</span>
                        <span className="text-red-600">OUT: {t.player_out_name}</span>
                      </div>
                      <div className="mt-1 flex justify-between text-muted-foreground">
                        <span>GW {t.gameweek} &middot; {t.is_free ? 'Free' : `${t.cost.toFixed(1)}M`}</span>
                        <span>{formatDate(t.transferred_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium text-foreground">{value}</span>
    </div>
  )
}
