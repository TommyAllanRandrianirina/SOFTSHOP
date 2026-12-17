/* ══════════════════════════════════════════════════════════════════
   RÉFÉRENTIELS DANS SUPABASE — sites, dépôts, devises et cours, unités, grilles tarifaires, articles, tiers
   Les écrans ne changent pas : ils lisent et modifient la mémoire (DB, X, ART_EXT, CAT_UNITES). Ce module la compare
   à la dernière version échangée et n'envoie que les lignes créées, modifiées ou supprimées, quel que soit l'écran.
   - Supabase non relié : rien n'est lu ni envoyé, la démonstration revient au rechargement, comme avant.
   - Supabase relié : les tables sont lues à l'ouverture et remplacent la démonstration. Ligne modifiée ici et pas encore
     envoyée : la version locale est gardée ; sinon celle de Supabase. Hors connexion : copie locale, envoi au retour.
   Non enregistrés, car calculés ou hors de ce lot : stock, CMUP, encours, emplacements et option WMS des dépôts.
   Tables : docs/supabase/referentiels.sql. Connexion et appels : js/stockage.js. Écran : ext-base-donnees.js.
   Chargé en dernier : la démonstration doit être complète.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, CACHE = 'softshop.referentiels.v1', PAS = 2000, REESSAI = 60000, PAGE = 1000, LOT = 500, SEP = '\u0001';

/* ── Conversions ── */
const txt = v => v==null || v==='' ? null : String(v);
const num = v => { if(v==null || v==='') return null; const n=typeof v==='number' ? v : xnum(v); return isFinite(n) ? n : null; };
const enIso = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m ? m[3]+'-'+m[2]+'-'+m[1] : null; };
const enFr = s => String(s).slice(0,10).split('-').reverse().join('/');
const trie = v => Array.isArray(v) ? v.map(trie) : v && typeof v==='object' ? Object.keys(v).sort().reduce((o,k)=>{ if(v[k]!==undefined) o[k]=trie(v[k]); return o; },{}) : v;
const canon = v => JSON.stringify(trie(v));
const copie = v => JSON.parse(JSON.stringify(v));
/* valeur reprise de la base : vide = '' pour un texte déjà présent, sinon champ laissé absent */
const mettre = (o, k, v) => { if(v!=null) o[k]=v; else if(k in o) o[k] = typeof o[k]==='string' ? '' : null; };
/* Champs d'une fiche sans colonne dédiée, regroupés dans « fiche » ; vides et valeurs par défaut non écrits */
const reste = (o, exclus, defaut) => { const r={}; Object.keys(o||{}).forEach(k=>{ const v=o[k];
  if(exclus[k] || v==null || v==='' || typeof v==='function' || (Array.isArray(v) && !v.length) || (defaut[k]!==undefined && canon(v)===canon(defaut[k]))) return; r[k]=copie(v); }); return r; };
const poserReste = (o, r, exclus) => { Object.keys(o).forEach(k=>{ if(exclus[k] || k in r) return;
  if(typeof o[k]==='string') o[k]=''; else if(Array.isArray(o[k])) o[k]=[]; else delete o[k]; }); Object.assign(o, copie(r)); };
/* Met des listes de la mémoire au niveau de la base, en gardant les objets déjà utilisés par les écrans */
function aligner(listes, R, cle, creer, maj){ const vus={};
  listes.forEach(L=>{ for(let i=L.length-1;i>=0;i--) if(!R.has(String(L[i][cle]))) L.splice(i,1); L.forEach(o=>{ vus[o[cle]]=o; }); });
  R.forEach((r,k)=>{ let o=vus[k]; if(!o){ o=creer(r); listes[0].push(o); } maj(o,r); }); }
const par = (R, k) => new Map(R.map(r=>[String(r[k]), r]));

/* ── Accès à la mémoire ── */
const tous = (A, B, k) => A.concat((B||[]).filter(x=>!A.some(y=>y[k]===x[k])));
const ARTICLES = () => tous(DB.articles, X.artPlus, 'r'), TIERS = () => tous(DB.tiers, X.clPlus, 'c');
const siteDe = v => X.sites.find(s=>siteEgal(s,v));
const uniteDe = v => { const u=String(v||'').toUpperCase(); if(!u) return null;
  return CAT_UNITES.find(x=>String(x.abreg).toUpperCase()===u || x.id==='U-'+u) || (u==='U' ? CAT_UNITES.find(x=>x.id==='U-PC') : null); };
