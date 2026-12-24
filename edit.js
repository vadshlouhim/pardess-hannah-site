/* ===== Pardess · Textes et photos modifiables directement sur le site =====
   - Tout le monde : le site affiche les textes et photos modifiés enregistrés dans Supabase.
   - Mode modification : ajouter ?modifier à la fin de l'adresse d'une page
     (ex. https://pardesshannah.fr/?modifier), se connecter avec un code, puis :
       · cliquer sur un texte (y compris le menu et le pied de page) pour le changer ;
       · cliquer sur le bouton appareil photo d'une image pour la remplacer ;
       · dans la galerie : ajouter des photos à un album, ou en masquer.
   Seules les adresses de la table « editeurs » peuvent enregistrer. */
(() => {
  const URL_SB = 'https://blrtsfoexhmtvjvdyduh.supabase.co';
  const KEY = 'sb_publishable_GG2Vt80CXoVdZWlM2AssWw_Sfrzv1HE';
  const BUCKET = 'photos';
  const d = document;
  const page = (location.pathname.replace(/\/+$/, '').split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
  const GLOBAL = 'header, footer, .bh, #top';          // parties communes à toutes les pages
  const EXCL = 'dialog, script, style, noscript, #papp, [data-noedit], #pbot, #edbar, #edlayer, svg, button, input, select, textarea, option';
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const scopeOf = el => el.closest(GLOBAL) ? '*' : page;
  const okUrl = u => typeof u === 'string' && (u.startsWith(URL_SB + '/storage/v1/object/public/' + BUCKET + '/') || /^img\/[\w\/.-]+$/.test(u));

  /* Nettoyage des textes : gras, italique, retour à la ligne, liens */
  const clean = html => {
    const t = d.createElement('template'); t.innerHTML = html;
    const walk = n => [...n.childNodes].forEach(c => {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1) { c.remove(); return; }
      walk(c);
      const tag = c.tagName.toLowerCase();
      if (!['b', 'strong', 'i', 'em', 'br', 'a', 'span'].includes(tag)) { c.replaceWith(...c.childNodes); return; }
      [...c.attributes].forEach(a => {
        const keep = (tag === 'a' && a.name === 'href' && /^(https?:|mailto:|tel:|#|\/|[\w-]+\.html)/i.test(a.value)) || (a.name === 'class' && (tag === 'span' || tag === 'i'));
        if (!keep) c.removeAttribute(a.name);
      });
    });
    walk(t.content);
    return t.innerHTML;
  };

  /* ---------- 1. Repérer les textes ---------- */
  const hasText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
  const blocks = [];
  [...d.body.querySelectorAll('*')].filter(el => !el.closest(EXCL) && hasText(el)).forEach(el => {
    let top = el;
    while (top.parentElement && top.parentElement !== d.body && !top.parentElement.closest(EXCL) &&
           /^(B|STRONG|I|EM|SPAN|SMALL|BR)$/.test(top.tagName) && hasText(top.parentElement)) top = top.parentElement;
    if (blocks.includes(top) || blocks.some(b => b.contains(top))) return;
    for (let i = blocks.length - 1; i >= 0; i--) if (top.contains(blocks[i])) blocks.splice(i, 1);
    blocks.push(top);
  });
  const seen = {};
  blocks.forEach(el => {
    const txt = norm(el.textContent); if (!txt) return;
    const sc = scopeOf(el), h = sc + ':' + hash(txt); seen[h] = (seen[h] || 0) + 1;
    el.dataset.ek = h + '-' + seen[h];
    el.dataset.eo = el.innerHTML;
  });

  /* ---------- 2. Repérer les photos (images et fonds) ---------- */
  const urlIn = s => { const m = /url\((['"]?)([^'")]+)\1\)/.exec(s || ''); return m ? m[2] : ''; };
  const photos = [];
  [...d.body.querySelectorAll('*')].forEach(el => {
    if (el.closest('dialog, #pbot, #edbar, #edlayer, [data-noedit]')) return;
    let src = '';
    if (el.tagName === 'IMG') src = el.getAttribute('src') || '';
    else { const bg = getComputedStyle(el).backgroundImage; if (bg && bg !== 'none') src = urlIn(bg); }
    if (!src || src.startsWith('data:')) return;
    photos.push({ el, src });
  });
  const seenP = {};
  photos.forEach(p => {
    const base = p.src.split('?')[0].split('/').pop();
    const h = scopeOf(p.el) + ':img:' + hash(base); seenP[h] = (seenP[h] || 0) + 1;
    p.el.dataset.pk = h + '-' + seenP[h];
    if (p.el.tagName === 'IMG') p.el.dataset.po = p.src;
    else p.el.dataset.po = getComputedStyle(p.el).backgroundImage;
  });
  const setPhoto = (el, url) => {
    if (el.tagName === 'IMG') { el.removeAttribute('srcset'); el.src = url; return; }
    const orig = el.dataset.po; const old = urlIn(orig);
    el.style.backgroundImage = orig.replace(old, url.replace(/"/g, '%22'));
  };
  const resetPhoto = el => { if (el.tagName === 'IMG') el.src = el.dataset.po; else el.style.backgroundImage = ''; const g = el.closest('.gph'); if (g) g.style.display = ''; };
  const hidePhoto = el => { const g = el.closest('.gph') || el; g.style.display = 'none'; };

  /* ---------- 3. Photos ajoutées dans la galerie ---------- */
  const addGallery = (r) => {
    // cle = galerie:add:<album>:<horodatage>
    const album = r.cle.split(':')[2];
    if (d.querySelector(`[data-add="${CSS.escape(r.cle)}"]`)) return;
    const grid = d.querySelector(`#${CSS.escape(album)} .ggrid`); if (!grid) return;
    const url = r.html.slice(4); if (!okUrl(url)) return;
    const title = (d.querySelector(`#${CSS.escape(album)} .alb-h h3`) || {}).textContent || '';
    const b = d.createElement('button'); b.className = 'gph'; b.dataset.a = album; b.dataset.add = r.cle;
    b.setAttribute('aria-label', 'Agrandir la photo : ' + title);
    b.innerHTML = '<img loading="lazy" alt="">'; b.firstChild.src = url; b.firstChild.alt = title;
    grid.append(b);
  };

  /* ---------- 4. Appliquer ce qui est enregistré ---------- */
  const apply = rows => (rows || []).forEach(r => {
    if (r.cle.startsWith('galerie:add:')) { if (page === 'galerie') addGallery(r); return; }
    if (r.cle.includes(':img:')) {
      const el = d.querySelector(`[data-pk="${CSS.escape(r.cle)}"]`); if (!el) return;
      if (r.html === 'hide') hidePhoto(el);
      else if (r.html.startsWith('img:') && okUrl(r.html.slice(4))) setPhoto(el, r.html.slice(4));
      return;
    }
    const el = d.querySelector(`[data-ek="${CSS.escape(r.cle)}"]`);
    if (el && el !== d.activeElement) el.innerHTML = clean(r.html);
  });
  const CK = 'pardess_textes_' + page;
  try { apply(JSON.parse(localStorage.getItem(CK) || '[]')); } catch {}
  let current = [];
  const load = () => fetch(`${URL_SB}/rest/v1/textes?page=in.(${encodeURIComponent('"' + page + '","*"')})&select=cle,html&order=cle`, { headers: { apikey: KEY } })
    .then(r => r.ok ? r.json() : []).then(rows => {
      current = rows;
      try { localStorage.setItem(CK, JSON.stringify(rows)); } catch {}
      const has = k => rows.some(r => r.cle === k);
      d.querySelectorAll('[data-ek]').forEach(el => { if (!has(el.dataset.ek) && el.dataset.dirty !== '1') el.innerHTML = el.dataset.eo; });
      d.querySelectorAll('[data-pk]').forEach(el => { if (!has(el.dataset.pk)) resetPhoto(el); });
      d.querySelectorAll('[data-add]').forEach(b => { if (!has(b.dataset.add)) b.remove(); });
      apply(rows); return rows;
    }).catch(() => []);
  load();

  /* ================= Mode modification ================= */
  if (!/[?&]modifier\b/.test(location.search) && !sessionStorage.getItem('pardess_edit')) return;
  sessionStorage.setItem('pardess_edit', '1');

  const st = d.createElement('style');
  st.textContent = `
  #edbar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;
    background:#0f1d4a;color:#fff;padding:10px 14px;border-radius:18px;box-shadow:0 12px 40px #0006;font:600 14px Montserrat,Inter,sans-serif;max-width:calc(100vw - 24px)}
  #edbar button,#edlayer button{font:700 14px Montserrat,sans-serif;border:0;border-radius:12px;padding:9px 14px;cursor:pointer}
  #edbar .sv{background:#e6c56f;color:#0f1d4a}#edbar .sv:disabled{opacity:.5;cursor:default}
  #edbar .gh{background:#ffffff1f;color:#fff}#edbar .msg{font-weight:500;opacity:.9}
  body.edon [data-ek]{outline:2px dashed #2563eb88;outline-offset:3px;border-radius:4px;cursor:text}
  body.edon [data-ek]:hover{outline-color:#2563eb;background:#2563eb0d}
  body.edon [data-ek]:focus{outline:3px solid #e6c56f;background:#fffbea;color:#0f1d4a}
  body.edon [data-ek][data-dirty="1"]{outline-color:#e6a100}
  #edlayer{position:fixed;inset:0;pointer-events:none;z-index:99990}
  #edlayer .pb{position:fixed;pointer-events:auto;width:34px;height:34px;padding:0!important;border-radius:50%!important;background:#e6c56f;color:#0f1d4a;
    box-shadow:0 3px 12px #0005;font-size:17px!important;line-height:34px;text-align:center}
  #edlayer .pb:hover{transform:scale(1.12)}
  #edlayer .pm{position:fixed;pointer-events:auto;background:#fff;color:#0f1d4a;border-radius:14px;box-shadow:0 12px 40px #0005;padding:8px;display:grid;gap:4px;min-width:210px}
  #edlayer .pm button{background:#f2f5fb;color:#0f1d4a;text-align:left}#edlayer .pm button:hover{background:#e6c56f}
  .edadd{display:inline-flex;align-items:center;gap:6px;margin-left:10px;background:#e6c56f;color:#0f1d4a;border:0;border-radius:999px;padding:7px 14px;font:700 13px Montserrat,sans-serif;cursor:pointer}`;
  d.head.append(st);

  const bar = d.createElement('div'); bar.id = 'edbar'; bar.setAttribute('data-noedit', ''); d.body.append(bar);
  const say = html => { bar.innerHTML = html; };

  /* Réduire la photo avant l'envoi (1600 px max, JPEG) */
  const shrink = async file => {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { throw new Error('Ce format de photo n’est pas reconnu. Utilisez une photo JPG ou PNG.'); }
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = d.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.84));
  };
  const pick = (multiple) => new Promise(ok => {
    const i = d.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = !!multiple;
    i.onchange = () => ok([...i.files]); i.click();
  });

  const start = async () => {
    const A = window.PardessAuth;
    if (!A || A.demo) return say('<span class="msg">Mode modification indisponible.</span>');
    const s = await A.session();
    if (!s) return say('<span class="msg">✏️ Mode modification : connectez-vous d’abord.</span><button class="sv" data-a="login">Se connecter</button><button class="gh" data-a="quit">Quitter</button>');
    const c = await A.client();
    const { data: ok } = await c.rpc('est_editeur');
    if (!ok) return say(`<span class="msg">L’adresse ${s.email} n’a pas le droit de modifier le site.</span><button class="gh" data-a="out">Se déconnecter</button><button class="gh" data-a="quit">Quitter</button>`);

    const upload = async file => {
      const blob = await shrink(file);
      const path = `${page}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await c.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error('La photo n’a pas pu être envoyée. Réessayez.');
      return c.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    };
    const saveRow = async (cle, html, pg) => {
      const { error } = await c.from('textes').upsert([{ cle, page: pg, html, modifie_par: s.email, modifie_le: new Date().toISOString() }], { onConflict: 'cle' });
      if (error) throw new Error('Erreur : rien n’a été enregistré. Réessayez.');
    };

    /* Textes */
    d.body.classList.add('edon');
    d.querySelectorAll('[data-ek]').forEach(el => { el.contentEditable = 'true'; el.spellcheck = true; });
    const dirty = () => d.querySelectorAll('[data-ek][data-dirty="1"]').length;
    const paint = m => say(`<span class="msg">${m || '✏️ Cliquez sur un texte pour le modifier · 📷 sur une photo pour la changer'}</span>
      <button class="sv" data-a="save" ${dirty() ? '' : 'disabled'}>Enregistrer${dirty() ? ' (' + dirty() + ')' : ''}</button>
      <button class="gh" data-a="orig" title="Remettre le texte sélectionné comme à l’origine">Texte d’origine</button>
      <button class="gh" data-a="quit">Quitter</button>`);
    paint();
    let last = null;
    d.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-ek]'); if (el) last = el; });
    d.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-ek]'); if (el) { el.dataset.dirty = '1'; paint(); } });
    d.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-ek]') && e.target.closest('a')) e.preventDefault(); }, true);
    d.addEventListener('paste', e => { if (!e.target.closest || !e.target.closest('[data-ek]')) return; e.preventDefault(); d.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });

    /* Photos : un bouton 📷 sur chaque photo visible */
    const layer = d.createElement('div'); layer.id = 'edlayer'; layer.setAttribute('data-noedit', ''); d.body.append(layer);
    const btns = new Map();
    let menu = null;
    const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };
    const openMenu = (el, b) => {
      closeMenu();
      const added = el.closest('[data-add]');
      const has = !added && current.some(r => r.cle === el.dataset.pk);
      const inGal = !added && !!el.closest('.gph');
      menu = d.createElement('div'); menu.className = 'pm';
      menu.innerHTML = added ? '<button data-p="del">🗑️ Supprimer cette photo</button><button data-p="x">Fermer</button>' : `<button data-p="rep">📷 Remplacer la photo</button>${inGal ? '<button data-p="hide">🚫 Masquer cette photo</button>' : ''}${has ? '<button data-p="orig">↩️ Photo d’origine</button>' : ''}<button data-p="x">Fermer</button>`;
      const r = b.getBoundingClientRect();
      menu.style.left = Math.min(innerWidth - 230, Math.max(8, r.left)) + 'px';
      menu.style.top = Math.min(innerHeight - 190, r.bottom + 6) + 'px';
      layer.append(menu);
      menu.onclick = async e => {
        const a = e.target.dataset.p; if (!a) return; closeMenu();
        const pg = (el.dataset.pk || '').startsWith('*:') ? '*' : page;
        try {
          if (a === 'del') {
            if (!confirm('Supprimer cette photo de la galerie ?')) return;
            const { error } = await c.from('textes').delete().eq('cle', added.dataset.add); if (error) throw new Error('Erreur, réessayez.');
            await load(); paint('Photo supprimée ✔'); return;
          }
          if (a === 'rep') {
            const [f] = await pick(false); if (!f) return;
            paint('Envoi de la photo…');
            const url = await upload(f);
            await saveRow(el.dataset.pk, 'img:' + url, pg); await load(); paint('Photo remplacée ✔ Visible par tous.');
          }
          if (a === 'hide') { await saveRow(el.dataset.pk, 'hide', pg); await load(); paint('Photo masquée ✔'); }
          if (a === 'orig') {
            const { error } = await c.from('textes').delete().eq('cle', el.dataset.pk); if (error) throw new Error('Erreur, réessayez.');
            await load(); paint('Photo d’origine rétablie ✔');
          }
        } catch (x) { paint(x.message); }
      };
    };
    const place = () => {
      d.querySelectorAll('[data-pk], [data-add] img').forEach(el => {
        let b = btns.get(el);
        const r = el.getBoundingClientRect();
        const vis = r.width > 40 && r.height > 30 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden' && el.offsetParent !== null;
        if (!vis) { if (b) b.style.display = 'none'; return; }
        if (!b) { b = d.createElement('button'); b.className = 'pb'; b.type = 'button'; b.textContent = '📷'; b.title = 'Changer cette photo'; b.onclick = e => { e.stopPropagation(); openMenu(el, b); }; layer.append(b); btns.set(el, b); }
        b.style.display = ''; b.style.left = (r.left + 8) + 'px'; b.style.top = (r.top + 8) + 'px';
      });
      // un bouton disparu (photo ajoutée supprimée)
      btns.forEach((b, el) => { if (!el.isConnected) { b.remove(); btns.delete(el); } });
    };
    let raf = 0; const sched = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); };
    addEventListener('scroll', sched, { passive: true }); addEventListener('resize', sched);
    d.addEventListener('mouseover', sched); d.addEventListener('click', () => setTimeout(sched, 50));
    setInterval(sched, 1200); place();
    d.addEventListener('click', e => { if (menu && !menu.contains(e.target)) closeMenu(); });

    /* Galerie : ajouter des photos dans un album */
    if (page === 'galerie') {
      d.querySelectorAll('.alb').forEach(alb => {
        const h = alb.querySelector('.alb-h'); if (!h) return;
        const b = d.createElement('button'); b.type = 'button'; b.className = 'edadd'; b.setAttribute('data-noedit', ''); b.textContent = '➕ Ajouter des photos';
        h.append(b);
        b.onclick = async () => {
          const files = await pick(true); if (!files.length) return;
          try {
            for (let i = 0; i < files.length; i++) {
              paint(`Envoi de la photo ${i + 1} sur ${files.length}…`);
              const url = await upload(files[i]);
              await saveRow(`galerie:add:${alb.id}:${Date.now()}${i}`, 'img:' + url, 'galerie');
            }
            alb.classList.add('open'); await load();
            paint(`${files.length} photo${files.length > 1 ? 's ajoutées' : ' ajoutée'} ✔ Visible par tous.`);
          } catch (x) { paint(x.message); }
        };
      });
    }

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
        const rows = els.map(el => ({ cle: el.dataset.ek, page: el.dataset.ek.startsWith('*:') ? '*' : page, html: clean(el.innerHTML), original: norm(el.dataset.eo.replace(/<[^>]+>/g, ' ')).slice(0, 500), modifie_par: s.email, modifie_le: new Date().toISOString() }));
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
