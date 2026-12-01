# SpendWyse Frontend

TypeScript single-page app for the SpendWyse personal-finance API.

## Stack

- **Vite + React 19 + TypeScript** (strict mode)
- **React Router 7** for routing
- **TanStack Query 5** + **axios** for server data and caching
- **Tailwind CSS 4** for styling

## Getting started

```bash
# Install dependencies
npm install

# Point the app at your running backend (defaults to http://localhost:5001/api)
cp .env.example .env.local

# Start the dev server on http://localhost:5173
npm run dev
```

The backend must be running (`SpendWyse_Project`, default port **5001**) and must allow
CORS from `http://localhost:5173` — which is its default `CORS_ALLOWED_ORIGINS`.

## Scripts

- `npm run dev` — dev server with HMR
- `npm run build` — type-check and build for production (`dist/`)
- `npm run preview` — preview the production build
- `npm run lint` — run oxlint

## Layout

```
src/
  lib/            axios client (JWT + refresh interceptor), query client, token storage
  types/          TypeScript contracts mirroring the backend to_dict() serializers
  auth/           AuthContext/provider + useAuth hook
  features/       per-domain API modules (auth, transactions, alerts, …)
  components/     shared UI (AppLayout shell, ProtectedRoute, AuthCard)
  pages/          route screens (Login, Signup, Dashboard, …)
  App.tsx         route table
  main.tsx        app entry + providers
```

## Auth model

The API issues a short-lived **access token** (15 min) and a long-lived **refresh
token** (30 days), both sent as `Authorization: Bearer` headers. Tokens are stored in
`localStorage`. The axios response interceptor transparently refreshes an expired access
token via `POST /auth/refresh` and retries the original request; if the refresh fails,
the session is cleared and the user is routed to `/login`.

## What's built

- Project scaffold, API client with token refresh, typed API models
- Auth flow: signup, login, logout, session restore, protected routes
- Dashboard shell with live data (recent transactions, unread alert count)

Feature screens (Transactions, Tags, Reports, Alerts) are navigable placeholders ready
to wire up against their existing endpoints.
