/**
 * src/domain/UMLDiagram.js
 * ------------------------
 * Domain class representing a saved UML diagram ('UseCase', 'Class', or 'Sequence')
 * stored as Mermaid diagram syntax.
 */

import crypto from 'crypto';
import { db } from '../db/database.js';

export class UMLDiagram {
  constructor({ id, projectId, type, title, mermaidCode, createdAt, updatedAt }) {
    this.id = id;
    this.projectId = projectId;
    this.type = type; // 'UseCase' | 'Class' | 'Sequence'
    this.title = title;
    this.mermaidCode = mermaidCode;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  static fromRow(row) {
    return new UMLDiagram({
      id: row.id,
      projectId: row.project_id,
      type: row.type,
      title: row.title,
      mermaidCode: row.mermaid_code,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  static findByProject(projectId) {
    const rows = db
      .prepare('SELECT * FROM uml_diagrams WHERE project_id = ? ORDER BY created_at ASC')
      .all(projectId);
    return rows.map(UMLDiagram.fromRow);
  }

  static findById(id) {
    const row = db.prepare('SELECT * FROM uml_diagrams WHERE id = ?').get(id);
    return row ? UMLDiagram.fromRow(row) : null;
  }

  /**
   * Saves a new diagram or updates the existing diagram of the same type for this project.
   */
  static saveOrUpdateByType({ projectId, type, title, mermaidCode }) {
    const existing = db
      .prepare('SELECT * FROM uml_diagrams WHERE project_id = ? AND type = ?')
      .get(projectId, type);

    const now = new Date().toISOString();
    if (existing) {
      db.prepare(
        'UPDATE uml_diagrams SET title = ?, mermaid_code = ?, updated_at = ? WHERE id = ?'
      ).run(title.trim(), mermaidCode.trim(), now, existing.id);
      db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
      return UMLDiagram.findById(existing.id);
    }

    const diagram = new UMLDiagram({
      id: crypto.randomUUID(),
      projectId,
      type,
      title: title.trim(),
      mermaidCode: mermaidCode.trim(),
      createdAt: now,
      updatedAt: now,
    });

    db.prepare(
      `INSERT INTO uml_diagrams (id, project_id, type, title, mermaid_code, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      diagram.id,
      diagram.projectId,
      diagram.type,
      diagram.title,
      diagram.mermaidCode,
      diagram.createdAt,
      diagram.updatedAt
    );

    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
    return diagram;
  }

  delete() {
    const now = new Date().toISOString();
    db.prepare('DELETE FROM uml_diagrams WHERE id = ?').run(this.id);
    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, this.projectId);
  }
}
