// TypeScript contracts for the SpendWyse REST API.
//
// These mirror the backend `to_dict()` serializers. Two conventions to note:
//   - Money amounts are serialized as strings (e.g. "12.50") to avoid float drift.
//   - Enums are serialized as their lowercase string value.

// --- Shared ---

// Shape of a backend error response: `{ "error": "message" }`.
export interface ApiError {
  error: string
}

// Pagination metadata nested under the `pagination` key of list responses.
export interface Pagination {
  page: number
  page_size: number
  total: number
  pages: number
  has_next: boolean
  has_prev: boolean
}

// --- Auth / User ---

export type SubscriptionTier =
  | 'free_trial'
  | 'free_readonly'
  | 'individual_monthly'
  | 'individual_yearly'
  | 'team'

export type AlertLevel = 'warn' | 'alert'

export interface User {
  id: number
  email: string
  first_name: string
  last_name: string
  subscription_tier: SubscriptionTier
  trial_ends_at: string | null
  is_active: boolean
  alerts_email_enabled: boolean
  alerts_email_min_level: AlertLevel
  created_at: string
}

// Returned by POST /auth/signup and POST /auth/login.
export interface AuthResponse {
  user: User
  access_token: string
  refresh_token: string
}

export interface SignupRequest {
  email: string
  password: string
  first_name: string
  last_name: string
}

export interface LoginRequest {
  email: string
  password: string
}

// Returned by POST /auth/refresh.
export interface RefreshResponse {
  access_token: string
}

// --- Transactions ---

export type TransactionType = 'debit' | 'credit'

export type TransactionSource = 'manual' | 'plaid'

export interface Transaction {
  id: number
  // Decimal string, e.g. "42.00".
  amount: string
  currency: string
  transaction_type: TransactionType
  merchant: string | null
  category: string | null
  notes: string | null
  // ISO date, e.g. "2026-01-15".
  transaction_date: string
  source: TransactionSource
  tag_id: number | null
  created_at: string
  updated_at: string
}

export interface TransactionCreateRequest {
  amount: string | number
  transaction_date: string
  transaction_type?: TransactionType
  currency?: string
  merchant?: string
  category?: string
  notes?: string
  tag_id?: number | null
}

export type TransactionUpdateRequest = Partial<TransactionCreateRequest>

export interface TransactionListParams {
  page?: number
  page_size?: number
  category?: string
  start_date?: string
  end_date?: string
  type?: TransactionType
}

// Returned by GET /transactions.
export interface TransactionListResponse {
  transactions: Transaction[]
  pagination: Pagination
}

// --- Tags / Rules / Spend caps ---

export interface Tag {
  id: number
  name: string
  color: string | null
  parent_id: number | null
  is_default: boolean
  plaid_pfc_key: string | null
}

export type RuleMatchType = 'merchant_contains' | 'category_equals' | 'notes_contains'

export interface TagRule {
  id: number
  tag_id: number
  match_type: RuleMatchType
  match_value: string
  priority: number
  is_active: boolean
}

export type SpendCapPeriod = 'weekly' | 'monthly' | 'yearly'

export interface SpendCap {
  id: number
  tag_id: number
  period: SpendCapPeriod
  // Decimal string.
  limit_amount: string
  currency: string
  warn_pct: number
  alert_pct: number
  is_active: boolean
}

// Returned by the spend-cap status endpoints.
export interface SpendCapStatus {
  cap_id: number
  tag_id: number
  limit_amount: string
  spent: string
  remaining: string
  pct_used: number
  state: 'ok' | 'warn' | 'alert'
}

// --- Alerts ---

export interface Alert {
  id: number
  level: AlertLevel
  message: string
  tag_id: number | null
  cap_id: number | null
  read_at: string | null
  created_at: string
}

// Returned by GET /alerts.
export interface AlertListResponse {
  alerts: Alert[]
  unread_count: number
  pagination: Pagination
}

// Returned by GET /alerts/unread-count.
export interface UnreadCount {
  unread_count: number
}

// --- Reports ---

export interface MonthlyReportRow {
  tag_id: number | null
  tag_name: string | null
  total: string
}

export interface TrendPoint {
  period: string
  total: string
}

// --- Plaid ---

// A linked bank connection. Mirrors PlaidItem.to_dict().
export interface PlaidItem {
  id: number
  institution_id: string | null
  institution_name: string | null
  // ISO timestamp, or null if never synced.
  last_synced_at: string | null
  is_active: boolean
  created_at: string
}

// A single account within a linked bank, from GET /plaid/accounts.
export interface PlaidAccount {
  account_id: string
  name: string
  mask: string | null
  type: string
  subtype: string | null
  institution_name: string | null
  plaid_item_id: number
}

// Returned by POST /plaid/link/token.
export interface PlaidLinkTokenResponse {
  link_token: string
  expiration: string
}

// Body for POST /plaid/link/exchange. The institution fields are optional
// metadata Plaid Link hands back on success.
export interface PlaidExchangeRequest {
  public_token: string
  institution_id?: string
  institution_name?: string
}

// Returned by GET /plaid/items.
export interface PlaidItemsResponse {
  items: PlaidItem[]
}

// Per-item error entry returned alongside accounts (e.g. a bank needing
// re-authentication) so one failing bank doesn't blank out the rest.
export interface PlaidAccountError {
  plaid_item_id: number
  institution_name: string | null
  error: string
  details: unknown
}

// Returned by GET /plaid/accounts.
export interface PlaidAccountsResponse {
  accounts: PlaidAccount[]
  errors: PlaidAccountError[]
}

// Per-item summary of a sync run, from POST /plaid/sync and
// POST /plaid/items/:id/sync. Fields vary: a completed sync carries counts,
// a skipped one carries `skipped`, a failed one carries `error`.
export interface PlaidSyncResult {
  plaid_item_id: number
  added?: number
  modified?: number
  removed?: number
  auto_tagged?: number
  skipped?: string
  error?: string
  details?: unknown
}

export interface PlaidSyncResponse {
  synced: PlaidSyncResult[]
  message?: string
}
