import type { ReactNode } from 'react'
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface Column<T extends object> {
  header: string
  accessor: keyof T | string
  render?: (row: T) => ReactNode
  sortable?: boolean
}

interface DataTableProps<T extends object> {
  columns: Column<T>[]
  data: T[]
  isLoading?: boolean
  onSort?: (column: string, ascending: boolean) => void
  sortColumn?: string
  sortAscending?: boolean
  page?: number
  pageSize?: number
  totalCount?: number
  onPageChange?: (page: number) => void
}

export function DataTable<T extends object>({
  columns,
  data,
  isLoading = false,
  onSort,
  sortColumn,
  sortAscending = true,
  page = 1,
  pageSize = 20,
  totalCount = 0,
  onPageChange,
}: DataTableProps<T>) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  function handleSort(accessor: string) {
    if (!onSort) return
    const newAscending = sortColumn === accessor ? !sortAscending : true
    onSort(accessor, newAscending)
  }

  function getCellValue(row: T, accessor: string): unknown {
    return accessor.split('.').reduce<unknown>((obj, key) => {
      if (obj && typeof obj === 'object' && key in (obj as Record<string, unknown>)) {
        return (obj as Record<string, unknown>)[key]
      }
      return undefined
    }, row)
  }

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full">
          <thead className="bg-muted">
            <tr>
              {columns.map((col) => (
                <th key={String(col.accessor)} className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="border-t border-border">
                {columns.map((col) => (
                  <td key={String(col.accessor)} className="px-4 py-3">
                    <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  if (data.length === 0) {
    return (
      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full">
          <thead className="bg-muted">
            <tr>
              {columns.map((col) => (
                <th key={String(col.accessor)} className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={columns.length} className="px-4 py-12 text-center text-muted-foreground">
                No data found
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted">
            <tr>
              {columns.map((col) => {
                const accessor = String(col.accessor)
                const isSorted = sortColumn === accessor
                return (
                  <th
                    key={accessor}
                    className={cn(
                      'px-4 py-3 text-left text-sm font-medium text-muted-foreground',
                      col.sortable && 'cursor-pointer select-none hover:text-foreground'
                    )}
                    onClick={col.sortable ? () => handleSort(accessor) : undefined}
                  >
                    <span className="flex items-center gap-1">
                      {col.header}
                      {col.sortable && isSorted && (
                        sortAscending ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                      )}
                    </span>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {data.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-t border-border hover:bg-muted/50 transition-colors">
                {columns.map((col) => {
                  const accessor = String(col.accessor)
                  return (
                    <td key={accessor} className="px-4 py-3 text-sm text-foreground">
                      {col.render ? col.render(row) : String(getCellValue(row, accessor) ?? '')}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalCount > pageSize && onPageChange && (
        <div className="flex items-center justify-between border-t border-border px-4 py-3">
          <span className="text-sm text-muted-foreground">
            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, totalCount)} of {totalCount}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm text-foreground">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
