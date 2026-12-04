/**
 * Deck Controller
 * Continuous multi-section navigation, #section-select + #slide-jump dropdowns,
 * URL hash persistence (#slide=N), strict data-order fragments, and lazy sim mounting.
 */

export function initDeck({ loadModule, manifest = [] }) {
  const slides = Array.from(document.querySelectorAll('.slide'));
  const total = slides.length;
  const counterEl = document.getElementById('slide-counter');
  const sectionSelect = document.getElementById('section-select');
  const jumpSelect = document.getElementById('slide-jump');
  const progressEl = document.getElementById('progress-fill');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');

  let currentIndex = 0;
  let activeSim = null;
  let touchStartX = 0;

  // Populate #section-select with slide ranges (e.g., Slides 1–14)
  if (sectionSelect && total > 0) {
    sectionSelect.innerHTML = '';
    manifest.forEach((sec) => {
      const indices = [];
      slides.forEach((s, i) => {
        if (s.dataset.section === sec.id) indices.push(i);
      });
      if (indices.length === 0) return;
      const start = indices[0];
      const end = indices[indices.length - 1];
      const opt = document.createElement('option');
      opt.value = sec.id;
      opt.dataset.startIndex = String(start);
      opt.textContent = `${sec.label} (Slides ${start + 1}–${end + 1})`;
      sectionSelect.appendChild(opt);
    });

    sectionSelect.addEventListener('change', () => {
      const selectedOpt = sectionSelect.options[sectionSelect.selectedIndex];
      if (selectedOpt && selectedOpt.dataset.startIndex !== undefined) {
        goToSlide(parseInt(selectedOpt.dataset.startIndex, 10), false);
      }
      sectionSelect.blur();
    });
  }

  // Populate #slide-jump grouped by loaded sections
  if (jumpSelect && total > 0) {
    jumpSelect.innerHTML = '';
    const secMap = new Map(manifest.map((m) => [m.id, m.label]));
    let lastSec = null;
    let group = null;

    slides.forEach((s, idx) => {
      const secId = s.dataset.section || 'section1';
      if (secId !== lastSec) {
        lastSec = secId;
        group = document.createElement('optgroup');
        group.label = secMap.get(secId) || secId;
        jumpSelect.appendChild(group);
      }
      const num = String(idx + 1).padStart(2, '0');
      const heading = s.querySelector('h1, h2');
      const label = heading ? heading.textContent.trim().slice(0, 30) : `Slide ${num}`;
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${num} • ${label}`;
      (group || jumpSelect).appendChild(opt);
    });

    jumpSelect.addEventListener('change', () => {
      goToSlide(parseInt(jumpSelect.value, 10), false);
      jumpSelect.blur();
    });
  }

  function getFragments(slideEl) {
    const frags = Array.from(slideEl.querySelectorAll('.fragment'));
    return frags.sort((a, b) => {
      const oa = parseInt(a.dataset.order || '999', 10);
      const ob = parseInt(b.dataset.order || '999', 10);
      return oa - ob;
    });
  }

  function updateHUD() {
    if (total === 0) return;
    const slideEl = slides[currentIndex];
    const frags = getFragments(slideEl);
    const visibleCount = frags.filter((f) => f.classList.contains('visible')).length;
    const secId = slideEl.dataset.section || 'section1';
    const secLabel = secId.replace('section', 'Section 0');

    if (sectionSelect) sectionSelect.value = secId;
    if (jumpSelect) jumpSelect.value = String(currentIndex);

    if (frags.length > 0) {
      counterEl.textContent = `Slide ${currentIndex + 1} / ${total} • ${secLabel} • Step ${visibleCount} / ${frags.length}`;
    } else {
      counterEl.textContent = `Slide ${currentIndex + 1} / ${total} • ${secLabel}`;
    }

    progressEl.style.width = `${((currentIndex + 1) / total) * 100}%`;
    prevBtn.disabled = currentIndex === 0 && visibleCount === 0;
    nextBtn.disabled = currentIndex === total - 1 && visibleCount === frags.length;
  }

  async function mountSlideSim(slideEl) {
    if (activeSim && typeof activeSim.unmount === 'function') {
      activeSim.unmount();
      activeSim = null;
    }

    const simPath = slideEl.dataset.sim;
    const containerEl = slideEl.querySelector('[id*="-sim-slide-"]');
    if (!simPath || !containerEl) return;

    try {
      const mod = await loadModule(simPath);
      if (slides[currentIndex] !== slideEl) return;
      if (typeof mod.mount === 'function') {
        mod.mount(containerEl);
        activeSim = mod;
      }
    } catch (err) {
      console.error(`Failed to load simulation ${simPath}:`, err);
    }
  }

  function goToSlide(index, showAllFragments = false) {
    if (total === 0) return;
    const target = Math.max(0, Math.min(total - 1, index));
    if (target === currentIndex && activeSim !== null && slides[currentIndex].classList.contains('active')) return;

    slides[currentIndex].classList.remove('active');
    currentIndex = target;
    const targetSlide = slides[currentIndex];
    targetSlide.classList.add('active');

    const frags = getFragments(targetSlide);
    frags.forEach((f) => {
      if (showAllFragments) f.classList.add('visible');
      else f.classList.remove('visible');
    });

    const targetHash = `#slide=${currentIndex + 1}`;
    if (window.location.hash !== targetHash) {
      history.replaceState(null, '', targetHash);
    }

    updateHUD();
    mountSlideSim(targetSlide);
    window.dispatchEvent(new CustomEvent('deck:slide-changed'));
  }

  function stepForward() {
    const frags = getFragments(slides[currentIndex]);
    const nextHidden = frags.find((f) => !f.classList.contains('visible'));
    if (nextHidden) {
      nextHidden.classList.add('visible');
      updateHUD();
      return;
    }
    if (currentIndex < total - 1) {
      goToSlide(currentIndex + 1, false);
    }
  }

  function stepBackward() {
    const frags = getFragments(slides[currentIndex]);
    const visibleFrags = frags.filter((f) => f.classList.contains('visible'));
    if (visibleFrags.length > 0) {
      visibleFrags[visibleFrags.length - 1].classList.remove('visible');
      updateHUD();
      return;
    }
    if (currentIndex > 0) {
      goToSlide(currentIndex - 1, true);
    }
  }

  prevBtn.addEventListener('click', stepBackward);
  nextBtn.addEventListener('click', stepForward);

  window.addEventListener('keydown', (e) => {
    const tag = e.target.tagName;
    if (e.target.isContentEditable || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      stepForward();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepBackward();
    }
  });

  window.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });

  window.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].screenX - touchStartX;
    if (Math.abs(dx) > 50) {
      if (dx < 0) stepForward();
      else stepBackward();
    }
  }, { passive: true });

  window.addEventListener('deck:refresh-hud', updateHUD);

  const hashMatch = window.location.hash.match(/slide=(\d+)/);
  const startIdx = hashMatch ? Math.max(0, Math.min(total - 1, parseInt(hashMatch[1], 10) - 1)) : 0;
  goToSlide(startIdx, false);
}
