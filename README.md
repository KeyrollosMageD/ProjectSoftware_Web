# ReqStudio – AI-Powered Software Requirements & UML Generation Platform

**Course CF313 – Software Engineering Project**

ReqStudio is a clean, modern, full-stack web application designed for university Software Engineering students and development teams. It guides users through the complete requirements engineering workflow: creating software projects, eliciting **Functional (FR)** and **Non-Functional (NFR)** requirements with **Google Gemini AI**, generating and rendering **Mermaid UML diagrams**, generating and reviewing **Test Cases**, maintaining an automatically synchronized **Requirement Traceability Matrix (RTM)**, and exporting a structured **Software Requirements Specification (SRS)** in **PDF** and **DOCX** formats.

The codebase is intentionally built with **plain HTML, CSS, and vanilla JavaScript** on the frontend and **Node.js + Express + SQLite** on the backend — with clear section comments across every file so it is straightforward to walk through in an oral discussion.

---

## Feature List

1. **Email & Password Authentication (`login.html`)**
   - Register and log in as the **User (Student / Dev Team)** actor.
   - Passwords hashed with `bcryptjs` and sessions authenticated with signed JWT tokens.
   - Includes a pre-seeded CF313 demo account (`student@reqstudio.edu` / `Password123!`) and a sample project (`UniTrack – Smart Campus Lab & Equipment Booking System`) on first launch.

2. **Centralized Project Management (`dashboard.html`)**
   - Create, edit, delete, and list software projects (`title`, `description`).
   - Visual 5-step Software Engineering pipeline summary and active-project workspace selector in the sidebar.

3. **Requirements Management (`requirements.html`)**
   - Create, edit, delete, filter, and search software requirements.
   - Classify each item as **Functional (`FR`)** or **Non-Functional (`NFR`)** with sequential IDs (`FR-001`, `NFR-001`), title, description, and priority (`High`, `Medium`, `Low`).

4. **AI Requirements Analysis (`ai-analysis.html`)**
   - **"Analyze Project Description with AI"** sends the project description to Google Gemini via `AIService.analyzeDescription()`.
   - Review candidate requirements, select which ones to keep, edit text, choose `FR` or `NFR` for each item, and save selected items in one batch.

5. **UML Diagram Generation (`uml.html`)**
   - Generate **Use Case**, **Class**, and **Sequence** diagrams from saved project requirements via Gemini AI.
   - Renders diagrams visually in the browser using **Mermaid** (loaded from CDN), displays editable Mermaid source code side-by-side, saves diagrams to SQLite, and downloads **PNG**, **SVG**, or **`.mmd`** files.

6. **Test Case Management & AI Generation (`test-cases.html`)**
   - Create, edit, filter, and delete manual test cases (`TC-001`, title, steps, expected result, status).
   - **"Generate Test Cases with AI"** creates candidate test cases (`Pending Review`) for every requirement.
   - Review and **Accept** or **Reject** each AI test case — accepting automatically updates the RTM.

7. **Requirement Traceability Matrix (`rtm.html`)**
   - Links requirements (`FR`/`NFR`) to test cases (`TC`) via `TraceLink` records with coverage status (`Covered`, `Partial`, `Not covered`).
   - Automatically creates `TraceLink` entries when AI test cases are accepted and displays overall **Coverage Percentage**.

8. **SRS Documentation & PDF/DOCX Export (`srs.html`)**
   - Generates a structured 7-section IEEE-830 Software Requirements Specification (Introduction, Overall Description, Functional Requirements, Non-Functional Requirements, UML Diagrams, Test Cases, and RTM).
   - Preview in-app with rendered UML diagrams and export as **PDF (`.pdf`)** and **Microsoft Word (`.docx`)**.

9. **Backend `AIService` & Live Connection Badge**
   - All AI calls go through `src/services/AIService.js` using the real Google Gemini API (`@google/genai`) and `GEMINI_API_KEY` from `.env` (no mock data or demo mode).
   - Enforces strict JSON output, validates every field in plain JavaScript, and retries once if the JSON is invalid.
   - Displays a live **`AI: connected`** badge in the top bar when the key works, or clear instructions when missing/invalid.

---

## Tech Stack

- **Frontend:** Plain HTML5 (8 separate `.html` pages), Plain CSS3 (`public/style.css`), Vanilla JavaScript (`public/js/*.js` + shared `public/js/api.js`), Mermaid v11 CDN, jsPDF + AutoTable CDN. *(No React, no TypeScript, no Tailwind, no build tools.)*
- **Backend:** Node.js, Express 4 (serves both REST `/api/*` endpoints and static frontend files), `docx` (Word document export).
- **Database:** SQLite via `better-sqlite3` (`./data/reqstudio.db`, auto-created and seeded on first run).
- **Authentication:** `bcryptjs` (password hashing) + `jsonwebtoken` (JWT Bearer auth).
- **AI Provider:** Google Gemini API (`@google/genai`, default model `gemini-2.5-flash`).

