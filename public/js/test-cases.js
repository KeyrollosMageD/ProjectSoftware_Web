/**
 * public/js/test-cases.js
 * -----------------------
 * Feature 5: Test Case Management & AI Test Case Generation.
 * Supports creating/editing test cases, generating candidate test cases with Gemini AI,
 * and reviewing (Accept / Reject) each AI test case — automatically updating the RTM.
 */

(function () {
  let workspaceCtx = null;
  let testCases = [];
  let requirements = [];
  let statusFilter = 'ALL';

  const workspaceDiv = document.getElementById('tc-workspace');
  const errorBanner = document.getElementById('tc-error-banner');
  const generateBtn = document.getElementById('generate-tc-btn');
  const newTcBtn = document.getElementById('new-tc-btn');
  const pendingBox = document.getElementById('pending-review-box');
  const pendingCountEl = document.getElementById('pending-count');
  const pendingListEl = document.getElementById('pending-list');
  const statusFiltersEl = document.getElementById('tc-status-filters');
  const listContainer = document.getElementById('tc-list-container');

  // Modal elements
  const modal = document.getElementById('tc-modal');
  const modalTitle = document.getElementById('tc-modal-title');
  const tcForm = document.getElementById('tc-form');
  const editTcId = document.getElementById('edit-tc-id');
  const reqSelect = document.getElementById('tc-req-select');
  const statusSelect = document.getElementById('tc-status-select');
  const titleInput = document.getElementById('tc-title-input');
  const stepsInput = document.getElementById('tc-steps-input');
  const expectedInput = document.getElementById('tc-expected-input');
  const saveTcBtn = document.getElementById('save-tc-btn');

  UI.initWorkspacePage('test-cases', async (ctx) => {
    workspaceCtx = ctx;
    errorBanner.classList.add('hidden');

    if (!ctx.activeProject) {
      generateBtn.disabled = true;
      newTcBtn.disabled = true;
      UI.renderNoProjectEmptyState(workspaceDiv);
      return;
    }

    await loadData();
  });

  async function loadData() {
    try {
      const [tcRes, reqRes] = await Promise.all([
        API.listTestCases(workspaceCtx.activeProject.id),
        API.listRequirements(workspaceCtx.activeProject.id),
      ]);
      testCases = tcRes.testCases || [];
      requirements = reqRes.requirements || [];
      generateBtn.disabled = requirements.length === 0;
      populateReqDropdown();
      renderPage();
    } catch (err) {
      UI.showToast('error', 'Failed to load test cases', err.message);
    }
  }

  function populateReqDropdown() {
    reqSelect.innerHTML =
      '<option value="">— Unlinked —</option>' +
      requirements
        .map((r) => `<option value="${UI.escapeHtml(r.id)}">${UI.escapeHtml(r.code)}: ${UI.escapeHtml(r.title)}</option>`)
        .join('');
  }

  function statusBadgeClass(status) {
    if (status === 'Accepted' || status === 'Passed') return 'badge-accepted';
    if (status === 'Pending Review') return 'badge-pending';
    if (status === 'Failed') return 'badge-failed';
    return 'badge-draft';
  }

  function renderPage() {
    const reqMap = new Map(requirements.map((r) => [r.id, r]));
    const pending = testCases.filter((tc) => tc.status === 'Pending Review');

    // Render AI Review Queue if there are Pending Review test cases
    if (pending.length > 0) {
      pendingBox.classList.remove('hidden');
      pendingCountEl.textContent = String(pending.length);
      pendingListEl.innerHTML = pending
        .map((tc) => {
          const req = tc.requirementId ? reqMap.get(tc.requirementId) : null;
          return `
            <div class="card" style="padding:14px 16px;margin:0;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
              <div style="flex:1;min-width:240px;">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <strong class="mono">${UI.escapeHtml(tc.code)}</strong>
                  ${
                    req
                      ? `<span class="badge badge-fr">Traces to ${UI.escapeHtml(req.code)}: ${UI.escapeHtml(req.title)}</span>`
                      : ''
                  }
                </div>
                <strong style="display:block;margin-top:6px;">${UI.escapeHtml(tc.title)}</strong>
                <ol style="margin:6px 0;padding-left:18px;font-size:12.5px;color:var(--text-secondary);">
                  ${tc.steps.map((s) => `<li>${UI.escapeHtml(s)}</li>`).join('')}
                </ol>
                <div style="font-size:12.5px;"><strong>Expected:</strong> ${UI.escapeHtml(tc.expectedResult)}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-sm btn-success" data-review-id="${UI.escapeHtml(tc.id)}" data-decision="Accepted">Accept</button>
                <button type="button" class="btn btn-sm btn-danger" data-review-id="${UI.escapeHtml(tc.id)}" data-decision="Rejected">Reject</button>
              </div>
            </div>
          `;
        })
        .join('');
    } else {
      pendingBox.classList.add('hidden');
    }

    // Filter main list
    if (testCases.length === 0) {
      listContainer.innerHTML = `
        <div class="empty-state">
          <h3>No test cases created yet</h3>
          <p>${
            requirements.length === 0
              ? 'Save requirements first, then click "Generate Test Cases with AI".'
              : 'Click "Generate Test Cases with AI" to generate verification test cases for each saved requirement.'
          }</p>
        </div>
      `;
      return;
    }

    const filtered = testCases.filter((tc) =>
      statusFilter === 'ALL' ? true : tc.status === statusFilter
    );

    if (filtered.length === 0) {
      listContainer.innerHTML =
        '<div class="card" style="text-align:center;color:var(--text-muted);">No test cases match this status filter.</div>';
      return;
    }

    listContainer.innerHTML = filtered
      .map((tc) => {
        const req = tc.requirementId ? reqMap.get(tc.requirementId) : null;
        return `
          <div class="card" style="padding:18px 20px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <strong class="mono">${UI.escapeHtml(tc.code)}</strong>
                <span class="badge ${statusBadgeClass(tc.status)}">${UI.escapeHtml(tc.status)}</span>
                ${
                  req
                    ? `<span class="badge badge-fr">${UI.escapeHtml(req.code)} — ${UI.escapeHtml(req.title)}</span>`
                    : ''
                }
                ${tc.isAiGenerated ? '<span style="font-size:11.5px;color:var(--primary);font-weight:600;">• AI Generated</span>' : ''}
              </div>
              <div style="display:flex;gap:6px;">
                ${
                  tc.status === 'Pending Review'
                    ? `<button type="button" class="btn btn-sm btn-success" data-review-id="${UI.escapeHtml(tc.id)}" data-decision="Accepted">Accept</button>
                       <button type="button" class="btn btn-sm btn-danger" data-review-id="${UI.escapeHtml(tc.id)}" data-decision="Rejected">Reject</button>`
                    : ''
                }
                <button type="button" class="btn btn-sm btn-secondary" data-edit-tc="${UI.escapeHtml(tc.id)}">Edit</button>
                <button type="button" class="btn btn-sm btn-danger" data-delete-tc="${UI.escapeHtml(tc.id)}">Delete</button>
              </div>
            </div>

            <h3 style="font-size:16px;margin-top:10px;">${UI.escapeHtml(tc.title)}</h3>

            <div class="form-row" style="margin-top:12px;">
              <div>
                <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-muted);">Steps</div>
                <ol style="margin:6px 0 0;padding-left:18px;font-size:13px;color:var(--text-secondary);">
                  ${tc.steps.map((s) => `<li>${UI.escapeHtml(s)}</li>`).join('')}
                </ol>
              </div>
              <div>
                <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-muted);">Expected Result</div>
                <div style="margin-top:6px;background:var(--surface-muted);padding:10px 12px;border-radius:8px;font-size:13px;">
                  ${UI.escapeHtml(tc.expectedResult)}
                </div>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Generate Test Cases with AI
  generateBtn.addEventListener('click', async () => {
    errorBanner.classList.add('hidden');
    generateBtn.disabled = true;
    generateBtn.innerHTML = '<span class="spinner"></span> Generating Test Cases with AI...';

    try {
      const res = await API.generateTestCasesWithAI(workspaceCtx.activeProject.id);
      await loadData();
      await workspaceCtx.reloadProjects();
      UI.showToast(
        'success',
        `Generated ${res.generatedCount} AI test cases!`,
        'Review and accept them above to update the RTM.'
      );
    } catch (err) {
      errorBanner.textContent = err.message;
      errorBanner.classList.remove('hidden');
      UI.showToast('error', 'AI Test Case Generation Failed', err.message);
    } finally {
      generateBtn.disabled = false;
      generateBtn.textContent = 'Generate Test Cases with AI';
    }
  });

  // Accept / Reject delegation on both pending queue and main list
  document.getElementById('page-body').addEventListener('click', async (e) => {
    const reviewBtn = e.target.closest('button[data-review-id]');
    const editBtn = e.target.closest('button[data-edit-tc]');
    const deleteBtn = e.target.closest('button[data-delete-tc]');

    if (reviewBtn) {
      const tcId = reviewBtn.getAttribute('data-review-id');
      const decision = reviewBtn.getAttribute('data-decision');
      try {
        const res = await API.reviewTestCase(workspaceCtx.activeProject.id, tcId, decision);
        await loadData();
        await workspaceCtx.reloadProjects();
        if (decision === 'Accepted') {
          UI.showToast(
            'success',
            `Accepted ${res.testCase.code} — RTM Updated!`,
            `Project coverage is now ${res.rtm.coverage.coveragePercentage}%`
          );
        } else {
          UI.showToast('info', `Rejected ${res.testCase.code}`);
        }
      } catch (err) {
        UI.showToast('error', 'Review failed', err.message);
      }
    }

    if (editBtn) {
      const tc = testCases.find((t) => t.id === editBtn.getAttribute('data-edit-tc'));
      if (!tc) return;
      editTcId.value = tc.id;
      reqSelect.value = tc.requirementId || '';
      statusSelect.value = tc.status;
      titleInput.value = tc.title;
      stepsInput.value = tc.steps.join('\n');
      expectedInput.value = tc.expectedResult;
      modalTitle.textContent = `Edit ${tc.code}`;
      modal.classList.remove('hidden');
    }

    if (deleteBtn) {
      const tc = testCases.find((t) => t.id === deleteBtn.getAttribute('data-delete-tc'));
      if (!tc) return;
      if (!window.confirm(`Delete test case ${tc.code}?`)) return;
      try {
        await API.deleteTestCase(workspaceCtx.activeProject.id, tc.id);
        await loadData();
        await workspaceCtx.reloadProjects();
        UI.showToast('info', `Deleted ${tc.code}`);
      } catch (err) {
        UI.showToast('error', 'Failed to delete test case', err.message);
      }
    }
  });

  // Accept All / Reject All pending buttons
  document.getElementById('accept-all-btn').addEventListener('click', async () => {
    try {
      const res = await API.reviewAllTestCases(workspaceCtx.activeProject.id, 'Accepted');
      await loadData();
      await workspaceCtx.reloadProjects();
      UI.showToast(
        'success',
        `Accepted ${res.updatedCount} test cases!`,
        `RTM Coverage: ${res.rtm.coverage.coveragePercentage}%`
      );
    } catch (err) {
      UI.showToast('error', 'Batch review failed', err.message);
    }
  });

  document.getElementById('reject-all-btn').addEventListener('click', async () => {
    try {
      const res = await API.reviewAllTestCases(workspaceCtx.activeProject.id, 'Rejected');
      await loadData();
      await workspaceCtx.reloadProjects();
      UI.showToast('info', `Rejected ${res.updatedCount} pending test cases`);
    } catch (err) {
      UI.showToast('error', 'Batch review failed', err.message);
    }
  });

  // Status filter pills
  statusFiltersEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-status]');
    if (!btn) return;
    statusFilter = btn.getAttribute('data-status');
    statusFiltersEl.querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderPage();
  });

  // Modal controls
  newTcBtn.addEventListener('click', () => {
    editTcId.value = '';
    reqSelect.value = requirements[0]?.id || '';
    statusSelect.value = 'Accepted';
    titleInput.value = '';
    stepsInput.value = '';
    expectedInput.value = '';
    modalTitle.textContent = 'New Test Case';
    modal.classList.remove('hidden');
  });

  document.getElementById('close-tc-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });
  document.getElementById('cancel-tc-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  tcForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const steps = stepsInput.value
      .split('\n')
      .map((s) => s.replace(/^\d+[\).\s-]+/, '').trim())
      .filter(Boolean);

    if (steps.length === 0) {
      UI.showToast('error', 'Please enter at least one step');
      return;
    }

    saveTcBtn.disabled = true;
    saveTcBtn.textContent = 'Saving...';

    try {
      const payload = {
        requirementId: reqSelect.value || null,
        status: statusSelect.value,
        title: titleInput.value.trim(),
        steps,
        expectedResult: expectedInput.value.trim(),
      };

      if (editTcId.value) {
        await API.updateTestCase(workspaceCtx.activeProject.id, editTcId.value, payload);
        UI.showToast('success', 'Test case updated');
      } else {
        const res = await API.createTestCase(workspaceCtx.activeProject.id, payload);
        UI.showToast('success', `Created ${res.testCase.code}`, 'RTM synchronized.');
      }

      modal.classList.add('hidden');
      await loadData();
      await workspaceCtx.reloadProjects();
    } catch (err) {
      UI.showToast('error', 'Could not save test case', err.message);
    } finally {
      saveTcBtn.disabled = false;
      saveTcBtn.textContent = 'Save Test Case';
    }
  });
})();
