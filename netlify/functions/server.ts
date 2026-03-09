import express from "express";
import serverless from "serverless-http";
import Database from "better-sqlite3";
import path from "path";

// NOTE: SQLite will NOT persist on Netlify. 
// For production on Netlify, you should use a cloud database like Supabase or MongoDB.
// This is a demonstration of how to wrap the Express app for Netlify Functions.

const db = new Database("/tmp/games.db"); // Use /tmp for ephemeral storage on Netlify

db.exec(`
  CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    thumbnail TEXT,
    category TEXT,
    description TEXT,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

const app = express();
app.use(express.json());

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "2014";

app.get("/api/games", (req, res) => {
  const games = db.prepare("SELECT * FROM games ORDER BY added_at DESC").all();
  res.json(games);
});

app.post("/api/login", (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    res.json({ success: true, token: "mock-admin-token" });
  } else {
    res.status(401).json({ success: false, message: "Invalid password" });
  }
});

app.post("/api/games", (req, res) => {
  const { title, url, thumbnail, category, description, token } = req.body;
  if (token !== "mock-admin-token") {
    return res.status(403).json({ success: false, message: "Unauthorized" });
  }
  try {
    const insert = db.prepare("INSERT INTO games (title, url, thumbnail, category, description) VALUES (?, ?, ?, ?, ?)");
    const result = insert.run(title, url, thumbnail, category, description);
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to add game" });
  }
});

app.delete("/api/games/:id", (req, res) => {
  const { id } = req.params;
  const { token } = req.body;
  if (token !== "mock-admin-token") {
    return res.status(403).json({ success: false, message: "Unauthorized" });
  }
  try {
    db.prepare("DELETE FROM games WHERE id = ?").run(id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to delete game" });
  }
});

export const handler = serverless(app);
