import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("games.db");

// Initialize database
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

// Add some initial games if empty
const count = db.prepare("SELECT COUNT(*) as count FROM games").get() as { count: number };
if (count.count === 0) {
  const insert = db.prepare("INSERT INTO games (title, url, thumbnail, category, description) VALUES (?, ?, ?, ?, ?)");
  insert.run("2048", "https://play2048.co/", "https://images.unsplash.com/photo-1614332287897-cdc485fa562d?w=400&h=300&fit=crop", "Puzzle", "The classic number merging game.");
  insert.run("Tetris", "https://tetris.com/play-tetris", "https://images.unsplash.com/photo-1585338107529-13afc5f02586?w=400&h=300&fit=crop", "Arcade", "The world-famous block-stacking puzzle game.");
  insert.run("Snake", "https://www.google.com/logos/2010/pacman10-i.html", "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&h=300&fit=crop", "Classic", "A simple but addictive classic.");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Admin credentials (demo purposes, should be in .env)
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "2014";

  // API Routes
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

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : {
          overlay: false
        }
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
