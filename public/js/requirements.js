/**
 * public/js/requirements.js
 * -------------------------
 * Feature 2: Create, edit, delete, filter, and classify Functional (FR)
 * and Non-Functional (NFR) requirements for the active project.
 */

(function () {
  let workspaceCtx = null;
  let requirements = [];
  let typeFilter = 'ALL';
  let priorityFilter = 'ALL';
  let searchQuery = '';

  const workspaceDiv = document.getElementById('req-workspace');
  const tableContainer = document.getElementById('req-table-container');
  const newReqBtn = document.getElementById('new-req-btn');
  const typeFiltersEl = document.getElementById('type-filters');
  const priorityFilterEl = document.getElementById('priority-filter');
  const searchInputEl = document.getElementById('search-input');

  // Modal elements
  const modal = document.getElementById('req-modal');
  const modalTitle = document.getElementById('req-modal-title');
  const reqForm = document.getElementById('req-form');
  const editReqId = document.getElementById('edit-req-id');
  const reqTypeSelect = document.getElementById('req-type-select');
  const reqPrioritySelect = document.getElementById('req-priority-select');
  const reqCodeInput = document.getElementById('req-code-input');
  const reqTitleInput = document.getElementById('req-title-input');
  const reqDescInput = document.getElementById('req-desc-input');
  const saveReqBtn = document.getElementById('save-req-btn');

  UI.initWorkspacePage('requirements', async (ctx) => {
    workspaceCtx = ctx;
    if (!ctx.activeProject) {
      newReqBtn.disabled = true;
      UI.renderNoProjectEmptyState(workspaceDiv);
      return;
    }
    newReqBtn.disabled = false;
    await loadRequirements();
  });

  async function loadRequirements() {
    tableContainer.innerHTML = '<div class="card">Loading requirements...</div>';
    try {
      const res = await API.listRequirements(workspaceCtx.activeProject.id);
      requirements = res.requirements || [];
      updateFilterCounts();
      renderTable();
    } catch (err) {
      UI.showToast('error', 'Failed to load requirements', err.message);
    }
  }

  function updateFilterCounts() {
    const frCount = requirements.filter((r) => r.type === 'FR').length;
    const nfrCount = requirements.filter((r) => r.type === 'NFR').length;
    typeFiltersEl.querySelector('[data-type="ALL"]').textContent = `All (${requirements.length})`;
    typeFiltersEl.querySelector('[data-type="FR"]').textContent = `Functional • FR (${frCount})`;
    typeFiltersEl.querySelector('[data-type="NFR"]').textContent = `Non-Functional • NFR (${nfrCount})`;
  }

  function renderTable() {
    if (requirements.length === 0) {
      tableContainer.innerHTML = `
        <div class="empty-state">
          <h3>No requirements saved yet</h3>
          <p>Click <strong>Analyze Description with AI</strong> to automatically generate candidate FR &amp; NFR items from your project description, or click <strong>+ Add Requirement</strong>.</p>
          <a href="/ai-analysis.html" class="btn btn-primary">Analyze Project Description with AI</a>
        </div>
      `;
      return;
    }

    const filtered = requirements.filter((r) => {
      if (typeFilter !== 'ALL' && r.type !== typeFilter) return false;
      if (priorityFilter !== 'ALL' && r.priority !== priorityFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          r.code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (filtered.length === 0) {
      tableContainer.innerHTML =
        '<div class="card" style="text-align:center;color:var(--text-muted);">No requirements match your active filters.</div>';
      return;
    }

    tableContainer.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="width:105px;">ID</th>
              <th style="width:85px;">Type</th>
              <th>Requirement Title &amp; Description</th>
              <th style="width:110px;">Priority</th>
              <th style="width:150px;text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map(
                (r) => `
              <tr>
                <td class="mono" style="font-weight:700;">${UI.escapeHtml(r.code)}</td>
                <td>
                  <span class="badge ${r.type === 'FR' ? 'badge-fr' : 'badge-nfr'}">${UI.escapeHtml(r.type)}</span>
                </td>
                <td>
                  <strong style="display:block;color:var(--text);">${UI.escapeHtml(r.title)}</strong>
                  <div style="font-size:12.5px;color:var(--text-secondary);margin-top:4px;">${UI.escapeHtml(r.description)}</div>
                </td>
                <td>
                  <span class="badge badge-${r.priority.toLowerCase()}">${UI.escapeHtml(r.priority)}</span>
                </td>
                <td style="text-align:right;">
                  <button type="button" class="btn btn-sm btn-secondary" data-edit="${UI.escapeHtml(r.id)}">Edit</button>
                  <button type="button" class="btn btn-sm btn-danger" data-delete="${UI.escapeHtml(r.id)}">Delete</button>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // Filter controls
  typeFiltersEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-type]');
    if (!btn) return;
    typeFilter = btn.getAttribute('data-type');
    typeFiltersEl.querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderTable();
  });

  priorityFilterEl.addEventListener('change', () => {
    priorityFilter = priorityFilterEl.value;
    renderTable();
  });

  searchInputEl.addEventListener('input', () => {
    searchQuery = searchInputEl.value.trim();
    renderTable();
  });

  // Table Edit / Delete button delegation
  tableContainer.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('button[data-edit]');
    const deleteBtn = e.target.closest('button[data-delete]');

    if (editBtn) {
      const req = requirements.find((r) => r.id === editBtn.getAttribute('data-edit'));
      if (!req) return;
      editReqId.value = req.id;
      reqTypeSelect.value = req.type;
      reqPrioritySelect.value = req.priority;
      reqCodeInput.value = req.code;
      reqTitleInput.value = req.title;
      reqDescInput.value = req.description;
      modalTitle.textContent = `Edit ${req.code}`;
      modal.classList.remove('hidden');
    }

    if (deleteBtn) {
      const req = requirements.find((r) => r.id === deleteBtn.getAttribute('data-delete'));
      if (!req) return;
      if (!window.confirm(`Delete requirement ${req.code} ("${req.title}")?`)) return;
      try {
        await API.deleteRequirement(workspaceCtx.activeProject.id, req.id);
        await loadRequirements();
        await workspaceCtx.reloadProjects();
        UI.showToast('info', `Deleted ${req.code}`);
      } catch (err) {
        UI.showToast('error', 'Failed to delete requirement', err.message);
      }
    }
  });

  // When changing between FR and NFR while editing, clear custom code so backend assigns next sequential ID
  reqTypeSelect.addEventListener('change', () => {
    if (editReqId.value) {
      const orig = requirements.find((r) => r.id === editReqId.value);
      if (orig && orig.type !== reqTypeSelect.value) {
        reqCodeInput.value = '';
      }
    }
  });

  // Modal controls
  newReqBtn.addEventListener('click', () => {
    editReqId.value = '';
    reqTypeSelect.value = 'FR';
    reqPrioritySelect.value = 'High';
    reqCodeInput.value = '';
    reqTitleInput.value = '';
    reqDescInput.value = '';
    modalTitle.textContent = 'Add Requirement';
    modal.classList.remove('hidden');
  });

  document.getElementById('close-req-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });
  document.getElementById('cancel-req-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  reqForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveReqBtn.disabled = true;
    saveReqBtn.textContent = 'Saving...';

    try {
      const payload = {
        type: reqTypeSelect.value,
        priority: reqPrioritySelect.value,
        code: reqCodeInput.value.trim() || undefined,
        title: reqTitleInput.value.trim(),
        description: reqDescInput.value.trim(),
      };

      if (editReqId.value) {
        await API.updateRequirement(workspaceCtx.activeProject.id, editReqId.value, payload);
        UI.showToast('success', 'Requirement updated');
      } else {
        const res = await API.createRequirement(workspaceCtx.activeProject.id, payload);
        UI.showToast('success', `Saved ${res.requirement.code}`, res.requirement.title);
      }

      modal.classList.add('hidden');
      await loadRequirements();
      await workspaceCtx.reloadProjects();
    } catch (err) {
      UI.showToast('error', 'Could not save requirement', err.message);
    } finally {
      saveReqBtn.disabled = false;
      saveReqBtn.textContent = 'Save Requirement';
    }
  });
})();
