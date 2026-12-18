/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — GESTION DES RÈGLEMENTS
   Règlements clients (encaissements) et fournisseurs (décaissements) :
     1. Saisie du règlement            4. Affectation aux échéances (totale ou partielle)
     2. Choix du client / fournisseur  5. Validation
     3. Factures et échéances ouvertes 6. Accusé de règlement (impression)
   Écrans : /reglements/encaissements · /reglements/decaissements (historique),
            /reglements/saisie, /reglements/fiche (règlement X.rgFiche), /reglements/factures (suivi).
   Données : DB.reglements (format de la modale « reglement » de modals.js, enrichi :
   type C/F, cpt (compte général), jnl (journal), refBanque, obs) ; DB.reglFrn (ancien historique fournisseurs) repris en lecture.
   Échéances : regEcheances() de modals.js. Chargé après ext-docs-actions.js.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const AUJ = aujourdhui;
const jd = d => { const p=String(d||'').split('/').map(Number); return p.length===3&&p[2] ? Math.round(Date.UTC(p[2],p[1]-1,p[0])/864e5) : 0; };
const dateOk = s => /^\d{2}\/\d{2}\/\d{4}$/.test(String(s||'').trim()) && jd(s)>0;
const MT = v => F(Math.round(+v||0));

/* ── Devises (Comptabilité › Devises et cours) : règlement en devise, converti en devise du Shop au cours du jour ── */
const DEVP = () => typeof devPrincipale==='function' ? devPrincipale().code : 'MGA';
const SG = c => typeof signeDevise==='function' ? signeDevise(c) : c;
const DEC = c => typeof decDevise==='function' ? decDevise(c) : 2;
const MD = (v, c) => (+v||0).toLocaleString('fr-FR', {minimumFractionDigits:DEC(c), maximumFractionDigits:DEC(c)});
const arrDev = (v, c) => { const p=Math.pow(10, DEC(c)); return Math.round((+v||0)*p)/p; };
const DEVS = () => typeof devisesSaisie==='function' ? devisesSaisie() : [{code:'EUR',lib:'Euro',signe:'€'},{code:'USD',lib:'Dollar des États-Unis',signe:'$'}];
const coursA = (c, d) => typeof coursDevise==='function' ? coursDevise(c, d) : null;
const etranger = S_ => !!(S_ && S_.dev && S_.dev!==DEVP());
/* Cours proposé : celui de la date du règlement, à défaut le dernier cours antérieur */
function majCours(S_){ if(!etranger(S_)){ S_.cours=1; S_.coursInfo=null; return; } const c=coursA(S_.dev, S_.d); S_.coursInfo=c; S_.cours=c?+c.cours:0; }
/* Montant en devise du Shop = montant en devise × cours */
/* Conversion dans les deux sens : le dernier montant saisi (devise ou Ar) fait foi, l'autre suit selon le cours */
function convertir(S_){ if(!etranger(S_)) return;
  if(S_.maitre==='ar') S_.mtDev = S_.cours>0 ? arrDev((+S_.montant||0)/S_.cours, S_.dev) : 0;
  else S_.montant = Math.round((+S_.mtDev||0)*(+S_.cours||0)); }
const coursHint = S_ => { const c=S_.coursInfo;
  return S_.coursManuel ? '<span style="color:var(--warn)">Cours saisi manuellement</span>'+(c?' (cours du '+esc(c.date)+' : '+FQ(c.cours)+')':'')+' · <a href="#" onclick="event.preventDefault();rgCoursDuJour()" style="color:var(--accent)">reprendre le cours</a>'
    : !c ? '<span style="color:var(--danger)">Aucun cours enregistré pour '+esc(S_.dev)+'</span> · Comptabilité › Devises et cours'
    : c.exact ? 'Cours du '+esc(c.date)+' · 1 '+esc(S_.dev)+' = '+FQ(c.cours)+' '+esc(SG(DEVP()))
    : '<span style="color:var(--warn)">Dernier cours connu : '+esc(c.date)+'</span> (aucun cours au '+esc(S_.d)+')'; };

if(!DB.reglements) DB.reglements = [];

/* ── Référentiels ── */
const TYPE = {
  C:{lib:'Client', pl:'Clients', mvt:'Encaissement', mvts:'Encaissements', pre:'ENC', liste:'/reglements/encaissements', tiers:'C', fac:'FV',
     acc:'Accusé de réception de règlement'},
  F:{lib:'Fournisseur', pl:'Fournisseurs', mvt:'Décaissement', mvts:'Décaissements', pre:'DEC', liste:'/reglements/decaissements', tiers:'F', fac:'FA',
     acc:'Avis de règlement fournisseur'}
};
/* Modes de paiement (Paramétrage) : compte général et journal de comptabilisation repris par défaut */
const MODES = () => {
  const L = (X.pm||[]).filter(m=>m.actif && m.type!=='Crédit').map(m=>({lib:m.lib, type:m.type, ref:m.ref, ops:m.ops||[], cpt:m.cpt||'', jnl:m.jnl||'', lien:m.lien||''}));
  return L.length ? L : [{lib:'Espèces',type:'Espèces',ref:'Aucune',ops:[],cpt:'531000',jnl:'CAI'},{lib:'Chèque',type:'Chèque',ref:'Obligatoire',ops:[],cpt:'512100',jnl:'BNI'},{lib:'Virement',type:'Virement',ref:'Facultative',ops:[],cpt:'512100',jnl:'BNI'}].concat(SPECIAUX);
};
/* Bon d'achat et points de fidélité : modes système de Paramétrage › Modes de paiement (lien 'bon' / 'pts'),
   rattachés à Ventes › Fidélisation › Bons d'achat et Ventes › Fidélisation › Fidélité client. Réservés aux règlements clients.
   SPECIAUX : valeurs de repli si le paramétrage est absent, et lecture des anciens règlements. */
const SPECIAUX = [
  {lib:'Bon d\'achat', type:'Bon d\'achat', ref:'Aucune', ops:[], cpt:'419800', jnl:'OD', lien:'bon'},
  {lib:'Points de fidélité', type:'Points de fidélité', ref:'Aucune', ops:[], cpt:'709700', jnl:'OD', lien:'pts'}];
const BA = () => W.BA_API;
const modesDe = ty => MODES().filter(m=>!m.lien || (ty==='C' && BA()));
const modeDe = lib => MODES().find(m=>m.lib===lib) || SPECIAUX.find(m=>m.lib===lib) || {lib:lib, type:lib, ref:'Facultative', ops:[], cpt:'', jnl:''};
const special = S_ => modeDe(S_.mode).lien || '';
/* Libellé du mode rattaché actif ('bon' / 'pts'), '' s'il est désactivé dans le paramétrage */
const libLien = l => (MODES().find(m=>m.lien===l)||{}).lib || '';
/* Compte général : comptes de trésorerie (classe 5) du plan comptable, plus les comptes des bons d'achat et des points */
const CPT_SPEC = [{code:'419800',lib:'Clients · bons d\'achat émis'},{code:'709700',lib:'RRR accordés · fidélité (points)'}];
const COMPTES = () => { const L0 = typeof PM_CPTS==='function' ? PM_CPTS() : [];
  const L = L0.length ? L0 : [{code:'531000',lib:'Caisse principale'},{code:'512100',lib:'BNI Madagascar'},{code:'512200',lib:'BOA Madagascar'}];
  return L.concat(CPT_SPEC.filter(c=>!L.some(x=>x.code===c.code))); };
/* Journal : journaux de trésorerie actifs (Comptabilité › Journaux), plus le journal des opérations diverses */
const JOURNAUX = () => { const L0 = typeof PM_JNLS==='function' ? PM_JNLS() : [];
  const L = L0.length ? L0 : [{code:'CAI',lib:'Caisse principale',cpt:'531000'},{code:'BNI',lib:'Banque BNI Madagascar',cpt:'512100'}];
  return L.some(j=>j.code==='OD') ? L : L.concat([{code:'OD',lib:'Opérations diverses',cpt:''}]); };
/* Anciens règlements : « banque » contenait un code journal (BNI, CAI…) */
const compteDe = code => COMPTES().find(c=>c.code===code) || (()=>{ const j=JOURNAUX().find(x=>x.code===code); return j ? COMPTES().find(c=>c.code===j.cpt) : null; })();
const journalDe = code => JOURNAUX().find(j=>j.code===code);
const cptLib = code => { const c=compteDe(code); return c ? c.code+' · '+c.lib : (code||'—'); };
const jnlLib = code => { const j=journalDe(code); return j ? j.code+' · '+j.lib : (code||'—'); };
/* Valeurs par défaut du mode : son compte et son journal ; à défaut, caisse pour les espèces, sinon banque */
const defautsMode = modeLib => { const m=modeDe(modeLib), C=COMPTES(), J=JOURNAUX();
  const cpt = m.cpt || ((m.type==='Espèces' ? C.find(c=>c.code.indexOf('53')===0) : C.find(c=>c.code.indexOf('512')===0)) || C[0] || {}).code || '';
  const jnl = m.jnl || (J.find(j=>j.cpt===cpt) || {}).code || '';
  return {cpt:cpt, jnl:jnl}; };
const refRequise = modeLib => modeDe(modeLib).ref==='Obligatoire' || ['Chèque','Virement','Mobile money'].includes(modeDe(modeLib).type);
const tiersListe = ty => DB.tiers.filter(t=>t.t===TYPE[ty].tiers).concat(((X.clPlus)||[]).filter(t=>t.t===TYPE[ty].tiers && !DB.tiers.some(x=>x.c===t.c)))
  .sort((a,b)=>String(a.n).localeCompare(String(b.n)));
const tiersDe = (ty, c) => tiersListe(ty).find(t=>t.c===c);

/* ── Factures et échéances ── */
const facturesDe = (ty, tc) => (ty==='C' ? DB.docs : DB.achats).filter(d=>d.ty===TYPE[ty].fac && d.e!==7 && (!tc || d.tc===tc));
const statutFacture = d => { const ttc=+d.ttc||0, rr=Math.max(0,+d.rr||0);
  if(d.e===7) return {k:'ann', lib:'Annulée', b:'n'};
  if(rr<=0) return {k:'reg', lib:'Réglée', b:'o'};
  if(rr<ttc) return {k:'part', lib:'Partiellement réglée', b:'w'};
  return {k:'non', lib:'Non réglée', b:'d'}; };
const echeancesDe = d => typeof regEcheances==='function' ? regEcheances(d) : [{n:d.n, i:0, date:d.ec||d.d, montant:+d.ttc||0, rr:+d.rr||0}];
const echeancesOuvertes = (ty, tc) => facturesDe(ty, tc).filter(d=>(+d.rr||0)>0)
  .flatMap(d=>echeancesDe(d).map(e=>({...e, dFac:d.d, retard:Math.max(0, jd(AUJ)-jd(e.date))})))
  .sort((a,b)=>jd(a.date)-jd(b.date) || String(a.n).localeCompare(String(b.n)));
const prochaineEcheance = d => { const E=echeancesDe(d); return E.length ? E[0].date : (d.ec||d.d); };

/* ── Historique : DB.reglements (+ ancien historique fournisseurs DB.reglFrn) ── */
const typeDe = r => r.type || (r.clientId && DB.tiers.some(t=>t.c===r.clientId && t.t==='F') ? 'F' : 'C');
function historique(ty){
  const L = DB.reglements.filter(r=>typeDe(r)===ty).map(r=>({
    n:r.ref, d:r.date, type:ty, tc:r.clientId||'', tn:r.client||'', mode:r.mode||'—', cpt:r.cpt||r.banque||'', jnl:r.jnl||(journalDe(r.banque)?r.banque:''), refb:r.refBanque||(r.modes&&r.modes[0]&&r.modes[0].ref)||'',
    acompte:!!r.acompte, origine:r.origine||null, repartition:r.repartition||[],
    montant:+r.montant||0, dev:r.devise||DEVP(), cours:+r.cours||1, mtDev:r.montantDevise!=null?+r.montantDevise:+r.montant||0, coursManuel:!!r.coursManuel, impute:+r.impute||0, na:+r.nonAffecte||0, imputations:r.imputations||[], etat:r.etat||(ty==='C'?'Encaissé':'Décaissé'), obs:r.obs||'', src:r}));
  if(ty==='F') ((W.DB && W.DB.reglFrn) || DB.reglFrn || []).forEach(r=>{ if(L.some(x=>x.n===r.n)) return;
    L.push({n:r.n, d:r.d, type:'F', tc:r.frn, tn:r.fnm, mode:r.mode, cpt:'', jnl:'', refb:r.ref||'', montant:+r.m||0, impute:+r.m||0, na:0,
      imputations:(r.factures||[]).map(f=>({facture:f, montant:null})), etat:r.etat, obs:'', ancien:true, src:r}); });
  return L.sort((a,b)=>jd(b.d)-jd(a.d) || String(b.n).localeCompare(String(a.n)));
}
const reglementDe = n => { for(const ty of ['C','F']){ const r=historique(ty).find(x=>x.n===n); if(r) return r; } return null; };
function prochainNumero(ty){
  const re = new RegExp('^'+TYPE[ty].pre+'-2026-(\\d+)$');
  const max = DB.reglements.reduce((m,r)=>{ const x=re.exec(r.ref||''); return x ? Math.max(m,+x[1]) : m; }, ty==='C'?890:120);
  return TYPE[ty].pre+'-2026-'+String(max+1).padStart(6,'0');
}

/* ══════════ Saisie ══════════ */
/* facture : n° d'un document (ou liste de n°) depuis lequel on règle. Le type, le tiers et les échéances
   sont alors ceux du document : type et tiers verrouillés, seules ses échéances sont proposées. */
function nouvelleSaisie(ty, tc, facture, fige){
  const m = MODES()[0].lib, df = defautsMode(m), fs = facture ? [].concat(facture) : [];
  X.rgS = {type:ty, n:prochainNumero(ty), d:AUJ, tc:tc||'', mode:m, cpt:df.cpt, jnl:df.jnl, refb:'', op:'', montant:0, obs:'', aff:{},
    facture:fs[0]||'', factures:fs, verrou:fs.length>0, typeFige:!!fige||fs.length>0,
    dev:DEVP(), cours:1, coursInfo:null, coursManuel:false, mtDev:0};
  /* Document en devise : le règlement est proposé dans la devise du document, au cours du jour du règlement */
  const doc = fs.length ? (DB.docs.concat(DB.achats)).find(d=>d.n===fs[0]) : null;
  if(doc && doc.dev && doc.dev!==DEVP()){ X.rgS.dev=doc.dev; X.rgS.coursDoc=+doc.cours||0; majCours(X.rgS); }
  chargerEcheances();
  if(fs.length){ const S_=X.rgS; S_.montant = S_.ech.reduce((s,e)=>s+e.rr,0); if(etranger(S_) && S_.cours) S_.mtDev=arrDev(S_.montant/S_.cours, S_.dev); affecterAuto(); }
}
const cle = e => e.n+'#'+e.i;
const idDe = k => 'rg-st-'+k.replace(/[^\w]/g,'_');
function chargerEcheances(){ const S_=X.rgS;
  /* Acompte sur commande : échéances de l'échéancier de la commande */
  if(S_.acompteDe){ S_.ech=[]; S_.aff={}; return;   /* acompte : pas d'affectation sur les échéances, il crée sa propre échéance */
    S_.ech=echeancesCommande(docDe(S_.acompteDe)); Object.keys(S_.aff).forEach(k=>{ if(!S_.ech.some(e=>cle(e)===k)) delete S_.aff[k]; }); return; }
  S_.ech = S_.tc ? echeancesOuvertes(S_.type, S_.tc) : [];
  if(S_.verrou && S_.factures.length) S_.ech = S_.ech.filter(e=>S_.factures.includes(e.n));
  Object.keys(S_.aff).forEach(k=>{ if(!S_.ech.some(e=>cle(e)===k)) delete S_.aff[k]; }); }
const totalAffecte = () => Object.values(X.rgS.aff).reduce((s,v)=>s+(+v||0),0);
/* Affectation automatique : échéances les plus anciennes d'abord (ou celles d'une seule facture) */
function affecterAuto(seule){
  const S_=X.rgS; let reste=+S_.montant||0; S_.aff={};
  S_.ech.filter(e=>!seule || e.n===seule).forEach(e=>{ if(reste<=0) return; const v=Math.min(e.rr, reste); S_.aff[cle(e)]=v; reste-=v; });
}
const badgeEch = (e, v) => v<=0 ? xb('Non affectée','n') : v>=e.rr ? xb('Soldée','o') : xb('Partielle · reste '+MT(e.rr-v),'w');
const ctlTxt = (S_, ta, na) => na<0 ? '✗ Le total affecté dépasse le montant du règlement de '+MT(-na)+' Ar'
  : na>0 && S_.tc ? (S_.type==='C'?'Acompte client':'Avance fournisseur')+' non affecté(e) : '+MT(na)+' Ar'
  : ta>0 ? '✓ Règlement entièrement affecté' : '';
