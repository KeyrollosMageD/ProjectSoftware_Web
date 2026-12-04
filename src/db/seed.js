/**
 * src/db/seed.js
 * --------------
 * Populates the database on first run with a demo Student / Dev Team account
 * and one complete sample CF313 Software Engineering project ("UniTrack") so
 * every page (Dashboard, Requirements, UML, Test Cases, RTM, SRS) looks
 * complete and demo-ready out of the box.
 */

import { db } from './database.js';
import { Project } from '../domain/Project.js';
import { Requirement } from '../domain/Requirement.js';
import { TestCase } from '../domain/TestCase.js';
import { TraceabilityMatrix } from '../domain/TraceabilityMatrix.js';
import { UMLDiagram } from '../domain/UMLDiagram.js';
import { User } from '../domain/User.js';

export function createSampleProjectForUser(userId) {
  const project = Project.create({
    userId,
    title: 'UniTrack – Smart Campus Lab & Equipment Booking System',
    description: `UniTrack is a university resource booking platform built for engineering students, faculty supervisors, and laboratory administrators. Students can search specialized campus labs (Robotics, Embedded Systems, Networking, and AI Compute), inspect real-time workstation availability, and book 1-to-4 hour lab sessions.

Bookings that include restricted hardware kits require approval from a faculty supervisor before confirmation. When a lab time slot reaches full capacity, students can join an automated FIFO waitlist that promotes the next queued student immediately upon cancellation. Lab administrators can define maintenance blackout windows during which bookings are blocked.

The system must prevent double-booking race conditions under concurrent requests, respond to availability searches in under 400ms for up to 500 concurrent users, hash all user passwords with bcrypt, and enforce JWT authentication.`,
  });

  // Seed Functional Requirements (FR)
  const fr1 = Requirement.create({
    projectId: project.id,
    code: 'FR-001',
    type: 'FR',
    title: 'Role-Based Institutional Authentication',
    description:
      'The system shall allow students, faculty supervisors, and lab administrators to sign up and log in using institutional email credentials with role-based permissions.',
    priority: 'High',
  });

  const fr2 = Requirement.create({
    projectId: project.id,
    code: 'FR-002',
    type: 'FR',
    title: 'Real-Time Lab & Workstation Booking',
    description:
      'The system shall enable students to filter laboratories by equipment tags, view real-time slot availability, and reserve 1-to-4 hour sessions.',
    priority: 'High',
  });

  const fr3 = Requirement.create({
    projectId: project.id,
    code: 'FR-003',
    type: 'FR',
    title: 'Faculty Approval for Restricted Hardware Kits',
    description:
      'The system shall route reservations requesting restricted hardware kits to the assigned faculty supervisor for approval or rejection.',
    priority: 'Medium',
  });

  const fr4 = Requirement.create({
    projectId: project.id,
    code: 'FR-004',
    type: 'FR',
    title: 'Automated FIFO Waitlist Promotion',
    description:
      'When a lab slot is full, students shall be able to join a FIFO waitlist that automatically promotes the first queued student if a confirmed booking is cancelled.',
    priority: 'Medium',
  });

  const fr5 = Requirement.create({
    projectId: project.id,
    code: 'FR-005',
    type: 'FR',
    title: 'Maintenance Blackout Scheduling',
    description:
      'Lab administrators shall be able to configure maintenance blackout windows that prevent new student reservations during scheduled servicing.',
    priority: 'Low',
  });

  // Seed Non-Functional Requirements (NFR)
  const nfr1 = Requirement.create({
    projectId: project.id,
    code: 'NFR-001',
    type: 'NFR',
    title: 'Availability Search Response Time',
    description:
      'Lab availability queries shall return results within 400 milliseconds at the 95th percentile under 500 concurrent users.',
    priority: 'High',
  });

  const nfr2 = Requirement.create({
    projectId: project.id,
    code: 'NFR-002',
    type: 'NFR',
    title: 'Zero Double-Booking Concurrency Guarantee',
    description:
      'The database transaction layer shall prevent overlapping reservations for the same workstation when simultaneous booking requests arrive.',
    priority: 'High',
  });

  const nfr3 = Requirement.create({
    projectId: project.id,
    code: 'NFR-003',
    type: 'NFR',
    title: 'Password Hashing & JWT Session Security',
    description:
      'All user passwords shall be hashed using bcrypt (cost >= 10) and protected API routes shall require a valid signed JWT token.',
    priority: 'High',
  });

  // Seed all 3 UML Diagram types (UseCase, Class, Sequence)
  UMLDiagram.saveOrUpdateByType({
    projectId: project.id,
    type: 'UseCase',
    title: 'UniTrack Use Case Diagram',
    mermaidCode: `flowchart LR
  Student(["Student"])
  Faculty(["Faculty Supervisor"])
  Admin(["Lab Administrator"])

  subgraph UniTrack ["UniTrack Lab Booking System"]
    UC1("Sign In & Manage Account")
    UC2("Search Lab & Equipment Availability")
    UC3("Reserve Workstation Slot")
    UC4("Join Automated FIFO Waitlist")
    UC5("Approve or Reject Hardware Kit Request")
    UC6("Schedule Maintenance Blackout Window")
  end

  Student --> UC1
  Student --> UC2
  Student --> UC3
  Student --> UC4
  Faculty --> UC1
  Faculty --> UC5
  Admin --> UC1
  Admin --> UC6
  UC3 -. "requires approval" .-> UC5`,
  });

  UMLDiagram.saveOrUpdateByType({
    projectId: project.id,
    type: 'Class',
    title: 'UniTrack Domain Class Diagram',
    mermaidCode: `classDiagram
  class User {
    +String id
    +String name
    +String email
    +String role
    +verifyPassword() Boolean
  }
  class Laboratory {
    +String id
    +String name
    +Int capacity
    +getAvailableSlots(Date date) List
  }
  class Reservation {
    +String id
    +DateTime startTime
    +DateTime endTime
    +String status
    +confirm() void
    +cancel() void
  }
  class WaitlistEntry {
    +String id
    +Int position
    +promote() Reservation
  }

  User "1" --> "0..*" Reservation : places
  Laboratory "1" --> "0..*" Reservation : hosts
  Laboratory "1" --> "0..*" WaitlistEntry : queues`,
  });

  UMLDiagram.saveOrUpdateByType({
    projectId: project.id,
    type: 'Sequence',
    title: 'UniTrack Reservation & Approval Sequence Diagram',
    mermaidCode: `sequenceDiagram
  actor Student
  participant UI as Web Browser
  participant API as Express Server
  participant DB as SQLite Database
  actor Faculty as Faculty Supervisor

  Student->>UI: Choose Robotics Lab (14:00-16:00) + LiDAR Kit
  UI->>API: POST /reservations
  API->>DB: Check conflicts & INSERT Reservation (Pending)
  DB-->>API: Saved
  API-->>UI: 201 Created (Pending Approval)
  Faculty->>UI: Click Approve Request
  UI->>API: PATCH /reservations/:id/approve
  API->>DB: UPDATE status = Confirmed
  DB-->>API: OK
  API-->>Student: Booking Confirmed`,
  });

  // Seed Test Cases (including one 'Pending Review' AI test case ready for live demo!)
  const tc1 = TestCase.createTestCase({
    projectId: project.id,
    requirementId: fr1.id,
    code: 'TC-001',
    title: 'Verify Student Login & Protected Route Authorization',
    steps: [
      'Open login page and sign in with valid student email and password.',
      'Verify JWT token is returned and stored.',
      'Attempt to call an admin-only endpoint using student credentials.',
    ],
    expectedResult:
      'Login succeeds with HTTP 200 and admin-only route returns HTTP 403 Forbidden.',
    status: 'Passed',
    isAiGenerated: false,
  });

  const tc2 = TestCase.createTestCase({
    projectId: project.id,
    requirementId: fr2.id,
    code: 'TC-002',
    title: 'Reserve Available 2-Hour Embedded Systems Workstation',
    steps: [
      'Filter labs by tag "Embedded Systems".',
      'Select Workstation #3 for 10:00–12:00 tomorrow and click Confirm.',
    ],
    expectedResult:
      'Booking is persisted and the 10:00–12:00 slot immediately appears reserved.',
    status: 'Accepted',
    isAiGenerated: true,
  });

  const tc3 = TestCase.createTestCase({
    projectId: project.id,
    requirementId: fr3.id,
    code: 'TC-003',
    title: 'Supervisor Approval Workflow for Restricted Hardware Kit',
    steps: [
      'Submit booking requesting restricted Robotics LiDAR kit.',
      'Sign in as Faculty Supervisor and approve the pending request.',
    ],
    expectedResult: 'Reservation status transitions from Pending Approval to Confirmed.',
    status: 'Accepted',
    isAiGenerated: true,
  });

  const tc4 = TestCase.createTestCase({
    projectId: project.id,
    requirementId: fr4.id,
    code: 'TC-004',
    title: 'Automatic Waitlist Promotion Upon Cancellation',
    steps: [
      'Book all seats in AI Compute Lab 14:00–16:00.',
      'Join waitlist as Student B, then cancel Student A reservation.',
    ],
    expectedResult: 'Student B is automatically promoted to a Confirmed booking.',
    status: 'Accepted',
    isAiGenerated: true,
  });

  // Pending Review AI test case for FR-005 so student can demo clicking "Accept" -> RTM auto-update!
  TestCase.createTestCase({
    projectId: project.id,
    requirementId: fr5.id,
    code: 'TC-005',
    title: 'Prevent Student Booking During Scheduled Maintenance Blackout',
    steps: [
      'Configure a maintenance blackout on Networking Lab for Friday 08:00–12:00.',
      'Attempt to book Networking Lab as a student for Friday 09:00–11:00.',
    ],
    expectedResult: 'System blocks the booking and displays maintenance blackout notice.',
    status: 'Pending Review',
    isAiGenerated: true,
  });

  const tc6 = TestCase.createTestCase({
    projectId: project.id,
    requirementId: nfr1.id,
    code: 'TC-006',
    title: 'Benchmark Availability Endpoint Under 500 Concurrent Users',
    steps: [
      'Populate 2,000 reservations across campus laboratories.',
      'Run 500 concurrent availability search requests for 60 seconds.',
    ],
    expectedResult: '95th percentile response time stays under 400ms with 0% server errors.',
    status: 'Accepted',
    isAiGenerated: true,
  });

  const tc7 = TestCase.createTestCase({
    projectId: project.id,
    requirementId: nfr2.id,
    code: 'TC-007',
    title: 'Simultaneous Double-Booking Prevention Test',
    steps: [
      'Send two simultaneous POST /reservations requests for the same workstation and time.',
    ],
    expectedResult: 'Exactly one succeeds (201) and the second is rejected (409 Conflict).',
    status: 'Passed',
    isAiGenerated: false,
  });

  TestCase.createTestCase({
    projectId: project.id,
    requirementId: nfr3.id,
    code: 'TC-008',
    title: 'Verify Bcrypt Password Hash & Invalid JWT Rejection',
    steps: [
      'Inspect users.password_hash in SQLite after registration.',
      'Send API request with tampered Bearer token.',
    ],
    expectedResult: 'Password hash starts with $2a$/$2b$ and tampered token returns HTTP 401.',
    status: 'Accepted',
    isAiGenerated: true,
  });

  // Seed RTM TraceLinks (with Covered, Partial, and FR-005 initially Not covered until TC-005 is accepted)
  const rtm = new TraceabilityMatrix(project.id);
  rtm.linkReqToTest(fr1.id, tc1.id, 'Covered', 'Login & RBAC verified');
  rtm.linkReqToTest(fr2.id, tc2.id, 'Covered', 'Standard workstation booking verified');
  rtm.linkReqToTest(fr3.id, tc3.id, 'Partial', 'Approval verified; rejection email pending');
  rtm.linkReqToTest(fr4.id, tc4.id, 'Covered', 'FIFO promotion verified');
  rtm.linkReqToTest(nfr1.id, tc6.id, 'Partial', 'Local benchmark passed; lab staging pending');
  rtm.linkReqToTest(nfr2.id, tc7.id, 'Covered', 'Concurrency transaction test passed');
  rtm.updateAutomatically();

  return project;
}

export async function seedDatabaseIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (row.count > 0) return;

  const demoUser = await User.create({
    name: 'Alex Morgan (CF313 Team)',
    email: 'student@reqstudio.edu',
    password: 'Password123!',
  });

  createSampleProjectForUser(demoUser.id);
  console.log('Seeded demo user (student@reqstudio.edu / Password123!) and sample CF313 project.');
}
