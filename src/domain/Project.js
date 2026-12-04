/**
 * src/domain/Project.js
 * ---------------------
 * Central aggregate root representing a Software Engineering Project.
 * Coordinates the main ReqStudio workflow methods:
 *   1. Project.create(title, description)
 *   2. project.analyzeWithAI(aiService) -> suggestedRequirements
 *   3. project.saveRequirements(items)  -> Requirement[]
 *   4. project.generateDiagram(type, aiService) -> Mermaid UML
 *   5. project.generateTestCases(aiService) -> Pending Review TestCases
 *   6. project.generateSRS() -> SRSDocument
 */

import crypto from 'crypto';
import { db } from '../db/database.js';
import { Requirement } from './Requirement.js';
import { SRSDocument } from './SRSDocument.js';
import { TestCase } from './TestCase.js';
import { TraceabilityMatrix } from './TraceabilityMatrix.js';
import { UMLDiagram } from './UMLDiagram.js';

export class Project {
  constructor({
    id,
    userId,
    title,
    description,
    srsIntro = null,
    srsOverall = null,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.userId = userId;
    this.title = title;
    this.description = description;
    this.srsIntro = srsIntro;
    this.srsOverall = srsOverall;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  static fromRow(row) {
    return new Project({
      id: row.id,
      userId: row.user_id,
      title: row.title,
      description: row.description,
      srsIntro: row.srs_intro,
      srsOverall: row.srs_overall,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  static findByUser(userId) {
    const rows = db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userId);
    return rows.map(Project.fromRow);
  }

  static findById(id) {
    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    return row ? Project.fromRow(row) : null;
  }

  static create({ userId, title, description }) {
    const now = new Date().toISOString();
    const project = new Project({
      id: crypto.randomUUID(),
      userId,
      title: title.trim(),
      description: description.trim(),
      createdAt: now,
      updatedAt: now,
    });

    db.prepare(
      `INSERT INTO projects (id, user_id, title, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      project.id,
      project.userId,
      project.title,
      project.description,
      project.createdAt,
      project.updatedAt
    );

    return project;
  }

  update({ title, description, srsIntro, srsOverall }) {
    const now = new Date().toISOString();
    if (title !== undefined) this.title = title.trim();
    if (description !== undefined) this.description = description.trim();
    if (srsIntro !== undefined) this.srsIntro = srsIntro;
    if (srsOverall !== undefined) this.srsOverall = srsOverall;
    this.updatedAt = now;

    db.prepare(
      `UPDATE projects
       SET title = ?, description = ?, srs_intro = ?, srs_overall = ?, updated_at = ?
       WHERE id = ?`
    ).run(this.title, this.description, this.srsIntro, this.srsOverall, this.updatedAt, this.id);

    return this;
  }

  delete() {
    db.prepare('DELETE FROM projects WHERE id = ?').run(this.id);
  }

  /**
   * Computes summary counts for Dashboard cards.
   */
  getStats() {
    const reqs = Requirement.findByProject(this.id);
    const diagrams = UMLDiagram.findByProject(this.id);
    const tests = TestCase.findByProject(this.id);
    const coverage = new TraceabilityMatrix(this.id).getCoverage();

    return {
      requirementsCount: reqs.length,
      frCount: reqs.filter((r) => r.type === 'FR').length,
      nfrCount: reqs.filter((r) => r.type === 'NFR').length,
      diagramsCount: diagrams.length,
      testCasesCount: tests.filter((t) => t.status !== 'Rejected').length,
      pendingTestsCount: tests.filter((t) => t.status === 'Pending Review').length,
      coveragePercentage: coverage.coveragePercentage,
    };
  }

  /**
   * Main Flow Step 2a: Analyze project description with AI.
   */
  async analyzeWithAI(aiService) {
    return aiService.analyzeDescription(this.title, this.description);
  }

  /**
   * Main Flow Step 2b: Batch-save reviewed requirements with FR/NFR classification.
   */
  saveRequirements(items) {
    const saved = [];
    const saveTransaction = db.transaction(() => {
      for (const item of items) {
        saved.push(
          Requirement.create({
            projectId: this.id,
            type: item.type === 'NFR' ? 'NFR' : 'FR',
            title: item.title,
            description: item.description,
            priority: ['High', 'Medium', 'Low'].includes(item.priority) ? item.priority : 'Medium',
          })
        );
      }
    });
    saveTransaction();
    return saved;
  }

  /**
   * Main Flow Step 3: Generate Mermaid UML diagram from saved requirements.
   */
  async generateDiagram(type, aiService) {
    const requirements = Requirement.findByProject(this.id);
    return aiService.generateUML(type, this, requirements);
  }

  /**
   * Main Flow Step 4: Generate candidate test cases for each saved requirement.
   */
  async generateTestCases(aiService) {
    const requirements = Requirement.findByProject(this.id);
    const aiTestCases = await aiService.generateTestCases(this, requirements);
    const validReqIds = new Set(requirements.map((r) => r.id));

    const created = [];
    const createTransaction = db.transaction(() => {
      for (const tc of aiTestCases) {
        const reqId = validReqIds.has(tc.requirementId) ? tc.requirementId : null;
        created.push(
          TestCase.createTestCase({
            projectId: this.id,
            requirementId: reqId,
            title: tc.title,
            steps: tc.steps,
            expectedResult: tc.expectedResult,
            status: 'Pending Review',
            isAiGenerated: true,
          })
        );
      }
    });
    createTransaction();
    return created;
  }

  /**
   * Main Flow Step 5: Generate full structured SRSDocument.
   */
  generateSRS() {
    return SRSDocument.generate(this);
  }
}
