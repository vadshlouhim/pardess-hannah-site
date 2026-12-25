/* ===== Pardess · Compte administrateur (direction / comptabilité) =====
   Adresse : https://pardesshannah.fr/admin.html  (jamais proposée sur le site public)
   Connexion par code reçu par e-mail ; accès réservé aux comptes « direction » ou « compta ». */
(() => {
  const d = document, app = d.getElementById('adm'); let A = window.PardessAuth, P = window.PardessDocs;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtD = x => x ? new Date(x).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const fmtDH = x => x ? new Date(x).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const eur = n => P.eur(+n || 0);
  const CLS = { 'Gan 1': 'Petite section', 'Gan 2': 'Moyenne section', 'Gan 3': 'Grande section', '6e': '6e (filles)' };
  const CLASSES = ['Gan 1', 'Gan 2', 'Gan 3', 'CP', 'CE1', 'CE2', 'CM1', 'CM2', '6e'];
  const TYPE = { facture_annuelle: 'Facture annuelle', facture_mensuelle: 'Facture mensuelle', bourse: 'Demande de bourse', autre: 'Autre demande' };
  const CAT = { assurance: 'Assurance', vaccins: 'Vaccins', medical: 'Médical / PAI', bourse: 'Justificatif bourse', autre: 'Autre', facture: 'Facture', certificat: 'Certificat', calendrier: 'Calendrier', fournitures: 'Fournitures', circulaire: 'Circulaire' };
  const badge = (t, k) => `<span class="bdg ${k}">${t}</span>`;
  const TABS = [['tdb', 'Tableau de bord', 'fa-gauge'], ['demandes', 'Demandes', 'fa-inbox'], ['documents', 'Documents reçus', 'fa-file-circle-check'], ['inscriptions', 'Inscriptions', 'fa-pen-to-square'], ['familles', 'Familles', 'fa-people-roof'], ['ecole', 'Documents de l’école', 'fa-calendar-days'], ['reglages', 'Réglages', 'fa-gear']];
  let c = null, S = { tab: (location.hash.slice(1) || 'tdb'), q: '', annee: '', fil: 'attente', fam: null, msg: null, edit: {} };
  let DB = null, R = {}, ME = '';

  /* ---------- Chargement ---------- */
  const load = async () => {
    const q = (t, sel, o) => { let x = c.from(t).select(sel || '*'); if (o) x = x.order(o, { ascending: false }); return x; };
    const [fam, par, enf, ins, docs, dems, reg] = await Promise.all([
      q('familles', '*'), q('parents', '*'), q('enfants', '*'), q('inscriptions', '*', 'created_at'), q('documents', '*', 'created_at'), q('demandes', '*', 'created_at'), q('reglages', '*')]);
    const err = [fam, par, enf, ins, docs, dems, reg].find(r => r.error);
    if (err) throw err.error;
    DB = { fam: fam.data, par: par.data, enf: enf.data, ins: ins.data, docs: docs.data, dems: dems.data };
    R = Object.fromEntries(reg.data.map(r => [r.cle, r.valeur]));
    if (!S.annee) S.annee = R.annee_inscriptions || '2027-2028';
  };
  const famille = id => DB.fam.find(f => f.id === id) || {};
  const parentsDe = id => DB.par.filter(p => p.famille_id === id);
  const enfantsDe = id => DB.enf.filter(e => e.famille_id === id);
  const mailDe = id => (parentsDe(id).find(p => p.email) || {}).email || '';
  const classeDe = (e, annee) => { const i = DB.ins.find(x => x.enfant_id === e.id && x.annee === annee && x.statut !== 'refusee'); return i ? i.classe : (P.normClasse(e.classe_actuelle) || e.classe_actuelle || ''); };
  const optsDe = (e, annee) => { const i = DB.ins.find(x => x.enfant_id === e.id && x.annee === annee) || DB.ins.find(x => x.enfant_id === e.id); return (i && i.options) || {}; };

  /* ---------- Connexion ---------- */
  let email = '';
  const loginView = (step, msg) => {
    app.innerHTML = `<div class="login"><img src="img/logo-ecole.png" alt="" width="70" height="70"><h1>Compte administrateur</h1><p>École Pardess 'Hannah</p>
      ${step === 'code' ? `<form data-f="code"><p>Un code a été envoyé à <b>${esc(email)}</b>.</p><label>Code reçu par e-mail<input name="code" inputmode="numeric" autocomplete="one-time-code" class="code" required></label><button class="btn p">Accéder</button><button type="button" class="lnk" data-a="back">← Changer d’adresse</button></form>`
      : `<form data-f="mail"><label>Adresse e-mail de l’administration<input name="email" type="email" autocomplete="email" value="${esc(email || 'contact@pardesshannah.fr')}" required></label><button class="btn p">Recevoir mon code</button></form>`}
      ${msg ? `<p class="msg err">${esc(msg)}</p>` : ''}<p class="hint"><a href="index.html">← Retour au site</a></p></div>`;
  };
  app.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target;
    if (f.dataset.f === 'mail') { email = f.email.value.trim(); try { await A.sendCode(email); loginView('code'); } catch (x) { loginView('mail', x.message); } }
    if (f.dataset.f === 'code') { try { await A.verifyCode(email, f.code.value); safeStart(); } catch (x) { loginView('code', x.message); } }
    if (f.dataset.f === 'reglages') { await saveReglages(f); }
    if (f.dataset.f === 'ecole') { await uploadEcole(f); }
  });

  const start = async () => {
    app.innerHTML = '<div class="load"><i class="fa-solid fa-spinner fa-spin"></i> Chargement…</div>';
    const s = await A.session();
    if (!s) return loginView('mail');
    ME = s.email; c = await A.client();
    const { data: ok } = await c.rpc('est_admin');
    if (!ok) { app.innerHTML = `<div class="login"><h1>Accès réservé</h1><p>Le compte <b>${esc(ME)}</b> n’est pas un compte administrateur.</p><button class="btn p" data-a="logout">Se déconnecter</button><p class="hint"><a href="inscription.html#espace">Aller à l’espace parents</a></p></div>`; return; }
    try { await load(); } catch (x) { app.innerHTML = `<div class="login"><h1>Base de données à compléter</h1><p>Le fichier SQL n°7 n’a pas encore été installé dans Supabase, ou une erreur est survenue.</p><p class="hint">${esc(x.message || x)}</p></div>`; return; }
    render();
  };

  /* ---------- Affichage ---------- */
  const counts = () => ({
    dem: DB.dems.filter(x => x.statut === 'en_attente').length,
    doc: DB.docs.filter(x => x.sens === 'parent' && x.statut === 'recu').length
  });
  const render = () => {
    const n = counts();
    const nav = TABS.map(([k, l, i]) => `<button data-tab="${k}" aria-pressed="${S.tab === k}"><i class="fa-solid ${i}"></i><span>${l}</span>${k === 'demandes' && n.dem ? `<em>${n.dem}</em>` : ''}${k === 'documents' && n.doc ? `<em>${n.doc}</em>` : ''}</button>`).join('');
    const V = { tdb, demandes, documents, inscriptions, familles, ecole, reglages }[S.tab] || tdb;
    app.innerHTML = `<header class="ah"><a href="index.html" class="brand"><img src="img/logo-ecole.png" alt="" width="40" height="40"><span>Administration<small>École Pardess 'Hannah</small></span></a>
      <span class="me"><i class="fa-solid fa-user-shield"></i>${esc(ME)}</span>
      <a class="btn ln sm" href="index.html?modifier" title="Modifier les textes et photos du site"><i class="fa-solid fa-pen"></i>Modifier le site</a>
      <button class="btn ln sm" data-a="reload" title="Actualiser"><i class="fa-solid fa-rotate"></i></button><button class="btn ln sm" data-a="logout"><i class="fa-solid fa-right-from-bracket"></i>Déconnexion</button></header>
      <div class="lay"><nav class="side">${nav}</nav><main class="main">${S.msg ? `<p class="msg ${S.msg.k}">${esc(S.msg.t)}</p>` : ''}${V()}</main></div>`;
  };
  const say = (t, k = 'ok') => { S.msg = { t, k }; render(); setTimeout(() => { if (S.msg && S.msg.t === t) { S.msg = null; render(); } }, 8000); };
  const busy = t => { let o = d.getElementById('abusy'); if (!t) { o && o.remove(); return; } if (!o) { o = d.createElement('div'); o.id = 'abusy'; d.body.append(o); } o.innerHTML = `<div><i class="fa-solid fa-spinner fa-spin"></i><b>${esc(t)}</b></div>`; };

  /* Tableau de bord */
  function tdb() {
    const n = counts(), A2 = R.annee_inscriptions || '2027-2028';
    const insA = DB.ins.filter(x => x.annee === A2);
    const famA = new Set(insA.map(x => x.famille_id));
    const paid = new Set(insA.filter(x => /pay|regl/i.test(x.paiement || '')).map(x => x.famille_id));
    const card = (v, l, i, tab, k = '') => `<button class="kpi ${k}" data-tab="${tab}"><i class="fa-solid ${i}"></i><b>${v}</b><span>${l}</span></button>`;
    const recent = [
      ...DB.dems.slice(0, 8).map(x => ({ t: x.created_at, h: `<b>${esc(famille(x.famille_id).nom)}</b> · ${TYPE[x.type]}${x.details?.mois ? ' (' + esc(x.details.mois) + ')' : ''}`, k: x.statut === 'en_attente' ? badge('À traiter', 'wait') : badge('Traitée', 'ok') })),
      ...DB.docs.filter(x => x.sens === 'parent').slice(0, 8).map(x => ({ t: x.created_at, h: `<b>${esc(famille(x.famille_id).nom)}</b> · a déposé « ${esc(x.titre)} »`, k: x.statut === 'recu' ? badge('À vérifier', 'wait') : badge('Vérifié', 'ok') })),
      ...insA.slice(0, 8).map(x => ({ t: x.created_at, h: `<b>${esc(famille(x.famille_id).nom)}</b> · inscription ${esc((DB.enf.find(e => e.id === x.enfant_id) || {}).prenom)} en ${esc(CLS[x.classe] || x.classe)}`, k: '' }))
    ].sort((a, b) => b.t.localeCompare(a.t)).slice(0, 12);
    return `<h1>Tableau de bord</h1>
      <div class="kpis">${card(n.dem, 'demandes à traiter', 'fa-inbox', 'demandes', n.dem ? 'hot' : '')}${card(n.doc, 'documents à vérifier', 'fa-file-circle-check', 'documents', n.doc ? 'hot' : '')}
      ${card(famA.size, 'familles inscrites ' + A2, 'fa-pen-to-square', 'inscriptions')}${card(paid.size + ' / ' + famA.size, 'frais d’inscription payés', 'fa-euro-sign', 'inscriptions')}
      ${card(DB.fam.length, 'familles dans la base', 'fa-people-roof', 'familles')}${card(DB.enf.length, 'enfants', 'fa-children', 'familles')}</div>
      <h2>Dernières activités</h2><ul class="feed">${recent.map(r => `<li><span class="t">${fmtDH(r.t)}</span><span>${r.h}</span>${r.k}</li>`).join('') || '<li class="hint">Rien pour l’instant.</li>'}</ul>
      <p class="hint"><i class="fa-solid fa-envelope"></i> Chaque nouvelle demande, chaque document déposé et chaque inscription vous est aussi signalé par e-mail à ${esc(R.email_admin || 'contact@pardesshannah.fr')}.</p>`;
  }

  /* ---------- Demandes ---------- */
  const proposition = (dm) => {
    const fid = dm.famille_id, annee = dm.annee || R.annee_en_cours;
    const kids = enfantsDe(fid).map(e => { const o = optsDe(e, annee); return { prenom: e.prenom, classe: classeDe(e, annee), car: !!o.car, garde: !!o.garde }; });
    const insA = DB.ins.filter(x => x.famille_id === fid && x.annee === annee);
    const deja = insA.length && insA.some(x => /pay|regl/i.test(x.paiement || '')) ? (insA[0].montant_a_regler || 0) : 0;
    const bourse = DB.dems.find(x => x.famille_id === fid && x.type === 'bourse' && x.statut === 'traitee' && x.annee === annee);
    const cal = P.calcul(kids, { mois: +(R.mois_echeancier || 10), dejaRegle: deja, bourse: bourse ? +(bourse.details?.montant_accorde || 0) : 0 });
    return { ...cal, kids };
  };
  const getEdit = dm => S.edit[dm.id] || (S.edit[dm.id] = { lignes: (dm.proposition?.lignes || proposition(dm).lignes).map(l => ({ ...l })) });
  function demandes() {
    const L = DB.dems.filter(x => S.fil === 'tout' || (S.fil === 'attente' ? x.statut === 'en_attente' : x.statut !== 'en_attente'));
    const fil = `<div class="fil">${[['attente', 'À traiter'], ['faites', 'Traitées'], ['tout', 'Toutes']].map(([k, l]) => `<button data-fil="${k}" aria-pressed="${S.fil === k}">${l}</button>`).join('')}</div>`;
    return `<h1>Demandes des parents</h1>${fil}${L.length ? L.map(demCard).join('') : '<p class="empty">Aucune demande ici.</p>'}`;
  }
  function demCard(dm) {
    const f = famille(dm.famille_id), done = dm.statut !== 'en_attente';
    const head = `<div class="dh"><div><b>Famille ${esc(f.nom)}</b><small>${TYPE[dm.type]}${dm.details?.mois ? ' – ' + esc(dm.details.mois) : ''} · ${esc(dm.annee || '')} · demandée le ${fmtDH(dm.created_at)} · ${esc(dm.email || mailDe(dm.famille_id))}</small></div>
      ${dm.statut === 'en_attente' ? badge('À traiter', 'wait') : dm.statut === 'traitee' ? badge('Traitée le ' + fmtD(dm.traite_le), 'ok') : badge('Refusée', 'ko')}</div>`;
    if (dm.type === 'bourse') {
      const x = dm.details || {};
      return `<article class="card">${head}<dl class="kv"><dt>Enfants à charge</dt><dd>${esc(x.enfants || '—')}</dd><dt>Revenus nets / mois</dt><dd>${x.revenus ? eur(x.revenus) : '—'}</dd><dt>Loyer / crédit</dt><dd>${x.logement ? eur(x.logement) : '—'}</dd><dt>Peut payer / an</dt><dd>${x.capacite ? eur(x.capacite) : '—'}</dd><dt>Explication</dt><dd>${esc(x.explication || '—')}</dd></dl>
        ${docsFam(dm.famille_id, 'bourse')}
        ${done ? `<p>Réduction accordée : <b>${eur(x.montant_accorde || 0)}</b> ${dm.reponse ? '· ' + esc(dm.reponse) : ''}</p>` : `<div class="row"><label>Réduction annuelle accordée (€)<input type="number" min="0" step="10" id="bm-${dm.id}"></label><label class="grow">Message à la famille (facultatif)<input id="br-${dm.id}"></label></div>
        <div class="acts"><button class="btn p" data-a="bourse-ok" data-id="${dm.id}"><i class="fa-solid fa-check"></i>Accorder</button><button class="btn ln" data-a="refuser" data-id="${dm.id}"><i class="fa-solid fa-xmark"></i>Refuser</button></div>`}</article>`;
    }
    if (/facture/.test(dm.type)) {
      const p = proposition(dm), ed = getEdit(dm);
      const tot = ed.lignes.reduce((s, l) => s + (+l.montant || 0), 0), nb = +(R.mois_echeancier || 10), mens = Math.floor(tot / nb * 100) / 100;
      const kidsTxt = p.kids.map(k => `${esc(k.prenom)} (${esc(CLS[k.classe] || k.classe || 'classe inconnue')}${k.car ? ', car' : ''}${k.garde ? ', garderie/étude' : ''})`).join(' · ');
      const doc = dm.document_id && DB.docs.find(x => x.id === dm.document_id);
      return `<article class="card">${head}<p class="hint"><i class="fa-solid fa-children"></i> ${kidsTxt || 'Aucun enfant trouvé'}${p.ignores.length ? ` <b class="warn">· Classe inconnue pour : ${esc(p.ignores.join(', '))} (non comptés)</b>` : ''}</p>
        ${done ? `<p>Montant facturé : <b>${eur(dm.proposition?.total)}</b>${dm.type === 'facture_mensuelle' ? ` · mensualité <b>${eur(dm.proposition?.montantMois)}</b>` : ''} ${doc ? `<button class="lnk" data-a="open" data-path="${esc(doc.chemin)}"><i class="fa-solid fa-file-pdf"></i>Voir la facture</button>` : ''}</p>` : `
        <p class="sug"><i class="fa-solid fa-wand-magic-sparkles"></i> Calcul proposé d’après les tarifs, les classes et les options. Vérifiez, corrigez si besoin, puis validez.</p>
        <table class="lines"><thead><tr><th>Désignation</th><th>Montant (€)</th><th></th></tr></thead><tbody>
        ${ed.lignes.map((l, i) => `<tr><td><input data-l="${dm.id}:${i}:libelle" value="${esc(l.libelle)}"></td><td><input type="number" step="0.01" data-l="${dm.id}:${i}:montant" value="${l.montant}"></td><td><button class="lnk" data-a="del-l" data-id="${dm.id}" data-i="${i}" title="Supprimer la ligne"><i class="fa-solid fa-trash"></i></button></td></tr>`).join('')}
        </tbody><tfoot><tr><td><button class="lnk" data-a="add-l" data-id="${dm.id}"><i class="fa-solid fa-plus"></i>Ajouter une ligne</button></td><td colspan="2"></td></tr>
        <tr class="tot"><td>Total annuel proposé</td><td>${eur(tot)}</td><td></td></tr>
        <tr><td>Soit par mois (${nb} mensualités, sept. → juin)</td><td>${eur(mens)}</td><td></td></tr></tfoot></table>
        <div class="acts"><button class="btn ln" data-a="apercu" data-id="${dm.id}"><i class="fa-solid fa-eye"></i>Aperçu du PDF</button>
        <button class="btn ln" data-a="recalc" data-id="${dm.id}"><i class="fa-solid fa-calculator"></i>Recalculer</button>
        <button class="btn p" data-a="valider" data-id="${dm.id}"><i class="fa-solid fa-check"></i>Valider, créer et envoyer la facture</button>
        <button class="btn ln" data-a="refuser" data-id="${dm.id}"><i class="fa-solid fa-xmark"></i>Refuser</button></div>`}</article>`;
    }
    return `<article class="card">${head}<p>${esc(JSON.stringify(dm.details))}</p>${done ? '' : `<div class="acts"><button class="btn p" data-a="fait" data-id="${dm.id}">Marquer comme traitée</button></div>`}</article>`;
  }
  const docsFam = (fid, cat) => { const L = DB.docs.filter(x => x.famille_id === fid && x.sens === 'parent' && (!cat || x.categorie === cat)); return L.length ? `<ul class="mini">${L.map(x => `<li><i class="fa-solid fa-paperclip"></i>${esc(x.titre)} <button class="lnk" data-a="open" data-path="${esc(x.chemin)}">Voir</button></li>`).join('')}</ul>` : `<p class="hint">Aucun justificatif déposé pour l’instant.</p>`; };

  const factureBlob = async (dm, numero) => {
    const ed = getEdit(dm), f = famille(dm.famille_id), lignes = ed.lignes.map(l => ({ libelle: l.libelle, montant: +l.montant || 0 }));
    const total = lignes.reduce((s, l) => s + l.montant, 0), nb = +(R.mois_echeancier || 10);
    const mens = Math.floor(total / nb * 100) / 100;
    const par = parentsDe(dm.famille_id).find(p => p.qualite === 'pere') || parentsDe(dm.famille_id)[0];
    const blob = await P.facture({ R, numero, famille: f, parent: par, annee: dm.annee || R.annee_en_cours, lignes, total, type: dm.type, mois: dm.details?.mois, montantMois: mens, nbMois: nb, enfants: proposition(dm).kids.map(k => k.prenom) });
    return { blob, total, mens, lignes };
  };
  const dl = (blob, name) => { const u = URL.createObjectURL(blob); const a = d.createElement('a'); a.href = u; a.download = name; d.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); };

  /* ---------- Documents reçus ---------- */
  function documents() {
    const L = DB.docs.filter(x => x.sens === 'parent' && (S.fil === 'tout' || (S.fil === 'attente' ? x.statut === 'recu' : x.statut !== 'recu')));
    return `<h1>Documents déposés par les parents</h1><div class="fil">${[['attente', 'À vérifier'], ['faites', 'Vérifiés / refusés'], ['tout', 'Tous']].map(([k, l]) => `<button data-fil="${k}" aria-pressed="${S.fil === k}">${l}</button>`).join('')}</div>
      ${L.length ? `<table class="tbl"><thead><tr><th>Date</th><th>Famille</th><th>Document</th><th>Statut</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td>${fmtDH(x.created_at)}</td><td><button class="lnk" data-a="fam" data-id="${x.famille_id}">${esc(famille(x.famille_id).nom)}</button></td><td>${esc(x.titre)}<small>${esc(CAT[x.categorie] || x.categorie)}${x.note ? ' · ' + esc(x.note) : ''}</small></td>
        <td>${x.statut === 'recu' ? badge('À vérifier', 'wait') : x.statut === 'verifie' ? badge('Vérifié', 'ok') : badge('Refusé', 'ko')}</td>
        <td class="acts"><button class="btn ln sm" data-a="open" data-path="${esc(x.chemin)}"><i class="fa-solid fa-eye"></i>Voir</button>${x.statut === 'recu' ? `<button class="btn p sm" data-a="doc-ok" data-id="${x.id}"><i class="fa-solid fa-check"></i>Vérifié</button><button class="btn ln sm" data-a="doc-ko" data-id="${x.id}"><i class="fa-solid fa-xmark"></i>Refuser</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Aucun document ici.</p>'}`;
  }

  /* ---------- Inscriptions ---------- */
  function inscriptions() {
    const years = [...new Set(DB.ins.map(x => x.annee).concat([S.annee]))].sort().reverse();
    const L = DB.ins.filter(x => x.annee === S.annee && (!S.q || famille(x.famille_id).nom?.toLowerCase().includes(S.q.toLowerCase())));
    const byCl = CLASSES.map(k => [k, L.filter(x => x.classe === k && x.statut !== 'refusee').length]);
    return `<h1>Inscriptions</h1><div class="row"><label>Année<select data-s="annee">${years.map(y => `<option ${y === S.annee ? 'selected' : ''}>${y}</option>`).join('')}</select></label><label class="grow">Rechercher une famille<input data-s="q" value="${esc(S.q)}" placeholder="Nom de famille"></label><button class="btn ln" data-a="csv"><i class="fa-solid fa-file-csv"></i>Exporter (Excel)</button></div>
      <div class="chips">${byCl.map(([k, n]) => `<span>${esc(CLS[k] || k)} <b>${n}</b></span>`).join('')}</div>
      ${L.length ? `<table class="tbl"><thead><tr><th>Reçue le</th><th>Famille</th><th>Enfant</th><th>Classe</th><th>Type</th><th>Frais</th><th>Paiement</th><th>Statut</th></tr></thead><tbody>${L.map(x => { const e = DB.enf.find(y => y.id === x.enfant_id) || {};
        return `<tr><td>${fmtD(x.created_at)}</td><td><button class="lnk" data-a="fam" data-id="${x.famille_id}">${esc(famille(x.famille_id).nom)}</button></td><td>${esc(e.prenom)}</td><td>${esc(CLS[x.classe] || x.classe)}</td><td>${x.type === 'reinscription' ? 'Réinscription' : 'Première'}</td><td>${x.montant_a_regler ? eur(x.montant_a_regler) : ''}</td>
        <td><select data-ins="${x.id}:paiement">${['en attente', 'payé', 'à rembourser'].map(o => `<option ${o === x.paiement || (o === 'payé' && /pay/i.test(x.paiement || '')) ? 'selected' : ''}>${o}</option>`).join('')}</select></td>
        <td><select data-ins="${x.id}:statut">${[['envoyee', 'À étudier'], ['validee', 'Validée'], ['refusee', 'Refusée']].map(([k, l]) => `<option value="${k}" ${k === x.statut ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Aucune inscription pour cette année.</p>'}
      <p class="hint">Le paiement en ligne (Stripe) apparaît dans Stripe → Transactions, avec l’e-mail du parent. Marquez ici « payé » une fois vérifié.</p>`;
  }

  /* ---------- Familles ---------- */
  function familles() {
    if (S.fam) return ficheFamille(S.fam);
    const q = S.q.toLowerCase();
    const L = DB.fam.filter(f => !q || (f.nom || '').toLowerCase().includes(q) || parentsDe(f.id).some(p => (p.email || '').toLowerCase().includes(q) || (p.prenom || '').toLowerCase().includes(q)) || enfantsDe(f.id).some(e => (e.prenom || '').toLowerCase().includes(q)))
      .sort((a, b) => (a.nom || '').localeCompare(b.nom || ''));
    return `<h1>Familles <small>${DB.fam.length}</small></h1><div class="row"><label class="grow">Rechercher (nom, prénom, e-mail)<input data-s="q" value="${esc(S.q)}" placeholder="Ex. Cohen"></label></div>
      <table class="tbl"><thead><tr><th>Famille</th><th>Enfants</th><th>Contact</th><th></th></tr></thead><tbody>${L.slice(0, 300).map(f => { const p = parentsDe(f.id);
        return `<tr><td><b>${esc(f.nom)}</b></td><td>${enfantsDe(f.id).map(e => `${esc(e.prenom)} <small>${esc(CLS[classeDe(e, R.annee_en_cours)] || classeDe(e, R.annee_en_cours) || '')}</small>`).join('<br>')}</td><td>${p.filter(x => x.email || x.telephone).map(x => `${esc(x.email || '')} ${x.telephone ? '· ' + esc(x.telephone) : ''}`).join('<br>')}</td><td><button class="btn ln sm" data-a="fam" data-id="${f.id}">Ouvrir</button></td></tr>`; }).join('')}</tbody></table>`;
  }
  function ficheFamille(id) {
    const f = famille(id), P2 = parentsDe(id), E2 = enfantsDe(id);
    const docs = DB.docs.filter(x => x.famille_id === id), dems = DB.dems.filter(x => x.famille_id === id), ins = DB.ins.filter(x => x.famille_id === id);
    return `<p><button class="lnk" data-a="fam-close"><i class="fa-solid fa-arrow-left"></i>Toutes les familles</button></p><h1>Famille ${esc(f.nom)}</h1>
      <div class="grid2"><section class="card"><h2>Parents</h2>${P2.map(p => `<p><b>${esc(p.prenom || '')} ${esc(p.nom || '')}</b> <small>${esc(p.qualite || '')}</small><br>${esc(p.email || '')} ${p.telephone ? '· ' + esc(p.telephone) : ''}${p.profession ? '<br><small>' + esc(p.profession) + '</small>' : ''}</p>`).join('') || '<p class="hint">—</p>'}
        <p><small>${esc([f.adresse, f.code_postal, f.ville].filter(Boolean).join(', '))}</small></p></section>
      <section class="card"><h2>Enfants</h2>${E2.map(e => `<p><b>${esc(e.prenom)} ${esc(e.nom || '')}</b> · ${e.sexe === 'F' ? 'fille' : e.sexe === 'G' ? 'garçon' : ''} ${e.date_naissance ? '· née le ' + fmtD(e.date_naissance) : ''}<br><small>Classe ${esc(R.annee_en_cours)} : ${esc(CLS[classeDe(e, R.annee_en_cours)] || classeDe(e, R.annee_en_cours) || '—')}</small> <button class="lnk" data-a="certif" data-id="${e.id}"><i class="fa-solid fa-file-pdf"></i>Certificat</button></p>`).join('') || '<p class="hint">—</p>'}</section></div>
      <section class="card"><h2>Inscriptions</h2>${ins.map(x => `<p>${esc(x.annee)} · ${esc((E2.find(e => e.id === x.enfant_id) || {}).prenom)} · ${esc(CLS[x.classe] || x.classe)} · ${esc(x.statut)} · paiement ${esc(x.paiement)}</p>`).join('') || '<p class="hint">Aucune.</p>'}</section>
      <section class="card"><h2>Documents</h2>${docs.map(x => `<p>${fmtD(x.created_at)} · ${x.sens === 'parent' ? 'Déposé par la famille' : 'Envoyé par l’école'} · <b>${esc(x.titre)}</b> <button class="lnk" data-a="open" data-path="${esc(x.chemin)}">Voir</button></p>`).join('') || '<p class="hint">Aucun.</p>'}
        <form class="row" data-f="ecole"><input type="hidden" name="famille" value="${id}"><label class="grow">Envoyer un document à cette famille (le parent est prévenu par e-mail)<input name="titre" placeholder="Titre du document" required></label><input type="hidden" name="categorie" value="autre"><label>Fichier<input type="file" name="fichier" accept="application/pdf,image/*" required></label><button class="btn p">Envoyer</button></form></section>
      <section class="card"><h2>Demandes</h2>${dems.map(x => `<p>${fmtD(x.created_at)} · ${TYPE[x.type]} · ${esc(x.statut)}</p>`).join('') || '<p class="hint">Aucune.</p>'}</section>`;
  }

  /* ---------- Documents de l'école ---------- */
  function ecole() {
    const L = DB.docs.filter(x => x.sens === 'ecole' && !x.famille_id);
    return `<h1>Documents de l’école</h1><p class="hint">Calendrier scolaire, listes de fournitures, circulaires… Ils apparaissent dans l’espace parents, rubrique « Calendrier et fournitures ». Pour une classe précise, seuls les parents de cette classe les voient.</p>
      <form class="card row" data-f="ecole"><label class="grow">Titre<input name="titre" placeholder="Ex. Calendrier scolaire 2026-2027" required></label>
      <label>Rubrique<select name="categorie"><option value="calendrier">Calendrier scolaire</option><option value="fournitures">Fournitures scolaires</option><option value="circulaire">Circulaire / information</option></select></label>
      <label>Pour<select name="classe"><option value="">Toutes les classes</option>${CLASSES.map(k => `<option value="${k}">${esc(CLS[k] || k)}</option>`).join('')}</select></label>
      <label>Fichier (PDF ou image)<input type="file" name="fichier" accept="application/pdf,image/*" required></label><button class="btn p"><i class="fa-solid fa-upload"></i>Publier</button></form>
      ${L.length ? `<table class="tbl"><thead><tr><th>Publié le</th><th>Titre</th><th>Rubrique</th><th>Classe</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td>${fmtD(x.created_at)}</td><td>${esc(x.titre)}</td><td>${esc(CAT[x.categorie] || x.categorie)}</td><td>${esc(x.classe ? (CLS[x.classe] || x.classe) : 'Toutes')}</td><td class="acts"><button class="btn ln sm" data-a="open" data-path="${esc(x.chemin)}">Voir</button><button class="btn ln sm" data-a="doc-del" data-id="${x.id}"><i class="fa-solid fa-trash"></i>Retirer</button></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Aucun document publié.</p>'}`;
  }
  const uploadEcole = async f => {
    const file = f.fichier.files[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) return say('Fichier trop lourd (10 Mo maximum).', 'err');
    busy('Envoi du document…');
    try {
      const fam = f.famille ? f.famille.value : '';
      const safe = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').slice(-60);
      const path = fam ? `famille/${fam}/ecole-${Date.now()}-${safe}` : `ecole/${Date.now()}-${safe}`;
      const up = await c.storage.from('documents').upload(path, file, { contentType: file.type || 'application/octet-stream' });
      if (up.error) throw up.error;
      const row = { sens: 'ecole', categorie: f.categorie.value, titre: f.titre.value.trim(), chemin: path, statut: 'publie', annee: R.annee_en_cours };
      if (fam) row.famille_id = fam; else if (f.classe && f.classe.value) row.classe = f.classe.value;
      const { error } = await c.from('documents').insert(row); if (error) throw error;
      await load(); busy(); say(fam ? 'Document envoyé à la famille (prévenue par e-mail).' : 'Document publié pour les parents.');
    } catch (x) { busy(); say('L’envoi n’a pas fonctionné : ' + (x.message || x), 'err'); }
  };

  /* ---------- Réglages ---------- */
  const RG = [['nom_ecole', 'Nom de l’école (documents)'], ['adresse_ecole', 'Adresse'], ['telephone_ecole', 'Téléphone'], ['email_admin', 'E-mail qui reçoit les notifications'], ['signataire', 'Signataire des certificats'], ['fonction_signataire', 'Fonction du signataire'], ['ville_signature', 'Ville (« Fait à … »)'],
    ['association', 'Nom de l’association (bas des factures)'], ['siret', 'SIRET de l’association'], ['mentions_facture', 'Mentions légales des factures'], ['annee_en_cours', 'Année scolaire en cours'], ['annee_inscriptions', 'Année des inscriptions'], ['mois_echeancier', 'Nombre de mensualités']];
  function reglages() {
    return `<h1>Réglages</h1><form class="card" data-f="reglages"><div class="g2">${RG.map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(R[k] || '')}"></label>`).join('')}</div><button class="btn p"><i class="fa-solid fa-floppy-disk"></i>Enregistrer</button></form>
      <p class="hint">Ces informations apparaissent sur les certificats de scolarité et les factures. Pensez à compléter le nom de l’association et le SIRET avant d’envoyer les premières factures.</p>`;
  }
  const saveReglages = async f => {
    busy('Enregistrement…');
    const rows = RG.map(([k]) => ({ cle: k, valeur: f[k].value.trim() }));
    const { error } = await c.from('reglages').upsert(rows, { onConflict: 'cle' });
    await load(); busy(); say(error ? 'Erreur : ' + error.message : 'Réglages enregistrés.', error ? 'err' : 'ok');
  };

  /* ---------- Actions ---------- */
  app.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.l) { const [id, i, k] = t.dataset.l.split(':'); const dm = DB.dems.find(x => x.id === id); getEdit(dm).lignes[+i][k] = k === 'montant' ? t.value : t.value; clearTimeout(t._r); t._r = setTimeout(() => { const pos = t.selectionStart; render(); const n = app.querySelector(`[data-l="${t.dataset.l}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } }, 700); }
    if (t.dataset.s === 'q') { S.q = t.value; clearTimeout(t._r); t._r = setTimeout(() => { render(); const n = app.querySelector('[data-s="q"]'); n && (n.focus(), n.setSelectionRange(n.value.length, n.value.length)); }, 350); }
  });
  app.addEventListener('change', async e => {
    const t = e.target;
    if (t.dataset.s === 'annee') { S.annee = t.value; render(); }
    if (t.dataset.ins) { const [id, k] = t.dataset.ins.split(':'); const { error } = await c.from('inscriptions').update({ [k]: t.value }).eq('id', id); if (error) say('Erreur : ' + error.message, 'err'); else { const x = DB.ins.find(y => y.id === id); x[k] = t.value; say('Enregistré.'); } }
  });
  app.addEventListener('click', async e => {
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.dataset.tab) { S.tab = b.dataset.tab; S.fam = null; S.q = ''; S.fil = 'attente'; history.replaceState(null, '', '#' + S.tab); render(); scrollTo(0, 0); return; }
    if (b.dataset.fil) { S.fil = b.dataset.fil; render(); return; }
    const a = b.dataset.a; if (!a) return; e.preventDefault();
    const dm = b.dataset.id && DB && DB.dems.find(x => x.id === b.dataset.id);
    try {
      if (a === 'back') loginView('mail');
      if (a === 'logout') { await A.signOut(); location.reload(); }
      if (a === 'reload') { busy('Actualisation…'); await load(); busy(); render(); }
      if (a === 'open') { const w = window.open('', '_blank'); const { data, error } = await c.storage.from('documents').createSignedUrl(b.dataset.path, 900); if (error) { w && w.close(); return say('Fichier introuvable.', 'err'); } if (w) w.location = data.signedUrl; else location.href = data.signedUrl; }
      if (a === 'fam') { S.tab = 'familles'; S.fam = b.dataset.id; render(); scrollTo(0, 0); }
      if (a === 'fam-close') { S.fam = null; render(); }
      if (a === 'add-l') { getEdit(dm).lignes.push({ libelle: 'Autre', montant: 0 }); render(); }
      if (a === 'del-l') { getEdit(dm).lignes.splice(+b.dataset.i, 1); render(); }
      if (a === 'recalc') { delete S.edit[dm.id]; dm.proposition = null; render(); }
      if (a === 'apercu') { busy('Création de l’aperçu…'); const { blob } = await factureBlob(dm, 'APERÇU'); busy(); dl(blob, `Apercu-facture-${famille(dm.famille_id).nom}.pdf`); }
      if (a === 'valider') {
        if (!R.association) { if (!confirm('Le nom de l’association n’est pas encore rempli dans les Réglages (il apparaît en bas des factures). Continuer quand même ?')) return; }
        busy('Création de la facture…');
        const { data: numero, error: e1 } = await c.rpc('prochain_numero_facture'); if (e1) throw e1;
        const { blob, total, mens, lignes } = await factureBlob(dm, numero);
        const path = `famille/${dm.famille_id}/facture-${numero}.pdf`;
        const up = await c.storage.from('documents').upload(path, blob, { contentType: 'application/pdf' }); if (up.error) throw up.error;
        const titre = `${dm.type === 'facture_mensuelle' ? 'Facture mensuelle' + (dm.details?.mois ? ' – ' + dm.details.mois : '') : 'Facture annuelle'} ${dm.annee || ''} · N° ${numero}`;
        const { data: doc, error: e2 } = await c.from('documents').insert({ famille_id: dm.famille_id, sens: 'ecole', categorie: 'facture', titre, chemin: path, statut: 'publie', annee: dm.annee, demande_id: dm.id }).select().single(); if (e2) throw e2;
        const { error: e3 } = await c.from('demandes').update({ statut: 'traitee', traite_le: new Date().toISOString(), document_id: doc.id, proposition: { lignes, total, montantMois: mens, numero } }).eq('id', dm.id); if (e3) throw e3;
        delete S.edit[dm.id]; await load(); busy(); say(`Facture N° ${numero} créée et envoyée à la famille ${famille(dm.famille_id).nom} (prévenue par e-mail).`);
      }
      if (a === 'refuser') {
        const motif = prompt('Motif du refus (il sera envoyé à la famille) :', ''); if (motif === null) return;
        busy('Enregistrement…'); const { error } = await c.from('demandes').update({ statut: 'refusee', reponse: motif, traite_le: new Date().toISOString() }).eq('id', dm.id); if (error) throw error; await load(); busy(); say('Demande refusée, la famille est prévenue.');
      }
      if (a === 'bourse-ok') {
        const m = +(d.getElementById('bm-' + dm.id).value || 0), r = d.getElementById('br-' + dm.id).value;
        if (!m && !confirm('Aucun montant indiqué. Accorder quand même ?')) return;
        busy('Enregistrement…'); const { error } = await c.from('demandes').update({ statut: 'traitee', reponse: r || ('Bourse accordée : réduction de ' + eur(m) + ' sur la scolarité.'), traite_le: new Date().toISOString(), details: { ...dm.details, montant_accorde: m } }).eq('id', dm.id); if (error) throw error;
        await load(); busy(); say('Bourse accordée. La réduction sera proposée automatiquement sur les factures de cette famille.');
      }
      if (a === 'fait') { const { error } = await c.from('demandes').update({ statut: 'traitee', traite_le: new Date().toISOString() }).eq('id', dm.id); if (error) throw error; await load(); render(); }
      if (a === 'doc-ok' || a === 'doc-ko') {
        const note = a === 'doc-ko' ? prompt('Pourquoi ce document est-il refusé ? (visible par la famille)', 'Document illisible ou incomplet') : null; if (a === 'doc-ko' && note === null) return;
        const { error } = await c.from('documents').update({ statut: a === 'doc-ok' ? 'verifie' : 'refuse', note }).eq('id', b.dataset.id); if (error) throw error; await load(); say(a === 'doc-ok' ? 'Document marqué comme vérifié.' : 'Document refusé.');
      }
      if (a === 'doc-del') {
        if (!confirm('Retirer ce document de l’espace parents ?')) return;
        const x = DB.docs.find(y => y.id === b.dataset.id); await c.storage.from('documents').remove([x.chemin]); const { error } = await c.from('documents').delete().eq('id', x.id); if (error) throw error; await load(); say('Document retiré.');
      }
      if (a === 'certif') { const e2 = DB.enf.find(x => x.id === b.dataset.id); busy('Création du certificat…'); const blob = await P.certificat({ R, enfant: e2, classe: classeDe(e2, R.annee_en_cours), annee: R.annee_en_cours }); busy(); dl(blob, `Certificat-${e2.prenom}.pdf`); }
      if (a === 'csv') {
        const L = DB.ins.filter(x => x.annee === S.annee);
        const rows = [['Famille', 'Enfant', 'Classe', 'Type', 'Statut', 'Paiement', 'Frais', 'E-mail', 'Reçue le']].concat(L.map(x => { const e2 = DB.enf.find(y => y.id === x.enfant_id) || {}; return [famille(x.famille_id).nom, e2.prenom, CLS[x.classe] || x.classe, x.type, x.statut, x.paiement, x.montant_a_regler || '', mailDe(x.famille_id), fmtD(x.created_at)]; }));
        const csv = '\ufeff' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
        dl(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `inscriptions-${S.annee}.csv`);
      }
    } catch (x) { busy(); say('Erreur : ' + (x.message || x), 'err'); }
  });
  addEventListener('hashchange', () => { const t = location.hash.slice(1); if (DB && TABS.some(x => x[0] === t)) { S.tab = t; S.fam = null; render(); } });

  const safeStart = () => start().catch(x => { app.innerHTML = `<div class="login"><h1>Connexion impossible</h1><p>${esc(x.message || x)}</p><button class="btn p" onclick="location.reload()">Réessayer</button></div>`; });
  const wait = () => (window.PardessAuth && window.PardessDocs) ? (A = window.PardessAuth, P = window.PardessDocs, safeStart()) : setTimeout(wait, 60);
  wait();
})();
