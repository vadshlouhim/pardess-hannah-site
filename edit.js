/* ===== Pardess · Textes modifiables directement sur le site =====
   - Tout le monde : le site affiche les textes modifiés enregistrés dans Supabase.
   - Mode modification : ouvrir une page avec ?modifier à la fin de l'adresse
     (ex. https://pardesshannah.fr/?modifier), se connecter avec un code,
     cliquer sur un texte, le changer, puis « Enregistrer ».
   Seules les adresses de la table « editeurs » peuvent enregistrer. */
(() => {
  const URL_SB = 'https://blrtsfoexhmtvjvdyduh.supabase.co';
  const KEY = 'sb_publishable_GG2Vt80CXoVdZWlM2AssWw_Sfrzv1HE';
  const d = document;
  const page = (location.pathname.replace(/\/+$/, '').split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
  const EXCL = 'header, footer, dialog, script, style, noscript, .bh, #papp, [data-noedit], #pbot, #edbar, svg, button, input, select, textarea, option';
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

  /* Nettoyage : on ne garde que gras, italique, retour à la ligne et liens */
  const clean = html => {
    const t = d.createElement('template'); t.innerHTML = html;
    const walk = n => [...n.childNodes].forEach(c => {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1) { c.remove(); return; }
      walk(c);
      const tag = c.tagName.toLowerCase();
      if (!['b', 'strong', 'i', 'em', 'br', 'a', 'span'].includes(tag)) { c.replaceWith(...c.childNodes); return; }
      [...c.attributes].forEach(a => {
        const keep = (tag === 'a' && a.name === 'href' && /^(https?:|mailto:|tel:|#|\/|[\w-]+\.html)/i.test(a.value)) || (a.name === 'class' && tag === 'span');
        if (!keep) c.removeAttribute(a.name);
      });
    });
    walk(t.content);
    return t.innerHTML;
  };

  /* Repérer les textes de la page (en dehors du menu, du pied de page et des fenêtres) */
  const hasText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
  const blocks = [];
  const seen = {};
  const all = [...d.body.querySelectorAll('*')].filter(el => !el.closest(EXCL) && hasText(el));
  all.forEach(el => {
    let top = el;
    // on remonte au bloc de texte complet (ex. un paragraphe contenant du gras)
    while (top.parentElement && top.parentElement !== d.body && !top.parentElement.closest(EXCL) &&
           /^(B|STRONG|I|EM|SPAN|A|SMALL|BR)$/.test(top.tagName) && hasText(top.parentElement)) top = top.parentElement;
    if (blocks.includes(top) || blocks.some(b => b.contains(top))) return;
    for (let i = blocks.length - 1; i >= 0; i--) if (top.contains(blocks[i])) blocks.splice(i, 1);
    blocks.push(top);
  });
  blocks.forEach(el => {
    const txt = norm(el.textContent); if (!txt) return;
    const h = hash(txt); seen[h] = (seen[h] || 0) + 1;
    el.dataset.ek = page + ':' + h + '-' + seen[h];
    el.dataset.eo = el.innerHTML;
  });

  /* Afficher les textes modifiés (copie locale immédiate, puis la base) */
  const CK = 'pardess_textes_' + page;
  const apply = rows => (rows || []).forEach(r => {
    const el = d.querySelector(`[data-ek="${CSS.escape(r.cle)}"]`);
    if (el && el !== d.activeElement) el.innerHTML = clean(r.html);
  });
  try { apply(JSON.parse(localStorage.getItem(CK) || '[]')); } catch {}
  const load = () => fetch(`${URL_SB}/rest/v1/textes?page=eq.${encodeURIComponent(page)}&select=cle,html`, { headers: { apikey: KEY } })
    .then(r => r.ok ? r.json() : []).then(rows => {
      try { localStorage.setItem(CK, JSON.stringify(rows)); } catch {}
      // un texte remis à l'origine disparaît de la base : on le rétablit
      d.querySelectorAll('[data-ek]').forEach(el => { if (!rows.some(r => r.cle === el.dataset.ek) && el.dataset.dirty !== '1') el.innerHTML = el.dataset.eo; });
      apply(rows); return rows;
    }).catch(() => []);
  load();

  /* ===== Mode modification ===== */
  if (!/[?&]modifier\b/.test(location.search) && !sessionStorage.getItem('pardess_edit')) return;
  sessionStorage.setItem('pardess_edit', '1');

  const st = d.createElement('style');
  st.textContent = `
  #edbar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;
    background:#0f1d4a;color:#fff;padding:10px 14px;border-radius:18px;box-shadow:0 12px 40px #0006;font:600 14px Montserrat,Inter,sans-serif;max-width:calc(100vw - 24px)}
  #edbar button{font:700 14px Montserrat,sans-serif;border:0;border-radius:12px;padding:9px 14px;cursor:pointer}
  #edbar .sv{background:#e6c56f;color:#0f1d4a}#edbar .sv:disabled{opacity:.5;cursor:default}
  #edbar .gh{background:#ffffff1f;color:#fff}#edbar .msg{font-weight:500;opacity:.9}
  body.edon [data-ek]{outline:2px dashed #2563eb88;outline-offset:3px;border-radius:4px;cursor:text}
  body.edon [data-ek]:hover{outline-color:#2563eb;background:#2563eb0d}
  body.edon [data-ek]:focus{outline:3px solid #e6c56f;background:#fffbea;color:#0f1d4a}
  body.edon [data-ek][data-dirty="1"]{outline-color:#e6a100}`;
  d.head.append(st);

  const bar = d.createElement('div'); bar.id = 'edbar'; bar.setAttribute('data-noedit', '');
  d.body.append(bar);
  const say = (html) => { bar.innerHTML = html; };

  const start = async () => {
    const A = window.PardessAuth;
    if (!A || A.demo) return say('<span class="msg">Mode modification indisponible.</span>');
    const s = await A.session();
    if (!s) {
      say('<span class="msg">✏️ Mode modification : connectez-vous d’abord.</span><button class="sv" data-a="login">Se connecter</button><button class="gh" data-a="quit">Quitter</button>');
      return;
    }
    const c = await A.client();
    const { data: ok } = await c.rpc('est_editeur');
    if (!ok) {
      say(`<span class="msg">L’adresse ${s.email} n’a pas le droit de modifier le site.</span><button class="gh" data-a="out">Se déconnecter</button><button class="gh" data-a="quit">Quitter</button>`);
      return;
    }
    d.body.classList.add('edon');
    d.querySelectorAll('[data-ek]').forEach(el => { el.contentEditable = 'true'; el.spellcheck = true; });
    const dirty = () => d.querySelectorAll('[data-ek][data-dirty="1"]').length;
    const paint = (m) => say(`<span class="msg">${m || '✏️ Cliquez sur un texte pour le modifier'}</span>
      <button class="sv" data-a="save" ${dirty() ? '' : 'disabled'}>Enregistrer${dirty() ? ' (' + dirty() + ')' : ''}</button>
      <button class="gh" data-a="orig" title="Remettre le texte sélectionné comme à l’origine">Texte d’origine</button>
      <button class="gh" data-a="quit">Quitter</button>`);
    paint();
    let last = null;
    d.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-ek]'); if (el) last = el; });
    d.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-ek]'); if (el) { el.dataset.dirty = '1'; paint(); } });
    // en mode modification, un clic sur un lien ne quitte pas la page
    d.addEventListener('click', e => { if (e.target.closest('[data-ek]') && e.target.closest('a')) e.preventDefault(); }, true);
    // coller du texte simple uniquement
    d.addEventListener('paste', e => { if (!e.target.closest || !e.target.closest('[data-ek]')) return; e.preventDefault(); d.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });

    bar.onclick = async e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'quit') { sessionStorage.removeItem('pardess_edit'); location.href = location.pathname; }
      if (a === 'orig') {
        if (!last) return paint('Cliquez d’abord sur le texte à remettre.');
        const { error } = await c.from('textes').delete().eq('cle', last.dataset.ek);
        if (error) return paint('Erreur : le texte n’a pas pu être rétabli.');
        last.innerHTML = last.dataset.eo; delete last.dataset.dirty; await load(); paint('Texte d’origine rétabli ✔');
      }
      if (a === 'save') {
        const els = [...d.querySelectorAll('[data-ek][data-dirty="1"]')];
        const rows = els.map(el => ({ cle: el.dataset.ek, page, html: clean(el.innerHTML), original: norm(el.dataset.eo.replace(/<[^>]+>/g, ' ')).slice(0, 500), modifie_par: s.email, modifie_le: new Date().toISOString() }));
        e.target.disabled = true;
        const { error } = await c.from('textes').upsert(rows, { onConflict: 'cle' });
        if (error) return paint('Erreur : rien n’a été enregistré. Réessayez.');
        els.forEach(el => delete el.dataset.dirty); await load(); paint(`Enregistré ✔ (${rows.length} texte${rows.length > 1 ? 's' : ''}). Visible par tous.`);
      }
    };
    window.addEventListener('beforeunload', e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });
  };

  bar.addEventListener('click', async e => {
    const a = e.target.dataset.a;
    if (a === 'login') { const b = d.querySelector('[data-login]'); b ? b.click() : d.getElementById('login')?.showModal(); }
    if (a === 'out') { await window.PardessAuth.signOut(); location.reload(); }
    if (a === 'quit' && !d.body.classList.contains('edon')) { sessionStorage.removeItem('pardess_edit'); location.href = location.pathname; }
  });
  const wait = () => window.PardessAuth ? start() : setTimeout(wait, 150);
  say('<span class="msg">Chargement du mode modification…</span>'); wait();
})();
