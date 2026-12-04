/**
 * Developer & Presenter Authoring Suite (Unified Multi-Section Edition)
 * Activated via ?dev=1 or Ctrl+Shift+D.
 */

export function initDevTools() {
  if (document.getElementById('dev-pill-bar')) return;

  const root = document.documentElement;
  const bar = document.createElement('div');
  bar.id = 'dev-pill-bar';
  bar.innerHTML = `
    <button class="dev-pill-btn" id="dev-btn-config" type="button">⚙ Config</button>
    <button class="dev-pill-btn" id="dev-btn-inspect" type="button">🎯 Inspect Element</button>
    <button class="dev-pill-btn" id="dev-btn-edit" type="button">✏ Edit Text</button>
    <button class="dev-pill-btn" id="dev-btn-order" type="button">🎬 Order</button>
    <button class="dev-pill-btn" id="dev-btn-assets" type="button">📁 Connect assets/ Folder</button>
    <button class="dev-pill-btn" id="dev-btn-asset-map" type="button" style="display:none;background:#e37400;">📋 Asset Map (0)</button>
    <span id="dev-edit-count" style="display:none;background:#188038;padding:2px 8px;border-radius:999px;font-size:11px;">0 edits</span>
    <button class="dev-pill-btn" id="dev-btn-close" type="button" title="Hide Dev Bar">✕</button>
  `;
  document.body.appendChild(bar);

  window.addEventListener('dev-tools:toggle', () => {
    bar.style.display = bar.style.display === 'none' ? 'flex' : 'none';
  });
  bar.querySelector('#dev-btn-close').addEventListener('click', () => {
    bar.style.display = 'none';
  });

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }

  // =========================================================================
  // 1. CONFIG EDITOR DRAWER (4-Tier Typography + Spacing)
  // =========================================================================
  const drawer = document.createElement('div');
  drawer.className = 'dev-drawer';
  drawer.style.display = 'none';
  drawer.innerHTML = `
    <h4>Master Config (css/config.css)</h4>
    <div class="dev-row"><label><span>Top/Bottom Padding (rem)</span><span id="dv-padv">7.0</span></label><input type="range" id="dc-padv" min="2" max="9" step="0.2" value="7.0" /></div>
    <div class="dev-row"><label><span>Left/Right Padding (rem)</span><span id="dv-padx">9.25</span></label><input type="range" id="dc-padx" min="2" max="12" step="0.25" value="9.25" /></div>
    <div class="dev-row"><label><span>Header-Body Gap (rem)</span><span id="dv-hgap">2.3</span></label><input type="range" id="dc-hgap" min="0.8" max="4.5" step="0.1" value="2.3" /></div>
    <div class="dev-row"><label><span>Title Size</span><span id="dv-fstitle">2.75rem (44px)</span></label><input type="range" id="dc-fstitle" min="1.4" max="3.8" step="0.05" value="2.75" /></div>
    <div class="dev-row"><label><span>Subtitle Size</span><span id="dv-fssub">2.00rem (32px)</span></label><input type="range" id="dc-fssub" min="0.9" max="2.4" step="0.05" value="2.00" /></div>
    <div class="dev-row"><label><span>Main Text Size</span><span id="dv-fsmain">1.51rem (24px)</span></label><input type="range" id="dc-fsmain" min="0.85" max="2.0" step="0.02" value="1.51" /></div>
    <div class="dev-row"><label><span>Notes / Hints Size</span><span id="dv-fsnotes">1.50rem (24px)</span></label><input type="range" id="dc-fsnotes" min="0.7" max="2.5" step="0.02" value="1.5" /></div>
    <div class="dev-row"><label><span>Sim / Interactive Text</span><span id="dv-fssim">1.45rem (23px)</span></label><input type="range" id="dc-fssim" min="0.7" max="2.2" step="0.02" value="1.45" /></div>
    <div class="dev-row"><label><span>SVG Diagram Text</span><span id="dv-fssvg">16px</span></label><input type="range" id="dc-fssvg" min="10" max="28" step="1" value="16" /></div>
    <div class="dev-row"><label><span>Equation Scale</span><span id="dv-eqscale">1.50</span></label><input type="range" id="dc-eqscale" min="1.0" max="2.2" step="0.05" value="1.5" /></div>
    <div class="dev-row"><label><span>Arrow Thickness (px)</span><span id="dv-arrw">4.0</span></label><input type="range" id="dc-arrw" min="2" max="8" step="0.5" value="4" /></div>
    <div class="dev-row"><label><span>Arrow Length Scale</span><span id="dv-arrs">1.25</span></label><input type="range" id="dc-arrs" min="0.8" max="2.2" step="0.05" value="1.25" /></div>
    <div class="dev-row"><label><span>Card Radius (px)</span><span id="dv-rad">15</span></label><input type="range" id="dc-rad" min="0" max="24" step="1" value="15" /></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
      <div class="dev-row"><label>Primary Accent</label><input type="color" id="dc-blue" value="#1a73e8" /></div>
      <div class="dev-row"><label>Green Accent</label><input type="color" id="dc-green" value="#188038" /></div>
      <div class="dev-row"><label>Amber Accent</label><input type="color" id="dc-amber" value="#e37400" /></div>
      <div class="dev-row"><label>Surface Tint</label><input type="color" id="dc-surf" value="#f8f9fa" /></div>
    </div>
    <div class="dev-actions">
      <button class="btn btn-primary" id="dc-copy" type="button">Copy config.css</button>
      <button class="btn" id="dc-reset" type="button">Reset Defaults</button>
    </div>
  `;
  document.body.appendChild(drawer);

  const btnConfig = bar.querySelector('#dev-btn-config');
  btnConfig.addEventListener('click', () => {
    const open = drawer.style.display === 'none';
    drawer.style.display = open ? 'flex' : 'none';
    btnConfig.classList.toggle('active', open);
  });

  const bindings = [
    ['dc-padv', 'dv-padv', (v) => {
      root.style.setProperty('--slide-pad-top', `${v}rem`);
      root.style.setProperty('--slide-pad-bottom', `${(parseFloat(v) + 1.2).toFixed(1)}rem`);
    }],
    ['dc-padx', 'dv-padx', (v) => root.style.setProperty('--slide-pad-x', `${v}rem`)],
    ['dc-hgap', 'dv-hgap', (v) => root.style.setProperty('--header-body-gap', `${v}rem`)],
    ['dc-fstitle', 'dv-fstitle', (v) => root.style.setProperty('--fs-title', `${v}rem`), true],
    ['dc-fssub', 'dv-fssub', (v) => root.style.setProperty('--fs-subtitle', `${v}rem`), true],
    ['dc-fsmain', 'dv-fsmain', (v) => root.style.setProperty('--fs-main', `${v}rem`), true],
    ['dc-fsnotes', 'dv-fsnotes', (v) => root.style.setProperty('--fs-notes', `${v}rem`), true],
    ['dc-fssim', 'dv-fssim', (v) => root.style.setProperty('--fs-sim', `${v}rem`), true],
    ['dc-fssvg', 'dv-fssvg', (v) => { root.style.setProperty('--fs-svg', `${v}px`); drawer.querySelector('#dv-fssvg').textContent = `${v}px`; }],
    ['dc-eqscale', 'dv-eqscale', (v) => root.style.setProperty('--eq-scale', v)],
    ['dc-arrw', 'dv-arrw', (v) => root.style.setProperty('--arrow-width', v)],
    ['dc-arrs', 'dv-arrs', (v) => root.style.setProperty('--arrow-scale', v)],
    ['dc-rad', 'dv-rad', (v) => root.style.setProperty('--card-radius', `${v}px`)],
    ['dc-blue', null, (v) => root.style.setProperty('--accent-primary', v)],
    ['dc-green', null, (v) => root.style.setProperty('--accent-green', v)],
    ['dc-amber', null, (v) => root.style.setProperty('--accent-amber', v)],
    ['dc-surf', null, (v) => root.style.setProperty('--bg-surface', v)]
  ];

  bindings.forEach(([inId, outId, apply, isFont]) => {
    const el = drawer.querySelector(`#${inId}`);
    el.addEventListener('input', () => {
      if (outId) {
        drawer.querySelector(`#${outId}`).textContent = isFont
          ? `${parseFloat(el.value).toFixed(2)}rem (${Math.round(parseFloat(el.value) * 16)}px)`
          : el.value;
      }
      apply(el.value);
    });
  });

  drawer.querySelector('#dc-reset').addEventListener('click', () => {
    [
      '--slide-pad-top', '--slide-pad-bottom', '--slide-pad-x',
      '--header-body-gap', '--fs-title', '--fs-subtitle', '--fs-main', '--fs-notes', '--fs-sim', '--fs-svg',
      '--eq-scale', '--arrow-width', '--arrow-scale', '--card-radius', '--accent-primary', '--accent-green',
      '--accent-amber', '--bg-surface'
    ].forEach((prop) => root.style.removeProperty(prop));
  });

  drawer.querySelector('#dc-copy').addEventListener('click', async () => {
    const cs = getComputedStyle(root);
    const props = [
      '--bg-slide', '--bg-surface', '--accent-primary', '--accent-green',
      '--accent-amber', '--slide-pad-top', '--slide-pad-bottom', '--slide-pad-x',
      '--header-body-gap', '--fs-title', '--fs-subtitle', '--fs-main', '--fs-notes', '--fs-sim', '--fs-svg',
      '--eq-scale', '--arrow-width', '--arrow-scale', '--card-radius'
    ];
    const cssText = `:root {\n${props.map((p) => `  ${p}: ${cs.getPropertyValue(p).trim()};`).join('\n')}\n}`;
    await copyText(cssText);
    const btn = drawer.querySelector('#dc-copy');
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy config.css'; }, 1400);
  });

  // =========================================================================
  // 2. ELEMENT INSPECTOR
  // =========================================================================
  let inspectActive = false;
  let hoveredEl = null;
  const tooltip = document.createElement('div');
  tooltip.id = 'dev-inspect-tooltip';
  tooltip.style.display = 'none';
  document.body.appendChild(tooltip);

  const popover = document.createElement('div');
  popover.id = 'dev-inspect-popover';
  popover.style.display = 'none';
  document.body.appendChild(popover);

  const btnInspect = bar.querySelector('#dev-btn-inspect');
  btnInspect.addEventListener('click', () => {
    inspectActive = !inspectActive;
    btnInspect.classList.toggle('active', inspectActive);
    if (!inspectActive) {
      if (hoveredEl) hoveredEl.classList.remove('dev-inspect-hover');
      tooltip.style.display = 'none';
      popover.style.display = 'none';
    }
  });

  document.addEventListener('mousemove', (e) => {
    if (!inspectActive) return;
    const activeSlide = document.querySelector('.slide.active');
    if (!activeSlide || !activeSlide.contains(e.target) || e.target === activeSlide) {
      if (hoveredEl) hoveredEl.classList.remove('dev-inspect-hover');
      tooltip.style.display = 'none';
      return;
    }
    if (hoveredEl && hoveredEl !== e.target) hoveredEl.classList.remove('dev-inspect-hover');
    hoveredEl = e.target;
    hoveredEl.classList.add('dev-inspect-hover');
    const idStr = hoveredEl.id ? `#${hoveredEl.id}` : '(no id)';
    tooltip.textContent = `${idStr} <${hoveredEl.tagName.toLowerCase()}>`;
    tooltip.style.left = `${e.clientX + 12}px`;
    tooltip.style.top = `${e.clientY + 12}px`;
    tooltip.style.display = 'block';
  });

  document.addEventListener('click', (e) => {
    if (!inspectActive) return;
    const activeSlide = document.querySelector('.slide.active');
    if (!activeSlide || !activeSlide.contains(e.target) || popover.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();

    const target = e.target;
    const allSlides = Array.from(document.querySelectorAll('.slide'));
    const globalNum = allSlides.indexOf(activeSlide) + 1;
    const secName = activeSlide.dataset.section || 'section1';
    const idLabel = target.id ? `#${target.id}` : '(no id)';
    const rawClass = (target.getAttribute('class') || '').replace('dev-inspect-hover', '').trim();
    const tagStr = `<${target.tagName.toLowerCase()}${rawClass ? ` class="${rawClass}"` : ''}>`;
    const preview = (target.innerText || target.textContent || '').trim().slice(0, 140).replace(/\s+/g, ' ');

    popover.innerHTML = `
      <div style="font-weight:700;color:#1a73e8;">File: sections/${secName}.html • Target: ${idLabel} • Slide ${globalNum}</div>
      <div class="mono" style="font-size:11px;color:#5f6368;">${tagStr}</div>
      <textarea id="dev-inspect-comment" placeholder="Describe the change you want..."></textarea>
      <div style="display:flex;gap:6px;justify-content:flex-end;">
        <button class="btn" id="dev-inspect-close" type="button">Close</button>
        <button class="btn btn-primary" id="dev-inspect-copy" type="button">Copy for Agent Chat</button>
      </div>
    `;
    popover.style.left = `${Math.min(window.innerWidth - 330, e.clientX + 10)}px`;
    popover.style.top = `${Math.min(window.innerHeight - 220, e.clientY + 10)}px`;
    popover.style.display = 'flex';

    popover.querySelector('#dev-inspect-close').addEventListener('click', () => { popover.style.display = 'none'; });
    popover.querySelector('#dev-inspect-copy').addEventListener('click', async () => {
      const comment = popover.querySelector('#dev-inspect-comment').value.trim() || '(no comment)';
      const snippet = `[File: sections/${secName}.html | Target: ${idLabel} | Slide ${globalNum} | ${tagStr}]\nCurrent text: "${preview}"\nChange requested: ${comment}`;
      await copyText(snippet);
      popover.querySelector('#dev-inspect-copy').textContent = 'Copied!';
      setTimeout(() => { popover.style.display = 'none'; }, 900);
    });
  }, true);

  // =========================================================================
  // 3. INLINE HTML EDITING & CLEAN SECTION SAVE
  // =========================================================================
  let editActive = false;
  const originals = new Map();
  const edits = new Map();

  const editDrawer = document.createElement('div');
  editDrawer.className = 'dev-drawer';
  editDrawer.style.display = 'none';
  editDrawer.innerHTML = `
    <h4>Inline Text Editor</h4>
    <p style="font-size:12px;color:#5f6368;">Click any text on the active slide to edit directly, then save the active section HTML.</p>
    <div class="dev-actions">
      <button class="btn" id="de-copy-patch" type="button">Copy Edits Patch</button>
      <button class="btn btn-primary" id="de-save-sec" type="button">Save Current Section</button>
    </div>
  `;
  document.body.appendChild(editDrawer);

  const btnEdit = bar.querySelector('#dev-btn-edit');
  const badgeCount = bar.querySelector('#dev-edit-count');

  function setEditable(enabled) {
    const selector = [
      '.slide h1', '.slide h2', '.slide h3', '.slide p', '.slide li',
      '.slide .eyebrow', '.slide .eq-annotation', '.slide .badge',
      '.slide .slide-subtitle', '.slide #sec1-s01-presenter', '.slide #sec1-s02-role',
      '.slide .img-placeholder', '.slide .section-numeral'
    ].join(', ');

    document.querySelectorAll(selector).forEach((el) => {
      if (el.closest('.katex') || el.querySelector('.katex-display')) return;
      if (enabled) {
        if (el.id && !originals.has(el.id)) originals.set(el.id, el.innerHTML);
        el.setAttribute('contenteditable', 'true');
      } else {
        el.removeAttribute('contenteditable');
      }
    });
  }

  document.addEventListener('input', (e) => {
    if (!editActive) return;
    const el = e.target.closest ? e.target.closest('[contenteditable="true"]') : e.target;
    if (el && el.id && originals.has(el.id)) {
      if (el.innerHTML !== originals.get(el.id)) edits.set(el.id, el.innerHTML);
      else edits.delete(el.id);
      badgeCount.textContent = `${edits.size} edit${edits.size === 1 ? '' : 's'}`;
    }
  });

  btnEdit.addEventListener('click', () => {
    editActive = !editActive;
    btnEdit.classList.toggle('active', editActive);
    editDrawer.style.display = editActive ? 'flex' : 'none';
    badgeCount.style.display = editActive ? 'inline-block' : 'none';
    setEditable(editActive);
  });

  editDrawer.querySelector('#de-copy-patch').addEventListener('click', async () => {
    const patch = Array.from(edits.entries()).map(([id, html]) => ({ id, html }));
    await copyText(JSON.stringify(patch, null, 2));
    const btn = editDrawer.querySelector('#de-copy-patch');
    btn.textContent = 'Patch Copied!';
    setTimeout(() => { btn.textContent = 'Copy Edits Patch'; }, 1400);
  });

  editDrawer.querySelector('#de-save-sec').addEventListener('click', async () => {
    const activeSlide = document.querySelector('.slide.active');
    const secName = activeSlide ? (activeSlide.dataset.section || 'section1') : 'section1';
    const secSlides = Array.from(document.querySelectorAll(`.slide[data-section="${secName}"]`));

    const cleaned = secSlides.map((s) => {
      const clone = s.cloneNode(true);
      clone.classList.remove('active');
      clone.querySelectorAll('.fragment.visible').forEach((f) => f.classList.remove('visible'));
      clone.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
      clone.querySelectorAll('.dev-inspect-hover, .dev-asset-dropzone, .dev-drop-active').forEach((n) => {
        n.classList.remove('dev-inspect-hover', 'dev-asset-dropzone', 'dev-drop-active');
      });
      clone.querySelectorAll('.dev-asset-overlay').forEach((n) => n.remove());
      clone.querySelectorAll('img[data-final-src]').forEach((img) => {
        img.setAttribute('src', img.getAttribute('data-final-src'));
        img.removeAttribute('data-final-src');
      });
      // Strip dynamically mounted sim canvases/markup while preserving inner fragment shells
      clone.querySelectorAll('[id*="-sim-slide-"]').forEach((host) => {
        const innerShells = host.querySelectorAll(':scope > .fragment[id]');
        if (innerShells.length > 0) {
          innerShells.forEach((sh) => { sh.innerHTML = ''; });
        } else {
          host.innerHTML = '';
        }
      });
      return clone.outerHTML;
    });

    const outHtml = cleaned.join('\n\n') + '\n';
    const fileName = `${secName}.html`;

    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: fileName,
          types: [{ description: 'HTML Fragment', accept: { 'text/html': ['.html'] } }]
        });
        const writable = await handle.createWritable();
        await writable.write(outHtml);
        await writable.close();
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    const blob = new Blob([outHtml], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // =========================================================================
  // 4. DRAG-AND-DROP / CLICK-TO-ADD IMAGE MANAGER
  // =========================================================================
  let assetsDirHandle = null;
  const assetMappings = [];
  const btnAssets = bar.querySelector('#dev-btn-assets');
  const btnAssetMap = bar.querySelector('#dev-btn-asset-map');

  btnAssets.addEventListener('click', async () => {
    if (!window.showDirectoryPicker) {
      alert('File System Access API not supported. Dropped files will auto-download.');
      return;
    }
    try {
      assetsDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
      btnAssets.textContent = `📁 ${assetsDirHandle.name}/ Connected`;
      btnAssets.classList.add('active');
    } catch (err) {
      if (err.name !== 'AbortError') console.error(err);
    }
  });

  btnAssetMap.addEventListener('click', async () => {
    await copyText(assetMappings.join('\n'));
    const prev = btnAssetMap.textContent;
    btnAssetMap.textContent = '📋 Copied Mapping!';
    setTimeout(() => { btnAssetMap.textContent = prev; }, 1400);
  });

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.id = 'dev-asset-file-input';
  fileInput.accept = 'image/png,image/jpeg,image/webp,image/gif,image/*';
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);

  let activeAssetBox = null;

  async function processAssetFile(box, file) {
    if (!file || !file.type.startsWith('image/')) return;
    const baseName = box.dataset.assetName;
    const extMatch = file.name.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'png';
    const newName = `${baseName}.${ext}`;
    const finalPath = `./assets/${newName}`;

    let img = box.querySelector('img');
    if (!img) {
      img = document.createElement('img');
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;';
      box.prepend(img);
    }
    const blobUrl = URL.createObjectURL(file);
    img.onload = null;
    img.src = blobUrl;
    img.style.display = 'block';
    img.dataset.finalSrc = finalPath;

    Array.from(box.children).forEach((ch) => {
      if (ch !== img && !ch.classList.contains('dev-asset-overlay')) ch.style.display = 'none';
    });

    edits.set(`asset:${baseName}`, finalPath);
    badgeCount.style.display = 'inline-block';
    badgeCount.textContent = `${edits.size} edit${edits.size === 1 ? '' : 's'}`;

    if (assetsDirHandle) {
      try {
        const fh = await assetsDirHandle.getFileHandle(newName, { create: true });
        const writable = await fh.createWritable();
        await writable.write(file);
        await writable.close();
        return;
      } catch (err) {
        console.error('Failed writing to connected folder:', err);
      }
    }

    const dl = document.createElement('a');
    dl.href = blobUrl;
    dl.download = newName;
    dl.click();
    assetMappings.push(`${file.name} -> ${finalPath}`);
    btnAssetMap.style.display = 'inline-block';
    btnAssetMap.textContent = `📋 Asset Map (${assetMappings.length})`;
  }

  fileInput.addEventListener('change', () => {
    if (activeAssetBox && fileInput.files[0]) processAssetFile(activeAssetBox, fileInput.files[0]);
    fileInput.value = '';
  });

  document.querySelectorAll('[data-asset-name]').forEach((box) => {
    box.classList.add('dev-asset-dropzone');
    const overlay = document.createElement('div');
    overlay.className = 'dev-asset-overlay';
    overlay.innerHTML = `
      <button type="button" class="dev-asset-btn" data-act="fit">Fit: Cover</button>
      <button type="button" class="dev-asset-btn" data-act="replace">Replace</button>
    `;
    box.appendChild(overlay);

    const fitBtn = overlay.querySelector('[data-act="fit"]');
    fitBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const img = box.querySelector('img');
      if (!img) return;
      const isContain = img.style.objectFit === 'contain';
      img.style.objectFit = isContain ? 'cover' : 'contain';
      fitBtn.textContent = isContain ? 'Fit: Cover' : 'Fit: Contain';
    });

    overlay.querySelector('[data-act="replace"]').addEventListener('click', (e) => {
      e.stopPropagation();
      activeAssetBox = box;
      fileInput.click();
    });

    box.addEventListener('click', (e) => {
      if (inspectActive || editActive || e.target.closest('.dev-asset-overlay')) return;
      activeAssetBox = box;
      fileInput.click();
    });
    box.addEventListener('dragenter', (e) => { e.preventDefault(); box.classList.add('dev-drop-active'); });
    box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('dev-drop-active'); });
    box.addEventListener('dragleave', () => { box.classList.remove('dev-drop-active'); });
    box.addEventListener('drop', (e) => {
      e.preventDefault();
      box.classList.remove('dev-drop-active');
      if (e.dataTransfer && e.dataTransfer.files[0]) processAssetFile(box, e.dataTransfer.files[0]);
    });
  });

  // =========================================================================
  // 5. ANIMATION ORDER EDITOR
  // =========================================================================
  const orderDrawer = document.createElement('div');
  orderDrawer.className = 'dev-drawer';
  orderDrawer.style.display = 'none';
  document.body.appendChild(orderDrawer);

  const btnOrder = bar.querySelector('#dev-btn-order');
  let orderOpen = false;
  let pickOrderTarget = false;

  function renderOrderList() {
    const activeSlide = document.querySelector('.slide.active');
    if (!activeSlide) return;
    const allSlides = Array.from(document.querySelectorAll('.slide'));
    const globalNum = allSlides.indexOf(activeSlide) + 1;
    const frags = Array.from(activeSlide.querySelectorAll('.fragment')).sort(
      (a, b) => parseInt(a.dataset.order || '999', 10) - parseInt(b.dataset.order || '999', 10)
    );

    orderDrawer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h4>Animation Order • Slide ${globalNum}</h4>
        <button class="btn ${pickOrderTarget ? 'btn-primary' : ''}" id="do-add-btn" type="button" style="padding:3px 8px;font-size:11px;">
          ${pickOrderTarget ? 'Click Element...' : '+ Add Element'}
        </button>
      </div>
      <div id="do-list" style="display:flex;flex-direction:column;gap:6px;max-height:280px;overflow-y:auto;">
        ${frags.length === 0 ? '<div style="color:#5f6368;font-size:12px;">No fragments on this slide.</div>' : ''}
      </div>
      <div class="dev-actions">
        <button class="btn" id="do-show-all" type="button">Show All</button>
        <button class="btn" id="do-hide-all" type="button">Reset Hidden</button>
        <button class="btn btn-primary" id="do-copy-order" type="button">Copy Order</button>
      </div>
    `;

    const listEl = orderDrawer.querySelector('#do-list');
    frags.forEach((frag, idx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:5px;background:#f8f9fa;border:1px solid #dadce0;border-radius:6px;padding:5px 7px;';
      const idStr = frag.id ? `#${frag.id}` : `<${frag.tagName.toLowerCase()}>`;
      const preview = (frag.innerText || '').trim().slice(0, 24).replace(/\s+/g, ' ');
      const ordVal = frag.dataset.order || String(idx + 1);

      row.innerHTML = `
        <input type="number" min="1" max="99" value="${ordVal}" style="width:42px;padding:2px 4px;border:1px solid #dadce0;border-radius:4px;font-family:'Roboto Mono',monospace;font-size:11px;" />
        <div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;">
          <strong style="color:#1a73e8;">${idStr}</strong> <span style="color:#5f6368;">${preview}</span>
        </div>
        <button type="button" class="btn" data-act="rm" style="padding:2px 6px;font-size:11px;color:#d93025;">✕</button>
      `;

      row.querySelector('input').addEventListener('change', (ev) => {
        frag.dataset.order = ev.target.value;
        edits.set(`order:${globalNum}`, 'updated');
        badgeCount.style.display = 'inline-block';
        badgeCount.textContent = `${edits.size} edit${edits.size === 1 ? '' : 's'}`;
        window.dispatchEvent(new CustomEvent('deck:refresh-hud'));
        renderOrderList();
      });

      row.querySelector('[data-act="rm"]').addEventListener('click', () => {
        frag.classList.remove('fragment', 'visible');
        frag.removeAttribute('data-order');
        edits.set(`order:${globalNum}`, 'updated');
        badgeCount.style.display = 'inline-block';
        badgeCount.textContent = `${edits.size} edit${edits.size === 1 ? '' : 's'}`;
        window.dispatchEvent(new CustomEvent('deck:refresh-hud'));
        renderOrderList();
      });

      listEl.appendChild(row);
    });

    orderDrawer.querySelector('#do-add-btn').addEventListener('click', () => {
      pickOrderTarget = !pickOrderTarget;
      renderOrderList();
    });
    orderDrawer.querySelector('#do-show-all').addEventListener('click', () => {
      frags.forEach((f) => f.classList.add('visible'));
      window.dispatchEvent(new CustomEvent('deck:refresh-hud'));
    });
    orderDrawer.querySelector('#do-hide-all').addEventListener('click', () => {
      frags.forEach((f) => f.classList.remove('visible'));
      window.dispatchEvent(new CustomEvent('deck:refresh-hud'));
    });
    orderDrawer.querySelector('#do-copy-order').addEventListener('click', async () => {
      const summary = frags.map((f) => `${f.dataset.order}: ${f.id ? '#' + f.id : f.tagName.toLowerCase()}`).join('\n');
      await copyText(`Slide ${globalNum} Animation Order:\n${summary}`);
      const b = orderDrawer.querySelector('#do-copy-order');
      b.textContent = 'Copied!';
      setTimeout(() => { b.textContent = 'Copy Order'; }, 1200);
    });
  }

  btnOrder.addEventListener('click', () => {
    orderOpen = !orderOpen;
    btnOrder.classList.toggle('active', orderOpen);
    orderDrawer.style.display = orderOpen ? 'flex' : 'none';
    if (orderOpen) renderOrderList();
    else pickOrderTarget = false;
  });

  document.addEventListener('click', (e) => {
    if (!pickOrderTarget) return;
    const activeSlide = document.querySelector('.slide.active');
    if (!activeSlide || !activeSlide.contains(e.target) || e.target === activeSlide || orderDrawer.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();

    const target = e.target;
    const existing = activeSlide.querySelectorAll('.fragment');
    const maxOrd = Array.from(existing).reduce((m, el) => Math.max(m, parseInt(el.dataset.order || '0', 10)), 0);
    target.classList.add('fragment', 'visible');
    target.dataset.order = String(maxOrd + 1);
    pickOrderTarget = false;

    const allSlides = Array.from(document.querySelectorAll('.slide'));
    const globalNum = allSlides.indexOf(activeSlide) + 1;
    edits.set(`order:${globalNum}`, 'updated');
    badgeCount.style.display = 'inline-block';
    badgeCount.textContent = `${edits.size} edit${edits.size === 1 ? '' : 's'}`;
    window.dispatchEvent(new CustomEvent('deck:refresh-hud'));
    renderOrderList();
  }, true);

  window.addEventListener('deck:slide-changed', () => {
    if (orderOpen) renderOrderList();
  });
}