const affModeTxt = S_ => S_.affManuel
  ? '✎ Affectation manuelle · <a href="#" onclick="event.preventDefault();rgAuto()" style="color:var(--accent)">revenir à l\'affectation automatique</a>'
  : '↻ Affectation automatique : suit le montant total (échéances les plus anciennes d\'abord)';
/* ── Bon d'achat et points de fidélité ── */
function encoursS(S_){ return (S_.ech||[]).reduce((s,e)=>s+e.rr,0); }
function nomTiers(S_){ return (tiersDe(S_.type, S_.tc)||{}).n || ''; }
/* Valeur des points (Ar ou % de l'encours selon le programme), plafonnée à l'encours */
function valeurPts(S_, n){ if(!BA()) return 0; const du=encoursS(S_), v=BA().valeurPoints(n, du); return du>0 ? Math.min(du, v) : v; }
/* Points proposés : juste ce qu'il faut pour couvrir l'encours, dans la limite du solde (multiples de la conversion) */
function ptsPropose(S_){ if(!BA() || !S_.tc) return 0; const P=BA().P(), solde=BA().solde(S_.tc), pas=P.conv.pts;
  if(solde<P.seuil) return 0; const max=Math.floor(solde/pas)*pas, du=encoursS(S_);
  if(P.conv.mode!=='montant' || !du) return max;
  return Math.min(max, Math.max(P.seuil, Math.ceil(du/P.conv.val)*pas)); }
function ptsErreur(S_){ if(!BA()) return 'Programme de fidélité indisponible'; const P=BA().P(), solde=BA().solde(S_.tc);
  if(!S_.tc) return 'Choisissez le client'; if(!(S_.pts>0)) return 'Saisissez le nombre de points à utiliser';
  if(S_.pts<P.seuil) return 'Minimum '+P.seuil+' points pour payer'; if(S_.pts%P.conv.pts) return 'Utilisez un multiple de '+P.conv.pts+' points';
  if(S_.pts>solde) return 'Points insuffisants : '+solde+' point(s) disponible(s)'; if(!(S_.montant>0)) return 'Aucun montant à régler par points'; return ''; }
function ptsHint(S_){ if(!BA()) return ''; const P=BA().P(), e=S_.pts?ptsErreur(S_):'';
  return 'Solde du client : <b>'+F(BA().solde(S_.tc))+'</b> point(s) · '+P.conv.pts+' points = '+(P.conv.mode==='montant'?F(P.conv.val)+' Ar':P.conv.val+' % de l\'encours')+' · seuil '+P.seuil
    +(e?'<br><span style="color:var(--danger)">✗ '+esc(e)+'</span>':''); }
function appliquerBon(rendre){ const S_=X.rgS; if(!S_ || !BA()) return; S_.bonErr=''; S_.bonSurplus=0;
  if(!S_.bon){ S_.montant=0; }
  else { const refus=BA().refus(S_.bon, nomTiers(S_));
    if(refus){ S_.bonErr=refus; S_.montant=0; }
    else { const b=BA().bon(S_.bon), du=encoursS(S_); S_.bon=b.n; S_.montant = du>0 ? Math.min(b.m, du) : b.m; S_.bonSurplus=b.m-S_.montant; } }
  S_.affManuel=false; affecterAuto(); if(rendre) render();
  if(S_.bon) S_.bonErr ? toast('Bon refusé', S_.bonErr, 'err') : toast('Bon d\'achat accepté', S_.bon+' · '+MT(S_.montant)+' Ar'+(S_.bonSurplus>0?' · surplus de '+MT(S_.bonSurplus)+' Ar non rendu':''),'ok'); }
/* Saisie du bon d'achat ou des points : le montant du règlement en découle */
function specialHtml(S_){
  if(special(S_)==='bon'){ const b=S_.bon&&!S_.bonErr?BA().bon(S_.bon):null;
    return '<div class="frow fr3">'
      +'<div class="f"><label>N° du bon d\'achat <span class="req">*</span></label><div style="display:flex;gap:8px"><input id="rg-bon" class="mono" style="flex:1;min-width:0" value="'+esc(S_.bon||'')+'" placeholder="BA-2026-0001" onchange="rgSet(\'bon\',this.value)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();rgSet(\'bon\',this.value);}">'
        +xbtn('📷 Scanner','rgBonScan()','s')+'</div>'
        +'<span class="hint">'+(S_.bonErr?'<span style="color:var(--danger)">✗ '+esc(S_.bonErr)+'</span>':b?'✓ Bon valable jusqu\'au '+esc(b.valid)+(b.cl?' · réservé à '+esc(b.cl):''):'Scannez le QR code du bon ou saisissez son numéro')+'</span></div>'
      +'<div class="f"><label>Valeur du bon</label><input class="num" readonly style="background:var(--neutral-100)" value="'+(b?MT(b.m)+' Ar':'')+'"><span class="hint">Ventes › Fidélisation › Bons d\'achat · utilisé en une seule fois</span></div>'
      +'<div class="f"><label>Montant du règlement</label><input id="rg-montant" class="num" readonly style="font-weight:700;background:var(--neutral-100)" value="'+(S_.montant?MT(S_.montant):'')+'">'
        +'<span class="hint">'+(S_.bonSurplus>0?'<span style="color:var(--warn)">Surplus de '+MT(S_.bonSurplus)+' Ar non rendu</span> (bon supérieur au reste à régler)':'Valeur du bon, plafonnée au reste à régler')+'</span></div>'
    +'</div>'; }
  return '<div class="frow fr3">'
    +'<div class="f"><label>Points à utiliser <span class="req">*</span></label><input id="rg-pts" class="num" value="'+(S_.pts||'')+'" placeholder="0" oninput="rgSet(\'pts\',this.value)">'
      +'<span class="hint" id="rg-pts-h">'+(S_.tc?ptsHint(S_):'Choisissez le client : les points sont rattachés au client')+'</span></div>'
    +'<div class="f"><label>Montant du règlement</label><input id="rg-pts-m" class="num" readonly style="font-weight:700;background:var(--neutral-100)" value="'+(S_.montant?MT(S_.montant):'')+'">'
      +'<span class="hint">Correspondance Ventes › Fidélisation › Fidélité client, plafonnée au reste à régler</span></div>'
    +'<div></div></div>';
}
W.rgBonScan = () => { const S_=X.rgS; if(!S_ || !BA()) return; if(!S_.tc) return toast('Client requis','Choisissez le client avant de scanner le bon','err');
  const b=BA().scanner(nomTiers(S_)); if(!b) return toast('Aucun QR code lu','Aucun bon valide pour ce client','err'); S_.bon=b.n; appliquerBon(true); };
const ctlCouleur = na => na<0 ? 'var(--danger)' : na>0 ? 'var(--warn)' : 'var(--ok)';

/* fige : type de règlement imposé (boutons « Nouveau règlement client / fournisseur ») */
/* Saisie ouverte depuis un document : retour à ce document après validation (ou abandon) */
const routeDoc = () => String(S.route||'').indexOf('/document/')===0 ? S.route : '';
W.rgNouveau = (ty, tc, facture, fige) => { const ret=routeDoc(); nouvelleSaisie(ty==='F'?'F':'C', tc, facture, fige); X.rgS.retour=ret; go('/reglements/saisie'); };
/* « Régler » depuis une facture de vente ou d'achat */
W.rgDepuisFacture = n => { const ns=[].concat(n), docs=ns.map(x=>DB.docs.find(d=>d.n===x)||DB.achats.find(d=>d.n===x)).filter(Boolean); if(!docs.length) return;
  const d=docs[0], ty=DB.achats.includes(d)?'F':'C', meme=docs.filter(x=>x.tc===d.tc && DB.achats.includes(x)===(ty==='F')).map(x=>x.n);
  rgNouveau(ty, d.tc, meme);
  toast('Règlement de '+meme.join(', '), (ty==='C'?'Client':'Fournisseur')+' et échéances repris du document'+(meme.length<docs.length?' · factures d\'autres tiers ignorées':''),'ok'); };
/* Toutes les entrées « Régler » (fiche document, listes, tiers, règlement groupé) ouvrent la saisie du règlement */
const modalOrig = W.modal;
W.modal = function(k, arg){
  /* Facture de vente « Points / bon d'achat » : règlement par bon d'achat ou points, enregistré dans les règlements */
  if(k==='paiement-fid' && arg && arg.doc && BA()){ const lib=libLien('bon')||libLien('pts');
    if(!lib) return toast('Modes désactivés','Bon d\'achat et Points de fidélité sont inactifs dans Paramétrage › Modes de paiement','err');
    rgDepuisFacture(arg.doc); if(X.rgS && X.rgS.type==='C') rgSet('mode', lib); return; }
  if(k!=='reglement') return modalOrig.apply(this, arguments);
  if(typeof arg==='string') return rgDepuisFacture(arg);
  if(arg && arg.tc){ const t=DB.tiers.find(x=>x.c===arg.tc); return rgNouveau(t && t.t==='F' ? 'F' : 'C', arg.tc); }
  const sel = S.sel && S.sel.size ? [...S.sel].filter(n=>(DB.docs.concat(DB.achats)).some(d=>d.n===n && (+d.rr||0)>0)) : [];
  if(sel.length) return rgDepuisFacture(sel);
  return rgNouveau('C');
};
W.rgSet = (k, v) => { const S_=X.rgS; if(!S_) return;
  if(S_.verrou && (k==='type' || k==='tc')) return;   /* repris du document : non modifiable */
  if(S_.typeFige && k==='type') return;              /* type imposé par le bouton d'origine */
  if(k==='type'){ nouvelleSaisie(v==='F'?'F':'C'); render(); return; }
  if(k==='tc'){ S_.tc=v; S_.aff={}; S_.facture=''; chargerEcheances();
    if(special(S_)==='bon'){ S_.bon=''; S_.montant=0; } if(special(S_)==='pts'){ S_.pts=ptsPropose(S_); S_.montant=valeurPts(S_, S_.pts); S_.affManuel=false; affecterAuto(); }
    render(); return; }
  if(k==='mode'){ const etaitSpec=special(S_); S_.mode=v; const df=defautsMode(v); S_.cpt=df.cpt; S_.jnl=df.jnl; S_.op='';
    /* Bon d'achat / points : règlement en devise du Shop, montant déterminé par le bon ou les points */
    if(special(S_)){ S_.dev=DEVP(); S_.cours=1; S_.coursInfo=null; S_.mtDev=0; S_.refb=''; S_.bon=''; S_.pts=0; S_.montant=0; S_.affManuel=false;
      if(special(S_)==='pts'){ const pr=ptsPropose(S_); S_.pts=pr; S_.montant=valeurPts(S_, pr); } affecterAuto(); }
    else if(etaitSpec){ S_.bon=''; S_.pts=0; S_.montant=0; S_.aff={}; S_.affManuel=false; }
    render();
    toast('Mode « '+v+' »','Compte général '+cptLib(df.cpt)+' · journal '+jnlLib(df.jnl)+' (paramètre du mode)','ok'); return; }
  if(k==='cpt'){ S_.cpt=v; const j=JOURNAUX().find(x=>x.cpt===v); if(j) S_.jnl=j.code; render(); return; }
  if(k==='jnl'){ S_.jnl=v; render(); return; }
  /* Montant total : l'affectation suit le montant (échéances les plus anciennes d'abord),
     sauf si une ligne a été modifiée à la main */
  if(k==='montant'){ S_.montant=xnum(v); if(!S_.affManuel) affecterAuto(); majTotaux(); return; }
  /* Devise : le montant déjà saisi est conservé et converti au cours de la devise choisie */
  if(k==='dev'){ const avant=S_.montant; S_.dev=v||DEVP(); S_.coursManuel=false; S_.maitre='ar'; majCours(S_);
    if(etranger(S_)){ S_.montant=avant; convertir(S_); } else { S_.mtDev=0; S_.montant=avant; }
    if(!S_.affManuel) affecterAuto(); render();
    toast('Devise '+S_.dev, etranger(S_) ? (S_.cours ? '1 '+S_.dev+' = '+FQ(S_.cours)+' '+SG(DEVP())+' · montant converti en '+SG(DEVP()) : 'Aucun cours : saisissez le cours du règlement') : 'Règlement dans la devise du Shop', S_.cours||!etranger(S_)?'ok':'warn'); return; }
  if(k==='bon'){ S_.bon=String(v||'').trim().toUpperCase(); appliquerBon(true); return; }
  if(k==='pts'){ S_.pts=Math.max(0,Math.round(xnum(v))); S_.montant=valeurPts(S_, S_.pts); if(!S_.affManuel) affecterAuto(); majTotaux();
    const m=document.getElementById('rg-pts-m'); if(m) m.value=MT(S_.montant); const h=document.getElementById('rg-pts-h'); if(h) h.innerHTML=ptsHint(S_); return; }
  if(k==='mtAr'){ S_.montant=Math.max(0,Math.round(xnum(v))); S_.maitre='ar'; convertir(S_); if(!S_.affManuel) affecterAuto(); majTotaux(); return; }
  if(k==='mtDev'){ S_.mtDev=Math.max(0,xnum(v)); S_.maitre='dev'; convertir(S_); if(!S_.affManuel) affecterAuto(); majTotaux(); return; }
  if(k==='cours'){ S_.cours=Math.max(0,xnum(v)); S_.coursManuel=true; convertir(S_); if(!S_.affManuel) affecterAuto(); majTotaux(); majCoursHint(); return; }
  S_[k]=v;
  /* Date : le cours suit la date du règlement (sauf cours saisi manuellement) */
  if(k==='d' && etranger(S_) && !S_.coursManuel && dateOk(v)){ majCours(S_); convertir(S_); if(!S_.affManuel) affecterAuto();
    const ci=document.getElementById('rg-cours'); if(ci) ci.value=S_.cours?FQ(S_.cours):''; majCoursHint(); majTotaux(); return; }
  if(k==='d') etapes(); };
function majCoursHint(){ const h=document.getElementById('rg-cours-h'); if(h && X.rgS) h.innerHTML=coursHint(X.rgS); }
W.rgCoursDuJour = () => { const S_=X.rgS; if(!S_) return; S_.coursManuel=false; majCours(S_); convertir(S_); if(!S_.affManuel) affecterAuto(); render(); };
W.rgAff = (k, v) => { const S_=X.rgS; const x=Math.max(0, xnum(v)); if(x) S_.aff[k]=x; else delete S_.aff[k]; S_.affManuel=true; majTotaux(); };
W.rgAuto = () => { const S_=X.rgS; if(!(S_.montant>0)) return toast('Montant requis','Saisissez le montant total du règlement avant l\'affectation automatique','err');
  S_.affManuel=false; affecterAuto(); render(); toast('Affectation automatique', 'Échéances les plus anciennes réglées en premier ; l\'affectation suit de nouveau le montant total','ok'); };
W.rgEffacer = () => { X.rgS.aff={}; X.rgS.affManuel=true; render(); };
W.rgSolder = () => { const S_=X.rgS; S_.montant = S_.acompteDe ? netAPayer(docDe(S_.acompteDe)) : S_.ech.reduce((s,e)=>s+e.rr,0);
  if(etranger(S_)){ if(!S_.cours) return toast('Cours requis','Saisissez le cours '+S_.dev+' pour solder en devise','err');
    S_.maitre='ar'; convertir(S_); }
  S_.affManuel=false; affecterAuto(); render(); };
