/* Pardess_Bot : assistant du site de l'école Pardess Hannah.
   Robot à réponses fixes : il reconnaît la question par mots-clés et redirige vers la bonne page.
   Pour modifier une réponse : changer le texte dans la liste INTENTS ci-dessous. */
{
const WA = 'https://wa.me/33602102754?text=' + encodeURIComponent("Bonjour, je souhaiterais avoir des informations sur l'école Pardess Hannah.");
const MAIL = 'mailto:secretariat.pardess@gmail.com';
const KEHILA = 'https://loubavitch92sud.kehila.io/';
const home = (location.pathname.split('/').pop() || 'index.html') === 'index.html';
const H = a => (home ? '' : 'index.html') + a;   // lien vers une section de l'accueil

/* Boutons possibles : [texte, lien] ; liens spéciaux : "insc" (inscription), "login" (espace parents), "wa" (WhatsApp) */
const INTENTS = [
 { id:'hello', k:['bonjour','salut','shalom','hello','coucou','bonsoir'], t:"Bonjour et bienvenue ! Je suis Pardess_Bot, l'assistant de l'école Pardess Hannah. Posez-moi votre question, ou choisissez un sujet ci-dessous.", chips:true },
 { id:'merci', k:['merci','super','parfait','top','genial'], t:"Avec plaisir ! N'hésitez pas si vous avez une autre question.", chips:true },
 { id:'reinsc', k:['reinscri','reinscription','reinscrire','deja inscrit','l an dernier','annee derniere'], t:"Pour une réinscription : sur la page d'inscription, choisissez « Réinscription » et tapez l'e-mail utilisé l'an dernier. Votre dossier est retrouvé et les informations stables (noms, dates de naissance) sont déjà remplies. Chaque enfant passe automatiquement dans la classe suivante.", a:[['Inscription / Réinscription','insc']] },
 { id:'insc', k:['inscri','inscrire','inscription','dossier','admission','place','rentree','candidature'], t:"L'inscription et la réinscription pour 2027-2028 se font en ligne, en 5 étapes : conditions, parents, enfants, options et santé, puis paiement et signature. On peut passer librement d'une étape à l'autre. Les inscriptions sont ouvertes jusqu'au 31 mai 2027.", a:[['Inscription / Réinscription','insc'],['Portes ouvertes le 6 janvier 2027',H('#contact')]] },
 { id:'tarifs', k:['tarif','prix','cout','combien','frais','scolarite','payer','paiement','mensualite','prelevement','cheque','euros','argent','caution','cantine'], t:"Tarifs officiels 2027-2028 (scolarité + cantine) :\n• 1 enfant : 4 300 €\n• 2 enfants : 8 100 €\n• 3 enfants : 11 400 €\n• 4 enfants : 13 900 €\n• Collège 6e : 4 600 € par enfant\n\nÀ ajouter : frais d'inscription 50 €, frais de sécurité 100 € par famille, chèque de caution 420 € par enfant.\nOptions par an : car 1 300 €, garderie 450 €, étude 500 €.\n\nPaiement en 10, 11 ou 12 mensualités (prélèvement, chèques, carte ou virement). Tout le détail est à l'étape 1 de l'inscription.", a:[['Voir les tarifs dans l\'inscription','insc'],['Demander une réduction','#bourse']] },
 { id:'bourse', k:['bourse','reduction','aide financiere','difficulte','reduire','moins cher'], t:"Une demande de réduction (bourse) est possible jusqu'au 31 mai, dans l'onglet « Bourse » de la plateforme d'inscription. Elle porte uniquement sur la scolarité (pas sur la cantine ni le car). Les dossiers incomplets ou tardifs ne sont pas garantis.", a:[['Faire une demande de bourse','insc']] },
 { id:'creche', k:['creche','bebe','tout petit','toutpetit','nourrisson','haya moucka','or haya','sceaux','issy'], t:"L'école est liée à 3 crèches : Haya Moucka « Vie & Parfum » à Montrouge, Or Haya « Lumière de Vie » à Sceaux, et une crèche à Issy-les-Moulineaux. Pour une place en crèche, le plus simple est de contacter le secrétariat.", a:[['Découvrir les crèches','creches.html'],['Contacter le secrétariat',H('#contact')]] },
 { id:'mat', k:['maternelle','gan','petite section','moyenne section','grande section','pre gan','pregan','3 ans','4 ans','5 ans'], t:"La maternelle accueille les enfants du Pré-Gan au Gan 3 (petite, moyenne et grande section) : 80 élèves en 4 classes, avec une psychologue dans l'établissement et des professeurs des écoles pour le 'Hol.", a:[['Découvrir la maternelle','gan.html'],['Inscription / Réinscription','insc']] },
 { id:'prim', k:['primaire','elementaire','cp','ce1','ce2','cm1','cm2','lire','ecrire'], t:"L'école primaire va du CP au CM2 : programme de l'Éducation nationale et Kodech, initiation à l'hébreu dès le CP, classes de soutien, et des activités comme la danse et la classe de neige.", a:[['Découvrir le primaire','primaire.html'],['Inscription / Réinscription','insc']] },
 { id:'col', k:['college','6e','6eme','sixieme','fille','filles','brevet'], t:"Le collège, c'est une classe de 6e filles, dans un cadre structurant et bienveillant, avec l'approfondissement de l'étude de la Torah.", a:[['Découvrir le collège','college.html'],['Inscription / Réinscription','insc']] },
 { id:'bus', k:['bus','car','autocar','transport','ramassage','ligne','navette','neuilly','boulogne','massy','antony','kremlin','paris 1'], t:"Un transport scolaire dessert Neuilly, Paris 13e, 14e, 15e et 16e, Boulogne, Issy-les-Moulineaux, Massy, Antony et Le Kremlin-Bicêtre. Le car coûte 1 300 € par enfant et par an. Horaires et arrêts : demandez au secrétariat.", a:[['Voir les lignes scolaires','transport.html'],['Appeler le 01 42 31 02 24','tel:+33142310224']] },
 { id:'horaires', k:['horaire','heure','sortie','sortir','fin des cours','quelle heure','vendredi','garderie','etude','retard','matin','soir'], t:"Sortie des classes :\n• Maternelle : 16 h 40 (vendredi 13 h 40)\n• Élémentaire : 16 h 50 (vendredi 13 h 50)\nLes élèves sont gardés jusqu'à 17 h (14 h le vendredi).\n\nGarderie (maternelle) et étude (élémentaire) : du lundi au jeudi, de 17 h à 18 h 20.", a:[['Calendrier scolaire (espace parents)','login']] },
 { id:'po', k:['porte ouverte','portes ouvertes','visite','visiter','decouvrir l ecole','venir voir','rencontrer'], t:"Les portes ouvertes ont lieu le mercredi 6 janvier 2027. Venez découvrir l'école et rencontrer l'équipe au 32 rue Victor Basch, à Montrouge.", a:[['Nous contacter',H('#contact')],['Écrire sur WhatsApp','wa']] },
 { id:'contact', k:['contact','telephone','appeler','numero','email','mail','whatsapp','adresse','ou se trouve','situe','secretariat','joindre','parler','victor basch'], t:"École Pardess Hannah, 32 rue Victor Basch, 92120 Montrouge. Téléphone : 01 42 31 02 24 ou 01 42 31 02 15. WhatsApp : 06 02 10 27 54. E-mail : secretariat.pardess@gmail.com.", a:[['Écrire sur WhatsApp','wa'],['Appeler l\'école','tel:+33142310224'],['Envoyer un e-mail',MAIL]] },
 { id:'soutien', k:['soutien','devoir','aide aux devoirs','rattrapage','adaptation','difficulte scolaire','retard scolaire','laic'], t:"L'école propose des classes de soutien, des cours d'adaptation, l'aide aux devoirs, le rattrapage en Kodesh et l'intégration des élèves venant du laïc.", a:[['Soutien & activités','soutien.html'],['Notre projet pédagogique','projet.html']] },
 { id:'act', k:['activite','neige','classe verte','krav','danse','atelier','couture','miel','sefer','sport','sortie scolaire','extrascolaire'], t:"Les activités extrascolaires : classe de neige, classe verte, danse, Krav Maga, et des ateliers Sefer Torah, couture et miellerie.", a:[['Voir les activités','soutien.html']] },
 { id:'fetes', k:['fete','hanouk','hanouc','pourim','matsot','pessah','ferme','fin d annee','sidour','tichri'], t:"Les fêtes juives rythment l'année : Hanoucca, Pourim, l'atelier Matsot, la fête du Sidour, la ferme aux animaux et la fête de fin d'année.", a:[['Les fêtes à l\'école','soutien.html'],['Galerie photos',H('#galerie')]] },
 { id:'projet', k:['projet','pedagog','valeur','mission','methode','hebreu','kodesh','kodech','torah','contrat','education nationale','habad'], t:"Notre projet pédagogique associe exigence pédagogique, bienveillance et suivi personnalisé, dans un environnement familial : programme de l'Éducation nationale, deux classes sous contrat d'association avec l'État, Kodesh et hébreu dès le CP.", a:[['Notre projet pédagogique','projet.html']] },
 { id:'bienetre', k:['psychologue','psy','kinesio','ecoute','bien etre','sante','allergie','pai','medecin'], t:"Pour le bien-être des élèves, l'établissement dispose d'une psychologue et d'une kinésiologue, ainsi que d'une antenne d'écoute. Les allergies et le PAI sont indiqués lors de l'inscription (étape 4).", a:[['Notre projet pédagogique','projet.html']] },
 { id:'mams', k:['mams','m ams','maman','mamans','mere','mercredi'], t:"Le M'ams Club propose des activités pour les mamans, chaque mercredi. Le programme sera communiqué par l'école.", a:[['Le M\'ams Club','mams-club.html']] },
 { id:'parents', k:['connexion','connecter','compte','espace parent','calendrier','fourniture','mot de passe','identifiant','login','vacances'], t:"L'espace parents donne accès au calendrier scolaire, à la liste des fournitures et aux informations de votre enfant. Il sera activé à la mise en ligne du site ; les accès seront envoyés aux familles par le secrétariat.", a:[['Espace parents · Connexion','login']] },
 { id:'docs', k:['certificat','attestation','facture','document','radiation','releve','caf'], t:"Le certificat de scolarité et le contrat sont disponibles dans la plateforme (onglet « Documents »). Les autres documents (facture, attestation de paiement, attestation de frais de garde…) se demandent en ligne et sont validés par l'école.", a:[['Mes documents','insc']] },
 { id:'dons', k:['don','donner','soutenir','dons','tsedaka','recu fiscal','cerfa'], t:"Vous pouvez soutenir les actions des Institutions du Beth Loubavitch Montrouge & région par un don en ligne.", a:[['Faire un don','https://loubavitch92sud.kehila.io/fr/don']] },
 { id:'commu', k:['communaute','synagogue','mikve','mikveh','cours de torah','bar mitsva','kaddich','mezouza','tefilin','gan israel','beth loubavitch','chabbat','office'], t:"Pour la vie de la communauté (offices, cours de Torah, Mikvé, Bar Mitsva, Gan Israël…), rendez-vous sur le site du Beth Loubavitch Montrouge & région.", a:[['Site de la communauté',KEHILA]] },
 { id:'galerie', k:['photo','galerie','video','image','youtube','instagram','facebook'], t:"Retrouvez les photos de l'école dans la galerie, et les vidéos sur YouTube.", a:[['Galerie photos',H('#galerie')],['Chaîne YouTube','https://www.youtube.com/@bethloubavitchmontrouge92s15']] },
];
const CHIPS = [['Inscription','insc_q'],['Tarifs','tarifs'],['Horaires','horaires'],['Lignes scolaires','bus'],['Crèches','creche'],['Contact','contact']];

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’\-]/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const findIntent = q => {
  const n = ' ' + norm(q) + ' ';
  let best = null, score = 0;
  for (const it of INTENTS) {
    let s = 0;
    for (const k of it.k) { const kk = norm(k); if (kk.length <= 3 ? n.includes(' ' + kk + ' ') : n.includes(kk)) s += kk.length > 5 ? 2 : 1; }
    if (s > score) { score = s; best = it; }
  }
  return best;
};

