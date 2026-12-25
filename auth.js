/* ===== Pardess · Connexion des parents (code par e-mail) =====
   Réglage unique : collez ici l'adresse du projet Supabase et sa clé « anon public ».
   Ces deux valeurs sont faites pour être visibles dans un site. Ne mettez JAMAIS ici
   la clé « service_role » ni une clé « secret ».
   Tant que ces deux cases sont vides, le site fonctionne en mode démonstration :
   aucun e-mail n'est envoyé et n'importe quel code à 6 chiffres est accepté. */
const PARDESS_CONFIG = {
  SUPABASE_URL: "https://blrtsfoexhmtvjvdyduh.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_GG2Vt80CXoVdZWlM2AssWw_Sfrzv1HE"
};

window.PardessAuth = (() => {
  const C = PARDESS_CONFIG, DEMO = !(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  const KEY = 'pardess_demo_session';
  let sb = null;
  const load = () => new Promise((ok, ko) => {
    if (DEMO) return ok(null);
    if (sb) return ok(sb);
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = () => { sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY); ok(sb); };
    s.onerror = () => ko(new Error('Connexion au serveur impossible. Réessayez dans un instant.'));
    document.head.append(s);
  });
  const mail = e => String(e || '').trim().toLowerCase();
  const okMail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail(e));
  return {
    demo: DEMO, okMail,
    /* Envoie un code à 6 chiffres par e-mail (crée le compte s'il n'existe pas) */
    async sendCode(email) {
      email = mail(email); if (!okMail(email)) throw new Error('Adresse e-mail invalide.');
      if (DEMO) return { demo: true };
      const c = await load();
      const { error } = await c.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) {
        const t = String(error.message || '') + ' ' + (error.status || '');
        if (/ADRESSE_INCONNUE|403|not allowed|disabled/i.test(t)) throw new Error('Cette adresse e-mail n’est pas enregistrée à l’école. Utilisez l’adresse donnée lors de l’inscription, ou contactez le secrétariat au 01 42 31 02 24.');
        if (/429|rate|seconds/i.test(t)) throw new Error('Trop de demandes en peu de temps. Patientez quelques minutes puis réessayez.');
        throw new Error('Le code n’a pas pu être envoyé. Vérifiez l’adresse et réessayez.');
      }
      return {};
    },
    async verifyCode(email, code) {
      email = mail(email); code = String(code || '').replace(/\D/g, '');
      if (code.length < 6 || code.length > 10) throw new Error('Saisissez le code à 6 chiffres reçu par e-mail.');
      if (DEMO) { localStorage.setItem(KEY, JSON.stringify({ email })); return { email }; }
      const c = await load();
      const { data, error } = await c.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw new Error('Code incorrect ou expiré. Demandez un nouveau code.');
      return { email: data.user.email };
    },
    async signInPassword(email, pw) {
      email = mail(email); if (!okMail(email) || !pw) throw new Error('Saisissez votre e-mail et votre mot de passe.');
      if (DEMO) { localStorage.setItem(KEY, JSON.stringify({ email })); return { email }; }
      const c = await load();
      const { data, error } = await c.auth.signInWithPassword({ email, password: pw });
      if (error) throw new Error('E-mail ou mot de passe incorrect. Vous pouvez aussi recevoir un code par e-mail.');
      return { email: data.user.email };
    },
    /* Mot de passe facultatif choisi par le parent (après vérification de son e-mail) */
    async setPassword(pw) {
      if (!pw) return;
      if (pw.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
      if (DEMO) return;
      const c = await load();
      const { error } = await c.auth.updateUser({ password: pw });
      if (error) throw new Error('Le mot de passe n’a pas pu être enregistré.');
    },
    async session() {
      if (DEMO) { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
      const c = await load(); const { data } = await c.auth.getSession();
      return data.session ? { email: data.session.user.email } : null;
    },
    /* Nom de la famille du parent connecté (lu dans la base, protégé par les règles RLS) */
    async family() {
      if (DEMO) return null;
      const c = await load();
      const { data } = await c.from('familles').select('id,nom').limit(1);
      const f = data && data[0]; if (!f) return null;
      const { data: ins } = await c.from('inscriptions').select('annee,classe,statut,paiement,enfants(prenom)').eq('famille_id', f.id).order('created_at');
      f.inscriptions = ins || []; return f;
    },
    client: load,
    async signOut() { if (DEMO) localStorage.removeItem(KEY); else { const c = await load(); await c.auth.signOut(); } }
  };
})();

