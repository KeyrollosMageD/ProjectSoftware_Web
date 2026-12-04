/**
 * src/domain/TestCase.js
 * ----------------------
 * Domain class representing a verification Test Case (e.g., TC-001).
 * Supports both manual test cases and AI-generated test cases that begin
 * in 'Pending Review' status until accepted or rejected via reviewTestCase().
 */

import crypto from 'crypto';
import { db } from '../db/database.js';

export class TestCase {
  constructor({
    id,
    projectId,
    requirementId = null,
    code,
    title,
    steps = [],
    expectedResult,
    status = 'Accepted',
    isAiGenerated = false,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.projectId = projectId;
    this.requirementId = requirementId;
    this.code = code;
    this.title = title;
    this.steps = steps;
    this.expectedResult = expectedResult;
    this.status = status; // 'Pending Review', 'Accepted', 'Rejected', 'Draft', 'Passed', 'Failed'
    this.isAiGenerated = Boolean(isAiGenerated);
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  static fromRow(row) {
    let parsedSteps = [];
    try {
      const data = JSON.parse(row.steps);
      parsedSteps = Array.isArray(data) ? data.map(String) : [String(row.steps)];
    } catch {
      parsedSteps = String(row.steps)
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    return new TestCase({
      id: row.id,
      projectId: row.project_id,
      requirementId: row.requirement_id,
      code: row.code,
      title: row.title,
      steps: parsedSteps,
      expectedResult: row.expected_result,
      status: row.status,
      isAiGenerated: row.is_ai_generated === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  static generateNextCode(projectId) {
    const rows = db.prepare('SELECT code FROM test_cases WHERE project_id = ?').all(projectId);
    let maxNumber = 0;
    for (const row of rows) {
      if (row.code.startsWith('TC-')) {
        const num = parseInt(row.code.slice(3), 10);
        if (!Number.isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    }
    return `TC-${String(maxNumber + 1).padStart(3, '0')}`;
  }

  static findByProject(projectId) {
    const rows = db
      .prepare('SELECT * FROM test_cases WHERE project_id = ? ORDER BY code ASC')
      .all(projectId);
    return rows.map(TestCase.fromRow);
  }

  static findById(id) {
    const row = db.prepare('SELECT * FROM test_cases WHERE id = ?').get(id);
    return row ? TestCase.fromRow(row) : null;
  }

  /**
   * Creates and persists a new TestCase in SQLite.
   */
  static createTestCase({
    projectId,
    requirementId = null,
    title,
    steps,
    expectedResult,
    status = 'Accepted',
    isAiGenerated = false,
    code,
  }) {
    const now = new Date().toISOString();
    const assignedCode = (code && code.trim()) || TestCase.generateNextCode(projectId);
    const cleanSteps = (Array.isArray(steps) ? steps : [String(steps)])
      .map((s) => String(s).trim())
      .filter(Boolean);

    const tc = new TestCase({
      id: crypto.randomUUID(),
      projectId,
      requirementId: requirementId || null,
      code: assignedCode,
      title: title.trim(),
      steps: cleanSteps,
      expectedResult: expectedResult.trim(),
      status,
      isAiGenerated,
      createdAt: now,
      updatedAt: now,
    });

    db.prepare(
      `INSERT INTO test_cases
       (id, project_id, requirement_id, code, title, steps, expected_result, status, is_ai_generated, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      tc.id,
      tc.projectId,
      tc.requirementId,
      tc.code,
      tc.title,
      JSON.stringify(tc.steps),
      tc.expectedResult,
      tc.status,
      tc.isAiGenerated ? 1 : 0,
      tc.createdAt,
      tc.updatedAt
    );

    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
    return tc;
  }

  /**
   * Main Flow Step 4: User reviews an AI-generated test case ('Accepted' or 'Rejected').
   */
  reviewTestCase(decision) {
    this.status = decision;
    this.updatedAt = new Date().toISOString();

    db.prepare('UPDATE test_cases SET status = ?, updated_at = ? WHERE id = ?').run(
      this.status,
      this.updatedAt,
      this.id
    );
    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(
      this.updatedAt,
      this.projectId
    );
    return this;
  }

  update({ requirementId, title, steps, expectedResult, status, code }) {
    const now = new Date().toISOString();
    if (requirementId !== undefined) this.requirementId = requirementId || null;
    if (code !== undefined && code.trim()) this.code = code.trim();
    if (title !== undefined) this.title = title.trim();
    if (steps !== undefined) {
      this.steps = (Array.isArray(steps) ? steps : String(steps).split('\n'))
        .map((s) => String(s).trim())
        .filter(Boolean);
    }
    if (expectedResult !== undefined) this.expectedResult = expectedResult.trim();
    if (status !== undefined) this.status = status;
    this.updatedAt = now;

    db.prepare(
      `UPDATE test_cases
       SET requirement_id = ?, code = ?, title = ?, steps = ?, expected_result = ?, status = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      this.requirementId,
      this.code,
      this.title,
      JSON.stringify(this.steps),
      this.expectedResult,
      this.status,
      this.updatedAt,
      this.id
    );

    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, this.projectId);
    return this;
  }

  delete() {
    const now = new Date().toISOString();
    db.prepare('DELETE FROM test_cases WHERE id = ?').run(this.id);
    db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, this.projectId);
  }
}
