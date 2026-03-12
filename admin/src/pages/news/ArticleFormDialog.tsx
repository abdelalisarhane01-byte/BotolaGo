import { useEffect, useRef, useState } from 'react'
import type { Article } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/audit'

interface ArticleFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  article: Article | null
  onSaved: () => void
}

const CATEGORIES = ['general', 'transfer', 'match-report', 'interview', 'opinion'] as const
const LANGUAGES = ['en', 'ar', 'fr'] as const
const STATUSES = ['draft', 'published', 'rejected'] as const

const emptyForm = { title: '', subtitle: '', content: '', category: 'general', language: 'en', image_url: '', source_url: '', status: 'draft', is_featured: false }

export function ArticleFormDialog({ open, onOpenChange, article, onSaved }: ArticleFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (open && article) {
      setForm({
        title: article.title,
        subtitle: article.subtitle ?? '',
        content: article.content,
        category: article.category,
        language: article.language,
        image_url: article.image_url ?? '',
        source_url: article.source_url ?? '',
        status: article.status,
        is_featured: article.is_featured,
      })
    } else if (open) {
      setForm(emptyForm)
    }
  }, [open, article])

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)

    const { data: { user } } = await supabase.auth.getUser()
    const payload = {
      title: form.title,
      subtitle: form.subtitle || null,
      content: form.content,
      category: form.category,
      language: form.language,
      image_url: form.image_url || null,
      source_url: form.source_url || null,
      status: form.status,
      is_featured: form.is_featured,
      reviewed_by: user?.id ?? null,
      reviewed_at: new Date().toISOString(),
      ...(form.status === 'published' && !article?.published_at ? { published_at: new Date().toISOString() } : {}),
    }

    if (article) {
      await supabase.from('articles').update(payload).eq('id', article.id)
      await logAdminAction('article_updated', 'articles', article.id, undefined, payload)
    } else {
      const { data: inserted } = await supabase.from('articles').insert(payload).select('id').single()
      await logAdminAction('article_created', 'articles', inserted?.id)
    }

    setSaving(false)
    onOpenChange(false)
    onSaved()
  }

  const inputClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <dialog ref={dialogRef} onClose={() => onOpenChange(false)}
      className="w-full max-w-2xl rounded-lg border border-border bg-card p-0 shadow-lg backdrop:bg-black/50">
      <form onSubmit={handleSubmit} className="p-6">
        <h2 className="text-lg font-semibold text-foreground">{article ? 'Edit Article' : 'New Article'}</h2>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Title</label>
            <input name="title" value={form.title} onChange={handleChange} required className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Subtitle</label>
            <input name="subtitle" value={form.subtitle} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Content</label>
            <textarea name="content" value={form.content} onChange={handleChange} required rows={6} className={inputClass} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Category</label>
              <select name="category" value={form.category} onChange={handleChange} className={inputClass}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Language</label>
              <select name="language" value={form.language} onChange={handleChange} className={inputClass}>
                {LANGUAGES.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Status</label>
              <select name="status" value={form.status} onChange={handleChange} className={inputClass}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Image URL</label>
              <input name="image_url" value={form.image_url} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Source URL</label>
              <input name="source_url" value={form.source_url} onChange={handleChange} className={inputClass} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={form.is_featured}
              onChange={(e) => setForm((prev) => ({ ...prev, is_featured: e.target.checked }))}
              className="rounded border-input" />
            Featured article
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => onOpenChange(false)}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-accent">
            Cancel
          </button>
          <button type="submit" disabled={saving}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            {saving ? 'Saving...' : article ? 'Update' : 'Create'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