function majTotaux(){
  const S_=X.rgS, ta=totalAffecte(), na=(+S_.montant||0)-ta;
  const put=(id,v,c)=>{ const e=document.getElementById(id); if(e){ e.textContent=v; if(c) e.style.color=c; } };
  put('rg-t-m', MT(S_.montant)+' Ar'+(etranger(S_)?' ('+MD(S_.mtDev,S_.dev)+' '+SG(S_.dev)+')':''));
  const cv=document.getElementById('rg-cv'); if(cv && cv!==document.activeElement) cv.value=S_.montant?MT(S_.montant):'';
  const md=document.getElementById('rg-mtdev'); if(md && md!==document.activeElement) md.value=S_.mtDev?MD(S_.mtDev,S_.dev):'';
  const cvh=document.getElementById('rg-cv-h'); if(cvh) cvh.textContent=MD(S_.mtDev,S_.dev)+' '+SG(S_.dev)+' × '+FQ(S_.cours||0)+' = '+MT(S_.montant)+' '+SG(DEVP());
  if(S_.acompteDe){ const dc=docDe(S_.acompteDe), net=dc?netAPayer(dc):0; put('rg-ac-m', MT(S_.montant)+' Ar'); put('rg-ac-net', MT(net-(+S_.montant||0))+' Ar', (+S_.montant||0)>net+0.5?'var(--danger)':'');
  }
  put('rg-t-a', MT(ta)+' Ar'); put('rg-t-na', MT(na)+' Ar', ctlCouleur(na)); put('rg-t-ctl', ctlTxt(S_,ta,na), ctlCouleur(na));
  S_.ech.forEach(e=>{ const k=cle(e), v=+S_.aff[k]||0, el=document.getElementById(idDe(k)), inp=document.getElementById('in-'+idDe(k));
    if(el) el.innerHTML=badgeEch(e, v);
    if(inp && inp!==document.activeElement) inp.value = v ? F(v) : ''; });   /* montant affecté recalculé (champ en cours de saisie non réécrit) */
  const mode=document.getElementById('rg-aff-mode'); if(mode) mode.innerHTML=affModeTxt(S_);
  etapes();
}
/* Étapes 1 à 6 */
function etapeCourante(){ const S_=X.rgS; if(!S_) return 1;
  if(!(S_.montant>0) || !dateOk(S_.d)) return 1; if(!S_.tc) return 2; if(!S_.ech.length) return 5; if(totalAffecte()<=0) return 4; return 5; }
function etapesHtml(fini){
  const E=['Saisie du règlement','Client / fournisseur','Factures et échéances','Affectation','Validation','Accusé de règlement'], c = fini?7:etapeCourante();
  return '<div id="rg-etapes" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:16px">'
    +E.map((e,i)=>'<span style="display:flex;align-items:center;gap:6px"><span class="bg '+(i+1<c?'bg-o':i+1===c?'bg-i':'bg-n')+'" style="opacity:'+(i+1<=c?1:.55)+'">'+(i+1)+'. '+e+'</span>'
      +(i<5?'<span style="color:var(--line-2)">→</span>':'')+'</span>').join('')+'</div>'; }
function etapes(){ const el=document.getElementById('rg-etapes'); if(el) el.outerHTML=etapesHtml(); }

function saisieHtml(){
  if(!X.rgS) nouvelleSaisie('C');
  const S_=X.rgS, T=TYPE[S_.type], md=modeDe(S_.mode), tiers=tiersDe(S_.type,S_.tc), df=defautsMode(S_.mode);
  const sel = (opts, v, fn, attrs) => '<select '+(attrs||'')+' onchange="'+fn+'">'+opts.map(o=>'<option value="'+esc(o[0])+'"'+(String(o[0])===String(v)?' selected':'')+'>'+esc(o[1])+'</option>').join('')+'</select>';
  const docAc = S_.acompteDe ? docDe(S_.acompteDe) : null, docsRef = docAc ? [docAc.n] : S_.factures;
  const ouvertes = S_.tc && !docAc ? facturesDe(S_.type,S_.tc).filter(d=>(+d.rr||0)>0 && (!S_.verrou || S_.factures.includes(d.n))) : [], encours = docAc ? netAPayer(docAc) : ouvertes.reduce((s,d)=>s+(+d.rr||0),0);
  /* Champs repris du document : grisés, non modifiables */
  const gris = S_.verrou ? 'disabled style="background:var(--neutral-100);color:var(--neutral-600);cursor:not-allowed" title="Repris du document '+esc(docsRef.join(', '))+'"' : '';
  const grisType = gris || (S_.typeFige ? 'disabled style="background:var(--neutral-100);color:var(--neutral-600);cursor:not-allowed" title="Type imposé : '+(S_.type==='C'?'règlement client':'règlement fournisseur')+'"' : '');
  const docLien = docsRef.map(n=>'<a href="#" onclick="event.preventDefault();go(\'/document/'+n+'\')" style="color:var(--accent)">'+esc(n)+'</a>').join(', ');
  const ta = totalAffecte(), na = (+S_.montant||0)-ta;
  const relDispo = S_.tc ? reliquatsTiers(S_.type, S_.tc) : [];
  const entete = '<div class="card c12"><div class="ch"><h3>A. Informations générales</h3><span class="mini">'+(docAc?(S_.type==='C'?'Acompte client':'Avance fournisseur')+' sur '+esc(LIB_CMD[docAc.ty]||docAc.tyl)+' '+esc(docAc.n):T.mvt)+' · numéro attribué automatiquement</span>'+(docAc?' '+xb('Acompte · '+docAc.n,'i'):'')+'</div>'
    +'<div class="frow fr3">'
      +'<div class="f"><label>Type de règlement <span class="req">*</span></label>'+sel([['C','Client · encaissement'],['F','Fournisseur · décaissement']], S_.type, 'rgSet(\'type\',this.value)', grisType)
        +(S_.verrou?'<span class="hint">'+(S_.type==='C'?'Document de vente':'Document d\'achat')+'</span>':S_.typeFige?'<span class="hint">'+(S_.type==='C'?'Règlement client':'Règlement fournisseur')+' · type figé</span>':'')+'</div>'
      +'<div class="f"><label>Numéro de règlement</label><input value="'+esc(S_.n)+'" readonly><span class="hint">Génération automatique ('+T.pre+')</span></div>'
      +'<div class="f"><label>Date de règlement <span class="req">*</span></label><input id="rg-date" value="'+esc(S_.d)+'" placeholder="jj/mm/aaaa" oninput="rgSet(\'d\',this.value)"><span class="hint">Date effective du '+T.mvt.toLowerCase()+'</span></div>'
    +'</div>'
    +'<div class="frow fr2">'
      +'<div class="f"><label>'+T.lib+' <span class="req">*</span></label>'+sel([['','— Choisir un '+T.lib.toLowerCase()+' —']].concat(tiersListe(S_.type).map(t=>[t.c, t.c+' · '+t.n])), S_.tc, 'rgSet(\'tc\',this.value)', 'id="rg-tiers" '+gris)
        +'<span class="hint">'+(S_.verrou ? 'Repris du document '+docLien+' · '+(docAc?'net à payer':'reste à régler')+' <b>'+MT(encours)+' Ar</b>'
          : tiers ? 'Encours ouvert : <b>'+MT(encours)+' Ar</b> sur '+ouvertes.length+' facture(s)' : 'Référentiel Tiers › '+T.pl)+'</span></div>'
      +'<div class="f"><label>Devise du règlement <span class="req">*</span></label>'
        +sel([[DEVP(), DEVP()+' · '+(typeof devPrincipale==='function'?devPrincipale().lib:'Devise du Shop')+' (devise du Shop)']].concat(DEVS().map(x=>[x.code, x.code+' · '+x.lib+' ('+(x.signe||x.code)+')'])), S_.dev, 'rgSet(\'dev\',this.value)', special(S_)?'disabled title="Bon d\'achat et points : devise du Shop"':'')
        +'<span class="hint">'+(etranger(S_) ? 'Montant saisi en '+esc(S_.dev)+', converti en '+esc(SG(DEVP()))+' (devise du Shop) au cours de la devise'
          +(S_.coursDoc?' · cours du document : '+FQ(S_.coursDoc):'') : 'Devise de tenue · aucune conversion')+'</span></div>'
    +'</div>'
    /* Montant : en devise du Shop, ou en devise étrangère avec cours et contre-valeur */
    +(special(S_) ? specialHtml(S_)
      : etranger(S_)
      ? '<div class="frow fr3">'
        +'<div class="f"><label>Montant en devise ('+esc(SG(S_.dev))+') <span class="req">*</span></label><input id="rg-mtdev" class="num" value="'+(S_.mtDev?MD(S_.mtDev,S_.dev):'')+'" placeholder="0" oninput="rgSet(\'mtDev\',this.value)">'
          +'<span class="hint">'+(encours ? '<a href="#" onclick="event.preventDefault();rgSolder()" style="color:var(--accent)">'+(S_.verrou?'Solder '+(S_.factures.length>1?'les documents':'le document'):'Solder tout l\'encours')+' ('+(S_.cours?MD(Math.ceil(encours/S_.cours*Math.pow(10,DEC(S_.dev)))/Math.pow(10,DEC(S_.dev)),S_.dev)+' '+esc(SG(S_.dev))+' = ':'')+MT(encours)+' Ar)</a>' : 'Montant reçu / payé en '+esc(S_.dev))+'</span></div>'
        +'<div class="f"><label>Cours (1 '+esc(S_.dev)+' = … '+esc(SG(DEVP()))+') <span class="req">*</span></label><input id="rg-cours" class="num" value="'+(S_.cours?FQ(S_.cours):'')+'" placeholder="0" oninput="rgSet(\'cours\',this.value)"'+(S_.coursManuel?' style="border-color:var(--warn)"':'')+'>'
          +'<span class="hint" id="rg-cours-h">'+coursHint(S_)+'</span></div>'
        +'<div class="f"><label>Montant total en devise du Shop ('+esc(SG(DEVP()))+') <span class="req">*</span></label><input id="rg-cv" class="num" value="'+(S_.montant?MT(S_.montant):'')+'" placeholder="0" style="font-weight:700" oninput="rgSet(\'mtAr\',this.value)">'
          +'<span class="hint" id="rg-cv-h">'+MD(S_.mtDev,S_.dev)+' '+esc(SG(S_.dev))+' × '+FQ(S_.cours||0)+' = '+MT(S_.montant)+' '+esc(SG(DEVP()))+'</span></div>'
      +'</div>'
      : '<div class="frow fr3">'
        +'<div class="f"><label>Montant total <span class="req">*</span></label><input id="rg-montant" class="num" value="'+(S_.montant?F(S_.montant):'')+'" placeholder="0" oninput="rgSet(\'montant\',this.value)">'
          +'<span class="hint">'+(encours ? '<a href="#" onclick="event.preventDefault();rgSolder()" style="color:var(--accent)">'+(S_.verrou?'Solder '+(S_.factures.length>1?'les documents':'le document'):'Solder tout l\'encours')+' ('+MT(encours)+' Ar)</a>' : 'Montant du règlement en Ar')+'</span></div>'
        +'<div></div><div></div></div>')
    /* Mode de règlement, opérateur (Mobile money) et référence sur la même ligne */
    +'<div class="frow fr2">'
      +'<div class="f"><label>Mode de règlement <span class="req">*</span></label>'
        +'<div style="display:flex;gap:8px">'+sel(modesDe(S_.type).map(m=>[m.lib,m.lib]), S_.mode, 'rgSet(\'mode\',this.value)', 'style="flex:1;min-width:0"')
        +(md.ops&&md.ops.length ? sel([['','Opérateur *']].concat(md.ops.map(o=>[o,o])), S_.op, 'rgSet(\'op\',this.value)', 'title="Opérateur '+esc(S_.mode)+' (obligatoire)" style="flex:1;min-width:0"') : '')+'</div>'
        +'<span class="hint">'+(md.ops&&md.ops.length?'Mode et opérateur · ':'')+'Compte et journal proposés par le paramétrage du mode</span></div>'
      +(special(S_) ? '<div class="f"><label>Référence</label><input readonly value="'+esc(special(S_)==='bon'?(S_.bon||'—'):(S_.pts?S_.pts+' points':'—'))+'" style="background:var(--neutral-100)"><span class="hint">Reprise du '+(special(S_)==='bon'?'bon d\'achat':'nombre de points')+'</span></div>' : '')
      +(special(S_) ? '' : '<div class="f"><label>Référence bancaire'+(refRequise(S_.mode)?' <span class="req">*</span>':'')+'</label><input value="'+esc(S_.refb)+'" placeholder="'+(md.type==='Chèque'?'N° de chèque':md.type==='Mobile money'?'Référence de transaction':md.type==='Espèces'?'Facultatif':'Référence de la transaction')+'" oninput="rgSet(\'refb\',this.value)">'
        +'<span class="hint">N° de chèque ou référence de transaction</span></div>')
    +'</div>'
    /* Comptabilisation : compte général et journal (par défaut ceux du mode de paiement) */
    +'<div class="frow fr2">'
      +'<div class="f"><label>Compte général <span class="req">*</span></label>'+sel([['','— Choisir —']].concat(COMPTES().map(c=>[c.code, c.code+' · '+c.lib])), S_.cpt, 'rgSet(\'cpt\',this.value)')
        +'<span class="hint">Compte '+(S_.type==='C'?'d\'encaissement':'de décaissement')+(S_.cpt&&S_.cpt===df.cpt?' · paramètre du mode':S_.cpt?' · <span style="color:var(--warn)">modifié</span> (mode : '+esc(df.cpt||'aucun')+')':'')+'</span></div>'
      +'<div class="f"><label>Journal <span class="req">*</span></label>'+sel([['','— Choisir —']].concat(JOURNAUX().map(j=>[j.code, j.code+' · '+j.lib])), S_.jnl, 'rgSet(\'jnl\',this.value)')
        +'<span class="hint">Journal de comptabilisation'+(S_.jnl&&S_.jnl===df.jnl?' · paramètre du mode':S_.jnl?' · <span style="color:var(--warn)">modifié</span> (mode : '+esc(df.jnl||'aucun')+')':'')+'</span></div>'
    +'</div>'
    +'<div class="f"><label>Observation</label><textarea rows="2" placeholder="Commentaire complémentaire" oninput="rgSet(\'obs\',this.value)">'+esc(S_.obs)+'</textarea></div>'
    +'</div>';

  const lignes = S_.ech.map(e=>{ const k=cle(e), v=+S_.aff[k]||0;
    return ['<span class="mono">'+esc(e.n)+'</span>'+(S_.facture===e.n?' '+xb('facture choisie','i'):''), esc(e.dFac), esc(e.date)+(e.retard>0?'<br><span class="mini" style="color:var(--danger)">'+e.retard+' j de retard</span>':''),
      'n° '+(e.i+1), MT(e.montant), MT(e.montant-e.rr), '<b>'+MT(e.rr)+'</b>',
      '<input id="in-'+idDe(k)+'" class="num" style="width:110px" value="'+(v?F(v):'')+'" placeholder="0" oninput="rgAff(\''+k+'\',this.value)">',
      '<span id="'+idDe(k)+'">'+badgeEch(e,v)+'</span>']; });
  const affect = '<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>'+(docAc ? 'C. Échéances de la commande '+esc(docAc.n)+' · répartition de l\'acompte' : S_.verrou ? 'B. Échéances '+(S_.factures.length>1?'des documents ':'du document ')+esc(S_.factures.join(', '))+' · affectation' : 'B. Factures et échéances ouvertes · affectation')+'</h3>'
      +'<div style="margin-left:auto;display:flex;gap:6px">'+(S_.ech.length?xbtn('Affecter automatiquement','rgAuto()','s',1)+xbtn('Effacer l\'affectation','rgEffacer()','s',1):'')+'</div></div>'
    +(S_.tc && relDispo.length && !docAc ? '<div style="padding:0 16px 10px">'+xnote('<b>'+(S_.type==='C'?'Acomptes client':'Avances fournisseur')+' disponibles : '+MT(relDispo.reduce((s,r)=>s+reliquatDe(r),0))+' Ar</b> sur '
        +relDispo.map(r=>'<a href="#" onclick="event.preventDefault();rgReliquat(\''+r.n+'\')" style="color:var(--accent)">'+esc(r.n)+'</a> ('+MT(reliquatDe(r))+' Ar)').join(', ')
        +' · cliquez sur un règlement pour affecter son reliquat sur les échéances ouvertes du '+(S_.type==='C'?'client':'fournisseur')+'.','w')+'</div>' : '')
    +(!S_.tc ? '<div style="padding:0 16px 16px">'+xnote('Choisissez le '+T.lib.toLowerCase()+' pour afficher ses factures et échéances ouvertes.','i')+'</div>'
      : !S_.ech.length ? '<div style="padding:0 16px 16px">'+xnote(docAc ? 'Toutes les échéances de la commande sont déjà couvertes par des acomptes : l\'acompte sera enregistré sans répartition.' : 'Aucune facture ouverte pour ce '+T.lib.toLowerCase()+'. Le règlement sera enregistré comme '+(S_.type==='C'?'acompte client':'avance fournisseur')+', non affecté.','w')+'</div>'
      : xtable([docAc?'Commande':'Facture',docAc?'Date commande':'Date facture','Échéance','N°','>Montant échéance','>Déjà réglé','>Reste à régler','>Montant affecté','Après affectation'], lignes))
    +'<div class="tfoot" style="flex-wrap:wrap;gap:18px"><span>Montant du règlement <b id="rg-t-m">'+MT(S_.montant)+' Ar'+(etranger(S_)?' ('+MD(S_.mtDev,S_.dev)+' '+esc(SG(S_.dev))+')':'')+'</b></span><span>Total affecté <b id="rg-t-a">'+MT(ta)+' Ar</b></span>'
      +'<span>Non affecté <b id="rg-t-na" style="color:'+ctlCouleur(na)+'">'+MT(na)+' Ar</b></span>'
      +'<span id="rg-t-ctl" class="mini" style="color:'+ctlCouleur(na)+'">'+ctlTxt(S_,ta,na)+'</span>'
      +(S_.ech.length?'<span id="rg-aff-mode" class="mini" style="margin-left:auto">'+affModeTxt(S_)+'</span>':'')+'</div>'
    +'</div>';
  if(docAc) return etapesHtml()
    +xnote('<b>'+(S_.type==='C'?'Acompte client':'Avance fournisseur')+' sur '+esc(LIB_CMD[docAc.ty]||docAc.tyl)+'</b> : l\'acompte n\'est pas affecté aux échéances saisies : il crée <b>sa propre échéance</b> à la date de l\'acompte. Les autres échéances sont recalculées sur le <b>net à payer</b> ; l\'acompte sera imputé sur la facture issue de la commande.','i')
    +'<div class="grid">'+entete+acompteCarte(S_, docAc)+'</div>';
  return etapesHtml()
    +xnote('Affectation <b>totale ou partielle</b> : un règlement peut solder plusieurs factures, ou une partie seulement d\'une échéance. La part non affectée reste disponible comme '+(S_.type==='C'?'acompte client':'avance fournisseur')+'.','i')
    +'<div class="grid">'+entete+affect+'</div>';
}
function controles(){
  const S_=X.rgS, e=[], ta=totalAffecte();
  if(!dateOk(S_.d)) e.push('Date de règlement invalide (jj/mm/aaaa)');
  if(!S_.tc) e.push('Choisissez le '+TYPE[S_.type].lib.toLowerCase());
  if(!(S_.montant>0)) e.push('Le montant total doit être supérieur à 0');
  if(etranger(S_) && !(S_.cours>0)) e.push('Cours '+S_.dev+' obligatoire (Comptabilité › Devises et cours ou saisie manuelle)');
  if(etranger(S_) && !(S_.mtDev>0)) e.push('Le montant en '+S_.dev+' doit être supérieur à 0');
  if(special(S_)==='bon'){ if(!S_.bon) e.push('Saisissez ou scannez le numéro du bon d\'achat'); else { const rf=BA().refus(S_.bon, nomTiers(S_)); if(rf) e.push('Bon refusé : '+rf); } }
  if(special(S_)==='pts'){ const pe=ptsErreur(S_); if(pe) e.push(pe); }
  if(!S_.cpt) e.push('Choisissez le compte général');
  if(!S_.jnl) e.push('Choisissez le journal de comptabilisation');
  if(refRequise(S_.mode) && !String(S_.refb).trim()) e.push('Référence bancaire obligatoire pour le mode « '+S_.mode+' »');
  if(modeDe(S_.mode).ops.length && !S_.op) e.push('Choisissez l\'opérateur '+S_.mode);
  S_.ech.forEach(x=>{ const v=+S_.aff[cle(x)]||0; if(v>x.rr+0.5) e.push('Échéance '+x.n+' n° '+(x.i+1)+' : affectation supérieure au reste ('+MT(x.rr)+' Ar)'); });
  if(ta>(+S_.montant||0)+0.5) e.push('Le total affecté ('+MT(ta)+' Ar) dépasse le montant du règlement');
  if(S_.acompteDe){ const dc=docDe(S_.acompteDe), net=dc?netAPayer(dc):0; if((+S_.montant||0)>net+0.5) e.push('L\'acompte ('+MT(S_.montant)+' Ar) dépasse le net à payer de '+S_.acompteDe+' ('+MT(net)+' Ar)'); }
  return e;
}
W.rgValider = imprimer => {
  const S_=X.rgS; if(!S_) return; const err=controles();
  if(err.length) return toast('Règlement incomplet', err[0]+(err.length>1?' (+'+(err.length-1)+' autre(s))':''), 'err');
  const tiers=tiersDe(S_.type,S_.tc), ta=totalAffecte();
  const imputations = S_.ech.filter(x=>(+S_.aff[cle(x)]||0)>0).map(x=>({facture:x.n, echeance:x.i, date:x.date, montant:Math.round(+S_.aff[cle(x)])}));
  const reg = {ref:S_.n, type:S_.type, date:S_.d, client:tiers?tiers.n:'', clientId:S_.tc,
    facture:[...new Set(imputations.map(x=>x.facture))].join(', ')||'—', mode:S_.mode+(S_.op?' · '+S_.op:''), modes:[{mode:S_.mode, montant:S_.montant, ref:S_.refb}],
    devise:S_.dev, cours:etranger(S_)?+S_.cours:1, montantDevise:etranger(S_)?S_.mtDev:Math.round(S_.montant), coursManuel:etranger(S_)&&!!S_.coursManuel,
    cpt:S_.cpt, jnl:S_.jnl, refBanque:special(S_)==='bon'?S_.bon:special(S_)==='pts'?S_.pts+' points':S_.refb,
    bon:special(S_)==='bon'?S_.bon:undefined, pts:special(S_)==='pts'?S_.pts:undefined, obs:S_.obs, montant:Math.round(S_.montant), impute:Math.round(ta), nonAffecte:Math.round(S_.montant-ta),
    imputations:imputations, etat:S_.type==='C'?'Encaissé':'Décaissé', echeance:[...new Set(imputations.map(x=>x.date))].join(', ')||'—'};
  /* Marque d'origine : acompte versé depuis une commande, ou règlement saisi depuis une facture */
  /* Acompte : la répartition sur les échéances de la commande est conservée à part (repartition) ;
     l'acompte reste non affecté aux factures, donc disponible pour la facture issue de la commande */
  if(S_.acompteDe){ const dc=docDe(S_.acompteDe); reg.acompte=true; reg.origine={type:dc?dc.ty:'', n:S_.acompteDe}; reg.facture='Acompte '+S_.acompteDe;
    reg.repartition=imputations.map(x=>({echeance:x.echeance, date:x.date, montant:x.montant})); reg.imputations=[]; reg.impute=0; reg.nonAffecte=reg.montant; reg.echeance='—'; }
  else if(S_.verrou && S_.factures.length) reg.origine={type:'FACT', n:S_.factures.join(', ')};
  /* Factures : reste à régler, échéance payée, statut Réglé */
  reg.imputations.forEach(x=>{ const d=(S_.type==='C'?DB.docs:DB.achats).find(y=>y.n===x.facture); if(!d) return;
    if(!Array.isArray(d.ech)||!d.ech.length) d.ech=[{d:d.ec||d.d, m:d.ttc||d.rr, mode:S_.mode, pay:0}];
    if(d.ech[x.echeance]) d.ech[x.echeance].pay=(+d.ech[x.echeance].pay||0)+x.montant;
    d.rr=Math.max(0, Math.round((+d.rr||0)-x.montant)); if(d.rr===0){ d.e=6; d.el='Réglé'; } });
  DB.reglements.push(reg);
  /* Acompte : échéance créée à la date de l'acompte dans l'échéancier de la commande */
  if(reg.acompte){ const cmd=docDe(reg.origine.n); recalcEcheancier(cmd, acsCommande(cmd)); }
  /* Bon d'achat marqué utilisé par le règlement ; points débités du compte fidélité du client */
  if(reg.bon) BA().utiliserBon(reg.bon, reg.ref);
  if(reg.pts) BA().mouvementPoints(S_.tc, reg.pts, reg.ref, 'Règlement');
  const retour = S_.retour || (S_.acompteDe ? '/document/'+S_.acompteDe : '');
  X.rgS=null;
  if(retour) go(retour); else rgVoir(reg.ref);
  if(reg.acompte) toast((reg.type==='C'?'Acompte client':'Avance fournisseur')+' validé(e)', reg.ref+' · '+MT(reg.montant)+' Ar sur '+reg.origine.n+' · net à payer '+MT(netAPayer(docDe(reg.origine.n)))+' Ar','ok');
  else toast(TYPE[reg.type].mvt+' validé', reg.ref+' · '+(etranger(S_)?MD(S_.mtDev,S_.dev)+' '+SG(S_.dev)+' × '+FQ(S_.cours)+' = ':'')+MT(reg.montant)+' Ar · '+imputations.length+' échéance(s) affectée(s)'+(reg.nonAffecte?' · '+MT(reg.nonAffecte)+' Ar non affectés':''),'ok');
  if(imprimer) rgAccuse(reg.ref);
};
/* Annuler : retour au document d'origine, sinon à l'historique */
W.rgAbandon = () => { const S_=X.rgS; if(S_ && S_.retour){ X.rgS=null; return go(S_.retour); } const ty=S_?S_.type:'C', d=S_&&S_.acompteDe ? S_.acompteDe : S_&&S_.verrou&&S_.factures.length===1?S_.factures[0]:''; X.rgS=null; go(d?'/document/'+d:TYPE[ty].liste); };