---

## Folder Structure

```text
ReqStudio/
├── .env.example                 # Environment variable template
├── .env                         # Local configuration (GEMINI_API_KEY)
├── package.json                 # Single-package dependencies & npm start script
├── README.md                    # Documentation
├── data/                        # SQLite database file (created automatically)
├── src/                         # Node.js + Express backend (plain JavaScript)
│   ├── server.js                # Express entry point & static file server
│   ├── db/
│   │   ├── database.js          # SQLite connection & table creation
│   │   └── seed.js              # Seeded demo user & sample CF313 project
│   ├── domain/                  # OOP Domain Classes
│   │   ├── User.js
│   │   ├── Project.js
│   │   ├── Requirement.js
│   │   ├── UMLDiagram.js
│   │   ├── TestCase.js
│   │   ├── TraceLink.js
│   │   ├── TraceabilityMatrix.js
│   │   └── SRSDocument.js
│   ├── services/
│   │   └── AIService.js         # Single Gemini AI service (JSON validation + 1 retry)
│   ├── middleware/
│   │   └── auth.js              # JWT creation & verification middleware
│   └── routes/
│       ├── authRoutes.js        # /api/auth/*
│       ├── aiRoutes.js          # /api/ai/status
│       └── projectRoutes.js     # /api/projects/*
└── public/                      # Static Frontend (HTML + CSS + Vanilla JS)
    ├── style.css                # Shared stylesheet across all pages
    ├── login.html               # Authentication page
    ├── dashboard.html           # Project dashboard
    ├── requirements.html        # FR & NFR requirements page
    ├── ai-analysis.html         # AI description analysis & review page
    ├── uml.html                 # UML diagram generator & Mermaid viewer
    ├── test-cases.html          # Test cases & AI review queue
    ├── rtm.html                 # Requirement Traceability Matrix
    ├── srs.html                 # SRS preview & PDF / DOCX export
    └── js/
        ├── api.js               # Shared fetch wrapper, auth & sidebar shell
        ├── login.js
        ├── dashboard.js
        ├── requirements.js
        ├── ai-analysis.js
        ├── uml.js
        ├── test-cases.js
        ├── rtm.js
        └── srs.js
```

---

## Setup and Run Steps

### 1. Install Dependencies
Open a terminal in the `ReqStudio` project root and run:

```bash
npm install
```

