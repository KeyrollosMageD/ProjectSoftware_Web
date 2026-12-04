/**
 * src/routes/projectRoutes.js
 * ---------------------------
 * Express REST API routes covering all 7 Core Features of ReqStudio:
 *   1. Project Management (CRUD + Sample Project)
 *   2. Requirements Management (FR / NFR CRUD)
 *   3. AI Requirements Analysis & Batch Save
 *   4. UML Diagram Generation & Persistence
 *   5. Test Case Management, AI Generation & Review
 *   6. Requirement Traceability Matrix (RTM) & Auto-Sync
 *   7. SRS Generation & DOCX Export
 */

import { Router } from 'express';
import { createSampleProjectForUser } from '../db/seed.js';
import { Project } from '../domain/Project.js';
import { Requirement } from '../domain/Requirement.js';
import { TestCase } from '../domain/TestCase.js';
import { TraceLink } from '../domain/TraceLink.js';
import { TraceabilityMatrix } from '../domain/TraceabilityMatrix.js';
import { UMLDiagram } from '../domain/UMLDiagram.js';
import { requireAuth } from '../middleware/auth.js';
import { aiService } from '../services/AIService.js';

export const projectRouter = Router();
projectRouter.use(requireAuth);

/**
 * Helper to fetch a project and verify that it belongs to the logged-in user.
 */
function findOwnedProject(req, res) {
  const project = Project.findById(req.params.projectId);
  if (!project || project.userId !== req.user.id) {
    res.status(404).json({ error: 'Project not found.' });
    return null;
  }
  return project;
}

// ============================================================================
// 1. PROJECT MANAGEMENT
// ============================================================================

// GET /api/projects - List all projects owned by current user
projectRouter.get('/', (req, res) => {
  const projects = Project.findByUser(req.user.id);
  res.json({
    projects: projects.map((p) => ({
      ...p,
      stats: p.getStats(),
    })),
  });
});