/* ══════════ Fiche d'un règlement ══════════ */
W.rgVoir = n => { X.rgFiche=n; go('/reglements/fiche'); };
function ficheHtml(n){
  const r=reglementDe(n); if(!r) return xnote('Règlement introuvable. Ouvrez-le depuis l\'historique des règlements.','w')+xbtn('Historique des règlements',"go('/reglements/encaissements')");
  const T=TYPE[r.type], ann=r.etat==='Annulé';
  const ro=(l,v)=>'<div class="f"><label>'+l+'</label><input value="'+esc(v==null||v===''?'—':v)+'" readonly></div>';
  const lignes=r.imputations.map(x=>{ const d=(r.type==='C'?DB.docs:DB.achats).find(y=>y.n===x.facture), st=d?statutFacture(d):null;
    return ['<span class="mono">'+esc(x.facture)+'</span>', esc(x.date||'—'), x.echeance!=null?'n° '+(x.echeance+1):'—', x.montant!=null?'<b>'+MT(x.montant)+'</b>':'—',
      x.ulterieure?esc(x.affLe)+' '+xb('ultérieure','i'):esc(r.d), d?MT(d.rr):'—', st?xb(st.lib,st.b):'—']; });
  const peutRel = !ann && !r.ancien && reliquatDe(r)>0 && can('REGLEMENT_GESTION');
  return (ann?xnote('<b>Règlement annulé.</b> Les montants affectés ont été rendus aux factures.','w'):'')
    +(r.ancien?xnote('Règlement repris de l\'ancien historique fournisseurs : détail d\'affectation par échéance non disponible.','i'):'')
    +etapesHtml(true)
    +'<div class="grid"><div class="card c8"><div class="ch"><h3>'+(r.acompte?(r.type==='C'?'Acompte client':'Avance fournisseur'):T.mvt)+' '+esc(r.n)+'</h3>'+marque(r)+' '+xb(r.etat, ann?'n':'o')+'</div>'
      +'<div class="frow fr3">'+ro('Type de règlement',T.lib+(r.acompte?' · acompte sur '+r.origine.n:''))+ro('Numéro de règlement',r.n)+ro('Date de règlement',r.d)+'</div>'
      +'<div class="frow fr2">'+ro(T.lib, (r.tc?r.tc+' · ':'')+r.tn)+ro('Mode de règlement',r.mode)+'</div>'
      +(r.dev&&r.dev!==DEVP()?'<div class="frow fr3">'+ro('Devise du règlement', r.dev)+ro('Montant en devise', MD(r.mtDev,r.dev)+' '+SG(r.dev))+ro('Cours appliqué', '1 '+r.dev+' = '+FQ(r.cours)+' '+SG(DEVP())+(r.coursManuel?' (manuel)':''))+'</div>':'')
      +'<div class="frow fr3">'+ro('Compte général', r.cpt?cptLib(r.cpt):'')+ro('Journal', r.jnl?jnlLib(r.jnl):'')+ro('Référence bancaire',r.refb)+'</div>'
      +'<div class="f"><label>Observation</label><textarea readonly rows="2">'+esc(r.obs||'')+'</textarea></div>'
    +'</div>'
    +'<div class="card c4"><div class="ch"><h3>Montants</h3></div>'
      +(r.dev&&r.dev!==DEVP()?'<div class="tr"><span>Montant en devise</span><b>'+MD(r.mtDev,r.dev)+' '+esc(SG(r.dev))+'</b></div><div class="tr"><span>Cours</span><b>'+FQ(r.cours)+'</b></div>':'')
      +'<div class="tr big"><span>Montant du règlement'+(r.dev&&r.dev!==DEVP()?' (contre-valeur)':'')+'</span><b>'+MT(r.montant)+' Ar</b></div>'
      +'<div class="tr"><span>Affecté aux factures</span><b>'+MT(r.impute)+'</b></div>'
      +'<div class="tr"'+(r.na?' style="color:var(--warn);font-weight:700"':'')+'><span>Non affecté ('+(r.type==='C'?'acompte':'avance')+')</span><b>'+MT(r.na)+'</b></div>'
      +(peutRel?'<div class="mini" style="margin-top:6px;color:var(--ink-3)">Règlement non soldé : le reliquat peut être affecté plus tard sur d\'autres échéances de '+esc(r.tn)+'.</div>':'')
      +((r.src&&r.src.affectations||[]).length?'<div class="mini" style="margin-top:6px">'+r.src.affectations.map(a=>'↳ '+esc(a.date)+' · '+MT(a.montant)+' Ar affectés sur '+esc(a.factures.join(', '))+' ('+esc(a.par)+')').join('<br>')+'</div>':'')
      +'<hr class="hr"><div style="display:flex;gap:6px;flex-wrap:wrap">'+xbtn('🖨 Accusé de règlement',"rgAccuse('"+r.n+"')",'p')
        +(peutRel&&!(X.rgRel&&X.rgRel.n===r.n)?xbtn('Affecter le reliquat',"rgReliquat('"+r.n+"')",'p'):'')
        +(!ann&&!r.ancien&&can('REGLEMENT_GESTION')?xbtn('Annuler le règlement',"rgAnnuler('"+r.n+"')",'s'):'')+'</div>'
    +'</div>'
    +(r.acompte && r.repartition.length ? '<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Répartition sur les échéances de la commande '+esc(r.origine.n)+'</h3>'+marque(r)+'</div>'
      +xtable(['Commande','Échéance','N°','>Montant réparti'], r.repartition.map(x=>['<a href="#" onclick="event.preventDefault();go(\'/document/'+r.origine.n+'\')" style="color:var(--accent)" class="mono">'+esc(r.origine.n)+'</a>', esc(x.date||'—'), 'n° '+(x.echeance+1), '<b>'+MT(x.montant)+'</b>']),
        '<span>'+r.repartition.length+' échéance(s) · '+MT(r.repartition.reduce((s,x)=>s+(+x.montant||0),0))+' Ar · l\'acompte reste disponible pour la facture de la commande</span>')+'</div>' : '')
    +'<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Affectation aux factures et échéances</h3></div>'
      +xtable(['Facture','Échéance','N°','>Montant affecté','Affecté le','>Reste de la facture','Statut de la facture'], lignes,
        '<span>'+r.imputations.length+' affectation(s) · total '+MT(r.impute)+' Ar</span>')+'</div>'
    +reliquatHtml(r)
    +'</div>';
}
W.rgAnnuler = n => { const r=DB.reglements.find(x=>x.ref===n); if(!r || r.etat==='Annulé') return;
  if(!confirm('Annuler le règlement '+n+' ? Les montants affectés seront rendus aux factures.')) return;
  const ty=typeDe(r);
  (r.imputations||[]).forEach(x=>{ const d=(ty==='C'?DB.docs:DB.achats).find(y=>y.n===x.facture); if(!d) return;
    if(Array.isArray(d.ech) && d.ech[x.echeance]) d.ech[x.echeance].pay=Math.max(0,(+d.ech[x.echeance].pay||0)-x.montant);
    d.rr=Math.min(+d.ttc||Infinity, (+d.rr||0)+x.montant); if(d.e===6 && d.rr>0){ d.e=2; d.el='Validé'; } });
  /* Bon d'achat remis en circulation ; points rendus au client */
  if(r.bon && BA()) BA().restaurerBon(r.bon);
  if(r.pts && BA()) BA().mouvementPoints(r.clientId, -r.pts, n, 'Annulation règlement');
  r.etat='Annulé';
  /* Acompte annulé : son échéance disparaît, les autres sont recalculées sur le nouveau Net à payer */
  if(r.acompte && r.origine){ const cmd=docDe(r.origine.n); recalcEcheancier(cmd, acsCommande(cmd)); }
  render(); toast('Règlement annulé', n+' · factures remises à jour'+(r.bon?' · bon '+r.bon+' remis en circulation':'')+(r.pts?' · '+r.pts+' points rendus':''),'ok'); };

