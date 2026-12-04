/**
 * src/db/database.js
 * ------------------
 * Initializes the local SQLite database using better-sqlite3 and creates all
 * relational tables if they do not exist yet.
 */

import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve the SQLite file path (defaults to ./data/reqstudio.db in the project root)
const projectRoot = path.resolve(__dirname, '../..');
const dbFilePath = process.env.DATABASE_PATH
  ? path.resolve(projectRoot, process.env.DATABASE_PATH)
  : path.join(projectRoot, 'data', 'reqstudio.db');

// Ensure the parent folder (e.g., ./data) exists before opening SQLite
fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });

export const db = new Database(dbFilePath);

// Enable Write-Ahead Logging for better concurrency and enforce foreign key cascades
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/**
 * Creates all database tables needed by ReqStudio's domain classes:
 * users, projects, requirements, uml_diagrams, test_cases, and trace_links.
 */
export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Student / Dev Team',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      srs_intro TEXT,
      srs_overall TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS requirements (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      code TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('FR', 'NFR')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL CHECK (priority IN ('High', 'Medium', 'Low')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS uml_diagrams (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('UseCase', 'Class', 'Sequence')),
      title TEXT NOT NULL,
      mermaid_code TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS test_cases (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      requirement_id TEXT,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      steps TEXT NOT NULL,
      expected_result TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Pending Review', 'Accepted', 'Rejected', 'Draft', 'Passed', 'Failed')),
      is_ai_generated INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS trace_links (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      requirement_id TEXT NOT NULL,
      test_case_id TEXT NOT NULL,
      coverage_status TEXT NOT NULL CHECK (coverage_status IN ('Covered', 'Partial', 'Not covered')),
      notes TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(requirement_id, test_case_id),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE CASCADE,
      FOREIGN KEY (test_case_id) REFERENCES test_cases(id) ON DELETE CASCADE
    );
  `);
}
