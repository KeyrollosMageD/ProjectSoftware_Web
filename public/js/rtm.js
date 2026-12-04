/**
 * public/js/rtm.js
 * ----------------
 * Feature 6: Requirement Traceability Matrix (RTM).
 * Displays requirement-to-test-case TraceLinks, overall coverage percentage,
 * automatic synchronization, and inline status editing / unlinking.
 */

(function () {
  let workspaceCtx = null;
  let rtmData = null;
  let activeTestCases = [];

  const workspaceDiv = document.getElementById('rtm-workspace');
  const summaryCard = document.getElementById('coverage-summary-card');
  const tableContainer = document.getElementById('rtm-table-container');
  const syncBtn = document.getElementById('sync-rtm-btn');
  const openModalBtn = document.getElementById('open-link-modal-btn');

  // Modal elements
  const linkModal = document.getElementById('link-modal');
  const linkForm = document.getElementById('link-form');
  const reqSelect = document.getElementById('link-req-select');
  const tcSelect = document.getElementById('link-tc-select');
  const statusSelect = document.getElementById('link-status-select');
  const notesInput = document.getElementById('link-notes-input');
  const saveLinkBtn = document.getElementById('save-link-btn');

  UI.initWorkspacePage('rtm', async (ctx) => {
    workspaceCtx = ctx;
    if (!ctx.activeProject) {
      syncBtn.disabled = true;
      openModalBtn.disabled = true;
      UI.renderNoProjectEmptyState(workspaceDiv);
      return;
    }
    syncBtn.disabled = false;
    await loadRtm();
  });

  async function loadRtm() {
    try {
      const [rtmRes, tcRes] = await Promise.all([
        API.getRTM(workspaceCtx.activeProject.id),
        API.listTestCases(workspaceCtx.activeProject.id),
      ]);
      rtmData = rtmRes;
      activeTestCases = (tcRes.testCases || []).filter((tc) => tc.status !== 'Rejected');
      openModalBtn.disabled = rtmData.rows.length === 0 || activeTestCases.length === 0;
      renderSummary();
      renderMatrix();
    } catch (err) {
      UI.showToast('error', 'Failed to load RTM', err.message);
    }
  }

  function coverageBadgeClass(status) {
    if (status === 'Covered') return 'badge-covered';
    if (status === 'Partial') return 'badge-partial';
    return 'badge-not-covered';
  }

  function renderSummary() {
    const c = rtmData.coverage;
    summaryCard.innerHTML = `
      <div style="display:grid;grid-template-columns:2fr repeat(3,1fr);gap:16px;align-items:center;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
            <strong style="font-size:13px;text-transform:uppercase;color:var(--text-muted);">Requirement Coverage Percentage</strong>
            <strong style="font-size:26px;color:var(--primary);">${c.coveragePercentage}%</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${Math.min(100, c.coveragePercentage)}%;"></div>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">
            Total Requirements: ${c.totalRequirements} (Covered = 100% weight, Partial = 50% weight)
          </div>
        </div>

        <div style="background:var(--success-soft);border:1px solid var(--success-border);border-radius:12px;padding:12px;text-align:center;">
          <strong style="font-size:22px;color:var(--success);display:block;">${c.coveredCount}</strong>
          <span style="font-size:12px;font-weight:600;color:var(--success);">Covered</span>
        </div>

        <div style="background:var(--warning-soft);border:1px solid var(--warning-border);border-radius:12px;padding:12px;text-align:center;">
          <strong style="font-size:22px;color:var(--warning-text);display:block;">${c.partialCount}</strong>
          <span style="font-size:12px;font-weight:600;color:var(--warning-text);">Partial</span>
        </div>

        <div style="background:var(--danger-soft);border:1px solid var(--danger-border);border-radius:12px;padding:12px;text-align:center;">
          <strong style="font-size:22px;color:var(--danger);display:block;">${c.notCoveredCount}</strong>
          <span style="font-size:12px;font-weight:600;color:var(--danger);">Not covered</span>
        </div>
      </div>
    `;
  }

  function renderMatrix() {
    if (!rtmData.rows || rtmData.rows.length === 0) {
      tableContainer.innerHTML = `
        <div class="empty-state">
          <h3>No requirements available for traceability</h3>
          <p>Add Functional or Non-Functional requirements first, then generate and accept test cases to build your RTM.</p>
        </div>
      `;
      return;
    }

    tableContainer.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="width:105px;">Req ID</th>
              <th style="width:270px;">Requirement</th>
              <th>Linked Test Cases (TraceLinks)</th>
              <th style="width:140px;">Coverage Status</th>
              <th style="width:95px;text-align:right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${rtmData.rows
              .map(
                (row) => `
              <tr>
                <td>
                  <strong class="mono">${UI.escapeHtml(row.requirement.code)}</strong>
                  <div style="margin-top:4px;">
                    <span class="badge ${
                      row.requirement.type === 'FR' ? 'badge-fr' : 'badge-nfr'
                    }">${UI.escapeHtml(row.requirement.type)}</span>
                  </div>
                </td>

                <td>
                  <strong>${UI.escapeHtml(row.requirement.title)}</strong>
                  <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">
                    ${UI.escapeHtml(row.requirement.description)}
                  </div>
                </td>

                <td>
                  ${
                    row.linkedTests.length === 0
                      ? '<span style="font-size:12.5px;color:var(--text-muted);font-style:italic;">No test cases linked</span>'
                      : row.linkedTests
                          .map(
                            (lt) => `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:var(--surface-muted);padding:6px 10px;border-radius:8px;margin-bottom:6px;">
                          <div style="font-size:12.5px;">
                            <strong class="mono">${UI.escapeHtml(lt.testCase.code)}</strong> — ${UI.escapeHtml(lt.testCase.title)}
                          </div>
                          <div style="display:flex;gap:6px;align-items:center;">
                            <select class="form-select link-status-dropdown" data-link-id="${UI.escapeHtml(
                              lt.linkId
                            )}" style="width:auto;padding:3px 8px;font-size:11.5px;font-weight:600;">
                              <option value="Covered" ${lt.coverageStatus === 'Covered' ? 'selected' : ''}>Covered</option>
                              <option value="Partial" ${lt.coverageStatus === 'Partial' ? 'selected' : ''}>Partial</option>
                              <option value="Not covered" ${lt.coverageStatus === 'Not covered' ? 'selected' : ''}>Not covered</option>
                            </select>
                            <button type="button" class="btn btn-sm btn-danger" data-unlink-id="${UI.escapeHtml(
                              lt.linkId
                            )}" title="Remove link">&times;</button>
                          </div>
                        </div>
                      `
                          )
                          .join('')
                  }
                </td>

                <td>
                  <span class="badge ${coverageBadgeClass(row.coverageStatus)}">${UI.escapeHtml(
                    row.coverageStatus
                  )}</span>
                </td>

                <td style="text-align:right;">
                  <button
                    type="button"
                    class="btn btn-sm btn-secondary"
                    data-quick-link-req="${UI.escapeHtml(row.requirement.id)}"
                    ${activeTestCases.length === 0 ? 'disabled' : ''}
                  >
                    + Link
                  </button>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // Auto-sync button
  syncBtn.addEventListener('click', async () => {
    syncBtn.disabled = true;
    try {
      rtmData = await API.syncRTM(workspaceCtx.activeProject.id);
      await workspaceCtx.reloadProjects();
      renderSummary();
      renderMatrix();
      UI.showToast('success', 'RTM Auto-Synchronized', `Coverage: ${rtmData.coverage.coveragePercentage}%`);
    } catch (err) {
      UI.showToast('error', 'Failed to sync RTM', err.message);
    } finally {
      syncBtn.disabled = false;
    }
  });

  // Inline link status updates & unlinking
  tableContainer.addEventListener('change', async (e) => {
    if (!e.target.classList.contains('link-status-dropdown')) return;
    const linkId = e.target.getAttribute('data-link-id');
    try {
      const res = await API.updateTraceLink(workspaceCtx.activeProject.id, linkId, {
        coverageStatus: e.target.value,
      });
      rtmData = res.rtm;
      await workspaceCtx.reloadProjects();
      renderSummary();
      renderMatrix();
    } catch (err) {
      UI.showToast('error', 'Failed to update coverage status', err.message);
    }
  });

  tableContainer.addEventListener('click', async (e) => {
    const unlinkBtn = e.target.closest('button[data-unlink-id]');
    const quickLinkBtn = e.target.closest('button[data-quick-link-req]');

    if (unlinkBtn) {
      const linkId = unlinkBtn.getAttribute('data-unlink-id');
      try {
        const res = await API.deleteTraceLink(workspaceCtx.activeProject.id, linkId);
        rtmData = res.rtm;
        await workspaceCtx.reloadProjects();
        renderSummary();
        renderMatrix();
        UI.showToast('info', 'Removed TraceLink');
      } catch (err) {
        UI.showToast('error', 'Could not remove TraceLink', err.message);
      }
    }

    if (quickLinkBtn) {
      openLinkModal(quickLinkBtn.getAttribute('data-quick-link-req'));
    }
  });

  // Modal open/close & form submit
  function openLinkModal(preselectedReqId) {
    reqSelect.innerHTML = rtmData.rows
      .map(
        (r) =>
          `<option value="${UI.escapeHtml(r.requirement.id)}">${UI.escapeHtml(
            r.requirement.code
          )} — ${UI.escapeHtml(r.requirement.title)}</option>`
      )
      .join('');
    if (preselectedReqId) reqSelect.value = preselectedReqId;

    tcSelect.innerHTML = activeTestCases
      .map(
        (tc) =>
          `<option value="${UI.escapeHtml(tc.id)}">${UI.escapeHtml(tc.code)} (${UI.escapeHtml(
            tc.status
          )}) — ${UI.escapeHtml(tc.title)}</option>`
      )
      .join('');

    statusSelect.value = 'Covered';
    notesInput.value = '';
    linkModal.classList.remove('hidden');
  }

  openModalBtn.addEventListener('click', () => openLinkModal());
  document.getElementById('close-link-modal').addEventListener('click', () => {
    linkModal.classList.add('hidden');
  });
  document.getElementById('cancel-link-modal').addEventListener('click', () => {
    linkModal.classList.add('hidden');
  });

  linkForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveLinkBtn.disabled = true;
    try {
      const res = await API.createTraceLink(workspaceCtx.activeProject.id, {
        requirementId: reqSelect.value,
        testCaseId: tcSelect.value,
        coverageStatus: statusSelect.value,
        notes: notesInput.value.trim() || null,
      });
      rtmData = res.rtm;
      await workspaceCtx.reloadProjects();
      linkModal.classList.add('hidden');
      renderSummary();
      renderMatrix();
      UI.showToast('success', 'TraceLink saved');
    } catch (err) {
      UI.showToast('error', 'Failed to link requirement', err.message);
    } finally {
      saveLinkBtn.disabled = false;
    }
  });
})();
