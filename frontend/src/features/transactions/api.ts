import { api } from '@/lib/apiClient'
import type { TransactionListParams, TransactionListResponse } from '@/types/api'

export async function listTransactions(
  params: TransactionListParams = {},
): Promise<TransactionListResponse> {
  const res = await api.get<TransactionListResponse>('/transactions/', { params })
  return res.data
}
