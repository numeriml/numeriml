(() => {
  const params = new URLSearchParams(window.location.search);
  const courseId = params.get('course') || 'math-modeling-01';
  const href = `/course-overview.html?course=${encodeURIComponent(courseId)}`;

  const style = document.createElement('style');
  style.textContent = `
    .nml-back-fab {
      position: fixed;
      left: 18px;
      bottom: 18px;
      z-index: 9500;
      display: inline-flex;
      align-items: center;
      gap: 0;
      height: 42px;
      padding: 0 13px;
      border-radius: 999px;
      background: #ffffff;
      color: #1a73e8;
      border: 1.5px solid #aecbfa;
      box-shadow: 0 4px 14px rgba(26, 115, 232, 0.16);
      font-family: 'DM Sans', 'Roboto', sans-serif;
      font-weight: 700;
      font-size: 0.92rem;
      text-decoration: none;
      transition: transform 0.18s ease, box-shadow 0.18s ease, padding 0.18s ease, gap 0.18s ease;
    }
    .nml-back-fab-label {
      max-width: 0;
      overflow: hidden;
      white-space: nowrap;
      opacity: 0;
      transition: max-width 0.22s ease, opacity 0.18s ease;
    }
    .nml-back-fab:hover {
      transform: scale(1.06);
      gap: 0.45rem;
      padding: 0 16px;
      background: #1a73e8;
      color: #ffffff;
      border-color: #1a73e8;
      box-shadow: 0 6px 20px rgba(26, 115, 232, 0.28);
    }
    .nml-back-fab:hover .nml-back-fab-label {
      max-width: 190px;
      opacity: 1;
    }
  `;
  document.head.appendChild(style);

  const a = document.createElement('a');
  a.className = 'nml-back-fab';
  a.href = href;
  a.title = 'Back to Course Page';
  a.innerHTML = `<span style="font-size:1.1rem;line-height:1;">←</span><span class="nml-back-fab-label">Back to Course Page</span>`;
  document.body.appendChild(a);
})();
