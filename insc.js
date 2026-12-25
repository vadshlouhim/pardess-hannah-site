/* ===== Pardess · Inscription / Réinscription et Espace parents =====
   Liens de paiement Stripe (à coller quand le compte Stripe de l'association sera prêt) :
   un lien pour 50 € et un lien pour 150 €. Dans Stripe, l'adresse de retour après
   paiement doit être : https://VOTRE-SITE/inscription.html?paiement=ok
   Tant que ces liens sont vides, le paiement est simulé (mode démonstration). */
const STRIPE = { LINK_50: "https://buy.stripe.com/4gM6oG2Psesj92Tf8N1gs00", LINK_150: "https://buy.stripe.com/00wdR8gGi5VN92T6Ch1gs01" };

{
const d = document, app = d.getElementById('papp'), A = window.PardessAuth;
const TARIF = { t: [0, 4300, 8100, 11400, 13900], sixieme: 4600, cantine: 800, car: 1300, garderie: 450, etude: 500, insc: 50, secu: 100, caution: 420 };
const CLASSES = ['Petite section', 'Moyenne section', 'Grande section', 'CP', 'CE1', 'CE2', 'CM1', 'CM2', '6e (filles)'];
const CLASSES_HE = ['גן 1', 'גן 2', 'גן 3', 'כיתה א׳', 'כיתה ב׳', 'כיתה ג׳', 'כיתה ד׳', 'כיתה ה׳', 'כיתה ו׳ (בנות)'];
const MATER = c => CLASSES.indexOf(c) > -1 && CLASSES.indexOf(c) < 3;
const eur = n => n.toLocaleString('fr-FR') + ' €';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- État, gardé dans l'onglet du navigateur (pour revenir de la page de paiement) ---------- */
const KEY = 'pardess_insc';
const blank = () => ({ type: null, step: 0, verified: false, email: '', pw: '', pere: {}, mere: {}, fam: { situation: '' }, enfants: [{}], recup: {}, urg: {}, aut: {}, montant: null, reglement: false, signature: '', sent: false });
let D; try { D = JSON.parse(sessionStorage.getItem(KEY)) || blank(); } catch { D = blank(); }
let lang = sessionStorage.getItem('pardess_lang') || 'fr';
const save = () => sessionStorage.setItem(KEY, JSON.stringify(D));
const tr = (fr, he) => lang === 'he' ? he : fr;
const hashSub = () => (location.hash.match(/^#espace\/?(\w*)/) || [])[1] || 'dossier';
const ui = { tab: /^#espace/.test(location.hash) ? 'espace' : 'insc', err: false, sub: hashSub(), code: false, msg: '', flash: null };

/* ---------- Petits composants ---------- */
const get = p => p.split('.').reduce((o, k) => o == null ? undefined : o[k], D);
const set = (p, v) => { const ks = p.split('.'); let o = D; ks.slice(0, -1).forEach(k => { o[k] = o[k] ?? {}; o = o[k]; }); o[ks.at(-1)] = v; save(); };
const field = (p, label, { req = 1, type = 'text', ph = '', full = 0, attrs = '' } = {}) => {
  const v = get(p) ?? '', bad = ui.err && req && !String(v).trim();
  return `<label class="f${full ? ' full' : ''}${bad ? ' bad' : ''}"><span>${label}${req ? ' <i>*</i>' : ''}</span><input type="${type}" data-p="${p}" value="${esc(v)}" placeholder="${esc(ph)}" ${req ? 'required' : ''} ${attrs}></label>`;
};
const select = (p, label, opts, { req = 1 } = {}) => {
  const v = get(p) ?? '', bad = ui.err && req && !v;
  return `<label class="f${bad ? ' bad' : ''}"><span>${label}${req ? ' <i>*</i>' : ''}</span><select data-p="${p}"><option value="">${tr('Choisir…', 'בחירה…')}</option>${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
};
const yn = (p, label, { req = 1 } = {}) => {
  const v = get(p), bad = ui.err && req && v === undefined;
  return `<div class="yn${bad ? ' bad' : ''}"><span>${label}${req ? ' <i>*</i>' : ''}</span><div><button type="button" data-yn="${p}" data-v="1" aria-pressed="${v === true}">${tr('Oui', 'כן')}</button><button type="button" data-yn="${p}" data-v="0" aria-pressed="${v === false}">${tr('Non', 'לא')}</button></div></div>`;
};

/* ---------- Règles des étapes : ce qui est obligatoire ---------- */
const STEPS = () => [tr('Parents', 'הורים'), tr('Enfants', 'ילדים'), tr('Options', 'אפשרויות'), tr('Paiement', 'תשלום')];
const filled = p => { const v = get(p); return v !== undefined && v !== null && String(v).trim() !== ''; };
const answered = p => get(p) === true || get(p) === false;
const REQ = [
  () => ['email', 'pere.nom', 'pere.prenom', 'pere.tel', 'pere.prof', 'mere.nom', 'mere.prenom', 'mere.tel', 'mere.prof', 'fam.adresse', 'fam.cp', 'fam.ville', 'fam.situation'].every(filled) && A.okMail(D.email) && (!D.pw || D.pw.length >= 8),
  () => D.enfants.length > 0 && D.enfants.every((e, i) => ['prenom', 'nom', 'sexe', 'ne', 'lieu', 'classe', 'allergies'].every(k => filled(`enfants.${i}.${k}`)) && ['pai', 'vaccins'].every(k => answered(`enfants.${i}.${k}`))),
  () => ['recup.nom', 'recup.tel', 'urg.nom', 'urg.tel'].every(filled) && ['aut.soins', 'aut.sorties', 'aut.photos'].every(answered),
  () => (D.montant === 50 || D.montant === 150) && D.reglement && filled('signature')
];
const stepOk = i => REQ[i]();
const maxStep = () => { let i = 0; while (i < 3 && stepOk(i)) i++; return i; };

/* ---------- Calcul du coût annuel ---------- */
function cost() {
  const kids = D.enfants.filter(e => e.classe);
  const six = kids.filter(e => e.classe === CLASSES[8]).length, autres = kids.length - six;
  const scol = autres ? (TARIF.t[Math.min(autres, 4)] + Math.max(0, autres - 4) * (TARIF.t[4] - TARIF.t[3])) : 0;
  const car = kids.filter(e => e.car).length * TARIF.car;
  const gard = kids.filter(e => e.garde).reduce((s, e) => s + (MATER(e.classe) ? TARIF.garderie : TARIF.etude), 0);
  const total = scol + six * TARIF.sixieme + car + gard + TARIF.secu + TARIF.insc;
  return { scol: scol + six * TARIF.sixieme, car, gard, total, n: kids.length };
}

/* ---------- Fenêtre de choix (plein écran) ---------- */
const chooser = () => `<div class="chooser" role="dialog" aria-modal="true" aria-labelledby="cht"><div class="ch-in">
  <div class="ch-top"><a href="index.html" class="ch-back">← ${tr('Retour au site', 'חזרה לאתר')}</a><button class="ch-lang" data-act="lang">${lang === 'he' ? 'Français' : 'עברית'}</button></div>
  <img src="img/logo-ecole.png" alt="" class="ch-logo"><h2 id="cht">${tr('Inscription 2027-2028', 'הרשמה לשנת 2027-2028')}</h2><p>${tr('Que souhaitez-vous faire ?', 'מה ברצונכם לעשות?')}</p>
  <div class="ch-btns">
   <button class="ch-b" data-act="type" data-v="new"><span class="ch-ic"><i class="fa-solid fa-seedling"></i></span><b>${tr('Première inscription', 'הרשמה ראשונה')}</b><small>${tr('Mon enfant n’est pas encore à l’école Pardess Hannah', 'ילדי עדיין לא לומד בבית הספר פרדס חנה')}</small></button>
   <button class="ch-b re" data-act="type" data-v="re"><span class="ch-ic"><i class="fa-solid fa-rotate"></i></span><b>${tr('Réinscription', 'הרשמה מחדש')}</b><small>${tr('Mon enfant est déjà scolarisé à l’école cette année', 'ילדי כבר לומד בבית הספר השנה')}</small></button>
  </div></div></div>`;

/* ---------- Réinscription : vérifier l'e-mail avec un code ---------- */
const verifyView = () => `<div class="pcard narrow"><span class="tag"><i class="fa-solid fa-rotate"></i>${tr('Réinscription', 'הרשמה מחדש')}</span>
  <h2>${tr('Retrouvons votre dossier', 'נאתר את התיק שלכם')}</h2>
  ${!ui.code ? `<p class="lead">${tr('Saisissez l’adresse e-mail utilisée lors de votre inscription. Vous recevez un code à 6 chiffres.', 'הזינו את כתובת הדוא״ל ששימשה בהרשמה. תקבלו קוד בן 6 ספרות.')}</p>
   <form data-form="sendcode" class="vf">${field('email', tr('Adresse e-mail', 'כתובת דוא״ל'), { type: 'email', attrs: 'autocomplete="email"' })}<button class="btn p"><i class="fa-solid fa-paper-plane"></i>${tr('Recevoir mon code', 'קבלת קוד')}</button></form>`
  : `<p class="lead">${tr('Code envoyé à', 'הקוד נשלח אל')} <b>${esc(D.email)}</b>.</p>${A.demo ? `<p class="demo">${tr('Mode démonstration : aucun e-mail n’est envoyé, tapez n’importe quel code à 6 chiffres.', 'מצב הדגמה: הקלידו כל קוד בן 6 ספרות.')}</p>` : ''}
   <form data-form="verify" class="vf"><label class="f"><span>${tr('Code reçu', 'הקוד שהתקבל')} <i>*</i></span><input class="code" name="code" inputmode="numeric" maxlength="10" autocomplete="one-time-code"></label><button class="btn p"><i class="fa-solid fa-unlock"></i>${tr('Continuer', 'המשך')}</button></form>
   <button class="lnk" data-act="recode">${tr('Changer d’adresse ou renvoyer un code', 'שינוי כתובת או שליחה חוזרת')}</button>`}
  ${ui.msg ? `<p class="msg err">${esc(ui.msg)}</p>` : ''}
  <button class="lnk" data-act="restart">← ${tr('Ce n’est pas une réinscription', 'זו לא הרשמה מחדש')}</button></div>`;

/* ---------- Les 4 étapes ---------- */
function stepView() {
  const st = STEPS(), mx = maxStep();
  let h = `<div class="pcard"><div class="phead"><span class="tag">${D.type === 're' ? `<i class="fa-solid fa-rotate"></i>${tr('Réinscription', 'הרשמה מחדש')}` : `<i class="fa-solid fa-seedling"></i>${tr('Première inscription', 'הרשמה ראשונה')}`} · 2027-2028</span><button class="lnk sm" data-act="restart">${tr('Changer', 'שינוי')}</button></div>
  <ol class="stp">${st.map((s, i) => `<li><button type="button" data-act="goto" data-i="${i}" class="${i === D.step ? 'on' : i < D.step && stepOk(i) ? 'done' : ''}" ${i > mx ? 'disabled' : ''} aria-current="${i === D.step ? 'step' : 'false'}"><b>${i < D.step && stepOk(i) ? '<i class="fa-solid fa-check"></i>' : i + 1}</b><span>${s}</span></button></li>`).join('')}</ol>
  <p class="stp-m">${tr('Étape', 'שלב')} ${D.step + 1} / 4 · <b>${st[D.step]}</b></p>
  <form id="sf" novalidate>`;
  if (D.prefilled && D.step < 3) h += `<p class="prefok"><i class="fa-solid fa-circle-check"></i>${tr('Nous avons rempli votre dossier avec les informations de l’année dernière. Vérifiez-les et corrigez ce qui a changé.', 'מילאנו את התיק לפי פרטי השנה שעברה. בדקו ותקנו מה שהשתנה.')}</p>`;
  if (D.step === 0) h += `
   <h3>${tr('Votre adresse e-mail', 'כתובת הדוא״ל שלכם')}</h3>
   <div class="g2">${field('email', tr('E-mail', 'דוא״ל'), { type: 'email', attrs: `autocomplete="email" ${D.verified ? 'readonly' : ''}` })}
    <label class="f${D.pw && D.pw.length < 8 && ui.err ? ' bad' : ''}"><span>${tr('Mot de passe', 'סיסמה')} <em>${tr('facultatif', 'רשות')}</em></span><input type="password" data-p="pw" value="${esc(D.pw)}" autocomplete="new-password" minlength="8" placeholder="${tr('8 caractères minimum', 'לפחות 8 תווים')}"></label></div>
   <p class="hint"><i class="fa-solid fa-key"></i>${tr('Choisissez un mot de passe pour créer votre accès à l’Espace parents : suivi du dossier, documents, calendrier. Sans mot de passe, vous pourrez toujours vous connecter avec un code reçu par e-mail.', 'בחרו סיסמה כדי ליצור גישה לאזור ההורים: מעקב אחר התיק, מסמכים ולוח שנה. ללא סיסמה תוכלו תמיד להתחבר עם קוד שיישלח בדוא״ל.')}</p>
   <h3>${tr('Le père', 'האב')}</h3><div class="g2">${field('pere.nom', tr('Nom', 'שם משפחה'))}${field('pere.prenom', tr('Prénom', 'שם פרטי'))}${field('pere.tel', tr('Téléphone portable', 'טלפון נייד'), { type: 'tel' })}${field('pere.prof', tr('Profession', 'מקצוע'))}</div>
   <h3>${tr('La mère', 'האם')}</h3><div class="g2">${field('mere.nom', tr('Nom de jeune fille', 'שם נעורים'))}${field('mere.prenom', tr('Prénom', 'שם פרטי'))}${field('mere.tel', tr('Téléphone portable', 'טלפון נייד'), { type: 'tel' })}${field('mere.prof', tr('Profession', 'מקצוע'))}</div>
   <h3>${tr('Adresse de la famille', 'כתובת המשפחה')}</h3><div class="g3">${field('fam.adresse', tr('Adresse', 'כתובת'), { full: 1 })}${field('fam.cp', tr('Code postal', 'מיקוד'), { attrs: 'inputmode="numeric"' })}${field('fam.ville', tr('Ville', 'עיר'))}${select('fam.situation', tr('Situation familiale', 'מצב משפחתי'), [['Mariés', tr('Mariés', 'נשואים')], ['Divorcés', tr('Divorcés', 'גרושים')], ['Séparés', tr('Séparés', 'פרודים')], ['Autre', tr('Autre', 'אחר')]])}</div>`;
  if (D.step === 1) {
    h += D.enfants.map((e, i) => `<div class="kid"><div class="kid-h"><h3>${tr('Enfant', 'ילד/ה')} ${i + 1}${e.prenom ? ' · ' + esc(e.prenom) : ''}</h3>${D.enfants.length > 1 ? `<button type="button" class="lnk sm" data-act="delkid" data-i="${i}"><i class="fa-solid fa-trash"></i>${tr('Retirer', 'הסרה')}</button>` : ''}</div>
     <div class="g3">${field(`enfants.${i}.prenom`, tr('Prénom', 'שם פרטי'))}${field(`enfants.${i}.nom`, tr('Nom', 'שם משפחה'))}${select(`enfants.${i}.sexe`, tr('Sexe', 'מין'), [['F', tr('Fille', 'בת')], ['G', tr('Garçon', 'בן')]])}
     ${field(`enfants.${i}.ne`, tr('Date de naissance', 'תאריך לידה'), { type: 'date' })}${field(`enfants.${i}.lieu`, tr('Lieu de naissance', 'מקום לידה'))}${select(`enfants.${i}.classe`, tr('Classe demandée en 2027-2028', 'כיתה מבוקשת 2027-2028'), CLASSES.map((c, k) => [c, lang === 'he' ? CLASSES_HE[k] : c]))}
     ${D.type === 'new' ? field(`enfants.${i}.etab`, tr('École actuelle', 'בית ספר נוכחי'), { req: 0 }) : ''}</div>
     <h4>${tr('Santé', 'בריאות')}</h4><div class="g3">${field(`enfants.${i}.allergies`, tr('Allergies', 'אלרגיות'), { ph: tr('« Aucune » si rien à signaler', '„אין” אם אין') })}${yn(`enfants.${i}.pai`, tr('PAI (projet d’accueil individualisé)', 'תוכנית קליטה אישית (PAI)'))}${yn(`enfants.${i}.vaccins`, tr('Vaccins obligatoires à jour', 'חיסוני חובה מעודכנים'))}${field(`enfants.${i}.medecin`, tr('Médecin traitant et téléphone', 'רופא מטפל וטלפון'), { req: 0, full: 1 })}</div></div>`).join('')
      + `<button type="button" class="btn ln add" data-act="addkid"><i class="fa-solid fa-plus"></i>${tr('Ajouter un enfant', 'הוספת ילד/ה')}</button>`;
  }
  if (D.step === 2) {
    h += `<h3>${tr('Services pour chaque enfant', 'שירותים לכל ילד')}</h3>` + D.enfants.map((e, i) => `<div class="opt"><b>${esc(e.prenom || tr('Enfant', 'ילד/ה') + ' ' + (i + 1))}</b>
      ${yn(`enfants.${i}.car`, tr(`Transport scolaire (car) · ${eur(TARIF.car)} / an`, `הסעות · ${eur(TARIF.car)} לשנה`), { req: 0 })}
      ${e.classe !== CLASSES[8] ? yn(`enfants.${i}.garde`, MATER(e.classe) ? tr(`Garderie après la classe · ${eur(TARIF.garderie)} / an`, `צהרון · ${eur(TARIF.garderie)} לשנה`) : tr(`Étude après la classe · ${eur(TARIF.etude)} / an`, `שעת לימוד · ${eur(TARIF.etude)} לשנה`), { req: 0 }) : ''}</div>`).join('')
      + `<h3>${tr('Personne autorisée à récupérer les enfants', 'אדם מורשה לאסוף את הילדים')}</h3><div class="g3">${field('recup.nom', tr('Nom et prénom', 'שם מלא'))}${field('recup.lien', tr('Lien avec l’enfant', 'קרבה לילד'), { req: 0, ph: tr('Grand-mère, voisin…', 'סבתא, שכן…') })}${field('recup.tel', tr('Téléphone', 'טלפון'), { type: 'tel' })}</div>
      <h3>${tr('Contact en cas d’urgence', 'איש קשר לחירום')}</h3><div class="g3">${field('urg.nom', tr('Nom et prénom', 'שם מלא'))}${field('urg.tel', tr('Téléphone', 'טלפון'), { type: 'tel' })}</div>
      <h3>${tr('Autorisations', 'אישורים')}</h3>${yn('aut.soins', tr('J’autorise l’école à soigner mon enfant en cas de petite blessure', 'אני מאשר/ת לטפל בילדי במקרה של פציעה קלה'))}${yn('aut.sorties', tr('J’autorise mon enfant à participer aux sorties scolaires', 'אני מאשר/ת לילדי להשתתף בטיולים'))}${yn('aut.photos', tr('J’autorise les photos de mon enfant pour la communication de l’école', 'אני מאשר/ת צילום ילדי לפרסומי בית הספר'))}`;
  }
  if (D.step === 3) {
    const c = cost();
    h += `<div class="sum"><div class="sum-l"><h3>${tr('Votre année 2027-2028', 'השנה שלכם 2027-2028')}</h3>
      <table>${[[tr(`Scolarité et cantine (${c.n} enfant${c.n > 1 ? 's' : ''})`, `שכר לימוד ומזנון (${c.n})`), c.scol], c.car ? [tr('Transport scolaire', 'הסעות'), c.car] : 0, c.gard ? [tr('Garderie / étude', 'צהרון / שעת לימוד'), c.gard] : 0, [tr('Frais de sécurité', 'דמי אבטחה'), TARIF.secu], [tr('Frais d’inscription', 'דמי הרשמה'), TARIF.insc]].filter(Boolean).map(([a, b]) => `<tr><td>${a}</td><td>${eur(b)}</td></tr>`).join('')}
      <tr class="tot"><td>${tr('Total annuel', 'סה״כ שנתי')}</td><td>${eur(c.total)}</td></tr></table>
      <p class="hint">${tr(`Le solde est réglé en mensualités, selon l’échéancier que l’école vous enverra. Un chèque de caution de ${eur(TARIF.caution)} par enfant est demandé à la rentrée.`, `היתרה תשולם בתשלומים חודשיים. צ׳ק פיקדון של ${eur(TARIF.caution)} לכל ילד יידרש בתחילת השנה.`)}</p></div>
     <div class="sum-r"><h3>${tr('À régler aujourd’hui', 'לתשלום היום')} <i>*</i></h3>
      <button type="button" class="pay${D.montant === 50 ? ' on' : ''}${ui.err && !D.montant ? ' bad' : ''}" data-act="montant" data-v="50"><span class="r"></span><span><b>50 €</b><small>${tr('Frais d’inscription. Les frais de sécurité sont étalés sur l’année.', 'דמי הרשמה. דמי האבטחה נפרסים על פני השנה.')}</small></span></button>
      <button type="button" class="pay${D.montant === 150 ? ' on' : ''}${ui.err && !D.montant ? ' bad' : ''}" data-act="montant" data-v="150"><span class="r"></span><span><b>150 €</b><small>${tr('Frais d’inscription et frais de sécurité réglés en une fois.', 'דמי הרשמה ודמי אבטחה בתשלום אחד.')}</small></span></button></div></div>
     <h3>${tr('Règlement et signature', 'תקנון וחתימה')}</h3>
     <details class="reg"><summary>${tr('Lire le règlement intérieur de l’école', 'קריאת תקנון בית הספר')}</summary><div>${window.PARDESS_REGLEMENT || ''}</div></details>
     <label class="chk${ui.err && !D.reglement ? ' bad' : ''}"><input type="checkbox" data-c="reglement" ${D.reglement ? 'checked' : ''}><span>${tr('J’ai lu et j’accepte le règlement intérieur de l’école', 'קראתי ואני מקבל/ת את תקנון בית הספר')} <i>*</i></span></label>
     <div class="g2">${field('signature', tr('Signature : votre nom et prénom', 'חתימה: שם מלא'))}</div>
     <p class="hint"><i class="fa-solid fa-paperclip"></i>${tr('L’attestation d’assurance de votre enfant sera à déposer ensuite dans votre Espace parents.', 'את אישור הביטוח יש להעלות לאחר מכן באזור ההורים.')}</p>`;
  }
  h += `</form>${ui.msg && D.step === 3 ? `<p class="msg err" role="alert"><i class="fa-solid fa-circle-exclamation"></i>${esc(ui.msg)}</p>` : ''}${ui.err ? `<p class="msg err" role="alert"><i class="fa-solid fa-circle-exclamation"></i>${tr('Complétez les cases marquées d’une étoile * pour continuer.', 'השלימו את השדות המסומנים בכוכבית * כדי להמשיך.')}</p>` : ''}
   <div class="nav">${D.step > 0 ? `<button class="btn ln" data-act="prev"><i class="fa-solid fa-arrow-left"></i>${tr('Retour', 'חזרה')}</button>` : '<span></span>'}
   ${D.step < 3 ? `<button class="btn p" data-act="next">${tr('Suivant', 'הבא')}<i class="fa-solid fa-arrow-right"></i></button>`
      : `<button class="btn gold big" data-act="pay"><i class="fa-solid fa-lock"></i>${tr('Payer et finaliser mon inscription', 'תשלום וסיום ההרשמה')}</button>`}</div></div>`;
  return h;
}

/* ---------- Après le paiement ---------- */
const doneView = () => `<div class="pcard narrow done"><div class="ok"><i class="fa-solid fa-check"></i></div>
  <h2>${tr('Votre inscription a bien été reçue', 'ההרשמה שלכם התקבלה')}</h2>
  <p class="lead">${tr('Merci ! Le secrétariat étudie votre dossier et vous recontacte. Un récapitulatif est envoyé à', 'תודה! המזכירות תבדוק את התיק ותחזור אליכם. סיכום נשלח אל')} <b>${esc(D.email)}</b>.</p>
  ${D.demoPay ? `<p class="demo">${tr('Mode démonstration : le paiement Stripe sera branché à la mise en ligne.', 'מצב הדגמה: התשלום יחובר בהמשך.')}</p>` : ''}
  <div class="donebtn"><button class="btn p big" data-act="account"><i class="fa-solid fa-user-plus"></i>${tr('Créer mon compte', 'יצירת חשבון')}</button>
  <button class="btn ln big" data-act="bourse"><i class="fa-solid fa-hand-holding-heart"></i>${tr('Demande de bourse', 'בקשת מלגה')}</button></div>
  <button class="lnk" data-act="restart">${tr('Inscrire un autre enfant', 'רישום ילד נוסף')}</button></div>`;

/* ---------- Espace parents ---------- */
let SESSION = null, FAMILY = null;
/* ===================== ESPACE PARENTS ===================== */
let E = null;            // données de la famille connectée
let ESP_LOADING = true;  // tant que la session n'est pas connue
const DOC_TYPES = [['assurance', 'Attestation d’assurance'], ['vaccins', 'Carnet de vaccination'], ['medical', 'Certificat médical / PAI'], ['bourse', 'Justificatif pour la bourse'], ['autre', 'Autre document']];
const ST_DOC = { recu: ['Reçu, en cours de vérification', 'wait'], verifie: ['Vérifié', 'ok'], refuse: ['Refusé', 'ko'], publie: ['Disponible', 'ok'] };
const ST_DEM = { en_attente: ['En cours de traitement', 'wait'], traitee: ['Traitée', 'ok'], refusee: ['Non acceptée', 'ko'] };
const CLS_AFF = { 'Gan 1': 'Petite section', 'Gan 2': 'Moyenne section', 'Gan 3': 'Grande section', '6e': '6e (filles)' };
const fmtD = x => new Date(x).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const badge = ([t, k]) => `<span class="bdg ${k}">${t}</span>`;

async function loadEspace() {
  if (A.demo || !SESSION) { E = null; return; }
  const c = await A.client();
  const [{ data: fam }, { data: reg }] = await Promise.all([c.from('familles').select('*').limit(1), c.from('reglages').select('cle,valeur')]);
  const R = Object.fromEntries((reg || []).map(r => [r.cle, r.valeur]));
  let role = null;
  try { const { data } = await c.rpc('est_admin'); role = data ? 'admin' : null; } catch {}
  if (!fam || !fam[0]) { E = { fam: null, R, admin: role === 'admin' }; return; }
  const f = fam[0];
  const [enf, ins, docs, dems] = await Promise.all([
    c.from('enfants').select('id,prenom,nom,sexe,date_naissance,classe_actuelle').eq('famille_id', f.id).order('date_naissance'),
    c.from('inscriptions').select('id,enfant_id,annee,classe,statut,paiement,options,created_at').eq('famille_id', f.id).order('created_at', { ascending: false }),
    c.from('documents').select('*').order('created_at', { ascending: false }),
    c.from('demandes').select('*').eq('famille_id', f.id).order('created_at', { ascending: false })]);
  E = { fam: f, R, admin: role === 'admin', enfants: enf.data || [], ins: ins.data || [], docs: docs.data || [], dems: dems.data || [] };
  FAMILY = { nom: f.nom, inscriptions: E.ins };
}
/* Classe de l'enfant pour l'année en cours */
const classeDe = (e, annee) => {
  const i = E.ins.find(x => x.enfant_id === e.id && x.annee === annee && x.statut !== 'refusee');
  return i ? i.classe : (e.classe_actuelle || '');
};
const anneeCours = () => E?.R?.annee_en_cours || window.PardessDocs?.anneeScolaire() || '2026-2027';

function espaceView() {
  if (ESP_LOADING) return `<div class="pcard narrow"><p class="lead" style="text-align:center"><i class="fa-solid fa-spinner fa-spin"></i> ${tr('Chargement de votre espace…', 'טוען…')}</p></div>`;
  if (!SESSION) return `<div class="pcard narrow"><span class="tag"><i class="fa-solid fa-user-lock"></i>${tr('Espace parents', 'אזור ההורים')}</span>
    <h2>${tr('Connectez-vous', 'התחברות')}</h2><p class="lead">${tr('Retrouvez le dossier de votre enfant, vos documents, le calendrier et les fournitures.', 'כאן תמצאו את תיק הילד, מסמכים, לוח שנה ורשימת ציוד.')}</p>
    <div class="donebtn"><button class="btn p big" data-login><i class="fa-solid fa-right-to-bracket"></i>${tr('Se connecter', 'התחברות')}</button><button class="btn gold big" data-act="account"><i class="fa-solid fa-user-plus"></i>${tr('Créer mon compte', 'יצירת חשבון')}</button></div>
    <p class="hint" style="text-align:center">${tr('Une fois connecté, vous le restez sur cet appareil jusqu’à ce que vous cliquiez sur « Se déconnecter ».', 'לאחר ההתחברות תישארו מחוברים במכשיר זה.')}</p></div>`;
  const head = (nom) => `<div class="phead"><h2 style="margin:0">${nom ? tr('Bonjour famille ', 'שלום משפחת ') + esc(nom) : tr('Bonjour !', 'שלום!')}</h2><button class="lnk sm" data-act="logout"><i class="fa-solid fa-right-from-bracket"></i>${tr('Se déconnecter', 'התנתקות')}</button></div><p class="hint" style="margin-top:4px">${esc(SESSION.email)}</p>`;
  if (E && E.admin && !E.fam) return `<div class="pcard narrow">${head('')}<p class="lead">${tr('Vous êtes connecté avec le compte de l’administration.', 'מחובר כמנהל.')}</p><a class="btn p" href="admin.html"><i class="fa-solid fa-gauge"></i>${tr('Ouvrir le compte administrateur', 'ניהול')}</a></div>`;
  if (!E || !E.fam) return `<div class="pcard narrow">${head('')}<p class="lead">${tr('Votre compte n’est encore relié à aucun dossier de l’école.', 'החשבון עדיין לא מקושר לתיק.')}</p><p>${tr('Si vous venez d’envoyer une inscription, il le sera dans quelques instants. Sinon, contactez le secrétariat : 01 42 31 02 24.', 'פנו למזכירות: 01 42 31 02 24.')}</p><a class="btn gold" href="inscription.html" data-act="restart">${tr('Inscription / Réinscription', 'הרשמה')}</a></div>`;
  const tabsE = [['dossier', tr('Mon dossier', 'התיק שלי'), 'fa-folder-open'], ['docs', tr('Documents', 'מסמכים'), 'fa-file-lines'], ['bourse', tr('Demande de bourse', 'בקשת מלגה'), 'fa-hand-holding-heart'], ['infos', tr('Calendrier et fournitures', 'לוח שנה וציוד'), 'fa-calendar-days']];
  if (!tabsE.some(t => t[0] === ui.sub)) ui.sub = 'dossier';
  const b = { dossier: dossierView, docs: docsView, bourse: bourseView, infos: infosView }[ui.sub]();
  return `<div class="pcard">${head(E.fam.nom)}${E.admin ? `<p><a class="btn ln sm" href="admin.html"><i class="fa-solid fa-gauge"></i>Compte administrateur</a></p>` : ''}
   <div class="etabs">${tabsE.map(([k, l, i]) => `<button data-sub="${k}" aria-pressed="${ui.sub === k}"><i class="fa-solid ${i}"></i>${l}</button>`).join('')}</div>
   ${ui.flash ? `<p class="msg ${ui.flash.k}">${esc(ui.flash.t)}</p>` : ''}<div class="ebody">${b}</div></div>`;
}

function dossierView() {
  const A2 = E.R.annee_inscriptions || '2027-2028', AC = anneeCours();
  const ST = { envoyee: badge(['Reçue, en cours d’étude', 'wait']), validee: badge(['Validée', 'ok']), refusee: badge(['Non retenue', 'ko']), brouillon: badge(['Brouillon', 'wait']) };
  const PAY = p => /pay|regl/i.test(p || '') ? badge(['Payé', 'ok']) : badge(['Paiement en attente', 'wait']);
  const rows = E.enfants.map(e => {
    const n = E.ins.find(x => x.enfant_id === e.id && x.annee === A2);
    return `<tr><td><b>${esc(e.prenom)}</b> ${esc(e.nom || '')}</td><td>${esc(CLS_AFF[classeDe(e, AC)] || classeDe(e, AC) || '—')}</td><td>${n ? esc(CLS_AFF[n.classe] || n.classe) + ' ' + (ST[n.statut] || '') : '<span class="hint">—</span>'}</td></tr>`;
  }).join('');
  const any = E.ins.some(x => x.annee === A2);
  const pay = E.ins.find(x => x.annee === A2);
  return `<div class="tblw"><table class="etbl"><thead><tr><th>${tr('Enfant', 'ילד')}</th><th>${tr('Classe', 'כיתה')} ${AC}</th><th>${tr('Inscription', 'הרשמה')} ${A2}</th></tr></thead><tbody>${rows || `<tr><td colspan="3" class="hint">${tr('Aucun enfant enregistré.', 'אין ילדים.')}</td></tr>`}</tbody></table></div>
   ${pay ? `<p>${tr('Frais d’inscription :', 'דמי הרשמה:')} ${PAY(pay.paiement)}</p>` : ''}
   <div class="donebtn" style="justify-content:flex-start">${any ? '' : `<a class="btn gold" href="inscription.html" data-act="restart"><i class="fa-solid fa-pen-to-square"></i>${tr('Faire la réinscription', 'הרשמה מחדש')} ${A2}</a>`}
   <button class="btn ln" data-sub="docs"><i class="fa-solid fa-file-arrow-down"></i>${tr('Certificats et factures', 'אישורים וחשבוניות')}</button></div>
   <p class="hint">${tr('Une information a changé (adresse, téléphone…) ? Faites la réinscription : vos réponses sont déjà remplies, il suffit de corriger.', 'מידע השתנה? עדכנו בהרשמה מחדש.')}</p>`;
}

function docsView() {
  const AC = anneeCours();
  const mine = E.docs.filter(x => x.famille_id === E.fam.id);
  const sent = mine.filter(x => x.sens === 'parent'), recv = mine.filter(x => x.sens === 'ecole');
  const hasAss = sent.some(x => x.categorie === 'assurance' && x.statut !== 'refuse');
  const pend = t => E.dems.find(x => x.type === t && x.statut === 'en_attente');
  const certs = E.enfants.map(e => {
    const cl = classeDe(e, AC);
    return cl ? `<button class="btn ln" data-act="certif" data-id="${e.id}"><i class="fa-solid fa-file-pdf"></i>${esc(e.prenom)} · ${esc(CLS_AFF[cl] || cl)}</button>`
      : `<span class="hint">${esc(e.prenom)} : ${tr('classe non renseignée, contactez le secrétariat.', 'כיתה חסרה.')}</span>`;
  }).join('');
  const MO = (window.PardessDocs?.MOIS || []).slice(0, +(E.R.mois_echeancier || 10));
  return `
  <section class="dblock"><h3><i class="fa-solid fa-upload"></i>${tr('Documents à transmettre à l’école', 'מסמכים לשליחה')}</h3>
   <div class="dline"><span><b>${tr('Attestation d’assurance', 'אישור ביטוח')}</b> ${AC}<small>${hasAss ? tr('Déjà déposée', 'הועלה') : tr('À déposer : PDF ou photo', 'להעלות: PDF או תמונה')}</small></span>
    <button class="btn p" data-act="upload" data-cat="assurance"><i class="fa-solid fa-upload"></i>${hasAss ? tr('Déposer à nouveau', 'העלאה נוספת') : tr('Déposer', 'העלאה')}</button></div>
   <div class="dline"><span><b>${tr('Autre document', 'מסמך אחר')}</b><small>${tr('Vaccins, certificat médical, justificatif…', 'חיסונים, אישור רפואי…')}</small></span>
    <span class="dact"><select id="dcat" aria-label="Type de document">${DOC_TYPES.filter(t => t[0] !== 'assurance').map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <button class="btn ln" data-act="upload" data-cat="choix"><i class="fa-solid fa-upload"></i>${tr('Déposer', 'העלאה')}</button></span></div>
   ${sent.length ? `<ul class="dlist">${sent.map(x => `<li><i class="fa-solid fa-file"></i><span><b>${esc(x.titre)}</b><small>${fmtD(x.created_at)}${x.note ? ' · ' + esc(x.note) : ''}</small></span>${badge(ST_DOC[x.statut] || [x.statut, 'wait'])}<button class="lnk sm" data-act="open" data-path="${esc(x.chemin)}">${tr('Voir', 'צפייה')}</button></li>`).join('')}</ul>` : ''}
  </section>
  <section class="dblock"><h3><i class="fa-solid fa-graduation-cap"></i>${tr('Certificat de scolarité', 'אישור לימודים')} ${AC}</h3>
   <p class="hint">${tr('Créé automatiquement, prêt à imprimer ou à envoyer.', 'נוצר אוטומטית.')}</p><div class="dbtns">${certs || `<span class="hint">${tr('Aucun enfant enregistré.', 'אין ילדים.')}</span>`}</div></section>
  <section class="dblock"><h3><i class="fa-solid fa-file-invoice-dollar"></i>${tr('Facture annuelle / mensuelle', 'חשבונית שנתית / חודשית')}</h3>
   <p class="hint">${tr('Faites votre demande : le secrétariat prépare la facture et vous prévient par e-mail dès qu’elle est disponible ici.', 'המזכירות תכין את החשבונית ותודיע לכם.')}</p>
   <div class="dbtns">${pend('facture_annuelle') ? badge(['Facture annuelle demandée le ' + fmtD(pend('facture_annuelle').created_at), 'wait'])
      : `<button class="btn p" data-act="demande" data-type="facture_annuelle"><i class="fa-solid fa-paper-plane"></i>${tr('Demander la facture annuelle', 'בקשת חשבונית שנתית')} ${AC}</button>`}
    <span class="dact"><select id="dmois" aria-label="Mois">${MO.map(m => `<option>${m}</option>`).join('')}</select>
    <button class="btn ln" data-act="demande" data-type="facture_mensuelle"><i class="fa-solid fa-paper-plane"></i>${tr('Demander la facture mensuelle', 'בקשת חשבונית חודשית')}</button></span></div>
   ${E.dems.filter(x => /facture/.test(x.type)).length ? `<ul class="dlist">${E.dems.filter(x => /facture/.test(x.type)).map(x => `<li><i class="fa-solid fa-receipt"></i><span><b>${x.type === 'facture_mensuelle' ? 'Facture mensuelle' + (x.details?.mois ? ' – ' + esc(x.details.mois) : '') : 'Facture annuelle'} ${esc(x.annee || '')}</b><small>${tr('Demandée le', 'הוגשה')} ${fmtD(x.created_at)}${x.reponse ? ' · ' + esc(x.reponse) : ''}</small></span>${badge(ST_DEM[x.statut])}</li>`).join('')}</ul>` : ''}</section>
  <section class="dblock"><h3><i class="fa-solid fa-inbox"></i>${tr('Documents envoyés par l’école', 'מסמכים מבית הספר')}</h3>
   ${recv.length ? `<ul class="dlist">${recv.map(x => `<li><i class="fa-solid fa-file-pdf"></i><span><b>${esc(x.titre)}</b><small>${fmtD(x.created_at)}</small></span><button class="btn ln sm" data-act="open" data-path="${esc(x.chemin)}"><i class="fa-solid fa-download"></i>${tr('Télécharger', 'הורדה')}</button></li>`).join('')}</ul>` : `<p class="hint">${tr('Aucun document pour l’instant.', 'אין מסמכים.')}</p>`}</section>`;
}

const BF = () => D.bourse || (D.bourse = {});
function bourseView() {
  const AB = E.R.annee_inscriptions || '2027-2028';
  const dm = E.dems.find(x => x.type === 'bourse' && x.annee === AB);
  if (dm) return `<div class="st"><span class="dot"></span><div><b>${tr('Demande de bourse', 'בקשת מלגה')} ${AB}</b> ${badge(ST_DEM[dm.statut])}<p class="hint">${tr('Envoyée le', 'נשלחה')} ${fmtD(dm.created_at)}. ${dm.statut === 'en_attente' ? tr('La commission l’étudie. La décision vous sera communiquée ici et par e-mail.', 'הוועדה בודקת.') : esc(dm.reponse || '')}</p>
    <button class="btn ln" data-act="upload" data-cat="bourse"><i class="fa-solid fa-paperclip"></i>${tr('Ajouter un justificatif', 'הוספת מסמך')}</button></div></div>`;
  BF();
  return `<p class="lead">${tr('La bourse concerne uniquement la scolarité. Répondez à ces quelques questions, puis déposez les justificatifs.', 'המלגה חלה על שכר הלימוד בלבד.')}</p>
   <form id="bf" class="g2">${field('bourse.enfants', tr('Nombre d’enfants à charge', 'מספר ילדים'), { type: 'number' })}${field('bourse.revenus', tr('Revenus nets du foyer par mois (€)', 'הכנסה חודשית נטו (€)'), { type: 'number' })}${field('bourse.logement', tr('Loyer ou crédit par mois (€)', 'שכירות או משכנתא לחודש (€)'), { type: 'number' })}${field('bourse.capacite', tr('Montant annuel que vous pouvez payer (€)', 'הסכום השנתי שתוכלו לשלם (€)'), { type: 'number' })}
   <label class="f full${ui.err && !filled('bourse.explication') ? ' bad' : ''}"><span>${tr('Expliquez votre demande', 'הסבירו את בקשתכם')} <i>*</i></span><textarea data-p="bourse.explication" rows="4">${esc(D.bourse.explication || '')}</textarea></label></form>
   <p class="hint"><i class="fa-solid fa-paperclip"></i>${tr('Justificatifs à fournir ensuite : dernier avis d’imposition, attestation CAF, 3 derniers bulletins de salaire, quittance de loyer.', 'מסמכים: שומת מס, CAF, תלושי שכר, שכירות.')}</p>
   ${ui.err ? `<p class="msg err">${tr('Complétez les cases marquées d’une étoile *.', 'השלימו את השדות המסומנים *.')}</p>` : ''}
   <button class="btn p" data-act="sendbourse"><i class="fa-solid fa-paper-plane"></i>${tr('Envoyer ma demande de bourse', 'שליחת בקשת המלגה')}</button>`;
}

function infosView() {
  const N = window.PardessDocs?.normClasse || (x => x);
  const mesCl = new Set(E.enfants.map(e => N(classeDe(e, anneeCours()))).filter(Boolean));
  const gen = E.docs.filter(x => x.sens === 'ecole' && !x.famille_id && (!x.classe || mesCl.has(N(x.classe))));
  const grp = [['calendrier', tr('Calendrier scolaire', 'לוח שנה'), 'fa-calendar-days'], ['fournitures', tr('Fournitures scolaires', 'ציוד'), 'fa-pencil'], ['circulaire', tr('Circulaires et informations', 'חוזרים'), 'fa-bullhorn']];
  const li = x => `<li><i class="fa-solid fa-file-pdf"></i><span><b>${esc(x.titre)}</b><small>${x.classe ? esc(CLS_AFF[x.classe] || x.classe) + ' · ' : ''}${fmtD(x.created_at)}</small></span><button class="btn ln sm" data-act="open" data-path="${esc(x.chemin)}"><i class="fa-solid fa-download"></i>${tr('Ouvrir', 'פתיחה')}</button></li>`;
  return grp.map(([k, t, i]) => { const L = gen.filter(x => (x.categorie === k) || (k === 'circulaire' && !['calendrier', 'fournitures'].includes(x.categorie)));
    return `<section class="dblock"><h3><i class="fa-solid ${i}"></i>${t}</h3>${L.length ? `<ul class="dlist">${L.map(li).join('')}</ul>` : `<p class="hint">${tr('Pas encore publié par l’école.', 'טרם פורסם.')}</p>`}</section>`; }).join('');
}

/* ---- Actions de l'espace parents ---- */
const busy = (t) => { let o = d.getElementById('pbusy'); if (!t) { o && o.remove(); return; } if (!o) { o = d.createElement('div'); o.id = 'pbusy'; d.body.append(o); } o.innerHTML = `<div><i class="fa-solid fa-spinner fa-spin"></i><b>${esc(t)}</b></div>`; };
const flash = (t, k = 'ok') => { ui.flash = { t, k }; render(); setTimeout(() => { if (ui.flash && ui.flash.t === t) { ui.flash = null; render(); } }, 7000); };
const pickFile = () => new Promise(ok => { const i = d.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,image/*'; i.onchange = () => ok(i.files[0] || null); i.click(); });
const download = (blob, name) => { const u = URL.createObjectURL(blob); const a = d.createElement('a'); a.href = u; a.download = name; d.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
const safeName = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').slice(-60);
async function espaceAction(a, b) {
  const c = await A.client();
  if (a === 'upload') {
    let cat = b.dataset.cat; if (cat === 'choix') cat = d.getElementById('dcat')?.value || 'autre';
    const f = await pickFile(); if (!f) return;
    if (f.size > 10 * 1024 * 1024) return flash(tr('Fichier trop lourd (10 Mo maximum). Prenez une photo moins grande ou un PDF.', 'הקובץ גדול מדי.'), 'err');
    busy(tr('Envoi du document…', 'שולח…'));
    try {
      const path = `famille/${E.fam.id}/${Date.now()}-${safeName(f.name)}`;
      const up = await c.storage.from('documents').upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false });
      if (up.error) throw up.error;
      const titre = (DOC_TYPES.find(t => t[0] === cat) || [0, 'Document'])[1] + ' – ' + anneeCours();
      const { error } = await c.from('documents').insert({ famille_id: E.fam.id, sens: 'parent', categorie: cat, titre, chemin: path, annee: anneeCours() });
      if (error) throw error;
      await loadEspace(); busy(); flash(tr('Document bien reçu. Le secrétariat va le vérifier.', 'המסמך התקבל.'));
    } catch (x) { busy(); flash(tr('Le document n’a pas pu être envoyé. Réessayez (PDF, JPG ou PNG).', 'השליחה נכשלה.'), 'err'); }
  }
  if (a === 'open') {
    busy(tr('Ouverture…', 'פותח…'));
    const w = window.open('', '_blank');
    const { data, error } = await c.storage.from('documents').createSignedUrl(b.dataset.path, 600);
    busy();
    if (error || !data) { w && w.close(); return flash(tr('Document introuvable.', 'לא נמצא.'), 'err'); }
    if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
  }
  if (a === 'certif') {
    const e = E.enfants.find(x => x.id === b.dataset.id); if (!e) return;
    busy(tr('Création du certificat de scolarité…', 'יוצר אישור…'));
    try {
      await new Promise(r => setTimeout(r, 700));
      const blob = await window.PardessDocs.certificat({ R: E.R, enfant: e, classe: classeDe(e, anneeCours()), annee: anneeCours() });
      download(blob, `Certificat-de-scolarite-${safeName(e.prenom)}-${anneeCours()}.pdf`);
      busy(); flash(tr('Le certificat est téléchargé. Vous pouvez l’imprimer ou l’envoyer.', 'האישור הורד.'));
    } catch (x) { busy(); flash(tr('Le certificat n’a pas pu être créé. Contactez le secrétariat.', 'שגיאה.'), 'err'); }
  }
  if (a === 'demande') {
    const t = b.dataset.type, details = t === 'facture_mensuelle' ? { mois: d.getElementById('dmois')?.value } : {};
    busy(tr('Envoi de la demande…', 'שולח…'));
    const { error } = await c.from('demandes').insert({ famille_id: E.fam.id, type: t, annee: anneeCours(), details });
    await loadEspace(); busy();
    flash(error ? tr('La demande n’a pas pu être envoyée. Réessayez.', 'שגיאה.') : tr('Demande envoyée. Vous serez prévenu par e-mail dès que la facture sera prête.', 'הבקשה נשלחה.'), error ? 'err' : 'ok');
  }
  if (a === 'sendbourse') {
    if (!filled('bourse.explication')) { ui.err = true; render(); return; }
    busy(tr('Envoi de la demande…', 'שולח…'));
    const { error } = await c.from('demandes').insert({ famille_id: E.fam.id, type: 'bourse', annee: E.R.annee_inscriptions || '2027-2028', details: { ...D.bourse } });
    ui.err = false; if (!error) { D.bourse = {}; save(); }
    await loadEspace(); busy();
    flash(error ? tr('La demande n’a pas pu être envoyée.', 'שגיאה.') : tr('Demande de bourse envoyée. Ajoutez maintenant vos justificatifs.', 'נשלח.'), error ? 'err' : 'ok');
  }
}

/* ---------- Affichage ---------- */
function render() {
  app.dir = lang === 'he' ? 'rtl' : 'ltr';
  const top = `<div class="ptabs"><button data-tab="insc" aria-pressed="${ui.tab === 'insc'}"><i class="fa-solid fa-pen-to-square"></i>${tr('Inscription / Réinscription', 'הרשמה / הרשמה מחדש')}</button><button data-tab="espace" aria-pressed="${ui.tab === 'espace'}"><i class="fa-solid fa-user-lock"></i>${tr('Mon espace parents', 'אזור ההורים')}</button><button class="plang" data-act="lang">${lang === 'he' ? 'Français' : 'עברית'}</button></div>`;
  let body;
  if (ui.tab === 'espace') body = espaceView();
  else if (D.sent) body = doneView();
  else if (!D.type) body = chooser();
  else if (D.type === 're' && !D.verified) body = verifyView();
  else body = stepView();
  app.innerHTML = top + body;
  d.body.classList.toggle('chooser-on', ui.tab === 'insc' && !D.type && !D.sent);
}
const scrollTop = () => d.getElementById('pzone')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/* ---------- Actions ---------- */
app.addEventListener('input', e => {
  const p = e.target.dataset.p; if (p) set(p, e.target.value);
  if (e.target.dataset.c) set(e.target.dataset.c, e.target.checked);
  if (e.target.closest('.bad') && (e.target.type === 'checkbox' ? e.target.checked : String(e.target.value).trim())) e.target.closest('.bad').classList.remove('bad');
  if (ui.err && ui.tab === 'insc' && D.type && stepOk(D.step)) { ui.err = false; app.querySelector('.msg.err')?.remove(); }
});
app.addEventListener('change', e => { if (e.target.tagName === 'SELECT' && /classe/.test(e.target.dataset.p || '')) render(); });
app.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target.dataset.form; ui.msg = '';
  if (f === 'sendcode') { try { await A.sendCode(D.email); ui.code = true; } catch (x) { ui.msg = x.message; } render(); }
  if (f === 'verify') {
    try { await A.verifyCode(D.email, e.target.code.value); D.verified = true; await prefill(); save(); } catch (x) { ui.msg = x.message; }
    render(); scrollTop();
  }
});
app.addEventListener('click', async e => {
  const b = e.target.closest('button,a'); if (!b) return;
  if (b.hasAttribute('data-login')) { e.preventDefault(); const lg = d.getElementById('login'); lg && lg.showModal(); return; }
  if (b.dataset.tab) { ui.tab = b.dataset.tab; ui.err = false; history.replaceState(null, '', ui.tab === 'espace' ? '#espace/' + ui.sub : location.pathname); render(); return; }
  if (b.dataset.sub) { ui.sub = b.dataset.sub; ui.err = false; ui.flash = null; history.replaceState(null, '', '#espace/' + ui.sub); render(); return; }
  if (b.dataset.yn) { set(b.dataset.yn, b.dataset.v === '1'); if (ui.err && stepOk(D.step)) ui.err = false; render(); return; }
  const a = b.dataset.act; if (!a) return;
  e.preventDefault();
  if (a === 'lang') { lang = lang === 'he' ? 'fr' : 'he'; sessionStorage.setItem('pardess_lang', lang); render(); }
  if (a === 'type') { D.type = b.dataset.v; D.step = 0; save(); render(); scrollTop(); }
  if (a === 'restart') { const l = lang; D = blank(); save(); ui.tab = 'insc'; ui.err = false; ui.code = false; ui.msg = ''; lang = l; history.replaceState(null, '', location.pathname); render(); scrollTop(); }
  if (a === 'recode') { ui.code = false; ui.msg = ''; render(); }
  if (a === 'goto') { const i = +b.dataset.i; if (i <= D.step || i <= maxStep()) { D.step = i; ui.err = false; save(); render(); scrollTop(); } else { ui.err = true; render(); } }
  if (a === 'next') { if (stepOk(D.step)) { D.step++; ui.err = false; save(); render(); scrollTop(); } else { ui.err = true; render(); d.querySelector('.bad')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }
  if (a === 'prev') { D.step--; ui.err = false; ui.msg = ''; save(); render(); scrollTop(); }
  if (a === 'addkid') { D.enfants.push({ nom: D.pere.nom || '' }); save(); render(); }
  if (a === 'delkid') { D.enfants.splice(+b.dataset.i, 1); save(); render(); }
  if (a === 'montant') { D.montant = +b.dataset.v; if (ui.err && stepOk(D.step)) ui.err = false; save(); render(); }
  if (a === 'pay') {
    if (![0, 1, 2, 3].every(stepOk)) { const i = [0, 1, 2, 3].find(i => !stepOk(i)); D.step = i; ui.err = true; save(); render(); scrollTop(); return; }
    await submit();
  }
  if (a === 'account') { window.PardessOpenCreate && window.PardessOpenCreate(D.email); }
  if (a === 'bourse') { sessionStorage.setItem('pardess_next', 'bourse'); if (SESSION) { ui.tab = 'espace'; ui.sub = 'bourse'; render(); scrollTop(); } else window.PardessOpenCreate && window.PardessOpenCreate(D.email); }
  if (['upload', 'open', 'certif', 'demande', 'sendbourse'].includes(a)) { if (SESSION && E && E.fam) await espaceAction(a, b); return; }
  if (a === 'logout') { await A.signOut(); SESSION = null; FAMILY = null; E = null; dispatchEvent(new Event('storage')); render(); }
});

/* Réinscription : pré-remplir depuis la base (uniquement les informations stables) */
async function prefill() {
  if (A.demo) return;
  try {
    const c = await A.client();
    const { data: fam } = await c.from('familles').select('*').limit(1);
    if (!fam || !fam[0]) return;
    const f = fam[0], inf = f.infos || {};
    const val = (o, k, v) => { if (v !== undefined && v !== null && String(v).trim() !== '' && !String(o[k] ?? '').trim()) o[k] = v; };
    /* Parents */
    const { data: par } = await c.from('parents').select('qualite,prenom,nom,telephone,profession').eq('famille_id', f.id);
    (par || []).forEach(p => { const o = p.qualite === 'mere' ? D.mere : D.pere; val(o, 'nom', p.nom); val(o, 'prenom', p.prenom); val(o, 'tel', p.telephone); val(o, 'prof', p.profession); });
    /* Famille */
    val(D.fam, 'adresse', f.adresse); val(D.fam, 'cp', f.code_postal); val(D.fam, 'ville', f.ville); val(D.fam, 'situation', inf.situation);
    ['nom', 'tel', 'lien'].forEach(k => inf.recup && val(D.recup, k, inf.recup[k]));
    ['nom', 'tel'].forEach(k => inf.urgence && val(D.urg, k, inf.urgence[k]));
    if (inf.autorisations && typeof inf.autorisations === 'object') Object.keys(inf.autorisations).forEach(k => { if (D.aut[k] === undefined) D.aut[k] = inf.autorisations[k]; });
    /* Enfants + leur dernière inscription (santé, services, classe) */
    const { data: enf } = await c.from('enfants').select('id,prenom,nom,sexe,date_naissance,classe_actuelle').eq('famille_id', f.id).order('date_naissance');
    if (!enf || !enf.length) return;
    const { data: ins } = await c.from('inscriptions').select('enfant_id,annee,classe,options,sante,created_at').eq('famille_id', f.id).order('created_at', { ascending: false });
    const lastIns = id => (ins || []).find(x => x.enfant_id === id);
    /* Classe proposée pour l'an prochain : la classe suivante */
    const key = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const NEXT = { GAN1: 'Moyenne section', PS: 'Moyenne section', PETITESECTION: 'Moyenne section', GAN2: 'Grande section', MS: 'Grande section', MOYENNESECTION: 'Grande section',
      GAN3: 'CP', GS: 'CP', GRANDESECTION: 'CP', CP: 'CE1', CE1: 'CE2', CE2: 'CM1', CM1: 'CM2', CM2: '6e (filles)' };
    const SAME = { 'Gan 1': 'Petite section', 'Gan 2': 'Moyenne section', 'Gan 3': 'Grande section', '6e': '6e (filles)' };
    D.enfants = enf.map(e => {
      const k = { prenom: e.prenom || '', nom: e.nom || D.pere.nom || '', sexe: e.sexe || '', ne: e.date_naissance || '' };
      const li = lastIns(e.id);
      const sa = (li && li.sante) || {}, op = (li && li.options) || {};
      if (li && li.annee === '2027-2028') k.classe = SAME[li.classe] || li.classe;      // déjà demandée cette année
      else { const n = NEXT[key(li ? li.classe : e.classe_actuelle)]; if (n && !(n === '6e (filles)' && e.sexe === 'G')) k.classe = n; }
      val(k, 'lieu', sa.lieu_naissance); val(k, 'allergies', sa.allergies); val(k, 'medecin', sa.medecin);
      if (sa.pai !== undefined && sa.pai !== null) k.pai = sa.pai;
      if (sa.vaccins !== undefined && sa.vaccins !== null) k.vaccins = sa.vaccins;
      if (op.car !== undefined && op.car !== null) k.car = op.car;
      if (op.garde !== undefined && op.garde !== null) k.garde = op.garde;
      return k;
    });
    D.prefilled = true;
  } catch { /* en cas d'erreur, le parent remplit lui-même */ }
}

/* Envoi du dossier puis paiement */
async function submit() {
  D.sentAt = new Date().toISOString(); save();
  const btn = d.querySelector('[data-act="pay"]'); if (btn) { btn.disabled = true; btn.style.opacity = .6; }
  /* 1. Enregistrement du dossier dans la base (Supabase) */
  if (!A.demo) {
    try {
      const c = await A.client();
      const payload = { email: D.email, montant: D.montant, pere: D.pere, mere: D.mere, fam: D.fam,
        infos: { situation: D.fam.situation, recup: D.recup, urgence: D.urg, autorisations: D.aut, signature: D.signature, reglement_accepte: D.reglement, type: D.type, envoye_le: D.sentAt },
        enfants: D.enfants };
      const { data, error } = await c.rpc('deposer_inscription', { p: payload });
      if (error) throw error;
      D.dossier = data; save();
    } catch (x) {
      if (btn) { btn.disabled = false; btn.style.opacity = 1; }
      ui.msg = /EMAIL_CONNU/.test(x.message || '') ? tr('Cette adresse e-mail est déjà connue de l’école : choisissez « Réinscription » pour retrouver votre dossier.', 'כתובת הדוא״ל כבר מוכרת: בחרו „הרשמה מחדש”.')
        : tr('L’envoi n’a pas fonctionné. Vérifiez votre connexion internet et réessayez. Si le problème continue : 01 42 31 02 24.', 'השליחה נכשלה. נסו שוב.');
      render(); d.querySelector('.msg.err')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
    }
  }
  /* 2. Mot de passe facultatif : création de l'accès (après l'enregistrement, pour relier le compte à la famille) */
  if (D.pw) { try { if (D.verified) await A.setPassword(D.pw); else if (!A.demo) { const c = await A.client(); await c.auth.signUp({ email: D.email, password: D.pw }); } } catch { /* l'accès pourra être créé plus tard avec un code */ } }
  /* 3. Paiement */
  const link = D.montant === 150 ? STRIPE.LINK_150 : STRIPE.LINK_50;
  if (link) { location.href = link + (link.includes('?') ? '&' : '?') + 'prefilled_email=' + encodeURIComponent(D.email) + (D.dossier ? '&client_reference_id=' + D.dossier : ''); return; }
  D.demoPay = true; finish();
}
function finish() { D.sent = true; D.pw = ''; save(); ui.tab = 'insc'; render(); scrollTop(); }

/* Retour de Stripe : inscription.html?paiement=ok */
(async () => {
  const q = new URLSearchParams(location.search);
  if (q.get('paiement') === 'ok' && D.type && !D.sent) { D.demoPay = false; finish(); history.replaceState(null, '', location.pathname); }
  try { SESSION = await A.session(); if (SESSION) await loadEspace(); } catch { SESSION = SESSION || null; }
  ESP_LOADING = false;
  if (SESSION && sessionStorage.getItem('pardess_next') === 'bourse') { sessionStorage.removeItem('pardess_next'); ui.tab = 'espace'; ui.sub = 'bourse'; }
  render();
})();
render();
addEventListener('hashchange', () => { ui.tab = /^#espace/.test(location.hash) ? 'espace' : 'insc'; ui.sub = hashSub(); render(); });
}