const norme = s => sansAccent(String(s||'')).toUpperCase().replace(/[^A-Z0-9]/g,'');
const grilleDe = v => { const n=norme(v); return n ? X.grillesDef.find(g=>norme(g.libelle)===n || norme(g.code)===n) : null; };
/* Le lien (clé étrangère) est déduit du texte saisi. Modifié directement dans Supabase, c'est lui qui compte. */
const lien = (texte, code, trouver, cle, rendre) => { const x=trouver(texte); return !code || (x && x[cle]===code) ? texte : rendre(code) || texte; };

const ART_X = {cb:1, nature:1, actif:1}, ART_D = {suivi:true, modeStock:'cmup', consigneAuto:true, composition:[{art:'',qte:1}]};
const TX_T = {forme:'forme_juridique', commercial:'nom_commercial', tel2:'telephone_2', email:'email', web:'site_web', adresse:'adresse', region:'region', pays:'pays', nif:'nif', stat:'stat', rcs:'rcs',
  catCpt:'categorie_comptable', coll:'compte_collectif', aux:'compte_auxiliaire', mode:'mode_reglement'};
const TX_X = Object.assign({type:1, used:1, contacts:1, credit:1, remise:1, delai:1, actif:1}, TX_T);

/* ── Une entrée par table, parents avant enfants : lire = mémoire vers lignes, poser = lignes vers mémoire ── */
const TABLES = [
  {t:'sites', lb:'Sites', cle:['code'],
    lire:()=>X.sites.map(s=>({code:s.code, nom:s.nom||s.code, ville:txt(s.ville), adresse:txt(s.adresse), projet:txt(s.projet), actif:s.actif!==false, par_defaut:!!s.defaut})),
    poser:R=>aligner([X.sites], par(R,'code'), 'code', r=>({code:r.code, depot:''}), (s,r)=>Object.assign(s,{nom:r.nom, ville:r.ville||'', adresse:r.adresse||'', projet:r.projet||X.projActif, actif:r.actif, defaut:r.par_defaut}))},
  {t:'depots', lb:'Dépôts', cle:['code'],
    lire:()=>DB.depots.map(d=>{ const s=siteDe(d.site); return {code:d.c, libelle:d.n||d.c, type:txt(d.type), site:txt(d.site), site_code:s?s.code:null, defaut_du_site:!!(s && s.depot===d.c), categorie_stock:txt(d.catStock), actif:d.actif!==false}; }),
    poser:R=>{ DB.depStruct=DB.depStruct||{};
      aligner([DB.depots], par(R,'code'), 'c', r=>({c:r.code, wms:false}), (d,r)=>{ Object.assign(d,{n:r.libelle, type:r.type||'', actif:r.actif}); mettre(d,'catStock',r.categorie_stock);
        d.site = lien(r.site||'', r.site_code, siteDe, 'code', c=>(X.sites.find(s=>s.code===c)||{}).ville);
        if(!DB.depStruct[d.c]) DB.depStruct[d.c]={allees:[], bloq:{}, excl:{}, ajouts:[]}; });
      X.sites.forEach(s=>{ const r=R.find(x=>x.defaut_du_site && x.site_code===s.code); s.depot = r ? r.code : ''; }); }},
  {t:'devises', lb:'Devises', cle:['code'],
    lire:()=>X.devises.map(x=>({code:x.code, code_numerique:txt(x.num), libelle:x.lib||x.code, signe:txt(x.signe), decimales:x.dec!=null?+x.dec:2, principale:x.code===X.devPrincipale, actif:x.actif!==false})),
    poser:R=>{ aligner([X.devises], par(R,'code'), 'code', r=>({code:r.code}), (x,r)=>Object.assign(x,{num:r.code_numerique||'', lib:r.libelle, signe:r.signe||'', dec:r.decimales, actif:r.actif}));
      const p=R.find(r=>r.principale); if(p) X.devPrincipale=p.code; }},
  {t:'cours_devises', lb:'Cours des devises', cle:['devise_code','date_cours'],
    lire:()=>Object.keys(X.dev).filter(c=>X.devises.some(x=>x.code===c)).flatMap(c=>X.dev[c].filter(r=>enIso(r[0]) && num(r[1])>0).map(r=>({devise_code:c, date_cours:enIso(r[0]), cours:num(r[1])}))),
    poser:R=>{ const avant=copie(X.dev), n={};
      R.slice().sort((a,b)=>a.date_cours<b.date_cours?-1:1).forEach(r=>{ (n[r.devise_code]=n[r.devise_code]||[]).push([enFr(r.date_cours), r.cours]); });
      Object.keys(X.dev).forEach(c=>{ delete X.dev[c]; }); Object.assign(X.dev, n);
      /* pièces en brouillon : cours repris, comme après une saisie dans Comptabilité › Devises */
      Object.keys(n).filter(c=>canon(n[c])!==canon(avant[c])).forEach(c=>['docvMajCours','achatMajCours'].forEach(f=>{ if(typeof W[f]==='function') W[f](c); })); }},
  {t:'unites', lb:'Unités', cle:['id'],
    lire:()=>CAT_UNITES.map(u=>({id:u.id, libelle:u.lib, abreviation:u.abreg, type:txt(u.type)})),
    poser:R=>aligner([CAT_UNITES], par(R,'id'), 'id', r=>({id:r.id, enum:[]}), (u,r)=>Object.assign(u,{lib:r.libelle, abreg:r.abreviation, type:r.type||''}))},
  {t:'unites_conditionnements', lb:'Conditionnements', cle:['id'],
    lire:()=>CAT_UNITES.flatMap(u=>(u.enum||[]).map(e=>({id:e.id, unite_id:u.id, libelle:e.lib, quantite:num(e.qte)}))),
    poser:R=>CAT_UNITES.forEach(u=>{ u.enum=u.enum||[]; aligner([u.enum], par(R.filter(r=>r.unite_id===u.id),'id'), 'id', r=>({id:r.id}), (e,r)=>Object.assign(e,{lib:r.libelle, qte:r.quantite})); })},
  {t:'grilles_tarifaires', lb:'Grilles tarifaires', cle:['code'],
    lire:()=>X.grillesDef.map(g=>({code:g.code, libelle:g.libelle||g.code, ordre:g.ordre||0, par_defaut:!!g.parDefaut, etat:g.etat||'ACTIF', description:txt(g.desc), coefficient:num(g.coef)||1, mode_defaut:g.modeDef==='TTC'?'TTC':'HT'})),
    poser:R=>{ aligner([X.grillesDef], par(R,'code'), 'code', r=>({code:r.code, cli:0, prix:[]}), (g,r)=>Object.assign(g,{libelle:r.libelle, ordre:r.ordre, parDefaut:r.par_defaut, etat:r.etat, desc:r.description||'', coef:r.coefficient, modeDef:r.mode_defaut}));
      X.grillesDef.sort((a,b)=>a.ordre-b.ordre); }},
  {t:'articles', lb:'Articles', cle:['reference'],
    lire:()=>ARTICLES().map(a=>{ const e=ART_EXT[a.r]||{}, u=uniteDe(a.u); return {reference:a.r, designation:a.d||a.r, categorie:txt(a.c), unite:txt(a.u), unite_id:u?u.id:null, nature:txt(e.nature)||'simple', code_barres:txt(e.cb),
      prix_vente:num(a.pv)||0, type_prix_vente:a.pvType==='TTC'?'TTC':'HT', prix_achat:num(a.pa), type_prix_achat:a.paType==='TTC'?'TTC':'HT', prix_achat_ttc:num(a.paTTC), taux_tva:num(a.tva),
      gere_en_stock:a.q!==null, seuil_alerte:num(a.s), actif:e.actif!==false && !a.inactif, fiche:reste(e, ART_X, ART_D)}; }),
    poser:R=>{ const M=par(R,'reference'); Object.keys(ART_EXT).forEach(r=>{ if(!M.has(r)) delete ART_EXT[r]; });
      aligner([DB.articles, X.artPlus], M, 'r', r=>({r:r.reference, q:r.gere_en_stock?0:null, cmup:r.prix_achat||0, s:0, tva:20}), (a,r)=>{
        Object.assign(a,{d:r.designation, c:r.categorie||'', pv:r.prix_vente||0}); mettre(a,'tva',r.taux_tva); mettre(a,'s',r.seuil_alerte);
        a.u = lien(r.unite||'', r.unite_id, uniteDe, 'id', id=>(CAT_UNITES.find(u=>u.id===id)||{}).abreg);
        if(a.pvType || r.type_prix_vente!=='HT') a.pvType=r.type_prix_vente; if(a.paType || r.type_prix_achat!=='HT') a.paType=r.type_prix_achat;
        mettre(a,'pa',r.prix_achat); mettre(a,'paTTC',r.prix_achat_ttc); if(a.inactif || !r.actif) a.inactif=!r.actif;
        const e=ART_EXT[a.r]=ART_EXT[a.r]||{}; poserReste(e, r.fiche||{}, ART_X); Object.assign(e,{nature:r.nature||'simple', cb:r.code_barres||'', actif:r.actif}); if(e.suivi===undefined) e.suivi=true; }); }},
  {t:'grilles_prix', lb:'Prix par grille', cle:['grille_code','article_ref'],
    lire:()=>{ const A=new Set(ARTICLES().map(a=>a.r)); return X.grillesDef.flatMap(g=>(g.prix||[]).filter(p=>A.has(p.r) && num(p.val)!=null).map(p=>({grille_code:g.code, article_ref:p.r, mode:p.mode==='TTC'?'TTC':'HT', prix:num(p.val)}))); },
    poser:R=>X.grillesDef.forEach(g=>{ g.prix=g.prix||[]; aligner([g.prix], par(R.filter(r=>r.grille_code===g.code),'article_ref'), 'r', r=>({r:r.article_ref}), (p,r)=>Object.assign(p,{mode:r.mode, val:r.prix})); })},
  {t:'tiers', lb:'Clients et fournisseurs', cle:['code'],
    lire:()=>{ auxListe();   /* crée la fiche complémentaire des tiers qui n'en ont pas encore (ext-tiers.js) */
      return TIERS().map(t=>{ const e=X.tx[t.c]||{}, g=t.t==='C'?grilleDe(e.grille!=null?e.grille:t.cat):null,
        r={code:t.c, type:t.t, raison_sociale:t.n||t.c, telephone:txt(t.tel), categorie:txt(t.cat), grille_code:g?g.code:null, remise_pct:num(e.remise), delai_reglement:num(e.delai),
          plafond_credit:num(t.t==='C'?t.pl:e.credit)||null, langue:txt((X.langCl||{})[t.c]), actif:e.actif!==false, fiche:reste(e, TX_X, {})};
        Object.keys(TX_T).forEach(k=>{ r[TX_T[k]]=txt(e[k]); }); return r; }); },
    poser:R=>{ const M=par(R,'code'), L=X.langCl=X.langCl||{};
      aligner([DB.tiers, X.clPlus], M, 'c', r=>({c:r.code, t:r.type, enc:0, pl:null, r30:0, r60:0, r90:0, rp:0, cree:1}), (t,r)=>{ Object.assign(t,{n:r.raison_sociale, tel:r.telephone||'', t:r.type}); mettre(t,'cat',r.categorie);
        if(r.langue) L[t.c]=r.langue; else delete L[t.c]; });
      Object.keys(X.tx).forEach(c=>{ if(!M.has(c)) delete X.tx[c]; }); auxListe();
      TIERS().forEach(t=>{ const r=M.get(t.c), e=X.tx[t.c]; poserReste(e, r.fiche||{}, TX_X); Object.keys(TX_T).forEach(k=>mettre(e,k,r[TX_T[k]]));
        mettre(e,'remise',r.remise_pct); mettre(e,'delai',r.delai_reglement); e.actif=r.actif;
        if(t.t!=='C'){ e.credit=r.plafond_credit||0; return; }
        t.pl=r.plafond_credit; const v=e.grille!=null?e.grille:t.cat, n=lien(v, r.grille_code, grilleDe, 'code', c=>(X.grillesDef.find(g=>g.code===c)||{}).libelle); if(n!==v) e.grille=n; }); }},
  {t:'tiers_contacts', lb:'Contacts des tiers', cle:['tiers_code','rang'],
    lire:()=>TIERS().flatMap(t=>((X.tx[t.c]||{}).contacts||[]).map((c,i)=>({tiers_code:t.c, rang:i+1, nom:c.nom||'', fonction:txt(c.fonction), telephone:txt(c.tel), email:txt(c.email), principal:!!c.principal}))),
    poser:R=>TIERS().forEach(t=>{ const L=R.filter(r=>r.tiers_code===t.c).sort((a,b)=>a.rang-b.rang), e=X.tx[t.c];
      if(L.length || (e.contacts||[]).length) e.contacts=L.map(r=>({nom:r.nom, fonction:r.fonction||'', tel:r.telephone||'', email:r.email||'', principal:r.principal})); })}
];
const COLS = {};   /* colonnes échangées, d'après la démonstration (aucune table n'y est vide) */
TABLES.forEach(T=>{ T.id = r => T.cle.map(k=>r[k]).join(SEP); COLS[T.t]=Object.keys(T.lire()[0]).join(','); });

