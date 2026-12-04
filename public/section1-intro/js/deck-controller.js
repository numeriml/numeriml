/**
 * Deck Controller
 * Handles slide navigation, strict numeric data-order .fragment stepping,
 * touch swipe, progress bar, KaTeX rendering, and lazy simulation mounting.
 */

export function initDeck({ loadModule }) {
  const slides = Array.from(document.querySelectorAll('.slide'));
  const total = slides.length;
  const counterEl = document.getElementById('slide-counter');
  const jumpSelect = document.getElementById('slide-jump');
  const progressEl = document.getElementById('progress-fill');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');

  let currentIndex = 0;
  let activeSim = null;
  let touchStartX = 0;

  const renderMath = () => {
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }
  };
  renderMath();
  window.addEventListener('load', renderMath);

  function getFragments(slideEl) {
    const frags = Array.from(slideEl.querySelectorAll('.fragment'));
    return frags.sort((a, b) => {
      const oa = parseInt(a.dataset.order || '999', 10);
      const ob = parseInt(b.dataset.order || '999', 10);
      return oa - ob;
    });
  }

  // Populate bottom slide & section jump selector
  if (jumpSelect) {
    slides.forEach((s, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const heading = s.querySelector('h1, h2');
      const label = heading ? heading.textContent.trim().slice(0, 34) : `Slide ${num}`;
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${num} • ${label}`;
      jumpSelect.appendChild(opt);
    });
    jumpSelect.addEventListener('change', () => {
      goToSlide(parseInt(jumpSelect.value, 10), false);
      jumpSelect.blur();
    });
  }

  function updateHUD() {
    const slideEl = slides[currentIndex];
    const frags = getFragments(slideEl);
    const visibleCount = frags.filter((f) => f.classList.contains('visible')).length;

    if (jumpSelect) jumpSelect.value = String(currentIndex);

    if (frags.length > 0) {
      counterEl.textContent = `Slide ${currentIndex + 1} / ${total} • Step ${visibleCount} / ${frags.length}`;
    } else {
      counterEl.textContent = `Slide ${currentIndex + 1} / ${total}`;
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
    const slideNum = slideEl.dataset.slide;
    const containerEl = document.getElementById(`sim-slide-${slideNum}`);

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
    const target = Math.max(0, Math.min(total - 1, index));
    if (target === currentIndex && activeSim !== null) return;

    slides[currentIndex].classList.remove('active');
    currentIndex = target;
    const targetSlide = slides[currentIndex];
    targetSlide.classList.add('active');

    const frags = getFragments(targetSlide);
    frags.forEach((f) => {
      if (showAllFragments) f.classList.add('visible');
      else f.classList.remove('visible');
    });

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

  goToSlide(0, false);
}