### 2. Configure `.env` with `GEMINI_API_KEY`
Copy `.env.example` to `.env` (or edit the existing `.env` file) and paste your Google Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
PORT=3000
JWT_SECRET=reqstudio_cf313_jwt_secret_key_2026
DATABASE_PATH=./data/reqstudio.db
```

> **Note:** `AIService` reads `.env` dynamically — if you update `GEMINI_API_KEY` while the server is running, click the AI badge in the top-right corner and click **Re-check**!

### 3. Start the Application

```bash
npm start
```

Open **http://localhost:3000** in your browser.

- **Seeded Demo Account:** `student@reqstudio.edu` / `Password123!` (or click **"Quick Sign In with Seeded Demo Account"** on `login.html`, or register a new account).

---

## How to Use Each Feature Step by Step

1. **Sign In (`login.html`):** Sign in with the seeded demo account or create a new Student / Dev Team account.
2. **Manage Projects (`dashboard.html`):** Click **+ New Project** to enter a title and description, or explore the pre-loaded **UniTrack** sample project. Switch active projects anytime from the sidebar dropdown.
3. **Analyze with AI (`ai-analysis.html`):** Click **Analyze Project Description with AI**. Review Gemini's suggested requirements, check which ones to save, choose **FR** or **NFR** for each, and click **Save Selected Requirements**.
4. **Manage Requirements (`requirements.html`):** Filter by `FR` or `NFR`, search by ID/keyword, or click **+ Add Requirement** to manually add/edit items (`FR-001`, `NFR-001`).
5. **Generate UML Diagrams (`uml.html`):** Select **Use Case Diagram**, **Class Diagram**, or **Sequence Diagram** and click **Generate ... Diagram with AI**. Inspect/edit the Mermaid code, save to database, or download **PNG**, **SVG**, or **`.mmd`**.
6. **Generate & Review Test Cases (`test-cases.html`):** Click **Generate Test Cases with AI**. In the **AI Review Queue**, click **Accept** or **Reject** on each test case (or **Accept All Pending**).
7. **Inspect Traceability (`rtm.html`):** View overall **Coverage Percentage** and how each requirement maps to test cases (`Covered`, `Partial`, `Not covered`). Add or edit links anytime.
8. **Preview & Export SRS (`srs.html`):** Preview all 7 IEEE-830 SRS sections including live UML diagrams, optionally edit narrative text, and click **Export PDF** or **Export DOCX**.

---

## Main User Flow (Domain Classes)

1. User creates a `Project(title, description)`.
2. `project.analyzeWithAI()` $\rightarrow$ `AIService.analyzeDescription()` returns `suggestedRequirements` $\rightarrow$ user reviews and picks FR/NFR $\rightarrow$ `project.saveRequirements()` creates `Requirement` records.
3. `project.generateDiagram(type)` $\rightarrow$ `AIService.generateUML()` reads saved requirements and returns Mermaid code $\rightarrow$ rendered visually & saved as `UMLDiagram`.
4. `project.generateTestCases()` $\rightarrow$ `AIService.generateTestCases()` creates `Pending Review` `TestCase` records for each requirement $\rightarrow$ user calls `testCase.reviewTestCase('Accepted')` $\rightarrow$ `TraceabilityMatrix.updateAutomatically()` calls `linkReqToTest(reqId, testId)` to create `TraceLink(coverageStatus)` $\rightarrow$ `getCoverage()` returns coverage stats & percentage.
5. `project.generateSRS()` constructs `SRSDocument` from all project data and exports as **PDF** or **DOCX**.

---

## API Endpoints

All `/api/ai/*` and `/api/projects/*` routes require `Authorization: Bearer <jwt_token>`.

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health check |
| `POST` | `/api/auth/register` | Register a new User (`name`, `email`, `password`) |
| `POST` | `/api/auth/login` | Authenticate user & return signed JWT |
| `GET` | `/api/auth/me` | Get current authenticated user |
| `GET` | `/api/ai/status` | Verify `GEMINI_API_KEY` connection (`?refresh=true`) |
| `GET` | `/api/projects` | List user's projects with stats |
| `POST` | `/api/projects` | Create project (`title`, `description`) |
| `POST` | `/api/projects/sample` | Create sample CF313 project |
| `GET` | `/api/projects/:projectId` | Get project by ID |
| `PUT` | `/api/projects/:projectId` | Update project title/description |
| `DELETE` | `/api/projects/:projectId` | Delete project & cascade child data |
| `GET` | `/api/projects/:projectId/requirements` | List project FR & NFR requirements |
| `POST` | `/api/projects/:projectId/requirements` | Create single requirement |
| `POST` | `/api/projects/:projectId/requirements/batch` | Save reviewed AI requirement suggestions |
| `PUT` | `/api/projects/:projectId/requirements/:reqId` | Update requirement |
| `DELETE` | `/api/projects/:projectId/requirements/:reqId` | Delete requirement |
| `POST` | `/api/projects/:projectId/analyze` | Analyze project description with Gemini AI |
| `GET` | `/api/projects/:projectId/uml` | List saved UML diagrams |
| `POST` | `/api/projects/:projectId/uml/generate` | Generate UseCase, Class, or Sequence UML via AI |
| `POST` | `/api/projects/:projectId/uml` | Save or update UML diagram Mermaid code |
| `GET` | `/api/projects/:projectId/test-cases` | List test cases |
| `POST` | `/api/projects/:projectId/test-cases` | Create manual test case & sync RTM |
| `POST` | `/api/projects/:projectId/test-cases/generate` | Generate `Pending Review` AI test cases |
| `PATCH` | `/api/projects/:projectId/test-cases/:tcId/review` | Accept or Reject test case & auto-update RTM |
| `POST` | `/api/projects/:projectId/test-cases/review-all` | Accept or Reject all pending test cases |
| `PUT` | `/api/projects/:projectId/test-cases/:tcId` | Edit test case & sync RTM |
| `DELETE` | `/api/projects/:projectId/test-cases/:tcId` | Delete test case & sync RTM |
| `GET` | `/api/projects/:projectId/rtm` | Get Requirement Traceability Matrix & coverage % |
| `POST` | `/api/projects/:projectId/rtm/sync` | Auto-synchronize RTM from accepted test cases |
| `POST` | `/api/projects/:projectId/rtm/links` | Create/update manual `TraceLink` |
| `PATCH` | `/api/projects/:projectId/rtm/links/:linkId` | Update `TraceLink` coverage status |
| `DELETE` | `/api/projects/:projectId/rtm/links/:linkId` | Delete `TraceLink` |
| `GET` | `/api/projects/:projectId/srs` | Generate full `SRSDocument` JSON preview |
| `PUT` | `/api/projects/:projectId/srs/sections` | Update SRS Sections 1 & 2 narrative text |
| `POST` | `/api/projects/:projectId/srs/export-docx` | Generate and download `.docx` SRS file |
