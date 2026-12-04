/**
 * public/js/dashboard.js
 * ----------------------
 * Feature 1: Project Management (create, edit, delete, list, select active project)
 * plus a 5-step Main Flow overview card for the currently active project.
 */

(function () {
  let workspaceCtx = null;

  const projectsContainer = document.getElementById('projects-container');
  const projectCountEl = document.getElementById('project-count');
  const pipelineSection = document.getElementById('pipeline-section');
  const loadSampleBtn = document.getElementById('load-sample-btn');
  const newProjectBtn = document.getElementById('new-project-btn');

  // Modal elements
  const modal = document.getElementById('project-modal');
  const modalTitle = document.getElementById('project-modal-title');
  const projectForm = document.getElementById('project-form');
  const editIdInput = document.getElementById('edit-project-id');
  const titleInput = document.getElementById('project-title-input');
  const descInput = document.getElementById('project-desc-input');
  const saveBtn = document.getElementById('save-project-btn');

  // Initialize shared navigation bar and load workspace projects
  UI.initWorkspacePage('dashboard', (ctx) => {
    workspaceCtx = ctx;
    renderDashboard();
  });

  function renderDashboard() {
    const { projects, activeProject } = workspaceCtx;
    projectCountEl.textContent = String(projects.length);

    // Show "Load Sample Project" button when user has no projects
    if (projects.length === 0) {
      loadSampleBtn.classList.remove('hidden');
      pipelineSection.classList.add('hidden');
      projectsContainer.innerHTML = `
        <div class="empty-state">
          <h3>No projects created yet</h3>
          <p>Click <strong>+ New Project</strong> to describe your software system, or load the pre-built CF313 sample project to explore all features immediately.</p>
        </div>
      `;
      return;
    }

    loadSampleBtn.classList.add('hidden');

    // Render 5-Step Main Flow summary card for the active project
    if (activeProject) {
      const s = activeProject.stats;
      pipelineSection.classList.remove('hidden');
      pipelineSection.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <span class="badge badge-fr">Active Project Workflow</span>
            <h3 style="margin-top:6px;font-size:18px;">${UI.escapeHtml(activeProject.title)}</h3>
          </div>
          <a href="/rtm.html" class="btn btn-sm btn-soft">
            RTM Coverage: ${s.coveragePercentage}% &rarr;
          </a>
        </div>

        <div class="grid-5">
          <a href="/ai-analysis.html" class="card" style="padding:14px;margin:0;">
            <div style="font-size:11px;font-weight:700;color:var(--primary);">STEP 1</div>
            <strong style="font-size:14px;display:block;margin-top:4px;">AI Analysis</strong>
            <span style="font-size:12px;color:var(--text-muted);">Extract FR &amp; NFR</span>
          </a>
          <a href="/requirements.html" class="card" style="padding:14px;margin:0;">
            <div style="font-size:11px;font-weight:700;color:var(--primary);">STEP 2</div>
            <strong style="font-size:14px;display:block;margin-top:4px;">Requirements</strong>
            <span style="font-size:12px;color:var(--text-muted);">${s.frCount} FR • ${s.nfrCount} NFR</span>
          </a>
          <a href="/uml.html" class="card" style="padding:14px;margin:0;">
            <div style="font-size:11px;font-weight:700;color:var(--primary);">STEP 3</div>
            <strong style="font-size:14px;display:block;margin-top:4px;">UML Diagrams</strong>
            <span style="font-size:12px;color:var(--text-muted);">${s.diagramsCount}/3 saved</span>
          </a>
          <a href="/test-cases.html" class="card" style="padding:14px;margin:0;">
            <div style="font-size:11px;font-weight:700;color:var(--primary);">STEP 4</div>
            <strong style="font-size:14px;display:block;margin-top:4px;">Test Cases</strong>
            <span style="font-size:12px;color:var(--text-muted);">${s.testCasesCount} cases (${s.pendingTestsCount} pending)</span>
          </a>
          <a href="/srs.html" class="card" style="padding:14px;margin:0;">
            <div style="font-size:11px;font-weight:700;color:var(--primary);">STEP 5</div>
            <strong style="font-size:14px;display:block;margin-top:4px;">SRS &amp; Export</strong>
            <span style="font-size:12px;color:var(--text-muted);">PDF &amp; DOCX</span>
          </a>
        </div>
      `;
    }

    // Render grid of project cards
    projectsContainer.innerHTML = `
      <div class="grid-2">
        ${projects
          .map((p) => {
            const isActive = activeProject && p.id === activeProject.id;
            return `
              <div class="card ${isActive ? 'active-card' : ''}" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                    <div>
                      <h3 style="font-size:17px;">${UI.escapeHtml(p.title)}</h3>
                      <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">
                        Updated ${new Date(p.updatedAt).toLocaleDateString()}
                        ${isActive ? ' • <strong style="color:var(--primary);">Active</strong>' : ''}
                      </div>
                    </div>
                    <div style="display:flex;gap:6px;">
                      <button type="button" class="btn btn-sm btn-secondary" data-edit-id="${UI.escapeHtml(p.id)}">Edit</button>
                      <button type="button" class="btn btn-sm btn-danger" data-delete-id="${UI.escapeHtml(p.id)}">Delete</button>
                    </div>
                  </div>

                  <p style="margin-top:12px;font-size:13.5px;color:var(--text-secondary);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">
                    ${UI.escapeHtml(p.description)}
                  </p>
                </div>

                <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border);">
                  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center;margin-bottom:14px;">
                    <div style="background:var(--surface-muted);padding:6px;border-radius:8px;">
                      <strong style="font-size:14px;">${p.stats.requirementsCount}</strong>
                      <div style="font-size:11px;color:var(--text-muted);">Reqs</div>
                    </div>
                    <div style="background:var(--surface-muted);padding:6px;border-radius:8px;">
                      <strong style="font-size:14px;">${p.stats.diagramsCount}</strong>
                      <div style="font-size:11px;color:var(--text-muted);">UML</div>
                    </div>
                    <div style="background:var(--surface-muted);padding:6px;border-radius:8px;">
                      <strong style="font-size:14px;">${p.stats.testCasesCount}</strong>
                      <div style="font-size:11px;color:var(--text-muted);">Tests</div>
                    </div>
                    <div style="background:var(--success-soft);padding:6px;border-radius:8px;">
                      <strong style="font-size:14px;color:var(--success);">${p.stats.coveragePercentage}%</strong>
                      <div style="font-size:11px;color:var(--success);">RTM</div>
                    </div>
                  </div>

                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    ${
                      isActive
                        ? '<span style="font-size:12px;color:var(--text-muted);">Selected in sidebar</span>'
                        : `<button type="button" class="btn btn-sm btn-secondary" data-select-id="${UI.escapeHtml(p.id)}">Set Active</button>`
                    }
                    <div style="display:flex;gap:8px;">
                      <button type="button" class="btn btn-sm btn-soft" data-analyze-id="${UI.escapeHtml(p.id)}">Analyze with AI</button>
                      <button type="button" class="btn btn-sm btn-primary" data-open-id="${UI.escapeHtml(p.id)}">Open Reqs &rarr;</button>
                    </div>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  // Event delegation for card buttons
  projectsContainer.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    const selectId = btn.getAttribute('data-select-id');
    const openId = btn.getAttribute('data-open-id');
    const analyzeId = btn.getAttribute('data-analyze-id');
    const editId = btn.getAttribute('data-edit-id');
    const deleteId = btn.getAttribute('data-delete-id');

    if (selectId) {
      API.setActiveProjectId(selectId);
      await workspaceCtx.reloadProjects();
      const updated = await API.listProjects();
      workspaceCtx.projects = updated.projects;
      workspaceCtx.activeProject =
        updated.projects.find((p) => p.id === selectId) || updated.projects[0];
      renderDashboard();
      UI.showToast('info', 'Switched active project');
    }

    if (openId) {
      API.setActiveProjectId(openId);
      window.location.href = '/requirements.html';
    }

    if (analyzeId) {
      API.setActiveProjectId(analyzeId);
      window.location.href = '/ai-analysis.html';
    }

    if (editId) {
      const proj = workspaceCtx.projects.find((p) => p.id === editId);
      if (!proj) return;
      editIdInput.value = proj.id;
      titleInput.value = proj.title;
      descInput.value = proj.description;
      modalTitle.textContent = 'Edit Project';
      modal.classList.remove('hidden');
    }

    if (deleteId) {
      const proj = workspaceCtx.projects.find((p) => p.id === deleteId);
      if (!proj) return;
      if (!window.confirm(`Delete project "${proj.title}" and all its data?`)) return;
      try {
        await API.deleteProject(deleteId);
        const refreshed = await workspaceCtx.reloadProjects();
        workspaceCtx.projects = refreshed.projects;
        workspaceCtx.activeProject = refreshed.activeProject;
        renderDashboard();
        UI.showToast('info', 'Project deleted');
      } catch (err) {
        UI.showToast('error', 'Failed to delete project', err.message);
      }
    }
  });

  // Modal open / close handlers
  newProjectBtn.addEventListener('click', () => {
    editIdInput.value = '';
    titleInput.value = '';
    descInput.value = '';
    modalTitle.textContent = 'Create New Project';
    modal.classList.remove('hidden');
  });

  document.getElementById('close-project-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });
  document.getElementById('cancel-project-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  // Save new or edited project
  projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    try {
      const payload = {
        title: titleInput.value.trim(),
        description: descInput.value.trim(),
      };

      if (editIdInput.value) {
        await API.updateProject(editIdInput.value, payload);
        UI.showToast('success', 'Project updated');
      } else {
        const res = await API.createProject(payload);
        API.setActiveProjectId(res.project.id);
        UI.showToast('success', 'Project created', `"${res.project.title}" is now active.`);
      }

      modal.classList.add('hidden');
      const refreshed = await workspaceCtx.reloadProjects();
      workspaceCtx.projects = refreshed.projects;
      workspaceCtx.activeProject = refreshed.activeProject;
      renderDashboard();
    } catch (err) {
      UI.showToast('error', 'Could not save project', err.message);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Project';
    }
  });

  // Load sample project button
  loadSampleBtn.addEventListener('click', async () => {
    loadSampleBtn.disabled = true;
    try {
      const res = await API.createSampleProject();
      API.setActiveProjectId(res.project.id);
      const refreshed = await workspaceCtx.reloadProjects();
      workspaceCtx.projects = refreshed.projects;
      workspaceCtx.activeProject = refreshed.activeProject;
      renderDashboard();
      UI.showToast('success', 'Loaded sample CF313 project');
    } catch (err) {
      UI.showToast('error', 'Failed to load sample project', err.message);
    } finally {
      loadSampleBtn.disabled = false;
    }
  });
})();
