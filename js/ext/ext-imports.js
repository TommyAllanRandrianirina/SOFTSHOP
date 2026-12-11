/* ══════════════════════════════════════════════════════════════════
   IMPORTS EXCEL (Paramétrage › Système et données › Imports Excel) — remplace le stub de patrons.js
   Assistant en 4 étapes : 1 Type et modèle · 2 Fichier · 3 Contrôle · 4 Résultat ; onglet Historique.
   Types : clients, fournisseurs, articles, tarifs, stock initial, plan comptable, catégories d'articles.
   Fichiers .xlsx (lu dans le navigateur : archive zip + DecompressionStream, 1re feuille) ou .csv (; , ou tabulation).
   Première ligne = en-têtes ; colonnes rapprochées automatiquement des champs (modifiable à l'étape 2).
   Contrôle ligne par ligne : obligatoires, nombres, e-mail, références (catégorie, unité, article, dépôt, gamme),
   doublons dans le fichier, lignes existantes (ignorées ou mises à jour selon l'option).
   Champs obligatoires et contrôles = ceux des écrans de création (tiers : txSave ; article : fiche article ; compte : pcSave).
   L'import écrit dans les données de la maquette : DB.tiers + X.tx, DB.articles + ART_EXT, DB.stkDep + X.mvt, X.pc.rows, CAT_CATEGORIES.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, R = '/parametrage/imports', MAXL = 5000, MAXO = 5*1024*1024;
const I = X.impXl = X.impXl || {tab:'new', step:1, max:1, type:'clients', mode:'ignore', bloquer:false, file:null, map:{}, filtre:'tout', res:null, seq:4,
  h:[{d:'12/08/2026 16:05', u:'R. Andria', type:'Articles', fic:'articles-rentree.xlsx', n:48, cr:45, mj:0, ig:2, er:1, st:'Terminé avec erreurs'},
     {d:'05/08/2026 10:22', u:'L. Andry', type:'Stock initial', fic:'stock-ivato.csv', n:120, cr:118, mj:2, ig:0, er:0, st:'Terminé'},
     {d:'28/07/2026 09:14', u:'R. Andria', type:'Clients', fic:'clients-2026.xlsx', n:36, cr:34, mj:0, ig:2, er:0, st:'Terminé'}]};

const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const hm = () => new Date().toTimeString().slice(0,5);
const norm = s => sansAccent(String(s||'')).replace(/[^a-z0-9]/g,'');
const nb = v => { const n=NUM(v); return isNaN(n) ? null : n; };
const art = r => ARTS().find(a=>a.r===r);
const UNITES = () => typeof CAT_UNITES!=='undefined' ? CAT_UNITES : [];
/* unité reconnue : référentiel des unités (abrégé ou libellé) ou unité déjà portée par un article (U, SAC, PAQ…) */
const unite = v => { const t=norm(v); const u=UNITES().find(x=>norm(x.abreg)===t||norm(x.lib)===t); if(u) return u.abreg;
  const a=ARTS().find(x=>x.u&&norm(x.u)===t); return a ? a.u : (UNITES().length ? null : String(v).trim()); };
const CATS = () => typeof CAT_CATEGORIES!=='undefined' ? CAT_CATEGORIES : [];
const GAMS = () => typeof CAT_GAMMES!=='undefined' ? CAT_GAMMES : [];
const gamId = v => { if(!v) return ''; const g=GAMS().find(x=>x.id===v||norm(x.lib)===norm(v)); return g?g.id:''; };

/* ── Tiers : règles du formulaire « Ajouter un tiers » (code, raison sociale, compte collectif, doublon TIE-06) ── */
const MODES = ['Espèces','Virement bancaire','Chèque','Mobile Money','Carte bancaire (TPE)'];
const collectifsDe = t => ((X.pc&&X.pc.rows)||[]).filter(r=>r.niv===4&&r.actif&&r.code.startsWith(t==='C'?'411':'401')).map(r=>r.code);
function tiersT(t, lb, route, ex){ const autre=t==='C'?'fournisseur':'client';
  return {lb:lb, route:route, key:'code', ex:ex,
    cols:[['code','Code',1],['nom','Raison sociale',1],['coll','Compte collectif',1],['forme','Forme juridique'],['commercial','Nom commercial'],['adresse','Adresse'],['region','Région'],['pays','Pays'],
          ['tel','Téléphone'],['email','E-mail',0,'mail'],['nif','NIF'],['stat','STAT'],['rcs','RCS'],['remise','Remise permanente (%)',0,'num'],['delai','Délai de règlement (jours)',0,'num']]
          .concat(t==='C'?[['credit','Plafond de crédit',0,'num']]:[],[['mode','Mode de règlement']]),
    chk:v=>{ if(v.code.length>20) return 'Code : 20 caractères maximum';
      if(!/^[A-Z0-9./-]+$/.test(v.code)) return 'Code : lettres, chiffres, point, tiret ou barre oblique uniquement';
      if(v.nom.length>200) return 'Raison sociale : 200 caractères maximum';
      const L=collectifsDe(t); if(L.indexOf(v.coll)<0) return 'Compte collectif inconnu : '+v.coll+' (attendu : '+(L.join(', ')||'un compte '+(t==='C'?'411':'401')+' détaillé du plan')+')';
      if(v.remise!=null && (v.remise<0||v.remise>100)) return 'Remise permanente : entre 0 et 100 %';
      if(v.delai!=null && (v.delai<0||v.delai>3650||v.delai%1)) return 'Délai de règlement : nombre entier de 0 à 3650 jours';
      if(v.credit!=null && v.credit<0) return 'Plafond de crédit : nombre positif ou nul';
      if(v.mode && !MODES.some(m=>norm(m)===norm(v.mode))) return 'Mode de règlement inconnu : '+v.mode+' ('+MODES.join(', ')+')';
      const o=DB.tiers.find(x=>x.c===v.code); if(o && o.t!==t) return 'Code déjà utilisé par un '+autre;
      const d=DB.tiers.find(x=>x.c!==v.code && (norm(x.n)===norm(v.nom) || (v.nif && ((X.tx||{})[x.c]||{}).nif===v.nif) || (v.tel && x.tel && x.tel.replace(/\s/g,'')===v.tel.replace(/\s/g,''))));
      return d ? 'Doublon possible : '+d.c+' · '+d.n+' porte déjà le même nom, NIF ou téléphone' : ''; },
    find:v=>DB.tiers.find(x=>x.t===t&&x.c===v.code),
    cree:v=>{ const o={c:v.code,n:v.nom,t:t,tel:v.tel||'',enc:0,pl:null,r30:0,r60:0,r90:0,rp:0,cree:1}; DB.tiers.push(o); tiersFiche(o,v,true); },
    maj:(o,v)=>{ o.n=v.nom; if(v.tel) o.tel=v.tel; tiersFiche(o,v,false); }}; }
