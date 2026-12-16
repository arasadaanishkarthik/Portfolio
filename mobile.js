/* ==========================================================
   mobile.js — phone versions of the desktop-only animations
   Load AFTER gsap + ScrollTrigger + SplitText and after your own scripts:
     <script src="mobile.js"></script>
   Desktop (≥1081px) is untouched: everything here lives inside
   gsap.matchMedia('(max-width: 1080px)').
   ========================================================== */
(function () {
  if (typeof gsap === 'undefined') return;
  if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mm = gsap.matchMedia();

  mm.add('(max-width: 1080px)', () => {
    const cleanups = [];
    const root = document.documentElement;

    /* ---------- 1. Cord fades while scrolling so it never covers text ---------- */
    let t;
    const onScroll = () => {
      root.classList.add('m-scrolling');
      clearTimeout(t);
      t = setTimeout(() => root.classList.remove('m-scrolling'), 450);
    };
    addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => { removeEventListener('scroll', onScroll); root.classList.remove('m-scrolling'); });

    /* ---------- 2. Nav: keep the active tab centred in the strip ---------- */
    const links = $('#links');
    if (links) {
      const centre = () => {
        const a = $('a.on', links);
        if (!a) return;
        const x = a.offsetLeft - (links.clientWidth - a.offsetWidth) / 2;
        links.scrollTo({ left: x, behavior: reduce ? 'auto' : 'smooth' });
      };
      const mo = new MutationObserver(centre);
      $$('a', links).forEach(a => mo.observe(a, { attributes: true, attributeFilter: ['class'] }));
      centre();
      cleanups.push(() => mo.disconnect());
    }

    /* ---------- 3. Skills: scattered-letter title + fanned card deck ---------- */
    const skTitle = $('#skTitle');
    let split;
    if (!reduce && skTitle && window.SplitText) {
      split = new SplitText(skTitle, { type: 'words,chars' });
      gsap.from(split.chars, {
        x: () => gsap.utils.random(-60, 60),
        y: () => gsap.utils.random(-40, 40),
        rotation: () => gsap.utils.random(-90, 90),
        opacity: 0,
        duration: 1.1,
        ease: 'power3.out',
        stagger: { each: .025, from: 'random' },
        scrollTrigger: { trigger: skTitle, start: 'top 85%', once: true }
      });
    }
    if (!reduce) {
      $$('#skills .arsenal-card').forEach((card, i) => {
        const side = i % 2 ? 1 : -1;
        gsap.fromTo(card,
          { rotation: 7 * side, x: 40 * side, y: 70, scale: .92, opacity: 0, transformPerspective: 1200 },
          { rotation: 0, x: 0, y: 0, scale: 1, opacity: 1, ease: 'power2.out',
            scrollTrigger: { trigger: card, start: 'top 95%', end: 'top 60%', scrub: .6 } });
        const items = $$('.arsenal-items > *', card);
        gsap.from(items, {
          y: 14, opacity: 0, duration: .5, ease: 'power2.out', stagger: .04,
          scrollTrigger: { trigger: card, start: 'top 70%', once: true }
        });
      });
    }

    /* ---------- 4. Achievements + Certifications: 3D coverflow carousels ---------- */
    function carousel(track, cardSel, label) {
      if (!track) return;
      const cards = $$(cardSel, track);
      if (cards.length < 2) return;

      // make sure the reveal classes don't fight the per-frame transforms
      cards.forEach(c => { c.classList.remove('rv'); c.classList.add('on'); });

      // Phones (esp. iOS Safari) often never trigger lazy images inside a sideways,
      // 3D-transformed scroller, so load every card image right away and retry once on failure.
      cards.forEach(c => c.querySelectorAll('img').forEach(img => {
        img.loading = 'eager';
        img.setAttribute('fetchpriority', 'auto');
        if (img.complete && img.naturalWidth === 0 && img.src) {
          const src = img.src; img.src = ''; img.src = src;
        }
      }));
      track.classList.add('m-carousel');

      const ui = document.createElement('div');
      ui.className = 'm-ui';
      ui.innerHTML =
        '<div class="m-dots">' + cards.map(() => '<i></i>').join('') + '</div>' +
        '<div class="m-count"></div>' +
        '<div class="m-swipe-hint">← SWIPE</div>';
      track.after(ui);
      const dots = $$('.m-dots i', ui), count = $('.m-count', ui), hint = $('.m-swipe-hint', ui);
      const pad = n => String(n).padStart(2, '0');

      let raf = 0, active = -1;
      const render = () => {
        raf = 0;
        const mid = track.scrollLeft + track.clientWidth / 2;
        let best = 0, bestD = Infinity;
        cards.forEach((c, i) => {
          const cMid = c.offsetLeft + c.offsetWidth / 2;
          const d = (cMid - mid) / c.offsetWidth;            // -1 … 0 … 1
          const a = Math.min(Math.abs(d), 1.4);
          if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
          if (reduce) { c.style.opacity = (1 - a * .35).toFixed(3); return; }
          c.style.transform =
            `rotateY(${(-d * 28).toFixed(2)}deg) translateZ(${(-a * 90).toFixed(1)}px) scale(${(1 - a * .1).toFixed(3)})`;
          c.style.opacity = (1 - a * .45).toFixed(3);
          // no blur: blurring large images inside 3D layers makes iOS Safari drop them
          c.style.zIndex = String(100 - Math.round(a * 10));
        });
        if (best !== active) {
          active = best;
          dots.forEach((d, i) => d.classList.toggle('on', i === best));
          count.textContent = `${pad(best + 1)} / ${pad(cards.length)}`;
        }
      };
      const queue = () => { if (!raf) raf = requestAnimationFrame(render); };
      const hideHint = () => { if (hint) gsap.to(hint, { autoAlpha: 0, duration: .3 }); track.removeEventListener('scroll', hideHint); };

      track.addEventListener('scroll', queue, { passive: true });
      track.addEventListener('scroll', hideHint, { passive: true });
      addEventListener('resize', queue);
      dots.forEach((d, i) => d.addEventListener('click', () =>
        track.scrollTo({ left: cards[i].offsetLeft - (track.clientWidth - cards[i].offsetWidth) / 2, behavior: 'smooth' })));
      render();

      // entrance: deck slides in from the right and does a little "peek" swipe
      if (!reduce) {
        gsap.from(track, {
          xPercent: 35, opacity: 0, duration: 1, ease: 'power3.out',
          scrollTrigger: {
            trigger: track, start: 'top 85%', once: true,
            onEnter: () => {
              const o = { x: 0 };
              gsap.to(o, { x: 70, duration: .55, delay: .9, ease: 'power2.inOut', yoyo: true, repeat: 1,
                onUpdate: () => { track.style.scrollSnapType = 'none'; track.scrollLeft = o.x; },
                onComplete: () => { track.style.scrollSnapType = ''; track.scrollLeft = 0; render(); } });
            }
          }
        });
      }

      cleanups.push(() => {
        track.removeEventListener('scroll', queue);
        track.removeEventListener('scroll', hideHint);
        removeEventListener('resize', queue);
        track.classList.remove('m-carousel');
        cards.forEach(c => { c.style.transform = c.style.opacity = c.style.filter = c.style.zIndex = ''; });
        ui.remove();
      });
    }
    carousel($('#ac'), '.mc', 'Achievements');
    carousel($('#ce'), '.cc', 'Certifications');

    if (window.ScrollTrigger) requestAnimationFrame(() => ScrollTrigger.refresh());

    return () => { cleanups.forEach(f => f()); if (split) split.revert(); };
  });
})();
