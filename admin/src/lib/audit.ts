import { supabase } from './supabase'

export async function logAdminAction(
  action: string,
  targetTable?: string,
  targetId?: string,
  oldValues?: Record<string, unknown>,
  newValues?: Record<string, unknown>
) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  await supabase.from('admin_audit_log').insert({
    admin_id: user.id,
    action,
    target_table: targetTable,
    target_id: targetId,
    old_values: oldValues,
    new_values: newValues,
  })
}
