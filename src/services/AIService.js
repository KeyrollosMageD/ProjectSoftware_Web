/**
 * src/services/AIService.js
 * -------------------------
 * Single backend module encapsulating ALL calls to the real Google Gemini API.
 *
 * Key responsibilities:
 *   1. Reads GEMINI_API_KEY dynamically from .env (no mock data, no demo mode).
 *   2. Verifies key connectivity for the "AI: connected" UI badge.
 *   3. Requests strict JSON output from Gemini, validates the structure in code,
 *      and automatically retries ONCE if the returned JSON is invalid.
 *   4. Produces clear, actionable error messages when the key is missing or fails.
 */

import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENV_FILE_PATH = path.resolve(__dirname, '../../.env');

export class AIServiceError extends Error {
  constructor(message, statusCode = 502, code = 'AI_ERROR') {
    super(message);
    this.name = 'AIServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class AIService {
  constructor() {
    this.cachedStatus = null;
  }

  /**
   * Reads GEMINI_API_KEY and GEMINI_MODEL from .env (re-reading the file so
   * pasting a key into .env works immediately without restarting Node).
   */
  readConfig() {
    let parsedFile = {};
    if (fs.existsSync(ENV_FILE_PATH)) {
      try {
        parsedFile = dotenv.parse(fs.readFileSync(ENV_FILE_PATH, 'utf8'));
      } catch {
        // Ignore file read errors and fall back to process.env
      }
    }

    const apiKey = String(parsedFile.GEMINI_API_KEY ?? process.env.GEMINI_API_KEY ?? '').trim();
    const model = String(
      parsedFile.GEMINI_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-flash'
    ).trim();

    return { apiKey, model };
  }

  /**
   * Returns an authenticated GoogleGenAI client or throws a clear UI-friendly error
   * if GEMINI_API_KEY is missing or still set to the placeholder string.
   */
  getClient() {
    const { apiKey, model } = this.readConfig();
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      throw new AIServiceError(
        'GEMINI_API_KEY is missing in your .env file. Open the .env file in the project root, set GEMINI_API_KEY=<your_google_ai_studio_key>, save the file, and try again.',
        503,
        'MISSING_API_KEY'
      );
    }
    return {
      client: new GoogleGenAI({ apiKey }),
      model,
    };
  }