/* Photo des référentiels : {table:{clé:ligne en texte trié}} */
const photo = () => TABLES.reduce((P,T)=>{ const o=P[T.t]={}; T.lire().forEach(r=>{ o[T.id(r)]=canon(r); }); return P; },{});
const poser = P => { const avant=photo(); TABLES.forEach(T=>{ if(canon(avant[T.t])!==canon(P[T.t])) T.poser(Object.values(P[T.t]).map(s=>JSON.parse(s))); }); };
const ecarts = (A, B) => TABLES.map(T=>{ const a=A[T.t]||{}, b=B[T.t]||{}; return {T:T, plus:Object.keys(b).filter(k=>a[k]!==b[k]), moins:Object.keys(a).filter(k=>!(k in b))}; });
const nombre = E => E.reduce((n,e)=>n+e.plus.length+e.moins.length,0);
const compte = P => TABLES.reduce((n,T)=>n+Object.keys(P[T.t]).length,0);

/* base : dernière version commune avec Supabase ; lu : Supabase relu depuis l'ouverture ou la dernière erreur */
let base=null, lu=false, fige=false, etat='local', message='', dernier='', cours=null, prochain=0, garde='';
const relie = () => STOCKAGE.etat().relie, adresse = () => STOCKAGE.etat().url;
const noter = (e, m) => { etat=e; message=m||''; if(STOCKAGE.surEtat) STOCKAGE.surEtat(); };
const reussi = () => { dernier=new Date().toTimeString().slice(0,5); prochain=0; noter('connecte'); };
/* Une fenêtre ouverte modifie parfois la mémoire avant d'être validée : rien n'est envoyé tant qu'elle est là */
const fenetre = () => !!document.querySelector('#overlay .mod');
/* Saisie en cours : la mémoire n'est pas remplacée sous les yeux de l'utilisateur */
const saisie = () => { const a=document.activeElement; return fenetre() || !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))
  || (S.route==='/catalogue/articles' && (ART.mode==='new' || ART.mode==='edit')) || !!(X.grilleForm && X.grilleForm.mode); };