/* ══════════ Affectation ultérieure du reliquat ══════════
   Un règlement non soldé (acompte client / avance fournisseur) peut être affecté plus tard
   sur d'autres échéances ouvertes du même tiers, en une ou plusieurs fois. */
const RL = () => X.rgRel;
const reliquatDe = r => Math.max(0, Math.round((+r.montant||0) - (+r.impute||0)));
W.rgReliquat = n => { const r=reglementDe(n); if(!r || r.ancien || r.etat==='Annulé' || reliquatDe(r)<=0) return;
  X.rgFiche=n; X.rgRel={n:n, aff:{}, ech:echeancesOuvertes(r.type, r.tc), retour:routeDoc()};
  rgRelAutoSilencieux(); if(location.hash.indexOf('/reglements/fiche')<0) go('/reglements/fiche'); else render(); };
function rgRelAutoSilencieux(){ const L=RL(), r=reglementDe(L.n); let reste=reliquatDe(r); L.aff={};
  L.ech.forEach(e=>{ if(reste<=0) return; const v=Math.min(e.rr, reste); L.aff[cle(e)]=v; reste-=v; }); }
const relTotal = () => Object.values(RL().aff).reduce((s,v)=>s+(+v||0),0);
function relMaj(){ const L=RL(); if(!L) return; const r=reglementDe(L.n), ta=relTotal(), na=reliquatDe(r)-ta;
  const p=(id,v,c)=>{ const e=document.getElementById(id); if(e){ e.textContent=v; if(c) e.style.color=c; } };
  p('rl-t-a', MT(ta)+' Ar'); p('rl-t-na', MT(na)+' Ar', ctlCouleur(na));
  p('rl-ctl', na<0 ? '✗ Le total affecté dépasse le reliquat de '+MT(-na)+' Ar' : na>0 ? 'Reste non affecté après validation : '+MT(na)+' Ar' : ta>0 ? '✓ Reliquat entièrement affecté' : '', ctlCouleur(na));
  L.ech.forEach(e=>{ const k=cle(e), v=+L.aff[k]||0, el=document.getElementById('rl-'+idDe(k)), inp=document.getElementById('rl-in-'+idDe(k));
    if(el) el.innerHTML=badgeEch(e,v); if(inp && inp!==document.activeElement) inp.value=v?F(v):''; }); }
W.rgRelAff = (k, v) => { const x=Math.max(0, xnum(v)); if(x) RL().aff[k]=x; else delete RL().aff[k]; relMaj(); };
W.rgRelAuto = () => { rgRelAutoSilencieux(); render(); };
W.rgRelEffacer = () => { RL().aff={}; render(); };
W.rgRelFermer = () => { X.rgRel=null; render(); };
W.rgRelValider = () => { const L=RL(); if(!L) return; const src=DB.reglements.find(x=>x.ref===L.n), r=reglementDe(L.n); if(!src||!r) return;
  const ta=relTotal(), dispo=reliquatDe(r);
  if(ta<=0) return toast('Aucune affectation','Saisissez le montant à affecter sur au moins une échéance','err');
  if(ta>dispo+0.5) return toast('Affectation impossible','Le total affecté ('+MT(ta)+' Ar) dépasse le reliquat disponible ('+MT(dispo)+' Ar)','err');
  const trop=L.ech.find(e=>(+L.aff[cle(e)]||0)>e.rr+0.5); if(trop) return toast('Affectation impossible','Échéance '+trop.n+' n° '+(trop.i+1)+' : montant supérieur au reste ('+MT(trop.rr)+' Ar)','err');
  const imps=L.ech.filter(e=>(+L.aff[cle(e)]||0)>0).map(e=>({facture:e.n, echeance:e.i, date:e.date, montant:Math.round(+L.aff[cle(e)]), affLe:AUJ, ulterieure:true}));
  imps.forEach(x=>{ const d=(r.type==='C'?DB.docs:DB.achats).find(y=>y.n===x.facture); if(!d) return;
    if(!Array.isArray(d.ech)||!d.ech.length) d.ech=[{d:d.ec||d.d, m:d.ttc||d.rr, mode:src.mode, pay:0}];
    if(d.ech[x.echeance]) d.ech[x.echeance].pay=(+d.ech[x.echeance].pay||0)+x.montant;
    d.rr=Math.max(0, Math.round((+d.rr||0)-x.montant)); if(d.rr===0){ d.e=6; d.el='Réglé'; } });
  src.imputations=(src.imputations||[]).concat(imps);
  src.impute=Math.round((+src.impute||0)+ta); src.nonAffecte=Math.round((+src.montant||0)-src.impute);
  src.facture=[...new Set(src.imputations.map(x=>x.facture))].join(', ')||'—';
  src.echeance=[...new Set(src.imputations.map(x=>x.date))].join(', ')||'—';
  (src.affectations=src.affectations||[]).push({date:AUJ, par:((document.getElementById('unm')||{}).textContent||'Utilisateur').trim(), montant:Math.round(ta), factures:[...new Set(imps.map(x=>x.facture))]});
  X.rgRel=null; if(L.retour) go(L.retour); else render();
  toast('Reliquat affecté', L.n+' · '+MT(ta)+' Ar sur '+imps.length+' échéance(s)'+(src.nonAffecte>0?' · reste '+MT(src.nonAffecte)+' Ar non affecté':' · règlement entièrement affecté'),'ok'); };
function reliquatHtml(r){
  const L=RL(), dispo=reliquatDe(r), T=TYPE[r.type];
  if(!L || L.n!==r.n) return '';
  const ta=relTotal(), na=dispo-ta;
  const lignes=L.ech.map(e=>{ const k=cle(e), v=+L.aff[k]||0;
    return ['<span class="mono">'+esc(e.n)+'</span>', esc(e.dFac), esc(e.date)+(e.retard>0?'<br><span class="mini" style="color:var(--danger)">'+e.retard+' j de retard</span>':''), 'n° '+(e.i+1),
      MT(e.montant), '<b>'+MT(e.rr)+'</b>',
      '<input id="rl-in-'+idDe(k)+'" class="num" style="width:110px" value="'+(v?F(v):'')+'" placeholder="0" oninput="rgRelAff(\''+k+'\',this.value)">',
      '<span id="rl-'+idDe(k)+'">'+badgeEch(e,v)+'</span>']; });
  return '<div class="card c12 pad0" id="rg-reliquat" style="border:1.5px solid var(--accent)"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Affecter le reliquat de '+MT(dispo)+' Ar sur les échéances ouvertes de '+esc(r.tn)+'</h3>'
      +'<div style="margin-left:auto;display:flex;gap:6px">'+(L.ech.length?xbtn('Affecter automatiquement','rgRelAuto()','s',1)+xbtn('Effacer','rgRelEffacer()','s',1):'')+'</div></div>'
    +(!L.ech.length ? '<div style="padding:0 16px 16px">'+xnote('Aucune échéance ouverte pour ce '+T.lib.toLowerCase()+'. Le reliquat reste disponible comme '+(r.type==='C'?'acompte client':'avance fournisseur')+'.','i')+'</div>'
      : xtable(['Facture','Date facture','Échéance','N°','>Montant échéance','>Reste à régler','>Montant affecté','Après affectation'], lignes))
    +'<div class="tfoot" style="flex-wrap:wrap;gap:18px"><span>Reliquat disponible <b>'+MT(dispo)+' Ar</b></span><span>À affecter <b id="rl-t-a">'+MT(ta)+' Ar</b></span>'
      +'<span>Reste non affecté <b id="rl-t-na" style="color:'+ctlCouleur(na)+'">'+MT(na)+' Ar</b></span><span id="rl-ctl" class="mini" style="color:'+ctlCouleur(na)+'"></span>'
      +'<span style="margin-left:auto;display:flex;gap:6px">'+xbtn('Fermer','rgRelFermer()','s',1)+(L.ech.length?xbtn('Valider l\'affectation','rgRelValider()','p',1):'')+'</span></div>'
    +'</div>';
}
/* Acomptes / avances disponibles d'un tiers (règlements validés non soldés) */
const reliquatsTiers = (ty, tc) => historique(ty).filter(r=>r.tc===tc && r.etat!=='Annulé' && !r.ancien && reliquatDe(r)>0);

/* ══════════ Accusé de règlement (impression) ══════════ */
function enLettres(n){
  n=Math.round(Math.abs(n)); if(n===0) return 'zéro';
  const U=['','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'];
  const D=['','dix','vingt','trente','quarante','cinquante','soixante','soixante','quatre-vingt','quatre-vingt'];
  /* pl : « cents » et « quatre-vingts » prennent un s en fin de nombre, pas devant « mille » */
  const cent = (x, pl) => { let s=''; const c=Math.floor(x/100), r=x%100;
    if(c) s += (c>1?U[c]+' cent':'cent') + (r===0&&c>1&&pl?'s':'') + (r?' ':'');
    if(r<20) s+=U[r];
    else { const d=Math.floor(r/10), u=r%10;
      if(d===7||d===9) s+=D[d]+(d===7&&u===1?' et ':'-')+U[10+u];
      else s+=D[d]+(u===1&&d<8?' et un':u?'-'+U[u]:(d===8&&pl?'s':'')); }
    return s; };
  let s='', r=n;
  [[1e9,'milliard'],[1e6,'million'],[1e3,'mille']].forEach(([v,l])=>{ const q=Math.floor(r/v);
    if(q){ s += (l==='mille'&&q===1 ? 'mille' : cent(q, l!=='mille')+' '+l+(q>1&&l!=='mille'?'s':''))+' '; r%=v; } });
  return (s+(r?cent(r, true):'')).replace(/\s+/g,' ').trim();
}
W.rgAccuse = n => { const r=reglementDe(n); if(!r) return; const T=Object.assign({}, TYPE[r.type], r.acompte?{acc:(r.type==='C'?'Reçu d\'acompte sur commande':'Avis d\'avance sur bon de commande')+' '+r.origine.n}:{}), t=tiersDe(r.type,r.tc);
  const w=window.open('','_blank'); if(!w) return toast('Impression bloquée','Autorisez les fenêtres surgissantes pour imprimer l\'accusé','err');
  const lig=r.imputations.map(x=>'<tr><td>'+esc(x.facture)+'</td><td>'+esc(x.date||'—')+'</td><td>'+(x.echeance!=null?'n° '+(x.echeance+1):'—')+'</td><td class="r">'+(x.montant!=null?MT(x.montant):'—')+'</td></tr>').join('');
  w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>'+esc(T.acc+' '+r.n)+'</title><style>'
    +'body{font-family:Arial,Helvetica,sans-serif;color:#1d2433;margin:32px;font-size:13px}h1{font-size:19px;margin:0 0 4px}.mini{color:#667;font-size:11.5px}'
    +'.hd{display:flex;justify-content:space-between;border-bottom:2px solid #1d2433;padding-bottom:12px;margin-bottom:18px}.box{border:1px solid #ccd;border-radius:6px;padding:10px 12px}'
    +'.g{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px}table{width:100%;border-collapse:collapse;margin:8px 0 14px}th,td{border:1px solid #ccd;padding:6px 8px;text-align:left}th{background:#f1f3f7}.r{text-align:right}'
    +'.tot{font-size:16px;font-weight:700}.sig{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:36px}.sig div{border-top:1px solid #999;padding-top:6px;height:60px}'
    +'@media print{.np{display:none}body{margin:12mm}}</style></head><body>'
    +'<div class="np" style="margin-bottom:14px"><button onclick="print()">Imprimer</button></div>'
    +'<div class="hd"><div><b style="font-size:15px">'+esc(DB.societe||'Société')+'</b><div class="mini">Site '+esc(DB.site||'')+'</div></div>'
      +'<div style="text-align:right"><h1>'+esc(T.acc)+'</h1><div>N° <b>'+esc(r.n)+'</b> du '+esc(r.d)+'</div>'+(r.etat==='Annulé'?'<div style="color:#b00;font-weight:700">ANNULÉ</div>':'')+'</div></div>'
    +'<div class="g"><div class="box"><div class="mini">'+(r.type==='C'?'Reçu de':'Payé à')+'</div><b>'+esc(r.tn)+'</b><div class="mini">'+esc(r.tc)+(t&&t.tel?' · '+esc(t.tel):'')+'</div></div>'
      +'<div class="box"><div class="mini">Mode de règlement · compte général</div><b>'+esc(r.mode)+'</b><div>'+esc(r.cpt?cptLib(r.cpt):'—')+'</div><div class="mini">Journal '+esc(r.jnl||'—')+' · Réf. '+esc(r.refb||'—')+'</div></div></div>'
    +(r.dev&&r.dev!==DEVP()?'<p class="tot">Montant : '+MD(r.mtDev,r.dev)+' '+esc(SG(r.dev))+' ('+esc(r.dev)+')</p><p>Cours appliqué : 1 '+esc(r.dev)+' = '+FQ(r.cours)+' '+esc(SG(DEVP()))+' · contre-valeur <b>'+MT(r.montant)+' Ar</b></p>':'<p class="tot">Montant : '+MT(r.montant)+' Ar</p>')
    +'<p>Arrêté le présent '+(r.type==='C'?'accusé':'avis')+' à la somme de <b>'+esc(enLettres(r.montant))+' ariary</b>.</p>'
    +'<b>Affectation</b><table><thead><tr><th>Facture</th><th>Échéance</th><th>N°</th><th class="r">Montant affecté (Ar)</th></tr></thead><tbody>'
      +(lig||'<tr><td colspan="4" class="mini">Aucune facture : règlement non affecté</td></tr>')+'</tbody></table>'
    +'<table style="width:50%;margin-left:auto"><tr><td>Total affecté</td><td class="r">'+MT(r.impute)+'</td></tr><tr><td>Non affecté ('+(r.type==='C'?'acompte':'avance')+')</td><td class="r">'+MT(r.na)+'</td></tr></table>'
    +(r.obs?'<p><b>Observation :</b> '+esc(r.obs)+'</p>':'')
    +'<div class="sig"><div>'+(r.type==='C'?'Pour la société (caisse)':'L\'ordonnateur')+'</div><div>'+(r.type==='C'?'Le client':'Le fournisseur (pour acquit)')+'</div></div>'
    +'<p class="mini" style="margin-top:24px">Édité le '+esc(AUJ)+' · SoftShop 2.0</p></body></html>');
  w.document.close(); };

