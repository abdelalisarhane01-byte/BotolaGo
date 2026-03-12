import { useCallback, useState } from 'react'
import { Plus, CheckCircle, XCircle } from 'lucide-react'
import type { Article } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'
import { formatDate, cn } from '@/lib/utils'
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery'
import { DataTable } from '@/components/shared/DataTable'
import type { Column } from '@/components/shared/DataTable'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ArticleFormDialog } from './news/ArticleFormDialog'

const STATUS_TABS = ['all', 'draft', 'published', 'rejected'] as const

export function NewsPage() {
  const [search, setSearch] = useState('')
  const [statusTab, setStatusTab] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [sortColumn, setSortColumn] = useState('published_at')
  const [sortAscending, setSortAscending] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editArticle, setEditArticle] = useState<Article | null>(null)
  const [confirmAction, setConfirmAction] = useState<{ article: Article; action: 'approve' | 'reject' } | null>(null)

  const filters = statusTab !== 'all'
    ? [{ column: 'status', operator: 'eq', value: statusTab }]
    : undefined

  const { data, count, isLoading, refetch } = useSupabaseQuery<Article>('articles', {
    filters,
    orderBy: { column: sortColumn, ascending: sortAscending },
    page,
    pageSize: 20,
    search: search ? { column: 'title', value: search } : undefined,
  })

  const handleSort = useCallback((col: string, asc: boolean) => {
    setSortColumn(col)
    setSortAscending(asc)
  }, [])

  async function handleQuickAction(article: Article, action: 'approve' | 'reject') {
    const newStatus = action === 'approve' ? 'published' : 'rejected'
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('articles').update({
      status: newStatus,
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
      ...(action === 'approve' ? { published_at: new Date().toISOString() } : {}),
    }).eq('id', article.id)
    await logAdminAction(`article_${action}d`, 'articles', article.id, { status: article.status }, { status: newStatus })
    refetch()
  }

  const columns: Column<Article>[] = [
    { header: 'Title', accessor: 'title', sortable: true, render: (row) => (
      <button onClick={() => { setEditArticle(row); setFormOpen(true) }} className="text-left font-medium text-blue-600 hover:underline truncate max-w-xs block">
        {row.title}
      </button>
    )},
    { header: 'Category', accessor: 'category', render: (row) => <span className="capitalize">{row.category}</span> },
    { header: 'Language', accessor: 'language', render: (row) => <span className="uppercase text-xs font-medium">{row.language}</span> },
    { header: 'Status', accessor: 'status', render: (row) => <StatusBadge status={row.status} /> },
    { header: 'Featured', accessor: 'is_featured', render: (row) => row.is_featured ? 'Yes' : 'No' },
    { header: 'Published At', accessor: 'published_at', sortable: true, render: (row) => row.published_at ? formatDate(row.published_at) : '—' },
    { header: 'Actions', accessor: 'id', render: (row) => (
      <div className="flex items-center gap-1">
        {row.status !== 'published' && (
          <button onClick={(e) => { e.stopPropagation(); setConfirmAction({ article: row, action: 'approve' }) }}
            className="rounded p-1 text-green-600 hover:bg-green-50" title="Approve">
            <CheckCircle size={16} />
          </button>
        )}
        {row.status !== 'rejected' && (
          <button onClick={(e) => { e.stopPropagation(); setConfirmAction({ article: row, action: 'reject' }) }}
            className="rounded p-1 text-red-600 hover:bg-red-50" title="Reject">
            <XCircle size={16} />
          </button>
        )}
      </div>
    )},
  ]

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">News Management</h2>
          <p className="mt-1 text-muted-foreground">Review and manage news articles.</p>
        </div>
        <button onClick={() => { setEditArticle(null); setFormOpen(true) }}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Plus size={16} /> New Article
        </button>
      </div>

      <div className="mt-6 flex items-center gap-4">
        <div className="flex gap-1 rounded-lg border border-border p-1">
          {STATUS_TABS.map((tab) => (
            <button key={tab} onClick={() => { setStatusTab(tab); setPage(1) }}
              className={cn('rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors',
                statusTab === tab ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {tab}
            </button>
          ))}
        </div>
        <div className="w-72">
          <SearchInput onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search articles..." />
        </div>
      </div>

      <div className="mt-4">
        <DataTable columns={columns} data={data} isLoading={isLoading}
          onSort={handleSort} sortColumn={sortColumn} sortAscending={sortAscending}
          page={page} pageSize={20} totalCount={count} onPageChange={setPage} />
      </div>

      <ArticleFormDialog open={formOpen} onOpenChange={setFormOpen} article={editArticle} onSaved={refetch} />

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => { if (!open) setConfirmAction(null) }}
        title={confirmAction?.action === 'approve' ? 'Approve Article' : 'Reject Article'}
        description={confirmAction?.action === 'approve'
          ? `Publish "${confirmAction?.article.title}"?`
          : `Reject "${confirmAction?.article.title}"? This will remove it from public view.`}
        confirmText={confirmAction?.action === 'approve' ? 'Approve' : 'Reject'}
        variant={confirmAction?.action === 'reject' ? 'danger' : 'warning'}
        onConfirm={() => { if (confirmAction) handleQuickAction(confirmAction.article, confirmAction.action) }}
      />
    </div>
  )
}
