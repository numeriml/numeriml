/**
 * Auth-Ready Gatekeeper Boundary
 * ------------------------------
 * This is the ONLY script loaded directly by index.html.
 * When Neon/Supabase Auth is added later, replace authorizeSession()
 * and point loadModule() to your authenticated /api/sim/[name] endpoint.
 */

export async function authorizeSession() {
  // TODO: Plug in Neon/Supabase JWT check here
  return { authorized: true, token: null };
}

export async function loadModule(path) {
  // TODO: When auth-gated, fetch via authenticated endpoint or attach Bearer token
  return import(path);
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

async function bootstrap() {
  const session = await authorizeSession();
  if (!session || !session.authorized) {
    document.body.innerHTML =
      '<div style="display:grid;place-items:center;height:100dvh;color:#202124;font-family:sans-serif;"><h2>Session Unauthorized. Please sign in to access workshop modules.</h2></div>';
    return;
  }

  const { initDeck } = await loadModule('./deck-controller.js');
  initDeck({ loadModule });

  // Dev tools only load when ?dev=1 or Ctrl+Shift+D
  if (new URLSearchParams(window.location.search).get('dev') === '1') {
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