/* ══════════ Historique des règlements ══════════ */
const FL = X.rgF = X.rgF || {C:{q:'',tc:'',mode:'',etat:'',du:'',au:''}, F:{q:'',tc:'',mode:'',etat:'',du:'',au:''}};
W.rgFiltre = (ty,k,v) => { FL[ty][k]=v; render(); };
function listeHtml(ty){
  const T=TYPE[ty], f=FL[ty], A=historique(ty);
  const L=A.filter(r=>(!f.q || (r.n+' '+r.tn+' '+r.refb+' '+r.imputations.map(x=>x.facture).join(' ')).toLowerCase().includes(f.q.toLowerCase()))
    && (!f.tc || r.tc===f.tc) && (!f.mode || String(r.mode).indexOf(f.mode)===0) && (!f.etat || r.etat===f.etat)
    && (!dateOk(f.du) || jd(r.d)>=jd(f.du)) && (!dateOk(f.au) || jd(r.d)<=jd(f.au)));
  const act=L.filter(r=>r.etat!=='Annulé'), tot=act.reduce((s,r)=>s+r.montant,0), imp=act.reduce((s,r)=>s+r.impute,0), na=act.reduce((s,r)=>s+r.na,0);
  const ouv=facturesDe(ty).filter(d=>d.rr>0), reste=ouv.reduce((s,d)=>s+(+d.rr||0),0);
  const etats=[...new Set(A.map(r=>r.etat))], modes=[...new Set(A.map(r=>String(r.mode).split(' · ')[0]))];
  const inp=(k,ph,w)=>'<input value="'+esc(f[k])+'" placeholder="'+ph+'" style="width:'+w+'" onchange="rgFiltre(\''+ty+'\',\''+k+'\',this.value)">';
  return xgrid(xkpi(T.mvts,act.length,'',L.length-act.length?(L.length-act.length)+' annulé(s)':'sur la sélection')
      +xkpi('Montant '+(ty==='C'?'encaissé':'décaissé'),MT(tot),'Ar','Tous modes confondus')
      +xkpi('Non affecté',MT(na),'Ar',ty==='C'?'Acomptes clients':'Avances fournisseurs')
      +xkpi('Factures ouvertes',MT(reste),'Ar',ouv.length+' facture(s) · <a href="#" onclick="event.preventDefault();rgSuivi(\''+ty+'\')" style="color:var(--accent)">suivi</a>'))
    /* Paiements du portail client en attente de validation (Règlements › Paiements en ligne) */
    +(ty==='C' && (X.mm||[]).some(r=>r.src==='Portail' && r.lie==='À valider') ? (pel=>xnote('<b>'+pel.length+' paiement(s) en ligne du portail client</b> à valider ('+MT(pel.reduce((s,r)=>s+r.m,0))+' Ar) · <a href="#" onclick="event.preventDefault();go(\'/reglements/mobile-money\')" style="color:var(--accent)">Paiements en ligne</a>','w'))(X.mm.filter(r=>r.src==='Portail' && r.lie==='À valider')) : '')
    +'<div class="filters">'
      +'<div class="f"><label>Recherche</label><input type="search" value="'+esc(f.q)+'" placeholder="N°, '+T.lib.toLowerCase()+', référence, facture…" onchange="rgFiltre(\''+ty+'\',\'q\',this.value)"></div>'
      +'<div class="f"><label>'+T.lib+'</label>'+xsel([['','Tous']].concat(tiersListe(ty).map(t=>[t.c,t.n])), f.tc, "rgFiltre('"+ty+"','tc',this.value)", '200px')+'</div>'
      +'<div class="f"><label>Mode</label>'+xsel([['','Tous']].concat(modes.map(m=>[m,m])), f.mode, "rgFiltre('"+ty+"','mode',this.value)", '150px')+'</div>'
      +'<div class="f"><label>État</label>'+xsel([['','Tous']].concat(etats.map(e=>[e,e])), f.etat, "rgFiltre('"+ty+"','etat',this.value)", '140px')+'</div>'
      +'<div class="f"><label>Du</label>'+inp('du','jj/mm/aaaa','110px')+'</div><div class="f"><label>Au</label>'+inp('au','jj/mm/aaaa','110px')+'</div>'
    +'</div>'
    /* Tableau compact (9 colonnes) : date et origine sous le n°, référence sous le mode, journal sous le compte,
       non affecté sous l'affecté — tient dans l'écran sans défilement horizontal */
    +'<div class="rg-tab">'+xtable(['#N° règlement',T.lib,'Mode · référence','Compte · journal','Factures','>Montant','>Affecté','État',''],
      L.map(r=>{ const c=compteDe(r.cpt);
        return ['<a href="#" onclick="event.preventDefault();rgVoir(\''+r.n+'\')" style="color:var(--accent)"><b>'+esc(r.n)+'</b></a><div class="mini">'+esc(r.d)+'</div>'+(marque(r)?'<div>'+marque(r)+'</div>':''),
          '<b>'+esc(r.tn)+'</b><div class="mini mono">'+esc(r.tc)+'</div>', esc(r.mode)+(r.refb?'<div class="mini mono">'+esc(r.refb)+'</div>':''),
          (c?'<span class="mono">'+esc(c.code)+'</span><div class="mini">'+esc(c.lib)+'</div>':'—')+(r.jnl?'<div class="mini mono">Journal '+esc(r.jnl)+'</div>':''),
          '<span class="mini mono">'+esc(r.imputations.map(x=>x.facture).filter((x,i,a)=>a.indexOf(x)===i).join(', ')||'—')+'</span>',
          '<b>'+MT(r.montant)+'</b>'+(r.dev&&r.dev!==DEVP()?'<div class="mini">'+MD(r.mtDev,r.dev)+' '+esc(SG(r.dev))+' × '+FQ(r.cours)+'</div>':''),
          MT(r.impute)+(r.na?'<div class="mini" style="color:var(--warn);font-weight:600">non affecté '+MT(r.na)+'</div>':''),
          xb(r.etat, r.etat==='Annulé'?'n':r.etat==='Brouillon'||r.etat==='En attente'?'w':'o'),
          '<span style="white-space:nowrap">'+xbtn('Voir',"rgVoir('"+r.n+"')",'s',1)+' '+xbtn('🖨',"rgAccuse('"+r.n+"')",'s',1)
            +(r.etat!=='Annulé'&&!r.ancien&&reliquatDe(r)>0&&can('REGLEMENT_GESTION')?' '+xbtn('Affecter',"rgReliquat('"+r.n+"')",'s',1):'')+'</span>']; }),
      '<span>'+L.length+' règlement(s) · total '+MT(tot)+' Ar · affecté '+MT(imp)+' Ar</span>')+'</div>';
}

/* ══════════ Suivi des factures ══════════ */
const SF = X.rgSF = X.rgSF || {ty:'C', st:'', tc:''};
W.rgSuivi = ty => { SF.ty=ty==='F'?'F':'C'; SF.tc=''; go('/reglements/factures'); };
W.rgSFset = (k,v) => { SF[k]=v; if(k==='ty') SF.tc=''; render(); };
function suiviHtml(){
  const ty=SF.ty, T=TYPE[ty];
  const A=facturesDe(ty).map(d=>{ const st=statutFacture(d), ech=prochaineEcheance(d); return {d:d, st:st, ech:ech, retard: st.k!=='reg' ? Math.max(0, jd(AUJ)-jd(ech)) : 0}; });
  const L=A.filter(x=>(!SF.tc || x.d.tc===SF.tc) && (!SF.st || (SF.st==='retard' ? x.retard>0 : x.st.k===SF.st)))
    .sort((a,b)=>b.retard-a.retard || jd(a.ech)-jd(b.ech));
  const som=(arr,f)=>arr.reduce((s,x)=>s+f(x),0), cnt=k=>A.filter(x=>x.st.k===k).length, rr=x=>Math.max(0,+x.d.rr||0);
  return '<div style="display:flex;gap:6px;margin-bottom:12px">'
      +['C','F'].map(t=>'<button class="b '+(t===ty?'b-p':'b-s')+'" onclick="rgSFset(\'ty\',\''+t+'\')">Factures '+(t==='C'?'clients':'fournisseurs')+'</button>').join('')+'</div>'
    +xgrid(xkpi('Total TTC',MT(som(A,x=>+x.d.ttc||0)),'Ar',A.length+' facture(s)')
      +xkpi('Réglé',MT(som(A,x=>(+x.d.ttc||0)-rr(x))),'Ar',cnt('reg')+' réglée(s) · '+cnt('part')+' partielle(s)')
      +xkpi('Reste à régler',MT(som(A,rr)),'Ar',cnt('non')+' non réglée(s)')
      +xkpi('En retard',MT(som(A.filter(x=>x.retard>0),rr)),'Ar',A.filter(x=>x.retard>0).length+' facture(s) échue(s)'))
    +'<div class="filters">'
      +'<div class="f"><label>Statut</label>'+xsel([['','Tous'],['non','Non réglée'],['part','Partiellement réglée'],['reg','Réglée'],['retard','En retard']], SF.st, "rgSFset('st',this.value)", '190px')+'</div>'
      +'<div class="f"><label>'+T.lib+'</label>'+xsel([['','Tous']].concat(tiersListe(ty).map(t=>[t.c,t.n])), SF.tc, "rgSFset('tc',this.value)", '220px')+'</div>'
    +'</div>'
    /* Tableau compact (8 colonnes) : date sous le n° de facture, retard sous l'échéance */
    +'<div class="rg-tab">'+xtable(['#Facture',T.lib,'Prochaine échéance','>Total TTC','>Réglé','>Reste','Statut',''],
      L.map(x=>{ const d=x.d, r=rr(x);
        return ['<a href="#" onclick="event.preventDefault();go(\'/document/'+d.n+'\')" style="color:var(--accent)">'+esc(d.n)+'</a><div class="mini">'+esc(d.d)+'</div>', esc(d.t||d.tc),
          (x.st.k==='reg'?'—':esc(x.ech))+(x.retard>0?'<div class="mini" style="color:var(--danger);font-weight:600">'+x.retard+' j de retard</div>':''),
          MT(d.ttc), MT((+d.ttc||0)-r), '<b>'+MT(r)+'</b>', xb(x.st.lib, x.st.b),
          r>0&&can('REGLEMENT_GESTION')?xbtn('Régler',"rgDepuisFacture('"+d.n+"')",'s',1):'']; }),
      '<span>'+L.length+' facture(s) · reste '+MT(som(L,rr))+' Ar</span>')+'</div>';
}

/* ══════════ Écrans et menu ══════════ */
const actsListe = ty => () => (can('REGLEMENT_GESTION')?xbtn('Nouveau règlement '+(ty==='C'?'client':'fournisseur'),"rgNouveau('"+ty+"',null,null,true)",'p'):'')
  +xbtn('Suivi des factures',"rgSuivi('"+ty+"')",'s');
xscr('/reglements/encaissements','Règlements clients',['Règlements','Encaissements'],'REGLEMENT_GESTION',()=>listeHtml('C'),
  {sub:'Encaissements : historique, affectation aux factures et accusés de règlement', acts:actsListe('C')});
xscr('/reglements/decaissements','Règlements fournisseurs',['Règlements','Décaissements'],'REGLEMENT_GESTION',()=>listeHtml('F'),
  {sub:'Décaissements : historique, affectation aux factures d\'achat et avis de règlement', acts:actsListe('F')});
xscr('/reglements/factures','Suivi des factures',['Règlements','Suivi des factures'],'REGLEMENT_GESTION',suiviHtml,
  {sub:'Factures réglées, partiellement réglées et non réglées, avec leurs échéances'});
xscr('/reglements/saisie','Saisie d\'un règlement',['Règlements','Saisie'],'REGLEMENT_GESTION',saisieHtml,
  {sub:'Règlement, choix du tiers, affectation aux échéances ouvertes, validation et accusé',
   acts:()=>xbtn('Annuler','rgAbandon()','s')+xbtn('Valider','rgValider(false)','s')+xbtn('Valider et imprimer l\'accusé','rgValider(true)','p')});
xscr('/reglements/fiche','Règlement',['Règlements','Fiche'],'REGLEMENT_GESTION',()=>ficheHtml(X.rgFiche),
  {sub:'Détail du règlement, affectation aux factures et accusé',
   acts:()=>{ const r=reglementDe(X.rgFiche); return xbtn('← Historique',"go('"+(r?TYPE[r.type].liste:'/reglements/encaissements')+"')",'s')
     +(r?xbtn('🖨 Accusé',"rgAccuse('"+r.n+"')",'s')+(can('REGLEMENT_GESTION')?xbtn('Nouveau règlement '+(r.type==='C'?'client':'fournisseur'),"rgNouveau('"+r.type+"',null,null,true)",'p'):''):''); }});
/* Anciennes entrées « Règlements » des menus Ventes / Achats : même historique unifié */
SCR['/ventes/reglements'] = SCR['/reglements/encaissements'];
SCR['/achats/reglements'] = SCR['/reglements/decaissements'];

/* ═══ Paiements en ligne : Mobile Money, carte et virement (ex-« Traçabilité Mobile Money », déplacé de Paramétrage) ═══
   Deux origines : saisie manuelle d'un règlement mobile (src « Saisie ») et paiements faits par le client sur le portail
   (Payer en ligne, reçus par ext-portail.js : src « Portail »). Un paiement du portail est « À valider » :
   « Valider » ouvre la saisie du règlement pré-remplie (client, mode, opérateur, référence, montant, affectation
   aux factures payées ; commande seule : acompte) ; à la validation, le règlement ENC est créé et le paiement passe
   « Affecté ». « Rejeter » : paiement non reçu sur le compte. L'état est renvoyé au portail (accusés de ext-portail.js). */
X.mm = [
  {src:'Saisie',d:'14/08/2026',mode:'MVola',op:'Telma',tel:'034 12 345 67',tx:'MV240814A1B2',m:492000,fa:'BLV-2026-000318',lie:'Lié'},
  {src:'Saisie',d:'13/08/2026',mode:'Orange Money',op:'Orange',tel:'032 45 678 90',tx:'OM240813C3D4',m:1520000,fa:'FV-2026-000141',lie:'Lié'},
  {src:'Saisie',d:'13/08/2026',mode:'Airtel Money',op:'Airtel',tel:'033 22 111 44',tx:'AM240813E5F6',m:640000,fa:'',lie:'À rapprocher'}
].concat(X.mm||[]);   /* entrées de démonstration ajoutées avant (ext-donnees.js) */
/* Moyen du portail → mode de paiement (Paramétrage › Modes de paiement) et opérateur */
const PEL_MODE = {mvola:['Mobile money','MVola'], orange:['Mobile money','Orange Money'], airtel:['Mobile money','Airtel Money'], carte:['Carte bancaire',''], virement:['Virement','']};
const PEL_B = {'Lié':'o','Affecté':'o','À rapprocher':'w','À valider':'w','Rejeté':'n'};
const aTraiter = r => r.lie==='À valider' || r.lie==='À rapprocher';
const FPL = X.mmF = X.mmF || {src:'', etat:''};
W.mmFiltre = (k,v) => { FPL[k]=v; render(); };
xscr('/reglements/mobile-money','Paiements en ligne',['Règlements','Paiements en ligne'],'REGLEMENT_GESTION',()=>{
  const L=X.mm.filter(r=>(!FPL.src || (r.src||'Saisie')===FPL.src) && (!FPL.etat || r.lie===FPL.etat)), av=X.mm.filter(aTraiter), por=X.mm.filter(r=>r.src==='Portail');
  return xgrid(xkpi('À traiter',av.length,'',MT(av.reduce((s,r)=>s+r.m,0))+' Ar à valider ou rapprocher')
      +xkpi('Reçus du portail client',por.length,'',MT(por.reduce((s,r)=>s+r.m,0))+' Ar')
      +xkpi('Affectés aux factures',MT(X.mm.filter(r=>r.lie==='Affecté'||r.lie==='Lié').reduce((s,r)=>s+r.m,0)),'Ar','règlements créés ou liés')
      +xkpi('Rejetés',X.mm.filter(r=>r.lie==='Rejeté').length,'','paiements non reçus'))
    +xnote('Les paiements faits sur le <b>portail client</b> (Mobile Money, carte bancaire, virement) arrivent ici <b>à valider</b> : vérifiez la réception sur le relevé de l\'opérateur ou de la banque, puis <b>Valider</b> crée le règlement client, l\'affecte aux factures payées et l\'inscrit au <b>journal de caisse</b> de la session en cours. Le client voit l\'état dans son espace.','i')
    +'<div class="filters"><div class="f"><label>Origine</label>'+xsel([['','Toutes'],['Portail','Portail client'],['Saisie','Saisie manuelle']], FPL.src, "mmFiltre('src',this.value)", '160px')+'</div>'
      +'<div class="f"><label>État</label>'+xsel([['','Tous']].concat(Object.keys(PEL_B).map(e=>[e,e])), FPL.etat, "mmFiltre('etat',this.value)", '150px')+'</div></div>'
    +'<div class="rg-tab">'+xtable(['Date','Client · origine','Mode · opérateur','Compte débité','#Transaction','>Montant','Documents payés','État',''], L.map(r=>{ const i=X.mm.indexOf(r), por=r.src==='Portail';
        return [esc(r.d), por?'<b>'+esc(r.cl)+'</b><div class="mini">Portail · '+esc(r.par||'')+'</div>':'<span class="mini">Saisie manuelle</span>',
          esc(r.mode)+(r.op?'<div class="mini">'+esc(r.op)+'</div>':''), esc(r.tel||r.banque||'—')+(por&&r.moyen==='carte'?'<div class="mini">Carte · banque émettrice</div>':''),
          '<span class="mono">'+esc(r.tx)+'</span>'+(por?'<div class="mini mono">'+esc(r.id)+'</div>':''), '<b>'+F(r.m)+'</b>',
          r.fa?'<span class="mini mono">'+esc(r.fa)+'</span>':xsel([['','— à lier —']].concat(X.liv.map(l=>l.n)),'','lierMm('+i+',this.value)','170px'),
          xb(r.lie,PEL_B[r.lie]||'w')+(r.rg?'<div class="mini"><a href="#" onclick="event.preventDefault();rgVoir(\''+r.rg+'\')" style="color:var(--accent)">'+esc(r.rg)+'</a></div>':'')+(r.motif?'<div class="mini">'+esc(r.motif)+'</div>':''),
          por&&r.lie==='À valider'&&can('REGLEMENT_GESTION')?'<span style="white-space:nowrap">'+xbtn('Valider',"mmValider('"+r.id+"')",'p',1)+' '+xbtn('Rejeter',"mmRejeter('"+r.id+"')",'s',1)+'</span>':'']; }),
      '<span>'+L.length+' paiement(s) · total <b>'+F(L.reduce((a,r)=>a+r.m,0))+' Ar</b> · '+L.filter(aTraiter).length+' à traiter</span>')+'</div>'; },
  {sub:'Paiements du portail client et paiements saisis (Mobile Money, carte bancaire, virement) : opérateur, compte débité, transaction, montant, affectation',acts:()=>xbtn('Nouveau paiement',"modal('mm-new')",'p')});
