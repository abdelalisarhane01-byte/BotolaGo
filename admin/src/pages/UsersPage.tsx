import { useCallback, useState } from 'react'
import { ShieldBan, ShieldCheck } from 'lucide-react'
import type { Profile } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'
import { formatDate } from '@/lib/utils'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { DataTable } from '@/components/shared/DataTable'
import type { Column } from '@/components/shared/DataTable'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { UserDetailSheet } from './users/UserDetailSheet'

export function UsersPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [sortColumn, setSortColumn] = useState('created_at')
  const [sortAscending, setSortAscending] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [confirmAction, setConfirmAction] = useState<{ user: Profile; action: 'block' | 'unblock' } | null>(null)

  const { data, count, isLoading, refetch } = useSupabaseQuery<Profile>('profiles', {
    orderBy: { column: sortColumn, ascending: sortAscending },
    page,
    pageSize: 20,
    search: search ? { column: 'username', value: search } : undefined,
  })

  const handleSort = useCallback((col: string, asc: boolean) => {
    setSortColumn(col)
    setSortAscending(asc)
  }, [])

  async function handleBlockToggle(user: Profile, action: 'block' | 'unblock') {
    const blocked = action === 'block'
    const updates = blocked
      ? { blocked: true, blocked_at: new Date().toISOString() }
      : { blocked: false, blocked_at: null }

    await supabase.from('profiles').update(updates).eq('id', user.id)
    await logAdminAction(
      `user_${action}ed`,
      'profiles',
      user.id,
      { blocked: user.blocked, blocked_at: user.blocked_at },
      updates
    )
    refetch()
  }

  const columns: Column<Profile>[] = [
    { header: 'Username', accessor: 'username', sortable: true, render: (row) => (
      <button onClick={() => { setSelectedUserId(row.id); setSheetOpen(true) }}
        className="font-medium text-blue-600 hover:underline">
        {row.username}
      </button>
    )},
    { header: 'Email', accessor: 'email', sortable: true },
    { header: 'Admin', accessor: 'is_admin', render: (row) => row.is_admin
      ? <span className="inline-flex items-center rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-medium text-purple-800">Admin</span>
      : <span className="text-muted-foreground text-xs">—</span>
    },
    { header: 'Blocked', accessor: 'blocked', render: (row) => row.blocked
      ? <StatusBadge status="blocked" />
      : <StatusBadge status="active" />
    },
    { header: 'Created At', accessor: 'created_at', sortable: true, render: (row) => formatDate(row.created_at) },
    { header: 'Actions', accessor: 'id', render: (row) => (
      <button
        onClick={(e) => { e.stopPropagation(); setConfirmAction({ user: row, action: row.blocked ? 'unblock' : 'block' }) }}
        className={`rounded p-1 ${row.blocked ? 'text-green-600 hover:bg-green-50' : 'text-red-600 hover:bg-red-50'}`}
        title={row.blocked ? 'Unblock' : 'Block'}>
        {row.blocked ? <ShieldCheck size={16} /> : <ShieldBan size={16} />}
      </button>
    )},
  ]

  return (
    <div>
      <div>
        <h2 className="text-2xl font-bold text-foreground">User Management</h2>
        <p className="mt-1 text-muted-foreground">Manage user accounts and permissions.</p>
      </div>

      <div className="mt-6 w-72">
        <SearchInput onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search by username or email..." />
      </div>

      <div className="mt-4">
        <DataTable columns={columns} data={data} isLoading={isLoading}
          onSort={handleSort} sortColumn={sortColumn} sortAscending={sortAscending}
          page={page} pageSize={20} totalCount={count} onPageChange={setPage} />
      </div>

      <UserDetailSheet open={sheetOpen} onOpenChange={setSheetOpen} userId={selectedUserId} onAction={refetch} />

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => { if (!open) setConfirmAction(null) }}
        title={confirmAction?.action === 'block' ? 'Block User' : 'Unblock User'}
        description={confirmAction?.action === 'block'
          ? `Block user "${confirmAction?.user.username}"? They will not be able to access the app.`
          : `Unblock user "${confirmAction?.user.username}"? They will regain access to the app.`}
        confirmText={confirmAction?.action === 'block' ? 'Block' : 'Unblock'}
        variant={confirmAction?.action === 'block' ? 'danger' : 'warning'}
        onConfirm={() => { if (confirmAction) handleBlockToggle(confirmAction.user, confirmAction.action) }}
      />
    </div>
  )
}
