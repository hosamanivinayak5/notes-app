import dotenv from "dotenv";
import express from "express";
import pg from "pg";
import { z } from "zod";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const { Pool } = pg;
const pool = new Pool({
  host: process.env.PGHOST || "localhost",
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || "notes",
  user: process.env.PGUSER || "notes",
  password: process.env.PGPASSWORD
});

const app = express();
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
const noteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  content: z.string().max(20000).default("")
}).strict();
const idSchema = z.string().uuid();

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));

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

if (process.env.NODE_ENV === "production") {
  const indexFile = fileURLToPath(new URL("../../web/dist/index.html", import.meta.url));
  const webDist = fileURLToPath(new URL("../../web/dist", import.meta.url));
  app.use(express.static(webDist));
  app.get("*", (_req, res) => res.sendFile(indexFile));
}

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
