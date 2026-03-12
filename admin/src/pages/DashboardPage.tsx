import { useEffect, useState } from 'react'
import { Users, Trophy, Newspaper, Calendar } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatDate } from '@/lib/utils'
import { StatCard } from '@/components/shared/StatCard'

interface AuditEntry {
  id: string
  action: string
  target_table: string | null
  target_id: string | null
  created_at: string
}

export function DashboardPage() {
  const [userCount, setUserCount] = useState(0)
  const [teamCount, setTeamCount] = useState(0)
  const [articleCount, setArticleCount] = useState(0)
  const [recentActivity, setRecentActivity] = useState<AuditEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchStats() {
      setIsLoading(true)
      const [usersRes, teamsRes, articlesRes, activityRes] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('fantasy_teams').select('*', { count: 'exact', head: true }),
        supabase.from('articles').select('*', { count: 'exact', head: true }).eq('status', 'published'),
        supabase
          .from('admin_audit_log')
          .select('id, action, target_table, target_id, created_at')
          .order('created_at', { ascending: false })
          .limit(10),
      ])
      setUserCount(usersRes.count ?? 0)
      setTeamCount(teamsRes.count ?? 0)
      setArticleCount(articlesRes.count ?? 0)
      setRecentActivity((activityRes.data as AuditEntry[]) ?? [])
      setIsLoading(false)
    }
    fetchStats()
  }, [])

  return (
    <div>
      <h2 className="text-2xl font-bold text-foreground">Dashboard</h2>
      <p className="mt-1 text-muted-foreground">Overview of BotolaGo platform statistics.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Users"
          value={isLoading ? '...' : userCount}
          icon={<Users size={24} />}
        />
        <StatCard
          title="Active Fantasy Teams"
          value={isLoading ? '...' : teamCount}
          icon={<Trophy size={24} />}
        />
        <StatCard
          title="Published Articles"
          value={isLoading ? '...' : articleCount}
          icon={<Newspaper size={24} />}
        />
        <StatCard
          title="Current Season"
          value="2025-26"
          icon={<Calendar size={24} />}
        />
      </div>

      <div className="mt-8">
        <h3 className="text-lg font-semibold text-foreground">Recent Activity</h3>
        <div className="mt-3 overflow-hidden rounded-lg border border-border">
          <table className="w-full">
            <thead className="bg-muted">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Timestamp</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Action</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Target</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-4 py-3"><div className="h-4 w-3/4 animate-pulse rounded bg-muted" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-3/4 animate-pulse rounded bg-muted" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-1/2 animate-pulse rounded bg-muted" /></td>
                  </tr>
                ))
              ) : recentActivity.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-12 text-center text-muted-foreground">
                    No recent activity
                  </td>
                </tr>
              ) : (
                recentActivity.map((entry) => (
                  <tr key={entry.id} className="border-t border-border hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3 text-sm text-foreground">{formatDate(entry.created_at)}</td>
                    <td className="px-4 py-3 text-sm text-foreground">{entry.action}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {entry.target_table ? `${entry.target_table}${entry.target_id ? ` #${entry.target_id}` : ''}` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