function garder(P){ if(fige || !base) return; const s=JSON.stringify({url:adresse(), base:base, cur:P}); if(s===garde) return;
  try { STOCKAGE.setItem(CACHE, s); garde=s; } catch(e){ /* espace insuffisant : pas de reprise hors connexion, l'envoi continue */ } }

async function lireDistant(){ const P={};
  for(const T of TABLES){ const o=P[T.t]={};
    for(let d=0;;d+=PAGE){ const R=await STOCKAGE.rest('GET', T.t, '?select='+COLS[T.t]+'&order='+T.cle.join(',')+'&limit='+PAGE+'&offset='+d);
      R.forEach(r=>{ o[T.id(r)]=canon(r); }); if(R.length<PAGE) break; } }
  return P; }
/* Ligne modifiée ici depuis la dernière version commune : gardée ; sinon version de Supabase */
const fusion = (b, l, r) => TABLES.reduce((P,T)=>{ const t=T.t, o=P[t]={};
  new Set(Object.keys(r[t]).concat(Object.keys(l[t]))).forEach(k=>{ const v = l[t][k]===(b[t]||{})[k] ? r[t][k] : l[t][k]; if(v!==undefined) o[k]=v; }); return P; },{});

async function envoyer(){ const P=photo(), E=ecarts(base,P); garder(P);
  for(const e of E) for(let i=0;i<e.plus.length;i+=LOT){ const K=e.plus.slice(i,i+LOT), t=e.T.t;
    await STOCKAGE.rest('POST', t, '?on_conflict='+e.T.cle.join(','), K.map(k=>JSON.parse(P[t][k]))); K.forEach(k=>{ base[t][k]=P[t][k]; }); }
  for(const e of E.slice().reverse()) for(const k of e.moins){ const v=k.split(SEP);
    await STOCKAGE.rest('DELETE', e.T.t, '?'+e.T.cle.map((c,i)=>c+'=eq.'+encodeURIComponent(v[i])).join('&')); delete base[e.T.t][k]; }
  garder(P); }

