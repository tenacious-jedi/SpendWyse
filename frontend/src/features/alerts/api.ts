import { api } from '@/lib/apiClient'
import type { UnreadCount } from '@/types/api'

export async function getUnreadCount(): Promise<number> {
  const res = await api.get<UnreadCount>('/alerts/unread-count')
  return res.data.unread_count
}
