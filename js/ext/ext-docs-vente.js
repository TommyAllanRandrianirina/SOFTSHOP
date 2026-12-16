/* ══════════════════════════════════════════════════════════════════
   DOCUMENTS DE VENTE — CRÉATION DIRECTE EN BROUILLON
   Devis (DV), Commande client (BCV), Bon de livraison (BLV), Facture (FV).
   • « Nouveau » crée la pièce en brouillon et ouvre directement son écran de saisie.
   • En-tête de toute pièce de vente : grille tarifaire (fiche client, modifiable dans la pièce)
     et catégorie comptable du client (fiche client).
   • Prix des lignes : grille tarifaire du client, sinon tarification standard (prixVenteClient).
   • Taxe des lignes : code taxe de la catégorie comptable du client, sinon taux de l'article.
   Chargé après les autres modules qui enrichissent /document (lieux, échéances, historique).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const TYPES = {
  DV: {l:'Devis',            liste:'/ventes/devis'},
  BCV:{l:'Commande client',  liste:'/ventes/commandes'},
  BLV:{l:'Bon de livraison', liste:'/ventes/bons-livraison'},
  FV: {l:'Facture',          liste:'/ventes/factures'},
  FRV:{l:'Facture de retour',liste:'/ventes/retours'},
  AV: {l:'Facture d\'avoir', liste:'/ventes/avoirs'}
};
const AUJ = '14/08/2026';
LISTE_TYPE.BCV = ['Ventes','Commandes clients'];

/* ── Commandes de démonstration (ext-ventes-plus) reprises au format des pièces ── */
const ETAT = {'En cours':[2,'Validé'],'Livrée partiellement':[3,'Partiellement transformé'],'Livrée':[4,'Transformé'],'Annulée':[7,'Annulé']};
DB.docs.forEach(d=>{
  if(d.type!=='CMD' || d.n) return;
  const p = String(d.date||'').split('-'), e = ETAT[d.etat]||[2,'Validé'];
  Object.assign(d,{n:'BCV-2026-00'+String(d.ref).slice(-4), ty:'BCV', tyl:'Commande client', d:p.length===3?p[2]+'/'+p[1]+'/'+p[0]:AUJ,
    ec:'', t:d.client, tc:'', dep:'DEP-VENTE', rr:0, e:e[0], el:e[1], rel:0, cr:'T. Randria', site:d.site});   /* l'état porte la livraison partielle */
});

/* ── Catégories comptables de démonstration sur quelques fiches clients ── */
[['CLI-000142','Vente grossiste'],['CLI-000087','Vente épicerie'],['CLI-000311','Vente épicerie']].forEach(x=>{
  const e=(X.tx||{})[x[0]]; if(e && !e.catCpt) e.catCpt=x[1]; });

/* ── Client, grille tarifaire, catégorie comptable ── */
const CATS = () => typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES : [];
const TAXES = () => typeof CAT_TAXES!=='undefined' ? CAT_TAXES : [];
const clientDe = d => d.tc ? DB.tiers.find(t=>t.c===d.tc) : (d.t ? CLIENTS().find(c=>c.n===d.t) : null);
const catCptDe = t => { const e = t && (X.tx||{})[t.c]; return (e && e.catCpt) || ''; };
/* Valeurs par défaut = fiche du client ; la pièce peut en choisir d'autres (d.gr = code de grille, d.catCpt = libellé).
   d.gr === '' : tarification standard. */
const grDefaut  = d => { const t=clientDe(d), g=t&&grilleClient(t.n); return g ? g.code : ''; };
const cptDefaut = d => catCptDe(clientDe(d));
const grCode    = d => d.gr!=null ? d.gr : grDefaut(d);
const cptLib    = d => d.catCpt!=null ? d.catCpt : cptDefaut(d);
const grilleDoc = d => { const c=grCode(d); return c ? (X.grillesDef||[]).find(g=>g.code===c && g.code!=='STANDARD') || null : null; };
/* Prix d'un article dans la pièce : grille choisie, sinon tarification standard */
const prixDoc = (d,r) => { const a=artDe(r), g=grilleDoc(d), l=g && (g.prix||[]).find(x=>x.r===r);
  return l ? {prix:l.val, src:'grille', grille:g.libelle} : {prix:a.pv, src:'standard', grille:g?g.libelle:null}; };
const taxeClient = d => { const lib=cptLib(d); if(!lib) return null;
  const c = CATS().find(x=>x.lib===lib), tx = c && TAXES().find(x=>x.id===c.codeTaxe); return {lib:lib, c:c, tx:tx||null}; };
const tauxLib = tx => tx.typeTaux==='Quantite' ? '+ '+F(tx.taux)+' Ar / unité' : String(tx.taux).replace('.',',')+' %';

/* ── Devise de saisie de la pièce ──
   d.dev : code devise ('' = devise de tenue, l'ariary) ; d.cours : 1 unité de devise = d.cours Ar.
   Lignes, pied et échéances sont saisis dans la devise de la pièce ; d.ht, d.tva, d.ttc et d.rr restent
   en Ar (listes, encours, règlements) ; d.htD, d.tvaD, d.ttcD portent les montants en devise. */
/* Référentiel : Comptabilité › Devises (ext-devises.js) — devise de tenue, devises actives, cours par date */
const PRINC = () => typeof devPrincipale==='function' ? devPrincipale() : {code:'MGA', signe:'Ar', dec:0, lib:'Ariary'};
const BASE = () => PRINC().signe || PRINC().code;                /* signe de la devise de tenue (Ar) */
const DEVISES = () => typeof devisesSaisie==='function' ? devisesSaisie().map(x=>x.code) : (X.dev ? Object.keys(X.dev) : []);
const coursDe = d => d && d.dev ? (+d.cours||1) : 1;
const symb = d => d && d.dev ? (typeof signeDevise==='function' ? signeDevise(d.dev) : d.dev) : BASE();   /* signe de la devise de la pièce (€, $…) */
const decD = d => d && d.dev ? (typeof decDevise==='function' ? decDevise(d.dev) : 2) : 0;
const rndD = (d,v) => { const p=Math.pow(10,decD(d)); return Math.round(v*p)/p; };
const FM = (d,v) => d && d.dev ? new Intl.NumberFormat('fr-FR',{minimumFractionDigits:decD(d),maximumFractionDigits:decD(d)}).format(v||0) : F(v||0);
/* Cours proposé : celui saisi à la date du document pour la devise ; à défaut le cours antérieur le plus proche ;
   0 si aucun : la pièce reste en brouillon (validation refusée) tant qu'un cours n'est pas enregistré ou saisi */
const coursInfo = (code, date) => typeof coursDevise==='function' ? coursDevise(code, date) : null;
const coursPropose = (code, date) => { const c=coursInfo(code, date); return c ? c.cours : 0; };
const sansCours = d => !!(d && d.dev && !(+d.cours>0));
const msgSansCours = d => 'Aucun cours '+d.dev+' au '+d.d+' ni avant cette date : enregistrez-le dans Comptabilité › Devises et cours, ou saisissez le cours dans l\'en-tête';
const enDevise = (d,ar) => !(d && d.dev) ? ar : sansCours(d) ? 0 : rndD(d, ar/coursDe(d));   /* prix du tarif (tenue) → devise */
/* Devises proposées : devise de tenue et devises actives ; celle de la pièce reste affichée si elle a été désactivée */
const optsDevise = d => { const P=PRINC(), lib=c=>c+' ('+(typeof signeDevise==='function'?signeDevise(c):c)+')', L=DEVISES();
  return [['', P.code+' ('+BASE()+') — devise de tenue']].concat(L.map(c=>[c, lib(c)]), d.dev && L.indexOf(d.dev)<0 ? [[d.dev, lib(d.dev)+' — inactive']] : []); };
const coursTxt = d => !d.dev ? '1' : sansCours(d) ? '' : FQ(coursDe(d));
/* Origine du cours, affichée à côté du champ ; pièce validée : date du cours figé (d.coursDate) */
const hintCours = (d, modif) => { if(!d.dev) return 'Devise de tenue';
  if(!modif) return d.coursManuel ? 'Cours saisi manuellement' : d.coursDate ? 'Cours du '+esc(d.coursDate) : '';
  const ci = coursInfo(d.dev, d.d);
  return d.coursManuel ? '<span style="color:var(--warn);font-weight:600">Cours modifié pour cette pièce</span> · '+(ci ? 'cours du '+esc(ci.date)+' : '+FQ(ci.cours) : 'aucun cours enregistré à cette date ni avant')
    : !ci ? '<span style="color:var(--danger);font-weight:600">Aucun cours '+esc(d.dev)+' au '+esc(d.d)+' ni avant</span> · Comptabilité › Devises et cours'
    : 'Cours du '+esc(ci.date)+(ci.exact ? '' : ' (aucun cours au '+esc(d.d)+')'); };
/* Champs « Devise » et « Cours » de l'en-tête ; fnDev / fnCours : gestionnaires globaux (vente ou achat) */
const champsDevise = (d, modif, fnDev, fnCours) => {
  return '<div class="frow fr2"><div class="f"><label>Devise de saisie</label>'
    +(modif ? xsel(optsDevise(d), d.dev||'', fnDev+'(\''+d.n+'\',this.value)') : '<input value="'+esc(d.dev||PRINC().code+' ('+BASE()+')')+'" readonly>')
    +'<span class="hint">Prix, montants, totaux et échéances saisis dans cette devise</span></div>'
    +'<div class="f"><label>Cours'+(d.dev?' (1 '+esc(d.dev)+' = … '+esc(BASE())+')':'')+'</label>'
    +(d.dev ? '<input class="num" value="'+coursTxt(d)+'" placeholder="Cours à saisir"'+(modif?' onchange="'+fnCours+'(\''+d.n+'\',this.value)"':' readonly')+'>'
      +'<span class="mini">'+hintCours(d, modif)+'</span>'   /* toujours visible (les .hint sont masqués par components.css) */
      : '<input value="1 (devise de tenue)" readonly>')+'</div></div>'; };
/* ── Champ date de l'en-tête : même principe que les dates d'échéance ──
   calendrier ou saisie directe (champ date du navigateur) ; pendant la frappe la valeur est enregistrée sans
   redessiner l'écran ; à la sortie du champ, finFn (ex. cours à la date du document) est appelée.
   Pièce validée : affichage en lecture seule. */
const isoDe = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m ? m[3]+'-'+m[2]+'-'+m[1] : ''; };
const champDate = (d, k, modif, setFn, finFn) => !modif ? '<input value="'+esc(d[k]||'—')+'" readonly>'
  : '<input type="date" value="'+isoDe(d[k])+'" min="'+((k==='d' && VALIDITE.min())||'2000-01-01')+'" max="9999-12-31" title="Saisissez la date ou choisissez-la dans le calendrier"'
    +' onchange="dvDateSet(\''+setFn+'\',\''+d.n+'\',\''+k+'\',this.value,\''+(finFn||'')+'\')" onblur="dvDateSet(\''+setFn+'\',\''+d.n+'\',\''+k+'\',this.value,\''+(finFn||'')+'\',1)">';
/* Pendant la frappe, chaque date complète déclenche « change » (02/08/2026 dès le premier chiffre du jour…) :
   la valeur est enregistrée sans redessiner l'écran et finFn est mise en attente. Elle s'exécute à la sortie
   du champ (blur) ou quand le focus passe sur un autre champ — dans le champ date, Tab passe d'abord sur le
   bouton calendrier, sans sortie du champ. Les validations appliquent aussi le cours à la date (voir docvValider). */
