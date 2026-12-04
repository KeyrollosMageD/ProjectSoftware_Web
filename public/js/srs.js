/**
 * public/js/srs.js
 * ----------------
 * Feature 7: SRS Documentation Preview and Export (PDF & DOCX).
 * Renders all 7 IEEE-830 sections in the browser (including live Mermaid UML diagrams)
 * and exports the complete SRS with embedded PNG UML diagrams as PDF and DOCX.
 */

(function () {
  // Configure Mermaid to match either 'dark' or 'default' (light) theme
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
  let currentSrs = null;
  // Stores rendered PNG info `{ dataUrl, width, height }` keyed by diagram ID
  let renderedDiagramPngs = {};

  const workspaceDiv = document.getElementById('srs-workspace');
  const editSrsBtn = document.getElementById('edit-srs-btn');
  const exportPdfBtn = document.getElementById('export-pdf-btn');
  const exportDocxBtn = document.getElementById('export-docx-btn');

  const editModal = document.getElementById('srs-edit-modal');
  const editForm = document.getElementById('srs-edit-form');
  const purposeInput = document.getElementById('srs-purpose-input');
  const scopeInput = document.getElementById('srs-scope-input');
  const perspectiveInput = document.getElementById('srs-perspective-input');
  const envInput = document.getElementById('srs-env-input');

  UI.initWorkspacePage('srs', async (ctx) => {
    workspaceCtx = ctx;
    if (!ctx.activeProject) {
      editSrsBtn.disabled = true;
      exportPdfBtn.disabled = true;
      exportDocxBtn.disabled = true;
      UI.renderNoProjectEmptyState(workspaceDiv);
      return;
    }

    editSrsBtn.disabled = false;
    exportPdfBtn.disabled = false;
    exportDocxBtn.disabled = false;
    await loadSrs();
  });

  async function loadSrs() {
    workspaceDiv.innerHTML = '<div class="card">Generating SRS preview...</div>';
    try {
      const res = await API.getSRS(workspaceCtx.activeProject.id);
      currentSrs = res.srs;
      renderSrsPreview();
      await renderAllEmbeddedDiagrams();
    } catch (err) {
      UI.showToast('error', 'Failed to load SRS', err.message);
    }
  }

  function renderSrsPreview() {
    const srs = currentSrs;
    const reqCodeMap = new Map(
      [...srs.functionalRequirements, ...srs.nonFunctionalRequirements].map((r) => [r.id, r.code])
    );

    workspaceDiv.innerHTML = `
      <article class="srs-paper">
        <div class="srs-cover">
          <div style="font-size:11.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--srs-cover-accent);">
            Software Requirements Specification (IEEE-830)
          </div>
          <h1>${UI.escapeHtml(srs.project.title)}</h1>
          <div style="margin-top:12px;font-size:12.5px;color:var(--srs-cover-subtext);">
            Version ${UI.escapeHtml(srs.version)} &bull;
            Generated ${new Date(srs.generatedAt).toLocaleString()} &bull;
            ${srs.functionalRequirements.length} FR / ${srs.nonFunctionalRequirements.length} NFR &bull;
            RTM Coverage: ${srs.rtm.coverage.coveragePercentage}%
          </div>
        </div>

        <div class="srs-body">
          <!-- 1. Introduction -->
          <section class="srs-section">
            <h2>1. Introduction</h2>
            <h3>1.1 Purpose</h3>
            <p>${UI.escapeHtml(srs.introduction.purpose)}</p>
            <h3>1.2 Project Scope</h3>
            <p style="white-space:pre-line;">${UI.escapeHtml(srs.introduction.scope)}</p>
            <h3>1.3 Intended Audience</h3>
            <p>${UI.escapeHtml(srs.introduction.intendedAudience)}</p>
            <h3>1.4 Definitions &amp; Acronyms</h3>
            <div class="table-wrap" style="margin-top:8px;">
              <table>
                <thead><tr><th style="width:140px;">Term</th><th>Definition</th></tr></thead>
                <tbody>
                  ${srs.introduction.definitions
                    .map(
                      (d) =>
                        `<tr><td><strong>${UI.escapeHtml(d.term)}</strong></td><td>${UI.escapeHtml(
                          d.definition
                        )}</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </section>

          <!-- 2. Overall Description -->
          <section class="srs-section">
            <h2>2. Overall Description</h2>
            <h3>2.1 Product Perspective</h3>
            <p>${UI.escapeHtml(srs.overallDescription.productPerspective)}</p>
            <h3>2.2 User Classes and Characteristics</h3>
            <p>${UI.escapeHtml(srs.overallDescription.userClasses)}</p>
            <h3>2.3 Operating Environment</h3>
            <p>${UI.escapeHtml(srs.overallDescription.operatingEnvironment)}</p>
            <h3>2.4 Assumptions and Dependencies</h3>
            <p>${UI.escapeHtml(srs.overallDescription.assumptions)}</p>
          </section>

          <!-- 3. Functional Requirements -->
          <section class="srs-section">
            <h2>3. Functional Requirements (${srs.functionalRequirements.length})</h2>
            ${
              srs.functionalRequirements.length === 0
                ? '<p style="color:var(--text-muted);font-style:italic;">No functional requirements saved yet.</p>'
                : `<div class="table-wrap">
                    <table>
                      <thead><tr><th style="width:95px;">ID</th><th style="width:220px;">Title</th><th>Specification</th><th style="width:95px;">Priority</th></tr></thead>
                      <tbody>
                        ${srs.functionalRequirements
                          .map(
                            (r) => `
                          <tr>
                            <td class="mono"><strong>${UI.escapeHtml(r.code)}</strong></td>
                            <td><strong>${UI.escapeHtml(r.title)}</strong></td>
                            <td>${UI.escapeHtml(r.description)}</td>
                            <td><span class="badge badge-${r.priority.toLowerCase()}">${UI.escapeHtml(r.priority)}</span></td>
                          </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>`
            }
          </section>

          <!-- 4. Non-Functional Requirements -->
          <section class="srs-section">
            <h2>4. Non-Functional Requirements (${srs.nonFunctionalRequirements.length})</h2>
            ${
              srs.nonFunctionalRequirements.length === 0
                ? '<p style="color:var(--text-muted);font-style:italic;">No non-functional requirements saved yet.</p>'
                : `<div class="table-wrap">
                    <table>
                      <thead><tr><th style="width:95px;">ID</th><th style="width:220px;">Title</th><th>Quality Constraint</th><th style="width:95px;">Priority</th></tr></thead>
                      <tbody>
                        ${srs.nonFunctionalRequirements
                          .map(
                            (r) => `
                          <tr>
                            <td class="mono"><strong>${UI.escapeHtml(r.code)}</strong></td>
                            <td><strong>${UI.escapeHtml(r.title)}</strong></td>
                            <td>${UI.escapeHtml(r.description)}</td>
                            <td><span class="badge badge-${r.priority.toLowerCase()}">${UI.escapeHtml(r.priority)}</span></td>
                          </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>`
            }
          </section>

          <!-- 5. UML Diagrams -->
          <section class="srs-section">
            <h2>5. UML Diagrams (${srs.umlDiagrams.length})</h2>
            ${
              srs.umlDiagrams.length === 0
                ? '<p style="color:var(--text-muted);font-style:italic;">No UML diagrams saved yet.</p>'
                : srs.umlDiagrams
                    .map(
                      (d) => `
                    <div style="margin-bottom:24px;">
                      <h3 style="margin-bottom:8px;">${UI.escapeHtml(d.type)} Diagram — ${UI.escapeHtml(d.title)}</h3>
                      <div class="mermaid-canvas" style="min-height:220px;" id="srs-uml-${UI.escapeHtml(d.id)}">
                        Rendering diagram...
                      </div>
                    </div>`
                    )
                    .join('')
            }
          </section>

          <!-- 6. Test Cases -->
          <section class="srs-section">
            <h2>6. Test Cases (${srs.testCases.length})</h2>
            ${
              srs.testCases.length === 0
                ? '<p style="color:var(--text-muted);font-style:italic;">No test cases recorded yet.</p>'
                : `<div class="table-wrap">
                    <table>
                      <thead><tr><th style="width:85px;">ID</th><th style="width:85px;">Req</th><th>Title &amp; Steps</th><th style="width:230px;">Expected Result</th><th style="width:110px;">Status</th></tr></thead>
                      <tbody>
                        ${srs.testCases
                          .map(
                            (tc) => `
                          <tr>
                            <td class="mono"><strong>${UI.escapeHtml(tc.code)}</strong></td>
                            <td class="mono">${UI.escapeHtml(
                              tc.requirementId ? reqCodeMap.get(tc.requirementId) || '—' : '—'
                            )}</td>
                            <td>
                              <strong>${UI.escapeHtml(tc.title)}</strong>
                              <ol style="margin:4px 0 0;padding-left:18px;font-size:12px;color:var(--text-secondary);">
                                ${tc.steps.map((s) => `<li>${UI.escapeHtml(s)}</li>`).join('')}
                              </ol>
                            </td>
                            <td>${UI.escapeHtml(tc.expectedResult)}</td>
                            <td>${UI.escapeHtml(tc.status)}</td>
                          </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>`
            }
          </section>

          <!-- 7. Requirement Traceability Matrix -->
          <section class="srs-section" style="margin-bottom:0;">
            <h2>7. Requirement Traceability Matrix (${srs.rtm.coverage.coveragePercentage}% Coverage)</h2>
            ${
              srs.rtm.rows.length === 0
                ? '<p style="color:var(--text-muted);font-style:italic;">No traceability rows available.</p>'
                : `<div class="table-wrap">
                    <table>
                      <thead><tr><th style="width:95px;">Req ID</th><th>Requirement Title</th><th>Linked Test Cases</th><th style="width:130px;">Coverage</th></tr></thead>
                      <tbody>
                        ${srs.rtm.rows
                          .map(
                            (row) => `
                          <tr>
                            <td class="mono"><strong>${UI.escapeHtml(row.requirement.code)}</strong></td>
                            <td>${UI.escapeHtml(row.requirement.title)}</td>
                            <td>${
                              row.linkedTests.length > 0
                                ? UI.escapeHtml(
                                    row.linkedTests
                                      .map((lt) => `${lt.testCase.code} (${lt.coverageStatus})`)
                                      .join(', ')
                                  )
                                : 'None'
                            }</td>
                            <td><strong>${UI.escapeHtml(row.coverageStatus)}</strong></td>
                          </tr>`
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>`
            }
          </section>
        </div>
      </article>
    `;
  }

  /**
   * Renders every saved Mermaid UML diagram in the SRS preview using the active
   * light/dark theme, AND generates white-paper PNG renders for PDF/DOCX exports.
   */
  async function renderAllEmbeddedDiagrams() {
    renderedDiagramPngs = {};
    if (!currentSrs || !window.mermaid) return;

    const activeTheme = UI.getTheme();

    // 1. Render on-screen preview diagrams matching the user's current theme
    configureMermaidForTheme(activeTheme);
    for (const diag of currentSrs.umlDiagrams) {
      const slot = document.getElementById('srs-uml-' + diag.id);
      if (!slot) continue;
      try {
        const uid = 'srs-mmd-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
        const { svg } = await window.mermaid.render(uid, diag.mermaidCode.trim());
        slot.innerHTML = svg;
        if (activeTheme !== 'dark') {
          renderedDiagramPngs[diag.id] = await svgToPngDataUrl(svg);
        }
      } catch {
        slot.innerHTML = `<pre style="font-size:12px;">${UI.escapeHtml(diag.mermaidCode)}</pre>`;
      }
    }

    // 2. If viewing in dark mode, also prepare light-theme PNGs for white PDF/DOCX pages
    if (activeTheme === 'dark') {
      configureMermaidForTheme('light');
      for (const diag of currentSrs.umlDiagrams) {
        try {
          const printUid = 'srs-print-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
          const { svg } = await window.mermaid.render(printUid, diag.mermaidCode.trim());
          renderedDiagramPngs[diag.id] = await svgToPngDataUrl(svg);
        } catch {
          // ignore fallback
        }
      }
      configureMermaidForTheme('dark');
    }
  }

  // Re-render SRS preview diagrams automatically when light/dark mode is toggled
  window.addEventListener('reqstudio:themechange', () => {
    if (currentSrs) {
      renderAllEmbeddedDiagrams();
    }
  });

  function svgToPngDataUrl(svgString) {
    return new Promise((resolve, reject) => {
      const doc = new DOMParser().parseFromString(svgString, 'image/svg+xml');
      const svgEl = doc.documentElement;
      let width = 800;
      let height = 480;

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
        const pad = 20;
        const scale = 2;
        const canvas = document.createElement('canvas');
        canvas.width = (width + pad * 2) * scale;
        canvas.height = (height + pad * 2) * scale;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, pad, pad, width, height);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: width + pad * 2,
          height: height + pad * 2,
        });
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  function fileSlug() {
    return (
      currentSrs.project.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'project'
    );
  }

  // ==========================================================================
  // Export as DOCX (calls backend SRSDocument.toDocxBuffer)
  // ==========================================================================
  exportDocxBtn.addEventListener('click', async () => {
    if (!currentSrs) return;
    exportDocxBtn.disabled = true;
    exportDocxBtn.textContent = 'Exporting DOCX...';
    try {
      await API.downloadSRSDocx(
        workspaceCtx.activeProject.id,
        renderedDiagramPngs,
        `${fileSlug()}-srs.docx`
      );
      UI.showToast('success', 'Exported SRS as DOCX');
    } catch (err) {
      UI.showToast('error', 'DOCX export failed', err.message);
    } finally {
      exportDocxBtn.disabled = false;
      exportDocxBtn.textContent = 'Export DOCX';
    }
  });

  // ==========================================================================
  // Export as PDF (uses jsPDF + jspdf-autotable loaded via CDN)
  // ==========================================================================
  exportPdfBtn.addEventListener('click', () => {
    if (!currentSrs) return;
    if (!window.jspdf || !window.jspdf.jsPDF) {
      UI.showToast('error', 'PDF library not loaded. Check your internet connection for CDN.');
      return;
    }

    exportPdfBtn.disabled = true;
    exportPdfBtn.textContent = 'Exporting PDF...';

    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 42;
      const contentW = pageW - margin * 2;
      const srs = currentSrs;
      const reqCodeMap = new Map(
        [...srs.functionalRequirements, ...srs.nonFunctionalRequirements].map((r) => [r.id, r.code])
      );

      let y = 50;

      function checkPage(needed) {
        if (y + needed > pageH - 48) {
          doc.addPage();
          y = 48;
        }
      }

      function addH1(text) {
        checkPage(40);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.text(text, margin, y);
        y += 6;
        doc.setDrawColor(79, 70, 229);
        doc.setLineWidth(1.2);
        doc.line(margin, y, margin + contentW, y);
        y += 16;
      }

      function addH2(text) {
        checkPage(26);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(51, 65, 85);
        doc.text(text, margin, y);
        y += 14;
      }

      function addText(text) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(String(text || 'N/A'), contentW);
        for (const line of lines) {
          checkPage(14);
          doc.text(line, margin, y);
          y += 13;
        }
        y += 6;
      }

      // Cover Box
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(margin, y - 16, contentW, 84, 6, 6, 'F');
      doc.setTextColor(165, 180, 252);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('SOFTWARE REQUIREMENTS SPECIFICATION (IEEE-830)', margin + 16, y + 4);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(15);
      doc.text(doc.splitTextToSize(srs.project.title, contentW - 32).slice(0, 2), margin + 16, y + 24);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `Version ${srs.version}  |  Generated ${new Date(srs.generatedAt).toLocaleDateString()}  |  ReqStudio CF313`,
        margin + 16,
        y + 56
      );
      y += 90;

      // 1. Introduction
      addH1('1. Introduction');
      addH2('1.1 Purpose');
      addText(srs.introduction.purpose);
      addH2('1.2 Scope');
      addText(srs.introduction.scope);
      addH2('1.3 Intended Audience');
      addText(srs.introduction.intendedAudience);

      // 2. Overall Description
      addH1('2. Overall Description');
      addH2('2.1 Product Perspective');
      addText(srs.overallDescription.productPerspective);
      addH2('2.2 User Classes and Characteristics');
      addText(srs.overallDescription.userClasses);
      addH2('2.3 Operating Environment');
      addText(srs.overallDescription.operatingEnvironment);
      addH2('2.4 Assumptions and Dependencies');
      addText(srs.overallDescription.assumptions);

      // 3. Functional Requirements
      addH1(`3. Functional Requirements (${srs.functionalRequirements.length})`);
      if (srs.functionalRequirements.length > 0) {
        doc.autoTable({
          startY: y,
          margin: { left: margin, right: margin },
          head: [['ID', 'Title', 'Description', 'Priority']],
          body: srs.functionalRequirements.map((r) => [r.code, r.title, r.description, r.priority]),
          styles: { fontSize: 8.5, cellPadding: 5 },
          headStyles: { fillColor: [79, 70, 229] },
        });
        y = doc.lastAutoTable.finalY + 20;
      } else {
        addText('No functional requirements saved.');
      }

      // 4. Non-Functional Requirements
      addH1(`4. Non-Functional Requirements (${srs.nonFunctionalRequirements.length})`);
      if (srs.nonFunctionalRequirements.length > 0) {
        doc.autoTable({
          startY: y,
          margin: { left: margin, right: margin },
          head: [['ID', 'Title', 'Description', 'Priority']],
          body: srs.nonFunctionalRequirements.map((r) => [r.code, r.title, r.description, r.priority]),
          styles: { fontSize: 8.5, cellPadding: 5 },
          headStyles: { fillColor: [126, 34, 206] },
        });
        y = doc.lastAutoTable.finalY + 20;
      } else {
        addText('No non-functional requirements saved.');
      }

      // 5. UML Diagrams
      addH1(`5. UML Diagrams (${srs.umlDiagrams.length})`);
      if (srs.umlDiagrams.length === 0) {
        addText('No UML diagrams saved.');
      } else {
        for (const diag of srs.umlDiagrams) {
          addH2(`${diag.type} Diagram — ${diag.title}`);
          const png = renderedDiagramPngs[diag.id];
          if (png && png.dataUrl) {
            const ratio = Math.min(contentW / png.width, 260 / png.height, 1);
            const drawW = png.width * ratio;
            const drawH = png.height * ratio;
            checkPage(drawH + 20);
            doc.addImage(
              png.dataUrl,
              'PNG',
              margin + (contentW - drawW) / 2,
              y,
              drawW,
              drawH,
              undefined,
              'FAST'
            );
            y += drawH + 16;
          } else {
            addText(diag.mermaidCode);
          }
        }
      }

      // 6. Test Cases
      addH1(`6. Test Cases (${srs.testCases.length})`);
      if (srs.testCases.length > 0) {
        doc.autoTable({
          startY: y,
          margin: { left: margin, right: margin },
          head: [['ID', 'Req', 'Title & Steps', 'Expected Result', 'Status']],
          body: srs.testCases.map((tc) => [
            tc.code,
            tc.requirementId ? reqCodeMap.get(tc.requirementId) || '—' : '—',
            `${tc.title}\n${tc.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}`,
            tc.expectedResult,
            tc.status,
          ]),
          styles: { fontSize: 8, cellPadding: 5 },
          headStyles: { fillColor: [5, 150, 105] },
        });
        y = doc.lastAutoTable.finalY + 20;
      } else {
        addText('No test cases recorded.');
      }

      // 7. RTM
      addH1(`7. Requirement Traceability Matrix (${srs.rtm.coverage.coveragePercentage}% Coverage)`);
      if (srs.rtm.rows.length > 0) {
        doc.autoTable({
          startY: y,
          margin: { left: margin, right: margin },
          head: [['Req ID', 'Requirement Title', 'Linked Test Cases', 'Coverage']],
          body: srs.rtm.rows.map((row) => [
            row.requirement.code,
            row.requirement.title,
            row.linkedTests.length > 0
              ? row.linkedTests.map((lt) => `${lt.testCase.code} (${lt.coverageStatus})`).join(', ')
              : 'None',
            row.coverageStatus,
          ]),
          styles: { fontSize: 8.5, cellPadding: 5 },
          headStyles: { fillColor: [15, 23, 42] },
        });
      }

      doc.save(`${fileSlug()}-srs.pdf`);
      UI.showToast('success', 'Exported SRS as PDF');
    } catch (err) {
      UI.showToast('error', 'PDF export failed', err.message);
    } finally {
      exportPdfBtn.disabled = false;
      exportPdfBtn.textContent = 'Export PDF';
    }
  });

  // Edit SRS narrative sections modal
  editSrsBtn.addEventListener('click', () => {
    if (!currentSrs) return;
    purposeInput.value = currentSrs.introduction.purpose;
    scopeInput.value = currentSrs.introduction.scope;
    perspectiveInput.value = currentSrs.overallDescription.productPerspective;
    envInput.value = currentSrs.overallDescription.operatingEnvironment;
    editModal.classList.remove('hidden');
  });

  document.getElementById('close-srs-modal').addEventListener('click', () => {
    editModal.classList.add('hidden');
  });
  document.getElementById('cancel-srs-modal').addEventListener('click', () => {
    editModal.classList.add('hidden');
  });

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await API.updateSRSSections(workspaceCtx.activeProject.id, {
        introduction: {
          ...currentSrs.introduction,
          purpose: purposeInput.value.trim(),
          scope: scopeInput.value.trim(),
        },
        overallDescription: {
          ...currentSrs.overallDescription,
          productPerspective: perspectiveInput.value.trim(),
          operatingEnvironment: envInput.value.trim(),
        },
      });
      currentSrs = res.srs;
      editModal.classList.add('hidden');
      renderSrsPreview();
      await renderAllEmbeddedDiagrams();
      UI.showToast('success', 'SRS narrative sections updated');
    } catch (err) {
      UI.showToast('error', 'Failed to update SRS sections', err.message);
    }
  });
})();