/* ---------- Interface ---------- */
const css = `
#pbot{position:fixed;right:20px;bottom:20px;z-index:80;font:15px/1.5 Inter,Rubik,system-ui,sans-serif;color:#14213d}
#pbot *{box-sizing:border-box}
#pbot button{font:inherit;min-height:0;border:0;cursor:pointer;margin:0}
#pbot .pb-l{position:relative;width:66px;height:66px;border-radius:50%;padding:0;background:linear-gradient(140deg,#3b82f6,#1e40af);box-shadow:0 12px 30px #1e3a8a66;display:grid;place-items:center;transition:transform .3s cubic-bezier(.3,1.4,.5,1)}
#pbot .pb-l:hover{transform:scale(1.08) rotate(-4deg)}
#pbot .pb-l::before{content:"";position:absolute;inset:-6px;border-radius:50%;border:3px solid #e6c56f;opacity:.0;animation:pbring 2.8s ease-out infinite}
@keyframes pbring{0%{transform:scale(.85);opacity:.9}80%,100%{transform:scale(1.25);opacity:0}}
#pbot .pb-l svg{width:44px;height:44px;animation:pbfloat 3.2s ease-in-out infinite}
@keyframes pbfloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
#pbot .pb-dot{position:absolute;top:4px;right:4px;width:14px;height:14px;border-radius:50%;background:#22c55e;border:3px solid #fff}
#pbot .pb-tip{position:absolute;right:78px;bottom:12px;width:max-content;max-width:230px;background:#fff;color:#14213d;padding:10px 14px;border-radius:16px 16px 4px 16px;box-shadow:0 10px 30px #0f1f4d33;font-weight:600;font-size:14px;opacity:0;transform:translateY(8px);transition:.35s;pointer-events:none}
#pbot .pb-tip.on{opacity:1;transform:none;pointer-events:auto}
#pbot .pb-tip b{color:#2563eb}
#pbot .pb-p{position:absolute;right:0;bottom:82px;width:min(380px,calc(100vw - 32px));height:min(580px,calc(100dvh - 130px));background:#f6f9ff;border-radius:24px;box-shadow:0 30px 70px #0f1f4d4d;display:flex;flex-direction:column;overflow:hidden;opacity:0;visibility:hidden;transform:translateY(16px) scale(.96);transform-origin:bottom right;transition:.3s cubic-bezier(.2,.8,.2,1)}
#pbot.open .pb-p{opacity:1;visibility:visible;transform:none}
#pbot .pb-h{display:flex;align-items:center;gap:12px;padding:16px 16px 14px;background:linear-gradient(120deg,#1e3a8a,#2563eb 60%,#3b82f6);color:#fff}
#pbot .pb-av{width:44px;height:44px;border-radius:50%;background:#ffffff26;display:grid;place-items:center;flex:none}
#pbot .pb-av svg{width:34px;height:34px}
#pbot .pb-h b{display:block;font:800 17px Montserrat,sans-serif}#pbot .pb-h small{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#dbeafe}
#pbot .pb-h small::before{content:"";width:8px;height:8px;border-radius:50%;background:#22c55e}
#pbot .pb-x{margin-left:auto;width:40px;height:40px;border-radius:50%;background:#ffffff22;color:#fff;font-size:20px;line-height:1}
#pbot .pb-m{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
#pbot .pb-b{max-width:86%;padding:11px 14px;border-radius:18px;animation:pbin .3s ease both;white-space:pre-line}
@keyframes pbin{from{opacity:0;transform:translateY(8px)}}
#pbot .pb-b.bot{background:#fff;border-bottom-left-radius:6px;box-shadow:0 4px 14px #0f1f4d12;align-self:flex-start}
#pbot .pb-b.me{background:linear-gradient(135deg,#3b82f6,#1d4ed8);color:#fff;border-bottom-right-radius:6px;align-self:flex-end}
#pbot .pb-a{display:flex;flex-direction:column;gap:6px;align-self:flex-start;max-width:86%;animation:pbin .3s ease .1s both}
#pbot .pb-a a{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:14px;background:#fff;border:1.5px solid #bfdbfe;color:#1d4ed8;font:700 14px Montserrat,sans-serif;text-decoration:none;transition:.2s}
#pbot .pb-a a::after{content:"→";transition:transform .2s}
#pbot .pb-a a:hover{background:#2563eb;color:#fff;border-color:#2563eb}#pbot .pb-a a:hover::after{transform:translateX(3px)}
#pbot .pb-a a.gold{background:linear-gradient(135deg,#f6d77d,#d39a2c);border-color:transparent;color:#0f1f4d}
#pbot .pb-c{display:flex;flex-wrap:wrap;gap:6px;animation:pbin .3s ease .15s both}
#pbot .pb-c button{padding:8px 13px;border-radius:999px;background:#e0ecff;color:#1d4ed8;font:600 13.5px Inter,sans-serif;transition:.2s}
#pbot .pb-c button:hover{background:#2563eb;color:#fff}
#pbot .pb-t{display:flex;gap:4px;padding:14px 16px;background:#fff;border-radius:18px;border-bottom-left-radius:6px;align-self:flex-start;box-shadow:0 4px 14px #0f1f4d12}
#pbot .pb-t i{width:8px;height:8px;border-radius:50%;background:#93c5fd;animation:pbdot 1s infinite}#pbot .pb-t i:nth-child(2){animation-delay:.15s}#pbot .pb-t i:nth-child(3){animation-delay:.3s}
@keyframes pbdot{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}
#pbot form{display:flex;gap:8px;padding:12px;background:#fff;border-top:1px solid #e3e9f5;margin:0}
#pbot input{flex:1;min-width:0;width:auto;font:16px Inter,sans-serif;min-height:46px;padding:10px 16px;border-radius:999px;border:1.5px solid #dbe4f3;background:#f6f9ff;color:#14213d;margin:0}
#pbot input:focus{outline:none;border-color:#3b82f6;box-shadow:0 0 0 4px #3b82f626}
#pbot .pb-s{width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,#3b82f6,#1d4ed8);color:#fff;display:grid;place-items:center;flex:none;transition:transform .2s}
#pbot .pb-s:hover{transform:scale(1.08)}
#pbot .pb-f{font-size:11px;color:#8a96b3;text-align:center;padding:0 12px 8px;background:#fff}
#pbot button:focus-visible,#pbot a:focus-visible{outline:3px solid #3b82f688;outline-offset:2px}
@media(max-width:600px){#pbot{right:14px;bottom:14px}#pbot .pb-l{width:58px;height:58px}#pbot .pb-l svg{width:38px;height:38px}#pbot .pb-p{position:fixed;left:10px;right:10px;bottom:84px;width:auto;height:min(78dvh,620px)}#pbot .pb-tip{right:68px;bottom:8px}}
@media(prefers-reduced-motion:reduce){#pbot *,#pbot *::before{animation:none!important;transition:none!important}}
`;
const face = `<svg viewBox="0 0 64 64" aria-hidden="true"><line x1="32" y1="6" x2="32" y2="14" stroke="#e6c56f" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="6" r="4" fill="#e6c56f"/><path d="M33 4c3-3 7-2 8 0-3 2-6 2-8 0z" fill="#7cc24a"/><rect x="10" y="14" width="44" height="36" rx="14" fill="#fff"/><rect x="16" y="21" width="32" height="20" rx="9" fill="#1e3a8a"/><circle cx="25" cy="31" r="4" fill="#7dd3fc"><animate attributeName="r" values="4;4;0.6;4;4" keyTimes="0;.9;.94;.98;1" dur="4s" repeatCount="indefinite"/></circle><circle cx="39" cy="31" r="4" fill="#7dd3fc"><animate attributeName="r" values="4;4;0.6;4;4" keyTimes="0;.9;.94;.98;1" dur="4s" repeatCount="indefinite"/></circle><path d="M27 37q5 3 10 0" stroke="#7dd3fc" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="5" y="26" width="6" height="12" rx="3" fill="#e6c56f"/><rect x="53" y="26" width="6" height="12" rx="3" fill="#e6c56f"/><circle cx="17" cy="46" r="3" fill="#fca5a5"/><circle cx="47" cy="46" r="3" fill="#fca5a5"/><rect x="22" y="50" width="20" height="8" rx="4" fill="#fff" opacity=".9"/></svg>`;