/* Fiche complémentaire du tiers (X.tx, lue par les écrans Tiers) : mêmes clés que le formulaire */
function tiersFiche(o,v,nouveau){ const lien=!!(X.cmp&&X.cmp.lien), TX=X.tx=X.tx||{};
  const e=TX[o.c]=TX[o.c]||{type:o.t==='C'?'Client':'Fournisseur',coll:'',adresse:'',region:'',pays:'Madagascar',nif:'',stat:'',rcs:'',banque:'',codeBanque:'',agence:'',numCompte:'',cle:'',swift:'',
    adrBanque:'',paysBanque:'',modalite:'',site:'',actif:true,forme:'',commercial:'',tel2:'',email:'',web:'',grille:'',catCpt:'',remise:0,delai:0,credit:0,mode:'',contacts:[],
    src:lien?'SoftCompta':'Shop',sync:lien?'ok':'attente',used:false,cre:user()};
  ['coll','forme','commercial','adresse','region','pays','email','nif','stat','rcs'].forEach(k=>{ if(v[k]) e[k]=v[k]; });
  if(v.remise!=null) e.remise=v.remise;
  if(v.delai!=null){ e.delai=v.delai; e.modalite=v.delai?v.delai+' jours':'Comptant'; }
  if(v.mode) e.mode=MODES.find(m=>norm(m)===norm(v.mode));
  if(o.t==='C'){ if(v.credit!=null){ e.credit=v.credit; o.pl=v.credit>0?v.credit:null; } if(!o.cat) o.cat='Détail'; }
  if(!nouveau) e.maj=user(); }

/* ── Articles : règles de la fiche article (nature, type de prix, code-barres unique) ── */
const natureDe = v => { const t=norm(v); return t==='simple'||t==='produitsimple' ? 'simple' : t==='consigne'||t.indexOf('consigne')===0 ? 'consigne' : t.indexOf('pack')===0 ? 'pack' : null; };
const cbUtilise = (cb, ref) => { if(typeof ART_EXT==='undefined') return ''; const c=String(cb).trim();
  for(const r of Object.keys(ART_EXT)){ const e=ART_EXT[r]||{};
    if(r!==ref && String(e.cb||'').trim()===c) return r;
    if((e.conditionnements||e.conds||[]).some(x=>x&&String(x.cb||'').trim()===c)) return r+' (conditionnement)'; }
  return ''; };
function articleFiche(a,v,nouveau){ const t=v.ptype.toUpperCase();
  if(W.artSetPrix) artSetPrix(a,t,v.pv); else { a.pvType=t; a.pv=v.pv; }
  if(typeof ART_EXT==='undefined') return;
  const g=W.gammeDeCat ? gammeDeCat(v.cat) : null;
  const e=ART_EXT[a.r]=ART_EXT[a.r]||{cb:'',nature:'simple',gamme:'',compteAchat:'',compteVente:'',suivi:true,actif:true,modeStock:'cmup',seuil:0,logistique:[],fournisseurs:[],
    consigneRef:'',consigneValeur:null,consigneAuto:true,composition:[{art:'',qte:1}]};
  e.nature=natureDe(v.nature); if(v.cb) e.cb=v.cb; if(g!==null) e.gamme=g; if(v.s!=null) e.seuil=v.s; }

/* ── Plan comptable (X.pc.rows) : niveaux = longueur du code ── */
const PC_NIV = {1:1, 2:2, 3:3, 6:4};
const pcRows = () => (X.pc=X.pc||{rows:[]}).rows;
const ouiNon = v => { const t=norm(v); return t===''?undefined : ['oui','o','1','vrai','x'].includes(t) ? true : ['non','n','0','faux'].includes(t) ? false : null; };

