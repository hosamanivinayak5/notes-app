import dotenv from "dotenv";
import express from "express";
import pg from "pg";
import { z } from "zod";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const { Pool } = pg;
const databaseHost = process.env.DB_HOST;
const databasePort = Number(process.env.DB_PORT);
const pool = new Pool({
  host: databaseHost,
  port: databasePort,
  database: process.env.PGDATABASE || "notes",
  user: process.env.PGUSER || "notes",
  password: process.env.PGPASSWORD
});

const app = express();
const port = Number(process.env.PORT || process.env.BACKEND_PORT);
const host = process.env.HOST;
const frontendHost = process.env.FRONTEND_PUBLIC_HOST;
const frontendPort = Number(process.env.FRONTEND_PORT);
const localFrontendOrigin = frontendHost && Number.isInteger(frontendPort)
  ? `http://${frontendHost}:${frontendPort}`
  : "";
const allowedOrigins = new Set(
  (process.env.FRONTEND_ORIGINS || localFrontendOrigin)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const noteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  content: z.string().max(20000).default("")
}).strict();
const idSchema = z.string().uuid();

if (!Number.isInteger(port) || port < 1 || port > 65535 || !host) {
  throw new Error("HOST and a valid BACKEND_PORT must be set");
}
if (!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535 || !databaseHost) {
  throw new Error("DB_HOST and a valid DB_PORT must be set");
}
if (allowedOrigins.size === 0) {
  throw new Error("Set FRONTEND_ORIGINS or a valid FRONTEND_PUBLIC_HOST and FRONTEND_PORT");
}

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use((req, res, next) => {
  const origin = req.get("Origin");
  if (!origin) return next();
  if (!allowedOrigins.has(origin)) {
    return res.status(403).json({ error: "Origin not allowed" });
  }

  res.set("Access-Control-Allow-Origin", origin);
  res.set("Vary", "Origin");
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    return res.sendStatus(204);
  }
  next();
});

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function parseNoteId(req, res, next) {
  const result = idSchema.safeParse(req.params.id);
  if (!result.success) {
    return res.status(400).json({ error: "Invalid note ID" });
  }
  req.noteId = result.data;
  next();
}

app.get("/api/health", asyncHandler(async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok" });
}));

app.get("/api/notes", asyncHandler(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, title, content,
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM notes
     ORDER BY updated_at DESC`
  );
  res.json(rows);
}));

app.post("/api/notes", asyncHandler(async (req, res) => {
  const parsed = noteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  const { rows } = await pool.query(
    `INSERT INTO notes (title, content)
     VALUES ($1, $2)
     RETURNING id, title, content, created_at AS "createdAt", updated_at AS "updatedAt"`,
    [parsed.data.title, parsed.data.content]
  );
  res.status(201).json(rows[0]);
}));

app.put("/api/notes/:id", parseNoteId, asyncHandler(async (req, res) => {
  const parsed = noteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  const { rows } = await pool.query(
    `UPDATE notes
     SET title = $1, content = $2, updated_at = NOW()
     WHERE id = $3
     RETURNING id, title, content, created_at AS "createdAt", updated_at AS "updatedAt"`,
    [parsed.data.title, parsed.data.content, req.noteId]
  );
  if (rows.length === 0) {
    return res.status(404).json({ error: "Note not found" });
  }
  res.json(rows[0]);
}));

app.delete("/api/notes/:id", parseNoteId, asyncHandler(async (req, res) => {
  const result = await pool.query("DELETE FROM notes WHERE id = $1", [req.noteId]);
  if (result.rowCount === 0) {
    return res.status(404).json({ error: "Note not found" });
  }
  res.status(204).end();
}));

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ error: "Request body must be valid JSON" });
  }
  console.error("Request failed:", err);
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(port, host, () => {
  console.log(`Notes API listening on port ${port}`);
});

function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