const st = document.createElement('style'); st.textContent = css; document.head.append(st);
const root = document.createElement('div'); root.id = 'pbot';
root.innerHTML = `
 <div class="pb-p" role="dialog" aria-label="Pardess_Bot, l'assistant de l'école" aria-modal="false">
  <div class="pb-h"><div class="pb-av">${face}</div><div><b>Pardess_Bot</b><small>Assistant de l'école · répond tout de suite</small></div><button class="pb-x" type="button" aria-label="Fermer l'assistant">×</button></div>
  <div class="pb-m" aria-live="polite"></div>
  <form autocomplete="off"><input type="text" placeholder="Écrivez votre question…" aria-label="Votre question"><button class="pb-s" type="submit" aria-label="Envoyer"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg></button></form>
  <div class="pb-f">Assistant automatique · pour une réponse personnelle, écrivez-nous sur WhatsApp</div>
 </div>
 <div class="pb-tip" role="status">Une question ? <b>Je suis Pardess_Bot</b>, je vous guide !</div>
 <button class="pb-l" type="button" aria-label="Ouvrir Pardess_Bot, l'assistant de l'école" aria-expanded="false">${face}<span class="pb-dot"></span></button>`;
document.body.append(root);

const $ = s => root.querySelector(s), msgs = $('.pb-m'), input = $('input'), tip = $('.pb-tip');
const esc = s => s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const scroll = () => { msgs.scrollTop = msgs.scrollHeight; };
const add = (html, cls) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; msgs.append(d); scroll(); return d; };

