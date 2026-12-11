/* ══════════════════════════════════════════════════════════════════
   PARAMÉTRAGE › CONSOMMATEURS — référentiel unique des consommateurs (X.col)
   Types : Vendeur (code interne « Commercial »), Acheteur, Livreur, Chauffeur, Recouvreur,
           Responsable dépôt, Agent de sécurité (code « Sécurité ») ; « Simple » = aucun type métier.
   Un consommateur peut cumuler plusieurs types ; « Simple » est exclusif.
   Les conducteurs de Logistique (types Chauffeur / Livreur, fiche conducteur et FLEET) sont les mêmes
   consommateurs : ils sont visibles et modifiables ici.
   Impact : les fonctionnalités lisent ce référentiel via collabs(types) (actifs seulement) :
     tournées commerciales, plans de recouvrement, demandes d'achat, encaissement livreur, application
     mobile (modules selon les types), conducteurs, capacité de livraison. Retirer un type, désactiver
     ou renommer un consommateur engagé dans un élément ouvert est refusé.
   Compte d'accès Shop : un consommateur qui a un compte d'accès à Shop (utilisateur d'un profil, ROLES) le reçoit
   par affectation MANUELLE sur sa fiche (c.compte = clé du compte) ; pas de rapprochement par le nom ;
   un compte n'est affecté qu'à un seul consommateur. API : compteDeCollab(nom), collabDeCompte(compte).
   Données : X.col = [{code, n, u, f:[types], tel, actif, compte}] ; X.colP = filtres.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window; if(!X.col) return;
const R = '/parametrage/collaborateurs';
const TYPES = [['Commercial','Vendeur'],['Acheteur','Acheteur'],['Livreur','Livreur'],['Chauffeur','Chauffeur'],['Recouvreur','Recouvreur'],
               ['Responsable dépôt','Responsable dépôt'],['Sécurité','Agent de sécurité'],['Externe','Externe']];
const TK = {'Commercial':'i','Acheteur':'w','Livreur':'o','Chauffeur':'o','Recouvreur':'d','Responsable dépôt':'n','Sécurité':'n','Externe':'w'};
const libT = k => (TYPES.find(t=>t[0]===k)||[k,k])[1];
const qs = s => "'"+String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
const actif = c => c.actif!==false;
/* ── Services (Paramétrage › Consommateur › Services) : X.svc = [{c, n, actif}] ; le consommateur porte c.svc = code ── */
X.svc = X.svc || [['DIR','Direction'],['ADM','Administration et finances'],['COM','Commercial'],['ACH','Achats'],['LOG','Logistique'],['MAG','Magasin'],['SEC','Sécurité']].map(s=>({c:s[0], n:s[1], actif:true}));
/* Données de démonstration : consommateurs de nature Consommateur (ajoutés une seule fois) */
if(!X.col.some(c=>c.nat==='Consommateur')) X.col.push(
  {code:'CON-0008', n:'Hery Rasolofo', u:'hrasolofo', f:[], tel:'034 12 456 78', actif:true, nat:'Consommateur', typC:'Personne physique'},
  {code:'CON-0009', n:'Lalao Ravelo', u:'lravelo', f:[], tel:'032 45 789 12', actif:true, nat:'Consommateur', typC:'Personne physique'},
  {code:'CON-0010', n:'Mamy Andrianaivo', u:'mandrianaivo', f:[], tel:'033 07 214 56', actif:false, nat:'Consommateur', typC:'Personne physique'},
  {code:'CON-0011', n:'Hôtel Colbert', u:'hcolbert', f:[], tel:'020 22 202 02', actif:true, nat:'Consommateur', typC:'Personne morale'},
  {code:'CON-0012', n:'Société Tana Services SARL', u:'tanaservices', f:[], tel:'020 22 345 67', actif:true, nat:'Consommateur', typC:'Personne morale'},
  {code:'CON-0013', n:'Association Fanantenana', u:'fanantenana', f:[], tel:'034 98 765 43', actif:true, nat:'Consommateur', typC:'Autres', typA:'Association'},
  {code:'CON-0014', n:'Commune urbaine d\'Antananarivo', u:'cua', f:[], tel:'020 22 200 00', actif:true, nat:'Consommateur', typC:'Autres', typA:'Collectivité territoriale'});
/* Données de démonstration : service des salariés sans service, déduit de leur premier type métier */
const SVC_TYPE = {'Commercial':'COM','Recouvreur':'ADM','Acheteur':'ACH','Livreur':'LOG','Chauffeur':'LOG','Responsable dépôt':'MAG','Sécurité':'SEC'};
X.col.forEach(c=>{ if(!c.svc && (c.nat||'Salarié')==='Salarié' && (c.f||[]).length) c.svc = SVC_TYPE[c.f[0]] || ''; });
/* Données de démonstration : consommateur des sorties de stock reprises (ext-stock-docs.js, chargé avant), si absent */
const SOR_COL = {'SOR-2026-0041':'Association Fanantenana','SOR-2026-0043':'Naina Rabe','SOR-2026-0044':'Solo Rabary',
                 'SOR-2026-0045':'Hery Randriam','SOR-2026-0046':'Hôtel Colbert','SOR-2026-0047':'Lova Andry'};
((X.sd&&X.sd.docs&&X.sd.docs.sorties)||[]).forEach(d=>{ if(!d.collab && SOR_COL[d.n] && X.col.some(c=>c.n===SOR_COL[d.n])) d.collab = SOR_COL[d.n]; });
const RS = '/parametrage/services';
const svcDe = c => X.svc.find(s=>s.c===c) || null;
const svcLib = c => { const s=svcDe(c); return s ? s.n : (c||''); };
W.services = avecInactifs => X.svc.filter(s=>avecInactifs||s.actif!==false);
W.serviceLib = svcLib;
const slug = n => String(n).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().split(/\s+/).map((w,i,a)=>i<a.length-1?w[0]:w).join('').replace(/[^a-z0-9]/g,'');

