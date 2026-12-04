/**
 * public/js/uml.js
 * ----------------
 * Feature 4: UML Diagram Generation (Use Case, Class, Sequence).
 * Uses Mermaid loaded from CDN to visually render diagram syntax, allows live
 * code editing, saves diagrams to SQLite, and downloads PNG, SVG, and .mmd files.
 */

(function () {
  // Configure Mermaid CDN library to match the active light/dark theme
  function configureMermaidForTheme(theme) {
    if (!window.mermaid) return;
    window.mermaid.initialize({
      startOnLoad: false,
      theme: theme === 'dark' ? 'dark' : 'default',
      securityLevel: 'strict',
      flowchart: { htmlLabels: false, curve: 'basis' },
    });
  }
  configureMermaidForTheme(UI.getTheme());

  let workspaceCtx = null;
  let diagrams = [];
  let selectedType = 'UseCase'; // 'UseCase' | 'Class' | 'Sequence'
  let currentSvg = '';
  let zoomLevel = 1;

  const workspaceDiv = document.getElementById('uml-workspace');
  const errorBanner = document.getElementById('uml-error-banner');
  const generateBtn = document.getElementById('generate-uml-btn');
  const typeTabs = document.getElementById('uml-type-tabs');
  const emptyBox = document.getElementById('uml-empty-box');
  const editorArea = document.getElementById('uml-editor-area');
  const titleInput = document.getElementById('diagram-title-input');
  const codeInput = document.getElementById('mermaid-code-input');
  const renderTarget = document.getElementById('mermaid-render-target');
  const saveBtn = document.getElementById('save-diagram-btn');

  UI.initWorkspacePage('uml', async (ctx) => {
    workspaceCtx = ctx;
    errorBanner.classList.add('hidden');

    if (!ctx.activeProject) {
      generateBtn.disabled = true;
      UI.renderNoProjectEmptyState(workspaceDiv);
      return;
    }

    await loadDiagrams();
  });

  async function loadDiagrams() {
    try {
      const res = await API.listDiagrams(workspaceCtx.activeProject.id);
      diagrams = res.diagrams || [];
      updateTabBadges();
      syncViewForType();
    } catch (err) {
      UI.showToast('error', 'Failed to load UML diagrams', err.message);
    }
  }

  function updateTabBadges() {
    ['UseCase', 'Class', 'Sequence'].forEach((type) => {
      const badge = document.getElementById('status-' + type);
      const exists = diagrams.some((d) => d.type === type);
      if (exists) {
        badge.textContent = 'Saved';
        badge.className = 'badge badge-covered';
      } else {
        badge.textContent = 'Empty';
        badge.className = 'badge badge-low';
      }
    });
  }

  function friendlyLabel(type) {
    return type === 'UseCase' ? 'Use Case' : type;
  }

  function syncViewForType() {
    generateBtn.textContent = `Generate ${friendlyLabel(selectedType)} Diagram with AI`;
    generateBtn.disabled = (workspaceCtx.activeProject.stats?.requirementsCount || 0) === 0;

    typeTabs.querySelectorAll('[data-uml-type]').forEach((btn) => {
      btn.classList.toggle('active-card', btn.getAttribute('data-uml-type') === selectedType);
    });

    const saved = diagrams.find((d) => d.type === selectedType);
    if (saved) {
      emptyBox.classList.add('hidden');
      editorArea.classList.remove('hidden');
      titleInput.value = saved.title;
      codeInput.value = saved.mermaidCode;
      renderMermaidPreview(saved.mermaidCode);
    } else {
      editorArea.classList.add('hidden');
      emptyBox.classList.remove('hidden');
      document.getElementById('uml-empty-title').textContent = `No ${friendlyLabel(
        selectedType
      )} Diagram Saved Yet`;
      document.getElementById('uml-empty-desc').textContent =
        workspaceCtx.activeProject.stats.requirementsCount === 0
          ? 'Save requirements to this project first so Gemini AI can generate UML diagrams.'
          : `Click "Generate ${friendlyLabel(selectedType)} Diagram with AI" above to create it from your saved requirements.`;
      currentSvg = '';
    }
  }

  // Render Mermaid code into SVG inside `#mermaid-render-target`
  async function renderMermaidPreview(code) {
    if (!code.trim() || !window.mermaid) {
      renderTarget.innerHTML = '';
      currentSvg = '';
      return;
    }

    try {
      configureMermaidForTheme(UI.getTheme());
      const uniqueId = 'mermaid-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
      const { svg } = await window.mermaid.render(uniqueId, code.trim());
      currentSvg = svg;
      renderTarget.innerHTML = svg;
      applyZoom();
    } catch (err) {
      currentSvg = '';
      renderTarget.innerHTML = `
        <div class="alert alert-error" style="max-width:480px;">
          <strong>Mermaid Syntax Error:</strong>
          <pre style="white-space:pre-wrap;font-size:11.5px;margin-top:6px;">${UI.escapeHtml(
            err.message || String(err)
          )}</pre>
        </div>
      `;
    }
  }

  function applyZoom() {
    renderTarget.style.transform = `scale(${zoomLevel})`;
    renderTarget.style.transformOrigin = 'center center';
    document.getElementById('zoom-reset-btn').textContent = Math.round(zoomLevel * 100) + '%';
  }

  // Switch diagram tab
  typeTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-uml-type]');
    if (!btn) return;
    selectedType = btn.getAttribute('data-uml-type');
    zoomLevel = 1;
    syncViewForType();
  });

  // Live re-render when Mermaid source code is edited
  let debounceTimer = null;
  codeInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      renderMermaidPreview(codeInput.value);
    }, 300);
  });

  // Generate UML diagram with Gemini AI
  generateBtn.addEventListener('click', async () => {
    errorBanner.classList.add('hidden');
    generateBtn.disabled = true;
    generateBtn.innerHTML = `<span class="spinner"></span> Generating ${friendlyLabel(
      selectedType
    )} Diagram...`;

    try {
      const res = await API.generateUML(workspaceCtx.activeProject.id, selectedType);
      await workspaceCtx.reloadProjects();
      await loadDiagrams();
      UI.showToast('success', `${friendlyLabel(selectedType)} Diagram Generated!`, res.generated.summary);
    } catch (err) {
      errorBanner.textContent = err.message;
      errorBanner.classList.remove('hidden');
      UI.showToast('error', 'UML Generation Failed', err.message);
    } finally {
      generateBtn.disabled = false;
      generateBtn.textContent = `Generate ${friendlyLabel(selectedType)} Diagram with AI`;
    }
  });

  // Save edited diagram
  saveBtn.addEventListener('click', async () => {
    if (!codeInput.value.trim()) {
      UI.showToast('error', 'Mermaid code cannot be empty');
      return;
    }
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      await API.saveDiagram(workspaceCtx.activeProject.id, {
        type: selectedType,
        title: titleInput.value.trim(),
        mermaidCode: codeInput.value.trim(),
      });
      await loadDiagrams();
      await workspaceCtx.reloadProjects();
      UI.showToast('success', 'UML diagram saved');
    } catch (err) {
      UI.showToast('error', 'Could not save diagram', err.message);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Diagram';
    }
  });

  // Zoom buttons
  document.getElementById('zoom-in-btn').addEventListener('click', () => {
    zoomLevel = Math.min(2.2, Number((zoomLevel + 0.15).toFixed(2)));
    applyZoom();
  });
  document.getElementById('zoom-out-btn').addEventListener('click', () => {
    zoomLevel = Math.max(0.5, Number((zoomLevel - 0.15).toFixed(2)));
    applyZoom();
  });
  document.getElementById('zoom-reset-btn').addEventListener('click', () => {
    zoomLevel = 1;
    applyZoom();
  });

  // Copy & Download helpers
  function fileBaseName() {
    const slug = workspaceCtx.activeProject.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `${slug}-${selectedType.toLowerCase()}`;
  }

  document.getElementById('copy-code-btn').addEventListener('click', async () => {
    await navigator.clipboard.writeText(codeInput.value);
    UI.showToast('info', 'Copied Mermaid code to clipboard');
  });

  document.getElementById('download-svg-btn').addEventListener('click', () => {
    if (!currentSvg) {
      UI.showToast('error', 'Render a valid diagram first');
      return;
    }
    const blob = new Blob([currentSvg], { type: 'image/svg+xml;charset=utf-8' });
    UI.triggerBlobDownload(blob, fileBaseName() + '.svg');
  });

  document.getElementById('download-mmd-btn').addEventListener('click', () => {
    const blob = new Blob([codeInput.value], { type: 'text/plain;charset=utf-8' });
    UI.triggerBlobDownload(blob, fileBaseName() + '.mmd');
  });

  document.getElementById('download-png-btn').addEventListener('click', () => {
    if (!currentSvg) {
      UI.showToast('error', 'Render a valid diagram first');
      return;
    }
    svgStringToPngBlob(currentSvg)
      .then((blob) => UI.triggerBlobDownload(blob, fileBaseName() + '.png'))
      .catch((err) => UI.showToast('error', 'PNG export failed', err.message));
  });

  // Re-render the visible Mermaid UML diagram immediately when light/dark mode toggles
  window.addEventListener('reqstudio:themechange', () => {
    if (codeInput.value.trim()) {
      renderMermaidPreview(codeInput.value);
    }
  });

  /**
   * Rasterizes an SVG string onto an HTML5 <canvas> and exports a crisp PNG Blob.
   */
  function svgStringToPngBlob(svgStr) {
    return new Promise((resolve, reject) => {
      const doc = new DOMParser().parseFromString(svgStr, 'image/svg+xml');
      const svgEl = doc.documentElement;
      let width = 850;
      let height = 520;

      const vb = svgEl.getAttribute('viewBox');
      if (vb) {
        const parts = vb.trim().split(/[\s,]+/).map(Number);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
          width = Math.ceil(parts[2]);
          height = Math.ceil(parts[3]);
        }
      }
      svgEl.setAttribute('width', String(width));
      svgEl.setAttribute('height', String(height));
      svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

      const serialized = new XMLSerializer().serializeToString(svgEl);
      const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(serialized);

      const img = new Image();
      img.onload = () => {
        const pad = 24;
        const scale = 2;
        const canvas = document.createElement('canvas');
        canvas.width = (width + pad * 2) * scale;
        canvas.height = (height + pad * 2) * scale;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = UI.getTheme() === 'dark' ? '#0f172a' : '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, pad, pad, width, height);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas PNG conversion failed'));
        }, 'image/png');
      };
      img.onerror = () => reject(new Error('Could not load SVG image for PNG conversion'));
      img.src = url;
    });
  }
})();