// POST /api/projects - Create a new project
projectRouter.post('/', (req, res, next) => {
  try {
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();

    if (title.length < 2) {
      res.status(400).json({ error: 'Project title must be at least 2 characters.' });
      return;
    }
    if (description.length < 10) {
      res.status(400).json({ error: 'Project description must be at least 10 characters.' });
      return;
    }

    const project = Project.create({
      userId: req.user.id,
      title,
      description,
    });

    res.status(201).json({
      project: { ...project, stats: project.getStats() },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/sample - Create sample CF313 project for current user
projectRouter.post('/sample', (req, res, next) => {
  try {
    const project = createSampleProjectForUser(req.user.id);
    res.status(201).json({
      project: { ...project, stats: project.getStats() },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/projects/:projectId - Get single project details
projectRouter.get('/:projectId', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;
  res.json({
    project: { ...project, stats: project.getStats() },
  });
});

// PUT /api/projects/:projectId - Edit project title/description
projectRouter.put('/:projectId', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : undefined;
    const description =
      req.body?.description !== undefined ? String(req.body.description).trim() : undefined;

    if (title !== undefined && title.length < 2) {
      res.status(400).json({ error: 'Project title must be at least 2 characters.' });
      return;
    }
    if (description !== undefined && description.length < 10) {
      res.status(400).json({ error: 'Project description must be at least 10 characters.' });
      return;
    }

    project.update({ title, description });
    res.json({
      project: { ...project, stats: project.getStats() },
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/projects/:projectId - Delete project
projectRouter.delete('/:projectId', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;
  project.delete();
  res.json({ deleted: true });
});

// ============================================================================
// 2. REQUIREMENTS MANAGEMENT & 3. AI REQUIREMENTS ANALYSIS
// ============================================================================

// GET /api/projects/:projectId/requirements
projectRouter.get('/:projectId/requirements', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;
  res.json({ requirements: Requirement.findByProject(project.id) });
});

// POST /api/projects/:projectId/requirements - Create single FR or NFR
projectRouter.post('/:projectId/requirements', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const type = req.body?.type === 'NFR' ? 'NFR' : 'FR';
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const priority = ['High', 'Medium', 'Low'].includes(req.body?.priority)
      ? req.body.priority
      : 'Medium';
    const code = req.body?.code ? String(req.body.code).trim() : undefined;

    if (!title || !description) {
      res.status(400).json({ error: 'Requirement title and description are required.' });
      return;
    }

    const requirement = Requirement.create({
      projectId: project.id,
      type,
      title,
      description,
      priority,
      code,
    });

    res.status(201).json({ requirement });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:projectId/requirements/batch - Save AI-reviewed requirements
projectRouter.post('/:projectId/requirements/batch', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const list = req.body?.requirements;
    if (!Array.isArray(list) || list.length === 0) {
      res.status(400).json({ error: 'Select at least one requirement to save.' });
      return;
    }

    const saved = project.saveRequirements(list);
    res.status(201).json({ requirements: saved });
  } catch (err) {
    next(err);
  }
});

// PUT /api/projects/:projectId/requirements/:reqId - Edit requirement
projectRouter.put('/:projectId/requirements/:reqId', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const requirement = Requirement.findById(req.params.reqId);
    if (!requirement || requirement.projectId !== project.id) {
      res.status(404).json({ error: 'Requirement not found.' });
      return;
    }

    requirement.update({
      type: req.body?.type === 'NFR' ? 'NFR' : req.body?.type === 'FR' ? 'FR' : undefined,
      title: req.body?.title,
      description: req.body?.description,
      priority: ['High', 'Medium', 'Low'].includes(req.body?.priority)
        ? req.body.priority
        : undefined,
      code: req.body?.code,
    });

    res.json({ requirement });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/projects/:projectId/requirements/:reqId
projectRouter.delete('/:projectId/requirements/:reqId', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;

  const requirement = Requirement.findById(req.params.reqId);
  if (!requirement || requirement.projectId !== project.id) {
    res.status(404).json({ error: 'Requirement not found.' });
    return;
  }

  requirement.delete();
  res.json({ deleted: true });
});

// POST /api/projects/:projectId/analyze - Analyze project description with Gemini AI
projectRouter.post('/:projectId/analyze', async (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    // Allow updating description right before analysis if edited on the page
    if (typeof req.body?.description === 'string' && req.body.description.trim().length >= 10) {
      project.update({ description: req.body.description });
    }

    const suggestions = await project.analyzeWithAI(aiService);
    res.json({ suggestions });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 4. UML DIAGRAM GENERATION & STORAGE
// ============================================================================

// GET /api/projects/:projectId/uml
projectRouter.get('/:projectId/uml', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;
  res.json({ diagrams: UMLDiagram.findByProject(project.id) });
});

// POST /api/projects/:projectId/uml/generate - Generate Mermaid UML via Gemini AI
projectRouter.post('/:projectId/uml/generate', async (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const type = req.body?.type;
    if (!['UseCase', 'Class', 'Sequence'].includes(type)) {
      res.status(400).json({ error: 'Diagram type must be UseCase, Class, or Sequence.' });
      return;
    }

    const generated = await project.generateDiagram(type, aiService);
    const saved = UMLDiagram.saveOrUpdateByType({
      projectId: project.id,
      type,
      title: generated.title,
      mermaidCode: generated.mermaidCode,
    });

    res.json({ generated, diagram: saved });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:projectId/uml - Save edited Mermaid diagram code
projectRouter.post('/:projectId/uml', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const type = req.body?.type;
    const title = String(req.body?.title || '').trim();
    const mermaidCode = String(req.body?.mermaidCode || '').trim();

    if (!['UseCase', 'Class', 'Sequence'].includes(type) || !mermaidCode) {
      res.status(400).json({ error: 'Valid diagram type and Mermaid code are required.' });
      return;
    }

    const diagram = UMLDiagram.saveOrUpdateByType({
      projectId: project.id,
      type,
      title: title || `${project.title} - ${type} Diagram`,
      mermaidCode,
    });

    res.status(201).json({ diagram });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 5. TEST CASE MANAGEMENT & AI GENERATION
// ============================================================================

// GET /api/projects/:projectId/test-cases
projectRouter.get('/:projectId/test-cases', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;
  res.json({ testCases: TestCase.findByProject(project.id) });
});

// POST /api/projects/:projectId/test-cases - Create manual test case
projectRouter.post('/:projectId/test-cases', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const title = String(req.body?.title || '').trim();
    const expectedResult = String(req.body?.expectedResult || '').trim();
    const steps = Array.isArray(req.body?.steps)
      ? req.body.steps
      : String(req.body?.steps || '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);

    if (!title || steps.length === 0 || !expectedResult) {
      res.status(400).json({ error: 'Title, steps, and expected result are required.' });
      return;
    }

    const testCase = TestCase.createTestCase({
      projectId: project.id,
      requirementId: req.body?.requirementId || null,
      title,
      steps,
      expectedResult,
      status: req.body?.status || 'Accepted',
      isAiGenerated: false,
      code: req.body?.code,
    });

    const rtm = new TraceabilityMatrix(project.id);
    rtm.updateAutomatically();

    res.status(201).json({ testCase, rtm: rtm.toJSON() });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:projectId/test-cases/generate - Generate AI test cases for requirements
projectRouter.post('/:projectId/test-cases/generate', async (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const created = await project.generateTestCases(aiService);
    res.status(201).json({
      generatedCount: created.length,
      testCases: created,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/projects/:projectId/test-cases/:tcId/review - Accept or Reject test case
projectRouter.patch('/:projectId/test-cases/:tcId/review', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const tc = TestCase.findById(req.params.tcId);
    if (!tc || tc.projectId !== project.id) {
      res.status(404).json({ error: 'Test case not found.' });
      return;
    }

    const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Accepted';
    tc.reviewTestCase(decision);

    // Main Flow Step 4: RTM updates automatically when AI test cases are reviewed
    const rtm = new TraceabilityMatrix(project.id);
    rtm.updateAutomatically();

    res.json({ testCase: tc, rtm: rtm.toJSON() });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:projectId/test-cases/review-all - Batch Accept/Reject all Pending Review cases
projectRouter.post('/:projectId/test-cases/review-all', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Accepted';
    const pending = TestCase.findByProject(project.id).filter(
      (tc) => tc.status === 'Pending Review'
    );

    for (const tc of pending) {
      tc.reviewTestCase(decision);
    }

    const rtm = new TraceabilityMatrix(project.id);
    rtm.updateAutomatically();

    res.json({
      updatedCount: pending.length,
      testCases: TestCase.findByProject(project.id),
      rtm: rtm.toJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/projects/:projectId/test-cases/:tcId - Update test case
projectRouter.put('/:projectId/test-cases/:tcId', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const tc = TestCase.findById(req.params.tcId);
    if (!tc || tc.projectId !== project.id) {
      res.status(404).json({ error: 'Test case not found.' });
      return;
    }

    tc.update({
      requirementId: req.body?.requirementId,
      title: req.body?.title,
      steps: req.body?.steps,
      expectedResult: req.body?.expectedResult,
      status: req.body?.status,
      code: req.body?.code,
    });

    const rtm = new TraceabilityMatrix(project.id);
    rtm.updateAutomatically();

    res.json({ testCase: tc, rtm: rtm.toJSON() });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/projects/:projectId/test-cases/:tcId - Delete test case
projectRouter.delete('/:projectId/test-cases/:tcId', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;

  const tc = TestCase.findById(req.params.tcId);
  if (!tc || tc.projectId !== project.id) {
    res.status(404).json({ error: 'Test case not found.' });
    return;
  }

  tc.delete();
  const rtm = new TraceabilityMatrix(project.id);
  res.json({ deleted: true, rtm: rtm.toJSON() });
});

// ============================================================================
// 6. REQUIREMENT TRACEABILITY MATRIX (RTM)
// ============================================================================

// GET /api/projects/:projectId/rtm
projectRouter.get('/:projectId/rtm', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;
  const rtm = new TraceabilityMatrix(project.id);
  res.json(rtm.toJSON());
});

// POST /api/projects/:projectId/rtm/sync
projectRouter.post('/:projectId/rtm/sync', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;
  const rtm = new TraceabilityMatrix(project.id);
  rtm.updateAutomatically();
  res.json(rtm.toJSON());
});

// POST /api/projects/:projectId/rtm/links - Manually create/update TraceLink
projectRouter.post('/:projectId/rtm/links', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const { requirementId, testCaseId, coverageStatus, notes } = req.body || {};
    const reqObj = Requirement.findById(requirementId);
    const tcObj = TestCase.findById(testCaseId);

    if (!reqObj || reqObj.projectId !== project.id || !tcObj || tcObj.projectId !== project.id) {
      res.status(400).json({ error: 'Requirement and Test Case must belong to this project.' });
      return;
    }

    const validStatus = ['Covered', 'Partial', 'Not covered'].includes(coverageStatus)
      ? coverageStatus
      : 'Covered';

    const rtm = new TraceabilityMatrix(project.id);
    const link = rtm.linkReqToTest(requirementId, testCaseId, validStatus, notes || null);
    res.status(201).json({ link, rtm: rtm.toJSON() });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/projects/:projectId/rtm/links/:linkId - Update TraceLink coverage status
projectRouter.patch('/:projectId/rtm/links/:linkId', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const link = TraceLink.findById(req.params.linkId);
    if (!link || link.projectId !== project.id) {
      res.status(404).json({ error: 'TraceLink not found.' });
      return;
    }

    const validStatus = ['Covered', 'Partial', 'Not covered'].includes(req.body?.coverageStatus)
      ? req.body.coverageStatus
      : link.coverageStatus;

    link.updateStatus(validStatus, req.body?.notes);
    const rtm = new TraceabilityMatrix(project.id);
    res.json({ link, rtm: rtm.toJSON() });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/projects/:projectId/rtm/links/:linkId - Remove TraceLink
projectRouter.delete('/:projectId/rtm/links/:linkId', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;

  const link = TraceLink.findById(req.params.linkId);
  if (!link || link.projectId !== project.id) {
    res.status(404).json({ error: 'TraceLink not found.' });
    return;
  }

  link.delete();
  const rtm = new TraceabilityMatrix(project.id);
  res.json({ deleted: true, rtm: rtm.toJSON() });
});

// ============================================================================
// 7. SRS DOCUMENTATION & DOCX EXPORT
// ============================================================================

// GET /api/projects/:projectId/srs - Compile full SRS JSON preview
projectRouter.get('/:projectId/srs', (req, res) => {
  const project = findOwnedProject(req, res);
  if (!project) return;
  const srs = project.generateSRS();
  res.json({ srs: srs.toJSON() });
});

// PUT /api/projects/:projectId/srs/sections - Save edited Intro & Overall Description
projectRouter.put('/:projectId/srs/sections', (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const { introduction, overallDescription } = req.body || {};
    project.update({
      srsIntro: introduction ? JSON.stringify(introduction) : project.srsIntro,
      srsOverall: overallDescription ? JSON.stringify(overallDescription) : project.srsOverall,
    });

    const srs = project.generateSRS();
    res.json({ srs: srs.toJSON() });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:projectId/srs/export-docx - Generate and stream Word (.docx) file
projectRouter.post('/:projectId/srs/export-docx', async (req, res, next) => {
  try {
    const project = findOwnedProject(req, res);
    if (!project) return;

    const srs = project.generateSRS();
    const diagramImages = req.body?.diagramImages || {};
    const buffer = await srs.toDocxBuffer(diagramImages);

    const slug =
      project.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'project';

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${slug}-srs.docx"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});
