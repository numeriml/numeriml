/**
 * Auth-Ready Gatekeeper Boundary & Declarative Section Registry Loader
 * -------------------------------------------------------------------
 * This is the ONLY executable script loaded directly by index.html.
 */

const PASSCODE_SHA256 = 'd92a07a8d211ac259293646d8330240c444e201c179324e559edc90cbc5e127f';
const SESSION_KEY = 'kec_workshop_unlocked';

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function authorizeSession() {
  if (sessionStorage.getItem(SESSION_KEY) === PASSCODE_SHA256) {
    return { authorized: true, token: PASSCODE_SHA256 };
  }

  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:10000;background:#ffffff;display:grid;place-items:center;font-family:"DM Sans","Roboto",sans-serif;padding:1.5rem;';
    overlay.innerHTML = `
      <form id="gk-lock-form" style="width:100%;max-width:380px;background:#f8f9fa;border:1px solid #dadce0;border-radius:16px;padding:1.75rem;display:flex;flex-direction:column;gap:0.9rem;box-shadow:0 8px 24px rgba(0,0,0,0.06);">
        <div style="font-size:0.78rem;font-weight:700;letter-spacing:0.08em;color:#1a73e8;text-transform:uppercase;">KEC Computational Mathematics</div>
        <h2 style="margin:0;font-size:1.45rem;color:#202124;">Enter Workshop Passcode</h2>
        <input id="gk-pass-input" type="password" placeholder="Passcode" autocomplete="current-password" required
          style="padding:0.65rem 0.85rem;border:1px solid #dadce0;border-radius:10px;font-size:1rem;outline:none;background:#ffffff;" />
        <div id="gk-pass-err" style="display:none;color:#d93025;font-size:0.86rem;font-weight:600;">Incorrect passcode. Please try again.</div>
        <button type="submit" style="padding:0.65rem 1rem;border:none;border-radius:10px;background:#1a73e8;color:#ffffff;font-size:1rem;font-weight:700;cursor:pointer;">Unlock Presentation</button>
      </form>
    `;
    document.body.appendChild(overlay);

    const input = overlay.querySelector('#gk-pass-input');
    const errEl = overlay.querySelector('#gk-pass-err');
    input.focus();

    overlay.querySelector('#gk-lock-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const hash = await sha256Hex(input.value);
      if (hash === PASSCODE_SHA256) {
        sessionStorage.setItem(SESSION_KEY, hash);
        overlay.remove();
        resolve({ authorized: true, token: hash });
      } else {
        errEl.style.display = 'block';
        input.value = '';
        input.focus();
      }
    });
  });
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

  let registry = [];
  try {
    const regEl = document.getElementById('section-registry');
    registry = regEl ? JSON.parse(regEl.textContent) : [];
  } catch (err) {
    console.error('Failed to parse #section-registry:', err);
    showWarningToast('Failed to parse section registry.');
    return;
  }

  const params = new URLSearchParams(window.location.search);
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

  if (params.get('dev') === '1') {
    enableDevTools();
  }

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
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
