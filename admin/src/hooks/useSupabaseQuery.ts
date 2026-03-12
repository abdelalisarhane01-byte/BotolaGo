import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface FilterDef {
  column: string
  operator: string
  value: unknown
}

interface QueryOptions {
  select?: string
  filters?: FilterDef[]
  orderBy?: { column: string; ascending?: boolean }
  page?: number
  pageSize?: number
  search?: { column: string; value: string }
  enabled?: boolean
}

export function useSupabaseQuery<T>(
  table: string,
  options?: QueryOptions
): {
  data: T[]
  count: number
  isLoading: boolean
  error: string | null
  refetch: () => void
} {
  const [data, setData] = useState<T[]>([])
  const [count, setCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const {
    select = '*',
    filters,
    orderBy,
    page = 1,
    pageSize = 20,
    search,
    enabled = true,
  } = options ?? {}

  const fetchData = useCallback(async () => {
    if (!enabled) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      let query = supabase.from(table).select(select, { count: 'exact' })

      if (filters) {
        for (const f of filters) {
          query = query.filter(f.column, f.operator, f.value)
        }
      }

      if (search?.value) {
        query = query.ilike(search.column, `%${search.value}%`)
      }

      if (orderBy) {
        query = query.order(orderBy.column, {
          ascending: orderBy.ascending ?? true,
        })
      }

      const from = (page - 1) * pageSize
      const to = from + pageSize - 1
      query = query.range(from, to)

      const { data: result, error: queryError, count: totalCount } = await query

      if (queryError) {
        setError(queryError.message)
        setData([])
        setCount(0)
      } else {
        setData((result as T[]) ?? [])
        setCount(totalCount ?? 0)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setData([])
      setCount(0)
    } finally {
      setIsLoading(false)
    }
  }, [table, select, JSON.stringify(filters), orderBy?.column, orderBy?.ascending, page, pageSize, search?.column, search?.value, enabled])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  return { data, count, isLoading, error, refetch: fetchData }
}
