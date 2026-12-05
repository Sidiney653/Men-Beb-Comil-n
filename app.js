
const progress = document.querySelector('#progressBar');
const sticky = document.querySelector('#stick');
const offer = document.querySelector('#plano-completo');
const offerDate = document.querySelector('#oferta-fecha');
let dateRefresh;
function updateOfferDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  offerDate.textContent = `${day}/${month}/${year}`;
  offerDate.dateTime = `${year}-${month}-${day}`;
  offerDate.hidden = false;

  const midnight = new Date(year, now.getMonth(), now.getDate() + 1);
  clearTimeout(dateRefresh);
  dateRefresh = setTimeout(updateOfferDate, midnight - now);
}
updateOfferDate();
addEventListener('pageshow', updateOfferDate);

function sync() {
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  progress.style.width = Math.min(100, scrollY / max * 100) + '%';

  // Keep the purchase shortcut visible only while the offer card is still ahead.
  const viewportBottom = window.visualViewport
    ? window.visualViewport.height + window.visualViewport.offsetTop
    : innerHeight;
  const showPurchase = scrollY >= 80 && offer.getBoundingClientRect().top >= viewportBottom;
  sticky.hidden = !showPurchase;
  sticky.classList.toggle('show', showPurchase);
}
addEventListener('scroll', sync, {passive:true});
addEventListener('resize', sync);
window.visualViewport?.addEventListener('resize', sync);
addEventListener('pageshow', sync);
sync();
document.querySelectorAll('.faq-question').forEach(button => {
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') === 'true';
    document.querySelectorAll('.faq-question').forEach(other => {
      const active = other === button && !open;
      other.setAttribute('aria-expanded', String(active));
      other.closest('.faq-item').classList.toggle('open', active);
    });
  });
});
document.querySelectorAll('.checklist').forEach(list => list.classList.add('animated'));

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const carousels = document.querySelectorAll('.carousel-wrapper, .fav-janela, .depo-carousel-wrapper');

function prepareCarousel(viewport) {
  const track = viewport.firstElementChild;
  const slides = [...track.children];
  if (slides.length < 2) return;

  const shell = document.createElement('div');
  shell.className = 'rotating-cards';
  viewport.before(shell);
  shell.append(viewport);
  viewport.classList.add('rotating-cards-viewport');
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  if (!viewport.hasAttribute('aria-label')) viewport.setAttribute('aria-label', 'Ideas de recetas');

  slides.forEach((card, position) => { card.dataset.tilt = position % 2 ? 'right' : 'left'; });
  function copySlides() {
    return slides.map(card => {
      const copy = card.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.inert = true;
      return copy;
    });
  }
  const followingSlides = copySlides();
  track.prepend(...copySlides());
  track.append(...followingSlides);

  const centered = !viewport.classList.contains('fav-janela');
  function positionOf(card) {
    return card.offsetLeft - (centered ? (viewport.clientWidth - card.offsetWidth) / 2 : 0);
  }
  viewport.scrollTo({left: positionOf(slides[0]), behavior: 'instant'});

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'rotating-cards-toggle';
  shell.append(toggle);

  let inView = !('IntersectionObserver' in window);
  let paused = reducedMotion.matches;
  let touchedUntil = 0;
  let interacting = false;
  let mouseOver = false;

  function updateToggle() {
    toggle.textContent = paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', paused ? 'Reproducir carrusel' : 'Pausar carrusel');
    toggle.title = toggle.getAttribute('aria-label');
  }
  updateToggle();
  toggle.addEventListener('click', () => {
    paused = !paused;
    updateToggle();
  });
  reducedMotion.addEventListener('change', event => {
    paused = event.matches;
    updateToggle();
  });

  function hold() {
    touchedUntil = performance.now() + 5000;
  }
  viewport.addEventListener('wheel', hold, {passive:true});
  viewport.addEventListener('pointerdown', () => {
    interacting = true;
    hold();
  }, {passive:true});
  for (const event of ['pointerup', 'pointercancel']) {
    window.addEventListener(event, () => {
      if (interacting) hold();
      interacting = false;
    }, {passive:true});
  }
  viewport.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') mouseOver = true;
  });
  viewport.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') mouseOver = false;
  });
  viewport.addEventListener('keydown', hold);

  function normalizePosition() {
    if (interacting) return;
    const start = positionOf(slides[0]);
    const end = positionOf(followingSlides[0]);
    const cycleWidth = end - start;
    const left = viewport.scrollLeft;
    if (left >= end - 1 || left < start - 1) {
      viewport.scrollTo({left: left + (left < start - 1 ? cycleWidth : -cycleWidth), behavior: 'instant'});
    }
  }
  if ('onscrollend' in viewport) {
    viewport.addEventListener('scrollend', normalizePosition);
  } else {
    let scrollTimeout;
    viewport.addEventListener('scroll', () => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(normalizePosition, 150);
    }, {passive:true});
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
    }, {threshold: 0.2}).observe(viewport);
  }

  setInterval(() => {
    if (paused || !inView || document.hidden || mouseOver || interacting ||
        viewport.contains(document.activeElement) || performance.now() < touchedUntil) return;
    normalizePosition();
    const left = viewport.scrollLeft;
    const next = slides.find(card => positionOf(card) > left + 3) ?? followingSlides[0];
    viewport.scrollTo({left: positionOf(next), behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }, 1900);
}

if ('IntersectionObserver' in window) {
  const prepareNearby = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      prepareCarousel(entry.target);
    }
  }, {rootMargin: '320px 0px'});
  carousels.forEach(viewport => prepareNearby.observe(viewport));
} else {
  carousels.forEach(prepareCarousel);
}