/* ── Types d'import : colonnes [clé, libellé, obligatoire, nature (txt|num|mail)], contrôle, existant, création, mise à jour ── */
const T = {
  /* Clients et fournisseurs : mêmes règles que « Ajouter un tiers » (ext-tiers.js, txSave) */
  clients:tiersT('C','Clients','/tiers/clients',[
    {code:'CLI-000900',nom:'EPICERIE ANTSAHAVOLA',coll:'411000',forme:'SARL',adresse:'Lot II A 12 Antsahavola',region:'Analamanga',pays:'Madagascar',tel:'034 11 222 33',email:'contact@antsahavola.mg',nif:'4005551112',remise:'2',delai:'30',credit:'2 500 000',mode:'Virement bancaire'},
    {code:'CLI-000142',nom:'BOUTIQUE TANA CENTRE',coll:'411000',tel:'034 12 345 67',email:'achats@tanacentre.mg',credit:'6 000 000'},
    {code:'CLI-000901',nom:'HOTEL COLBERT',coll:'411900',tel:'020 22 202 02',email:'economat@colbert'},
    {code:'',nom:'SNACK ANOSY',coll:'411000',tel:'034 55 666 77'}]),
  fournisseurs:tiersT('F','Fournisseurs','/tiers/fournisseurs',[
    {code:'FRN-000090',nom:'STAR BRASSERIES',coll:'401000',forme:'SA',adresse:'Andraharo',region:'Analamanga',pays:'Madagascar',tel:'020 22 277 11',email:'commandes@star.mg',nif:'3007778889',delai:'30',mode:'Chèque'},
    {code:'FRN-000021',nom:'GRANDS MOULINS DAKAR',coll:'401000',tel:'020 22 333 44',delai:'45'},
    {code:'FRN-000091',nom:'PAPETERIE NOUVELLE',coll:'',tel:'020 22 400 10',delai:'quinze'}]),
  /* Articles : mêmes champs obligatoires que la fiche article (catalogue.js) */
  articles:{lb:'Articles', route:'/catalogue/articles', key:'ref',
    cols:[['ref','Référence',1],['des','Désignation',1],['cat','Catégorie',1],['u','Unité de vente',1],['nature','Nature',1],['ptype','Type de prix (HT / TTC)',1],['pv','Prix de vente',1,'num'],
          ['cb','Code-barres'],['cmup','Coût unitaire (CMUP)',0,'num'],['tva','TVA (%)',0,'num'],['s','Seuil d\'alerte',0,'num']],
    chk:v=>{ if(v.ref.length>30) return 'Référence : 30 caractères maximum';
      if(CATS().length && !CATS().some(c=>c.lib===v.cat&&c.actif!==false)) return 'Catégorie inconnue ou inactive : '+v.cat;
      if(!unite(v.u)) return 'Unité de vente inconnue : '+v.u;
      const n=natureDe(v.nature); if(n===null) return 'Nature attendue : Produit simple ou Consigne'; if(n==='pack') return 'Pack : la composition se saisit dans la fiche article (création manuelle)';
      if(!/^(ht|ttc)$/i.test(v.ptype)) return 'Type de prix attendu : HT ou TTC';
      if(!(v.pv>0)) return 'Le prix de vente doit être positif';
      if(v.tva!=null && (v.tva<0||v.tva>100)) return 'TVA : entre 0 et 100 %';
      if(v.cb){ const u=cbUtilise(v.cb, v.ref); if(u) return 'Code-barres déjà utilisé par '+u; }
      return ''; },
    find:v=>art(v.ref),
    cree:v=>{ const a={r:v.ref,d:v.des,c:v.cat,u:unite(v.u),pv:0,cmup:v.cmup||0,q:0,s:v.s||0,tva:v.tva!=null?v.tva:20}; DB.articles.push(a); articleFiche(a,v,true); },
    maj:(o,v)=>{ o.d=v.des; o.c=v.cat; o.u=unite(v.u); if(v.cmup!=null) o.cmup=v.cmup; if(v.tva!=null) o.tva=v.tva; if(v.s!=null) o.s=v.s; articleFiche(o,v,false); },
    ex:[{ref:'ART-05001',des:'Thé vert Sahambavy 100 g',cat:'Boissons',u:'U',nature:'Produit simple',ptype:'HT',pv:'6 200',cb:'3760099001122',cmup:'4 300',tva:'20',s:'30'},
        {ref:'ART-05002',des:'Biscuits Gouty 200 g',cat:'Épicerie',u:'U',nature:'Produit simple',ptype:'TTC',pv:'3 360',cmup:'1 900',tva:'20',s:'50'},
        {ref:'ART-00412',des:'Riz Makalioka 25 kg',cat:'Épicerie',u:'SAC',nature:'Produit simple',ptype:'HT',pv:'120 000',tva:'20',s:'20'},
        {ref:'ART-05003',des:'Gel douche 250 ml',cat:'Cosmétique',u:'U',nature:'Produit simple',ptype:'HT',pv:'5 400'},
        {ref:'ART-05004',des:'Coffret café',cat:'Boissons',u:'U',nature:'Pack (prix propre)',ptype:'HT',pv:'45 000'}]},
  tarifs:{lb:'Tarifs', route:'/catalogue/tarifs', key:'ref', toujoursMaj:1,
    cols:[['ref','Référence article',1],['pv','Prix de vente',1,'num'],['type','Type de prix (HT / TTC)',1]],
    chk:v=>{ if(!art(v.ref)) return 'Article inconnu : '+v.ref; if(!(v.pv>0)) return 'Le prix doit être positif';
      if(v.type && !/^(ht|ttc)$/i.test(v.type)) return 'Type de prix attendu : HT ou TTC'; return ''; },
    find:v=>art(v.ref), cree:()=>{},
    maj:(o,v)=>{ const t=(v.type||'HT').toUpperCase(); if(W.artSetPrix) artSetPrix(o,t,v.pv); else { o.pvType=t; o.pv=v.pv; } },
    ex:[['ART-00412','119 500','HT'],['ART-00920','19 500','HT'],['ART-09999','1 000','HT']]},
  stock:{lb:'Stock initial', route:'/stocks/reste-en-stock', key:'ref|dep',
    cols:[['ref','Référence article',1],['dep','Dépôt',1],['q','Quantité',1,'num'],['cu','Coût unitaire',0,'num']],
    chk:v=>{ const a=art(v.ref); if(!a) return 'Article inconnu : '+v.ref; if(a.q===null) return 'Article non stocké (service)';
      if(!DB.depots.some(d=>d.c===v.dep)) return 'Dépôt inconnu : '+v.dep; if(v.q<0) return 'La quantité ne peut pas être négative'; return ''; },
    find:v=>{ const x=(DB.stkDep[v.ref]||{})[v.dep]; return x && x.re ? x : null; },
    cree:v=>stockInit(v), maj:(o,v)=>stockInit(v),
    ex:[['ART-00551','DEP-VENTE','40','4 250'],['ART-02001','DEP-IVATO','60',''],['ART-00412','DEP-VENTE','45',''],['ART-02110','DEP-NORD','100','']]},
  /* Plan comptable : mêmes règles que la saisie d'un compte (ext-compta.js, pcSave) — écrit dans X.pc.rows */
  plan:{lb:'Plan comptable', route:'/comptabilite/plan-comptable', key:'num',
    ordre:(a,b)=>a.v.num.length-b.v.num.length || (a.v.num<b.v.num?-1:1),   /* parents créés avant leurs comptes */
    cols:[['num','N° de compte',1],['lib','Libellé',1],['actif','Actif (Oui / Non)'],['tiers','Compte de tiers (Oui / Non)'],['let_','Lettrable (Oui / Non)']],
    chk:(v,cles)=>{ if(X.cmp&&X.cmp.lien) return 'Plan repris de SoftCompta : les comptes se créent dans SoftCompta';
      const niv=PC_NIV[v.num.length]; if(!/^\d+$/.test(v.num)||!niv) return 'N° de compte : 1, 2, 3 ou 6 chiffres (classe, compte principal, divisionnaire, détaillé)';
      if(v.lib.length>150) return 'Libellé : 150 caractères maximum';
      for(const k of ['actif','tiers','let_']) if(v[k] && ouiNon(v[k])==null) return 'Valeur attendue Oui ou Non : '+v[k];
      if(niv<4 && (v.tiers||v.let_) && (ouiNon(v.tiers)||ouiNon(v.let_))) return 'Compte de tiers et lettrable : réservés aux comptes détaillés (6 chiffres)';
      const p=niv>1 ? v.num.slice(0,[0,0,1,2,3][niv]) : ''; if(p && !pcRows().some(r=>r.code===p) && !cles.has(p)) return 'Compte parent '+p+' absent du plan et du fichier';
      return ''; },
    find:v=>pcRows().find(r=>r.code===v.num),
    cree:v=>{ const niv=PC_NIV[v.num.length], d=niv===4, R_=pcRows();
      R_.push({code:v.num,lib:v.lib,niv:niv,actif:ouiNon(v.actif)!==false,sup:niv===1?v.num:undefined,an:0,mvt:false,tiers:d&&!!ouiNon(v.tiers),imm:false,let_:d&&!!ouiNon(v.let_),sa:false,ax:[],id:Math.max(0,...R_.map(r=>r.id||0))+1});
      R_.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0); },
    maj:(o,v)=>{ o.lib=v.lib; if(v.actif) o.actif=ouiNon(v.actif); if(o.niv===4){ if(v.tiers) o.tiers=ouiNon(v.tiers); if(v.let_) o.let_=ouiNon(v.let_); } },
    ex:[{num:'708',lib:'Produits des activités annexes',actif:'Oui'},{num:'708100',lib:'Locations diverses',actif:'Oui'},{num:'411100',lib:'Clients grossistes',actif:'Oui',tiers:'Oui',let_:'Oui'},
        {num:'607100',lib:'Achats de marchandises importées'},{num:'709100',lib:'Rabais accordés'},{num:'70A',lib:'Compte invalide'}]},
  categories:{lb:'Catégories d\'articles', route:'/catalogue/categories', key:'id',
    cols:[['id','Identifiant',1],['lib','Libellé',1],['gam','Gamme']],
    chk:v=>v.gam && !gamId(v.gam) ? 'Gamme inconnue : '+v.gam : '',
    find:v=>CATS().find(c=>c.id===v.id),
    cree:v=>CATS().push({id:v.id,lib:v.lib,gamme:gamId(v.gam),desc:'',actif:true,arts:0}),
    maj:(o,v)=>{ o.lib=v.lib; if(v.gam){ o.gamme=gamId(v.gam); if(W.catgSyncGamme) catgSyncGamme(o.lib); } },
    ex:[['CAT-010','Cosmétique','Hygiène & beauté'],['CAT-011','Conserves','Riz et céréales'],['CAT-012','Jouets','Jeux']]}
};
function stockInit(v){ const a=art(v.ref), sd=DB.stkDep[v.ref]=DB.stkDep[v.ref]||{}, x=sd[v.dep]=sd[v.dep]||{re:0,en:0,so:0,rs:0}, d=v.q-x.re;
  x.re=v.q; if(d) (X.mvt=X.mvt||[]).unshift([aujourdhui.slice(0,5)+' '+hm(),'Stock initial',I.num||'IMP',v.dep,v.ref,d,user()]);
  if(v.cu>0) a.cmup=v.cu; if(v.dep===DB.depot) a.q=v.q; }
