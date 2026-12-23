# Noted

A small full-stack notes app built with React, Express, and PostgreSQL. The frontend, API, and database run as separate services. The frontend is served by a small Node.js static-file server and calls the API directly.

## Run locally

Requirements: Node.js 20+, npm, and Docker Compose. The container runs on Node.js 22.

1. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD` and `PGPASSWORD` to the same long, random value.
2. Install dependencies: `npm install`
3. Start PostgreSQL: `docker compose up -d db`
4. Start the API and frontend: `npm run dev`
5. Open the frontend at `http://${FRONTEND_PUBLIC_HOST}:${FRONTEND_PORT}` using the values in `.env`.

The local Vite server proxies `/api` requests to the backend configured by `BACKEND_PUBLIC_HOST` and `BACKEND_PORT`. The database bind address and port are configured by `DB_BIND_ADDRESS` and `DB_PORT`.

## Run the production setup

1. Set the database password in `.env.app` (or copy `.env.example` to `.env.app` and replace the example password).
2. Start the frontend, API, and database: `docker compose --env-file .env.app up --build -d`
3. Open the frontend at `http://${FRONTEND_PUBLIC_HOST}:${FRONTEND_PORT}`. The API is separately available at `http://${BACKEND_PUBLIC_HOST}:${BACKEND_PORT}/api/health`.
4. Check status with `docker compose --env-file .env.app ps` and logs with `docker compose --env-file .env.app logs -f web api`.

The frontend, API, and database bind addresses and ports are configured by `FRONTEND_BIND_ADDRESS`/`FRONTEND_PORT`, `BACKEND_BIND_ADDRESS`/`BACKEND_PORT`, and `DB_BIND_ADDRESS`/`DB_PORT` in `.env.app`. Keep the bind addresses on loopback unless you intend to expose the unauthenticated app to your network. Notes have **no authentication**: do not expose this app directly to the public internet. If remote access is needed, add authentication and put it behind a properly configured HTTPS reverse proxy first.

For Render, set `API_BASE_URL=https://<api-domain>` on the frontend service and `FRONTEND_ORIGINS=https://<frontend-domain>` on the API service. Set `HOST=0.0.0.0`; both servers use Render's `PORT` environment variable when available.

Note data persists in the `notes-data` Docker volume. Back it up regularly with your normal PostgreSQL backup process. The SQL initialization script runs only when PostgreSQL creates a new data directory.

## API

- `GET /api/health` — application and database readiness
- `GET /api/notes` — list notes
- `POST /api/notes` — create a note (`title`, `content`)
- `PUT /api/notes/:id` — update a note
- `DELETE /api/notes/:id` — delete a note