  /**
   * Converts raw SDK/network errors into clear messages explaining how to fix the issue.
   */
  formatError(err) {
    if (err instanceof AIServiceError) return err;
    const msg = err instanceof Error ? err.message : String(err);

    if (/API_KEY_INVALID|API key not valid|invalid api key|401|UNAUTHENTICATED/i.test(msg)) {
      return new AIServiceError(
        'Google Gemini rejected GEMINI_API_KEY (invalid key). Double-check your key at https://aistudio.google.com/app/apikey and update .env.',
        401,
        'INVALID_API_KEY'
      );
    }
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      return new AIServiceError(
        'Gemini API quota or rate limit exceeded (HTTP 429). Wait a few seconds or check your Google AI Studio quota, then try again.',
        429,
        'QUOTA_EXCEEDED'
      );
    }
    if (/ENOTFOUND|ECONNREFUSED|fetch failed|network/i.test(msg)) {
      return new AIServiceError(
        'Cannot reach the Google Gemini API. Please check your internet connection.',
        503,
        'NETWORK_ERROR'
      );
    }
    return new AIServiceError(`Gemini API call failed: ${msg}`, 502, 'GEMINI_CALL_FAILED');
  }

  /**
   * Checks whether GEMINI_API_KEY is present and works against the real Gemini API.
   * Used to power the "AI: connected" badge in the navigation bar.
   */
  async checkConnection(forceRefresh = false) {
    const { apiKey, model } = this.readConfig();
    const checkedAt = new Date().toISOString();

    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      this.cachedStatus = null;
      return {
        connected: false,
        configured: false,
        model,
        message: 'GEMINI_API_KEY is missing in .env. Add GEMINI_API_KEY=your_key to enable AI.',
        checkedAt,
      };
    }

    const cacheKey = `${model}:${apiKey.slice(0, 6)}:${apiKey.length}`;
    if (
      !forceRefresh &&
      this.cachedStatus &&
      this.cachedStatus.cacheKey === cacheKey &&
      Date.now() < this.cachedStatus.expiresAt
    ) {
      return this.cachedStatus.result;
    }

    try {
      const client = new GoogleGenAI({ apiKey });
      await client.models.get({ model });

      const result = {
        connected: true,
        configured: true,
        model,
        message: `Connected to Google Gemini (${model})`,
        checkedAt,
      };
      this.cachedStatus = { cacheKey, expiresAt: Date.now() + 60_000, result };
      return result;
    } catch (err) {
      const formatted = this.formatError(err);
      const result = {
        connected: false,
        configured: true,
        model,
        message: formatted.message,
        checkedAt,
      };
      this.cachedStatus = { cacheKey, expiresAt: Date.now() + 15_000, result };
      return result;
    }
  }

  /**
   * Helper that calls Gemini asking for strict JSON, parses & validates the response
   * using validatorFn(parsed), and retries ONCE if JSON parsing or validation fails.
   */
  async callWithJsonRetry(prompt, validatorFn, taskName) {
    const { client, model } = this.getClient();
    let lastValidationReason = '';

    for (let attempt = 1; attempt <= 2; attempt++) {
      const fullPrompt =
        attempt === 1
          ? prompt
          : `${prompt}\n\nRETRY NOTICE: Your previous output was invalid (${lastValidationReason}). Respond ONLY with raw valid JSON matching the exact schema requested, with no markdown code fences.`;

      let rawText = '';
      try {
        const response = await client.models.generateContent({
          model,
          contents: fullPrompt,
          config: {
            responseMimeType: 'application/json',
            temperature: attempt === 1 ? 0.25 : 0.1,
          },
        });
        rawText = response.text || '';
      } catch (err) {
        throw this.formatError(err);
      }

      try {
        const cleaned = stripMarkdownFences(rawText);
        const parsed = JSON.parse(cleaned);
        const validated = validatorFn(parsed);
        return validated;
      } catch (validationErr) {
        lastValidationReason =
          validationErr instanceof Error ? validationErr.message : 'Invalid JSON structure';
      }
    }

    throw new AIServiceError(
      `Gemini returned invalid JSON for ${taskName} even after retrying once (${lastValidationReason}). Please try again.`,
      502,
      'INVALID_AI_JSON'
    );
  }

  /**
   * Feature 3: Reads the project description and returns suggested FR/NFR requirements.
   */
  async analyzeDescription(projectTitle, projectDescription) {
    if (!projectDescription || projectDescription.trim().length < 15) {
      throw new AIServiceError(
        'Project description is too short. Please write at least a couple of sentences before analyzing with AI.',
        400,
        'DESCRIPTION_TOO_SHORT'
      );
    }

    const prompt = `You are a university Software Engineering (CF313) requirements analyst.
Read the software project below and suggest 6 to 10 clear, testable Functional Requirements (FR) and Non-Functional Requirements (NFR).

Project Title: ${projectTitle}
Project Description:
"""
${projectDescription}
"""

Return STRICT JSON in this exact format:
{
  "suggestions": [
    {
      "title": "Short requirement title",
      "description": "The system shall ...",
      "suggestedType": "FR",
      "priority": "High",
      "rationale": "Brief reason why this requirement is needed"
    }
  ]
}
Allowed values:
- suggestedType: "FR" or "NFR"
- priority: "High", "Medium", or "Low"`;

    return this.callWithJsonRetry(prompt, validateSuggestionsJson, 'AI requirements analysis');
  }

  /**
   * Feature 4: Generates Mermaid code for Use Case, Class, or Sequence diagrams
   * based on the project's saved requirements.
   */
  async generateUML(type, project, requirements) {
    if (!requirements || requirements.length === 0) {
      throw new AIServiceError(
        'This project has no saved requirements yet. Please add or save requirements before generating UML diagrams.',
        400,
        'NO_REQUIREMENTS'
      );
    }

    const reqText = requirements
      .map((r) => `- [${r.code}] (${r.type}, ${r.priority}) ${r.title}: ${r.description}`)
      .join('\n');

    let syntaxRules = '';
    if (type === 'UseCase') {
      syntaxRules = `Generate a UML Use Case diagram using valid Mermaid v11 syntax.
IMPORTANT: Mermaid does NOT have a "useCaseDiagram" keyword!
- Start line 1 with: flowchart LR
- Draw actors outside the system boundary using stadium nodes, e.g.: Student(["Student"])
- Put use cases inside a subgraph system boundary, e.g.:
  subgraph System ["${project.title.replace(/"/g, "'")}"]
    UC1("Sign In")
    UC2("Perform Action")
  end
- Connect actors to use cases with --> and wrap every node label in double quotes.`;
    } else if (type === 'Class') {
      syntaxRules = `Generate a UML Class diagram using valid Mermaid v11 syntax.
- Start line 1 with: classDiagram
- Define classes with typed attributes and methods using class Name { +String id ... }
- Use alphanumeric class identifiers without spaces.
- Connect classes with standard Mermaid associations such as: User "1" --> "0..*" Project : owns`;
    } else {
      syntaxRules = `Generate a UML Sequence diagram using valid Mermaid v11 syntax.
- Start line 1 with: sequenceDiagram
- Declare actors and participants at the top.
- Show chronological request/response arrows (->>, -->>) satisfying the main functional requirements.`;
    }

    const prompt = `You are a Software Architect modeling a ${type} UML diagram from saved requirements.

Project: ${project.title}
Description: ${project.description}

Saved Requirements:
${reqText}

${syntaxRules}

Return STRICT JSON in this exact format (do NOT wrap mermaidCode in backticks):
{
  "title": "${project.title} - ${type === 'UseCase' ? 'Use Case' : type} Diagram",
  "summary": "1-2 sentence explanation of the diagram",
  "mermaidCode": "raw valid mermaid code starting with the diagram keyword"
}`;

    return this.callWithJsonRetry(
      prompt,
      (parsed) => validateUmlJson(parsed, type),
      `${type} UML generation`
    );
  }

  /**
   * Feature 5: Generates verification test cases for each saved requirement.
   */
  async generateTestCases(project, requirements) {
    if (!requirements || requirements.length === 0) {
      throw new AIServiceError(
        'This project has no saved requirements yet. Add requirements before generating test cases.',
        400,
        'NO_REQUIREMENTS'
      );
    }

    const reqJson = requirements.map((r) => ({
      requirementId: r.id,
      code: r.code,
      type: r.type,
      title: r.title,
      description: r.description,
    }));

    const prompt = `You are a QA Engineer creating verification test cases for "${project.title}".
Create at least one concrete test case for EVERY requirement below.
IMPORTANT: Copy the exact "requirementId" UUID string from each input requirement so the Requirement Traceability Matrix can link them automatically.

Requirements:
${JSON.stringify(reqJson, null, 2)}

Return STRICT JSON in this exact format:
{
  "testCases": [
    {
      "requirementId": "exact UUID from input requirement",
      "title": "Verify ...",
      "steps": ["Step 1 ...", "Step 2 ..."],
      "expectedResult": "Observable expected result"
    }
  ]
}`;

    return this.callWithJsonRetry(prompt, validateTestCasesJson, 'AI test case generation');
  }
}

