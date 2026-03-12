import { useState } from 'react'
import { Search } from 'lucide-react'
import { useDebounce } from '@/hooks/useDebounce'
import { useEffect } from 'react'

interface SearchInputProps {
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  delay?: number
}

export function SearchInput({
  value: externalValue,
  onChange,
  placeholder = 'Search...',
  delay = 300,
}: SearchInputProps) {
  const [localValue, setLocalValue] = useState(externalValue ?? '')
  const debouncedValue = useDebounce(localValue, delay)

  useEffect(() => {
    onChange(debouncedValue)
  }, [debouncedValue, onChange])

  useEffect(() => {
    if (externalValue !== undefined && externalValue !== localValue) {
      setLocalValue(externalValue)
    }
    // Only sync when external value changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalValue])

  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="text"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-md border border-input bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      />
    </div>
  )
}
