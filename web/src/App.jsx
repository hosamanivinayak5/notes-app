import { useEffect, useMemo, useState } from "react";

const apiBaseUrl = window.__APP_CONFIG__?.apiUrl || "";

async function request(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers
    }
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Something went wrong. Please try again.");
  }
  return response.status === 204 ? null : response.json();
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(value));
}

export default function App() {
  const [notes, setNotes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    request("/api/notes")
      .then(setNotes)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const selectedNote = notes.find((note) => note.id === selectedId);
  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return notes;
    return notes.filter((note) =>
      `${note.title} ${note.content}`.toLowerCase().includes(query)
    );
  }, [notes, search]);

  function startNewNote() {
    setSelectedId(null);
    setTitle("");
    setContent("");
    setError("");
  }

  function selectNote(note) {
    setSelectedId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setError("");
  }

  async function saveNote(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const saved = await request(
        selectedId ? `/api/notes/${selectedId}` : "/api/notes",
        {
          method: selectedId ? "PUT" : "POST",
          body: JSON.stringify({ title, content })
        }
      );
      setNotes((current) => [
        saved,
        ...current.filter((note) => note.id !== saved.id)
      ]);
      setSelectedId(saved.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteNote() {
    if (!selectedNote || !window.confirm(`Delete "${selectedNote.title}"?`)) return;
    setError("");
    try {
      await request(`/api/notes/${selectedNote.id}`, { method: "DELETE" });
      setNotes((current) => current.filter((note) => note.id !== selectedNote.id));
      startNewNote();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Notes home">
          <span className="brand-mark">n</span>
          <span>noted</span>
        </a>
        <span className="topbar-caption">A little space for your thoughts</span>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <div className="sidebar-heading">
            <div>
              <p className="eyebrow">YOUR SPACE</p>
              <h1>My notes <span>{notes.length}</span></h1>
            </div>
            <button className="new-button" onClick={startNewNote} aria-label="Create a note">
              +
            </button>
          </div>
          <label className="search-box">
            <span aria-hidden="true">⌕</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find a note"
              aria-label="Find a note"
            />
            <kbd>⌘ K</kbd>
          </label>

          <div className="note-list">
            {loading ? (
              <p className="list-message">Gathering your notes…</p>
            ) : filteredNotes.length ? (
              filteredNotes.map((note) => (
                <button
                  className={`note-row ${selectedId === note.id ? "active" : ""}`}
                  key={note.id}
                  onClick={() => selectNote(note)}
                >
                  <span className="note-row-title">{note.title}</span>
                  <span className="note-row-preview">{note.content || "No additional text"}</span>
                  <span className="note-row-date">{formatDate(note.updatedAt)}</span>
                </button>
              ))
            ) : (
              <p className="list-message">
                {search ? "No notes match your search." : "Your first note is waiting."}
              </p>
            )}
          </div>
          <div className="sidebar-footer">
            <span className="status-dot" />
            <span>Saved on this workspace</span>
          </div>
        </aside>

        <section className="editor">
          <div className="editor-toolbar">
            <span>{selectedNote ? `Edited ${formatDate(selectedNote.updatedAt)}` : "NEW NOTE"}</span>
            {selectedNote && (
              <button className="delete-button" onClick={deleteNote}>Delete note</button>
            )}
          </div>
          <form className="note-form" onSubmit={saveNote}>
            <input
              className="title-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Untitled note"
              maxLength={160}
              aria-label="Note title"
              required
            />
            <textarea
              className="content-input"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder={"Start writing...\n\nYour ideas, reminders, and little things worth remembering."}
              maxLength={20000}
              aria-label="Note content"
            />
            <div className="form-footer">
              <span>{content.length.toLocaleString()} / 20,000</span>
              <button className="save-button" type="submit" disabled={saving || !title.trim()}>
                {saving ? "Saving…" : selectedNote ? "Save changes" : "Save note"}
                <span aria-hidden="true">↗</span>
              </button>
            </div>
            {error && <p className="error-message" role="alert">{error}</p>}
          </form>
          <div className="editor-decoration" aria-hidden="true">✳</div>
        </section>
      </div>
    </main>
  );
}
