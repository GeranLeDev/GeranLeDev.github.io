(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite = matchMedia('(max-width: 720px)').matches;

  // découpe le manifeste en mots pour l'animation au scroll
  const man = $('#manifest');
  const wrapWords = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.append(part);
          else { const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.append(s); }
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) wrapWords(n);
    });
  };
  wrapWords(man);

  // curseur
  const cur = $('.cursor');
  if (matchMedia('(hover: hover)').matches) {
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; cur.classList.add('on'); }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.remove('on'));
    (function loop() { cx += (x - cx) * .22; cy += (y - cy) * .22; cur.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
    $$('a, .card, .proj').forEach(el => {
      el.addEventListener('pointerenter', () => cur.classList.add('big'));
      el.addEventListener('pointerleave', () => cur.classList.remove('big'));
    });
  }

  // halo qui suit la souris sur les cartes
  $$('.card').forEach(c => c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${e.clientX - r.left}px`);
    c.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));

  // bouton pause du fond animé
  const toggles = $$('.sky-toggle');
  if (typeof Sky !== 'undefined' && !reduce) toggles.forEach(t => t.addEventListener('click', () => {
    const off = t.getAttribute('aria-pressed') !== 'true';
    Sky.stop(off);
    toggles.forEach(b => { b.setAttribute('aria-pressed', off); b.textContent = off ? 'Relancer animation' : 'Pause animation'; });
  }));
  else toggles.forEach(t => { t.hidden = true; });

  // menu mobile
  const menuBtn = $('.menu-btn'), menu = $('#mobile-menu');
  document.documentElement.classList.add('has-menu');
  const setMenu = open => {
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    $('.nav').classList.toggle('menu-open', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('open')); window.__lenis?.stop(); menu.querySelector('a').focus(); }
    else { menu.classList.remove('open'); window.__lenis?.start(); setTimeout(() => { if (!menu.classList.contains('open')) menu.hidden = true; }, 350); }
  };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
  matchMedia('(min-width: 721px)').addEventListener('change', e => { if (e.matches && !menu.hidden) setMenu(false); });

  // sans GSAP (CDN en panne) ou mouvement réduit : tout afficher tel quel
  if (reduce || !window.gsap || !window.ScrollTrigger) { document.documentElement.classList.remove('js'); return; }
  gsap.registerPlugin(ScrollTrigger);

  // défilement fluide (optionnel : la page marche sans Lenis)
  const lenis = window.Lenis ? new Lenis({ lerp: .09, smoothWheel: true }) : null;
  window.__lenis = lenis;
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      const el = id === '#top' ? $('#main') : $(id);
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(id === '#top' ? 0 : el, { offset: id === '#top' ? 0 : -20, duration: 1.4 });
      // déplacer aussi le focus clavier vers la section
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    }));
  }

  // nav qui se cache quand on descend
  let last = 0;
  const onScroll = y => { $('.nav').classList.toggle('hide', y > last && y > 200); last = y; };
  if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
  else addEventListener('scroll', () => onScroll(scrollY), { passive: true });

  // intro
  const tl = gsap.timeline({ delay: .15 });
  tl.to('.hero .line > span', { y: 0, duration: 1.3, ease: 'expo.out', stagger: .1 })
    .to('.hero .kicker', { opacity: 1, duration: .8 }, '-=1')
    .to('.hero .lede', { opacity: 1, y: 0, duration: 1, ease: 'expo.out' }, '-=.8')
    .to('.hero .ctas', { opacity: 1, duration: .8 }, '-=.7')
    .to('.stats', { opacity: 1, duration: .8 }, '-=.6');

  // titres de section : lignes qui montent
  $$('section:not(.hero) .display').forEach(h =>
    gsap.to($$('.line > span', h), { y: 0, duration: 1.2, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: h, start: 'top 85%' } }));
  $$('.reveal').forEach((el, i) => ScrollTrigger.create({
    trigger: el, start: 'top 88%', onEnter: () => setTimeout(() => el.classList.add('in'), (i % 2) * 90),
  }));

  // hero qui s'efface
  gsap.to('.hero .wrap', { yPercent: -18, opacity: .15, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // manifeste épinglé, les mots s'allument au scroll
  const words = $$('.w', man);
  ScrollTrigger.create({ trigger: '#idea', start: 'top top', end: () => '+=' + innerHeight * 1.4, pin: true, anticipatePin: 1 });
  ScrollTrigger.create({
    trigger: '#idea', start: 'top 40%', end: () => '+=' + innerHeight * 1.6, scrub: true,
    onUpdate: s => { const n = Math.round(s.progress * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n)); },
  });

  // fond : une forme par section
  const sky = (trigger, shape, a, start = 'top 55%') => ScrollTrigger.create({
    trigger, start, end: 'bottom 55%',
    // sur mobile le texte passe par-dessus le fond : on l'atténue
    onEnter: () => { Sky.shape(shape); Sky.alpha(lite ? a * .4 : a); },
    onEnterBack: () => { Sky.shape(shape); Sky.alpha(lite ? a * .4 : a); },
  });
  sky('.hero', 'MG', .9);
  sky('#idea', null, .45);
  sky('#apropos', null, .35);
  sky('#services', '</>', .55);
  sky('#projets', null, .4);
  sky('#contact', '@', .8);
  sky('footer', '@', .8, 'top bottom');
  ScrollTrigger.create({ trigger: '.how', start: 'top 20%', end: 'bottom 80%', onToggle: s => Sky.pause(s.isActive) });

  // services : cartes en cascade
  gsap.from('.card', { y: 60, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '.cards', start: 'top 80%' } });

  // parcours : panneau qui s'ouvre + rail de progression
  gsap.fromTo('.how', { clipPath: lite ? 'inset(40px 4% 0% 4% round 28px)' : 'inset(10% 5% 0% 5% round 28px)' },
    { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', scrollTrigger: { trigger: '.how', start: 'top 95%', end: 'top 15%', scrub: true } });
  gsap.to('#rail', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '#steps', start: 'top 65%', end: 'bottom 65%', scrub: true } });
  $$('.step').forEach(s => {
    gsap.from(s.children, { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .07, scrollTrigger: { trigger: s, start: 'top 82%' } });
    ScrollTrigger.create({ trigger: s, start: 'top 65%', onEnter: () => s.classList.add('on'), onLeaveBack: () => s.classList.remove('on') });
  });

  // surlignage du « Parlons-en »
  gsap.to('mark.hl', { '--hl': 1, duration: 1, ease: 'expo.inOut', scrollTrigger: { trigger: '#contact', start: 'top 55%' } });

  // nom géant qui glisse dans le footer
  gsap.from('.giant', { xPercent: 14, ease: 'none', scrollTrigger: { trigger: 'footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