const linkFor = href => {
  if (href === 'insc') return { href: (typeof INSCRIPTION_URL !== 'undefined' && INSCRIPTION_URL) || 'inscription.html', gold: true };
  if (href === 'wa') return { href: WA, ext: true };
  if (href === 'login') return { href: '#', login: true };
  if (href === '#bourse') return { href: (typeof INSCRIPTION_URL !== 'undefined' && INSCRIPTION_URL) || 'inscription.html' };
  return { href, ext: /^https?:/.test(href) };
};
const actions = list => {
  const box = add('', 'pb-a');
  list.forEach(([label, href]) => {
    const L = linkFor(href), a = document.createElement('a');
    a.textContent = label; a.href = L.href;
    if (L.gold) a.className = 'gold';
    if (L.ext) { a.target = '_blank'; a.rel = 'noopener'; }
    if (L.login) a.addEventListener('click', e => { e.preventDefault(); const b = document.querySelector('[data-login]'); close(); b && b.click(); });
    else a.addEventListener('click', () => { if (L.href.includes('#') && !L.ext) close(); });
    box.append(a);
  });
};
const chips = () => {
  const box = add('', 'pb-c');
  CHIPS.forEach(([label, id]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => ask(label, id); box.append(b); });
};
const reply = it => {
  const t = add('<i></i><i></i><i></i>', 'pb-t');
  setTimeout(() => {
    t.remove();
    if (!it) {
      add("Je n'ai pas bien compris, désolé. Choisissez un sujet ci-dessous, ou posez votre question directement au secrétariat sur WhatsApp.", 'pb-b bot');
      actions([['Écrire sur WhatsApp', 'wa'], ['Appeler le 01 42 31 02 24', 'tel:+33142310224']]);
      chips(); return;
    }
    add(esc(it.t), 'pb-b bot');
    if (it.a) actions(it.a);
    if (it.chips) chips();
  }, 550);
};
const ask = (text, id) => {
  add(esc(text), 'pb-b me');
  const it = id === 'insc_q' ? INTENTS.find(x => x.id === 'insc') : id ? INTENTS.find(x => x.id === id) : findIntent(text);
  reply(it);
};

