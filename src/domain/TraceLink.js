/**
 * src/domain/TraceLink.js
 * -----------------------
 * Domain class representing a single bidirectional link between one Requirement
 * and one TestCase inside the Requirement Traceability Matrix (RTM).
 * Each link carries a coverageStatus: 'Covered', 'Partial', or 'Not covered'.
 */

import crypto from 'crypto';
import { db } from '../db/database.js';

export class TraceLink {
  constructor({
    id,
    projectId,
    requirementId,
    testCaseId,
    coverageStatus = 'Covered',
    notes = null,
    createdAt,
  }) {
    this.id = id;
    this.projectId = projectId;
    this.requirementId = requirementId;
    this.testCaseId = testCaseId;
    this.coverageStatus = coverageStatus; // 'Covered' | 'Partial' | 'Not covered'
    this.notes = notes;
    this.createdAt = createdAt || new Date().toISOString();
  }

  static fromRow(row) {
    return new TraceLink({
      id: row.id,
      projectId: row.project_id,
      requirementId: row.requirement_id,
      testCaseId: row.test_case_id,
      coverageStatus: row.coverage_status,
      notes: row.notes,
      createdAt: row.created_at,
    });
  }

  static findByProject(projectId) {
    const rows = db
      .prepare('SELECT * FROM trace_links WHERE project_id = ? ORDER BY created_at ASC')
      .all(projectId);
    return rows.map(TraceLink.fromRow);
  }

  static findById(id) {
    const row = db.prepare('SELECT * FROM trace_links WHERE id = ?').get(id);
    return row ? TraceLink.fromRow(row) : null;
  }

  /**
   * Creates a TraceLink for (requirementId, testCaseId), or updates its status if it already exists.
   */
  static createOrUpdate({ projectId, requirementId, testCaseId, coverageStatus = 'Covered', notes = null }) {
    const existing = db
      .prepare('SELECT * FROM trace_links WHERE requirement_id = ? AND test_case_id = ?')
      .get(requirementId, testCaseId);

    const now = new Date().toISOString();
    if (existing) {
      db.prepare(
        'UPDATE trace_links SET coverage_status = ?, notes = COALESCE(?, notes) WHERE id = ?'
      ).run(coverageStatus, notes, existing.id);
      db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
      return TraceLink.findById(existing.id);
    }

    const link = new TraceLink({
      id: crypto.randomUUID(),
      projectId,
      requirementId,
      testCaseId,
      coverageStatus,
      notes,
      createdAt: now,
    });

    db.prepare(
      `INSERT INTO trace_links (id, project_id, requirement_id, test_case_id, coverage_status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      link.id,
      link.projectId,
      link.requirementId,
      link.testCaseId,
      link.coverageStatus,
      link.notes,
      link.createdAt
    );

    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
    return link;
  }

  updateStatus(coverageStatus, notes) {
    this.coverageStatus = coverageStatus;
    if (notes !== undefined) this.notes = notes;

    db.prepare('UPDATE trace_links SET coverage_status = ?, notes = ? WHERE id = ?').run(
      this.coverageStatus,
      this.notes,
      this.id
    );
    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      this.projectId
    );
    return this;
  }

  delete() {
    db.prepare('DELETE FROM trace_links WHERE id = ?').run(this.id);
    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      this.projectId
    );
  }
}
