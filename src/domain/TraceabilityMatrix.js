/**
 * src/domain/TraceabilityMatrix.js
 * --------------------------------
 * Domain class managing the Requirement Traceability Matrix (RTM) for a Project.
 * Implements:
 *   - linkReqToTest(reqId, testId, coverageStatus)
 *   - updateAutomatically()  -> creates TraceLinks when AI test cases are accepted
 *   - getCoverage()          -> calculates Covered / Partial / Not covered counts and %
 */

import { db } from '../db/database.js';
import { Requirement } from './Requirement.js';
import { TestCase } from './TestCase.js';
import { TraceLink } from './TraceLink.js';

export class TraceabilityMatrix {
  constructor(projectId) {
    this.projectId = projectId;
  }

  /**
   * Links a requirement to a test case by creating/updating a TraceLink.
   */
  linkReqToTest(reqId, testId, coverageStatus = 'Covered', notes = null) {
    return TraceLink.createOrUpdate({
      projectId: this.projectId,
      requirementId: reqId,
      testCaseId: testId,
      coverageStatus,
      notes,
    });
  }

  /**
   * Automatically updates the RTM when test cases are accepted or updated:
   * - Removes links to Rejected test cases.
   * - Creates a TraceLink for any Accepted / Passed / Failed test case that has a requirementId.
   */
  updateAutomatically() {
    const testCases = TestCase.findByProject(this.projectId);
    const existingLinks = TraceLink.findByProject(this.projectId);
    const existingPairs = new Set(
      existingLinks.map((link) => `${link.requirementId}::${link.testCaseId}`)
    );

    const activeStatuses = new Set(['Accepted', 'Passed', 'Failed']);

    for (const tc of testCases) {
      if (tc.status === 'Rejected') {
        db.prepare('DELETE FROM trace_links WHERE project_id = ? AND test_case_id = ?').run(
          this.projectId,
          tc.id
        );
        continue;
      }

      if (tc.requirementId && activeStatuses.has(tc.status)) {
        const pairKey = `${tc.requirementId}::${tc.id}`;
        if (!existingPairs.has(pairKey)) {
          const defaultStatus = tc.status === 'Failed' ? 'Partial' : 'Covered';
          this.linkReqToTest(
            tc.requirementId,
            tc.id,
            defaultStatus,
            tc.isAiGenerated ? 'Auto-linked on AI test case acceptance' : 'Auto-linked from test case'
          );
        }
      }
    }

    return TraceLink.findByProject(this.projectId);
  }

  /**
   * Builds the full matrix rows pairing every Requirement with its linked TestCases.
   */
  buildRows() {
    const requirements = Requirement.findByProject(this.projectId);
    const testCases = TestCase.findByProject(this.projectId);
    const links = TraceLink.findByProject(this.projectId);

    const tcMap = new Map(testCases.map((tc) => [tc.id, tc]));
    const linksByReq = new Map();

    for (const link of links) {
      if (!linksByReq.has(link.requirementId)) {
        linksByReq.set(link.requirementId, []);
      }
      linksByReq.get(link.requirementId).push(link);
    }

    return requirements.map((req) => {
      const reqLinks = linksByReq.get(req.id) || [];
      const linkedTests = [];

      for (const link of reqLinks) {
        const tc = tcMap.get(link.testCaseId);
        if (!tc || tc.status === 'Rejected') continue;
        linkedTests.push({
          linkId: link.id,
          coverageStatus: link.coverageStatus,
          notes: link.notes,
          testCase: tc,
        });
      }

      // Compute requirement-level coverage status
      let coverageStatus = 'Not covered';
      if (linkedTests.some((lt) => lt.coverageStatus === 'Covered')) {
        coverageStatus = 'Covered';
      } else if (linkedTests.some((lt) => lt.coverageStatus === 'Partial')) {
        coverageStatus = 'Partial';
      }

      return {
        requirement: req,
        coverageStatus,
        linkedTests,
      };
    });
  }

  /**
   * Calculates coverage counts and percentage across all project requirements.
   * Covered counts as 100% weight and Partial counts as 50% weight.
   */
  getCoverage() {
    const rows = this.buildRows();
    const totalRequirements = rows.length;

    if (totalRequirements === 0) {
      return {
        totalRequirements: 0,
        coveredCount: 0,
        partialCount: 0,
        notCoveredCount: 0,
        coveragePercentage: 0,
      };
    }

    let coveredCount = 0;
    let partialCount = 0;
    let notCoveredCount = 0;

    for (const row of rows) {
      if (row.coverageStatus === 'Covered') coveredCount++;
      else if (row.coverageStatus === 'Partial') partialCount++;
      else notCoveredCount++;
    }

    const weighted = coveredCount + partialCount * 0.5;
    const coveragePercentage = Math.round((weighted / totalRequirements) * 1000) / 10;

    return {
      totalRequirements,
      coveredCount,
      partialCount,
      notCoveredCount,
      coveragePercentage,
    };
  }

  toJSON() {
    return {
      projectId: this.projectId,
      coverage: this.getCoverage(),
      rows: this.buildRows(),
      links: TraceLink.findByProject(this.projectId),
    };
  }
}