/* ── Comptes d'accès Shop (utilisateurs des profils) : affectés MANUELLEMENT au consommateur ──
   Aucun rapprochement automatique par le nom ; un compte n'est affecté qu'à un seul consommateur (c.compte). */
const COMPTES = () => Object.keys(typeof ROLES!=='undefined'?ROLES:{}).map(k=>({id:k, nom:ROLES[k].u, profil:ROLES[k].n, login:slug(ROLES[k].u)}));
const compteDe = id => COMPTES().find(a=>a.id===id) || null;
W.compteDeCollab = n => { const c=X.col.find(x=>x.n===n); return c&&c.compte ? compteDe(c.compte) : null; };
W.collabDeCompte = id => X.col.find(c=>c.compte===id) || null;

/* ── API du référentiel : utilisée par les fonctionnalités ── */
W.collabs = (types, avecInactifs) => X.col.filter(c=>(avecInactifs||actif(c)) && (!types || types.some(t=>(c.f||[]).includes(t))));
W.collabNoms = types => W.collabs(types).map(c=>c.n);
const codeNormalise = v => String(v||'').trim().toUpperCase();
W.consoCodeControle = (v, actuel) => { const code=codeNormalise(v), doublon=X.col.some(c=>c!==actuel && codeNormalise(c.code)===code), format=/^[A-Z0-9][A-Z0-9./-]{0,19}$/.test(code);
  return {code:code, doublon:doublon, format:format, ok:!!code&&format&&!doublon}; };
const consoLib = c => c.code ? c.code+' — '+c.n : c.n;
W.libTypeCollab = libT;
/* Type et service d'un consommateur, affichés en lecture seule sur les documents (sortie de stock, document interne) */
/* Type affiché : consommateur → Personne physique / Personne morale / précision de « Autres » ; salarié → types métier, sinon Simple */
const typeLib = c => (c.nat||'Salarié')==='Consommateur' ? (c.typC==='Autres'?(c.typA||'Autres'):(c.typC||'Consommateur externe'))
  : (c.f||[]).length ? c.f.map(libT).join(', ') : 'Simple';
W.collabLibelle = n => { const c=X.col.find(x=>x.n===n); return c?consoLib(c):n||''; };
W.collabInfo = n => { const c=X.col.find(x=>x.n===n); return c ? {code:c.code||'', type:typeLib(c), svc:c.svc?svcLib(c.svc):''} : {code:'', type:'', svc:''}; };

/* ── Champ « consommateur » des documents (vendeur, acheteur, consommateur de sortie de stock) ──
   Liste des consommateurs actifs des types demandés (tous si types = null) ; une valeur déjà saisie hors liste
   (inactif, ancien nom) reste affichée. Valeur par défaut : le consommateur relié au compte Shop connecté
   s'il a le type demandé. opts.externe : création d'un consommateur externe depuis le document. */
W.collabDefaut = types => { const c=W.collabDeCompte&&W.collabDeCompte(S.role); return c && actif(c) && (!types || types.some(t=>(c.f||[]).includes(t))) ? c.n : ''; };
const COL_EXT = '+ Nouveau consommateur externe…';
/* Saisie d'un consommateur : la valeur doit correspondre à un consommateur du référentiel (sans tenir compte des accents ni de la casse) ; sinon l'ancienne valeur est rétablie */
W.colSaisie = (el, types, val, ok, ext) => { const v=el.value.trim();
  if(!v) return ok('');
  if(v===COL_EXT){ el.value=val; return ext&&ext(); }
  const sep=v.indexOf(' — '), code=sep<0?v:v.slice(0,sep), L=W.collabs(types);
  const c=L.find(x=>codeNormalise(x.code)===codeNormalise(v)) || L.find(x=>sep>=0&&codeNormalise(x.code)===codeNormalise(code))
    || L.find(x=>x.n===v) || L.find(x=>sansAccent(x.n).toLowerCase()===sansAccent(v).toLowerCase());
  if(!c){ el.value=val; return toast('Consommateur introuvable','« '+v+' » ne correspond à aucun consommateur actif : choisissez-en un dans la liste proposée.','err'); }
  ok(c.n); };
