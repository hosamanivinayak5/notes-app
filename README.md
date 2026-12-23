# Noted

A small full-stack notes app built with React, Express, and PostgreSQL. The production setup builds the frontend and API into one container and runs PostgreSQL with a persistent Docker volume.

## Run locally

Requirements: Node.js 20+, npm, and Docker Compose. The container runs on Node.js 22.

1. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD` and `PGPASSWORD` to the same long, random value.
2. Install dependencies: `npm install`
3. Start PostgreSQL: `docker compose up -d db`
4. Start the API and frontend: `npm run dev`
5. Open <http://localhost:5173>.

The local Vite server proxies `/api` requests to the API on port 8080. The database is exposed only on localhost.

## Run the production setup

1. Copy `.env.example` to `.env` and replace the example database password with a strong random value.
2. Start the app and database: `docker compose up --build -d`
3. Open <http://localhost:8080>.
4. Check status with `docker compose ps` and logs with `docker compose logs -f app`.

The app and database ports bind to `127.0.0.1`, not all network interfaces. Change `APP_PORT` or `DB_PORT` in `.env` to select local ports. Notes have **no authentication**: do not expose this app directly to a network or the public internet. If remote access is needed, add authentication and put it behind a properly configured HTTPS reverse proxy first.

Note data persists in the `notes-data` Docker volume. Back it up regularly with your normal PostgreSQL backup process. The SQL initialization script runs only when PostgreSQL creates a new data directory.

## API

- `GET /api/health` — application and database readiness
- `GET /api/notes` — list notes
- `POST /api/notes` — create a note (`title`, `content`)
- `PUT /api/notes/:id` — update a note
- `DELETE /api/notes/:id` — delete a note