/* ===== Fenêtre « Espace parents » : connexion, ou création du compte avec un code ===== */
{
const d = document, lg = d.getElementById('login');
if (lg) {
  const A = window.PardessAuth;
  const style = d.createElement('style');
  style.textContent = `
#login .lv{display:none;padding:22px 26px 24px}#login .lv.on{display:grid;gap:12px}
#login .lv label{display:grid;gap:6px;font:600 14px Montserrat,sans-serif}
#login .lv input{font:16px Inter,sans-serif;min-height:48px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
#login .lv input:focus{outline:3px solid #2563eb55;border-color:var(--blue)}
#login .lv .btn{justify-content:center}#login .lv p{margin:0}
#login .alt{display:flex;align-items:center;gap:10px;margin:6px 0 0;color:var(--soft);font-size:13px}#login .alt::before,#login .alt::after{content:"";flex:1;height:1px;background:var(--line)}
#login .newacc{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:16px;background:light-dark(#fdf6e3,#2a2410);border:1px solid #e6c56f66}
#login .newacc b{display:block;font:700 15px Montserrat,sans-serif;color:light-dark(var(--navy),#fff)}#login .newacc span{font-size:13px;color:var(--soft)}
#login .lnk{background:none;border:0;padding:6px 0;color:var(--blue);font:600 14px Inter,sans-serif;cursor:pointer;text-align:center}
#login .lv input.code{font:700 28px/1 Montserrat,sans-serif;letter-spacing:.4em;text-align:center}
#login .msg{display:none;font-size:14px;border-radius:12px;padding:10px 12px}#login .msg.on{display:block}
#login .msg.err{background:#fde8e8;color:#9b1c1c}#login .msg.ok{background:#e7f6ec;color:#14532d}
#login .demo{font-size:12.5px;color:#8a6d1d;background:#fdf6e3;border-radius:10px;padding:8px 12px}
#login .stp{font:700 12px Montserrat,sans-serif;color:var(--blue);letter-spacing:.04em;text-transform:uppercase}`;
  d.head.append(style);
  const demo = A.demo ? '<p class="demo">Mode démonstration : aucun e-mail n’est encore envoyé. Tapez n’importe quel code à 6 chiffres.</p>' : '';
  const f = lg.querySelector('form');
  f.outerHTML = `
  <form class="lv on" data-v="login" novalidate>
   <label>E-mail<input type="email" name="email" autocomplete="username" required></label>
   <label>Mot de passe<input type="password" name="pw" autocomplete="current-password"></label>
   <p class="msg err" role="alert"></p>
   <button class="btn p"><i class="fa-solid fa-right-to-bracket"></i>Se connecter</button>
   <button type="button" class="lnk" data-go="code">Pas de mot de passe ? Recevoir un code par e-mail</button>
   <div class="alt">ou</div>
   <div class="newacc"><div><b>Pas encore d’accès ?</b><span>Créez votre compte en 1 minute</span></div><button type="button" class="btn gold" data-go="create" style="min-height:42px;padding:0 16px;font-size:14px;white-space:nowrap;flex:none">Créer mon compte</button></div>
  </form>
  <form class="lv" data-v="create" novalidate>
   <span class="stp">Étape 1 sur 2</span>
   <p style="margin:0">Saisissez l’adresse e-mail utilisée lors de votre inscription. Nous vous envoyons un code de connexion.</p>
   <label>E-mail<input type="email" name="email" autocomplete="email" required></label>
   <p class="msg err" role="alert"></p>
   <button class="btn p"><i class="fa-solid fa-paper-plane"></i>Recevoir mon code</button>
   <button type="button" class="lnk" data-go="login">← J’ai déjà un compte</button>
  </form>
  <form class="lv" data-v="verify" novalidate>
   <span class="stp">Étape 2 sur 2</span>
   <p style="margin:0">Un code à 6 chiffres vient d’être envoyé à <b class="to"></b>. Il est valable quelques minutes.</p>
   ${demo}
   <label>Code reçu par e-mail<input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label>
   <p class="msg err" role="alert"></p>
   <button class="btn p"><i class="fa-solid fa-unlock"></i>Accéder à mon espace</button>
   <button type="button" class="lnk" data-go="resend">Renvoyer un code</button>
  </form>`;
  const lgP = lg.querySelector('.lg-h p'), lgT = lg.querySelector('.lg-h h3');
  const show = (v, title, sub) => {
    lg.querySelectorAll('.lv').forEach(x => x.classList.toggle('on', x.dataset.v === v));
    lg.querySelectorAll('.msg').forEach(m => m.classList.remove('on'));
    if (title) lgT.innerHTML = '<i class="fa-solid fa-user-lock"></i>' + title;
    if (sub) lgP.textContent = sub;
    const i = lg.querySelector(`.lv[data-v="${v}"] input`); i && setTimeout(() => i.focus(), 50);
  };
  const err = (form, e) => { const m = form.querySelector('.msg'); m.textContent = e.message || e; m.classList.add('on'); };
  let email = '';
  const busy = (form, on) => { const b = form.querySelector('.btn'); b.disabled = on; b.style.opacity = on ? .6 : 1; };
  const go = async v => {
    if (v === 'login') return show('login', 'Espace parents', 'Connectez-vous pour accéder au dossier, aux documents, au calendrier et aux fournitures de votre enfant.');
    if (v === 'create' || v === 'code') return show('create', v === 'create' ? 'Créer mon compte' : 'Connexion par code', 'Un code à usage unique, envoyé par e-mail : pas de mot de passe à retenir.');
    if (v === 'resend') { try { await A.sendCode(email); const fm = lg.querySelector('[data-v="verify"]'); const m = fm.querySelector('.msg'); m.className = 'msg ok on'; m.textContent = 'Nouveau code envoyé.'; } catch (e) { err(lg.querySelector('[data-v="verify"]'), e); } }
  };
  lg.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); go(b.dataset.go); } });
  const done = () => { lg.close(); if (sessionStorage.getItem('pardess_edit')) { location.reload(); return; } const nx = sessionStorage.getItem('pardess_after_login'); if (nx) { sessionStorage.removeItem('pardess_after_login'); if (/admin/.test(nx) && /admin/.test(location.pathname)) { location.reload(); return; } location.href = nx; return; } if (/inscription(\.html)?$/.test(location.pathname)) { location.hash = 'espace'; location.reload(); } else location.href = 'inscription.html#espace'; };
  lg.querySelector('[data-v="login"]').addEventListener('submit', async e => {
    e.preventDefault(); const fm = e.target; busy(fm, true);
    try { if (!fm.pw.value) { email = fm.email.value; if (!A.okMail(email)) throw new Error('Saisissez votre adresse e-mail.'); await A.sendCode(email); lg.querySelector('.to').textContent = email; show('verify'); } else { await A.signInPassword(fm.email.value, fm.pw.value); done(); } }
    catch (x) { err(fm, x); } busy(fm, false);
  });
  lg.querySelector('[data-v="create"]').addEventListener('submit', async e => {
    e.preventDefault(); const fm = e.target; busy(fm, true);
    try { email = fm.email.value; await A.sendCode(email); lg.querySelector('.to').textContent = email.trim(); show('verify'); }
    catch (x) { err(fm, x); } busy(fm, false);
  });
  lg.querySelector('[data-v="verify"]').addEventListener('submit', async e => {
    e.preventDefault(); const fm = e.target; busy(fm, true);
    try { await A.verifyCode(email, fm.code.value); done(); } catch (x) { err(fm, x); } busy(fm, false);
  });
  /* Ouvrir directement la création de compte : boutons data-create */
  d.querySelectorAll('[data-create]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); go('create'); lg.showModal(); }));
  /* Chaque ouverture repart sur la connexion */
  d.querySelectorAll('[data-login]').forEach(b => b.addEventListener('click', () => go('login')));
  window.PardessOpenCreate = (mail) => { go('create'); if (mail) lg.querySelector('[data-v="create"] input').value = mail; lg.showModal(); };
}
}


