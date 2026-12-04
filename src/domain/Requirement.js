/**
 * src/domain/Requirement.js
 * -------------------------
 * Domain class representing a software requirement classified as either:
 *   - FR  (Functional Requirement, e.g., FR-001)
 *   - NFR (Non-Functional Requirement, e.g., NFR-001)
 */

import crypto from 'crypto';
import { db } from '../db/database.js';

export class Requirement {
  constructor({ id, projectId, code, type, title, description, priority, createdAt, updatedAt }) {
    this.id = id;
    this.projectId = projectId;
    this.code = code;
    this.type = type; // 'FR' or 'NFR'
    this.title = title;
    this.description = description;
    this.priority = priority; // 'High', 'Medium', or 'Low'
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  static fromRow(row) {
    return new Requirement({
      id: row.id,
      projectId: row.project_id,
      code: row.code,
      type: row.type,
      title: row.title,
      description: row.description,
      priority: row.priority,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  /**
   * Generates the next sequential ID for a project, such as FR-001 or NFR-001.
   */
  static generateNextCode(projectId, type) {
    const rows = db
      .prepare('SELECT code FROM requirements WHERE project_id = ? AND type = ?')
      .all(projectId, type);

    let maxNumber = 0;
    const prefix = `${type}-`;
    for (const row of rows) {
      if (row.code.startsWith(prefix)) {
        const num = parseInt(row.code.slice(prefix.length), 10);
        if (!Number.isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    }
    return `${type}-${String(maxNumber + 1).padStart(3, '0')}`;
  }

  static findByProject(projectId) {
    const rows = db
      .prepare('SELECT * FROM requirements WHERE project_id = ? ORDER BY type ASC, code ASC')
      .all(projectId);
    return rows.map(Requirement.fromRow);
  }

  static findById(id) {
    const row = db.prepare('SELECT * FROM requirements WHERE id = ?').get(id);
    return row ? Requirement.fromRow(row) : null;
  }

  static create({ projectId, type, title, description, priority = 'Medium', code }) {
    const now = new Date().toISOString();
    const assignedCode = (code && code.trim()) || Requirement.generateNextCode(projectId, type);

    const req = new Requirement({
      id: crypto.randomUUID(),
      projectId,
      code: assignedCode,
      type,
      title: title.trim(),
      description: description.trim(),
      priority,
      createdAt: now,
      updatedAt: now,
    });

    db.prepare(
      `INSERT INTO requirements (id, project_id, code, type, title, description, priority, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      req.id,
      req.projectId,
      req.code,
      req.type,
      req.title,
      req.description,
      req.priority,
      req.createdAt,
      req.updatedAt
    );

    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
    return req;
  }

  /**
   * Updates fields of an existing requirement. If the type changes between FR and NFR
   * and no explicit custom code was supplied, a new FR/NFR code is generated automatically.
   */
  update({ type, title, description, priority, code }) {
    const now = new Date().toISOString();
    const typeChanged = type && type !== this.type;

    if (type) this.type = type;
    if (code !== undefined && code.trim()) {
      this.code = code.trim();
    } else if (typeChanged) {
      this.code = Requirement.generateNextCode(this.projectId, this.type);
    }

    if (title !== undefined) this.title = title.trim();
    if (description !== undefined) this.description = description.trim();
    if (priority !== undefined) this.priority = priority;
    this.updatedAt = now;

    db.prepare(
      `UPDATE requirements
       SET code = ?, type = ?, title = ?, description = ?, priority = ?, updated_at = ?
       WHERE id = ?`
    ).run(this.code, this.type, this.title, this.description, this.priority, this.updatedAt, this.id);

    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, this.projectId);
    return this;
  }

  delete() {
    const now = new Date().toISOString();
    db.prepare('DELETE FROM requirements WHERE id = ?').run(this.id);
    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, this.projectId);
  }
}
