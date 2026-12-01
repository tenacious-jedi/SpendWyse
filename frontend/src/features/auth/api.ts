import { api } from '@/lib/apiClient'
import type {
  AuthResponse,
  LoginRequest,
  SignupRequest,
  User,
} from '@/types/api'

export async function login(payload: LoginRequest): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>('/auth/login', payload)
  return res.data
}

export async function signup(payload: SignupRequest): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>('/auth/signup', payload)
  return res.data
}

export async function logout(): Promise<void> {
  // Best-effort: the backend blocklists the token, but even if this fails
  // we still clear local tokens client-side.
  await api.post('/auth/logout')
}

export async function fetchMe(): Promise<User> {
  const res = await api.get<{ user: User }>('/auth/me')
  return res.data.user
}