// ============================================================================
// Plain JavaScript JSON Validation Helpers
// ============================================================================

function stripMarkdownFences(text) {
  let cleaned = String(text || '').trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json|mermaid)?\s*/i, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

function validateSuggestionsJson(data) {
  if (!data || !Array.isArray(data.suggestions) || data.suggestions.length === 0) {
    throw new Error('Expected non-empty "suggestions" array');
  }

  return data.suggestions.map((item, idx) => {
    if (!item.title || typeof item.title !== 'string') {
      throw new Error(`Suggestion #${idx + 1} missing valid "title"`);
    }
    if (!item.description || typeof item.description !== 'string') {
      throw new Error(`Suggestion #${idx + 1} missing valid "description"`);
    }
    const suggestedType = item.suggestedType === 'NFR' ? 'NFR' : 'FR';
    const priority = ['High', 'Medium', 'Low'].includes(item.priority) ? item.priority : 'Medium';
    return {
      title: item.title.trim(),
      description: item.description.trim(),
      suggestedType,
      priority,
      rationale: String(item.rationale || 'Derived from project description').trim(),
    };
  });
}

function validateUmlJson(data, type) {
  if (!data || typeof data.mermaidCode !== 'string' || data.mermaidCode.trim().length < 15) {
    throw new Error('Missing valid "mermaidCode" string');
  }

  const code = stripMarkdownFences(data.mermaidCode);
  if (type === 'UseCase' && !code.startsWith('flowchart ') && !code.startsWith('graph ')) {
    throw new Error('UseCase diagram mermaidCode must start with "flowchart LR"');
  }
  if (type === 'Class' && !code.startsWith('classDiagram')) {
    throw new Error('Class diagram mermaidCode must start with "classDiagram"');
  }
  if (type === 'Sequence' && !code.startsWith('sequenceDiagram')) {
    throw new Error('Sequence diagram mermaidCode must start with "sequenceDiagram"');
  }

  return {
    title: String(data.title || `${type} Diagram`).trim(),
    summary: String(data.summary || 'Generated from saved project requirements.').trim(),
    mermaidCode: code,
  };
}

function validateTestCasesJson(data) {
  if (!data || !Array.isArray(data.testCases) || data.testCases.length === 0) {
    throw new Error('Expected non-empty "testCases" array');
  }

  return data.testCases.map((tc, idx) => {
    if (!tc.requirementId || typeof tc.requirementId !== 'string') {
      throw new Error(`Test case #${idx + 1} missing "requirementId"`);
    }
    if (!tc.title || typeof tc.title !== 'string') {
      throw new Error(`Test case #${idx + 1} missing "title"`);
    }
    if (!Array.isArray(tc.steps) || tc.steps.length === 0) {
      throw new Error(`Test case #${idx + 1} must include non-empty "steps" array`);
    }
    if (!tc.expectedResult || typeof tc.expectedResult !== 'string') {
      throw new Error(`Test case #${idx + 1} missing "expectedResult"`);
    }

    return {
      requirementId: tc.requirementId.trim(),
      title: tc.title.trim(),
      steps: tc.steps.map((s) => String(s).trim()).filter(Boolean),
      expectedResult: tc.expectedResult.trim(),
    };
  });
}

export const aiService = new AIService();