/* Valider un paiement du portail : saisie du règlement pré-remplie, affectée aux factures payées par le client */
W.mmValider = id => { const p=X.mm.find(x=>x.id===id); if(!p || p.lie!=='À valider') return;
  const fac=(p.docs||[]).map(d=>d.n).filter(n=>DB.docs.some(x=>x.n===n && x.ty===TYPE.C.fac && (+x.rr||0)>0)), cmd=(p.docs||[]).map(d=>d.n).find(n=>estCommande(docDe(n)));
  if(!fac.length && cmd && p.docs.length===1){ rgAcompte(cmd); if(!X.rgS || X.rgS.acompteDe!==cmd) return; }
  else nouvelleSaisie('C', p.tc, fac.length?fac:null, true);
  const S_=X.rgS, md=PEL_MODE[p.moyen]||[MODES()[0].lib,''], df=defautsMode(md[0]);
  if(MODES().some(m=>m.lib===md[0])){ S_.mode=md[0]; S_.cpt=df.cpt; S_.jnl=df.jnl; S_.op=md[1]; }
  S_.refb=p.tx; S_.montant=p.m; S_.obs='Paiement en ligne '+p.id+' · portail client · '+(p.par||'')+(p.tel?' · '+p.tel:'')+(p.banque?' · '+p.banque:'');
  /* Affectation : montant payé par le client sur chaque facture, échéances les plus anciennes d'abord */
  S_.aff={}; (p.docs||[]).filter(d=>fac.includes(d.n)).forEach(d=>{ let reste=+d.m||0; S_.ech.filter(e=>e.n===d.n).forEach(e=>{ const v=Math.min(e.rr, reste); if(v>0){ S_.aff[cle(e)]=v; reste-=v; } }); });
  S_.affManuel=true; S_.pel=p.id; S_.retour='/reglements/mobile-money'; go('/reglements/saisie');
  toast('Paiement '+p.id, 'Règlement pré-rempli : vérifiez puis validez'+(fac.length<(p.docs||[]).length?' · documents hors SoftShop non affectés':''),'ok'); };
W.mmRejeter = id => { const p=X.mm.find(x=>x.id===id); if(!p) return; p.lie='Rejeté'; p.motif='Paiement non reçu sur le compte'; render(); if(W.publierPortail) W.publierPortail();
  toast('Paiement rejeté', p.id+' · le client en est informé sur le portail','warn'); };
/* Règlement validé depuis un paiement du portail : paiement « Affecté » et renvoyé au portail */
const rgValiderPel = W.rgValider;
W.rgValider = imprimer => { const S_=X.rgS, id=S_&&S_.pel, n=S_&&S_.n; rgValiderPel(imprimer);
  if(!id || X.rgS || !DB.reglements.some(r=>r.ref===n)) return; const p=X.mm.find(x=>x.id===id); if(p){ p.lie='Affecté'; p.rg=n; p.motif=''; p.h=new Date().toTimeString().slice(0,5); }
  render(); if(W.publierPortail) W.publierPortail(); };
function lierMm(i,v){ if(!v) return; X.mm[i].fa=v; X.mm[i].lie='Lié'; render(); toast('Règlement lié',X.mm[i].tx+' → '+v); }
/* Nouveau paiement saisi à la main : tous les modes de paiement en ligne (Mobile Money, carte bancaire, virement).
   Le compte débité dépend du mode : numéro Mobile, 4 derniers chiffres de la carte, banque du client. */
/* mode : [moyen, opérateur, code, rôle, icône] */
const IC_TEL='<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>', IC_CB='<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>', IC_BQ='<path d="M3 10h18L12 4z"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>';
const MM_MODES = {'MVola':['mvola','Telma','MV','Mobile Money Telma · 034 / 038',IC_TEL], 'Orange Money':['orange','Orange','OM','Mobile Money Orange · 032 / 037',IC_TEL], 'Airtel Money':['airtel','Airtel','AM','Mobile Money Airtel · 033',IC_TEL],
  'Carte bancaire':['carte','Visa / Mastercard','CB','Visa, Mastercard · paiement 3-D Secure',IC_CB], 'Virement':['virement','','VIR','Virement depuis la banque du client',IC_BQ]};
const MM_CPT = {mobile:['Numéro Mobile','034 12 345 67'], carte:['4 derniers chiffres de la carte','1234'], virement:['Banque du client','BNI Madagascar']};
const mmCpt = mode => MM_CPT[{carte:'carte', virement:'virement'}[MM_MODES[mode][0]]||'mobile'];
W.mmModeNew = mode => { const m=document.querySelector('#overlay .mod'), c=mmCpt(mode), i=m.querySelector('[data-k=mt]');
  i.closest('.f').querySelector('label').innerHTML=c[0]+' <span class="req">*</span>'; i.placeholder=c[1]; i.value='';
  m.querySelector('[data-k=mx]').closest('.f').querySelector('label').innerHTML=(mode==='Virement'?'Référence du virement':mode==='Carte bancaire'?'N° d\'autorisation':'N° de transaction')+' <span class="req">*</span>'; };
xmodal('mm-new',()=>({s:'m',t:'Nouveau paiement en ligne',b:'<div class="f"><label>Mode de paiement <span class="req">*</span></label>'+xchoix('mm-mo', Object.keys(MM_MODES).map(k=>({v:k, l:k, d:MM_MODES[k][3], ic:MM_MODES[k][4], c:MM_MODES[k][2]})), 'MVola', 'mmModeNew(this.value)')+'</div>'
  +'<div class="frow fr3" style="margin-top:12px">'+fld('Numéro Mobile','',{req:1,ph:'034 12 345 67',k:'mt'})+fld('N° de transaction','',{req:1,k:'mx'})+fld('Montant (Ar)','',{num:1,req:1,k:'mm'})+'</div>',f:xpied(1,'creerMm()','Enregistrer')}));
function creerMm(){ const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']').value.trim(), mode=xchoixVal('mm-mo'), M=MM_MODES[mode], mt=xnum(g('mm')), c=g('mt');
  if(M[0]==='carte' ? !/^\d{4}$/.test(c) : M[0]==='virement' ? c.length<2 : !/^0(32|33|34|37|38)[ ]?\d{2}[ ]?\d{3}[ ]?\d{2}$/.test(c)){ toast('Compte débité invalide', mmCpt(mode)[0]+' · exemple : '+mmCpt(mode)[1],'err'); return; }
  if(!g('mx')||mt<=0){ toast('Saisie incomplète','Référence et montant obligatoires','err'); return; }
  if(X.mm.some(r=>r.tx===g('mx'))){ toast('Référence déjà enregistrée','Le numéro '+g('mx')+' existe déjà (doublon)','err'); return; }
  X.mm.unshift({src:'Saisie',d:aujourdhui,mode:mode,op:M[1],moyen:M[0],tel:M[0]==='virement'?'':M[0]==='carte'?'Carte •••• '+c:c,banque:M[0]==='virement'?c:'',tx:g('mx'),m:mt,fa:'',lie:'À rapprocher'}); xfin(['Paiement enregistré','À rapprocher d\'une facture']); }
W.lierMm = lierMm; W.creerMm = creerMm;   /* appelés par les boutons (onclick) : le fichier est dans une fonction */
SCR['/parametrage/mobile-money'] = SCR['/reglements/mobile-money'];   /* anciens liens */

/* Menu « Règlements » (après Trésorerie) */
IC.regl = '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M7 15h4"/><path d="m15 14 2 2 3-4"/>';
document.documentElement.style.setProperty('--d-regl', '#9CC9B4');
if(!NAV.some(n=>n.id==='regl')){
  const at=NAV.findIndex(n=>n.id==='treso');
  NAV.splice(at<0?NAV.length:at+1, 0, {id:'regl', lb:'Règlements', ic:'regl', dc:'--d-regl', r:'/reglements/encaissements', perm:'REGLEMENT_GESTION', sub:[
    ['Règlements clients','/reglements/encaissements'],['Règlements fournisseurs','/reglements/decaissements'],
    ['Nouveau règlement','/reglements/saisie'],['Suivi des factures','/reglements/factures'],['Paiements en ligne','/reglements/mobile-money']]});
  /* Les règlements ne sont plus dans les menus Ventes et Achats : uniquement dans le menu « Règlements » */
  NAV.forEach(g=>{ if(g.sub) g.sub = g.sub.filter(s=>!['/ventes/reglements','/achats/reglements'].includes(s[1])); });
}

/* ══════════ Acomptes sur commande (Commande client BCV · Bon de commande d'achat BC) ══════════
   Même saisie que « Régler » : client / fournisseur grisé, aucune échéance (la commande n'est pas facturée).
   L'acompte réduit le net à payer de la commande ; non affecté, il reste disponible pour la facture
   (« Affecter le reliquat »). Marque : « Acompte · <commande> » / « Règlement facture » / « Règlement libre ». */
const LIB_CMD = {BCV:'la commande client', BC:'le bon de commande'};
function docDe(n){ return DB.docs.concat(DB.achats).find(d=>d.n===n); }
const estCommande = d => !!d && (d.ty==='BCV' || d.ty==='BC');
const acomptesDe = n => DB.reglements.filter(r=>r.acompte && r.origine && r.origine.n===n && r.etat!=='Annulé');
const totalAcomptes = n => acomptesDe(n).reduce((s,r)=>s+(+r.montant||0),0);
function netAPayer(d){ return d ? Math.max(0, Math.round((+d.ttc||0)-totalAcomptes(d.n))) : 0; }
/* Échéancier de la commande (Échéances de paiement du document, en Ar) moins les acomptes déjà répartis */
function echeancesCommande(d){ if(!d) return [];
  const k = d.dev ? (+d.cours||1) : 1, ttcD = d.dev && d.ttcD!=null ? d.ttcD : (+d.ttc||0)/k;
  const L = Array.isArray(d.ech) && d.ech.length ? d.ech : [{d:d.ec||d.d, m:ttcD}];
  /* les échéances créées par un acompte (e.acompte) sont couvertes ; les autres restent à couvrir */
  return L.map((e,i)=>{ const montant=Math.round((+e.m||0)*k), couverte=e.acompte && acomptesDe(d.n).some(r=>r.ref===e.acompte);
      return {n:d.n, i:i, date:e.d||d.d, montant:montant, rr:couverte?0:montant, dFac:d.d, retard:Math.max(0, jd(AUJ)-jd(e.d||d.d)), mode:e.mode||''}; })
    .filter(e=>e.rr>0); }
/* ── Échéancier avec acomptes ──
   Bons de commande uniquement (pas les factures) : une échéance « acompte » est créée à la date de chaque acompte. Les autres échéances sont recalculées
   à partir du Net à payer (TTC − acomptes), selon les parts (%) déjà saisies dans l'échéancier
   (pb : part de base, mémorisée au premier acompte). Le total de l'échéancier reste égal au TTC. */
const dmj = s => { const p=String(s||'').split('/'); return p.length===3 ? +(p[2]+p[1]+p[0]) : 0; };
const ttcDocD = d => d.n==='FV-2026-000142' ? 1659600 : (d.dev && d.ttcD!=null ? d.ttcD : (+d.ttc||0)/(d.dev?(+d.cours||1):1));
/* acs : [{ref, date, montant (Ar), mode}] */
function recalcEcheancier(d, acs){ if(!d) return;
  const k = d.dev ? (+d.cours||1) : 1, r2 = v => d.dev ? Math.round(v*100)/100 : Math.round(v), T = ttcDocD(d);
  const avant = JSON.stringify(d.ech||null);
  const src = Array.isArray(d.ech) && d.ech.length ? d.ech : [{d:d.ec||d.d, m:T, mode:'Virement'}];
  let base = src.filter(l=>!l.acompte).map(x=>Object.assign({},x));
  if(!base.length) base=[{d:d.ec||d.d, m:T, mode:'Virement', pb:100}];
  const sb = base.reduce((s,l)=>s+(+l.m||0),0);
  /* part de base : part saisie (%) si l'utilisateur l'a modifiée, sinon celle mémorisée, sinon le poids de l'échéance */
  base.forEach(l=>{ if(l.p!=null) l.pb=+l.p; else if(l.pb==null) l.pb = sb ? (+l.m||0)/sb*100 : 100/base.length; delete l.p; });
  const AC = acs.filter(a=>a.montant>0).map(a=>{ const ex=src.find(l=>l.acompte===a.ref)||{};
    return {d:a.date, m:r2(a.montant/k), mode:a.mode||ex.mode||'Virement', acompte:a.ref, pay:ex.pay}; });
  const net = Math.max(0, r2(T - AC.reduce((s,l)=>s+l.m,0))), sp = base.reduce((s,l)=>s+l.pb,0) || 1;
  let cum = 0;
  base.forEach((l,i)=>{ l.m = i===base.length-1 ? r2(net-cum) : r2(net*l.pb/sp); cum = r2(cum+l.m); });
  const N = AC.concat(net>0 ? base : []).sort((a,b)=>dmj(a.d)-dmj(b.d) || (a.acompte?-1:b.acompte?1:0));
  d.ech = N.length ? N : base; d.ec = d.ech[d.ech.length-1].d;
  if(X.echDoc && JSON.stringify(d.ech)!==avant) X.echDoc.n='';   /* échéancier du document rechargé s'il a changé */
}
const acsCommande = c => acomptesDe(c.n).map(r=>({ref:r.ref, date:r.date, montant:+r.montant||0, mode:String(r.mode).split(' · ')[0]}));
/* Facture issue d'une commande : les acomptes de la commande sont imputés automatiquement comme règlements
   sur leur échéance « acompte » (reste à régler de la facture diminué), à la validation de la facture */
function imputerAcompte(src, d){
  let dispo=Math.max(0, Math.round((+src.montant||0)-(+src.impute||0))); if(dispo<=0 || !(d.rr>0)) return 0;
  const propre = i => d.ech && d.ech[i] && d.ech[i].acompte===src.ref ? 0 : 1;
  const E=echeancesDe(d).slice().sort((a,b)=>propre(a.i)-propre(b.i) || jd(a.date)-jd(b.date)), imps=[];
  E.forEach(e=>{ if(dispo<=0 || d.rr<=0) return; const v=Math.min(e.rr, dispo, d.rr); if(v<=0) return;
    imps.push({facture:d.n, echeance:e.i, date:e.date, montant:v, affLe:AUJ, ulterieure:true, auto:true});
    if(!Array.isArray(d.ech)||!d.ech.length) d.ech=[{d:d.ec||d.d, m:d.ttc, mode:src.mode, pay:0}];
    if(d.ech[e.i]) d.ech[e.i].pay=(+d.ech[e.i].pay||0)+v;
    d.rr=Math.max(0, Math.round(d.rr-v)); dispo-=v; });
  const tot=imps.reduce((s,x)=>s+x.montant,0); if(!tot) return 0;
  src.imputations=(src.imputations||[]).concat(imps); src.impute=Math.round((+src.impute||0)+tot); src.nonAffecte=Math.round((+src.montant||0)-src.impute);
  src.facture='Acompte '+src.origine.n+' → '+[...new Set(src.imputations.map(x=>x.facture))].join(', ');
  (src.affectations=src.affectations||[]).push({date:AUJ, par:'Automatique · facture issue de '+src.origine.n, montant:tot, factures:[d.n]});
  if(d.rr===0){ d.e=6; d.el='Réglé'; }
  return tot; }