const keyOf = (t,v) => t.key.split('|').map(k=>v[k]).join('|');

/* ── Lecture des fichiers ── */
const colIdx = s => s.split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
async function lireXlsx(buf){ const u=new Uint8Array(buf), dv=new DataView(buf), td=new TextDecoder();
  let e=u.length-22; while(e>=0 && dv.getUint32(e,true)!==0x06054b50) e--; if(e<0) throw new Error('Fichier Excel illisible (archive .xlsx attendue)');
  const F_={}; let p=dv.getUint32(e+16,true);
  for(let i=0, n=dv.getUint16(e+10,true); i<n; i++){ const nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true);
    F_[td.decode(u.subarray(p+46,p+46+nl))]={meth:dv.getUint16(p+10,true), cs:dv.getUint32(p+20,true), lo:dv.getUint32(p+42,true)}; p+=46+nl+xl+cl; }
  const get = async nm => { const f=F_[nm]; if(!f) return ''; const o=f.lo+30+dv.getUint16(f.lo+26,true)+dv.getUint16(f.lo+28,true), d=u.subarray(o,o+f.cs);
    return f.meth===0 ? td.decode(d) : await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
  const sheet=Object.keys(F_).filter(k=>/^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort()[0]; if(!sheet) throw new Error('Aucune feuille trouvée dans le classeur');
  const P=new DOMParser(), x=s=>P.parseFromString(s||'<a/>','application/xml');
  const ss=[...x(await get('xl/sharedStrings.xml')).getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent).join(''));
  return [...x(await get(sheet)).getElementsByTagName('row')].map(r=>{ const o=[]; let k=0;
    [...r.getElementsByTagName('c')].forEach(c=>{ const ref=(c.getAttribute('r')||'').replace(/\d+/g,''), j=ref?colIdx(ref):k, t=c.getAttribute('t'), v=c.getElementsByTagName('v')[0];
      o[j] = t==='s' ? ss[+v.textContent] : t==='inlineStr' ? c.textContent : v ? v.textContent : ''; k=j+1; });
    return Array.from(o, z=>z==null?'':String(z)); }); }