let datePend = null;
W.dvDateSet = (setFn, n, k, v, finFn, sortie) => { const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||''), ok = m && +m[1]>=2000;
  if(typeof W[setFn]==='function') W[setFn](n, k, m ? m[3]+'/'+m[2]+'/'+m[1] : '');
  if(!finFn) return;
  if(sortie){ datePend=null; if(ok && typeof W[finFn]==='function') W[finFn](n); return; }
  datePend = ok ? {f:finFn, n:n, el:document.activeElement} : null; };
document.addEventListener('focusin', e => { const p=datePend; if(!p || e.target===p.el) return;
  if(e.target && e.target.tagName==='BUTTON') return;    /* un clic sur un bouton ne doit pas être perdu par un rendu */
  datePend=null; if(typeof W[p.f]==='function') W[p.f](p.n); });
const dateOk = s => /^\d{2}\/\d{2}\/\d{4}$/.test(String(s||''));
/* Cours appliqué à la pièce : lignes du tarif reconverties ; un prix saisi reste en devise, sauf prix en attente de conversion
   (l.puTenue, en devise de tenue : changement de devise, conservé tant que la pièce n'a pas de cours) */
function appliquerCours(d, c, reprix){ const ci = d.dev ? coursInfo(d.dev, d.d) : null;
  d.cours = c; d.coursPour = d.d; d.coursDate = ci ? ci.date : '';   /* coursPour : date de la pièce ; coursDate : date du cours proposé */
  d.lignes.forEach(l=>{ if(l.puTenue==null) return; if(c>0){ l.pu = rndD(d, l.puTenue/c); delete l.puTenue; } else l.pu = 0; });
  reprix(d); }
/* Cours saisi (en-tête, Informations générales, import Excel) : manuel s'il diffère du cours de la date */
const fixerCours = (d, c, reprix) => { d.coursManuel = c!==coursPropose(d.dev, d.d); appliquerCours(d, c, reprix); };
/* Brouillon : cours de la date du document. Une saisie manuelle est conservée tant que la date et la devise ne changent pas */
const coursALaDate = (d, reprix) => { if(!d.dev || (d.coursManuel && d.coursPour===d.d)) return false;
  const ci=coursInfo(d.dev, d.d), c=ci?ci.cours:0;
  if(!d.coursManuel && c===+d.cours && d.coursPour===d.d && d.coursDate===(ci?ci.date:'')) return false;
  d.coursManuel = false; appliquerCours(d, c, reprix); return true; };
/* Cours ou devise modifiés au paramétrage : pièces en brouillon de la liste L recalculées (N° rendus) ; pièces validées : cours figé */
const majBrouillons = (L, code, tout, reprix, calc) => L.filter(d=>d.e===1 && d.dev===code && Array.isArray(d.lignes)).filter(d=>{
  const ch=coursALaDate(d, reprix); if(!ch && !tout) return false; if(!ch) reprix(d); calc(d); return true; }).map(d=>d.n);
/* Messages communs aux ventes et aux achats */
const toastDevise = d => sansCours(d) ? toast('Cours manquant', msgSansCours(d),'warn')
  : toast('Devise de saisie', d.dev ? d.dev+' · cours '+FQ(coursDe(d))+' Ar'+(d.coursDate?' du '+d.coursDate:'')+' · prix des lignes convertis' : PRINC().lib+' (devise de tenue)','ok');
const toastDateCours = d => sansCours(d) ? toast('Cours manquant', msgSansCours(d),'warn')
  : toast('Cours à la date du document', '1 '+d.dev+' = '+FQ(d.cours)+' '+BASE()+' · cours du '+d.coursDate,'ok');
/* Cours saisi dans l'en-tête : contrôlé, tracé s'il est modifié */
const saisirCours = (d, v, reprix) => { const c=xnum(v);
  if(!(c>0)){ toast('Cours invalide','Saisissez un cours supérieur à 0','err'); render(); return false; }
  fixerCours(d, c, reprix); if(d.coursManuel && W.devTracer) devTracer(d.dev, coursPropose(d.dev, d.d), c, 'Modification manuelle sur '+d.n); return true; };
/* Bloc « Contre-valeur en Ar » du pied (pièce en devise) */
const contreValeur = (d, pre) => !d.dev ? '' :
  '<div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--line)">'
  +'<div class="tr mini"><span>Contre-valeur en '+BASE()+' · '+(sansCours(d)?'cours manquant':'cours '+FQ(coursDe(d)))+'</span><b></b></div>'
  +'<div class="tr"><span>Total HT</span><b id="'+pre+'-ar-ht">'+F(d.ht)+' '+BASE()+'</b></div>'
  +'<div class="tr"><span>Taxes</span><b id="'+pre+'-ar-tva">'+F(d.tva)+' '+BASE()+'</b></div>'
  +'<div class="tr"><span>Total TTC</span><b id="'+pre+'-ar-ttc">'+F(d.ttc)+' '+BASE()+'</b></div></div>';
const majContreValeur = (d, pre) => { const put=(id,v)=>{ const e=document.getElementById(id); if(e) e.textContent=v; };
  put(pre+'-ar-ht', F(d.ht)+' '+BASE()); put(pre+'-ar-tva', F(d.tva)+' '+BASE()); put(pre+'-ar-ttc', F(d.ttc)+' '+BASE()); };
/* Changement de devise : lignes du tarif repassées au nouveau cours, prix saisis convertis ; échéancier remis à zéro */
function changerDevise(d, code, reprix){
  const k0 = sansCours(d) ? 0 : coursDe(d);
  d.lignes.forEach(l=>{ if(!l.manuel || l.puTenue!=null) return; if(k0) l.puTenue = l.pu*k0; else l.manuel = false; });   /* prix saisi sans cours : non convertible, prix proposé repris */
  d.dev = code||''; d.coursManuel = false; appliquerCours(d, d.dev ? coursPropose(d.dev, d.d) : 1, reprix);
  d.ech = null; if(X.echDoc && X.echDoc.n===d.n) X.echDoc.n='';
}

/* ── Champs affichés en saisie : paramètre par domaine (vente / achat / stock), mémorisé dans le navigateur ──
   Article, Qté et P.U. HT sont toujours affichés ; les colonnes en Ar n'existent que sur une pièce en devise.
   doms : domaines qui proposent le champ (tous par défaut) ; def:0 : masqué tant que l'utilisateur ne l'a pas coché ;
   def:[domaines] : affiché par défaut dans ces domaines seulement. */
const DOC_DOMS = ['vente','achat'];
const CHAMPS = [
  {k:'ref2',  l:'Référence secondaire (référence externe de l\'article)', def:0},
  {k:'dep',   l:'Dépôt (de la pièce)', def:0},
  {k:'emp',   l:'Emplacement (dépôt structuré, pièce qui mouvemente le stock)'},
  {k:'conso', l:'Consommateur (Paramétrage › Consommateurs)', def:0},
  {k:'svc',   l:'Service (du consommateur)', def:0},
  {k:'lot',   l:'Lot / N° de série (articles gérés par lot)', def:['stock']},
  {k:'cond',  l:'Conditionnement', doms:DOC_DOMS},
  {k:'qo',    l:'Quantité origine', doms:DOC_DOMS},
  {k:'qcde',  l:'Quantité commandée'},
  {k:'qliv',  l:'Quantité livrée', doms:DOC_DOMS},
  {k:'qfac',  l:'Quantité facturée', doms:DOC_DOMS},
  {k:'rem',   l:'Remise %', doms:DOC_DOMS},
  {k:'tx',    l:'Taxe / code taxe', doms:DOC_DOMS},
  {k:'ht',    l:'Montant HT (devise de la pièce)', doms:DOC_DOMS},
  {k:'ttc',   l:'Montant TTC (devise de la pièce)', doms:DOC_DOMS},
  {k:'puAr',  l:'P.U. HT en Ar (pièce en devise)', dev:1, doms:DOC_DOMS},
  {k:'htAr',  l:'Montant HT en Ar (pièce en devise)', dev:1, doms:DOC_DOMS},
  {k:'ttcAr', l:'Montant TTC en Ar (pièce en devise)', dev:1, doms:DOC_DOMS},
  {k:'src',   l:'Origine du prix (sous l\'article)', doms:DOC_DOMS}
];
const champsDe = dom => CHAMPS.filter(c=>!c.doms || c.doms.indexOf(dom)>=0);
const DOM_LIB = {vente:'documents de vente', achat:'documents d\'achat', stock:'documents de stock'};
const CH_CLE = 'softshop.champsSaisie';
X.champsSaisie = X.champsSaisie || (()=>{ try { return JSON.parse(localStorage.getItem(CH_CLE)||'{}')||{}; } catch(e){ return {}; } })();
const voir = (dom,k,d) => { const c=CHAMPS.find(x=>x.k===k); if(c && c.dev && (!(d && d.dev) || d.cours===0)) return false;   /* colonnes en Ar : pièce en devise avec un cours */
  const p=X.champsSaisie[dom]; return !p || p[k]==null ? !c || (Array.isArray(c.def) ? c.def.indexOf(dom)>=0 : c.def!==0) : p[k]!==false; };