W.collabChamp = (lib, types, val, onch, edit, opts) => { opts=opts||{}; const L=W.collabs(types);
  const choisi=X.col.find(c=>c.n===val);
  if(!edit) return '<div class="f"><label>'+lib+'</label><input value="'+esc(W.collabLibelle(val)||'—')+'" readonly>'+(opts.hint?'<span class="hint">'+opts.hint+'</span>':'')+'</div>';
  const cb = opts.externe ? "colExterne(function(n){ "+onch.replace(/this\.value/g,'n')+" })" : '';
  /* opts.saisie : saisie avec suggestions (au lieu de la liste déroulante) ; tout extrait du nom, du type ou du service filtre les consommateurs proposés */
  if(opts.saisie){ const ty=JSON.stringify(types||null), ext=opts.externe ? 'function(){ '+cb+' }' : 'null',
      h='colSaisie(this,'+ty+','+qs(val||'')+',function(n){ '+onch.replace(/this\.value/g,'n')+' },'+ext+')';
    const sel=choisi?W.collabLibelle(val):val||'';
    return '<div class="f"><label>'+lib+(opts.req?' <span class="req">*</span>':'')+'</label><input list="col-dl" autocomplete="off" value="'+esc(sel)+'" placeholder="Saisir un code ou un nom…" onchange="'+h.replace(/"/g,'&quot;')+'">'
      +'<datalist id="col-dl">'+L.map(c=>'<option value="'+esc(consoLib(c))+'" label="'+esc(typeLib(c)+(c.svc?' · '+svcLib(c.svc):''))+'"></option>').join('')+(opts.externe?'<option value="'+COL_EXT+'"></option>':'')+'</datalist>'
      +(opts.hint?'<span class="hint">'+opts.hint+'</span>':'')+'</div>'; }
  return '<div class="f"><label>'+lib+(opts.req?' <span class="req">*</span>':'')+'</label><select style="width:100%" onchange="'
      +(opts.externe ? "if(this.value==='__ext'){ this.value="+qs(val||'').replace(/"/g,'&quot;')+"; "+cb.replace(/"/g,'&quot;')+"; return; } " : '')+onch.replace(/"/g,'&quot;')+'">'
    +'<option value="">— Non renseigné —</option>'
    +(val && !L.some(c=>c.n===val) ? '<option value="'+esc(val)+'" selected>'+esc(W.collabLibelle(val)||val)+' (hors référentiel ou inactif)</option>' : '')
    +L.map(c=>'<option value="'+esc(c.n)+'"'+(c.n===val?' selected':'')+'>'+esc(W.collabLibelle(c.n))+(!types?' · '+typeLib(c):'')+'</option>').join('')
    +(opts.externe ? '<option value="__ext">+ Nouveau consommateur externe…</option>' : '')+'</select>'
    +(opts.hint?'<span class="hint">'+opts.hint+'</span>':'')+'</div>'; };
/* Création d'un consommateur externe depuis un document (type « Externe ») */
let cbExterne = null;
W.colExterne = cb => { cbExterne = cb; modal('col-externe'); };
xmodal('col-externe', ()=>({s:'m', t:'Nouveau consommateur externe',
  b:xnote('Personne extérieure à l\'entreprise (prestataire, transporteur, client qui enlève…). Elle est créée dans Paramétrage › Consommateurs avec le type <b>Externe</b>.','i')
    +'<div class="frow fr3" style="margin-top:10px">'+fld('Code consommateur','',{req:1,k:'xcode',ph:'CON-0019',hint:'Unique · lettres, chiffres, point, tiret ou barre oblique'})+fld('Nom','',{req:1,k:'xn'})+fld('Société / organisme','',{k:'xs'})+'</div>'
    +'<div class="frow fr2">'+fld('Téléphone','',{k:'xt'})+fld('Pièce d\'identité','',{k:'xi',ph:'CIN, passeport…'})+'</div>',
  f:xpied(1,'colExterneOk()','Créer et sélectionner')}));
W.colExterneOk = () => { const m=document.querySelector('#overlay .mod'), g=k=>((m.querySelector('[data-k='+k+']')||{}).value||'').trim(), n=g('xn');
  if(!n) return toast('Nom obligatoire','Saisissez le nom du consommateur externe','err');
  if(X.col.some(c=>c.n.toLowerCase()===n.toLowerCase())) return toast('Consommateur déjà existant', n+' : choisissez-le dans la liste','err');
  const controle=W.consoCodeControle(g('xcode'));
  if(!controle.code) return toast('Code consommateur obligatoire','Saisissez un code unique pour ce consommateur externe','err');
  if(!controle.format) return toast('Code consommateur invalide','20 caractères maximum : lettres, chiffres, point, tiret ou barre oblique.','err');
  if(controle.doublon) return toast('Code consommateur déjà utilisé',controle.code+' est déjà attribué à un consommateur.','err');
  let u=slug(n); while(X.col.some(c=>c.u===u)) u+='1';
  X.col.push({code:controle.code, n:n, u:u, f:['Externe'], tel:g('xt'), societe:g('xs'), piece:g('xi'), actif:true});
  closeModal(); const cb=cbExterne; cbExterne=null; if(cb) cb(n); render();
  toast('Consommateur externe créé', controle.code+' · '+n+(g('xs')?' · '+g('xs'):'')+' · sélectionné sur le document','ok'); };

/* ── Utilisations d'un consommateur dans les fonctionnalités (ouv = engagements en cours) ── */
const ST_ = () => W.ENC_ST || {LET:'Encaissé et lettré', RECU:'Reçu en caisse'};
function usages(n){ const U=[], T=(W.TRN_API&&W.TRN_API.T)||[];
  const tr=T.filter(t=>t.com===n); if(tr.length) U.push({t:['Commercial','Livreur'], lib:'Tournées commerciales', nb:tr.length, ouv:tr.filter(t=>t.st==='Ouverte').length, r:'/ventes/tournee-instantanee'});
  const ve=(X.veh||[]).filter(v=>v.ch===n); if(ve.length) U.push({t:['Chauffeur','Livreur'], lib:'Véhicules (chauffeur habituel) : '+ve.map(v=>v.im).join(', '), nb:ve.length, ouv:ve.length, r:'/logistique/vehicules'});
  const en=(X.enc||[]).filter(e=>e.lv===n); if(en.length) U.push({t:['Livreur','Chauffeur'], lib:'Encaissement livreur', nb:en.length, ouv:en.filter(e=>e.st==='Saisi'||e.st===ST_().LET).length, r:'/logistique/encaissements'});
  const pl=((X.rp&&X.rp.list)||[]).filter(P=>P.rv===n); if(pl.length) U.push({t:['Recouvreur'], lib:'Plans de recouvrement : '+pl.map(P=>P.n).join(', '), nb:pl.length, ouv:pl.filter(P=>P.st===0||P.st===1).length, r:'/logistique/recouvrement'});
  const er=(X.encRec||[]).filter(e=>e.rv===n); if(er.length) U.push({t:['Recouvreur'], lib:'Encaissements du recouvrement', nb:er.length, ouv:er.filter(e=>e.st===ST_().LET).length, r:'/reglements/caisse-itinerante'});
  const cl=((X.cci&&X.cci.list)||[]).filter(P=>String(P.enc).split(', ').includes(n)); if(cl.length) U.push({t:[], lib:'Clôtures caisse itinérante', nb:cl.length, ouv:0, r:'/reglements/caisse-itinerante'});
  /* documents : vendeur (vente), acheteur (achat), consommateur (sortie de stock) ; brouillons = en cours */
  const dv=(DB.docs||[]).filter(d=>d.vendeur===n); if(dv.length) U.push({t:['Commercial'], lib:'Documents de vente (vendeur)', nb:dv.length, ouv:dv.filter(d=>d.e===1).length, r:'/ventes/documents'});
  const da=(DB.achats||[]).filter(d=>d.acheteur===n); if(da.length) U.push({t:['Acheteur'], lib:'Documents d\'achat (acheteur)', nb:da.length, ouv:da.filter(d=>d.e===1).length, r:'/achats/documents'});
  const ds=((X.sd&&X.sd.docs&&X.sd.docs.sorties)||[]).filter(d=>d.collab===n); if(ds.length) U.push({t:[], lib:'Sorties de stock (consommateur)', nb:ds.length, ouv:ds.filter(d=>d.st==='Brouillon').length, r:'/stocks/sorties'});
  return U; }
const ouverts = n => usages(n).filter(u=>u.ouv>0);
/* ── État de l'écran ── */
const P = X.colP = X.colP || {q:'', t:'*', act:'1', cpt:'*'};
const compteHtml = c => { const a=c.compte&&compteDe(c.compte);
  return a ? '<div class="mini">🔑 Compte Shop <b>'+esc(a.nom)+'</b> · '+esc(a.profil)+'</div>' : '<div class="mini">Sans compte Shop</div>'; };
W.colF = (k,v) => { P[k]=v; render(); };
/* Nature du consommateur : c.nat ('Salarié' par défaut), c.typC (consommateur), c.typA (précision si « Autres ») */
const NATS = ['Salarié','Consommateur'], NAT_LIB = {'Salarié':'Consommateur interne','Consommateur':'Consommateur externe'}, NAT_ONG = {'Salarié':'Consommateurs internes','Consommateur':'Consommateurs externes'}, TYPES_C = ['Personne physique','Personne morale','Autres'];
X.colRef = {types:TYPES, nat:NAT_LIB, typesC:TYPES_C};   /* repris par l'import Excel (ext-docs-import.js) */
const natDe = c => (c&&c.nat)||'Salarié';
const typesHtml = c => natDe(c)==='Consommateur' ? xb('Consommateur externe','w')+' <span class="mini">'+esc(c.typC==='Autres'?(c.typA||'Autres'):(c.typC||''))+'</span>' : (c.f||[]).length ?c.f.map(f=>xb(libT(f), TK[f]||'n')).join(' ') : xb('Simple','n');

/* Onglets : nature (Toutes / Consommateurs internes / Consommateurs externes), puis types de la nature choisie */
W.colNatF = v => { P.nat=v; P.t='*'; render(); };
const okNat = c => !P.nat || P.nat==='*' || natDe(c)===P.nat;
const okType = (c,t) => t==='*' || (TYPES_C.includes(t) ? natDe(c)==='Consommateur' && c.typC===t
  : natDe(c)!=='Consommateur' && (t==='Simple' ? !(c.f||[]).length : (c.f||[]).includes(t)));
function liste(){ const q=sansAccent(P.q||'').toLowerCase(), cons=P.nat==='Consommateur';
  const L=X.col.filter(c=>(P.act==='*'||(P.act==='1'?actif(c):!actif(c)))
    && okNat(c) && okType(c,P.t)
    && (!P.cpt || P.cpt==='*' || (P.cpt==='1' ? !!c.compte : !c.compte))
    && (!P.svc || P.svc==='*' || (P.svc==='-' ? !c.svc : c.svc===P.svc))
    && (!q || sansAccent((c.code||'')+' '+c.n+' '+(c.u||'')+' '+(c.f||[]).map(libT).join(' ')).toLowerCase().includes(q)));
  const nb = t => X.col.filter(c=>actif(c) && okNat(c) && okType(c,t)).length;
  const nbN = n => X.col.filter(c=>actif(c) && (n==='*' || natDe(c)===n)).length;
  return xnote('Référentiel unique des consommateurs. Les <b>types</b> déterminent les listes de choix des fonctionnalités (vendeur d\'une tournée, acheteur d\'une demande d\'achat, livreur d\'un encaissement, recouvreur d\'un plan…) et les modules de l\'application mobile. Les <b>conducteurs</b> de Logistique sont les consommateurs de type Chauffeur ou Livreur.','i')
    +'<div class="tabsl">'+[['*','Toutes natures']].concat(NATS.map(n=>[n,NAT_ONG[n]])).map(x=>'<button class="tabl'+((P.nat||'*')===x[0]?' on':'')+'" onclick="colNatF(\''+x[0]+'\')">'+x[1]+' <span class="mini">'+nbN(x[0])+'</span></button>').join('')+'</div>'
    +'<div class="tabsl" style="margin-top:8px">'+[['*','Tous',nb('*')]].concat(cons ? TYPES_C.map(t=>[t,t,nb(t)]) : TYPES.map(t=>[t[0],t[1],nb(t[0])]).concat([['Simple','Simple',nb('Simple')]]))
      .map(x=>'<button class="tabl'+(P.t===x[0]?' on':'')+'" onclick="colF(\'t\',\''+x[0]+'\')">'+x[1]+' <span class="mini">'+x[2]+'</span></button>').join('')+'</div>'
    +'<div class="filters" style="margin-top:12px"><div class="f"><label>Recherche</label><input value="'+esc(P.q)+'" placeholder="Code, nom, identifiant, type" style="width:240px" onchange="colF(\'q\',this.value)"></div>'
    +'<div class="f"><label>Statut</label>'+xsel([['1','Actifs'],['0','Inactifs'],['*','Tous']],P.act,"colF('act',this.value)",'140px')+'</div>'
    +'<div class="f"><label>Compte d\'accès Shop</label>'+xsel([['*','Tous'],['1','Avec compte'],['0','Sans compte']],P.cpt||'*',"colF('cpt',this.value)",'150px')+'</div>'
    +'<div class="f"><label>Service</label>'+xsel([['*','Tous'],['-','Sans service']].concat(X.svc.map(s=>[s.c,s.n])),P.svc||'*',"colF('svc',this.value)",'190px')+'</div></div>'
    +'<div class="rg-tab conso-list">'+xtable(['','Code consommateur','Consommateur','Service','Types','Conducteur','Utilisé dans','Statut',''], L.map(c=>{ const U=usages(c.n), dx=(X.dx||{})[c.n]||{}, drv=(c.f||[]).some(f=>f==='Chauffeur'||f==='Livreur'), vh=(X.veh||[]).filter(v=>v.ch===c.n).map(v=>v.im);
      return ['<svg class="conso-code-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M6.5 16c.5-2 4.5-2 5 0M14 9h4M14 13h4"/></svg>',
        '<span class="conso-code">'+esc(c.code||'À renseigner')+'</span>',
        '<a href="javascript:void 0" onclick="modal(\'col-fiche\','+qs(c.n)+')"><b>'+esc(c.n)+'</b></a><div class="mini mono">'+esc(c.u||'—')+(c.tel||dx.tel?' · '+esc(c.tel||dx.tel):'')+'</div>'+compteHtml(c)+(c.src==='FLEET'?'<div class="mini">importé de FLEET</div>':''),
        c.svc?esc(svcLib(c.svc)):'<span class="mini">—</span>', typesHtml(c),
        drv ? '<span class="mini">Véhicule '+esc(vh.join(', ')||dx.veh||'—')+'<br>Permis '+esc(dx.cat||'—')+(dx.exp?' · '+esc(dx.exp):'')+'</span>'
            +(W.dBadge?'<div>'+W.dBadge(c.n)+'</div>':'')+'<div>'+xbtn('Fiche conducteur','modal(\'fli-drv\','+qs(c.n)+')','s',1)+'</div>' : '<span class="mini">—</span>',
        U.length ? U.map(u=>'<div class="mini"><a href="#'+u.r+'">'+esc(u.lib)+'</a> · '+u.nb+(u.ouv?' <b style="color:var(--warn)">('+u.ouv+' en cours)</b>':'')+'</div>').join('') : '<span class="mini">aucune utilisation</span>',
        actif(c)?xb('Actif','o'):xb('Inactif','n'), xbtn('Modifier','modal(\'col-fiche\','+qs(c.n)+')','s',1)]; }),
      '<span>'+L.length+' consommateur(s)</span>')+'</div>'; }

xscr(R,'Consommateurs',['Paramétrage','Consommateurs'],'REFERENTIEL_GESTION',()=>{

  return liste();
},{sub:'Vendeurs, acheteurs, livreurs, chauffeurs, recouvreurs et consommateurs simples · plusieurs types possibles',
   acts:()=>xbtn('Nouveau consommateur','modal(\'col-fiche\',\'\')','p')});

/* ── Conducteur : un consommateur Chauffeur / Livreur EST un conducteur de Logistique › Conducteurs ──
   Même fiche que « Ajouter un conducteur » (matricule, site, catégories et validité du permis).
   Liaison FLEET : un conducteur repris de FLEET a son identité et son permis en lecture seule (FLEET fait foi) ;
   en mode « Shop lié à FLEET », un conducteur créé ici est publié automatiquement dans FLEET. */
const estConducteur = types => types.some(t=>t==='Chauffeur'||t==='Livreur');
const SITES_C = ['Antananarivo','Toamasina','Mahajanga'];
function blocConducteur(c, dx){ const n=c?c.n:'', lie=!!(c && W.dLieFleet && W.dLieFleet(n)), voir=c&&estConducteur(c.f||[]);
  const ro = (k,val) => fld(k,val||'—',{ro:1});
  return '<div id="col-drv" style="margin-top:14px;padding:12px;border:1px solid var(--line);border-radius:10px;'+(voir?'':'display:none')+'">'
    +'<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Conducteur (Logistique › Conducteurs)</b>'
    +(c&&W.dBadge&&voir?'<span>'+W.dBadge(n)+'</span>':'')+'</div>'
    +(lie ? xnote('Conducteur lié à FLEET : identité et permis repris de FLEET (lecture seule).','i')
          : '<div class="mini" style="margin:4px 0 8px">Fiche conducteur créée ou mise à jour avec le consommateur'+(W.dModeFleet&&W.dModeFleet()?' · <b>publiée automatiquement dans FLEET</b> (Shop lié à FLEET)':' · Shop autonome : publication dans FLEET par « Synchroniser avec FLEET »')+'.</div>')
    +'<div class="frow fr4">'+(lie ? ro('Matricule',dx.mat)+ro('Site',dx.site)+ro('Catégories de permis',dx.cat)+ro('Permis valide jusqu’au',dx.exp)
      : fld('Matricule',dx.mat&&dx.mat!=='—'?dx.mat:'',{k:'dm'})+fld('Site','',{sel:SITES_C,val:dx.site||SITES_C[0],k:'ds'})
        +fld('Catégories de permis',dx.cat||'B',{k:'dc'})
        +'<div class="f"><label>Permis valide jusqu’au <span class="req">*</span></label><input type="date" data-k="dx" value="'+esc(dx.exp||'')+'"></div>')+'</div></div>'; }

/* ── Fiche consommateur (création / modification) ── */
xmodal('col-fiche', n=>{ const c=n?X.col.find(x=>x.n===n):null, U=c?usages(c.n):[], lie=U.length>0, dx=c?((X.dx||{})[c.n]||{}):{};
  const f=c?(c.f||[]):[], simple=c?!f.length:false, nat=natDe(c);
  const ck = (k,lib,on) => '<label class="perm" style="margin:0"><input type="checkbox" data-ct="'+esc(k)+'"'+(on?' checked':'')+' onchange="colTypeCk(this)"> <span>'+esc(lib)+'</span></label>';
  return {s:'l', t:c?'Consommateur · '+c.n:'Nouveau consommateur',
    b:'<div class="frow fr4">'+fld('Code consommateur',c?(c.code||''):'',{req:1,k:'ccode',ph:'CON-0019',hint:'Unique · 20 caractères maximum'})
      +fld('Nom',c?c.n:'',Object.assign({req:1,k:'cn'},lie?{ro:1,hint:'Utilisé dans des fonctionnalités : non modifiable'}:{}))
      +fld('Identifiant application mobile',c?(c.u||''):'',{k:'cu',hint:'Connexion à l\'application mobile'})+fld('Téléphone',c?(c.tel||dx.tel||''):'',{k:'ct'})+'</div>'
      /* service : liste alimentée par Paramétrage › Consommateur › Services (actifs ; le service actuel reste affiché s'il est désactivé) */
      +'<div class="f" style="margin-top:12px"><label>Service</label><select data-k="csvc" style="width:100%"><option value="">— Aucun service —</option>'
      +X.svc.filter(s=>s.actif!==false||(c&&c.svc===s.c)).map(s=>'<option value="'+esc(s.c)+'"'+(c&&c.svc===s.c?' selected':'')+'>'+esc(s.n)+(s.actif===false?' (inactif)':'')+'</option>').join('')+'</select>'
      +'<span class="hint">Liste gérée dans <a href="#'+RS+'" onclick="closeModal()">Paramétrage › Consommateur › Services</a></span></div>'
      /* compte d'accès Shop : choisi manuellement ; un compte déjà affecté à un autre consommateur n'est pas proposé */
      +'<div class="f" style="margin-top:12px"><label>Compte d\'accès Shop</label><select data-k="ccpt" style="width:100%"><option value="">Aucun compte (pas d\'accès à Shop)</option>'
      +COMPTES().map(a=>{ const pris=X.col.find(x=>x!==c && x.compte===a.id);
        return '<option value="'+a.id+'"'+(c&&c.compte===a.id?' selected':'')+(pris?' disabled':'')+'>'+esc(a.nom)+' · profil '+esc(a.profil)+' · '+esc(a.login)+(pris?' (affecté à '+esc(pris.n)+')':'')+'</option>'; }).join('')+'</select>'
      +'<span class="hint">Affectation manuelle (Paramétrage › Utilisateurs) · un compte par consommateur</span></div>'
      /* Nature : Salarié → types métier actuels ; Consommateur → Personne physique, Personne morale ou Autres (précisé) */
      +'<div class="f" style="margin-top:12px"><label>Nature <span class="req">*</span></label><div style=\"display:flex;gap:16px;flex-wrap:wrap\">'
      +NATS.map(x=>'<label class=\"perm\" style=\"margin:0\"><input type=\"checkbox\" data-cn=\"'+x+'\"'+(x===nat?' checked':'')+' onchange=\"colNat(this)\"> <span>'+NAT_LIB[x]+'</span></label>').join('')+'</div>'
      +'<span class="hint">Une seule nature à la fois · « Consommateur externe » n\'a pas de type métier</span></div>'
      +'<div id="col-sal" style="'+(nat==='Salarié'?'':'display:none')+'">'
      +'<div class="f" style="margin-top:12px"><label>Types <span class="req">*</span></label><div style="display:flex;gap:16px;flex-wrap:wrap">'
      +TYPES.map(t=>ck(t[0],t[1],f.includes(t[0]))).join('')+ck('Simple','Simple (aucun type métier)',simple||!c)+'</div>'
      +'<span class="hint">Plusieurs types possibles · « Simple » exclut les autres types</span></div>'
      +blocConducteur(c, dx)+'</div>'
      +'<div id="col-cons" style="'+(nat==='Consommateur'?'':'display:none')+'"><div class="f" style="margin-top:12px"><label>Type <span class="req">*</span></label><div style="display:flex;gap:16px;flex-wrap:wrap">'
      +TYPES_C.map(t=>'<label class="perm" style="margin:0"><input type="radio" name="col-tc" value="'+t+'"'+(((c&&c.typC)||'Personne physique')===t?' checked':'')+' onchange="colNat(this)"> <span>'+t+'</span></label>').join('')+'</div></div>'
      +'<div id="col-autre" style="margin-top:10px;'+((c&&c.typC)==='Autres'?'':'display:none')+'">'+fld('Préciser le type',c?(c.typA||''):'',{req:1,k:'cta',ph:'Association, administration…'})+'</div></div>'
      +'<div style="margin-top:12px"><label class="perm"><input type="checkbox" data-k="cact"'+(!c||actif(c)?' checked':'')+'> <span>Actif (proposé dans les listes de choix)</span></label></div>'
      +(U.length?'<div style="margin-top:12px"><b>Utilisé dans</b>'+U.map(u=>'<div class="mini">'+esc(u.lib)+' · '+u.nb+(u.ouv?' · <b style="color:var(--warn)">'+u.ouv+' en cours</b>':'')+'</div>').join('')+'</div>':''),
    f:xpied(1,'colSave('+qs(n||'')+')', c?'Enregistrer':'Créer le consommateur')}; });
/* Nature : affiche les types salarié ou consommateur ; le champ « Préciser » suit le choix « Autres » */
W.colNat = el => { const m=el.closest('.mod')||document;
  /* cases exclusives : cocher une nature décoche l'autre ; la nature reste obligatoire (on ne peut pas tout décocher) */
  if(el.hasAttribute('data-cn')){ if(el.checked) m.querySelectorAll('[data-cn]').forEach(x=>{ if(x!==el) x.checked=false; }); else el.checked=true; }
  const cons=!!(m.querySelector('[data-cn="Consommateur"]')||{}).checked, tc=m.querySelector('[name="col-tc"]:checked');
  m.querySelector('#col-sal').style.display=cons?'none':''; m.querySelector('#col-cons').style.display=cons?'':'none';
  m.querySelector('#col-autre').style.display=cons&&tc&&tc.value==='Autres'?'':'none'; };
/* « Simple » est exclusif des types métier */
W.colTypeCk = el => { const m=el.closest('.mod')||document;
  if(el.checked){ if(el.getAttribute('data-ct')==='Simple') m.querySelectorAll('[data-ct]').forEach(x=>{ if(x!==el) x.checked=false; });
    else { const s=m.querySelector('[data-ct="Simple"]'); if(s) s.checked=false; } }
  /* section Conducteur visible dès que Chauffeur ou Livreur est coché */
  const d=m.querySelector('#col-drv'); if(d) d.style.display=estConducteur([...m.querySelectorAll('[data-ct]:checked')].map(x=>x.getAttribute('data-ct')))?'':'none'; };
W.colSave = n => { const m=document.querySelector('#overlay .mod'), g=k=>((m.querySelector('[data-k='+k+']')||{}).value||'').trim();
  const c=n?X.col.find(x=>x.n===n):null, nom=c&&usages(c.n).length?c.n:g('cn');
  const controle=W.consoCodeControle(g('ccode'),c);
  const nat=(m.querySelector('[data-cn]:checked')||{getAttribute:()=>'Salarié'}).getAttribute('data-cn'), cons=nat==='Consommateur', typC=cons?((m.querySelector('[name="col-tc"]:checked')||{}).value||''):'', typA=typC==='Autres'?g('cta'):'';
  /* consommateur : aucun type métier (n'apparaît pas dans les listes vendeur, livreur…) */
  const types=cons?[]:[...m.querySelectorAll('[data-ct]:checked')].map(x=>x.getAttribute('data-ct')).filter(t=>t!=='Simple');
  const simple=!!(m.querySelector('[data-ct="Simple"]')||{}).checked, act=!!(m.querySelector('[data-k=cact]')||{}).checked;
  if(!nom) return toast('Nom obligatoire','Saisissez le nom du consommateur','err');
  if(X.col.some(x=>x!==c && x.n.toLowerCase()===nom.toLowerCase())) return toast('Consommateur déjà existant', nom,'err');
  if(!controle.code) return toast('Code consommateur obligatoire','Saisissez un code unique pour chaque consommateur','err');
  if(!controle.format) return toast('Code consommateur invalide','20 caractères maximum : lettres, chiffres, point, tiret ou barre oblique.','err');
  if(controle.doublon) return toast('Code consommateur déjà utilisé',controle.code+' est déjà attribué à un consommateur.','err');
  if(cons && !typC) return toast('Type obligatoire','Consommateur externe : choisissez Personne physique, Personne morale ou Autres','err');
  if(typC==='Autres' && !typA) return toast('Type à préciser','Consommateur externe « Autres » : saisissez le type','err');
  if(!cons && !types.length && !simple) return toast('Type obligatoire','Cochez au moins un type, ou « Simple »','err');
  /* impact : engagement en cours incompatible avec le retrait d'un type ou la désactivation */
  if(c){ const bloq=ouverts(c.n).filter(u=>u.t.length && (!act || !u.t.some(t=>types.includes(t))));
    if(bloq.length) return toast('Consommateur engagé', c.n+' : '+bloq.map(u=>u.lib+' ('+u.ouv+' en cours)').join(' · ')+'. '+(!act?'Désactivation':'Retrait du type')+' impossible tant que ces éléments sont ouverts.','err'); }
  const id=g('cu')||slug(nom);
  if(X.col.some(x=>x!==c && x.u && x.u===id)) return toast('Identifiant déjà utilisé', id,'err');
  const cpt=g('ccpt'), autre=cpt&&X.col.find(x=>x!==c && x.compte===cpt);
  if(autre) return toast('Compte déjà affecté', 'Le compte « '+compteDe(cpt).nom+' » est affecté à '+autre.n+'. Un compte d\'accès Shop par consommateur.','err');
  /* conducteur : fiche obligatoire (permis) sauf conducteur repris de FLEET */
  const drv=estConducteur(types), lieF=!!(c && W.dLieFleet && W.dLieFleet(c.n)), nouveauDrv=drv && !(c && estConducteur(c.f||[]));
  const exp=g('dx');
  if(drv && !lieF && !/^\d{4}-\d{2}-\d{2}$/.test(exp)) return toast('Permis obligatoire','Conducteur (Chauffeur / Livreur) : indiquez la date de validité du permis','err');
  const avant=c?c.compte||'':'', ancien=c?c.n:'';
  const fiche={code:controle.code, n:nom, u:id, f:types, tel:g('ct'), actif:act, compte:cpt, svc:g('csvc'), nat:nat, typC:typC, typA:typA};
  if(c) Object.assign(c,fiche); else X.col.push(fiche);
  let fleet='';
  if(drv){ if(ancien && W.dRenommer) W.dRenommer(ancien, nom);
    if(!lieF && W.dEnregistrer) W.dEnregistrer(nom, {mat:g('dm'), tel:g('ct'), site:g('ds'), cat:g('dc'), exp:exp});
    if(!lieF && W.dModeFleet && W.dModeFleet() && W.dPublier && W.dPublier(nom)) fleet=' · publié dans FLEET'; }
  closeModal(); render(); toast(c?'Consommateur enregistré':'Consommateur créé', nom+' · '+(cons?'Consommateur externe · '+(typA||typC):types.length?types.map(libT).join(', '):'Simple')+(act?'':' · inactif')
    +(nouveauDrv?' · conducteur créé dans Logistique › Conducteurs':'')+fleet
    +(cpt!==avant?(cpt?' · compte Shop « '+compteDe(cpt).nom+' » affecté':' · compte Shop retiré'):''),'ok'); };

/* ── Écran Services : création, modification, désactivation ; suppression seulement si aucun consommateur ne l'utilise ── */
const nbSvc = c => X.col.filter(x=>x.svc===c).length;
xscr(RS,'Services',['Paramétrage','Services'],'REFERENTIEL_GESTION',()=>
  xnote('Services de l\'entreprise. Ils alimentent le champ <b>Service</b> de la fiche consommateur (<a href="#'+R+'">Consommateurs</a>). Un service désactivé n\'est plus proposé mais reste affiché sur les consommateurs qui l\'ont.','i')
  +'<div class="rg-tab">'+xtable(['Code','Service','>Consommateurs','Statut',''], X.svc.map(s=>{ const nb=nbSvc(s.c);
    return ['<span class="mono">'+esc(s.c)+'</span>','<b>'+esc(s.n)+'</b>', nb?'<a href="#'+R+'" onclick="colF(\'svc\','+qs(s.c).replace(/"/g,'&quot;')+')">'+nb+'</a>':'0',
      s.actif!==false?xb('Actif','o'):xb('Inactif','n'),
      '<div style="display:flex;gap:6px;white-space:nowrap">'+xbtn('Modifier','modal(\'svc-fiche\','+qs(s.c)+')','s',1)+(nb?'':xbtn('Supprimer','svcSuppr('+qs(s.c)+')','s',1))+'</div>']; }),
    '<span>'+X.svc.length+' service(s)</span>')+'</div>',
  {sub:'Liste des services affectés aux consommateurs', acts:()=>xbtn('Nouveau service','modal(\'svc-fiche\',\'\')','p')});
xmodal('svc-fiche', code=>{ const s=code?svcDe(code):null;
  return {s:'m', t:s?'Service · '+s.n:'Nouveau service',
    b:'<div class="frow fr2">'+fld('Code',s?s.c:'',Object.assign({req:1,k:'sc'},s&&nbSvc(s.c)?{ro:1,hint:'Utilisé par des consommateurs : non modifiable'}:{}))+fld('Libellé',s?s.n:'',{req:1,k:'sn'})+'</div>'
      +'<div style="margin-top:12px"><label class="perm"><input type="checkbox" data-k="sact"'+(!s||s.actif!==false?' checked':'')+'> <span>Actif (proposé sur la fiche consommateur)</span></label></div>',
    f:xpied(1,'svcSave('+qs(code||'')+')', s?'Enregistrer':'Créer le service')}; });
W.svcSave = code => { const m=document.querySelector('#overlay .mod'), g=k=>((m.querySelector('[data-k='+k+']')||{}).value||'').trim();
  const s=code?svcDe(code):null, c=(s&&nbSvc(s.c)?s.c:g('sc')).toUpperCase(), n=g('sn'), act=!!(m.querySelector('[data-k=sact]')||{}).checked;
  if(!c||!n) return toast('Champs obligatoires','Saisissez le code et le libellé du service','err');
  if(X.svc.some(x=>x!==s && x.c===c)) return toast('Code déjà utilisé', c,'err');
  if(X.svc.some(x=>x!==s && x.n.toLowerCase()===n.toLowerCase())) return toast('Service déjà existant', n,'err');
  if(s){ if(s.c!==c) X.col.forEach(x=>{ if(x.svc===s.c) x.svc=c; }); Object.assign(s,{c:c, n:n, actif:act}); } else X.svc.push({c:c, n:n, actif:act});
  closeModal(); render(); toast(s?'Service enregistré':'Service créé', n+(act?'':' · inactif'),'ok'); };
W.svcSuppr = code => { if(nbSvc(code)) return toast('Suppression impossible','Service affecté à des consommateurs : désactivez-le','err');
  X.svc=X.svc.filter(s=>s.c!==code); render(); toast('Service supprimé', code,'ok'); };

/* Menu Paramétrage : Consommateurs et Services après « Utilisateurs » (regroupés dans le sous-menu « Consommateur » par ext-menus.js) ;
   Logistique › Consommateurs renvoie vers ce référentiel */
(()=>{ const g=(typeof NAV!=='undefined'?NAV:[]).find(n=>n.id==='param'); if(!g||g.sub.some(s=>s[1]===R)) return;
  const i=g.sub.findIndex(s=>s[1]==='/parametrage/utilisateurs'); g.sub.splice(i>=0?i+1:g.sub.length, 0, ['Consommateurs',R], ['Services',RS]); })();
const sL=SCR['/logistique/collaborateurs']; if(sL){ const r0=sL.r; sL.r=function(){ return xnote('Référentiel des consommateurs et de leurs types : <a href="#'+R+'">Paramétrage › Consommateurs</a>. Les fonctions cochées ici sont les mêmes.','i')+r0.apply(this, arguments); }; }
})();
