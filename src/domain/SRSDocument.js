/**
 * src/domain/SRSDocument.js
 * -------------------------
 * Domain class that compiles all project data into a structured IEEE-830
 * Software Requirements Specification (SRS) and exports it as Microsoft Word (.docx).
 *
 * Sections included:
 *   1. Introduction
 *   2. Overall Description
 *   3. Functional Requirements (FR)
 *   4. Non-Functional Requirements (NFR)
 *   5. UML Diagrams (Use Case, Class, Sequence)
 *   6. Test Cases
 *   7. Requirement Traceability Matrix (RTM)
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { Requirement } from './Requirement.js';
import { TestCase } from './TestCase.js';
import { TraceabilityMatrix } from './TraceabilityMatrix.js';
import { UMLDiagram } from './UMLDiagram.js';

export class SRSDocument {
  constructor(project) {
    this.project = project;
    this.version = '1.0';
    this.generatedAt = new Date().toISOString();

    const allReqs = Requirement.findByProject(project.id);
    this.functionalRequirements = allReqs.filter((r) => r.type === 'FR');
    this.nonFunctionalRequirements = allReqs.filter((r) => r.type === 'NFR');
    this.umlDiagrams = UMLDiagram.findByProject(project.id);
    this.testCases = TestCase.findByProject(project.id).filter((tc) => tc.status !== 'Rejected');
    this.rtm = new TraceabilityMatrix(project.id).toJSON();

    const savedIntro = safeParse(project.srsIntro);
    const savedOverall = safeParse(project.srsOverall);

    this.introduction = {
      purpose:
        savedIntro?.purpose ||
        `This Software Requirements Specification (SRS) defines the complete functional and non-functional requirements, UML system models, verification test cases, and traceability matrix for "${project.title}".`,
      scope: savedIntro?.scope || project.description,
      intendedAudience:
        savedIntro?.intendedAudience ||
        'Software engineers, system architects, QA testers, project stakeholders, and CF313 Software Engineering instructors.',
      definitions: savedIntro?.definitions || [
        { term: 'SRS', definition: 'Software Requirements Specification' },
        { term: 'FR', definition: 'Functional Requirement (system behavior and services)' },
        { term: 'NFR', definition: 'Non-Functional Requirement (quality attributes and constraints)' },
        { term: 'UML', definition: 'Unified Modeling Language' },
        { term: 'RTM', definition: 'Requirement Traceability Matrix' },
      ],
    };

    this.overallDescription = {
      productPerspective:
        savedOverall?.productPerspective ||
        `"${project.title}" is designed as a modular web-based software system combining a user-facing client interface, RESTful application logic, and relational data persistence.`,
      userClasses:
        savedOverall?.userClasses ||
        'Primary system actors interact through authenticated web views according to their operational roles and responsibilities.',
      operatingEnvironment:
        savedOverall?.operatingEnvironment ||
        'Modern standards-compliant web browsers (Chrome, Edge, Firefox, Safari) communicating over HTTP/HTTPS with a Node.js + SQLite server.',
      assumptions:
        savedOverall?.assumptions ||
        'Users have network access and valid account credentials. External services operate within standard availability thresholds.',
    };
  }

  static generate(project) {
    return new SRSDocument(project);
  }

  toJSON() {
    return {
      project: {
        id: this.project.id,
        title: this.project.title,
        description: this.project.description,
        createdAt: this.project.createdAt,
        updatedAt: this.project.updatedAt,
      },
      version: this.version,
      generatedAt: this.generatedAt,
      introduction: this.introduction,
      overallDescription: this.overallDescription,
      functionalRequirements: this.functionalRequirements,
      nonFunctionalRequirements: this.nonFunctionalRequirements,
      umlDiagrams: this.umlDiagrams,
      testCases: this.testCases,
      rtm: this.rtm,
    };
  }

  /**
   * Builds a binary .docx buffer containing all 7 SRS sections and optional
   * base64 PNG renders of the UML diagrams sent from the browser preview.
   */
  async toDocxBuffer(diagramImages = {}) {
    const reqCodeMap = new Map(
      [...this.functionalRequirements, ...this.nonFunctionalRequirements].map((r) => [r.id, r.code])
    );

    const heading1 = (text) =>
      new Paragraph({
        text,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 340, after: 140 },
      });

    const heading2 = (text) =>
      new Paragraph({
        text,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 100 },
      });

    const paragraph = (text) =>
      new Paragraph({
        children: [new TextRun({ text: text || 'N/A', size: 21 })],
        spacing: { after: 130 },
      });

    const headerCell = (label) =>
      new TableCell({
        shading: { fill: '1E293B', type: ShadingType.CLEAR, color: 'auto' },
        children: [
          new Paragraph({
            children: [new TextRun({ text: label, bold: true, color: 'FFFFFF', size: 20 })],
          }),
        ],
      });

    const dataCell = (text, bold = false) =>
      new TableCell({
        borders: {
          bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
        },
        children: [
          new Paragraph({
            children: [new TextRun({ text: String(text ?? ''), bold, size: 19 })],
          }),
        ],
      });

    const children = [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: 'SOFTWARE REQUIREMENTS SPECIFICATION (IEEE-830)',
            bold: true,
            color: '4F46E5',
            size: 22,
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: this.project.title, bold: true, size: 38 })],
      }),
      new Paragraph({
        spacing: { after: 300 },
        children: [
          new TextRun({
            text: `Version ${this.version}  |  Generated: ${new Date(
              this.generatedAt
            ).toLocaleString()}  |  ReqStudio (CF313)`,
            color: '64748B',
            size: 20,
          }),
        ],
      }),

      // 1. Introduction
      heading1('1. Introduction'),
      heading2('1.1 Purpose'),
      paragraph(this.introduction.purpose),
      heading2('1.2 Scope'),
      paragraph(this.introduction.scope),
      heading2('1.3 Intended Audience'),
      paragraph(this.introduction.intendedAudience),
      heading2('1.4 Definitions & Acronyms'),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ children: [headerCell('Term'), headerCell('Definition')] }),
          ...this.introduction.definitions.map(
            (d) => new TableRow({ children: [dataCell(d.term, true), dataCell(d.definition)] })
          ),
        ],
      }),

      // 2. Overall Description
      heading1('2. Overall Description'),
      heading2('2.1 Product Perspective'),
      paragraph(this.overallDescription.productPerspective),
      heading2('2.2 User Classes and Characteristics'),
      paragraph(this.overallDescription.userClasses),
      heading2('2.3 Operating Environment'),
      paragraph(this.overallDescription.operatingEnvironment),
      heading2('2.4 Assumptions and Dependencies'),
      paragraph(this.overallDescription.assumptions),

      // 3. Functional Requirements
      heading1(`3. Functional Requirements (${this.functionalRequirements.length})`),
    ];

    if (this.functionalRequirements.length === 0) {
      children.push(paragraph('No functional requirements saved.'));
    } else {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                headerCell('ID'),
                headerCell('Title'),
                headerCell('Description'),
                headerCell('Priority'),
              ],
            }),
            ...this.functionalRequirements.map(
              (r) =>
                new TableRow({
                  children: [
                    dataCell(r.code, true),
                    dataCell(r.title, true),
                    dataCell(r.description),
                    dataCell(r.priority),
                  ],
                })
            ),
          ],
        })
      );
    }

    // 4. Non-Functional Requirements
    children.push(heading1(`4. Non-Functional Requirements (${this.nonFunctionalRequirements.length})`));
    if (this.nonFunctionalRequirements.length === 0) {
      children.push(paragraph('No non-functional requirements saved.'));
    } else {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                headerCell('ID'),
                headerCell('Title'),
                headerCell('Description'),
                headerCell('Priority'),
              ],
            }),
            ...this.nonFunctionalRequirements.map(
              (r) =>
                new TableRow({
                  children: [
                    dataCell(r.code, true),
                    dataCell(r.title, true),
                    dataCell(r.description),
                    dataCell(r.priority),
                  ],
                })
            ),
          ],
        })
      );
    }

    // 5. UML Diagrams
    children.push(heading1(`5. UML Diagrams (${this.umlDiagrams.length})`));
    if (this.umlDiagrams.length === 0) {
      children.push(paragraph('No UML diagrams saved.'));
    } else {
      for (const diag of this.umlDiagrams) {
        children.push(heading2(`${diag.type} Diagram — ${diag.title}`));
        const imgInfo = diagramImages[diag.id];
        if (imgInfo && imgInfo.dataUrl) {
          const base64 = imgInfo.dataUrl.split(',')[1];
          if (base64) {
            const buffer = Buffer.from(base64, 'base64');
            const origW = Number(imgInfo.width) || 600;
            const origH = Number(imgInfo.height) || 380;
            const ratio = Math.min(520 / origW, 1);
            children.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 160 },
                children: [
                  new ImageRun({
                    data: buffer,
                    type: 'png',
                    transformation: {
                      width: Math.round(origW * ratio),
                      height: Math.round(origH * ratio),
                    },
                  }),
                ],
              })
            );
          }
        }
        // Always include the Mermaid specification code block for reference
        children.push(
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: diag.mermaidCode,
                font: 'Courier New',
                size: 17,
                color: '334155',
              }),
            ],
          })
        );
      }
    }

    // 6. Test Cases
    children.push(heading1(`6. Test Cases (${this.testCases.length})`));
    if (this.testCases.length === 0) {
      children.push(paragraph('No test cases recorded.'));
    } else {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                headerCell('ID'),
                headerCell('Req ID'),
                headerCell('Title & Steps'),
                headerCell('Expected Result'),
                headerCell('Status'),
              ],
            }),
            ...this.testCases.map(
              (tc) =>
                new TableRow({
                  children: [
                    dataCell(tc.code, true),
                    dataCell(tc.requirementId ? reqCodeMap.get(tc.requirementId) || '—' : '—'),
                    dataCell(
                      `${tc.title}: ${tc.steps.map((s, idx) => `(${idx + 1}) ${s}`).join(' ')}`
                    ),
                    dataCell(tc.expectedResult),
                    dataCell(tc.status),
                  ],
                })
            ),
          ],
        })
      );
    }

    // 7. RTM
    children.push(
      heading1(
        `7. Requirement Traceability Matrix (${this.rtm.coverage.coveragePercentage}% Coverage)`
      )
    );
    children.push(
      paragraph(
        `Total Requirements: ${this.rtm.coverage.totalRequirements}  |  Covered: ${this.rtm.coverage.coveredCount}  |  Partial: ${this.rtm.coverage.partialCount}  |  Not covered: ${this.rtm.coverage.notCoveredCount}`
      )
    );

    if (this.rtm.rows.length > 0) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                headerCell('Req ID'),
                headerCell('Requirement Title'),
                headerCell('Linked Test Cases'),
                headerCell('Coverage Status'),
              ],
            }),
            ...this.rtm.rows.map(
              (row) =>
                new TableRow({
                  children: [
                    dataCell(row.requirement.code, true),
                    dataCell(row.requirement.title),
                    dataCell(
                      row.linkedTests.length > 0
                        ? row.linkedTests
                            .map((lt) => `${lt.testCase.code} (${lt.coverageStatus})`)
                            .join(', ')
                        : 'None'
                    ),
                    dataCell(row.coverageStatus, true),
                  ],
                })
            ),
          ],
        })
      );
    }

    const doc = new Document({ sections: [{ children }] });
    return Packer.toBuffer(doc);
  }
}

function safeParse(jsonStr) {
  if (!jsonStr) return null;
  try {
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}