const sauverChamps = () => { try { localStorage.setItem(CH_CLE, JSON.stringify(X.champsSaisie)); } catch(e){} };
MODALS['champs-saisie'] = dom => ({s:'s', t:'Champs affichés en saisie · '+DOM_LIB[dom], b:
  '<div class="mini" style="margin-bottom:10px">'+(dom==='stock'?'Article, Quantité et Coût unitaire restent toujours affichés.'
    :'Article, Qté et P.U. HT restent toujours affichés. Les colonnes en Ar n\'apparaissent que sur une pièce saisie en devise.')+'</div>'
  +champsDe(dom).map(c=>'<label style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line);cursor:pointer"><input type="checkbox" data-ch="'+c.k+'"'+(voir(dom,c.k,{dev:1})?' checked':'')+'> <span>'+esc(c.l)+'</span></label>').join(''),
  f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp"><button class="b b-s" onclick="champsTous(\''+dom+'\')">Tout afficher</button><button class="b b-p" onclick="champsOk(\''+dom+'\')">Enregistrer</button></div>'});
W.champsOk = dom => { const p={}; document.querySelectorAll('#overlay [data-ch]').forEach(c=>{ p[c.dataset.ch]=c.checked; });
  X.champsSaisie[dom]=p; sauverChamps(); closeModal(); render(); toast('Champs affichés','Paramètre enregistré pour les '+DOM_LIB[dom],'ok'); };
/* « Tout afficher » : chaque champ du domaine coché (les champs masqués par défaut compris) */
W.champsTous = dom => { const p={}; champsDe(dom).forEach(c=>{ p[c.k]=true; }); X.champsSaisie[dom]=p; sauverChamps(); closeModal(); render(); toast('Champs affichés','Tous les champs sont affichés','ok'); };
/* Référence secondaire de l'article (fiche article › Identification, ART_EXT[réf].ref2) */
const ref2De = r => ((typeof ART_EXT!=='undefined' && ART_EXT[r]) || {}).ref2 || '';
const btnChamps = dom => '<button class="b b-s b-sm" style="margin-left:auto" onclick="modal(\'champs-saisie\',\''+dom+'\')" title="Afficher ou masquer des champs de saisie">⚙ Champs affichés</button>';
const MD = (d,v) => FM(d,v)+(d.dev?' '+symb(d):'');   /* montant en devise avec son signe */
/* ── Champs Dépôt, Consommateur et Service des lignes (vente, achat, stock) ──
   Dépôt : celui de la pièce (lecture seule). Consommateur : choisi par ligne parmi les consommateurs actifs ;
   Service : repris de sa fiche (Paramétrage › Services), lecture seule. Données : ligne {conso}. */
const consoSvc = n => n && W.collabInfo ? collabInfo(n).svc : '';
const consoLabel = n => W.collabLibelle ? collabLibelle(n)||'—' : n||'—';
const consoSel = (id, val, on) => '<select'+(id?' id="'+id+'"':'')+' onchange="'+on+'"><option value="">—</option>'
  +(W.collabs ? collabs(null) : []).map(c=>'<option value="'+esc(c.n)+'"'+(c.n===val?' selected':'')+'>'+esc(consoLabel(c.n))+'</option>').join('')
  +(val && W.collabs && !collabs(null).some(c=>c.n===val) ? '<option selected value="'+esc(val)+'">'+esc(consoLabel(val))+'</option>' : '')+'</select>';
/* consommateur choisi dans la ligne de saisie (pre : préfixe de la ligne, ex. dv, ac, sd) */
const consoLigne = (l, pre) => { const e=document.getElementById(pre+'-add-co'); if(e) l.conso = e.value; return l; };
W.dvSaisieConso = (pre, v) => { const e=document.getElementById(pre+'-add-svc'); if(e) e.value = consoSvc(v)||'—'; };
W.dvLigneConso = (n, i, v) => { const d=DB.docs.concat(DB.achats).find(x=>x.n===n), l=d&&d.lignes[i]; if(!l || d.e!==1) return; l.conso = v; render(); };
/* ── Reliquat : quantités des lignes, à côté de « Qté » (achats et ventes) ──
   « Quantité origine » (toutes les pièces) : la Qté saisie sur la pièce ouverte, reprise ligne par ligne. Sur une demande,
   un devis ou une commande (RELIQ) transformée partiellement, elle garde la quantité initiale (l.qo, fixée à la 1re
   transformation) et la « Qté » devient le reliquat. Ailleurs (pièce qui mouvemente le stock ou facture), la Qté ne change pas.
   Quantités reprises de la pièce antérieure à la transformation (l.qref) : « Quantité commandée » (depuis BC / BCV),
   « Quantité livrée » (depuis BRC / BLV), « Quantité facturée » (depuis FA / FV). Saisie directe : « — ». */
const QORIG = ['DA','BC','BRC','FA','BRF','DV','BCV','BLV','FV','FRV','AV'];
const RELIQ = ['DA','BC','DV','BCV'];
const QREF_K = {BC:'qcde', BCV:'qcde', BRC:'qliv', BLV:'qliv', FA:'qfac', FV:'qfac'};   /* type de la pièce antérieure → colonne */
const QREF_DEF = {BRC:'BC', BLV:'BCV', FA:'BRC', FV:'BLV', BRF:'FA', FRV:'FV', AV:'FV'};   /* pièce antérieure attendue */
const QREF_LIB = {qcde:'Quantité commandée', qliv:'Quantité livrée', qfac:'Quantité facturée'};
const qOrig = (d,l) => l.qo!=null && d.trq ? l.qo : l.q;
/* Colonne de quantité reprise : d'après la pièce antérieure réelle (ex. facture faite depuis la commande : commandée), sinon attendue */
const qRefK = d => { if(!QREF_DEF[d.ty]) return null; const s=d.source && DB.docs.concat(DB.achats).find(x=>x.n===d.source);
  return QREF_K[s && QREF_K[s.ty] && s.ty!==d.ty ? s.ty : QREF_DEF[d.ty]]; };
const qRef = (d,l) => l.qref!=null ? l.qref : null;
/* Quantité de référence r et repère d'écart avec la quantité q (largeur fixe : repères alignés d'une ligne à l'autre) ;
   repris par les entrées de stock (« Quantité commandée », ext-stock-docs.js) */
const qEcart = (r,q) => (r==null ? '<span class="mini">—</span>' : FQ(r))
  +'<span style="display:inline-block;width:16px;text-align:center;color:var(--warn)"'+(r!=null && Math.abs(r-(+q||0))>1e-9?' title="Écart : '+FQ(q)+' sur la pièce pour '+FQ(r)+' en référence">◐':'>')+'</span>';
const qCell = (r,q) => '<td class="n" style="white-space:nowrap">'+qEcart(r,q)+'</td>';
/* Tableau des lignes : P.U., montants HT et TTC en devise (signe) puis en Ar, colonnes selon le paramètre.
   o : {dom, pre, modif, edit (index de la ligne en modification), fn:{q,pu,rem,edit,del}, ttc:(d,l)=>TTC signé en devise, tx:(d,l)=>code taxe, src:l=>html, vide} */
function tableLignes(d, o){
  const v = k => voir(o.dom,k,d), sens=d.sens===-1?-1:1, k=coursDe(d), s=symb(d), m=o.modif, n=d.n, p=o.pre;
  /* o.empl : colonne « Emplacement » (dépôt structuré, pièce qui mouvemente le stock : LIEUX.colonne, ext-doc-lieux.js) */
  const empl = o.empl && v('emp') ? o.empl : null, rk = qRefK(d);   /* rk : colonne de quantité reprise de la pièce antérieure */
  const cols = [['#',1],['Article',1],['Réf. secondaire',v('ref2')],['Dépôt',v('dep')],[empl?empl.titre:'',!!empl],['Lot / série',v('lot')],['Consommateur',v('conso')],['Service',v('svc')],['Cond.',v('cond')],['Qté',1,1],['Quantité origine',v('qo')&&QORIG.includes(d.ty),1],[QREF_LIB[rk]||'',!!rk&&v(rk),1],['P.U. HT ('+s+')',1,1],['P.U. HT ('+BASE()+')',v('puAr'),1],
    ['Remise',v('rem'),1],['Taxe',v('tx'),1],['Total HT ('+s+')',v('ht'),1],['Total HT ('+BASE()+')',v('htAr'),1],['Total TTC ('+s+')',v('ttc'),1],['Total TTC ('+BASE()+')',v('ttcAr'),1],['',1]].filter(c=>c[1]);
  const rows = d.lignes.map((l,i)=>{ const a=artDe(l.a), ht=htL(l)*sens, ttc=o.ttc(d,l);
    const remTxt = +l.rem ? String(l.rem).replace('.',',') : '';
    return '<tr style="vertical-align:middle'+(o.edit===i?';background:var(--neutral-100);box-shadow:inset 3px 0 0 var(--accent)':'')+'"><td class="mini">'+(i+1)+'</td>'
      +'<td style="min-width:170px"><span class="mono">'+esc(l.a)+'</span> <span style="font-size:12.5px">'+esc(a.d)+'</span>'+(v('src')?'<div class="mini" id="'+p+'-src-'+i+'">'+o.src(l)+'</div>':'')+'</td>'
      +(v('ref2')?'<td class="mono mini">'+esc(ref2De(l.a)||'—')+'</td>':'')
      +(v('dep')?'<td class="mono mini">'+esc(d.dep||'—')+'</td>':'')
      +(empl?'<td>'+empl.cell(l,i,m)+'</td>':'')
      +(v('lot')?'<td>'+(W.lotsLigneHtml?lotsLigneHtml(d,i):'<span class="mini">—</span>')+'</td>':'')
      +(v('conso')?'<td style="min-width:150px">'+(m?consoSel('', l.conso||'', "dvLigneConso('"+n+"',"+i+",this.value)"):esc(consoLabel(l.conso)))+'</td>':'')
      +(v('svc')?'<td class="mini">'+esc(consoSvc(l.conso)||'—')+'</td>':'')
      +(v('cond')?'<td class="mini" style="white-space:nowrap">'+(l.cond?'<span title="'+esc(l.cond.tip||(l.cond.lib+' : '+FQ(l.cond.qte)+' '+uniteArt(l.a)))+'">'+esc(l.cond.lib)+'</span>':esc(uniteArt(l.a)))+'</td>':'')
      +'<td class="n">'+(m?'<input id="'+p+'-q-'+i+'" class="num" style="width:62px" value="'+FQ(l.q)+'" oninput="'+o.fn.q+'(\''+n+'\','+i+',this.value)">':'<b>'+FQ(l.q)+'</b>')+'</td>'
      +(v('qo')&&QORIG.includes(d.ty)?qCell(qOrig(d,l),l.q):'')+(rk&&v(rk)?qCell(qRef(d,l),l.q):'')
      +'<td class="n" style="white-space:nowrap">'+(m?'<input id="'+p+'-pu-'+i+'" class="num" style="width:90px" value="'+FM(d,l.pu)+'" oninput="'+o.fn.pu+'(\''+n+'\','+i+',this.value)" title="P.U. HT en '+esc(d.dev||BASE())+'">'+(d.dev?' '+s:''):MD(d,l.pu))+(l.puUA&&l.cond?'<div class="mini">/ '+esc(l.cond.ua||l.cond.lib)+'</div>':'')+'</td>'
      /* P.U. en devise de tenue : saisissable aussi (la contre-valeur en devise est recalculée) */
      +(v('puAr')?'<td class="n" style="white-space:nowrap">'+(m&&o.fn.puAr?'<input id="'+p+'-puar-'+i+'" class="num" style="width:96px" value="'+F(l.pu*k)+'" oninput="'+o.fn.puAr+'(\''+n+'\','+i+',this.value)" title="P.U. HT en '+esc(BASE())+' ; le P.U. en '+esc(d.dev||'')+' est recalculé au cours '+FQ(k)+'">':'<span class="mini" id="'+p+'-puar-'+i+'">'+F(l.pu*k)+'</span>')+'</td>':'')
      +(v('rem')?'<td class="n">'+(m?'<input id="'+p+'-rem-'+i+'" class="num" style="width:50px" value="'+remTxt+'" placeholder="0" oninput="'+o.fn.rem+'(\''+n+'\','+i+',this.value)"> %':(remTxt?remTxt+' %':'—'))+'</td>':'')
      +(v('tx')?'<td class="n">'+tauxLib(o.tx(d,l))+'</td>':'')
      +(v('ht')?'<td class="n" style="white-space:nowrap"><b id="'+p+'-ht-'+i+'">'+MD(d,ht)+'</b></td>':'')
      +(v('htAr')?'<td class="n mini" id="'+p+'-htar-'+i+'">'+F(ht*k)+'</td>':'')
      +(v('ttc')?'<td class="n" style="white-space:nowrap"><b id="'+p+'-ttc-'+i+'">'+MD(d,ttc)+'</b></td>':'')
      +(v('ttcAr')?'<td class="n mini" id="'+p+'-ttcar-'+i+'">'+F(ttc*k)+'</td>':'')
      +'<td class="act" style="white-space:nowrap">'+(m?'<button class="ra" title="Modifier la ligne" onclick="'+o.fn.edit+'(\''+n+'\','+i+')">✎</button> <button class="ra" title="Retirer la ligne" onclick="'+o.fn.del+'(\''+n+'\','+i+')">✕</button>':'')+'</td></tr>'; }).join('');
  return '<div style="overflow:auto"><style>.dv-lignes th,.dv-lignes td{padding-left:7px;padding-right:7px}.dv-lignes td input{padding-left:7px;padding-right:7px}</style><table class="dv-lignes"><thead><tr>'
    +cols.map(c=>'<th'+(c[2]?' class="r"':'')+(c[0]==='#'?' style="width:28px"':'')+'>'+c[0]+'</th>').join('')+'</tr></thead><tbody>'
    +(rows || '<tr><td colspan="'+cols.length+'" style="text-align:center;color:var(--ink-3);padding:22px">'+o.vide+'</td></tr>')
    +'</tbody></table></div>';
}
/* Mise à jour d'une ligne pendant la frappe (sans redessiner l'écran) */
function majLigneAff(d, i, o){
  const l=d.lignes[i]; if(!l) return; const p=o.pre, sens=d.sens===-1?-1:1, k=coursDe(d), ht=htL(l)*sens, ttc=o.ttc(d,l);
  const put = (id,v) => { const e=document.getElementById(id); if(e) e.textContent=v; };
  put(p+'-ht-'+i, MD(d,ht)); put(p+'-ttc-'+i, MD(d,ttc)); put(p+'-htar-'+i, F(ht*k)); put(p+'-ttcar-'+i, F(ttc*k));
  /* P.U. devise ⇄ P.U. tenue : le champ en cours de saisie n'est pas réécrit */
  const val = (id,v) => { const e=document.getElementById(id); if(!e || e===document.activeElement) return; if(e.tagName==='INPUT') e.value=v; else e.textContent=v; };
  val(p+'-puar-'+i, F(l.pu*k)); val(p+'-pu-'+i, FM(d,l.pu));
  const sc=document.getElementById(p+'-src-'+i); if(sc && o.src) sc.innerHTML=o.src(l);
}
/* Ligne de saisie : mêmes champs que le tableau, selon le paramètre.
   o : {dom, pre, arts, ar, ci, pv (aperçu calculé, quantité pv.q), le (ligne en modification), editIndex, fn:{add,art,prev,annuler}, optsCond, puTitre, remTitre, txLib, txTitre} */
function saisieLigne(d, o){
  const v = k => voir(o.dom,k,d), sens=d.sens===-1?-1:1, k=coursDe(d), s=symb(d), p=o.pre+'-add', pv=o.pv, le=o.le, n=d.n;
  const kd = 'onkeydown="if(event.key===\'Enter\'){event.preventDefault();'+o.fn.add+'(\''+n+'\');}"';
  const gris = 'background:var(--neutral-100);color:var(--neutral-600)';
  const f = (w,lab,html,tit) => '<div class="f" style="'+w+'"><label'+(tit?' title="'+esc(tit)+'"':'')+'>'+lab+'</label>'+html+'</div>';
  const ro = (id,val,tit) => '<input id="'+p+'-'+id+'" class="num" value="'+val+'" disabled style="'+gris+'"'+(tit?' title="'+esc(tit)+'"':'')+'>';
  return (o.editIndex!=null?'<div class="note note-w" style="margin:0 16px 8px"><div><b>Modification de la ligne '+(o.editIndex+1)+'</b> : changez les champs puis « Enregistrer ».</div></div>':'')
    +'<div class="dv-saisie" style="display:flex;flex-wrap:wrap;gap:6px;align-items:flex-end;padding:0 16px 10px">'
    +'<style>.dv-saisie .f{margin:0}.dv-saisie label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px}.dv-saisie input,.dv-saisie select,.dv-saisie .b{font-size:13px}.dv-saisie input,.dv-saisie select{min-width:0;width:100%;padding-left:8px;padding-right:8px}.dv-saisie .b{white-space:nowrap;padding-left:12px;padding-right:12px}</style>'
    +f('flex:1 1 200px;min-width:180px','Article','<select id="'+p+'-a" onchange="'+o.fn.art+'()">'+o.arts.map(a=>'<option value="'+esc(a.r)+'"'+(a.r===o.ar?' selected':'')+'>'+esc(a.r+' — '+a.d)+'</option>').join('')+'</select>')
    +(v('dep')?f('width:110px','Dépôt','<input value="'+esc(d.dep||'—')+'" disabled style="'+gris+'" title="Dépôt de la pièce (en-tête)">'):'')
    +(v('conso')?f('width:160px','Consommateur',consoSel(p+'-co', le?le.conso||'':'', "dvSaisieConso('"+o.pre+"',this.value)")):'')
    +(v('svc')?f('width:130px','Service','<input id="'+p+'-svc" value="'+esc(consoSvc(le&&le.conso)||'—')+'" disabled style="'+gris+'" title="Service du consommateur (Paramétrage › Services)">'):'')
    +(v('cond')?f('width:110px','Cond.','<select id="'+p+'-c" onchange="'+o.fn.prev+'()">'+o.optsCond+'</select>','Conditionnement'):'')
    +f('width:74px','Qté','<input id="'+p+'-q" class="num" value="'+FQ(pv.q)+'" oninput="'+o.fn.prev+'()" title="Quantité en unité de vente de l\'article (conditionnement : quantité équivalente)" '+kd+'>')
    +f('width:104px','P.U. HT ('+s+')','<input id="'+p+'-pu" class="num" value="'+FM(d,pv.l.pu)+'"'+(le&&le.manuel?' data-m="1"':'')+' oninput="this.dataset.m=1;'+o.fn.prev+'()" title="'+esc(o.puTitre)+'" '+kd+'>')
    +(v('puAr')?f('width:104px','P.U. HT ('+BASE()+')','<input id="'+p+'-puar" class="num" value="'+F(pv.l.pu*k)+'" oninput="dvPuTenue(\''+o.pre+'\',\''+o.fn.prev+'\')" title="P.U. HT en '+esc(BASE())+' ; le P.U. en devise est recalculé au cours '+FQ(k)+'" '+kd+'>'):'')
    +(v('rem')?f('width:64px','Rem. %','<input id="'+p+'-r" class="num" value="'+String(+pv.l.rem||0).replace('.',',')+'"'+(le&&le.remManuel?' data-m="1"':'')+' oninput="this.dataset.m=1;'+o.fn.prev+'()" title="'+esc(o.remTitre)+'" '+kd+'>','Remise %'):'')
    +(v('ht')?f('width:112px','Montant HT ('+s+')',ro('ht',FM(d,pv.ht*sens))):'')
    +(v('htAr')?f('width:112px','Montant HT ('+BASE()+')',ro('htar',F(pv.ht*sens*k))):'')
    +(v('tx')?f('width:108px','Code taxe','<input id="'+p+'-tx" value="'+esc(o.txLib(pv.tx))+'" disabled style="'+gris+'" title="'+esc(o.txTitre)+'">'):'')
    +(v('ttc')?f('width:112px','Montant TTC ('+s+')',ro('ttc',FM(d,pv.ttc*sens))):'')
    +(v('ttcAr')?f('width:118px','Montant TTC ('+BASE()+')',ro('ttcar',F(pv.ttc*sens*k))):'')
    +'<div style="display:flex;gap:6px;margin-left:auto">'
      +(o.editIndex!=null ? '<button class="b b-s" onclick="'+o.fn.annuler+'()" title="Annuler la modification">✕</button><button class="b b-p" onclick="'+o.fn.add+'(\''+n+'\')" title="Enregistrer la ligne">Enregistrer</button>'
          : '<button class="b b-p" onclick="'+o.fn.add+'(\''+n+'\')" title="Ajouter la ligne">Ajouter</button>')+'</div>'
    +'</div>';
}
/* Ligne de saisie : P.U. tapé en devise de tenue → P.U. en devise de la pièce (prix saisi) */
W.dvPuTenue = (pre, fnPrev) => { const d=docCourant(), t=document.getElementById(pre+'-add-puar'), pu=document.getElementById(pre+'-add-pu'); if(!d||!t||!pu) return;
  pu.value = FM(d, rndD(d, (xnum(t.value)||0)/coursDe(d))); pu.dataset.m = 1; if(typeof W[fnPrev]==='function') W[fnPrev](); };
/* Aperçu de la ligne de saisie : contre-valeurs en Ar */
const majPrevAr = (d, pre, v) => { const g=id=>document.getElementById(pre+'-add-'+id), sens=d.sens===-1?-1:1, k=coursDe(d);
  if(g('puar') && g('puar')!==document.activeElement) g('puar').value=F(v.l.pu*k); if(g('htar')) g('htar').value=F(v.ht*sens*k); if(g('ttcar')) g('ttcar').value=F(v.ttc*sens*k); };
const libGr  = code => { const g=(X.grillesDef||[]).find(x=>x.code===code); return code && g ? g.libelle+' ('+g.code+')' : 'Tarif standard'; };
const libCpt = lib => { if(!lib) return 'Non renseignée (taux de chaque article)'; const c=CATS().find(x=>x.lib===lib), tx=c&&TAXES().find(x=>x.id===c.codeTaxe);
  return lib+(c?' · '+c.id:'')+' · '+(tx ? tx.id+' '+tauxLib(tx) : (c&&c.codeTaxe||'sans code')+' non paramétré'); };
const aide = (d,cur,def,lib) => { const t=clientDe(d);
  if(!t) return d.t ? 'Client absent du fichier clients' : 'Par défaut : valeur de la fiche client';
  return cur===def ? 'Valeur de la fiche client' : '<span style="color:var(--warn);font-weight:600">Modifiée pour cette pièce</span> · fiche client : '+esc(lib(def)); };
/* Champ de l'en-tête : liste de sélection sur un brouillon, lecture seule sinon (un champ .f, placé dans la ligne du client).
   Catégorie comptable : saisie dans « Informations générales » (ext-doc-lieux.js), même donnée d.catCpt (docvCatCpt) */
const champsCategories = (d, modif) => {
  const gc=grCode(d);
  const grOpts = [['','Tarif standard']].concat((X.grillesDef||[]).filter(g=>g.code!=='STANDARD' && g.etat!=='INACTIF').map(g=>[g.code, g.libelle+' ('+g.code+')']));
  return '<div class="f"><label>Grille tarifaire</label>'
      +(modif ? xsel(grOpts, gc, 'docvGrille(\''+d.n+'\',this.value)') : '<input value="'+esc(libGr(gc))+'" readonly>')
      +'<span class="hint">'+aide(d,gc,grDefaut(d),libGr)+' · article absent de la grille : tarif standard</span></div>'; };

/* ── Calculs ── */
/* Taxe d'un article dans la pièce : code taxe de l'affectation de l'article pour la catégorie de la pièce,
   sinon celui de la catégorie, sinon taux de la fiche article. */
const txArt = (d,r) => { const T=taxeClient(d), a=artDe(r);
  const aff = T && T.c && ((typeof ART_EXT!=='undefined' && ART_EXT[r] || {}).categoriesComptables||[]).find(x=>x.type===T.c.domaine && x.categorie===T.lib);
  const txa = aff && aff.codeTaxe && TAXES().find(x=>x.id===aff.codeTaxe);
  return txa || (T&&T.tx) || {typeTaux:'Pourcentage', taux: a.tva!=null?a.tva:20, id:'article'}; };
const taxeLigne = (d,l) => { const tx = txArt(d,l.a);
  const cg = 1-(+d.remG||0)/100;
  return {tx:tx, base:htL(l)*cg, m: tx.typeTaux==='Quantite' ? tx.taux*l.q/coursDe(d) : htL(l)*cg*tx.taux/100}; };   /* taxe à l'unité (Ar) convertie en devise */
/* Montant HT d'une ligne : quantité × prix unitaire, remise de ligne déduite */
/* Quantité facturée : le nombre d'unités d'achat (l.nb = Qté ÷ correspondance) quand le P.U. porte sur l'unité d'achat du fournisseur (l.puUA, documents d'achat),
   sinon la Qté en unité de vente. L'entrée en stock reste toujours la Qté. */
const qFac = l => l.puUA ? (+l.nb||0) : l.q;
const htL = l => qFac(l)*l.pu*(1-(+l.rem||0)/100);
/* Total TTC d'une ligne : HT de la ligne + taxe de son code taxe (hors remise globale du pied) */
const ttcL = (d,l) => { const tx=taxeLigne(d,l).tx, ht=htL(l); return (ht + (tx.typeTaux==='Quantite' ? tx.taux*l.q/coursDe(d) : ht*tx.taux/100))*(d.sens===-1?-1:1); };
/* Conditionnements de vente de l'article (fiche article) : [{id, lib, qte}] */
function condsArt(r){
  const e = (typeof ART_EXT!=='undefined' && ART_EXT[r]) || {}, U = typeof CAT_UNITES!=='undefined' ? CAT_UNITES : [];
  const libEnum = id => { for(const u of U){ const x=(u.enum||[]).find(y=>y.id===id); if(x) return x.lib; } return id; };
  const L = (e.conds||[]).map(c=>({id:c.enumId, lib:libEnum(c.enumId), qte:+c.qteVente||1}))
    .concat((e.conditionnements||[]).map((c,i)=>({id:c.enumId||('C'+i), lib:c.lib||libEnum(c.enumId), qte:+c.qte||1})));
  return L.filter((c,i)=>c.qte>0 && L.findIndex(x=>x.id===c.id)===i);
}
/* Unité de vente de la fiche article (kg, L, sac…) : affichée à la place de « Unité » sans conditionnement */
const uniteArt = r => { const u=String(artDe(r).u||'U'), U=typeof CAT_UNITES!=='undefined'?CAT_UNITES:[];
  const x=U.find(y=>String(y.abreg||'').toLowerCase()===u.toLowerCase()); return x ? x.abreg : u; };
/* Totaux, sur le modèle d'une facture : total brut, remises de ligne, remise globale, total HT,
   taxes par code taxe sur la base remisée (RG-05), total TTC. */
function recalc(d){
  const cg = 1-(+d.remG||0)/100;
  d.brut = d.lignes.reduce((s,l)=>s+qFac(l)*l.pu,0);
  d.remL = d.lignes.reduce((s,l)=>s+qFac(l)*l.pu*(+l.rem||0)/100,0);
  const net = d.brut-d.remL; d.remGm = net*(1-cg);
  const sens=d.sens===-1?-1:1;
  d.htD = rndD(d, net-d.remGm)*sens;                     /* montants dans la devise de la pièce */
  const G={}; d.lignes.forEach(l=>{ const t=taxeLigne(d,l), k=t.tx.id+'|'+t.tx.taux+'|'+(t.tx.typeTaux||'');
    const g=G[k]||(G[k]={tx:t.tx,base:0,m:0}); g.base+=t.base; g.m+=t.m; });
  d.taxes = Object.values(G).map(g=>Object.assign({},g,{base:g.base*sens,m:g.m*sens})); d.tvaD = rndD(d, d.taxes.reduce((s,g)=>s+g.m,0));
  d.ttcD = rndD(d, d.htD + d.tvaD);
  const k = sansCours(d) ? 0 : coursDe(d);                /* contre-valeur en Ar (devise de tenue) ; nulle sans cours */
  d.ht = Math.round(d.htD*k); d.tva = Math.round(d.tvaD*k);
  d.ttc = d.ht + d.tva; d.rr = d.ty==='FV' ? d.ttc : 0;
  /* échéancier (ext-param) : tant qu'il n'est pas enregistré, il repart du nouveau total TTC */
  if(!d.ech && X.echDoc && X.echDoc.n===d.n) X.echDoc.n = '';
}
/* Libellés courts des règles de Catalogue › Tarifs (texte complet au survol) */
const court = t => String(t||'')
  .replace(/^Tarif particulier.*$/,'Tarif particulier')
  .replace(/^Grille de quantités du client/,'Qté client').replace(/^Grille de quantités de la catégorie/,'Qté catégorie')
  .replace(/^Grille tarifaire « (.*?) ».*$/,'Grille $1')
  .replace(/^Tarif standard.*$/,'Tarif standard')
  .replace(/^Remise particulière du client/,'particulière').replace(/^Grille de remise du client/,'qté client')
  .replace(/^Grille de remise de la catégorie/,'qté catégorie');
const srcLib = l => {
  const px = l.manuel ? '<span style="color:var(--warn)">prix modifié</span>'
    : '<span title="'+esc(l.srcTxt||'Tarif standard')+'" style="color:'+(/^Tarif standard/.test(l.srcTxt||'')?'var(--ink-3)':'var(--accent)')+'">'+esc(court(l.srcTxt||'Tarif standard'))+'</span>';
  const rm = !(+l.rem) ? '' : ' · <span title="'+esc(l.remManuel?'Remise saisie à la main':l.srcRem||'')+'">rem. '+String(l.rem).replace('.',',')+' % '
    +(l.remManuel ? '<span style="color:var(--warn)">saisie</span>' : esc(court(l.srcRem)))+'</span>';
  return px+rm; };
/* Prix et remise d'une ligne selon les règles de Catalogue › Tarifs (prixClient, ext-ventes.js) :
   tarif particulier, grilles de quantités, puis grille tarifaire de la pièce ou tarif standard ; remises particulière,
   de quantités du client ou de la catégorie. Un prix ou une remise saisis à la main ne sont plus recalculés. */
function appliquerRegles(d, l){
  const r = prixClient(d.t, l.a, l.q||1, prixDoc(d, l.a));
  if(!l.manuel){ l.pu = enDevise(d, r.prix); l.srcTxt = r.src+(d.dev?' · converti en '+d.dev:''); }
  if(!l.remManuel){ l.rem = r.rem; l.srcRem = r.rem ? r.srcRem : ''; }
}
const docN = n => DB.docs.find(x=>x.n===n);
const prochainNo = ty => { const m = DB.docs.filter(x=>x.ty===ty && x.n).map(x=>+((String(x.n).match(/(\d+)$/)||[0,0])[1]));
  return ty+'-2026-'+String(Math.max(0,...m)+1).padStart(6,'0'); };

/* ── « Nouveau » : pièce créée en brouillon, écran de saisie ouvert directement ──
   brouillon : pièce vide du type (non enregistrée), reprise par l'import Excel des documents (ext-imports.js) */
const brouillon = ty => ({n:prochainNo(ty), ty:ty, tyl:TYPES[ty].l, sens:(ty==='FRV'||ty==='AV')?-1:1, d:AUJ, ec:'', t:'', tc:'', dep:'DEP-VENTE', ref:'', ht:0, tva:0, ttc:0, rr:0,
    e:1, el:'Brouillon', rel:0, cr:'R. Andria', site:'Analakely', saisie:true, lignes:[]});
W.nouveauDocVente = function(ty, client){
  const d = brouillon(ty), n = d.n;
  DB.docs.unshift(d);
  go('/document/'+n);
  if(client) docvClient(n, client);
  else toast(TYPES[ty].l+' en brouillon', n+' · choisissez le client puis ajoutez les lignes','ok');
};
/* ── Fenêtre « Nouveau document » (vente et achat) : une ligne par type (icône, libellé et rôle, code, case ronde) ;
   colonnes alignées d'une ligne à l'autre ; la ligne choisie est surlignée (bordure, fond et pastille marine, coche). Partagée avec ext-docs-achat.js (DV_API.choixTypes). ── */
const DOC_INFO = {
  DV: {d:'Proposition de prix au client',      ic:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>'},
  BCV:{d:'Commande ferme du client',           ic:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/>'},
  BLV:{d:'Livraison et sortie de stock',        ic:'<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/>'},
  FV: {d:'Créance client à encaisser',          ic:'<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .7V2l-1 .7-3-2-3 2-3-2-3 2-3-2z"/><path d="M8 8h8M8 12h8M8 16h5"/>'},
  FRV:{d:'Retour de marchandise du client',     ic:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>'},
  AV: {d:'Avoir sur une facture client',        ic:'<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>'},
  DA: {d:'Besoin interne à faire valider',      ic:'<path d="M9 2h6v4H9z"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h4"/>'},
  BC: {d:'Commande passée au fournisseur',      ic:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/>'},
  BRC:{d:'Entrée en stock de la marchandise',   ic:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'},
  BRF:{d:'Retour de marchandise au fournisseur',ic:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>'},
  FA: {d:'Dette fournisseur à régler',          ic:'<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .7V2l-1 .7-3-2-3 2-3-2-3 2-3-2z"/><path d="M8 8h8M8 12h8M8 16h5"/>'}
};
const choixTypes = (nom, T, sel) => '<style>'
  +'.tdoc-g{display:flex;flex-direction:column;gap:8px;margin-top:6px}'
  +'.tdoc{position:relative;display:flex;align-items:center;gap:14px;padding:10px 14px;border:1.5px solid var(--line);border-radius:12px;cursor:pointer;background:var(--surface,#fff);transition:border-color .15s,background .15s}'
  +'.tdoc:hover{border-color:var(--neutral-300,#B9BEC8);background:var(--neutral-50,#F6F7F9)}'
  +'.tdoc input{position:absolute;opacity:0;pointer-events:none}'
  +'.tdoc-ic{flex:0 0 38px;height:38px;border-radius:10px;display:grid;place-items:center;background:var(--neutral-100,#E9EBF0);color:var(--navy-700,#2E427B)}'
  +'.tdoc-ic svg{width:19px;height:19px}'
  +'.tdoc-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;line-height:1.3}'
  +'.tdoc-t b{font-size:13.5px}.tdoc-t small{font-size:12px;color:var(--ink-3)}'
  +'.tdoc-c{flex:0 0 46px;text-align:center;font:600 10.5px/1 var(--mono,monospace);padding:4px 0;border-radius:6px;background:var(--neutral-100,#E9EBF0);color:var(--neutral-600,#5B606D)}'
  +'.tdoc-o{flex:0 0 20px;height:20px;border-radius:50%;border:2px solid var(--neutral-300,#B9BEC8);display:grid;place-items:center;color:#fff}'
  +'.tdoc-o svg{width:12px;height:12px;opacity:0}'
  +'.tdoc:has(input:checked){border-color:var(--navy-700,#2E427B);background:#EEF2FB;box-shadow:0 0 0 3px rgba(46,66,123,.12)}'
  +'.tdoc:has(input:checked) .tdoc-ic,.tdoc:has(input:checked) .tdoc-c{background:var(--navy-700,#2E427B);color:#fff}'
  +'.tdoc:has(input:checked) .tdoc-o{background:var(--navy-700,#2E427B);border-color:var(--navy-700,#2E427B)}'
  +'.tdoc:has(input:checked) .tdoc-o svg{opacity:1}'
  +'.tdoc:has(input:focus-visible){outline:2px solid var(--navy-700,#2E427B);outline-offset:2px}'
  +'</style><div class="tdoc-g" role="radiogroup">'
  +Object.keys(T).map(ty=>{ const I=DOC_INFO[ty]||{d:'',ic:''};
    return '<label class="tdoc"><input type="radio" name="'+nom+'" value="'+ty+'"'+(ty===sel?' checked':'')+'>'
      +'<span class="tdoc-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I.ic+'</svg></span>'
      +'<span class="tdoc-t"><b>'+esc(T[ty].l)+'</b><small>'+esc(I.d)+'</small></span><span class="tdoc-c">'+ty+'</span>'
      +'<span class="tdoc-o"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg></span></label>'; }).join('')
  +'</div>';
/* « Nouveau » de Tous les documents : choix du type, puis écran de saisie du brouillon */
MODALS['nouveau-doc-vente'] = () => ({s:'m', t:'Nouveau document de vente', b:
  '<div class="f"><label>Type de document <span class="req">*</span></label>'
  +choixTypes('ndv-ty', TYPES, Object.keys(TYPES)[0])+'</div>'
  +'<div class="f" style="margin-top:12px"><label>Client</label><select id="ndv-cl"><option value="">Choisir plus tard</option>'
  +CLIENTS().map(c=>'<option value="'+esc(c.n)+'">'+esc(c.c+' · '+c.n)+'</option>').join('')+'</select>'
  +'<span class="hint">Facultatif : la grille tarifaire et la catégorie comptable de sa fiche sont reprises.</span></div>',
  f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
    +'<button class="b b-p" onclick="docvCreerChoix()">Créer et saisir</button></div>'});
W.docvCreerChoix = () => { const t=document.querySelector('input[name="ndv-ty"]:checked'), c=document.getElementById('ndv-cl');
  const ty=t?t.value:'DV', cl=c?c.value:''; closeModal(); nouveauDocVente(ty, cl); };
if(SCR['/ventes/documents']) SCR['/ventes/documents'].acts = () =>
  (can('DOCUMENTS_VENTE_GESTION') ? '<button class="b b-p" onclick="modal(\'nouveau-doc-vente\')">Nouveau</button>' : '')
  +'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>'
  +'<button class="b b-s" onclick="modal(\'colonnes\')">Colonnes</button>';
SCR['/ventes/retours']=listeDocs({k:'/ventes/retours',t:'Factures de retour',perm:'DOCUMENTS_VENTE_GESTION',bc:['Ventes','Factures de retour'],tiersLabel:'Client',data:()=>DB.docs.filter(d=>d.ty==='FRV')});
SCR['/ventes/avoirs']=listeDocs({k:'/ventes/avoirs',t:'Factures d\'avoir',perm:'DOCUMENTS_VENTE_GESTION',bc:['Ventes','Factures d\'avoir'],tiersLabel:'Client',data:()=>DB.docs.filter(d=>d.ty==='AV')});
function nouveauDepuisListeVide(route,ty,lib){ const ecran=SCR[route], original=ecran.r; ecran.r=function(){ return original.apply(this,arguments).replace('onclick="modal(\'nouveau-doc\')">Nouveau document','onclick="nouveauDocVente(\''+ty+'\')">Créer un brouillon de '+lib); }; }
nouveauDepuisListeVide('/ventes/retours','FRV','retour');
nouveauDepuisListeVide('/ventes/avoirs','AV','facture d\'avoir');
Object.keys(TYPES).forEach(ty=>{
  const k = TYPES[ty].liste;
  if(ty==='BCV') SCR[k] = listeDocs({k:k, t:'Commandes clients', perm:'DOCUMENTS_VENTE_GESTION', bc:['Ventes','Commandes clients'],
    tiersLabel:'Client', data:()=>DB.docs.filter(d=>d.ty==='BCV')});
  const s = SCR[k]; if(!s) return;
  s.acts = () => (can('DOCUMENTS_VENTE_GESTION') ? '<button class="b b-p" onclick="nouveauDocVente(\''+ty+'\')">Nouveau</button>' : '')
    +'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>'
    +'<button class="b b-s" onclick="modal(\'colonnes\')">Colonnes</button>';
});

/* ── Saisie de la pièce (brouillon) / consultation (validée) ── */
function saisieHtml(d){
  const modif = d.e===1, ro = modif ? '' : ' readonly', dis = modif ? '' : ' disabled', sens=d.sens===-1?-1:1;
  const etapes = ['Brouillon','Validé', d.ty==='FV'?'Facturé':(['FRV','AV'].includes(d.ty)?'Émis':'Transformé'), 'Réglé'], atteint = d.e===1?1:2;
  const cls = CLIENTS();
  return '<div class="note '+(modif?'note-i':'note-o')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12v4"/></svg>'
    +'<div>'+(modif ? '<b>'+esc(d.tyl)+' en brouillon.</b> '+(sens<0?'Les montants seront portés au crédit du client. ':'')+'Tous les champs restent modifiables jusqu\'à la validation (DOC-07). Numéro provisoire, attribué définitivement à la validation (VEN-05).'
                    : '<b>'+esc(d.tyl)+' validé'+(d.ty==='FV'?'e':'')+'.</b> Pièce en lecture seule.')+'</div></div>'
    +'<div style="display:flex;gap:6px;align-items:center;margin-bottom:16px;flex-wrap:wrap">'
    +etapes.map((e,i)=>'<span style="display:flex;align-items:center;gap:6px"><span class="bg '+(i<atteint?'bg-i':'bg-n')+'" style="opacity:'+(i<atteint?1:.5)+'">'+e+'</span>'
      +(i<3?'<span style="color:var(--line-2)">→</span>':'')+'</span>').join('')+'</div>'
    +'<div class="grid">'
    +'<div class="card c12"><div class="ch"><h3>En-tête</h3></div>'
      +'<div class="frow fr3"><div class="f"><label>N° de pièce</label><input value="'+esc(d.n)+'" readonly><span class="hint">'+(modif?'Numéro provisoire':'Numéro définitif')+(d.origine?' · origine : '+esc(d.origine.replace(/ · GPS .*$/,'')):'')+'</span></div>'
      +'<div class="f"><label>Date du document <span class="req">*</span></label>'+champDate(d,'d',modif,'docvSet','docvDateDoc')+'</div>'
      +'<div class="f"><label>Date de livraison</label>'+champDate(d,'liv',modif,'docvSet')+'</div></div>'
      +'<div class="frow fr3"><div class="f"><label>Client <span class="req">*</span></label>'
        +'<select'+dis+' onchange="docvClient(\''+d.n+'\',this.value)"><option value="">— Choisir un client —</option>'
        +cls.map(c=>'<option value="'+esc(c.n)+'"'+(c.n===d.t?' selected':'')+'>'+esc(c.c+' · '+c.n)+'</option>').join('')+'</select>'
        +(clientDe(d)&&clientDe(d).pl?'<span class="hint">Encours '+FS(clientDe(d).enc||0)+' Ar / plafond '+FS(clientDe(d).pl)+' Ar</span>':'')+'</div>'
      +'<div class="f"><label>Référence externe</label><input value="'+esc(d.ref||'')+'" placeholder="Réf. du client"'+ro+' oninput="docvSet(\''+d.n+'\',\'ref\',this.value)"></div>'
      +champsCategories(d, modif)+'</div>'
      +champsDevise(d, modif, 'docvDevise', 'docvCours')
      /* Un seul site et un seul dépôt par pièce (Paramétrage › Dépôts ; LIEUX, ext-doc-lieux.js) */
      +'<div class="frow fr3">'+(W.LIEUX ? LIEUX.champs(d, modif, 'v') : '<div class="f"><label>Site</label><input value="'+esc(d.site||'')+'" readonly></div><div class="f"><label>Dépôt</label><input value="'+esc(d.dep||'')+'" readonly></div>')
      /* Vendeur : collaborateur de type Vendeur (Paramétrage › Collaborateurs) ; par défaut celui du compte connecté */
      +(W.collabChamp ? (modif&&!d.vendeur&&collabDefaut(['Commercial'])?(d.vendeur=collabDefaut(['Commercial'])):0, collabChamp('Vendeur',['Commercial'],d.vendeur||'',"docvSet('"+d.n+"','vendeur',this.value)",modif,{hint:d.cr?'Créé par '+esc(d.cr):''}))
        : '<div class="f"><label>Vendeur</label><input value="'+esc(d.cr||'')+'" readonly></div>')+'</div>'
    +'</div>'
    +'<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Lignes</h3>'
      +'<span class="mini">'+(modif?'Prix et remise : règles de Catalogue › Tarifs (tarifs particuliers, grilles de quantités, grille tarifaire de la pièce, remises) ; modifiables ligne par ligne':'Lecture seule')+'</span>'+btnChamps('vente')+'</div>'
      +(modif ? (function(){
          const A=ARTS().filter(a=>a.pv>0), E=(X.dvEdit&&X.dvEdit.n===d.n)?X.dvEdit:null, le=E?d.lignes[E.i]:null;
          const ar=le?le.a:(A[0]&&A[0].r), ci=le&&le.cond?le.cond.id:'';
          const pv=calcPrev(d,{r:ar, c:ci, q:le?le.q:1, pu:le&&le.manuel?le.pu:null, rem:le&&le.remManuel?le.rem:null});
          return saisieLigne(d, {dom:'vente', pre:'dv', arts:A, ar:ar, ci:ci, pv:pv, le:le, editIndex:E?E.i:null,
            fn:{add:'docvAdd', art:'docvArt', prev:'docvPrev', annuler:'docvEditAnnuler'}, optsCond:optsCond(ar, ci),
            puTitre:'Prix des règles de Catalogue › Tarifs ; modifiable', remTitre:'Remise des règles de Catalogue › Tarifs ; modifiable',
            txLib:txLib, txTitre:txTitre(d,pv.tx)}); })()+(W.LIEUX ? LIEUX.repartSaisie(d, 'dv', X.dvEdit&&X.dvEdit.n===d.n ? d.lignes[X.dvEdit.i] : null) : '') : '')
      +tableLignes(d, {dom:'vente', pre:'dv', modif:modif, edit:(X.dvEdit&&X.dvEdit.n===d.n)?X.dvEdit.i:null, empl:W.LIEUX?LIEUX.colonne(d,'v'):null,
          fn:{q:'docvQ', pu:'docvPU', puAr:'docvPUAr', rem:'docvRem', edit:'docvEdit', del:'docvDel'}, ttc:ttcL, tx:(d,l)=>taxeLigne(d,l).tx, src:srcLib,
          vide:'Aucune ligne : '+(d.t?'ajoutez un article ci-dessus.':'choisissez d\'abord le client, puis ajoutez les articles.')})
      +'<div class="tfoot"><span>'+d.lignes.length+' ligne(s)</span><span>Total des lignes HT <b id="dv-tot-ht2">'+FM(d,((d.brut||0)-(d.remL||0))*sens)+' '+symb(d)+'</b></span><span>TTC <b id="dv-tot-ttc2">'+FM(d,d.lignes.reduce((t,l)=>t+ttcL(d,l),0))+' '+symb(d)+'</b></span></div>'
    +'</div>'
    +piedHtml(d, modif)
    +'</div>';
}
/* Pied du document, après les lignes, sur le modèle du total d'une facture */
const taxesHtml = d => (d.taxes||[]).map(g=>'<div class="tr"><span>'+esc(g.tx.id==='article'?'TVA':g.tx.id)+' '+tauxLib(g.tx)
    +(g.tx.typeTaux==='Quantite'?'':' sur '+FM(d,g.base))+'</span><b>'+FM(d,g.m)+'</b></div>').join('')
  || '<div class="tr"><span>Taxes</span><b>0</b></div>';
function piedHtml(d, modif){
  const tr = (l,id,v,st) => '<div class="tr"'+(st?' style="'+st+'"':'')+'><span>'+l+'</span><b id="'+id+'">'+v+'</b></div>';
  const remG = +d.remG ? String(d.remG).replace('.',',') : '', sens = d.sens===-1 ? -1 : 1, s = ' '+symb(d);
  return '<div class="card c12" id="dv-pied"><div class="ch"><h3>Pied</h3><span class="mini">totaux calculés à partir des lignes'+(d.dev?' · montants en '+esc(d.dev):'')+'</span></div>'
    +'<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,440px);gap:28px;align-items:start">'
    +'<div class="mini" style="line-height:1.6">Total brut = somme des quantités × P.U. HT.<br>Remises de ligne puis remise globale déduites : Total HT.<br>'
      +'Taxes calculées par code taxe sur la base remisée (RG-05) : code taxe de la catégorie comptable de la pièce, à défaut taux de l\'article.</div>'
    +'<div>'
      +tr('Total brut','dv-tot-brut',FM(d,(d.brut||0)*sens))
      +tr('Remises de ligne','dv-tot-reml',FM(d,-(d.remL||0)*sens||0))
      +'<div class="tr"><span>Remise globale'+(modif?' <input class="num" style="width:62px;margin-left:6px" value="'+remG+'" placeholder="0" oninput="docvRemG(\''+d.n+'\',this.value)"> %':(remG?' '+remG+' %':''))+'</span>'
        +'<b id="dv-tot-remg">'+FM(d,-(d.remGm||0)*sens||0)+'</b></div>'
      +tr('Total HT','dv-tot-ht',FM(d,d.htD!=null?d.htD:d.ht)+s,'border-top:1px solid var(--line);margin-top:6px;padding-top:8px')
      +'<div id="dv-tot-tx">'+taxesHtml(d)+'</div>'
      +'<div class="tr big"><span>Total TTC</span><b id="dv-tot-ttc">'+FM(d,d.ttcD!=null?d.ttcD:d.ttc)+s+'</b></div>'
      +(d.ty==='FV' ? tr('Réglé','dv-tot-reg',FM(d,0),'margin-top:8px')
        +'<div class="tr" style="color:var(--danger);font-weight:700"><span>Reste à régler</span><b id="dv-tot-rr">'+FM(d,d.rr/coursDe(d))+s+'</b></div>' : '')
      +contreValeur(d,'dv')
    +'</div></div></div>';
}

/* docGenerique (documents.js) : les pièces créées ici ont leur propre écran ; les autres gardent le leur
   avec la grille tarifaire et la catégorie comptable du client dans l'en-tête. */
const genOrig = W.docGenerique;
function preparerBrouillonVente(d){
  if(!d || estAchat(d) || d.e!==1) return;
  d.saisie=true;
  if(!Array.isArray(d.lignes) || (!d.lignes.length && (+d.ht||0)>0)){
    d.lignes=lignesConsult(d);
    recalc(d);
  }
}
W.docGenerique = function(d){ preparerBrouillonVente(d); return d.saisie ? saisieHtml(d) : genOrig.apply(this, arguments); };
const ANCRE = '<div class="frow fr3"><div class="f"><label>Site</label>';
const base = SCR['/document'], rOrig = base.r;
/* Fin de la balise <div> ouverte à la position i (comptage des div imbriquées) */
function finDiv(h, i){ const re=/<div\b|<\/div>/g; re.lastIndex=i; let p=0, m;
  while((m=re.exec(h))){ p += m[0]==='</div>' ? -1 : 1; if(p===0) return m.index+6; } return h.length; }
/* Échéances de paiement (ext-param) : déplacées après la saisie des lignes */
const ECH = '<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Échéances de paiement</h3>';
const LIG = '<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Lignes</h3>';
function echeancesApresLignes(h){
  const a=h.indexOf(ECH); if(a<0) return h;
  const b=finDiv(h,a), carte=h.slice(a,b); h=h.slice(0,a)+h.slice(b);
  const pd=h.indexOf('<div class="card c12" id="dv-pied">'), l = pd>=0 ? pd : h.indexOf(LIG); if(l<0) return h+carte;
  const e=finDiv(h,l); return h.slice(0,e)+carte+h.slice(e);
}
function sansEcheances(h){ const a=h.indexOf(ECH); return a<0 ? h : h.slice(0,a)+h.slice(finDiv(h,a)); }
/* Pièces affichées par l'écran d'origine (documents.js : validées, transformées, réglées, démonstration) :
   leurs lignes passent par le même tableau que la saisie, en lecture seule, avec le choix des colonnes
   (⚙ Champs affichés) du domaine vente ou achat, quel que soit le statut de la pièce. */
const remNum = r => { const x = parseFloat(String(r==null?'':r).replace(',','.')); return isNaN(x) ? 0 : x; };
function lignesConsult(d){
  const src = (d.n==='FV-2026-000142' && typeof LIGNES!=='undefined') ? LIGNES.filter(l=>l.a) : (typeof lignesDemo==='function' ? lignesDemo(d) : []);
  /* pièce partiellement transformée (RELIQ) : Qté = reste non transformé, Quantité origine = quantité initiale */
  const t = RELIQ.includes(d.ty) && d.trq || null;
  return src.map((l,i)=>({a:l.a, q:t?Math.max(0,l.q-(t[i]||0)):l.q, qo:l.q, nb:t?Math.max(0,l.q-(t[i]||0)):l.q, cond:null, pu:l.pu, rem:remNum(l.rem), manuel:true, remManuel:true, tva:l.tva!=null?l.tva:(artDe(l.a).tva!=null?artDe(l.a).tva:20),
    srcTxt:d.n==='FV-2026-000142' ? 'Prix de la pièce' : 'Ligne de démonstration'}));
}
function lignesLectureSeule(h, d){
  const a = h.indexOf(LIG); if(a<0) return h;
  const dom = estAchat(d) ? 'achat' : 'vente', sens = d.sens===-1 ? -1 : 1, L = lignesConsult(d), v = Object.assign({}, d, {lignes:L}), k = coursDe(v);
  const htT = L.reduce((s,l)=>s+htL(l),0), ttcT = L.reduce((s,l)=>s+htL(l)*(1+l.tva/100),0);
  const carte = LIG+'<span class="mini">'+(d.e===1?'Brouillon':'Pièce '+esc(String(d.el||'validée').toLowerCase()))+' : lecture seule</span>'+btnChamps(dom)+'</div>'
    + tableLignes(v, {dom:dom, pre:'dg', modif:false, edit:null, fn:{}, ttc:(x,l)=>htL(l)*(1+l.tva/100)*sens,
        tx:(x,l)=>({typeTaux:'Pourcentage', taux:l.tva, id:'article'}), src:l=>esc(l.srcTxt||''), vide:'Aucune ligne'})
    + '<div class="tfoot"><span>'+L.length+' ligne(s)</span><span>Total des lignes HT <b>'+F(htT*sens*k)+' Ar</b></span><span>TTC <b>'+F(ttcT*sens*k)+' Ar</b></span>'
    + (d.n==='FV-2026-000142' ? '' : '<span class="mini">Lignes de démonstration : le détail réel n\'est conservé que pour les pièces saisies.</span>')+'</div></div>';
  return h.slice(0,a) + carte + h.slice(finDiv(h,a));
}
base.r = function(){
  let h = rOrig.apply(this, arguments); const d = docCourant();
  if(!d.saisie) h = lignesLectureSeule(h, d).replace(ANCRE, ()=>champsDevise(d, false)+ANCRE);   /* devise et cours dans l'en-tête de toutes les pièces */
  if(estAchat(d) || !TYPES[d.ty]) return h;
  h = echeancesApresLignes(h);   /* échéances de paiement (échéancier en plusieurs fois) : après le pied, comme sur les achats */
  if(d.saisie || h.indexOf(ANCRE)<0) return h;
  return h.replace(ANCRE, '<div class="frow fr3">'+champsCategories(d, false)+'</div>'+ANCRE);
};
const actsOrig = W.actsDocument;
W.actsDocument = function(d){
  preparerBrouillonVente(d);
  if(!(d.saisie && d.e===1)) return actsOrig.apply(this, arguments);
  return '<button class="b b-s" onclick="docvSuppr(\''+d.n+'\')">Supprimer le brouillon</button>'
    +'<button class="b b-s" onclick="docEnregistrer(\''+d.n+'\')">Enregistrer le brouillon</button>'
    +'<button class="b b-p" onclick="docvValider(\''+d.n+'\')">Valider</button>';
};

/* ── Actions de saisie (sans render pendant la frappe : le focus reste dans le champ) ── */
function majTotaux(d, i){
  recalc(d);
  const sens=d.sens===-1?-1:1;
  const put = (id,v) => { const e=document.getElementById(id); if(e) e.textContent=v; };
  if(i!=null) majLigneAff(d, i, {pre:'dv', ttc:ttcL, src:srcLib});   /* montants de la ligne en devise et en Ar */
  const s=' '+symb(d);
  put('dv-tot-ht', FM(d,d.htD)+s); put('dv-tot-ht2', FM(d,(d.brut-d.remL)*sens)+s); put('dv-tot-ttc2', FM(d,d.lignes.reduce((t,l)=>t+ttcL(d,l),0))+s);
  put('dv-tot-brut', FM(d,d.brut*sens)); put('dv-tot-reml', FM(d,-d.remL*sens||0)); put('dv-tot-remg', FM(d,-d.remGm*sens||0));
  put('dv-tot-rr', FM(d,d.rr/coursDe(d))+s); const tx=document.getElementById('dv-tot-tx'); if(tx) tx.innerHTML=taxesHtml(d); put('dv-tot-ttc', FM(d,d.ttcD)+s);
  majContreValeur(d,'dv');
}
W.docvSet = (n,k,v) => { const d=docN(n); if(d) d[k]=v; };
/* Client de la pièce : grille tarifaire et catégorie comptable de sa fiche, prix recalculés (repris par l'import Excel) */
const fixerClient = (d,nom) => { const t=CLIENTS().find(c=>c.n===nom);
  d.t = nom; d.tc = t ? t.c : '';
  d.gr = grDefaut(d); d.catCpt = cptDefaut(d);          /* valeurs par défaut : fiche du client */
  reprix(d); recalc(d); };
W.docvClient = (n,nom) => {
  const d=docN(n); if(!d) return;
  fixerClient(d, nom); render();
  if(nom) toast(nom, 'Grille tarifaire : '+libGr(d.gr)+' · catégorie comptable : '+(d.catCpt||'non renseignée')+' (fiche client)','ok');
};
/* Prix des lignes non modifiées à la main : grille choisie dans la pièce, sinon tarif standard */
const reprix = d => d.lignes.forEach(l=>appliquerRegles(d,l));
W.docvGrille = (n,code) => { const d=docN(n); if(!d) return; d.gr=code; reprix(d); recalc(d); render();
  toast('Grille tarifaire', libGr(code)+' · prix des lignes recalculés','ok'); };
/* Devise de saisie et cours de la pièce */
W.docvDevise = (n,code) => { const d=docN(n); if(!d) return; changerDevise(d, code, reprix); recalc(d); render(); toastDevise(d); };
W.docvCours = (n,v) => { const d=docN(n); if(!d || !d.dev || !saisirCours(d, v, reprix)) return;
  recalc(d); if(X.echDoc && X.echDoc.n===d.n && !d.ech) X.echDoc.n=''; render();
  toast('Cours de la pièce', '1 '+d.dev+' = '+FQ(d.cours)+' Ar · lignes du tarif reconverties, prix saisis conservés en '+d.dev,'ok'); };
W.docvMajCours = (code, tout) => majBrouillons(DB.docs, code, tout, reprix, recalc);
W.docvCatCpt = (n,lib) => { const d=docN(n); if(!d) return; d.catCpt=lib; recalc(d); render();
  const T=taxeClient(d); toast('Catégorie comptable', (lib||'Non renseignée')+' · taxe : '+(T&&T.tx?T.tx.id+' '+tauxLib(T.tx):'taux des articles'),'ok'); };
/* Ligne de saisie : quantité, prix (règles de Tarifs sauf saisie), remise, montants HT et TTC de la ligne */
function calcPrev(d, o){
  const cond = condsArt(o.r).find(c=>c.id===o.c)||null, q = +o.q||0;   /* Qté saisie en unité de vente */
  const l = {a:o.r, q:q, cond:cond, nb:cond ? q/cond.qte : q, manuel:o.pu!=null, pu:o.pu!=null?o.pu:0, remManuel:o.rem!=null, rem:o.rem!=null?o.rem:0};
  appliquerRegles(d, l);
  const ht = htL(l), tx = taxeLigne(d, l).tx, ttc = ht + (tx.typeTaux==='Quantite' ? tx.taux*q/coursDe(d) : ht*tx.taux/100);
  return {l:l, q:q, ht:ht, ttc:ttc, tx:tx};
}
/* Code taxe de la ligne : celui de la catégorie comptable de la pièce, sinon taux de l'article */
const txLib = tx => (tx.id==='article' ? 'TVA art.' : tx.id)+' '+tauxLib(tx);
const txTitre = (d,tx) => { const T=taxeClient(d);
  return tx.id==='article' ? 'Aucune catégorie comptable sur la pièce : taux de la fiche article'
    : 'Code taxe de la catégorie comptable « '+(T?T.lib:'')+' »'+(tx.lib?' — '+tx.lib:''); };
const remVal = l => String(+l.rem||0).replace('.',',');   /* valeur de la remise affichée dans la saisie */
function lireSaisie(){
  const g = id => document.getElementById(id), pu=g('dv-add-pu'), rf=g('dv-add-r');
  return {r:(g('dv-add-a')||{}).value, c:(g('dv-add-c')||{}).value, q:xnum((g('dv-add-q')||{}).value)||0,
          pu: pu && pu.dataset.m ? (xnum(pu.value)||0) : null, rem: rf && rf.dataset.m ? (xnum(rf.value)||0) : null};
}
W.docvPrev = () => {
  const d = docCourant(); if(!d || !d.saisie) return; const o = lireSaisie(); if(!o.r) return;
  const v = calcPrev(d, o), g = id => document.getElementById(id);
  const pu = g('dv-add-pu'); if(pu && !pu.dataset.m) pu.value = FM(d,v.l.pu);
  const rf = g('dv-add-r'); if(rf && !rf.dataset.m) rf.value = remVal(v.l);   /* remise des règles, tant qu'elle n'est pas saisie */
  if(g('dv-add-ht')) g('dv-add-ht').value = FM(d,v.ht*(d.sens===-1?-1:1));
  if(g('dv-add-ttc')) g('dv-add-ttc').value = FM(d,v.ttc*(d.sens===-1?-1:1));
  if(g('dv-add-tx')){ g('dv-add-tx').value = txLib(v.tx); g('dv-add-tx').title = txTitre(d, v.tx); }
  majPrevAr(d, 'dv', v);
};
W.docvAdd = n => {
  const d=docN(n); if(!d || d.e!==1) return;
  if(!d.t){ toast('Client requis','Choisissez le client avant d\'ajouter des lignes : ses prix en dépendent','err'); return; }
  const o = lireSaisie(); if(!o.r) return;
  if(!(o.q>0)){ toast('Quantité invalide','Saisissez une quantité supérieure à 0','err'); const e=document.getElementById('dv-add-q'); if(e) e.focus(); return; }
  if(o.rem!=null && (o.rem<0 || o.rem>=100)){ toast('Remise invalide','La remise doit être comprise entre 0 et 100 %','err'); return; }
  if(o.pu!=null && !(o.pu>0)){ toast('Prix invalide','Saisissez un prix unitaire HT supérieur à 0','err'); return; }
  const l = consoLigne(calcPrev(d, o).l, 'dv'), E = X.dvEdit && X.dvEdit.n===n ? X.dvEdit : null;
  if(E){ d.lignes[E.i] = l; X.dvEdit = null; toast('Ligne '+(E.i+1)+' modifiée', artDe(l.a).d,'ok'); }
  else d.lignes.push(l);
  recalc(d); render(); const nq=document.getElementById('dv-add-a'); if(nq) nq.focus();
};
/* Modification d'une ligne du brouillon : la ligne est rechargée dans la ligne de saisie */
W.docvEdit = (n,i) => { const d=docN(n); if(!d || d.e!==1) return; X.dvEdit={n:n, i:i}; render();
  const e=document.getElementById('dv-add-q'); if(e){ e.scrollIntoView({block:'center'}); e.focus(); e.select(); } };
W.docvEditAnnuler = () => { X.dvEdit = null; render(); };
/* Ligne d'ajout : liste des conditionnements de l'article (la Qté reste saisie en unité de vente) */
const optsCond = (r, sel) => '<option value="">'+esc(r?uniteArt(r):'Unité')+'</option>'
  + (r ? condsArt(r).map(c=>'<option value="'+esc(c.id)+'"'+(c.id===sel?' selected':'')+' title="'+esc(c.lib+' : '+FQ(c.qte)+' '+uniteArt(r))+'">'+esc(c.lib)+'</option>').join('') : '');
W.docvArt = () => { const s=document.getElementById('dv-add-a'), c=document.getElementById('dv-add-c'); if(!s||!c) return;
  c.innerHTML=optsCond(s.value); const pu=document.getElementById('dv-add-pu'), rf=document.getElementById('dv-add-r'); if(pu) delete pu.dataset.m; if(rf) delete rf.dataset.m; docvCalcQ(); };
W.docvCalcQ = () => docvPrev();   /* quantité ou conditionnement modifié : prix et montants recalculés */
W.docvRemG = (n,v) => { const d=docN(n); d.remG = Math.min(99.99, Math.max(0, xnum(v)||0)); majTotaux(d); };
W.docvRem = (n,i,v) => { const d=docN(n), l=d.lignes[i]; l.rem = Math.min(99.99, Math.max(0, xnum(v)||0)); l.remManuel=true;
  const e=document.getElementById('dv-src-'+i); if(e) e.innerHTML=srcLib(l); majTotaux(d,i); };
/* après changement de quantité : prix et remise recalculés (paliers), champs mis à jour sur place */
function majRegleLigne(d,i){ const l=d.lignes[i]; appliquerRegles(d,l);
  const pu=document.getElementById('dv-pu-'+i), rm=document.getElementById('dv-rem-'+i), sc=document.getElementById('dv-src-'+i);
  if(pu && document.activeElement!==pu) pu.value=FM(d,l.pu);
  if(rm && document.activeElement!==rm) rm.value=+l.rem?String(l.rem).replace('.',','):'';
  if(sc) sc.innerHTML=srcLib(l); }
/* Qté saisie dans le tableau (unité de vente) : prix et remise des paliers recalculés ; nombre de conditionnements déduit */
W.docvQ  = (n,i,v) => { const d=docN(n), l=d.lignes[i]; l.q = xnum(v)||0; l.nb = l.q/(l.cond?l.cond.qte:1); majRegleLigne(d,i); majTotaux(d,i); };
W.docvPU = (n,i,v) => { const d=docN(n), l=d.lignes[i]; l.pu = xnum(v)||0; l.manuel=true; delete l.puTenue;
  const e=document.getElementById('dv-src-'+i); if(e) e.innerHTML=srcLib(l); majTotaux(d,i); };
/* P.U. saisi en devise de tenue : P.U. en devise = prix tenue / cours */
W.docvPUAr = (n,i,v) => { const d=docN(n), l=d.lignes[i]; l.pu = rndD(d, (xnum(v)||0)/coursDe(d)); l.manuel=true; majTotaux(d,i); };
/* Date du document : cours de la devise à la nouvelle date */
W.docvDateDoc = n => { const d=docN(n); if(d) VALIDITE.refus(d.d); if(!d || !coursALaDate(d, reprix)) return; recalc(d); render(); toastDateCours(d); };
W.docvDel = (n,i) => { const d=docN(n); if(!d || d.e!==1) return; X.dvEdit=null; const l=d.lignes.splice(i,1)[0]; recalc(d); render();
  toast('Ligne retirée', artDe(l.a).d, 'ok', ()=>{ d.lignes.splice(i,0,l); recalc(d); render(); }); };
/* Enregistrer le brouillon (ventes et achats) */
W.docEnregistrer = n => { const d=DB.docs.concat(DB.achats).find(x=>x.n===n); if(!d || VALIDITE.refus(d.d)) return; toast('Brouillon enregistré', n, 'ok'); };
W.docvValider = n => {
  const d=docN(n); if(!d) return;
  if(!d.t) return toast('Client requis','Choisissez le client','err');
  if(!dateOk(d.d)) return toast('Date du document requise','Saisissez la date ou choisissez-la dans le calendrier','err');
  if(VALIDITE.refus(d.d)) return;   /* antidatage : Paramétrage › Validité */
  datePend = null; if(coursALaDate(d, reprix)) recalc(d);   /* cours de la devise à la date du document */
  if(sansCours(d)){ render(); return toast('Cours obligatoire', msgSansCours(d), 'err'); }
  if(!d.lignes.length || d.lignes.some(l=>!(l.q>0))) return toast('Lignes incomplètes','Au moins une ligne, chaque quantité supérieure à 0','err');
  if(d.lignes.some(l=>!(l.pu>0))) return toast('Prix manquant','Chaque ligne doit avoir un prix unitaire','err');
  /* Site, dépôt et emplacements (BL, facture) */
  const lx = W.LIEUX ? LIEUX.controle(d) : null; if(lx) return toast('Site, dépôt ou emplacement', lx, 'err');
  recalc(d); d.e=2; d.el='Validé'; const mv = W.LIEUX ? LIEUX.mouvement(d) : ''; render();
  toast(d.tyl+' validé'+(['FV','FRV','AV'].includes(d.ty)?'e':''), d.n+' · '+FM(d,d.ttcD)+' '+symb(d)+' TTC'+(d.dev?' · '+F(d.ttc)+' Ar':'')+' · '+d.dep+mv,'ok');
};
W.docvSuppr = n => { const i=DB.docs.findIndex(x=>x.n===n); if(i<0) return; const d=DB.docs.splice(i,1)[0];
  go(TYPES[d.ty].liste); toast('Brouillon supprimé', d.n, 'ok'); };
/* Fonctions de calcul partagées avec la commande mobile (ext-mobile.js) : mêmes règles que les documents de vente */
W.DV_API = {TYPES:TYPES, calcPrev:calcPrev, recalc:recalc, appliquerRegles:appliquerRegles, condsArt:condsArt, uniteArt:uniteArt,
  grDefaut:grDefaut, cptDefaut:cptDefaut, libGr:libGr, libCpt:libCpt, taxeClient:taxeClient, txArt:txArt, tauxLib:tauxLib, txLib:txLib,
  htL:htL, ttcL:ttcL, prochainNo:prochainNo, court:court, CATS:CATS,
  sansCours:sansCours, msgSansCours:msgSansCours, optsDevise:optsDevise, coursTxt:coursTxt, hintCours:hintCours, fixerCours:fixerCours, saisirCours:saisirCours,
  majBrouillons:majBrouillons, toastDevise:toastDevise, toastDateCours:toastDateCours,
  coursDe:coursDe, symb:symb, FM:FM, rndD:rndD, enDevise:enDevise, champsDevise:champsDevise, contreValeur:contreValeur,
  majContreValeur:majContreValeur, changerDevise:changerDevise, coursALaDate:coursALaDate, champDate:champDate, dateOk:dateOk, coursPropose:coursPropose, BASE:BASE,
  tableLignes:tableLignes, saisieLigne:saisieLigne, majLigneAff:majLigneAff, majPrevAr:majPrevAr, btnChamps:btnChamps, MD:MD, choixTypes:choixTypes,
  voir:voir, ref2De:ref2De, consoSel:consoSel, consoSvc:consoSvc, consoLigne:consoLigne, brouillon:brouillon, fixerClient:fixerClient, RELIQ:RELIQ, QORIG:QORIG, QREF_K:QREF_K, QREF_LIB:QREF_LIB, qRefK:qRefK, qOrig:qOrig, qRef:qRef, qEcart:qEcart};
})();