let started = false;
const open = () => {
  root.classList.add('open'); $('.pb-l').setAttribute('aria-expanded', 'true'); tip.classList.remove('on');
  if (!started) { started = true; add("Bonjour et bienvenue ! Je suis Pardess_Bot, l'assistant de l'école Pardess Hannah.\nPosez-moi votre question, ou choisissez un sujet :", 'pb-b bot'); chips(); }
  if (matchMedia('(min-width:601px)').matches) setTimeout(() => input.focus(), 250);
};
const close = () => { root.classList.remove('open'); $('.pb-l').setAttribute('aria-expanded', 'false'); };
$('.pb-l').addEventListener('click', () => root.classList.contains('open') ? close() : open());
$('.pb-x').addEventListener('click', close);
tip.addEventListener('click', open);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) close(); });
$('form').addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); const q = input.value.trim(); if (!q) return; input.value = ''; ask(q); });

/* Petite bulle d'invitation, une fois par visite */
let seen = false; try { seen = sessionStorage.getItem('pbtip') === '1'; } catch (e) {}
if (!seen) setTimeout(() => { if (!root.classList.contains('open')) { tip.classList.add('on'); try { sessionStorage.setItem('pbtip', '1'); } catch (e) {} setTimeout(() => tip.classList.remove('on'), 7000); } }, 3500);
}
