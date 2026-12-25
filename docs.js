/* ===== Pardess · Création des documents PDF (certificat de scolarité, factures) =====
   Utilisé par l'espace parents (certificat) et par le compte administrateur (factures).
   Nécessite lib/jspdf.umd.min.js. */
window.PardessDocs = (() => {
  const TARIF = { t: [0, 4300, 8100, 11400, 13900], sixieme: 4600, car: 1300, garderie: 450, etude: 500, insc: 50, secu: 100, caution: 420 };
  const CLASSE_NOM = {
    'Gan 1': 'Petite section de maternelle', 'Gan 2': 'Moyenne section de maternelle', 'Gan 3': 'Grande section de maternelle',
    'Petite section': 'Petite section de maternelle', 'Moyenne section': 'Moyenne section de maternelle', 'Grande section': 'Grande section de maternelle',
    'CP': 'Cours préparatoire (CP)', 'CE1': 'Cours élémentaire 1re année (CE1)', 'CE2': 'Cours élémentaire 2e année (CE2)',
    'CM1': 'Cours moyen 1re année (CM1)', 'CM2': 'Cours moyen 2e année (CM2)', '6e': 'Sixième (6e)', '6e (filles)': 'Sixième (6e)'
  };
  /* Classe écrite de différentes façons (« GAN 2 », « ce1 », « Moyenne section ») → forme officielle de la base */
  const normClasse = t => {
    const k = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const M = { GAN1: 'Gan 1', PS: 'Gan 1', PETITESECTION: 'Gan 1', GAN2: 'Gan 2', MS: 'Gan 2', MOYENNESECTION: 'Gan 2', GAN3: 'Gan 3', GS: 'Gan 3', GRANDESECTION: 'Gan 3',
      CP: 'CP', CE1: 'CE1', CE2: 'CE2', CM1: 'CM1', CM2: 'CM2', '6E': '6e', '6EFILLES': '6e', SIXIEME: '6e' };
    return M[k] || '';
  };
  const mater = c => /^Gan/.test(normClasse(c));
  const eur = n => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u202f|\u00a0/g, ' ') + ' €';
  const dateFr = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const anneeScolaire = (d = new Date()) => { const y = d.getFullYear(); return d.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };
  const MOIS = ['septembre', 'octobre', 'novembre', 'décembre', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août'];

  /* Calcul proposé pour une famille : enfants = [{prenom, classe, car, garde}] */
  const calcul = (enfants, opts = {}) => {
    const kids = enfants.filter(e => normClasse(e.classe));
    const six = kids.filter(e => normClasse(e.classe) === '6e');
    const autres = kids.length - six.length;
    const scol = autres ? (TARIF.t[Math.min(autres, 4)] + Math.max(0, autres - 4) * (TARIF.t[4] - TARIF.t[3])) : 0;
    const L = [];
    if (autres) L.push({ libelle: `Scolarité et cantine – ${autres} enfant${autres > 1 ? 's' : ''} (maternelle / primaire)`, montant: scol });
    six.forEach(e => L.push({ libelle: `Scolarité et cantine – ${e.prenom || 'enfant'} (6e)`, montant: TARIF.sixieme }));
    kids.filter(e => e.car).forEach(e => L.push({ libelle: `Transport scolaire (car) – ${e.prenom || ''}`.trim(), montant: TARIF.car }));
    kids.filter(e => e.garde).forEach(e => L.push({ libelle: `${mater(e.classe) ? 'Garderie' : 'Étude'} après la classe – ${e.prenom || ''}`.trim(), montant: mater(e.classe) ? TARIF.garderie : TARIF.etude }));
    if (kids.length) L.push({ libelle: 'Frais de sécurité (par famille)', montant: TARIF.secu });
    if (kids.length && opts.avecInscription !== false) L.push({ libelle: 'Frais d’inscription', montant: TARIF.insc });
    if (opts.bourse) L.push({ libelle: 'Réduction (bourse accordée sur la scolarité)', montant: -Math.abs(opts.bourse) });
    if (opts.dejaRegle) L.push({ libelle: 'Déjà réglé en ligne à l’inscription', montant: -Math.abs(opts.dejaRegle) });
    const total = L.reduce((s, l) => s + l.montant, 0);
    const nb = opts.mois || 10;
    const mensuel = Math.floor(total / nb * 100) / 100;
    const dernier = Math.round((total - mensuel * (nb - 1)) * 100) / 100;
    return { lignes: L, total, mensuel, dernier, nbMois: nb, ignores: enfants.filter(e => !normClasse(e.classe)).map(e => e.prenom) };
  };

  /* ---------- outils PDF ---------- */
  let logo = null;
  const getLogo = async () => {
    if (logo !== null) return logo;
    try {
      const b = await (await fetch('img/logo-ecole.png')).blob();
      const bmp = await createImageBitmap(b);
      const k = Math.min(1, 320 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
      logo = cv.toDataURL('image/jpeg', 0.9);
    } catch { logo = ''; }
    return logo;
  };
  const newDoc = () => { const { jsPDF } = window.jspdf; return new jsPDF({ unit: 'mm', format: 'a4' }); };
  const entete = async (doc, R) => {
    const lg = await getLogo();
    if (lg) try { doc.addImage(lg, 'JPEG', 20, 14, 24, 24); } catch {}
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(15, 31, 77);
    doc.text(R.nom_ecole || 'Complexe scolaire Pardess Hannah', 50, 22);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(80, 90, 110);
    doc.text('Crèche – Maternelle – Primaire – Collège', 50, 28);
    doc.text(`${R.adresse_ecole || '32 rue Victor Basch, 92120 Montrouge'} · Tél. ${R.telephone_ecole || '01 42 31 02 24'}`, 50, 33);
    doc.text(R.email_admin || 'contact@pardesshannah.fr', 50, 38);
    doc.setDrawColor(230, 197, 111); doc.setLineWidth(0.8); doc.line(20, 44, 190, 44);
    doc.setTextColor(20, 33, 61);
  };
  const pied = (doc, R) => {
    doc.setFontSize(8); doc.setTextColor(120, 128, 145);
    const t = [R.association, R.siret ? 'SIRET ' + R.siret : '', R.mentions_facture].filter(Boolean).join(' · ');
    if (t) doc.text(doc.splitTextToSize(t, 170), 105, 284, { align: 'center' });
  };

  /* ---------- Certificat de scolarité ---------- */
  const certificat = async ({ R, enfant, classe, annee }) => {
    const doc = newDoc(); await entete(doc, R);
    const f = enfant.sexe === 'F';
    doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
    doc.text('CERTIFICAT DE SCOLARITÉ', 105, 66, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(80, 90, 110);
    doc.text(`Année scolaire ${annee}`, 105, 74, { align: 'center' });
    doc.setTextColor(20, 33, 61); doc.setFontSize(12);
    const sign = R.signataire || 'Eve MIMOUN', fct = (R.fonction_signataire || 'Cheffe d’établissement').toLowerCase();
    let y = 94;
    const para = t => { const l = doc.splitTextToSize(t, 166); doc.text(l, 22, y); y += l.length * 7 + 4; };
    const fem = /cheffe|directrice|présidente|madame|mme/i.test((R.fonction_signataire || 'Cheffe') + ' ' + sign);
    para(`Je ${fem ? 'soussignée, Madame' : 'soussigné, Monsieur'} ${sign.replace(/^(madame|monsieur|mme|m\.)\s+/i, '')}, ${fct} du ${R.nom_ecole || 'Complexe scolaire Pardess Hannah'}, situé ${R.adresse_ecole || '32 rue Victor Basch, 92120 Montrouge'}, certifie que l’élève :`);
    y += 2;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
    doc.text(`${enfant.prenom} ${(enfant.nom || '').toUpperCase()}`, 105, y, { align: 'center' }); y += 8;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(12);
    if (enfant.date_naissance) { doc.text(`${f ? 'née' : 'né'} le ${dateFr(enfant.date_naissance)}`, 105, y, { align: 'center' }); y += 12; } else y += 6;
    para(`est ${f ? 'inscrite' : 'inscrit'} et ${f ? 'scolarisée' : 'scolarisé'} dans notre établissement pour l’année scolaire ${annee}, en classe de : ${CLASSE_NOM[normClasse(classe)] || classe}.`);
    para('Ce certificat est délivré à la demande de la famille, pour servir et valoir ce que de droit.');
    y += 10;
    doc.text(`Fait à ${R.ville_signature || 'MONTROUGE'}, le ${dateFr(new Date())}`, 120, y); y += 9;
    doc.text(R.fonction_signataire || 'Cheffe d’établissement', 120, y); y += 7;
    doc.setFont('helvetica', 'bold'); doc.text(sign, 120, y);
    pied(doc, R);
    return doc.output('blob');
  };

  /* ---------- Facture annuelle ou mensuelle ---------- */
  const facture = async ({ R, numero, famille, parent, annee, lignes, total, type, mois, montantMois, nbMois, enfants }) => {
    const doc = newDoc(); await entete(doc, R);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
    doc.text(type === 'facture_mensuelle' ? 'FACTURE MENSUELLE' : 'FACTURE ANNUELLE', 20, 60);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
    doc.text(`N° ${numero}`, 20, 67); doc.text(`Date : ${dateFr(new Date())}`, 20, 73);
    doc.text(`Année scolaire : ${annee}`, 20, 79);
    if (type === 'facture_mensuelle' && mois) doc.text(`Période : ${mois}`, 20, 85);
    // destinataire
    doc.setFont('helvetica', 'bold'); doc.text(`Famille ${famille.nom || ''}`, 120, 60);
    doc.setFont('helvetica', 'normal');
    const dest = [parent ? `${parent.prenom || ''} ${parent.nom || ''}`.trim() : '', famille.adresse, [famille.code_postal, famille.ville].filter(Boolean).join(' ')].filter(Boolean);
    dest.forEach((l, i) => doc.text(String(l), 120, 66 + i * 6));
    if (enfants && enfants.length) doc.text(doc.splitTextToSize('Élève(s) : ' + enfants.join(', '), 70), 120, 66 + dest.length * 6 + 2);
    // tableau
    let y = 100;
    doc.setFillColor(15, 31, 77); doc.rect(20, y - 6, 170, 9, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
    doc.text('Désignation', 24, y); doc.text('Montant', 186, y, { align: 'right' });
    doc.setTextColor(20, 33, 61); doc.setFont('helvetica', 'normal'); y += 10;
    lignes.forEach((l, i) => {
      if (i % 2) { doc.setFillColor(244, 246, 251); doc.rect(20, y - 6, 170, 9, 'F'); }
      const t = doc.splitTextToSize(l.libelle, 130); doc.text(t, 24, y); doc.text(eur(l.montant), 186, y, { align: 'right' });
      y += Math.max(9, t.length * 5 + 4);
    });
    doc.setDrawColor(200, 205, 215); doc.line(20, y - 4, 190, y - 4); y += 4;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text('Total annuel', 24, y); doc.text(eur(total), 186, y, { align: 'right' }); y += 10;
    if (type === 'facture_mensuelle') {
      doc.setFillColor(253, 246, 227); doc.rect(20, y - 6, 170, 11, 'F');
      doc.text(`Montant de cette mensualité${mois ? ' (' + mois + ')' : ''}`, 24, y + 1); doc.text(eur(montantMois), 186, y + 1, { align: 'right' }); y += 14;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
      doc.text(`Le total annuel est réglé en ${nbMois} mensualités, de septembre à juin.`, 24, y); y += 8;
    } else {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
      doc.text(`Soit ${nbMois} mensualités de ${eur(Math.floor(total / nbMois * 100) / 100)} environ, de septembre à juin.`, 24, y); y += 8;
    }
    doc.setFontSize(10); doc.setTextColor(80, 90, 110);
    doc.text(`Fait à ${R.ville_signature || 'MONTROUGE'}, le ${dateFr(new Date())}`, 120, y + 14);
    pied(doc, R);
    return doc.output('blob');
  };

  return { TARIF, calcul, certificat, facture, normClasse, CLASSE_NOM, eur, dateFr, anneeScolaire, MOIS };
})();