/* Un seul échange à la fois */
const seul = f => cours = f().finally(()=>{ cours=null; });
const echanger = () => seul(async()=>{ const url=adresse(); try {
    if(!lu){ noter('lecture'); const R=await lireDistant(); if(fige || !relie() || adresse()!==url) return;
      if(!compte(R)){ prochain=Infinity; return noter('vide'); }
      if(base && saisie()){ prochain=Date.now()+PAS; return noter('connecte'); }
      poser(base ? fusion(base,photo(),R) : R); base=R; lu=true; render(); }
    await envoyer(); reussi();
  } catch(e){ lu=false; prochain = e.absente ? Infinity : Date.now()+REESSAI; noter(e.absente?'absent':'erreur', e.message); } });

function surveiller(){ if(fige || cours || !relie() || fenetre()) return;
  let n=0; if(base){ const P=photo(); n=nombre(ecarts(base,P)); garder(P); }
  if((!lu || n) && Date.now()>=prochain) echanger(); }

W.REFERENTIELS = {
  etat:()=>{ const P=photo(), E=base?ecarts(base,P):null; return {etat:relie()?etat:'local', message:message, dernier:dernier, attente:E?nombre(E):0,
    lignes:TABLES.map((T,i)=>[T.lb, T.t, Object.keys(P[T.t]).length, E?E[i].plus.length+E[i].moins.length:0])}; },
  /* Envoi complet : les lignes locales remplacent les mêmes lignes de Supabase ; celles qui n'existent que dans Supabase sont reprises ici */
  async toutEnvoyer(){ while(cours) await cours;
    return seul(async()=>{ try { const R=await lireDistant(), l=photo(), P={}; TABLES.forEach(T=>{ P[T.t]=Object.assign({}, R[T.t], l[T.t]); });
        poser(P); base=R; lu=true; await envoyer(); reussi(); return compte(base);
      } catch(e){ lu=false; prochain = e.absente ? Infinity : Date.now()+REESSAI; noter(e.absente?'absent':'erreur', e.message); throw e; } }); },
  /* Abandon de la copie locale : déconnexion, ou (definitif) rechargement de la page depuis Supabase */
  oublier(definitif){ STOCKAGE.removeItem(CACHE); base=null; lu=false; garde=''; etat='local'; message=''; dernier=''; prochain=0; if(definitif) fige=true; }
};

/* ── Ouverture : copie locale tout de suite, puis Supabase ── */
if(relie()){
  try { const c=JSON.parse(STOCKAGE.getItem(CACHE)||'null'); if(c && c.url===adresse() && c.base && c.cur){ poser(c.cur); base=c.base; render(); } }
  catch(e){ base=null; STOCKAGE.removeItem(CACHE); }
  echanger();
} else noter('local');
setInterval(surveiller, PAS);
addEventListener('pagehide', ()=>{ if(base && relie() && !fenetre()) garder(photo()); });
addEventListener('online', ()=>{ if(prochain!==Infinity) prochain=0; });
})();
