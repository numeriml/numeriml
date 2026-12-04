/**
 * Developer & Presenter Authoring Suite
 * Activated via ?dev=1 or Ctrl+Shift+D.
 * 1. Config Editor Drawer (live CSS custom properties + Copy config.css)
 * 2. Element Inspector (hover outline + Copy for Agent Chat)
 * 3. Direct Inline HTML Editing (contenteditable + Copy Edits Patch + Save index.html)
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

  // =========================================================================
  // 1. CONFIG EDITOR DRAWER
  // =========================================================================
  const drawer = document.createElement('div');
  drawer.className = 'dev-drawer';
  drawer.style.display = 'none';
  drawer.innerHTML = `
    <h4>Master Config (config.css)</h4>
    <div class="dev-row">
      <label><span>Top/Bottom Padding (rem)</span><span id="dv-padv">4.2</span></label>
      <input type="range" id="dc-padv" min="2" max="7" step="0.2" value="4.2" />
    </div>
    <div class="dev-row">
      <label><span>Left/Right Padding (rem)</span><span id="dv-padx">5.5</span></label>
      <input type="range" id="dc-padx" min="2" max="10" step="0.25" value="5.5" />
    </div>
    <div class="dev-row">
      <label><span>Header-Body Gap (rem)</span><span id="dv-hgap">2.0</span></label>
      <input type="range" id="dc-hgap" min="0.8" max="4" step="0.1" value="2.0" />
    </div>
    <div class="dev-row">
      <label><span>Title Size</span><span id="dv-fstitle">2.35rem (38px)</span></label>
      <input type="range" id="dc-fstitle" min="1.4" max="3.8" step="0.05" value="2.35" />
    </div>
    <div class="dev-row">
      <label><span>Subtitle Size</span><span id="dv-fssub">1.35rem (22px)</span></label>
      <input type="range" id="dc-fssub" min="0.9" max="2.2" step="0.05" value="1.35" />
    </div>
    <div class="dev-row">
      <label><span>Main Text Size</span><span id="dv-fsmain">1.12rem (18px)</span></label>
      <input type="range" id="dc-fsmain" min="0.85" max="1.8" step="0.02" value="1.12" />
    </div>
    <div class="dev-row">
      <label><span>Notes / Hints Size</span><span id="dv-fsnotes">0.90rem (14px)</span></label>
      <input type="range" id="dc-fsnotes" min="0.7" max="1.4" step="0.02" value="0.90" />
    </div>
    <div class="dev-row">
      <label><span>Equation Scale</span><span id="dv-eqscale">1.50</span></label>
      <input type="range" id="dc-eqscale" min="1.0" max="2.0" step="0.05" value="1.5" />
    </div>
    <div class="dev-row">
      <label><span>Card Radius (px)</span><span id="dv-rad">14</span></label>
      <input type="range" id="dc-rad" min="0" max="24" step="1" value="14" />
    </div>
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
    ['dc-eqscale', 'dv-eqscale', (v) => root.style.setProperty('--eq-scale', v)],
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
      '--header-body-gap', '--fs-title', '--fs-subtitle', '--fs-main', '--fs-notes',
      '--eq-scale', '--card-radius', '--accent-primary', '--accent-green',
      '--accent-amber', '--bg-surface'
    ].forEach((prop) => root.style.removeProperty(prop));
  });

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fallback below
      }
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

  drawer.querySelector('#dc-copy').addEventListener('click', async () => {
    const cs = getComputedStyle(root);
    const props = [
      '--bg-slide', '--bg-surface', '--accent-primary', '--accent-green',
      '--accent-amber', '--slide-pad-top', '--slide-pad-bottom', '--slide-pad-x',
      '--header-body-gap', '--fs-title', '--fs-subtitle', '--fs-main', '--fs-notes',
      '--eq-scale', '--card-radius'
    ];
    const cssText = `:root {\n${props.map((p) => `  ${p}: ${cs.getPropertyValue(p).trim()};`).join('\n')}\n}`;
    await copyText(cssText);
    const btn = drawer.querySelector('#dc-copy');
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy config.css'; }, 1400);
  });

  // =========================================================================
  // 2. ELEMENT INSPECTOR ("Copy for Agent Chat")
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
    const slideNum = activeSlide.dataset.slide || '?';
    const idLabel = target.id ? `#${target.id}` : '(no id)';
    const rawClass = (target.getAttribute('class') || '').replace('dev-inspect-hover', '').trim();
    const tagStr = `<${target.tagName.toLowerCase()}${rawClass ? ` class="${rawClass}"` : ''}>`;
    const preview = (target.innerText || target.textContent || '').trim().slice(0, 140).replace(/\s+/g, ' ');

    popover.innerHTML = `
      <div style="font-weight:700;color:#1a73e8;">Target: ${idLabel} • Slide ${slideNum}</div>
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

    popover.querySelector('#dev-inspect-close').addEventListener('click', () => {
      popover.style.display = 'none';
    });
    popover.querySelector('#dev-inspect-copy').addEventListener('click', async () => {
      const comment = popover.querySelector('#dev-inspect-comment').value.trim() || '(no comment)';
      const snippet = `[Target: ${idLabel} | Slide ${parseInt(slideNum, 10)} | ${tagStr}]\nCurrent text: "${preview}"\nChange requested: ${comment}`;
      await copyText(snippet);
      popover.querySelector('#dev-inspect-copy').textContent = 'Copied!';
      setTimeout(() => { popover.style.display = 'none'; }, 900);
    });
  }, true);

  // =========================================================================
  // 3. DIRECT INLINE HTML EDITING
  // =========================================================================
  let editActive = false;
  const originals = new Map();
  const edits = new Map();

  const editDrawer = document.createElement('div');
  editDrawer.className = 'dev-drawer';
  editDrawer.style.display = 'none';
  editDrawer.innerHTML = `
    <h4>Inline Text Editor</h4>
    <p style="font-size:12px;color:#5f6368;">Click any heading, paragraph, or bullet on the active slide to edit directly.</p>
    <div class="dev-actions">
      <button class="btn" id="de-copy-patch" type="button">Copy Edits Patch</button>
      <button class="btn btn-primary" id="de-save-html" type="button">Save index.html</button>
    </div>
  `;
  document.body.appendChild(editDrawer);

  const btnEdit = bar.querySelector('#dev-btn-edit');
  const badgeCount = bar.querySelector('#dev-edit-count');

  function setEditable(enabled) {
    const selector = [
      '.slide h1', '.slide h2', '.slide h3', '.slide p', '.slide li',
      '.slide .eyebrow', '.slide .eq-annotation', '.slide .badge',
      '.slide .slide-subtitle', '.slide #s01-presenter', '.slide #s02-role',
      '.slide #s14-bridge span', '.slide .img-placeholder',
      '.slide .section-numeral'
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

  editDrawer.querySelector('#de-save-html').addEventListener('click', async () => {
    const clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll('#dev-pill-bar, .dev-drawer, #dev-inspect-tooltip, #dev-inspect-popover, .dev-asset-overlay, #dev-asset-file-input, link[href*="dev-tools.css"]').forEach((n) => n.remove());
    clone.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
    clone.querySelectorAll('.dev-inspect-hover, .dev-asset-dropzone, .dev-drop-active').forEach((n) => {
      n.classList.remove('dev-inspect-hover', 'dev-asset-dropzone', 'dev-drop-active');
    });
    clone.querySelectorAll('img[data-final-src]').forEach((img) => {
      img.setAttribute('src', img.getAttribute('data-final-src'));
      img.removeAttribute('data-final-src');
    });
    const htmlOut = '<!DOCTYPE html>\n' + clone.outerHTML;

    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: 'index.html',
          types: [{ description: 'HTML File', accept: { 'text/html': ['.html'] } }]
        });
        const writable = await handle.createWritable();
        await writable.write(htmlOut);
        await writable.close();
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    const blob = new Blob([htmlOut], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'index.html';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // =========================================================================
  // 4. DRAG-AND-DROP / CLICK-TO-ADD IMAGE MANAGER (Dev Mode Only)
  // =========================================================================
  let assetsDirHandle = null;
  const assetMappings = [];
  const btnAssets = bar.querySelector('#dev-btn-assets');
  const btnAssetMap = bar.querySelector('#dev-btn-asset-map');

  btnAssets.addEventListener('click', async () => {
    if (!window.showDirectoryPicker) {
      alert('File System Access API is not supported in this browser. Dropped files will auto-download with the clean filename instead.');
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
    const text = assetMappings.join('\n');
    await copyText(text);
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

    // Immediate live preview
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

    // Hide fallback text span/div
    Array.from(box.children).forEach((ch) => {
      if (ch !== img && !ch.classList.contains('dev-asset-overlay')) {
        ch.style.display = 'none';
      }
    });

    // Mark in edits tracker so Save index.html / Copy Edits Patch stays synced
    edits.set(`asset:${baseName}`, finalPath);
    badgeCount.style.display = 'inline-block';
    badgeCount.textContent = `${edits.size} edit${edits.size === 1 ? '' : 's'}`;

    // Save directly to connected assets/ folder or fallback download + mapping
    if (assetsDirHandle) {
      try {
        const fh = await assetsDirHandle.getFileHandle(newName, { create: true });
        const writable = await fh.createWritable();
        await writable.write(file);
        await writable.close();
        return;
      } catch (err) {
        console.error('Failed writing to connected folder, falling back to download:', err);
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
    if (activeAssetBox && fileInput.files[0]) {
      processAssetFile(activeAssetBox, fileInput.files[0]);
    }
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
      if (inspectActive || editActive) return;
      if (e.target.closest('.dev-asset-overlay')) return;
      activeAssetBox = box;
      fileInput.click();
    });

    box.addEventListener('dragenter', (e) => {
      e.preventDefault();
      box.classList.add('dev-drop-active');
    });
    box.addEventListener('dragover', (e) => {
      e.preventDefault();
      box.classList.add('dev-drop-active');
    });
    box.addEventListener('dragleave', () => {
      box.classList.remove('dev-drop-active');
    });
    box.addEventListener('drop', (e) => {
      e.preventDefault();
      box.classList.remove('dev-drop-active');
      if (e.dataTransfer && e.dataTransfer.files[0]) {
        processAssetFile(box, e.dataTransfer.files[0]);
      }
    });
  });

  // =========================================================================
  // 5. ANIMATION ORDER EDITOR (Add, Reorder, or Remove .fragment steps)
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
    const slideNum = activeSlide.dataset.slide || '?';
    const frags = Array.from(activeSlide.querySelectorAll('.fragment')).sort(
      (a, b) => parseInt(a.dataset.order || '999', 10) - parseInt(b.dataset.order || '999', 10)
    );

    orderDrawer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h4>Animation Order • Slide ${slideNum}</h4>
        <button class="btn ${pickOrderTarget ? 'btn-primary' : ''}" id="do-add-btn" type="button" style="padding:3px 8px;font-size:11px;">
          ${pickOrderTarget ? 'Click Element...' : '+ Add Element'}
        </button>
      </div>
      <div id="do-list" style="display:flex;flex-direction:column;gap:6px;max-height:280px;overflow-y:auto;">
        ${frags.length === 0 ? '<div style="color:#5f6368;font-size:12px;">No fragments on this slide. Click "+ Add Element" to add one.</div>' : ''}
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
      const preview = (frag.innerText || '').trim().slice(0, 26).replace(/\s+/g, ' ');
      const ordVal = frag.dataset.order || String(idx + 1);

      row.innerHTML = `
        <input type="number" min="1" max="99" value="${ordVal}" style="width:42px;padding:2px 4px;border:1px solid #dadce0;border-radius:4px;font-family:'Roboto Mono',monospace;font-size:11px;" />
        <div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;">
          <strong style="color:#1a73e8;">${idStr}</strong> <span style="color:#5f6368;">${preview}</span>
        </div>
        <button type="button" class="btn" data-act="rm" title="Remove from animation order" style="padding:2px 6px;font-size:11px;color:#d93025;">✕</button>
      `;

      const numIn = row.querySelector('input');
      numIn.addEventListener('change', () => {
        frag.dataset.order = numIn.value;
        edits.set(`order:${slideNum}`, 'updated');
        badgeCount.style.display = 'inline-block';
        badgeCount.textContent = `${edits.size} edit${edits.size === 1 ? '' : 's'}`;
        window.dispatchEvent(new CustomEvent('deck:refresh-hud'));
        renderOrderList();
      });

      row.querySelector('[data-act="rm"]').addEventListener('click', () => {
        frag.classList.remove('fragment', 'visible');
        frag.removeAttribute('data-order');
        edits.set(`order:${slideNum}`, 'updated');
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
      await copyText(`Slide ${slideNum} Animation Order:\n${summary}`);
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

    const slideNum = activeSlide.dataset.slide || '?';
    edits.set(`order:${slideNum}`, 'updated');
    badgeCount.style.display = 'inline-block';
    badgeCount.textContent = `${edits.size} edit${edits.size === 1 ? '' : 's'}`;
    window.dispatchEvent(new CustomEvent('deck:refresh-hud'));
    renderOrderList();
  }, true);

  window.addEventListener('deck:slide-changed', () => {
    if (orderOpen) renderOrderList();
  });
}
