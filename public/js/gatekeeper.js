/**
 * Auth-Ready Gatekeeper Boundary & Declarative Section Registry Loader
 * -------------------------------------------------------------------
 * This is the ONLY executable script loaded directly by index.html.
 */

export async function authorizeSession() {
  const res = await fetch('/api/auth/me');
  if (!res.ok) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login.html?next=${next}`;
    return { authorized: false, token: null };
  }
  const data = await res.json();
  return { authorized: true, user: data.user };
}

export async function loadModule(path) {
  // TODO: When auth-gated, fetch via authenticated endpoint or attach Bearer token
  if (path.startsWith('./labs/') || path.startsWith('../labs/') || path.startsWith('/labs/')) {
    const normalized = path.startsWith('../') ? `./${path.slice(3)}` : path;
    return import(new URL(normalized, window.location.href).href);
  }
  return import(path);
}

function injectSectionCss(href) {
  if (!href) return;
  if (document.querySelector(`link[rel="stylesheet"][data-section-css="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.sectionCss = href;
  document.head.appendChild(link);
}

let devToolsLoaded = false;
async function enableDevTools() {
  if (devToolsLoaded) {
    window.dispatchEvent(new CustomEvent('dev-tools:toggle'));
    return;
  }
  devToolsLoaded = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = './css/dev-tools.css';
  document.head.appendChild(link);

  const { initDevTools } = await loadModule('./dev-tools.js');
  initDevTools();
}

function renderDeckMath(deckEl) {
  if (typeof window.renderMathInElement === 'function') {
    try {
      window.renderMathInElement(deckEl, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    } catch (err) {
      console.error('KaTeX render warning:', err);
    }
  }
}

function showWarningToast(msg) {
  const toast = document.createElement('div');
  toast.style.cssText =
    'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:9999;background:#fce8e6;color:#d93025;border:1px solid #f6aea9;padding:8px 14px;border-radius:8px;font-family:Roboto,sans-serif;font-size:13px;display:flex;align-items:center;gap:10px;box-shadow:0 4px 12px rgba(0,0,0,0.12);';
  toast.innerHTML = `<span>${msg}</span><button type="button" style="border:none;background:none;color:#d93025;font-weight:700;cursor:pointer;">✕</button>`;
  toast.querySelector('button').addEventListener('click', () => toast.remove());
  document.body.appendChild(toast);
}

async function bootstrap() {
  const session = await authorizeSession();
  if (!session || !session.authorized) {
    document.body.innerHTML =
      '<div style="display:grid;place-items:center;height:100dvh;color:#202124;font-family:sans-serif;"><h2>Session Unauthorized. Please sign in to access workshop modules.</h2></div>';
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const courseId = params.get('course') || 'math-modeling-01';
  const exitLink = document.getElementById('exit-hub-link');
  if (exitLink) exitLink.href = `./course-overview.html?course=${encodeURIComponent(courseId)}`;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      window.location.href = `./course-overview.html?course=${encodeURIComponent(courseId)}`;
    }
  });

  let registry = [];
  try {
    const cRes = await fetch(`/api/courses/${encodeURIComponent(courseId)}`);
    if (cRes.ok) {
      const cData = await cRes.json();
      registry = (cData.modules || [])
        .filter((m) => Boolean(m.fragment_path))
        .map((m) => ({
          id: m.id,
          type: m.module_type,
          label: `${m.code_label}: ${m.title}`,
          path: m.fragment_path,
          css: m.css_path || undefined
        }));
    }
  } catch (err) {
    console.warn('Falling back to static #section-registry:', err);
  }

  if (registry.length === 0) {
    try {
      const regEl = document.getElementById('section-registry');
      registry = regEl ? JSON.parse(regEl.textContent) : [];
    } catch (err) {
      console.error('Failed to parse #section-registry:', err);
      showWarningToast('Failed to parse section registry.');
      return;
    }
  }

  const sectionFilter = params.get('section');
  const targets = sectionFilter
    ? registry.filter((s) => s.id === sectionFilter)
    : registry;

  const deckEl = document.getElementById('deck');
  deckEl.innerHTML = '';

  // TODO: Route via authenticated /api/section/ endpoint later
  const results = await Promise.allSettled(
    targets.map(async (sec) => {
      const res = await fetch(sec.path);
      if (!res.ok) throw new Error(`${sec.path} (${res.status})`);
      const html = await res.text();
      return { sec, html };
    })
  );

  const loadedManifest = [];
  results.forEach((result, idx) => {
    const sec = targets[idx];
    if (result.status === 'fulfilled') {
      if (sec.css) injectSectionCss(sec.css);
      const temp = document.createElement('div');
      temp.innerHTML = result.value.html;
      const secSlides = Array.from(temp.querySelectorAll('section.slide'));
      secSlides.forEach((slideEl) => {
        slideEl.dataset.section = sec.id;
        slideEl.classList.remove('active');
        deckEl.appendChild(slideEl);
      });
      loadedManifest.push(sec);
    } else {
      console.error(`Failed to load section "${sec.id}":`, result.reason);
      showWarningToast(`Could not load ${sec.label} (${sec.path})`);
    }
  });

  renderDeckMath(deckEl);
  window.addEventListener('load', () => renderDeckMath(deckEl));

  const { initDeck } = await loadModule('./deck-controller.js');
  initDeck({ loadModule, manifest: loadedManifest });

  const isAdmin = session?.user?.role === 'admin';

  if (isAdmin && params.get('dev') === '1') {
    enableDevTools();
  }

  window.addEventListener('keydown', (e) => {
    if (isAdmin && (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      enableDevTools();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
