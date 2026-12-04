/**
 * public/js/ai-analysis.js
 * ------------------------
 * Feature 3: Calls `POST /api/projects/:id/analyze` -> `AIService.analyzeDescription()`,
 * displays the returned requirement suggestions, lets the user pick which to save
 * and choose FR / NFR type for each, and saves them via `saveBatchRequirements()`.
 */

(function () {
  let workspaceCtx = null;
  let suggestions = [];

  const workspaceDiv = document.getElementById('analysis-workspace');
  const errorBanner = document.getElementById('ai-error-banner');
  const projectHeading = document.getElementById('project-heading');
  const savedSummary = document.getElementById('saved-summary');
  const descTextarea = document.getElementById('description-textarea');
  const analyzeBtn = document.getElementById('analyze-btn');

  const suggestionsCard = document.getElementById('suggestions-card');
  const suggestionsList = document.getElementById('suggestions-list');
  const selectedCountEl = document.getElementById('selected-count');
  const selectAllBtn = document.getElementById('select-all-btn');
  const clearAllBtn = document.getElementById('clear-all-btn');
  const saveSelectedBtn = document.getElementById('save-selected-btn');

  UI.initWorkspacePage('ai-analysis', (ctx) => {
    workspaceCtx = ctx;
    errorBanner.classList.add('hidden');
    suggestions = [];
    suggestionsCard.classList.add('hidden');

    if (!ctx.activeProject) {
      UI.renderNoProjectEmptyState(workspaceDiv);
      return;
    }

    const p = ctx.activeProject;
    projectHeading.textContent = `Project Description — ${p.title}`;
    savedSummary.textContent = `Currently saved: ${p.stats.frCount} FR, ${p.stats.nfrCount} NFR`;
    descTextarea.value = p.description;
  });

  // Trigger Gemini AI analysis
  analyzeBtn.addEventListener('click', async () => {
    if (!workspaceCtx?.activeProject) return;

    errorBanner.classList.add('hidden');
    analyzeBtn.disabled = true;
    analyzeBtn.innerHTML = '<span class="spinner"></span> Analyzing Description with Gemini AI...';

    try {
      const res = await API.analyzeWithAI(
        workspaceCtx.activeProject.id,
        descTextarea.value.trim()
      );
      await workspaceCtx.refreshAIStatus(false);

      suggestions = (res.suggestions || []).map((item) => ({
        selected: true,
        title: item.title,
        description: item.description,
        chosenType: item.suggestedType === 'NFR' ? 'NFR' : 'FR',
        priority: item.priority || 'Medium',
        rationale: item.rationale || '',
      }));

      renderSuggestions();
      suggestionsCard.classList.remove('hidden');
      UI.showToast(
        'success',
        `AI returned ${suggestions.length} candidate requirements`,
        'Review and choose FR/NFR below before saving.'
      );
    } catch (err) {
      errorBanner.innerHTML = `
        <strong>AI Analysis Failed:</strong> ${UI.escapeHtml(err.message)}
      `;
      errorBanner.classList.remove('hidden');
      UI.showToast('error', 'AI Analysis Failed', err.message);
    } finally {
      analyzeBtn.disabled = false;
      analyzeBtn.textContent = 'Analyze Project Description with AI';
    }
  });

  // Render editable list of AI suggestions
  function renderSuggestions() {
    const selectedTotal = suggestions.filter((s) => s.selected).length;
    selectedCountEl.textContent = `${selectedTotal} of ${suggestions.length}`;
    saveSelectedBtn.disabled = selectedTotal === 0;

    suggestionsList.innerHTML = suggestions
      .map(
        (s, index) => `
      <div style="padding:16px 0;border-bottom:1px solid var(--border);opacity:${
        s.selected ? '1' : '0.58'
      };" data-index="${index}">
        <div style="display:flex;gap:14px;align-items:flex-start;">
          <input
            type="checkbox"
            class="sug-check"
            style="margin-top:8px;width:18px;height:18px;cursor:pointer;"
            ${s.selected ? 'checked' : ''}
          />

          <div style="flex:1;min-width:0;">
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
              <input
                type="text"
                class="form-input sug-title"
                style="flex:1;min-width:220px;font-weight:600;"
                value="${UI.escapeHtml(s.title)}"
              />

              <!-- FR / NFR Classification Selector -->
              <select class="form-select sug-type" style="width:145px;font-weight:700;">
                <option value="FR" ${s.chosenType === 'FR' ? 'selected' : ''}>FR (Functional)</option>
                <option value="NFR" ${s.chosenType === 'NFR' ? 'selected' : ''}>NFR (Non-Func)</option>
              </select>

              <select class="form-select sug-priority" style="width:120px;">
                <option value="High" ${s.priority === 'High' ? 'selected' : ''}>High</option>
                <option value="Medium" ${s.priority === 'Medium' ? 'selected' : ''}>Medium</option>
                <option value="Low" ${s.priority === 'Low' ? 'selected' : ''}>Low</option>
              </select>
            </div>

            <textarea rows="2" class="form-textarea sug-desc" style="font-size:13px;">${UI.escapeHtml(
              s.description
            )}</textarea>

            <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">
              <strong>AI Rationale:</strong> ${UI.escapeHtml(s.rationale)}
            </div>
          </div>
        </div>
      </div>
    `
      )
      .join('');
  }

  // Sync user edits inside the suggestion rows
  suggestionsList.addEventListener('change', (e) => {
    const row = e.target.closest('[data-index]');
    if (!row) return;
    const idx = Number(row.getAttribute('data-index'));
    const item = suggestions[idx];
    if (!item) return;

    if (e.target.classList.contains('sug-check')) {
      item.selected = e.target.checked;
      renderSuggestions();
    } else if (e.target.classList.contains('sug-type')) {
      item.chosenType = e.target.value;
    } else if (e.target.classList.contains('sug-priority')) {
      item.priority = e.target.value;
    }
  });

  suggestionsList.addEventListener('input', (e) => {
    const row = e.target.closest('[data-index]');
    if (!row) return;
    const idx = Number(row.getAttribute('data-index'));
    const item = suggestions[idx];
    if (!item) return;

    if (e.target.classList.contains('sug-title')) {
      item.title = e.target.value;
    } else if (e.target.classList.contains('sug-desc')) {
      item.description = e.target.value;
    }
  });

  selectAllBtn.addEventListener('click', () => {
    suggestions.forEach((s) => (s.selected = true));
    renderSuggestions();
  });

  clearAllBtn.addEventListener('click', () => {
    suggestions.forEach((s) => (s.selected = false));
    renderSuggestions();
  });

  // Save selected requirements into SQLite
  saveSelectedBtn.addEventListener('click', async () => {
    const selected = suggestions.filter((s) => s.selected);
    if (selected.length === 0) return;

    saveSelectedBtn.disabled = true;
    saveSelectedBtn.textContent = 'Saving...';

    try {
      const payload = selected.map((s) => ({
        type: s.chosenType,
        title: s.title.trim(),
        description: s.description.trim(),
        priority: s.priority,
      }));

      const res = await API.saveBatchRequirements(workspaceCtx.activeProject.id, payload);
      UI.showToast('success', `Saved ${res.requirements.length} requirements!`);
      setTimeout(() => {
        window.location.href = '/requirements.html';
      }, 600);
    } catch (err) {
      UI.showToast('error', 'Failed to save requirements', err.message);
      saveSelectedBtn.disabled = false;
      saveSelectedBtn.textContent = 'Save Selected Requirements';
    }
  });
})();