/* ===== Bouton « Espace parents » de l'en-tête : petit menu (connecté ou non) ===== */
{
  const d = document, A = window.PardessAuth;
  const SBKEY = 'sb-' + (PARDESS_CONFIG.SUPABASE_URL.split('//')[1] || '').split('.')[0] + '-auth-token';
  const tok = () => { try { return JSON.parse(localStorage.getItem(A.demo ? 'pardess_demo_session' : SBKEY) || 'null'); } catch { return null; } };
  const logged = () => { const t = tok(); return !!(t && (t.refresh_token || t.email || t.user)); };
  const mail = () => { const t = tok(); return (t && (t.user?.email || t.email)) || ''; };
  const st = d.createElement('style');
  st.textContent = `
  #acm{position:fixed;z-index:9000;width:min(330px,calc(100vw - 20px));background:var(--card,#fff);color:var(--ink,#14213d);border:1px solid var(--line,#e5e9f2);border-radius:18px;box-shadow:0 20px 50px #0f1f4d33;padding:8px;display:none}
  #acm.on{display:block;animation:acm .18s ease-out}@keyframes acm{from{opacity:0;transform:translateY(-6px)}}
  #acm .who{padding:10px 12px 12px;border-bottom:1px solid var(--line,#e5e9f2);margin-bottom:6px}
  #acm .who b{display:block;font:700 15px Montserrat,sans-serif;color:light-dark(var(--navy,#0f1f4d),#fff)}#acm .who small{color:var(--soft,#64748b);font-size:13px;overflow-wrap:anywhere}
  #acm a,#acm button{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:12px;border:0;background:none;color:inherit;font:600 14.5px Inter,sans-serif;text-align:left;cursor:pointer;text-decoration:none}
  #acm a:hover,#acm button:hover{background:light-dark(#f2f5fb,#ffffff12)}
  #acm i{width:30px;height:30px;flex:none;border-radius:9px;display:grid;place-items:center;background:color-mix(in srgb,var(--c,#2563eb) 14%,transparent);color:var(--c,#2563eb);font-size:14px}
  #acm hr{border:0;border-top:1px solid var(--line,#e5e9f2);margin:6px 0}
  .btn.ep .dotc{position:absolute;top:6px;left:34px;width:10px;height:10px;border-radius:50%;background:#22c55e;border:2px solid #fff}.btn.ep{position:relative}`;
  d.head.append(st);
  const m = d.createElement('div'); m.id = 'acm'; m.setAttribute('role', 'menu'); m.setAttribute('data-noedit', ''); d.body.append(m);
  const it = (ic, c, label, href, act) => `<${href ? `a href="${href}"` : `button type="button" data-acm="${act}"`} role="menuitem" style="--c:${c}"><i class="fa-solid ${ic}"></i>${label}</${href ? 'a' : 'button'}>`;
  const fill = () => {
    if (logged()) m.innerHTML = `<div class="who"><b>Mon espace parents</b><small>Connecté : ${mail().replace(/[<>&"]/g, '')}</small></div>
      ${it('fa-folder-open', '#2563eb', 'Mon dossier', 'inscription.html#espace/dossier')}
      ${it('fa-upload', '#0f9f8f', 'Déposer un document', 'inscription.html#espace/docs')}
      ${it('fa-graduation-cap', '#d39a2c', 'Certificat de scolarité', 'inscription.html#espace/docs')}
      ${it('fa-file-invoice-dollar', '#7c3aed', 'Demander une facture', 'inscription.html#espace/docs')}
      ${it('fa-calendar-days', '#0ea5e9', 'Calendrier et fournitures', 'inscription.html#espace/infos')}
      ${it('fa-hand-holding-heart', '#d6457f', 'Demande de bourse', 'inscription.html#espace/bourse')}
      ${it('fa-pen-to-square', '#d39a2c', 'Inscription / Réinscription', 'inscription.html')}
      <hr>${it('fa-right-from-bracket', '#dc2626', 'Se déconnecter', '', 'out')}`;
    else m.innerHTML = `<div class="who"><b>Espace parents</b><small>Dossier, documents, certificats, factures, calendrier et fournitures.</small></div>
      ${it('fa-right-to-bracket', '#2563eb', 'Se connecter', '', 'in')}
      ${it('fa-user-plus', '#d39a2c', 'Créer mon compte', '', 'new')}
      ${it('fa-pen-to-square', '#0f9f8f', 'Inscription / Réinscription', 'inscription.html')}`;
  };
  const mark = () => d.querySelectorAll('header .btn.ep').forEach(b => {
    const on = logged(); b.querySelector('.dotc')?.remove();
    if (on) b.insertAdjacentHTML('beforeend', '<span class="dotc" aria-hidden="true"></span>');
    const t = b.querySelector('.ept'); if (t) t.textContent = on ? 'Mon espace' : 'Espace parents';
    b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false');
  });
  let owner = null;
  const close = () => { m.classList.remove('on'); owner && owner.setAttribute('aria-expanded', 'false'); owner = null; };
  const open = b => {
    fill(); const r = b.getBoundingClientRect(); m.classList.add('on');
    const w = m.offsetWidth; m.style.top = (r.bottom + 8) + 'px'; m.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.right - w)) + 'px';
    owner = b; b.setAttribute('aria-expanded', 'true');
  };
  window.PardessLoginClick = (b) => {
    if (b.matches('header .btn.ep')) { if (owner === b) close(); else open(b); return true; }
    if (logged()) { location.href = 'inscription.html#espace/dossier'; return true; }
    return false;
  };
  m.addEventListener('click', async e => {
    const x = e.target.closest('[data-acm]'); const a = e.target.closest('a');
    if (a) { close(); if (/inscription(\.html)?$/.test(location.pathname) && a.hash) { location.hash = a.hash; } return; }
    if (!x) return; e.preventDefault(); close();
    if (x.dataset.acm === 'in') { const l = d.getElementById('login'); l && l.showModal(); }
    if (x.dataset.acm === 'new') window.PardessOpenCreate && window.PardessOpenCreate();
    if (x.dataset.acm === 'out') { await A.signOut(); try { localStorage.removeItem(SBKEY); } catch {} location.href = /inscription/.test(location.pathname) ? 'inscription.html#espace' : location.pathname; setTimeout(() => location.reload(), 50); }
  });
  d.addEventListener('click', e => { if (owner && !m.contains(e.target) && !owner.contains(e.target)) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  addEventListener('scroll', () => owner && close(), { passive: true });
  addEventListener('storage', mark);
  mark();
  /* Liens « Accès parents » du menu : si on n'est pas connecté, on se connecte d'abord puis on arrive au bon endroit */
  d.addEventListener('click', e => {
    const a = e.target.closest('a[href^="inscription.html#espace"]'); if (!a || a.closest('#acm') || logged()) return;
    if (/inscription(\.html)?$/.test(location.pathname)) return;   // la page gère elle-même
    e.preventDefault(); sessionStorage.setItem('pardess_after_login', a.getAttribute('href'));
    const l = d.getElementById('login'); if (l) { l.showModal(); } else location.href = a.href;
  }, true);
}
