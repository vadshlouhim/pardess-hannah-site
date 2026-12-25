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
$$('[data-login]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); setNav(false); if (window.PardessLoginClick && window.PardessLoginClick(b, e)) return; if (lg) lg.showModal(); }));
$('#lgx') && $('#lgx').addEventListener('click', () => lg.close());
lg && lg.addEventListener('click', e => { if (e.target === lg) lg.close(); });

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

/* Fenêtre « Écrivez-nous » (WhatsApp ou email), ouverte par le bouton Contact du menu */
{
const d = document;
if (!d.getElementById('ask')) {
  const st = d.createElement('style'); st.textContent = "dialog#ask{border:0;border-radius:24px;padding:0;max-width:440px;width:calc(100% - 32px);box-shadow:0 30px 80px #0f1f4d55;background:var(--card);color:var(--ink)}\ndialog#ask::backdrop{background:#0f1f4d99;backdrop-filter:blur(3px)}\n.ask-h{background:linear-gradient(115deg,#1e3a8a,#2563eb);color:#fff;padding:26px 26px 22px;position:relative}.ask-h h3{font-size:24px}.ask-h p{margin:6px 0 0;color:#dce6ff}\n.ask-x{position:absolute;top:12px;right:12px;width:44px;height:44px;border-radius:50%;border:0;background:#ffffff22;color:#fff;font-size:18px;cursor:pointer}\n.ask-b{padding:22px;display:grid;gap:12px}\n.ask-b a{display:flex;align-items:center;gap:14px;padding:16px;border-radius:16px;border:1px solid var(--line);background:var(--bg)}\n.ask-b a:hover{border-color:var(--c)}.ask-b i{flex:none;width:50px;height:50px;border-radius:14px;display:grid;place-items:center;font-size:24px;color:#fff;background:var(--c)}\n.ask-b strong{display:block;font:700 16px Montserrat,sans-serif}.ask-b span{font-size:14px;color:var(--soft)}\n"; d.head.append(st);
  d.body.insertAdjacentHTML('beforeend', "<dialog id=\"ask\" aria-labelledby=\"askt\">\n <div class=\"ask-h\"><h3 id=\"askt\">Écrivez-nous</h3><p>Choisissez comment nous contacter, nous vous répondons rapidement.</p><button class=\"ask-x\" id=\"askx\" aria-label=\"Fermer\"><i class=\"fa-solid fa-xmark\"></i></button></div>\n <div class=\"ask-b\">\n  <a href=\"https://wa.me/33602102754?text=Bonjour%2C%20je%20souhaiterais%20avoir%20des%20informations%20sur%20l%27%C3%A9cole%20Pardess%20Hannah.\" target=\"_blank\" rel=\"noopener\" style=\"--c:#25d366\"><i class=\"fa-brands fa-whatsapp\"></i><div><strong>Sur WhatsApp</strong><span>06 02 10 27 54</span></div></a>\n  <a href=\"mailto:contact@pardesshannah.fr?subject=Demande%20d%27informations%20-%20%C3%89cole%20Pardess%20%27Hannah\" style=\"--c:var(--blue)\"><i class=\"fa-solid fa-envelope\"></i><div><strong>Par email</strong><span>contact@pardesshannah.fr</span></div></a>\n </div>\n</dialog>");
}
const ask = d.getElementById('ask');
d.querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', e => {
  e.preventDefault();
  const nav = d.getElementById('nav'); if (nav && nav.classList.contains('on')) d.getElementById('navx').click();
  ask.showModal();
}));
d.getElementById('askx').addEventListener('click', () => ask.close());
ask.addEventListener('click', e => { if (e.target === ask) ask.close(); });
}

/* Connexion des parents, puis Pardess_Bot, l'assistant présent sur toutes les pages */
{ const e = document.createElement('script'); e.src = 'edit.js'; document.body.append(e); }
{ const a = document.createElement('script'); a.src = 'auth.js'; a.onload = () => { const s = document.createElement('script'); s.src = 'bot.js'; document.body.append(s); }; document.body.append(a); }
