import { useLocation } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'

const pageTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/players': 'Players',
  '/teams': 'Teams',
  '/matches': 'Matches',
  '/scoring': 'Scoring Rules',
  '/operations': 'Score Operations',
  '/news': 'News Management',
  '/users': 'User Management',
  '/logs': 'System Logs',
}

export function Header() {
  const location = useLocation()
  const { profile, signOut } = useAuth()

  const title = pageTitles[location.pathname] ?? 'Admin'

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-card px-6">
      <h1 className="text-xl font-semibold text-foreground lg:pl-0 pl-12">{title}</h1>

      <div className="flex items-center gap-4">
        <span className="text-sm text-muted-foreground">
          {profile?.username ?? profile?.email ?? 'Admin'}
        </span>
        <button
          onClick={signOut}
          className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </div>
    </header>
  )
}
