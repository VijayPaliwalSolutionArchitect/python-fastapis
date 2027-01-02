# PeopleOS frontend

React + TypeScript + Vite employee directory for the FastAPI service.

## Development

Run the API from the repository root, then start Vite:

```powershell
npm install
npm run dev
```

By default, Vite forwards `/api` requests to `http://127.0.0.1:8080`. Set
`VITE_API_PROXY_TARGET` (for example, `http://127.0.0.1:8000`) to change the
development proxy target. Set `VITE_API_URL` to use a direct API base URL.

## Checks

```powershell
npm run build
npm run lint
```
