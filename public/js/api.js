/**
 * public/js/api.js
 * ----------------
 * Shared frontend module loaded by every page.
 * Provides:
 *   1. Theme Manager (Light / Dark mode via `data-theme` on `<html>`, saved in
 *      `localStorage` with `prefers-color-scheme` fallback on first visit).
 *   2. API client (`window.API`) wrapping `fetch()` with JWT authentication.
 *   3. Safe HTML escaping (`escapeHtml`) and toast notifications (`showToast`).
 *   4. Shared Sidebar + Top Navigation Bar initializer (`initWorkspacePage`).
 */

(function () {
  const TOKEN_KEY = 'reqstudio_jwt_token';
  const PROJECT_KEY = 'reqstudio_active_project_id';
  const THEME_KEY = 'reqstudio_theme';

  // ==========================================================================
  // 1. Theme Switching (Light & Dark Mode)
  // ==========================================================================
  // How theme switching works:
  //   - All colors in `style.css` use CSS custom properties (--bg, --surface, --text, etc.)
  //     scoped under `html[data-theme="light"]` and `html[data-theme="dark"]`.
  //   - Each HTML file includes a tiny inline <script> inside <head> that reads
  //     `localStorage.getItem('reqstudio_theme')` (or `prefers-color-scheme` on first visit)
  //     and sets `data-theme` BEFORE the body paints, preventing any theme flash.
  //   - Clicking the sun/moon button calls `toggleTheme()`, updates `data-theme` +
  //     `localStorage`, refreshes button icons, and fires `reqstudio:themechange` so
  //     Mermaid UML diagrams re-render with readable contrast.

  const SUN_ICON_SVG = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4"></circle>
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>
    </svg>`;

  const MOON_ICON_SVG = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    </svg>`;

  function getInitialTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    const prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }

  function getTheme() {
    return document.documentElement.getAttribute('data-theme') || getInitialTheme();
  }

  function applyTheme(theme, persist = false) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalized);
    if (persist) {
      localStorage.setItem(THEME_KEY, normalized);
    }
    updateAllThemeButtons(normalized);
    window.dispatchEvent(
      new CustomEvent('reqstudio:themechange', { detail: { theme: normalized } })
    );
  }

  function toggleTheme() {
    const nextTheme = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme, true);
  }

  function updateAllThemeButtons(currentTheme) {
    const isDark = currentTheme === 'dark';
    document.querySelectorAll('.theme-toggle-btn').forEach((btn) => {
      btn.innerHTML = isDark
        ? `${SUN_ICON_SVG}<span>Light</span>`
        : `${MOON_ICON_SVG}<span>Dark</span>`;
      btn.setAttribute(
        'title',
        isDark ? 'Switch to light mode' : 'Switch to dark mode'
      );
      btn.setAttribute(
        'aria-label',
        isDark ? 'Switch to light mode' : 'Switch to dark mode'
      );
    });
  }

  function bindThemeToggle(btn) {
    if (!btn) return;
    updateAllThemeButtons(getTheme());
    btn.addEventListener('click', toggleTheme);
  }

  // Ensure `data-theme` is set even if called before button binding
  document.documentElement.setAttribute('data-theme', getInitialTheme());

  // ==========================================================================
  // 2. LocalStorage Helpers (JWT Token & Active Project ID)
  // ==========================================================================

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function setToken(token) {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  function getActiveProjectId() {
    return localStorage.getItem(PROJECT_KEY);
  }

  function setActiveProjectId(projectId) {
    if (projectId) {
      localStorage.setItem(PROJECT_KEY, projectId);
    } else {
      localStorage.removeItem(PROJECT_KEY);
    }
  }

  // ==========================================================================
  // 3. Core HTTP Request Wrapper
  // ==========================================================================

  async function request(endpoint, options = {}) {
    const token = getToken();
    const headers = Object.assign(
      { 'Content-Type': 'application/json' },
      options.headers || {}
    );

    if (token) {
      headers['Authorization'] = 'Bearer ' + token;
    }

    const response = await fetch('/api' + endpoint, {
      ...options,
      headers,
    });

    // Automatically redirect to login if token is missing/expired on protected pages
    const isLoginPage =
      window.location.pathname === '/' || window.location.pathname.endsWith('/login.html');
    if (response.status === 401 && !isLoginPage) {
      setToken(null);
      window.location.replace('/login.html');
      throw new Error('Session expired. Redirecting to login...');
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data.error || 'Request failed with status ' + response.status);
      err.status = response.status;
      err.code = data.code;
      throw err;
    }

    return data;
  }

  // ==========================================================================
  // 4. Backend API Methods
  // ==========================================================================

  const API = {
    getToken,
    setToken,
    getActiveProjectId,
    setActiveProjectId,

    // Auth
    login: (email, password) =>
      request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (name, email, password) =>
      request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      }),
    me: () => request('/auth/me'),

    // AI Status
    getAIStatus: (refresh = false) =>
      request('/ai/status' + (refresh ? '?refresh=true' : '')),

    // Projects
    listProjects: () => request('/projects'),
    getProject: (id) => request('/projects/' + id),
    createProject: (payload) =>
      request('/projects', { method: 'POST', body: JSON.stringify(payload) }),
    createSampleProject: () => request('/projects/sample', { method: 'POST' }),
    updateProject: (id, payload) =>
      request('/projects/' + id, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteProject: (id) => request('/projects/' + id, { method: 'DELETE' }),

    // Requirements & AI Analysis
    listRequirements: (projectId) => request(`/projects/${projectId}/requirements`),
    createRequirement: (projectId, payload) =>
      request(`/projects/${projectId}/requirements`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    saveBatchRequirements: (projectId, requirements) =>
      request(`/projects/${projectId}/requirements/batch`, {
        method: 'POST',
        body: JSON.stringify({ requirements }),
      }),
    updateRequirement: (projectId, reqId, payload) =>
      request(`/projects/${projectId}/requirements/${reqId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    deleteRequirement: (projectId, reqId) =>
      request(`/projects/${projectId}/requirements/${reqId}`, { method: 'DELETE' }),
    analyzeWithAI: (projectId, description) =>
      request(`/projects/${projectId}/analyze`, {
        method: 'POST',
        body: JSON.stringify({ description }),
      }),

    // UML Diagrams
    listDiagrams: (projectId) => request(`/projects/${projectId}/uml`),
    generateUML: (projectId, type) =>
      request(`/projects/${projectId}/uml/generate`, {
        method: 'POST',
        body: JSON.stringify({ type }),
      }),
    saveDiagram: (projectId, payload) =>
      request(`/projects/${projectId}/uml`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    // Test Cases
    listTestCases: (projectId) => request(`/projects/${projectId}/test-cases`),
    createTestCase: (projectId, payload) =>
      request(`/projects/${projectId}/test-cases`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    generateTestCasesWithAI: (projectId) =>
      request(`/projects/${projectId}/test-cases/generate`, { method: 'POST' }),
    reviewTestCase: (projectId, tcId, decision) =>
      request(`/projects/${projectId}/test-cases/${tcId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      }),
    reviewAllTestCases: (projectId, decision) =>
      request(`/projects/${projectId}/test-cases/review-all`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }),
    updateTestCase: (projectId, tcId, payload) =>
      request(`/projects/${projectId}/test-cases/${tcId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    deleteTestCase: (projectId, tcId) =>
      request(`/projects/${projectId}/test-cases/${tcId}`, { method: 'DELETE' }),

    // Requirement Traceability Matrix (RTM)
    getRTM: (projectId) => request(`/projects/${projectId}/rtm`),
    syncRTM: (projectId) => request(`/projects/${projectId}/rtm/sync`, { method: 'POST' }),
    createTraceLink: (projectId, payload) =>
      request(`/projects/${projectId}/rtm/links`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateTraceLink: (projectId, linkId, payload) =>
      request(`/projects/${projectId}/rtm/links/${linkId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    deleteTraceLink: (projectId, linkId) =>
      request(`/projects/${projectId}/rtm/links/${linkId}`, { method: 'DELETE' }),

    // SRS Documentation & DOCX Download
    getSRS: (projectId) => request(`/projects/${projectId}/srs`),
    updateSRSSections: (projectId, payload) =>
      request(`/projects/${projectId}/srs/sections`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    downloadSRSDocx: async (projectId, diagramImages, filename) => {
      const token = getToken();
      const res = await fetch(`/api/projects/${projectId}/srs/export-docx`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({ diagramImages }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to generate DOCX file.');
      }
      const blob = await res.blob();
      triggerBlobDownload(blob, filename || 'srs-document.docx');
    },
  };

  // ==========================================================================
  // 5. Shared UI Utilities (HTML Escaping, File Download, Toasts, Shell)
  // ==========================================================================

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function showToast(type, title, message = '') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <div class="toast-title">${escapeHtml(title)}</div>
      ${message ? `<div class="toast-msg">${escapeHtml(message)}</div>` : ''}
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, type === 'error' ? 6500 : 3800);
  }

  /**
   * Renders the shared Sidebar + Topbar (including the sun/moon Theme Toggle
   * and "AI: connected" badge) into `#app-shell`, checks auth, and calls `onReady(ctx)`.
   */
  async function initWorkspacePage(activeNav, onReady) {
    if (!getToken()) {
      window.location.replace('/login.html');
      return;
    }

    let currentUser = null;
    let initialProjectsRes = null;
    try {
      [currentUser, initialProjectsRes] = await Promise.all([API.me(), API.listProjects()]);
    } catch {
      setToken(null);
      window.location.replace('/login.html');
      return;
    }

    const shellRoot = document.getElementById('app-shell');
    const pageBody = document.getElementById('page-body');

    const navItems = [
      { key: 'dashboard', label: 'Dashboard', href: '/dashboard.html' },
      { key: 'requirements', label: 'Requirements', href: '/requirements.html' },
      { key: 'ai-analysis', label: 'AI Analysis', href: '/ai-analysis.html' },
      { key: 'uml', label: 'UML Diagrams', href: '/uml.html' },
      { key: 'test-cases', label: 'Test Cases', href: '/test-cases.html' },
      { key: 'rtm', label: 'RTM', href: '/rtm.html' },
      { key: 'srs', label: 'SRS', href: '/srs.html' },
    ];

    shellRoot.innerHTML = `
      <div class="app-layout">
        <aside class="sidebar" id="sidebar">
          <div class="sidebar-brand">
            <div class="brand-icon">R</div>
            <div>
              <div class="brand-title">ReqStudio</div>
              <div class="brand-subtitle">CF313 SE &amp; UML Platform</div>
            </div>
          </div>

          <div class="sidebar-project-box">
            <label class="sidebar-label" for="global-project-select">Active Project</label>
            <select id="global-project-select" class="sidebar-select">
              <option value="">Loading projects...</option>
            </select>
          </div>

          <nav class="sidebar-nav">
            ${navItems
              .map(
                (item) => `
              <a href="${item.href}" class="nav-link ${
                  item.key === activeNav ? 'active' : ''
                }" data-nav="${item.key}">
                <span>${item.label}</span>
                ${item.key === 'test-cases' ? '<span id="pending-tc-badge" class="nav-badge hidden">0</span>' : ''}
              </a>`
              )
              .join('')}
          </nav>

          <div class="sidebar-footer">
            <div style="min-width:0">
              <div class="user-name" id="sidebar-user-name">Student</div>
              <div class="user-email" id="sidebar-user-email"></div>
            </div>
            <button id="logout-btn" class="btn btn-sm btn-secondary" title="Sign out">Logout</button>
          </div>
        </aside>

        <div class="main-wrapper">
          <header class="topbar">
            <div class="topbar-left">
              <button id="mobile-menu-btn" class="mobile-menu-btn" aria-label="Toggle Menu">&#9776;</button>
              <div class="workspace-crumb" id="topbar-project-title">
                <span>Workspace /</span> Loading...
              </div>
            </div>

            <div class="topbar-right">
              <!-- Sun / Moon Theme Toggle Button -->
              <button type="button" id="topbar-theme-btn" class="theme-toggle-btn"></button>

              <!-- Gemini AI Status Badge -->
              <div class="ai-status-wrap">
                <button type="button" id="ai-status-btn" class="ai-badge">
                  <span class="ai-dot"></span>
                  <span id="ai-status-label">AI: checking...</span>
                </button>

                <div id="ai-popover" class="ai-popover hidden">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <strong style="font-size:12px;">Gemini API Status</strong>
                    <button type="button" id="ai-recheck-btn" class="btn btn-sm btn-soft">Re-check</button>
                  </div>
                  <p id="ai-popover-msg" style="font-size:12px;color:var(--text-secondary);"></p>
                  <pre id="ai-env-hint" class="env-hint-box hidden"># In root .env file:\nGEMINI_API_KEY=your_api_key</pre>
                </div>
              </div>
            </div>
          </header>

          <main class="page-content" id="main-slot"></main>
        </div>
      </div>
    `;

    // Bind sun/moon theme toggle button in the top navigation bar
    bindThemeToggle(document.getElementById('topbar-theme-btn'));

    // Move the page's HTML template inside `#main-slot`
    const mainSlot = document.getElementById('main-slot');
    mainSlot.appendChild(pageBody);
    pageBody.classList.remove('hidden');

    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
      setToken(null);
      window.location.href = '/login.html';
    });

    const aiPopover = document.getElementById('ai-popover');
    document.getElementById('ai-status-btn').addEventListener('click', () => {
      aiPopover.classList.toggle('hidden');
    });

    async function refreshAIStatus(force = false) {
      const badge = document.getElementById('ai-status-btn');
      const label = document.getElementById('ai-status-label');
      const msg = document.getElementById('ai-popover-msg');
      const hint = document.getElementById('ai-env-hint');

      label.textContent = 'AI: checking...';
      try {
        const status = await API.getAIStatus(force);
        if (status.connected) {
          badge.className = 'ai-badge connected';
          label.textContent = 'AI: connected';
          hint.classList.add('hidden');
        } else {
          badge.className = 'ai-badge disconnected';
          label.textContent = status.configured ? 'AI: error' : 'AI: key missing';
          hint.classList.remove('hidden');
        }
        msg.textContent = status.message;
        return status;
      } catch (err) {
        badge.className = 'ai-badge disconnected';
        label.textContent = 'AI: error';
        msg.textContent = err.message;
        hint.classList.remove('hidden');
        return null;
      }
    }

    document.getElementById('ai-recheck-btn').addEventListener('click', () => {
      refreshAIStatus(true);
    });

    // Populate verified user & projects list
    try {
      const user = currentUser.user;
      const projectsRes = initialProjectsRes;
      document.getElementById('sidebar-user-name').textContent = user.name;
      document.getElementById('sidebar-user-email').textContent = user.email;

      let projects = projectsRes.projects || [];
      let activeProject = selectActiveProject(projects);
      renderProjectSelector(projects, activeProject);

      refreshAIStatus(false);

      const selectEl = document.getElementById('global-project-select');
      selectEl.addEventListener('change', () => {
        setActiveProjectId(selectEl.value);
        activeProject = projects.find((p) => p.id === selectEl.value) || null;
        renderProjectSelector(projects, activeProject);
        onReady({
          user,
          projects,
          activeProject,
          reloadProjects,
          refreshAIStatus,
        });
      });

      async function reloadProjects() {
        const updated = await API.listProjects();
        projects = updated.projects || [];
        activeProject = selectActiveProject(projects);
        renderProjectSelector(projects, activeProject);
        return { projects, activeProject };
      }

      await onReady({
        user,
        projects,
        activeProject,
        reloadProjects,
        refreshAIStatus,
      });
    } catch (err) {
      showToast('error', 'Failed to load workspace', err.message);
    }
  }

  function selectActiveProject(projects) {
    if (!projects || projects.length === 0) {
      setActiveProjectId(null);
      return null;
    }
    const storedId = getActiveProjectId();
    const match = projects.find((p) => p.id === storedId);
    if (match) return match;
    setActiveProjectId(projects[0].id);
    return projects[0];
  }

  function renderProjectSelector(projects, activeProject) {
    const selectEl = document.getElementById('global-project-select');
    const crumbEl = document.getElementById('topbar-project-title');
    const pendingBadge = document.getElementById('pending-tc-badge');

    if (!projects || projects.length === 0) {
      selectEl.innerHTML = '<option value="">No projects yet</option>';
      crumbEl.innerHTML = '<span>Workspace /</span> No active project';
      if (pendingBadge) pendingBadge.classList.add('hidden');
      return;
    }

    selectEl.innerHTML = projects
      .map(
        (p) =>
          `<option value="${escapeHtml(p.id)}" ${
            activeProject && p.id === activeProject.id ? 'selected' : ''
          }>${escapeHtml(p.title)}</option>`
      )
      .join('');

    crumbEl.innerHTML = `<span>Workspace /</span> ${escapeHtml(
      activeProject ? activeProject.title : projects[0].title
    )}`;

    if (pendingBadge && activeProject) {
      const count = activeProject.stats?.pendingTestsCount || 0;
      if (count > 0) {
        pendingBadge.textContent = String(count);
        pendingBadge.classList.remove('hidden');
      } else {
        pendingBadge.classList.add('hidden');
      }
    }
  }

  function renderNoProjectEmptyState(containerEl) {
    containerEl.innerHTML = `
      <div class="empty-state">
        <h3>No Active Project Selected</h3>
        <p>Create a software project on the Dashboard or load the sample CF313 project to manage requirements, UML diagrams, test cases, RTM, and SRS exports.</p>
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
          <a href="/dashboard.html" class="btn btn-primary">Go to Dashboard</a>
          <button type="button" id="empty-load-sample-btn" class="btn btn-secondary">Load Sample CF313 Project</button>
        </div>
      </div>
    `;
    const sampleBtn = document.getElementById('empty-load-sample-btn');
    if (sampleBtn) {
      sampleBtn.addEventListener('click', async () => {
        sampleBtn.disabled = true;
        sampleBtn.textContent = 'Loading...';
        try {
          const res = await API.createSampleProject();
          setActiveProjectId(res.project.id);
          window.location.reload();
        } catch (err) {
          showToast('error', 'Could not load sample project', err.message);
          sampleBtn.disabled = false;
          sampleBtn.textContent = 'Load Sample CF313 Project';
        }
      });
    }
  }

  // Expose helpers globally for all page scripts
  window.API = API;
  window.UI = {
    escapeHtml,
    triggerBlobDownload,
    showToast,
    initWorkspacePage,
    renderNoProjectEmptyState,
    getTheme,
    applyTheme,
    toggleTheme,
    bindThemeToggle,
  };
})();