function lireCsv(txt){ txt=txt.replace(/^﻿/,''); const l1=txt.split(/\r?\n/)[0], sep=[';','\t',','].sort((a,b)=>l1.split(b).length-l1.split(a).length)[0];
  const rows=[]; let row=[], cur='', q=false;
  for(let i=0;i<txt.length;i++){ const c=txt[i];
    if(q){ if(c==='"'){ if(txt[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=c; }
    else if(c==='"') q=true; else if(c===sep){ row.push(cur); cur=''; }
    else if(c==='\n'||c==='\r'){ if(c==='\r'&&txt[i+1]==='\n') i++; row.push(cur); rows.push(row); row=[]; cur=''; }
    else cur+=c; }
  if(cur||row.length){ row.push(cur); rows.push(row); }
  return rows; }
W.impLireCsv = lireCsv;   /* exposé pour le contrôle automatique */
function charger(nom, taille, rows){ rows=rows.filter(r=>r.some(c=>String(c).trim()!==''));
  if(rows.length<2) return toast('Fichier vide','La première ligne doit contenir les en-têtes, suivie d\'au moins une ligne de données','err');
  if(rows.length-1>MAXL) return toast('Fichier trop volumineux',(rows.length-1)+' lignes : '+MAXL+' lignes maximum','err');
  const heads=rows[0].map(h=>String(h).replace(/\*/g,'').trim()), t=T[I.type];
  I.file={nom:nom, taille:taille, heads:heads, rows:rows.slice(1)}; I.map={};
  t.cols.forEach(c=>{ const j=heads.findIndex(h=>norm(h)===norm(c[1])||norm(h)===norm(c[0])); if(j>=0) I.map[c[0]]=j; });
  I.max=2; I.res=null; I.filtre='tout'; render(); toast('Fichier chargé', nom+' · '+(rows.length-1)+' ligne(s)','ok'); }
W.impFichier = async f => { if(!f) return; const ext=(f.name.split('.').pop()||'').toLowerCase();
  if(f.size>MAXO) return toast('Fichier trop volumineux','5 Mo maximum','err');
  try{ if(ext==='xlsx') charger(f.name, f.size, await lireXlsx(await f.arrayBuffer()));
    else if(ext==='csv'||ext==='txt') charger(f.name, f.size, lireCsv(await f.text()));
    else toast('Format non pris en charge', ext==='xls'?'Enregistrez le classeur au format .xlsx ou .csv (format Excel 97-2003 non lu)':'Formats acceptés : .xlsx ou .csv','err'); }
  catch(e){ toast('Lecture impossible', e.message,'err'); } };
/* exemples : tableau de valeurs dans l'ordre des colonnes, ou objet {clé: valeur} */
const exLignes = t => t.ex.map(o=>Array.isArray(o) ? o : t.cols.map(c=>o[c[0]]==null?'':o[c[0]]));
W.impExemple = () => { const t=T[I.type]; charger('exemple-'+I.type+'.xlsx', 2048, [t.cols.map(c=>c[1])].concat(exLignes(t))); };
const telecharger = (nom, lignes) => { const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['﻿'+lignes.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download=nom; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); };
W.impModele = () => { const t=T[I.type]; telecharger('modele-import-'+I.type+'.csv', [t.cols.map(c=>c[1]+(c[2]?' *':''))].concat(exLignes(t).slice(0,2)));
  toast('Modèle téléchargé','modele-import-'+I.type+'.csv · s\'ouvre dans Excel','ok'); };

/* ── Contrôle ligne par ligne ── */
function controle(){ const t=T[I.type], F_=I.file, vus={}; if(!F_) return [];
  const jk=I.map[t.key.split('|')[0]], cles=new Set(jk==null?[]:F_.rows.map(r=>String(r[jk]==null?'':r[jk]).trim().toUpperCase()));   /* clés présentes dans le fichier */
  return F_.rows.map((r,i)=>{ const v={}, err=[];
    t.cols.forEach(([k,lb,req,nat])=>{ const j=I.map[k], raw=j==null?'':String(r[j]==null?'':r[j]).trim();
      if(!raw){ if(req) err.push(lb+' obligatoire'); v[k]=nat==='num'?null:''; return; }
      if(nat==='num'){ const n=nb(raw); if(n==null) err.push(lb+' : nombre attendu ('+raw+')'); v[k]=n; }
      else if(nat==='mail'){ if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw)) err.push(lb+' invalide ('+raw+')'); v[k]=raw; }
      else v[k]=(k==='code'||k==='ref'||k==='dep'||k==='id') ? raw.toUpperCase() : raw; });
    if(!err.length){ const e=t.chk(v, cles); if(e) err.push(e); }
    const k=keyOf(t,v); if(!err.length){ if(vus[k]) err.push('Doublon dans le fichier (ligne '+vus[k]+')'); else vus[k]=i+2; }
    const ex=!err.length && t.find(v);
    return {n:i+2, v:v, raw:r, st:err.length?'err':ex?(t.toujoursMaj||I.mode==='maj'?'maj':'ign'):'ok', msg:err.join(' · '), o:ex}; }); }

W.impImporter = () => { if(!can('IMPORT_DONNEES')) return toast('Droit insuffisant','Import de données non autorisé','err');
  const t=T[I.type], L=controle(), E=L.filter(l=>l.st==='err');
  I.num='IMP-'+aujourdhui.slice(6,10)+'-'+String(I.seq++).padStart(4,'0');
  const res={num:I.num, n:L.length, cr:0, mj:0, ig:L.filter(l=>l.st==='ign').length, er:E.length, L:L, refuse:I.bloquer&&E.length>0};
  if(!res.refuse) (t.ordre?L.slice().sort(t.ordre):L).forEach(l=>{ if(l.st==='ok'){ t.cree(l.v); res.cr++; } else if(l.st==='maj'){ t.maj(l.o,l.v); res.mj++; } });
  res.st=res.refuse?'Refusé':E.length?'Terminé avec erreurs':'Terminé';
  I.h.unshift({d:aujourdhui+' '+hm(), u:user(), type:t.lb, fic:I.file.nom, n:res.n, cr:res.cr, mj:res.mj, ig:res.ig, er:res.er, st:res.st, num:res.num});
  I.res=res; I.step=4; I.max=4; render();
  toast(res.refuse?'Import refusé':'Import terminé', res.refuse?E.length+' ligne(s) en erreur : aucune donnée importée':res.cr+' créée(s) · '+res.mj+' mise(s) à jour · '+res.ig+' ignorée(s) · '+res.er+' erreur(s)', res.refuse?'err':E.length?'warn':'ok'); };
W.impRapport = () => { const r=I.res, t=T[I.type];
  telecharger('rapport-erreurs-'+r.num+'.csv', [['Ligne','Erreur'].concat(t.cols.map(c=>c[1]))]
    .concat(r.L.filter(l=>l.st==='err').map(l=>[l.n,l.msg].concat(t.cols.map(c=>I.map[c[0]]==null?'':l.raw[I.map[c[0]]]))))); };

W.impSet = (k,v) => { I[k]=v; if(k==='type'){ Object.assign(I,{file:null, map:{}, res:null, max:1, step:1}); } render(); };
W.impMap = (k,v) => { if(v==='') delete I.map[k]; else I.map[k]=+v; render(); };
W.impStep = n => { if(n<=I.max && !(n===4&&!I.res)){ I.step=n; render(); } };
W.impSuivant = () => { if(I.step===1){ I.step=2; I.max=Math.max(I.max,2); }
  else if(I.step===2){ if(!I.file) return toast('Aucun fichier','Choisissez un fichier .xlsx ou .csv','err');
    const m=T[I.type].cols.filter(c=>c[2]&&I.map[c[0]]==null); if(m.length) return toast('Colonnes obligatoires manquantes', m.map(c=>c[1]).join(', '),'err');
    I.step=3; I.max=3; }
  render(); };
W.impNouveau = () => { Object.assign(I,{tab:'new', step:1, max:1, file:null, map:{}, res:null}); render(); };

/* ── Écran ── */
(function(){ if(document.getElementById('imp-css')) return; const s=document.createElement('style'); s.id='imp-css'; s.textContent=
  '.imp-bar{display:flex;gap:8px;padding:10px;border:1px solid var(--line);border-radius:10px;margin-bottom:14px;background:var(--surface,#fff)}'
 +'.imp-st{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}.imp-st .b{display:inline-flex;align-items:center;gap:8px}'
 +'.imp-n{display:inline-flex;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;border-radius:10px;align-items:center;justify-content:center;font-size:11px;background:var(--bg-2,#eef0f3);color:var(--ink-2)}'
 +'.imp-st .on{border-color:var(--accent,#1f5eff);box-shadow:0 0 0 1px var(--accent,#1f5eff) inset}.imp-st .on .imp-n,.imp-st .ok .imp-n{background:var(--primary,#1e2a5a);color:#fff}'
 +'.imp-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 14px}.imp-chip{border:1px solid var(--line);border-radius:8px;padding:7px 12px;font-size:13px;font-weight:600;background:var(--bg-2,#f4f6fa)}.imp-chip i{color:var(--danger,#c0392b);font-style:normal}'
 +'.imp-drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:150px;border:2px dashed var(--line);border-radius:12px;cursor:pointer;color:var(--ink-3);text-align:center;padding:16px}'
 +'.imp-drop:hover,.imp-drop.ov{border-color:var(--accent,#1f5eff);background:#f5f8ff}.imp-ft{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:14px}';
  document.head.appendChild(s); })();
const ST = {ok:['À créer','o'], maj:['Mise à jour','i'], ign:['Existe · ignorée','n'], err:['Erreur','d']};

function etape1(t){ const req=t.cols.filter(c=>c[2]).length;
  return '<div class="grid">'+xcard('Que souhaitez-vous importer ?',
      '<div class="f"><label>Type d\'import <span class="req">*</span></label>'+xsel(Object.keys(T).map(k=>[k,T[k].lb]),I.type,'impSet(\'type\',this.value)','260px')+'</div>'
     +'<div class="f" style="margin-top:12px"><label>Si une ligne existe déjà (même '+esc(t.cols[0][1].toLowerCase())+')</label>'
     +(t.toujoursMaj?'<input disabled value="Mettre à jour l\'article existant (un tarif porte toujours sur un article existant)">'
       :xsel([['ignore','Ignorer les lignes qui existent déjà'],['maj','Mettre à jour les lignes existantes']],I.mode,'impSet(\'mode\',this.value)','100%'))+'</div>'
     +'<div style="margin-top:12px">'+xchk(I.bloquer,'impSet(\'bloquer\',this.checked)','Bloquer tout l\'import si une ligne est en erreur')+'</div>','c6')
    +xcard('Modèle de fichier','<div class="mini">Colonnes attendues (<span style="color:var(--danger)">*</span> obligatoire) · '+t.cols.length+' colonnes dont '+req+' obligatoire(s)</div>'
     +'<div class="imp-chips">'+t.cols.map(c=>'<span class="imp-chip">'+esc(c[1])+(c[2]?' <i>*</i>':'')+'</span>').join('')+'</div>'
     +xbtn('Télécharger le modèle','impModele()','s')
     +'<div class="mini" style="margin-top:12px">Champs obligatoires et contrôles identiques à ceux de la création manuelle (écran '+esc(t.lb)+').</div>'
     +'<div class="mini" style="margin-top:4px">Format .xlsx ou .csv · 5 Mo et '+F(MAXL)+' lignes maximum · première ligne = en-têtes de colonnes.</div>','c6')+'</div>'
    +'<div class="imp-ft"><span></span>'+xbtn('Suivant →','impSuivant()','p')+'</div>'; }

function etape2(t){ const F_=I.file;
  const zone='<label class="imp-drop" ondragover="event.preventDefault();this.classList.add(\'ov\')" ondragleave="this.classList.remove(\'ov\')" ondrop="event.preventDefault();this.classList.remove(\'ov\');impFichier(event.dataTransfer.files[0])">'
    +'<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0-4 4m4-4 4 4M4 20h16"/></svg>'
    +'<b style="color:var(--ink)">'+(F_?'Remplacer le fichier':'Glisser le fichier ici ou cliquer pour le choisir')+'</b><span class="mini">'+esc(t.lb)+' · .xlsx ou .csv · 5 Mo maximum</span>'
    +'<input type="file" accept=".xlsx,.xls,.csv" style="display:none" onchange="impFichier(this.files[0]);this.value=\'\'"></label>'
    +'<div style="margin-top:10px">'+xbtn('Utiliser le fichier d\'exemple','impExemple()','s')+' <span class="mini">données de démonstration, avec quelques lignes volontairement en erreur</span></div>';
  const corr=!F_?'':xcard('Correspondance des colonnes','<div class="mini" style="margin-bottom:8px">'+esc(F_.nom)+' · '+F(Math.max(1,Math.round(F_.taille/1024)))+' Ko · '+F_.rows.length+' ligne(s) de données · '+F_.heads.length+' colonne(s)</div>'
    +xtable(['Champ SoftShop','Colonne du fichier','Exemple (1re ligne)'],t.cols.map(([k,lb,req])=>{ const j=I.map[k];
      return ['<b>'+esc(lb)+'</b>'+(req?' <span class="req">*</span>':''),
        '<select onchange="impMap(\''+k+'\',this.value)" style="width:240px'+(req&&j==null?';border-color:var(--danger)':'')+'"><option value="">— Non importée —</option>'
          +F_.heads.map((h,i)=>'<option value="'+i+'"'+(j===i?' selected':'')+'>'+esc(h||'Colonne '+(i+1))+'</option>').join('')+'</select>',
        j==null?'<span class="mini">—</span>':esc(String(F_.rows[0][j]==null?'':F_.rows[0][j]))]; })),'c12');
  return '<div class="grid">'+xcard('Fichier à importer',zone,'c12')+corr+'</div>'
    +'<div class="imp-ft">'+xbtn('← Précédent','impStep(1)','s')+xbtn('Suivant →','impSuivant()','p')+'</div>'; }

function etape3(t){ const L=controle(), c=k=>L.filter(l=>l.st===k).length, E=c('err'), imp=c('ok')+c('maj'), bloq=I.bloquer&&E>0;
  const V=I.filtre==='tout'?L:L.filter(l=>l.st===I.filtre);
  return '<div class="grid">'+xkpi('Lignes lues',L.length,'',esc(I.file.nom))+xkpi('À créer',c('ok'),'','nouvelles fiches')
      +xkpi('Existantes',c('maj')+c('ign'),'',c('maj')+' mise(s) à jour · '+c('ign')+' ignorée(s)')+xkpi('En erreur',E,'',E?'non importées':'aucune')
    +xcard('Contrôle des lignes',
      '<div class="filters" style="margin-bottom:10px">'+xsel([['tout','Toutes les lignes'],['err','Erreurs'],['ok','À créer'],['maj','Mises à jour'],['ign','Ignorées']],I.filtre,'impSet(\'filtre\',this.value)','200px')+'</div>'
      +(V.length?xtable(['>Ligne'].concat(t.cols.map(c=>c[1]),['Statut','Message']),V.slice(0,300).map(l=>[l.n].concat(t.cols.map(c=>{ const x=l.v[c[0]]; return x==null||x===''?'<span class="mini">—</span>':esc(c[3]==='num'?F(x):x); }),
        [xb(ST[l.st][0],ST[l.st][1]),'<span class="mini"'+(l.st==='err'?' style="color:var(--danger)"':'')+'>'+esc(l.msg)+'</span>'])),
        '<span>'+Math.min(V.length,300)+' ligne(s) affichée(s) sur '+V.length+'</span>'):'<div class="mini">Aucune ligne pour ce filtre.</div>'),'c12')+'</div>'
    +(bloq?xnote(E+' ligne(s) en erreur et l\'option « Bloquer tout l\'import si une ligne est en erreur » est cochée : corrigez le fichier ou décochez l\'option.','w')
      :E?xnote('Les lignes en erreur ne seront pas importées. Le rapport d\'erreurs sera téléchargeable à la fin.','i'):'')
    +'<div class="imp-ft">'+xbtn('← Précédent','impStep(2)','s')
    +'<button class="b b-p"'+(bloq||!imp||!can('IMPORT_DONNEES')?' disabled':'')+' onclick="impImporter()">Importer '+imp+' ligne(s)</button></div>'; }

function etape4(t){ const r=I.res;
  return '<div class="grid">'+xkpi('Créées',r.cr,'',esc(t.lb.toLowerCase()))+xkpi('Mises à jour',r.mj,'','fiches existantes')+xkpi('Ignorées',r.ig,'','déjà existantes')+xkpi('Erreurs',r.er,'','lignes non importées')+'</div>'
    +xnote(r.refuse?'Import <b>'+r.num+'</b> refusé : des lignes sont en erreur et l\'option de blocage est active. Aucune donnée n\'a été importée.'
      :'Import <b>'+r.num+'</b> '+(r.er?'terminé avec erreurs':'terminé')+' : '+r.cr+' création(s), '+r.mj+' mise(s) à jour. Inscrit dans l\'historique des imports.', r.refuse||r.er?'w':'i')
    +'<div class="imp-ft"><span>'+(SCR[t.route]?xbtn('Voir : '+t.lb,"go('"+t.route+"')",'s')+' ':'')+(r.er?xbtn('Télécharger le rapport d\'erreurs','impRapport()','s'):'')+'</span>'+xbtn('Nouvel import','impNouveau()','p')+'</div>'; }

xscr(R, 'Imports Excel', ['Paramétrage','Imports Excel'], 'IMPORT_DONNEES', ()=>{
  const t=T[I.type], onglets='<div class="imp-bar"><button class="b '+(I.tab==='new'?'b-p':'b-s')+'" onclick="impSet(\'tab\',\'new\')">Nouvel import</button>'
    +'<button class="b '+(I.tab==='hist'?'b-p':'b-s')+'" onclick="impSet(\'tab\',\'hist\')">Historique <span class="imp-n" style="margin-left:6px">'+I.h.length+'</span></button></div>';
  if(I.tab==='hist') return onglets+xgrid(xcard('Historique des imports',xtable(['Date','Utilisateur','Type','Fichier','>Lignes','>Créées','>Mises à jour','>Ignorées','>Erreurs','Statut'],
    I.h.map(h=>[esc(h.d),esc(h.u),esc(h.type),esc(h.fic)+(h.num?'<div class="mini">'+h.num+'</div>':''),h.n,h.cr,h.mj,h.ig,h.er,xb(h.st,h.st==='Terminé'?'o':h.st==='Refusé'?'d':'w')])),'c12'));
  const lb=['Type et modèle','Fichier','Contrôle','Résultat'];
  const steps='<div class="imp-st">'+lb.map((l,i)=>{ const n=i+1, dispo=n<=I.max&&!(n===4&&!I.res);
    return '<button class="b b-s'+(I.step===n?' on':dispo?' ok':'')+'"'+(dispo?'':' disabled')+' onclick="impStep('+n+')"><span class="imp-n">'+n+'</span>'+l+'</button>'; }).join('')+'</div>';
  return onglets+steps+(I.step===1?etape1(t):I.step===2?etape2(t):I.step===3?etape3(t):etape4(t));
},{sub:'Import de données depuis Excel ou CSV : clients, fournisseurs, articles, tarifs, stock initial, plan comptable et catégories'});
})();
