/* ===== Réglage unique : lien de la page d'inscription =====
   Collez ici l'adresse de votre maquette d'inscription, par exemple :
   const INSCRIPTION_URL = "https://exemple.com/inscription";
   Tant que c'est vide, les boutons "Inscription" affichent un petit message. */
const INSCRIPTION_URL = "inscription.html";

{
const d = document, $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];

/* Boutons Inscription */
const toast = msg => {
  let t = $('#toast');
  if (!t) { t = d.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); d.body.append(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 4200);
};
$$('[data-insc]').forEach(a => {
  if (INSCRIPTION_URL) { a.href = INSCRIPTION_URL; if (/^https?:/.test(INSCRIPTION_URL)) { a.target = '_blank'; a.rel = 'noopener'; } }
  else a.addEventListener('click', e => { e.preventDefault(); toast("L'inscription en ligne arrive très bientôt. En attendant : 01 42 31 02 24"); });
});

/* Menu */
const nav = $('#nav'), ov = $('#navov'), btn = $('#menu');
const setNav = on => { nav.classList.toggle('on', on); ov && ov.classList.toggle('on', on); d.body.classList.toggle('lock', on); btn && btn.setAttribute('aria-expanded', on); };
btn && btn.addEventListener('click', () => setNav(!nav.classList.contains('on')));
$('#navx') && $('#navx').addEventListener('click', () => setNav(false));
ov && ov.addEventListener('click', () => setNav(false));
d.addEventListener('keydown', e => { if (e.key === 'Escape') setNav(false); });
nav && nav.addEventListener('click', e => { if (e.target.closest('a') && !e.target.closest('.ddb') && !e.target.closest('[data-login]')) setNav(false); });
$$('.ddb').forEach(b => b.addEventListener('click', e => {
  if (matchMedia('(max-width:1200px)').matches) { e.preventDefault(); b.parentElement.classList.toggle('open'); }
  else if (b.getAttribute('href') === '#') e.preventDefault();
}));

/* Espace parents : fenêtre de connexion
   La vraie connexion (comptes parents) sera branchée à la mise en ligne. Rien n'est envoyé ni enregistré ici. */
const lg = $('#login');
$$('[data-login]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); setNav(false); if (lg) { $('#lgm').classList.remove('on'); lg.showModal(); } }));
$('#lgx') && $('#lgx').addEventListener('click', () => lg.close());
lg && lg.addEventListener('click', e => { if (e.target === lg) lg.close(); });
$('#lf') && $('#lf').addEventListener('submit', e => { e.preventDefault(); e.target.reset(); $('#lgm').classList.add('on'); });
const page = location.pathname.split('/').pop() || 'index.html';
$$('#nav a[href]').forEach(a => { if (a.getAttribute('href') === page) { a.setAttribute('aria-current', 'page'); const dd = a.closest('.dd'); dd && dd.classList.add('cur'); } });

/* En-tête qui se resserre au défilement */
const hd = $('header');
const onScroll = () => hd && hd.classList.toggle('sc', scrollY > 20);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

/* Apparitions au défilement */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sel = '.facade, .sec .head, .card, .v, .strip a, .hist > *, .kpis > div, .plus > div, .gal figure, .crl article, .box1, .box2, .act > div, .lines div, .mos figure, .route, .cta, .sup .wrap > *, .ins > div, .verte';
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
  $$(sel).filter(el => !el.closest('#app,#dlg')).forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight * 0.92) return;
    const sib = [...el.parentElement.children].filter(x => x.matches(sel));
    el.style.setProperty('--dl', Math.min(sib.indexOf(el), 6) * 90 + 'ms');
    el.classList.add('rv'); io.observe(el);
  });
  /* Sécurité : un bloc dépassé lors d'un défilement rapide apparaît quand même */
  let tk = 0;
  addEventListener('scroll', () => { if (tk) return; tk = requestAnimationFrame(() => { tk = 0; $$('.rv:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight - 40) { el.classList.add('in'); io.unobserve(el); } }); }); }, { passive: true });
  /* Compteurs */
  const co = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; co.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, t0 = performance.now();
    const step = t => { const k = Math.min((t - t0) / 1400, 1); el.textContent = Math.round(end * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .4 });
  $$('[data-count]').forEach(el => co.observe(el));
}
}

/* Pardess_Bot, l'assistant présent sur toutes les pages */
{ const s = document.createElement('script'); s.src = 'bot.js'; document.body.append(s); }