function appliquerAcomptesFacture(d, silencieux){
  if(!d || !['FV','FA'].includes(d.ty) || d.e===1 || d.e===7 || !(d.rr>0)) return 0;
  const c=commandeAmont(d); if(!c) return 0;
  const A=acomptesDe(c.n).filter(r=>(+r.montant||0)-(+r.impute||0)>0).sort((a,b)=>jd(a.date)-jd(b.date));
  if(!A.length) return 0;
  /* l'échéancier de la facture n'est pas modifié : l'acompte est imputé sur ses échéances, les plus anciennes d'abord */
  let tot=0; A.forEach(r=>{ tot+=imputerAcompte(r, d); });
  if(tot && !silencieux) toast('Acomptes imputés', MT(tot)+' Ar d\'acompte(s) de '+c.n+' réglé(s) sur '+d.n+' · reste à régler '+MT(d.rr)+' Ar','ok');
  return tot; }
/* Commande d'origine d'une pièce (chaîne des transformations : facture ← livraison ← commande) */
function commandeAmont(d){ let x=d, g=0; while(x && x.source && g++<8){ x=docDe(x.source); if(estCommande(x)) return x; } return null; }
function marque(r){ const o=r.origine;
  if(r.acompte && o) return xb('Acompte · '+o.n,'i');
  if(o && o.type==='FACT') return xb('Règlement facture','o');
  return r.imputations && r.imputations.length ? xb('Règlement','o') : xb(r.type==='C'?'Acompte libre':'Avance libre','n'); }
/* Commande déjà transformée (partiellement ou totalement), réglée ou annulée : plus d'acompte possible */
const cmdTransformee = d => !!d && ((d.liens||[]).length>0 || [3,4,5,6,7].includes(d.e));
const acomptePossible = d => estCommande(d) && !cmdTransformee(d) && can('REGLEMENT_GESTION') && netAPayer(d)>0;
W.rgAcompte = n => { const d=docDe(n); if(!estCommande(d)) return;
  if(cmdTransformee(d)) return toast('Acompte impossible', n+' est déjà '+(d.e===7?'annulé':'transformé'+((d.liens||[]).length?' ('+d.liens.join(', ')+')':''))+' : l\'acompte se règle sur la facture','err');
  const ty=DB.achats.includes(d)?'F':'C', net=netAPayer(d);
  if(net<=0) return toast('Rien à verser','Le net à payer de '+n+' est nul : la commande est entièrement couverte par ses acomptes','warn');
  /* Tiers de la commande : code, à défaut retrouvé par son nom */
  let tc = d.tc || ((tiersListe(ty).find(t=>t.n===d.t || (d.clientId && t.c===d.clientId))||{}).c) || '';
  /* Données de démonstration : client de la commande absent du référentiel Tiers → repris de la commande */
  if(!tc && d.t && ty==='C'){ X.clPlus=X.clPlus||[]; tc=d.clientId||('CLI-'+String(d.n).replace(/\D/g,'').slice(-6));
    if(!X.clPlus.some(t=>t.c===tc)) X.clPlus.push({c:tc, n:d.t, t:'C'}); d.tc=tc; }
  if(!tc) return toast('Tiers introuvable','La commande '+n+' n\'a pas de '+(ty==='C'?'client':'fournisseur')+' référencé','err');
  nouvelleSaisie(ty, tc, null, true); const S_=X.rgS; S_.acompteDe=d.n; S_.verrou=true; S_.factures=[]; chargerEcheances();
  /* Montant proposé : la première échéance ouverte de la commande (ex. acompte 50 %), réparti automatiquement */
  S_.montant = 0;
  if(d.dev && d.dev!==DEVP()){ S_.dev=d.dev; S_.coursDoc=+d.cours||0; majCours(S_); if(S_.cours) S_.mtDev=arrDev(S_.montant/S_.cours, S_.dev); S_.maitre='ar'; }
  go('/reglements/saisie'); };
/* Carte B de la saisie d'un acompte : net à payer avant / après */
function acompteCarte(S_, d){ const L=acomptesDe(d.n), deja=totalAcomptes(d.n), net=netAPayer(d), m=+S_.montant||0;
  return '<div class="card c12"><div class="ch"><h3>B. Acompte sur '+esc(LIB_CMD[d.ty]||d.tyl)+' <a href="#" onclick="event.preventDefault();go(\'/document/'+d.n+'\')" style="color:var(--accent)">'+esc(d.n)+'</a></h3>'+xb('Acompte · '+d.n,'i')+'</div>'
    +'<div style="max-width:520px">'
      +'<div class="tr"><span>Total TTC de la commande</span><b>'+MT(d.ttc)+' Ar</b></div>'
      +'<div class="tr"><span>Acomptes déjà versés'+(L.length?' <span class="mini">('+L.map(r=>esc(r.ref)).join(', ')+')</span>':'')+'</span><b>−'+MT(deja)+' Ar</b></div>'
      +'<div class="tr"><span>Net à payer avant cet acompte</span><b>'+MT(net)+' Ar</b></div>'
      +'<div class="tr" style="color:var(--accent)"><span>Cet acompte</span><b id="rg-ac-m">'+MT(m)+' Ar</b></div>'
      +'<div class="tr big"><span>Net à payer après l\'acompte</span><b id="rg-ac-net"'+(m>net+0.5?' style="color:var(--danger)"':'')+'>'+MT(net-m)+' Ar</b></div>'
    +'</div></div>'; }

/* Pièces : bouton « Acompte » sur les commandes, net à payer au pied, carte des règlements et acomptes */
function carteReglementsDoc(d){
  const cmd = estCommande(d), achat=DB.achats.includes(d);
  let L;
  if(cmd) L = acomptesDe(d.n).map(r=>({r:r, aff:0}));
  else { const lies = DB.reglements.filter(r=>r.etat!=='Annulé' && (r.imputations||[]).some(x=>x.facture===d.n))
      .map(r=>({r:r, aff:(r.imputations||[]).filter(x=>x.facture===d.n).reduce((s,x)=>s+(+x.montant||0),0)}));
    const c = commandeAmont(d);   /* acomptes de la commande d'origine pas encore affectés à cette facture */
    if(c) acomptesDe(c.n).forEach(r=>{ if(!lies.some(x=>x.r===r)) lies.push({r:r, aff:0}); });
    L = lies; }
  if(!cmd && !L.length) return '';
  const lignes = L.map(x=>{ const r=x.r, reste=Math.max(0,Math.round((+r.montant||0)-(+r.impute||0)));
    return ['<a href="#" onclick="event.preventDefault();rgVoir(\''+r.ref+'\')" style="color:var(--accent)"><b>'+esc(r.ref)+'</b></a>', esc(r.date), marque({acompte:r.acompte, origine:r.origine, imputations:r.imputations, type:r.type}),
      esc(r.mode), MT(r.montant), cmd?'<span class="mini">'+((d.ech||[]).some(l=>l.acompte===r.ref)?'Échéance du '+esc(r.date)+' · '+MT(r.montant):'—')+'</span>':(x.aff?'<b>'+MT(x.aff)+'</b>':'0'), reste?'<span style="color:var(--warn);font-weight:600">'+MT(reste)+'</span>':'0',
      !cmd && reste>0 && can('REGLEMENT_GESTION') ? xbtn('Affecter','rgReliquat(\''+r.ref+'\')','s',1) : '']; });
  const tot = L.reduce((s,x)=>s+(+x.r.montant||0),0);
  return '<div class="card c12 pad0" id="doc-reglements" style="margin-top:16px"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>'+(cmd?(achat?'Avances fournisseur':'Acomptes')+' sur la commande':'Règlements et acomptes')+'</h3>'
      +(cmd ? '<span class="mini">Net à payer : <b>'+MT(netAPayer(d))+' Ar</b></span>'+(acomptePossible(d)?'<div style="margin-left:auto">'+xbtn(achat?'Verser une avance':'Verser un acompte','rgAcompte(\''+d.n+'\')','p',1)+'</div>':'') : '')+'</div>'
    +(L.length ? xtable(['N°','Date','Origine','Mode','>Montant',cmd?'Échéance créée':'>Affecté à ce document','>Disponible',''], lignes,
        '<span>'+L.length+' pièce(s) · total '+MT(tot)+' Ar'+(cmd?' · net à payer '+MT(netAPayer(d))+' Ar':'')+'</span>')
      : '<div style="padding:0 16px 16px">'+xnote('Aucun '+(achat?'avance':'acompte')+' versé sur cette commande.'+(cmdTransformee(d)?' Commande déjà transformée : '+(achat?'avance':'acompte')+' impossible.':''),'i')+'</div>')
    +'</div>'; }
/* ── Pied des documents : Total TTC → Acompte (s'il y en a) → Net à payer ; factures : Réglé (hors acompte) → Reste à régler ──
   Commande : acomptes versés sur la commande. Facture : acomptes imputés (brouillon : acomptes de la commande d'origine à imputer). */
function piedValeurs(d){ const ttc=d.n==='FV-2026-000142'?1659600:(+d.ttc||0), fac=['FV','FA'].includes(d.ty);   /* facture détaillée de démonstration : total de son écran */
  let ac=0, acImp=0;
  if(estCommande(d)) ac=totalAcomptes(d.n);
  else if(fac){ acImp=DB.reglements.filter(r=>r.acompte && r.etat!=='Annulé').reduce((s,r)=>s+(r.imputations||[]).filter(x=>x.facture===d.n).reduce((a,x)=>a+(+x.montant||0),0),0);
    ac=acImp;
    if(d.e===1){ const c=commandeAmont(d); if(c) ac+=acomptesDe(c.n).reduce((s,r)=>s+Math.max(0,(+r.montant||0)-(+r.impute||0)),0); }
    ac=Math.min(ac, ttc); }
  const net=Math.max(0, Math.round(ttc-ac));
  return {ac:Math.round(ac), net:net, fac:fac, regle:fac?Math.max(0,Math.round(ttc-(+d.rr||0)-acImp)):0, reste:fac?(d.e===1?net:Math.max(0,Math.round(+d.rr||0))):0}; }
const fmtDoc = (d, v) => d.dev ? MD(v/(+d.cours||1), d.dev)+' '+SG(d.dev) : MT(v)+' Ar';
const fmtDocN = (d, v) => d.dev ? MD(v/(+d.cours||1), d.dev) : MT(v);
function piedNet(h, d){ const P=piedValeurs(d);
  h = h.replace(/(<div class="tr big"><span>Total TTC<\/span><b[^>]*>[^<]*<\/b><\/div>)/, '$1'
    +'<div class="tr" id="doc-tot-ac-l" style="color:var(--accent);margin-top:8px'+(P.ac?'':';display:none')+'"><span>Acompte</span><b id="doc-tot-ac">−'+fmtDoc(d,P.ac)+'</b></div>'
    +'<div class="tr" style="font-weight:700;border-top:1px solid var(--line);margin-top:6px;padding-top:6px"><span>Net à payer</span><b id="doc-tot-net">'+fmtDoc(d,P.net)+'</b></div>');
  if(P.fac){
    h = h.replace(/(<b id="(?:dv|ac)-tot-reg">)[^<]*(<\/b>)/, '$1'+fmtDocN(d,P.regle)+'$2')
         .replace(/(<span>Réglé<\/span><b>)[^<]*(<\/b>)/, '$1'+fmtDocN(d,P.regle)+'$2')
         .replace(/(<b id="(?:dv|ac)-tot-rr">)[^<]*(<\/b>)/, '$1'+fmtDoc(d,P.reste)+'$2')
         .replace(/(<span>Reste à régler<\/span><b>)[^<]*(<\/b>)/, '$1'+fmtDoc(d,P.reste)+'$2'); }
  return h; }
/* Saisie des lignes : le pied est recalculé sans redessiner l'écran → Acompte / Net à payer / Reste mis à jour */
function majPiedNet(){ if(!/^\/document\//.test(S.route||'')) return; const net=document.getElementById('doc-tot-net'); if(!net) return;
  const d=docCourant(); if(!d) return; const P=piedValeurs(d);
  const set=(id,v)=>{ const e=document.getElementById(id); if(e && e.textContent!==v) e.textContent=v; };
  set('doc-tot-net', fmtDoc(d,P.net)); set('doc-tot-ac', '−'+fmtDoc(d,P.ac));
  const l=document.getElementById('doc-tot-ac-l'); if(l){ const v=P.ac?'':'none'; if(l.style.display!==v) l.style.display=v; }
  if(P.fac){ set('dv-tot-rr', fmtDoc(d,P.reste)); set('ac-tot-rr', fmtDoc(d,P.reste)); set('dv-tot-reg', fmtDocN(d,P.regle)); set('ac-tot-reg', fmtDocN(d,P.regle)); } }
{ const pg=document.getElementById('pg'); let att=false;
  if(pg && typeof MutationObserver!=='undefined') new MutationObserver(()=>{ if(att) return; att=true; requestAnimationFrame(()=>{ att=false; majPiedNet(); }); })
    .observe(pg, {subtree:true, childList:true, characterData:true}); }
/* ── Échéancier d'une commande avec acomptes (Paramétrage › échéances des documents) ──
   Les échéances « acompte » sont figées ; les autres restent modifiables (date, montant, mode, part, suppression),
   on peut ajouter une échéance ou un autre acompte. Les modèles s'appliquent au Net à payer et conservent les acomptes. */
const echCache = () => { const d=docCourant(); return X.echDoc && X.echDoc.n===d.n && X.echDoc.L ? X.echDoc.L : (d.ech||[]); };
const echFigee = i => { const l=echCache()[i]; if(l && l.acompte){ toast('Échéance d\'acompte','Créée par l\'acompte '+l.acompte+' : non modifiable (annulez l\'acompte pour la retirer)','warn'); return true; } return false; };
['echSet','echDate','echSupp'].forEach(f=>{ const o=W[f]; if(typeof o!=='function') return; W[f]=function(i){ if(echFigee(i)) return render(); return o.apply(this,arguments); }; });
{ const o=W.echModele; if(typeof o==='function') W.echModele=function(k){
    const d=docCourant(), AC=echCache().filter(l=>l.acompte).map(l=>Object.assign({},l));
    o.apply(this,arguments); if(!AC.length || !X.echDoc || !X.echDoc.L) return;
    /* modèle appliqué au Net à payer : montants du modèle réduits au prorata, acomptes conservés */
    const k2=d.dev?(+d.cours||1):1, r2=v=>d.dev?Math.round(v*100)/100:Math.round(v), T=ttcDocD(d), net=r2(T-AC.reduce((s,l)=>s+(+l.m||0),0));
    const L=X.echDoc.L, sb=L.reduce((s,l)=>s+(+l.m||0),0)||1; let cum=0;
    L.forEach((l,i)=>{ delete l.p; l.m = i===L.length-1 ? r2(net-cum) : r2(net*(+l.m||0)/sb); cum=r2(cum+l.m); });
    X.echDoc.L = AC.concat(L).sort((a,b)=>dmj(a.d)-dmj(b.d) || (a.acompte?-1:b.acompte?1:0)); render(); }; }
{ const o=W.echOk; if(typeof o==='function') W.echOk=function(){ const r=o.apply(this,arguments); const d=docCourant();
    /* échéancier enregistré : les parts de base suivent les montants saisis (prochain acompte) */
    if(d && Array.isArray(d.ech)) d.ech.forEach(l=>{ if(!l.acompte){ delete l.pb; delete l.p; } });
    return r; }; }
/* Validation d'une facture de vente ou d'achat : imputation automatique des acomptes de la commande d'origine */
['docvValider','achatValider'].forEach(f=>{ const o=W[f]; if(typeof o!=='function') return;
  W[f]=function(n){ const r=o.apply(this,arguments); const d=docDe(n); if(d && appliquerAcomptesFacture(d)) render(); return r; }; });
{ const D=SCR['/document'];
  if(D){ const r0=D.r; D.r=function(){ const d0=docCourant(); appliquerAcomptesFacture(d0, true);   /* factures validées avant l'acompte */      let h=r0.apply(this,arguments); const d=docCourant(); if(!d || typeof h!=='string') return h;
      h = piedNet(h, d);
      if(estCommande(d) || ['FV','FA'].includes(d.ty)) h += carteReglementsDoc(d);
      return h; };
    const a0=D.acts; D.acts=function(){ let h=typeof a0==='function'?a0.apply(this,arguments):(a0||''); const d=docCourant();
      if(acomptePossible(d) && h.indexOf('rgAcompte(')<0)
        h += '<button class="b b-p" onclick="rgAcompte(\''+d.n+'\')">'+(DB.achats.includes(d)?'Avance':'Acompte')+'</button>';
      return h; }; } }

/* Bouton « Régler » des pièces (vente et achat) : ouvre la saisie du règlement */
const actsOrig = W.actsDocument;
if(actsOrig) W.actsDocument = function(d){
  return String(actsOrig.apply(this, arguments)).replace(/modal\(\\?'reglement\\?',\s*\\?'([^'\\]+)\\?'\)/g, "rgDepuisFacture('$1')"); };
})();
