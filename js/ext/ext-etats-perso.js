/* ══════════════════════════════════════════════════════════════════
   PILOTAGE › ÉTATS PERSONNALISÉS — éditeur d'états (tableaux, tableaux croisés, graphiques, tableaux de bord)
   Sources = données réelles de la maquette (pièces de vente / achat, série mensuelle de Pilotage, articles, clients,
   stock par dépôt, mouvements, documents de stock, transferts, collaborateurs). Chaque source déclare ses champs
   (libellé, type, catégorie) et lit ses lignes à chaque calcul (aucune copie).
   Un état = configuration seule (jamais de données) : {id, nom, desc, type, src, champs, cols, filtres{mode,conds},
   tris, grp, tot, cf, pv (tableau croisé), gr (graphique), db (tableau de bord), partage, favs, cree, modif, createur}.
   Enregistrement : localStorage (même mécanisme que les préférences de saisie). Droits : profil connecté (S.role),
   permission de la source (can), partage personnel / utilisateurs / groupe / tous.
   Rendu et exports passent par une « matrice » commune (tableau, croisé, graphique) : CSV, Excel, PDF, copie.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window; if(typeof xscr!=='function') return;
const RT = '/pilotage/etats-perso', LS = 'softshop.etatsPerso.v1';
/* gestionnaire inline sûr : arguments en JSON, échappé pour l'attribut HTML ; EV = argument « event », TV = « this.value », TC = « this.checked » */
const EV = {__js:'event'}, TV = {__js:'this.value'}, TC = {__js:'this.checked'};
const H = (fn,...a) => esc(fn+'('+a.map(x=>x&&x.__js?x.__js:JSON.stringify(x)).join(',')+')');
const pad2 = n => String(n).padStart(2,'0');
const ymd = (y,m,d) => y+'-'+pad2(m)+'-'+pad2(d);
const iso = d => { const s=String(d||''); if(/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0,10); const m=/^(\d{2})\/(\d{2})\/(\d{4})/.exec(s); return m?m[3]+'-'+m[2]+'-'+m[1]:''; };
const AUJ = () => iso(typeof aujourdhui!=='undefined'?aujourdhui:'14/08/2026');
const moi = () => S.role;
const nomU = r => (ROLES[r]||{}).u||r;
const MOISL = ['Janv.','Févr.','Mars','Avr.','Mai','Juin','Juil.','Août','Sept.','Oct.','Nov.','Déc.'];
const COLS = ['#2563EB','#0EA5E9','#AA9E39','#BE123C','#575D8F','#16A34A','#D97706','#7C3AED','#0F766E','#DB2777'];

/* ══ 1. Sources de données ══ */
const CAT = {G:'Informations générales',I:'Identifiants',D:'Dates',C:'Données commerciales',Q:'Données quantitatives',F:'Données financières',S:'Statuts',R:'Relations'};
const TYP = {txt:'Texte',int:'Nombre entier',dec:'Nombre décimal',mt:'Montant',pct:'Pourcentage',date:'Date',dt:'Date et heure',bool:'Booléen'};
const c = (k,lb,t,cat) => ({k:k, lb:lb, t:t, cat:cat});
const depO = c_ => (DB.depots||[]).find(d=>d.c===c_) || {};
const siteDe = c_ => depO(c_).site || '';
const art = r => (typeof artDe==='function' ? artDe(r) : null) || {};
const PILDEP = {'Magasin Analakely':'DEP-VENTE','Dépôt Ivato':'DEP-IVATO','Réserve centrale':'DEP-RESERVE'};
const mvDate = s => { const m=/^(\d{2})\/(\d{2})(?:\/(\d{4}))?/.exec(String(s||'')); return m?(m[3]||AUJ().slice(0,4))+'-'+m[2]+'-'+m[1]:''; };
const SRC = {
  ventes:{lb:'Ventes · pièces', perm:'DOCUMENTS_VENTE_GESTION', ch:[c('n','N° de pièce','txt','I'),c('type','Type de pièce','txt','G'),c('date','Date','date','D'),c('echeance','Échéance','date','D'),
    c('client','Client','txt','R'),c('codeClient','Code client','txt','I'),c('site','Site','txt','R'),c('depot','Dépôt','txt','R'),c('vendeur','Vendeur','txt','C'),c('createur','Créé par','txt','G'),
    c('ht','Montant HT','mt','F'),c('tva','TVA','mt','F'),c('ttc','Montant TTC','mt','F'),c('reste','Reste à régler','mt','F'),c('statut','Statut','txt','S'),c('valide','Validée','bool','S')],
    rows:()=>(DB.docs||[]).map(d=>({n:d.n,type:d.tyl||d.ty,date:iso(d.d),echeance:iso(d.ec),client:d.t||'',codeClient:d.tc||'',site:siteDe(d.dep),depot:d.dep||'',vendeur:d.vendeur||d.cr||'',createur:d.cr||'',
      ht:+d.ht||0,tva:(+d.ttc||0)-(+d.ht||0),ttc:+d.ttc||0,reste:+d.rr||0,statut:d.el||'',valide:(+d.e||0)>=2}))},
  ventesMois:{lb:'Ventes mensuelles (Pilotage)', perm:'RAPPORTS_CONSULTATION', ch:[c('date','Mois','date','D'),c('site','Site','txt','R'),c('depot','Dépôt','txt','R'),c('representant','Représentant','txt','C'),
    c('famille','Famille d\'articles','txt','C'),c('ca','Chiffre d\'affaires','mt','F'),c('cout','Coût d\'achat','mt','F'),c('marge','Marge brute','mt','F'),c('tauxMarge','Taux de marge','pct','F'),
    c('encaisse','Encaissé','mt','F'),c('retours','Retours','mt','F')],
    rows:()=>(W.PIL_ROWS||[]).map(r=>{ const dp=PILDEP[r.dep]||r.dep; return {date:ymd(2025+Math.floor(r.i/12),r.i%12+1,1),site:siteDe(dp),depot:dp,representant:r.rep,famille:r.fam,
      ca:r.ca,cout:r.pr,marge:r.ca-r.pr,tauxMarge:r.ca?(r.ca-r.pr)/r.ca*100:0,encaisse:r.enc,retours:r.ret}; })},
  achats:{lb:'Achats · pièces', perm:'DOCUMENTS_ACHAT_GESTION', ch:[c('n','N° de pièce','txt','I'),c('type','Type de pièce','txt','G'),c('date','Date','date','D'),c('fournisseur','Fournisseur','txt','R'),
    c('site','Site','txt','R'),c('depot','Dépôt','txt','R'),c('acheteur','Acheteur','txt','C'),c('conditions','Conditions de paiement','txt','C'),c('ht','Montant HT','mt','F'),c('ttc','Montant TTC','mt','F'),c('statut','Statut','txt','S')],
    rows:()=>(DB.achats||[]).map(d=>({n:d.n,type:d.tyl||d.ty,date:iso(d.d),fournisseur:d.t||'',site:d.site||siteDe(d.depot||d.dep),depot:d.depot||d.dep||'',acheteur:d.acheteur||d.cr||'',conditions:d.cdp||'',ht:+d.ht||0,ttc:+d.ttc||0,statut:d.el||''}))},
  articles:{lb:'Articles', perm:'CATALOGUE_CONSULTATION', ch:[c('article','Référence','txt','I'),c('designation','Désignation','txt','G'),c('famille','Famille d\'articles','txt','C'),c('unite','Unité','txt','G'),
    c('pv','Prix de vente','mt','F'),c('cmup','CMUP','mt','F'),c('pa','Dernier prix d\'achat','mt','F'),c('margePct','Taux de marge','pct','F'),c('tva','Taux de TVA','pct','F'),
    c('stock','Stock','dec','Q'),c('seuil','Seuil d\'alerte','dec','Q'),c('valeur','Valeur du stock (CMUP)','mt','F'),c('sousSeuil','Sous le seuil','bool','S')],
    rows:()=>(typeof ARTS==='function'?ARTS():[]).map(a=>({article:a.r,designation:a.d,famille:a.c||'',unite:a.u||'',pv:+a.pv||0,cmup:+a.cmup||0,pa:+a.pa||0,margePct:a.pv?(a.pv-(a.cmup||0))/a.pv*100:0,
      tva:+a.tva||0,stock:+a.q||0,seuil:+a.s||0,valeur:(+a.q||0)*(+a.cmup||0),sousSeuil:a.q!=null&&+a.q<(+a.s||0)}))},
  clients:{lb:'Clients', perm:'TIERS_CONSULTATION', ch:[c('codeClient','Code client','txt','I'),c('client','Client','txt','G'),c('tel','Téléphone','txt','G'),c('encours','Encours','mt','F'),c('plafond','Plafond de crédit','mt','F'),
    c('r30','Retard 30 j','mt','F'),c('r60','Retard 60 j','mt','F'),c('r90','Retard 90 j et plus','mt','F'),c('depasse','Plafond dépassé','bool','S')],
    rows:()=>(DB.tiers||[]).filter(t=>!t.t||t.t==='C').map(t=>({codeClient:t.c,client:t.n,tel:t.tel||'',encours:+t.enc||0,plafond:+t.pl||0,r30:+t.r30||0,r60:+t.r60||0,r90:+t.r90||0,depasse:(+t.enc||0)>(+t.pl||0)}))},
  stock:{lb:'Stock par dépôt', perm:'STOCK_CONSULTATION', ch:[c('article','Référence','txt','I'),c('designation','Désignation','txt','G'),c('famille','Famille d\'articles','txt','C'),c('site','Site','txt','R'),c('depot','Dépôt','txt','R'),
    c('reel','Stock réel','dec','Q'),c('reserve','Réservé','dec','Q'),c('attendu','Entrées attendues','dec','Q'),c('disponible','Disponible','dec','Q'),c('valeur','Valeur (CMUP)','mt','F')],
    rows:()=>{ const out=[]; Object.keys(DB.stkDep||{}).forEach(r=>{ const a=art(r); Object.keys(DB.stkDep[r]).forEach(dp=>{ const m=DB.stkDep[r][dp]||{};
      out.push({article:r,designation:a.d||r,famille:a.c||'',site:siteDe(dp),depot:dp,reel:+m.re||0,reserve:+m.rs||0,attendu:+m.en||0,disponible:(+m.re||0)-(+m.rs||0),valeur:(+m.re||0)*(+a.cmup||0)}); }); }); return out; }},
  mvt:{lb:'Mouvements de stock', perm:'STOCK_CONSULTATION', ch:[c('date','Date','date','D'),c('heure','Heure','txt','D'),c('nature','Nature du mouvement','txt','G'),c('document','Document','txt','I'),c('site','Site','txt','R'),c('depot','Dépôt','txt','R'),
    c('article','Référence','txt','I'),c('designation','Désignation','txt','G'),c('quantite','Quantité (signée)','dec','Q'),c('entree','Entrée','dec','Q'),c('sortie','Sortie','dec','Q'),c('utilisateur','Utilisateur','txt','G'),
    c('ordre','N° d\'ordre','int','I'),c('service','Service','txt','R'),c('consommateur','Consommateur','txt','R'),
    c('pu','Prix unitaire','mt','F'),c('montantE','Montant entrée','mt','F'),c('montantS','Montant sortie','mt','F')],
    rows:()=>{ const D=docsStock(), nb={}; return (X.mvt||[]).map(m=>{ const q=+m[5]||0, d=D[m[2]]||{}, l=(d.lignes||[]).find(x=>x.r===m[4]), pu=l?(+l.cu||0):(+art(m[4]).cmup||0); nb[m[2]]=(nb[m[2]]||0)+1;
      return {date:mvDate(m[0]),heure:(/\d{2}:\d{2}/.exec(m[0])||[''])[0],nature:m[1],document:m[2],site:siteDe(m[3]),depot:m[3],article:m[4],designation:art(m[4]).d||m[4],
      quantite:q,entree:q>0?q:0,sortie:q<0?-q:0,utilisateur:m[6]||'',ordre:nb[m[2]],service:serviceDe(d.collab),consommateur:d.collab||'',pu:pu,montantE:q>0?q*pu:0,montantS:q<0?-q*pu:0}; }); }},
  docstock:{lb:'Documents de stock · lignes', perm:'STOCK_CONSULTATION', ch:[c('n','N° de document','txt','I'),c('type','Type','txt','G'),c('date','Date','date','D'),c('statut','Statut','txt','S'),c('site','Site','txt','R'),
    c('depot','Dépôt','txt','R'),c('motif','Motif','txt','G'),c('collaborateur','Collaborateur','txt','R'),c('article','Référence','txt','I'),c('designation','Désignation','txt','G'),
    c('quantite','Quantité','dec','Q'),c('cu','Coût unitaire','mt','F'),c('valeur','Valeur','mt','F')],
    rows:()=>{ const out=[], D=(X.sd&&X.sd.docs)||{}; [['entrees','Entrée'],['sorties','Sortie']].forEach(([k,lb])=>(D[k]||[]).forEach(d=>(d.lignes||[]).forEach(l=>out.push({n:d.n,type:lb,date:iso(d.date),statut:d.st||'',
      site:d.site||siteDe(d.dep),depot:d.dep,motif:d.motif||'',collaborateur:d.collab||'',article:l.r,designation:art(l.r).d||l.r,quantite:+l.q||0,cu:+l.cu||0,valeur:(+l.q||0)*(+l.cu||0)})))); return out; }},
  transferts:{lb:'Transferts · lignes', perm:'STOCK_CONSULTATION', ch:[c('n','N° de transfert','txt','I'),c('date','Date','date','D'),c('de','Dépôt de départ','txt','R'),c('vers','Dépôt d\'arrivée','txt','R'),
    c('statut','Statut','txt','S'),c('article','Référence','txt','I'),c('designation','Désignation','txt','G'),c('quantite','Quantité envoyée','dec','Q'),c('recu','Quantité reçue','dec','Q')],
    rows:()=>{ const out=[]; (X.tr||[]).forEach(t=>(t.l||[]).forEach(l=>out.push({n:t.n,date:iso(t.date)||mvDate(((t.h||[])[0]||[])[1]),de:t.de,vers:t.vers,
      statut:t.wf==='annule'?'Annulé':t.st===0?'Brouillon':['','Expédié','En cours','Reçu'][t.st]||'Validé',article:l.r,designation:art(l.r).d||l.r,quantite:+l.q||0,recu:l.rc==null?0:+l.rc}))); return out; }},
  collab:{lb:'Collaborateurs', perm:'REFERENTIEL_GESTION', ch:[c('nom','Collaborateur','txt','G'),c('identifiant','Identifiant','txt','I'),c('nature','Nature','txt','G'),c('type','Type','txt','G'),
    c('service','Service','txt','R'),c('tel','Téléphone','txt','G'),c('actif','Actif','bool','S')],
    rows:()=>(X.col||[]).map(x=>({nom:x.n,identifiant:x.u||'',nature:x.nat||'Salarié',type:W.collabInfo?collabInfo(x.n).type:(x.f||[]).join(', '),service:W.serviceLib&&x.svc?serviceLib(x.svc):(x.svc||''),tel:x.tel||'',actif:x.actif!==false}))}
};
/* Journal de stock : document d'origine d'un mouvement (consommateur, coût de la ligne) et service du consommateur */
const docsStock = () => { const g={}, D=(X.sd&&X.sd.docs)||{}; ['entrees','sorties'].forEach(k=>(D[k]||[]).forEach(d=>{ g[d.n]=d; })); return g; };
const serviceDe = n => { const x=(X.col||[]).find(y=>y.n===n); return x?(W.serviceLib&&x.svc?serviceLib(x.svc):(x.svc||'')):''; };
const srcOk = k => !!SRC[k] && can(SRC[k].perm);
const champ = (src,k) => (SRC[src]&&SRC[src].ch.find(x=>x.k===k)) || {k:k, lb:k||'', t:'txt', cat:'G'};
const lib = (src,k) => champ(src,k).lb;
const NUMT = ['int','dec','mt','pct'];
const estNum = t => NUMT.indexOf(t)>=0;
const estDate = t => t==='date'||t==='dt';

/* ══ 2. Moteur : périodes, filtres, tris, regroupements, agrégations ══ */
const GRAN = {jour:'Jour',mois:'Mois',trim:'Trimestre',annee:'Année'};
const bucket = (v,g) => { if(v==null||v===''||!g) return v; const s=String(v);
  return g==='annee'?s.slice(0,4):g==='trim'?s.slice(0,4)+'-T'+(Math.floor((+s.slice(5,7)-1)/3)+1):g==='mois'?s.slice(0,7):s.slice(0,10); };
const bucketLib = (v,g) => { const s=String(v==null?'':v); if(g==='mois'&&/^\d{4}-\d{2}$/.test(s)) return MOISL[+s.slice(5,7)-1]+' '+s.slice(0,4);
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4); return s===''?'(vide)':s; };
const PER = {today:'Aujourd\'hui',week:'Cette semaine',month:'Ce mois',quarter:'Ce trimestre',year:'Cette année',custom:'Période personnalisée'};
const periode = p => { const t=AUJ(), y=+t.slice(0,4), m=+t.slice(5,7), d=+t.slice(8,10), fin=(Y,M)=>new Date(Y,M,0).getDate();
  if(p==='today') return [t,t];
  if(p==='week'){ const D=new Date(y,m-1,d), w=(D.getDay()+6)%7, a=new Date(y,m-1,d-w), b=new Date(y,m-1,d-w+6); return [ymd(a.getFullYear(),a.getMonth()+1,a.getDate()),ymd(b.getFullYear(),b.getMonth()+1,b.getDate())]; }
  if(p==='month') return [ymd(y,m,1),ymd(y,m,fin(y,m))];
  if(p==='quarter'){ const q=Math.floor((m-1)/3)*3; return [ymd(y,q+1,1),ymd(y,q+3,fin(y,q+3))]; }
  if(p==='year') return [ymd(y,1,1),ymd(y,12,31)];
  return ['','9999']; };
const OPS = {eq:'Égal à',ne:'Différent de',ct:'Contient',nct:'Ne contient pas',sw:'Commence par',gt:'Supérieur à',lt:'Inférieur à',bt:'Entre deux valeurs',em:'Est vide',nem:'N\'est pas vide',in:'Sélection multiple',per:'Période'};
const opsDe = t => estDate(t)?['per','eq','ne','gt','lt','bt','em','nem']:estNum(t)?['eq','ne','gt','lt','bt','em','nem']:t==='bool'?['eq']:['eq','ne','ct','nct','sw','in','em','nem'];
const test = (row,cd,t) => { const v=row[cd.f], vide=v==null||v==='', sv=String(vide?'':v).toLowerCase(), a=cd.v==null?'':String(cd.v), al=a.toLowerCase(), N=estNum(t);
  switch(cd.op){
    case 'eq': return t==='bool'?String(!!v)===a:N?+v===+a:sv===al;
    case 'ne': return N?+v!==+a:sv!==al;
    case 'ct': return sv.indexOf(al)>=0;  case 'nct': return sv.indexOf(al)<0;  case 'sw': return sv.indexOf(al)===0;
    case 'gt': return N?+v>+a:sv>al;  case 'lt': return N?+v<+a:sv<al;
    case 'bt': return N?(+v>=+a&&+v<=+cd.v2):(sv>=al&&sv<=String(cd.v2||'9999').toLowerCase());
    case 'em': return vide;  case 'nem': return !vide;
    case 'in': return a.split(';').map(x=>x.trim().toLowerCase()).filter(Boolean).indexOf(sv)>=0;
    case 'per': { const P=cd.v==='custom'?[cd.v2||'',cd.v3||'9999']:periode(cd.v); return !vide && sv>=P[0] && sv<=P[1]; }
  } return true; };
const filtrer = (rows,F,src) => { const L=((F&&F.conds)||[]).filter(x=>x.f&&x.op); if(!L.length) return rows;
  return rows.filter(r=>{ const R=L.map(x=>test(r,x,champ(src,x.f).t)); return F.mode==='OR'?R.some(Boolean):R.every(Boolean); }); };
const cmpV = (x,y) => (typeof x==='number'&&typeof y==='number')?x-y:String(x==null?'':x).localeCompare(String(y==null?'':y),'fr',{numeric:true});
const AGG = {sum:'Somme',avg:'Moyenne',count:'Nombre',dcount:'Nombre distinct',min:'Minimum',max:'Maximum'};
const agg = (rows,f,a) => { if(a==='count'||!f) return rows.length; const V=rows.map(r=>r[f]);
  if(a==='dcount') return new Set(V.map(String)).size; const n=V.map(Number).filter(x=>!isNaN(x)); if(!n.length) return 0;
  if(a==='sum') return n.reduce((s,x)=>s+x,0); if(a==='avg') return n.reduce((s,x)=>s+x,0)/n.length; return a==='min'?Math.min.apply(null,n):Math.max.apply(null,n); };
/* lignes de la source → filtres de l'état + filtres externes (tableau de bord, exploration), puis tris */
const donnees = (st,extra) => { if(!srcOk(st.src)) return []; let R=SRC[st.src].rows(); R=filtrer(R,st.filtres,st.src);
  (extra||[]).forEach(F=>{ R=filtrer(R,F,st.src); }); const T=(st.tris||[]).filter(t=>t.f);
  if(T.length) R=R.slice().sort((a,b)=>{ for(const t of T){ const r=cmpV(a[t.f],b[t.f]); if(r) return t.dir==='desc'?-r:r; } return 0; });
  return R; };

/* ══ 3. Formats et mise en forme ══ */
const FMT = {auto:'Selon le type',txt:'Texte',int:'Entier',dec:'Décimal (2)',mt:'Montant (Ar)',pct:'Pourcentage',date:'Date'};
const fmt = (v,t) => { if(v==null||v==='') return ''; switch(t){
  case 'int': case 'mt': return F(Math.round(+v)); case 'dec': return (+v).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
  case 'pct': return (+v).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %'; case 'date': case 'dt': return bucketLib(v);
  case 'bool': return v===true||v==='true'?'Oui':'Non'; default: return String(v); } };
const fmtDe = (st,k) => { const o=(st.cols||{})[k]||{}; return o.fmt&&o.fmt!=='auto'?o.fmt:champ(st.src,k).t; };
const colLib = (st,k) => ((st.cols||{})[k]||{}).lb || lib(st.src,k);
const coulCF = (st,k,row) => { const r=(st.cf||[]).find(x=>x.f===k && test(row,x,champ(st.src,k).t)); return r?r.coul:''; };

/* ══ 4. Matrices (rendu écran = exports) ══
   {titre, crit:[…], head:[…], num:[bool…], body:[{k:'r'|'g'|'s'|'t', v:[texte…], bg:[…], dr}]} ; dr = cellule de détail (drill-through) */
const critTxt = st => { const L=[]; const Fl=((st.filtres||{}).conds||[]).filter(x=>x.f);
  if(Fl.length) L.push('Filtres ('+(st.filtres.mode==='OR'?'OU':'ET')+') : '+Fl.map(x=>lib(st.src,x.f)+' '+String(OPS[x.op]||'').toLowerCase()+(x.op==='per'?' '+(x.v==='custom'?bucketLib(x.v2)+' → '+bucketLib(x.v3):PER[x.v]||''):['em','nem'].indexOf(x.op)<0?' « '+(x.v||'')+(x.op==='bt'?' » et « '+(x.v2||''):'')+' »':'')).join(' · '));
  const T=(st.tris||[]).filter(t=>t.f); if(T.length) L.push('Tri : '+T.map(t=>lib(st.src,t.f)+(t.dir==='desc'?' ↓':' ↑')).join(', '));
  if(st.type==='table'&&st.grp) L.push('Regroupement : '+lib(st.src,st.grp));
  return L; };
function matTable(st,extra,lim){ let R=donnees(st,extra); if(st.q){ const q=String(st.q).toLowerCase(); R=R.filter(r=>(st.champs||[]).some(k=>String(r[k]==null?'':r[k]).toLowerCase().indexOf(q)>=0)); }
  const C=(st.champs||[]).filter(k=>!((st.cols||{})[k]||{}).hide), T=st.tot||{}, aggK=C.filter(k=>T[k]&&T[k]!=='none');
  const ligne = r => ({k:'r', v:C.map(k=>fmt(r[k],fmtDe(st,k))), bg:C.map(k=>coulCF(st,k,r))});
  /* libellé du total dans la 1re colonne sans calcul */
  const iLb = Math.max(0,C.findIndex(k=>!(T[k]&&T[k]!=='none')));
  const tot = (L,lb,k) => ({k:k, v:C.map((x,i)=>T[x]&&T[x]!=='none'?fmt(agg(L,x,T[x]),T[x]==='count'||T[x]==='dcount'?'int':fmtDe(st,x)):i===iLb?lb:''), bg:[]});
  const body=[]; let n=0;
  if(st.grp){ const g=st.grp, gt=champ(st.src,g).t, K=[]; R.forEach(r=>{ const v=r[g]; if(K.indexOf(v)<0) K.push(v); });
    K.forEach(v=>{ const S_=R.filter(r=>r[g]===v); body.push({k:'g', v:[lib(st.src,g)+' : '+(fmt(v,gt)||'(vide)')+' · '+S_.length+' ligne(s)'], bg:[]});
      S_.forEach(r=>{ if(!lim||n<lim) body.push(ligne(r)); n++; }); if(aggK.length) body.push(tot(S_,'Sous-total','s')); }); }
  else R.forEach(r=>{ if(!lim||n<lim) body.push(ligne(r)); n++; });
  if(aggK.length && R.length) body.push(tot(R,'TOTAL','t'));
  return {titre:st.nom, crit:critTxt(st), head:C.map(k=>colLib(st,k)), num:C.map(k=>estNum(fmtDe(st,k))), keys:C, body:body, n:R.length}; }
/* Tableau croisé : dimensions {f, g} en lignes / colonnes, valeurs {f, a}, sous-totaux, totaux, tri, filtre sur indicateur */
const dimLib = (st,d) => lib(st.src,d.f)+(d.g?' ('+GRAN[d.g].toLowerCase()+')':'');
const valLib = (st,v) => (v.f?lib(st.src,v.f):'Enregistrements')+' · '+AGG[v.a||'sum'];
const valFmt = (st,v) => v.a==='count'||v.a==='dcount'||!v.f?'int':champ(st.src,v.f).t;
const cle = (r,D) => D.map(d=>{ const b=bucket(r[d.f],d.g); return b==null||b===''?'(vide)':String(b); });
function matPivot(st,extra){ const P=st.pv||{}, R=donnees(st,extra), RD=P.rows||[], CD=P.cols||[], V=(P.vals||[]).length?P.vals:[{f:null,a:'count'}];
  const rk={}, ck={}; R.forEach(r=>{ const a=cle(r,RD).join('¦'), b=cle(r,CD).join('¦'); (rk[a]=rk[a]||[]).push(r); ck[b]=1; });
  let RK=Object.keys(rk); const CK=Object.keys(ck).sort((x,y)=>cmpV(x,y));
  const cell = (L,b,v) => agg(b==null?L:L.filter(r=>cle(r,CD).join('¦')===b),v.f,v.a||'sum');
  if(P.vf && P.vf.op && P.vf.v!==''&&P.vf.v!=null){ const v=V[+P.vf.i||0]||V[0]; RK=RK.filter(k=>test({x:cell(rk[k],null,v)},{f:'x',op:P.vf.op,v:P.vf.v,v2:P.vf.v2},'dec')); }
  const tri=P.tri||'lbl'; RK.sort((x,y)=>tri.indexOf('val')===0?(cell(rk[x],null,V[0])-cell(rk[y],null,V[0]))*(tri==='val-asc'?1:-1):cmpV(x,y)*(tri==='lbl-desc'?-1:1));
  const lbK = (k,D) => k.split('¦').map((x,i)=>bucketLib(x,(D[i]||{}).g));
  const multi = CD.length>0, head=RD.map(d=>dimLib(st,d)), num=RD.map(()=>false);
  if(!RD.length){ head.push(''); num.push(false); }
  (multi?CK:[null]).forEach(b=>V.forEach(v=>{ head.push((b!=null?lbK(b,CD).join(' · ')+' — ':'')+valLib(st,v)); num.push(true); }));
  if(multi && P.totC!==false) V.forEach(v=>{ head.push('Total — '+valLib(st,v)); num.push(true); });
  const vals = (L,dr) => { const o=[], d=[]; (multi?CK:[null]).forEach(b=>V.forEach(v=>{ o.push(fmt(cell(L,b,v),valFmt(st,v))); d.push({rk:dr,ck:b}); }));
    if(multi && P.totC!==false) V.forEach(v=>{ o.push(fmt(cell(L,null,v),valFmt(st,v))); d.push({rk:dr,ck:null}); }); return {o:o,d:d}; };
  const body=[], nd=Math.max(1,RD.length);
  const pousse = (k,L,cl,lbs) => { const x=vals(L,k); body.push({k:cl, v:(RD.length?lbs:['Total']).concat(x.o), bg:[], dr:Array(nd).fill(null).concat(x.d)}); };
  if(RD.length>1 && P.sub!==false){ const g1={}, ord=[]; RK.forEach(k=>{ const a=k.split('¦')[0]; if(!g1[a]){ g1[a]=[]; ord.push(a); } g1[a].push(k); });
    ord.forEach(a=>{ g1[a].forEach(k=>pousse(k,rk[k],'r',lbK(k,RD))); const L=[].concat.apply([],g1[a].map(k=>rk[k]));
      pousse([a].concat(RD.slice(1).map(()=>'*')).join('¦'),L,'s',['Sous-total '+bucketLib(a,RD[0].g)].concat(RD.slice(1).map(()=>''))); }); }
  else RK.forEach(k=>pousse(k,rk[k],'r',lbK(k,RD)));
  if(P.totR!==false && RK.length) pousse('*',R,'t',['TOTAL GÉNÉRAL'].concat(RD.slice(1).map(()=>'')));
  return {titre:st.nom, crit:critTxt(st).concat(['Lignes : '+(RD.map(d=>dimLib(st,d)).join(' › ')||'—')+' · Colonnes : '+(CD.map(d=>dimLib(st,d)).join(' › ')||'—')]),
    head:head, num:num, body:body, n:R.length}; }
/* Graphique : catégories (axe X, regroupement de date possible), séries (indicateurs) ou une série par valeur d'une dimension */
function donneesGr(st,extra){ const G=st.gr||{}, R=donnees(st,extra), x=G.x||{}, Sv=(G.ser||[]).length?G.ser:[{f:null,a:'count'}];
  if(!x.f) return {cats:[],libs:[],series:[],R:R};
  const kx = r => { const b=bucket(r[x.f],x.g); return b==null||b===''?'(vide)':String(b); };
  const cats=[]; R.forEach(r=>{ const k=kx(r); if(cats.indexOf(k)<0) cats.push(k); });
  let series;
  if(G.split){ const sv=[]; R.forEach(r=>{ const k=String(r[G.split]==null?'(vide)':r[G.split]); if(sv.indexOf(k)<0) sv.push(k); });
    series=sv.sort(cmpV).map(s=>({n:s, v:cats.map(k=>agg(R.filter(r=>kx(r)===k&&String(r[G.split])===s),Sv[0].f,Sv[0].a||'sum')), f:Sv[0].f, a:Sv[0].a, sv:s})); }
  else series=Sv.map(s=>({n:valLib(st,s), v:cats.map(k=>agg(R.filter(r=>kx(r)===k),s.f,s.a||'sum')), f:s.f, a:s.a}));
  const idx=cats.map((k,i)=>i), tot=i=>series.reduce((s,y)=>s+(+y.v[i]||0),0);
  if(G.tri==='val-desc') idx.sort((a,b)=>tot(b)-tot(a)); else if(G.tri==='val-asc') idx.sort((a,b)=>tot(a)-tot(b)); else idx.sort((a,b)=>cmpV(cats[a],cats[b])*(G.tri==='lbl-desc'?-1:1));
  const I=G.top>0?idx.slice(0,G.top):idx;
  return {cats:I.map(i=>cats[i]), libs:I.map(i=>bucketLib(cats[i],x.g)), series:series.map(s=>Object.assign({},s,{v:I.map(i=>s.v[i])})), R:R}; }
const serFmt = (st,s) => s.a==='count'||s.a==='dcount'||!s.f?'int':champ(st.src,s.f).t;
function matChart(st,extra){ const G=st.gr||{}, D=donneesGr(st,extra);
  return {titre:st.nom, crit:critTxt(st), head:[G.x&&G.x.f?dimLib(st,G.x):'Catégorie'].concat(D.series.map(s=>s.n)), num:[false].concat(D.series.map(()=>true)),
    body:D.libs.map((l,i)=>({k:'r', v:[l].concat(D.series.map(s=>fmt(s.v[i],serFmt(st,s)))), bg:[]})), n:D.R.length}; }
const matrice = (st,extra,lim) => st.type==='pivot'?matPivot(st,extra):st.type==='chart'?matChart(st,extra):matTable(st,extra,lim);
const matHtml = (M,o) => { o=o||{}; const cls=x=>x.k==='s'?' class="ep-s"':x.k==='t'?' class="ep-t"':'';
  return '<table class="ep-tbl"><thead><tr>'+M.head.map((h,i)=>'<th'+(M.num[i]?' class="r"':'')+(o.w&&o.w[i]?' style="width:'+o.w[i]+'px;min-width:'+o.w[i]+'px"':'')+(o.dh?o.dh(i):'')+'>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'
    +M.body.map(x=>x.k==='g'?'<tr class="ep-g"><td colspan="'+M.head.length+'">'+esc(x.v[0])+'</td></tr>'
      :'<tr'+cls(x)+'>'+x.v.map((v,i)=>{ const dr=o.drill&&x.dr&&x.dr[i]; return '<td'+(M.num[i]?' class="r'+(dr?' ep-dr':'')+'"':'')+(x.bg&&x.bg[i]?' style="background:'+esc(x.bg[i])+'"':'')
        +(dr?' onclick="'+H('epDetail',o.drill,dr)+'" title="Afficher les enregistrements (drill-through)"':'')+'>'+esc(v)+'</td>'; }).join('')+'</tr>').join('')+'</tbody></table>'; };

/* ══ 5. Graphiques SVG (cliquables : filtre croisé, exploration, détail) ══ */
const GK = {bar:'Histogramme vertical',hbar:'Histogramme horizontal',line:'Courbe',pie:'Secteurs',donut:'Anneau',stack:'Histogramme empilé',combo:'Combiné (barres + courbe)',scatter:'Dispersion',kpi:'Indicateur (KPI)',multi:'Comparaison de séries'};
const court = v => { const a=Math.abs(v); return a>=1e9?(v/1e9).toLocaleString('fr-FR',{maximumFractionDigits:1})+' Md':a>=1e6?(v/1e6).toLocaleString('fr-FR',{maximumFractionDigits:1})+' M':a>=1e4?(v/1e3).toLocaleString('fr-FR',{maximumFractionDigits:0})+' k':FQ(Math.round(v*100)/100); };
const titreG = G => (G.titre?'<div class="ep-gt">'+esc(G.titre)+'</div>':'')+(G.sous?'<div class="mini" style="margin:-2px 0 6px">'+esc(G.sous)+'</div>':'');
const axes = (Wd,Hd,p,hi,lo) => { let g=''; for(let i=0;i<=4;i++){ const y=(Hd-14)*i/4+14; g+='<line x1="'+p+'" y1="'+y+'" x2="'+Wd+'" y2="'+y+'" stroke="#e5e7eb"/>'; }
  return g+'<text x="'+(p-4)+'" y="18" text-anchor="end" font-size="9" fill="#9ca3af">'+esc(hi)+'</text><text x="'+(p-4)+'" y="'+Hd+'" text-anchor="end" font-size="9" fill="#9ca3af">'+esc(lo)+'</text>'; };
const vide = t => '<div class="ep-vide">'+t+'</div>';
function svgChart(st,extra,ctx){ const G=st.gr||{}, kind=G.kind||'bar', pal=G.pal==='chaud'?['#D97706','#BE123C','#DB2777','#AA9E39','#7C3AED']:G.pal==='vert'?['#16A34A','#0F766E','#0EA5E9','#65A30D','#14B8A6']:COLS;
  const col = i => pal[i%pal.length], u=G.unite?' '+G.unite:'';
  if(kind==='scatter'){ const R=donnees(st,extra).filter(r=>r[G.sx]!==''&&r[G.sy]!==''&&!isNaN(+r[G.sx])&&!isNaN(+r[G.sy])); if(!G.sx||!G.sy||!R.length) return vide('Choisissez deux champs numériques (axe X et axe Y) dans l\'onglet « Graphique ».');
    const X0=Math.min(...R.map(r=>+r[G.sx])), X1=Math.max(...R.map(r=>+r[G.sx])), Y0=Math.min(0,...R.map(r=>+r[G.sy])), Y1=Math.max(...R.map(r=>+r[G.sy])), Wd=560, Hd=220, p=46;
    const sx=v=>p+(X1===X0?0.5:(v-X0)/(X1-X0))*(Wd-p-10), sy=v=>Hd-(Y1===Y0?0.5:(v-Y0)/(Y1-Y0))*(Hd-20);
    return titreG(G)+'<svg class="ep-svg" viewBox="0 0 '+Wd+' '+(Hd+24)+'">'+axes(Wd,Hd,p,court(Y1),court(Y0))
      +R.map(r=>'<circle cx="'+sx(+r[G.sx]).toFixed(1)+'" cy="'+sy(+r[G.sy]).toFixed(1)+'" r="4.5" fill="'+col(0)+'" fill-opacity=".75"><title>'+esc(lib(st.src,G.sx)+' '+fmt(r[G.sx],champ(st.src,G.sx).t)+' · '+lib(st.src,G.sy)+' '+fmt(r[G.sy],champ(st.src,G.sy).t))+'</title></circle>').join('')
      +'<text x="'+(Wd/2)+'" y="'+(Hd+20)+'" text-anchor="middle" font-size="10" fill="#6b7280">'+esc(lib(st.src,G.sx))+' → · ↑ '+esc(lib(st.src,G.sy))+'</text></svg>'; }
  const D=donneesGr(st,extra); if(!D.cats.length) return vide(G.x&&G.x.f?'Aucune donnée pour ces filtres.':'Choisissez l\'axe X (catégorie) et au moins une série : cliquez un champ à gauche ou glissez-le dans les zones.');
  const clic = (i,s) => ctx ? ' onclick="'+H('epClic',ctx,(G.x||{}).f,D.cats[i],(G.x||{}).g||'',s&&s.sv!=null?G.split:'',s&&s.sv!=null?s.sv:'')+'" style="cursor:pointer"' : '';
  const tip = (i,s) => '<title>'+esc(D.libs[i]+' · '+s.n+' : '+fmt(s.v[i],serFmt(st,s))+u)+'</title>';
  const rond = ['pie','donut'].indexOf(kind)>=0;
  const leg = G.legende===false||(!rond&&D.series.length<2) ? '' : '<div class="ep-leg">'+(rond?D.libs:D.series.map(s=>s.n)).map((n,i)=>'<span><i style="background:'+col(i)+'"></i>'+esc(n)+'</span>').join('')+'</div>';
  if(kind==='kpi'){ const s=D.series[0], v=s.v.reduce((a,b)=>a+(+b||0),0); return '<div class="ep-kpi"><div class="l">'+esc(G.titre||s.n)+'</div><div class="v">'+esc(fmt(v,serFmt(st,s)))+u+'</div>'+(G.sous?'<div class="mini">'+esc(G.sous)+'</div>':'')+'</div>'; }
  if(rond){ const s=D.series[0], tot=s.v.reduce((a,b)=>a+Math.max(0,+b||0),0); if(!(tot>0)) return vide('Aucune valeur positive à représenter.');
    let a=-Math.PI/2, g=''; const R0=80, R1=kind==='donut'?48:0, cx=100, cy=100;
    s.v.forEach((v,i)=>{ if(!(v>0)) return; const d=v/tot*Math.PI*2, a2=a+Math.min(d,6.2831), big=d>Math.PI?1:0, P=(r,t)=>(cx+r*Math.cos(t)).toFixed(1)+' '+(cy+r*Math.sin(t)).toFixed(1);
      g+='<path d="M'+P(R0,a)+' A'+R0+' '+R0+' 0 '+big+' 1 '+P(R0,a2)+(R1?' L'+P(R1,a2)+' A'+R1+' '+R1+' 0 '+big+' 0 '+P(R1,a):' L'+cx+' '+cy)+' Z" fill="'+col(i)+'"'+clic(i,s)+'>'+tip(i,s)+'</path>';
      if(G.etiq!==false && d>0.25){ const m=a+d/2, rr=R1?64:52; g+='<text x="'+(cx+rr*Math.cos(m)).toFixed(1)+'" y="'+(cy+rr*Math.sin(m)+3).toFixed(1)+'" text-anchor="middle" font-size="9" fill="#fff" font-weight="700" pointer-events="none">'+Math.round(v/tot*100)+' %</text>'; }
      a+=d; });
    return titreG(G)+'<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><svg class="ep-svg" viewBox="0 0 200 200" style="max-width:220px">'+g+(R1?'<text x="100" y="104" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">'+esc(court(tot)+u)+'</text>':'')+'</svg>'+leg+'</div>'; }
  const Wd=600, Hd=220, p=50, n=D.cats.length, S_=D.series, stack=kind==='stack';
  const vmax = Math.max(1,...(stack?D.cats.map((k,i)=>S_.reduce((s,x)=>s+Math.max(0,+x.v[i]||0),0)):S_.flatMap(s=>s.v.map(Number))))*1.08, vmin=Math.min(0,...S_.flatMap(s=>s.v.map(Number)));
  if(kind==='hbar'){ const rh=Math.max(14,Math.min(26,200/n)), H2=n*(rh+8)+10, lx=150, Wb=Wd-lx-60; let g='';
    D.cats.forEach((k,i)=>{ const bh=(rh-2)/S_.length; S_.forEach((s,j)=>{ const w=Math.max(0,+s.v[i]||0)/vmax*Wb, y=i*(rh+8)+j*bh;
        g+='<rect x="'+lx+'" y="'+y.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+Math.max(1,bh-1).toFixed(1)+'" rx="2" fill="'+col(j)+'"'+clic(i,s)+'>'+tip(i,s)+'</rect>'
          +(G.etiq?'<text x="'+(lx+w+4).toFixed(1)+'" y="'+(y+bh-3).toFixed(1)+'" font-size="9" fill="#374151">'+esc(court(+s.v[i]||0))+'</text>':''); });
      g+='<text x="'+(lx-6)+'" y="'+(i*(rh+8)+rh/2+3)+'" text-anchor="end" font-size="10" fill="#4b5563">'+esc(D.libs[i].length>24?D.libs[i].slice(0,23)+'…':D.libs[i])+'</text>'; });
    return titreG(G)+leg+'<svg class="ep-svg" viewBox="0 0 '+Wd+' '+H2+'">'+g+'</svg>'; }
  const gw=(Wd-p-8)/n, y=v=>Hd-(v-vmin)/(vmax-vmin)*(Hd-14), y0=y(0); let g=axes(Wd,Hd,p,court(vmax/1.08)+u,court(vmin));
  const barS = kind==='combo'?S_.slice(0,1):kind==='line'?[]:S_, lineS = kind==='combo'?S_.slice(1):kind==='line'?S_:[];
  D.cats.forEach((k,i)=>{ let acc=0; const bw=stack?Math.min(40,gw*.7):Math.min(30,gw*.8/Math.max(1,barS.length));
    barS.forEach((s,j)=>{ const v=+s.v[i]||0, x=p+i*gw+(stack?(gw-bw)/2:(gw-bw*barS.length)/2+j*bw);
      const yy=stack?y(acc+Math.max(0,v)):Math.min(y(v),y0), h=stack?y(acc)-y(acc+Math.max(0,v)):Math.abs(y(v)-y0); if(stack) acc+=Math.max(0,v);
      g+='<rect x="'+x.toFixed(1)+'" y="'+yy.toFixed(1)+'" width="'+Math.max(1,bw-2).toFixed(1)+'" height="'+Math.max(0,h).toFixed(1)+'" rx="2" fill="'+col(j)+'"'+clic(i,s)+'>'+tip(i,s)+'</rect>'
        +(G.etiq&&!stack?'<text x="'+(x+bw/2-1).toFixed(1)+'" y="'+(yy-3).toFixed(1)+'" text-anchor="middle" font-size="8.5" fill="#374151">'+esc(court(v))+'</text>':''); });
    g+='<text x="'+(p+i*gw+gw/2).toFixed(1)+'" y="'+(Hd+14)+'" text-anchor="middle" font-size="9.5" fill="#6b7280">'+esc(D.libs[i].length>12?D.libs[i].slice(0,11)+'…':D.libs[i])+'</text>'; });
  lineS.forEach((s,j0)=>{ const j=kind==='combo'?j0+1:j0, pts=D.cats.map((k,i)=>[p+i*gw+gw/2,y(+s.v[i]||0)]);
    g+='<polyline points="'+pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')+'" fill="none" stroke="'+col(j)+'" stroke-width="2.2"/>'
      +pts.map((q,i)=>'<circle cx="'+q[0].toFixed(1)+'" cy="'+q[1].toFixed(1)+'" r="4.5" fill="'+col(j)+'"'+clic(i,s)+'>'+tip(i,s)+'</circle>'+(G.etiq?'<text x="'+q[0].toFixed(1)+'" y="'+(q[1]-7).toFixed(1)+'" text-anchor="middle" font-size="8.5" fill="#374151">'+esc(court(+s.v[i]||0))+'</text>':'')).join(''); });
  return titreG(G)+leg+'<svg class="ep-svg" viewBox="0 0 '+Wd+' '+(Hd+22)+'">'+g+'</svg>'; }

/* ══ 6. Enregistrement, droits ══ */
const GROUPES = {direction:['Direction',['GERANT','ADMIN']],ventes:['Ventes et caisse',['VENDEUR','CAISSIER','RESP_CAISSE']],achats:['Achats',['ACHETEUR']],stock:['Stock',['GEST_STOCK']],finance:['Finance',['COMPTABLE']]};
const charger = () => { try { const L=JSON.parse(localStorage.getItem(LS)||'null'); return Array.isArray(L)?L:null; } catch(e){ return null; } };
const sauver = () => { try { localStorage.setItem(LS, JSON.stringify(X.epL)); return true; } catch(e){ toast('Enregistrement impossible','Le stockage local du navigateur est indisponible ou plein.','err'); return false; } };
const voit = e => { const p=e.partage||{}, r=moi(); if(r==='ADMIN'||e.createur===r||p.mode==='tous') return true;
  if(p.mode==='users') return (p.users||[]).indexOf(r)>=0; if(p.mode==='groupe') return (p.groupes||[]).some(g=>(GROUPES[g]||[0,[]])[1].indexOf(r)>=0); return false; };
const sourcesDe = e => e.type==='dash' ? ((e.db||{}).items||[]).map(it=>it.ref?((X.epL.find(x=>x.id===it.ref)||{}).src):(it.cfg||{}).src).filter(Boolean) : [e.src];
const accessible = e => voit(e) && sourcesDe(e).every(srcOk);
const modifiable = e => !!e && (e.createur===moi() || moi()==='ADMIN');
const nid = () => 'EP'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
const maintenant = () => (typeof aujourdhui!=='undefined'?aujourdhui:'')+' '+new Date().toTimeString().slice(0,5);
const nouvelEtat = (type,src,nom,desc) => ({id:'', nom:nom||'Nouvel état', desc:desc||'', type:type, src:src||'ventes', champs:[], cols:{}, filtres:{mode:'AND',conds:[]}, tris:[], grp:'', tot:{}, cf:[], q:'',
  pv:{rows:[],cols:[],vals:[],sub:true,totR:true,totC:true,tri:'lbl',vf:{}}, gr:{kind:'bar',x:{},ser:[],split:'',etiq:false,legende:true,tri:'lbl',chain:[]}, db:{items:[],gf:{per:'',d1:'',d2:'',conds:[]}},
  partage:{mode:'perso',users:[],groupes:[]}, favs:[], cree:maintenant(), modif:maintenant(), createur:moi()});
/* Données de démonstration : états partagés avec tous, créés par le gérant (sources réelles de la maquette) */
const demo = () => { const D=[], mk=o=>{ const e=nouvelEtat(o.type,o.src,o.nom,o.desc); ['pv','gr','db'].forEach(k=>{ if(o[k]) o[k]=Object.assign({},e[k],o[k]); }); Object.assign(e,o);
    e.createur='GERANT'; e.partage={mode:'tous',users:[],groupes:[]}; D.push(e); };
  mk({id:'EP-DEMO-1',type:'table',src:'ventes',nom:'Pièces de vente par client',desc:'Liste des pièces de vente avec totaux, triée par date décroissante',champs:['date','n','type','client','site','depot','ht','ttc','reste','statut'],
    tris:[{f:'date',dir:'desc'}],tot:{ht:'sum',ttc:'sum',reste:'sum',n:'count'},cf:[{f:'reste',op:'gt',v:'0',coul:'#FEF3C7'},{f:'statut',op:'eq',v:'Brouillon',coul:'#E0E7FF'}],cols:{n:{w:140}}});
  mk({id:'EP-DEMO-2',type:'pivot',src:'ventesMois',nom:'CA par site et famille, par année',desc:'Tableau croisé : lignes site › famille, colonnes année, CA et marge',
    pv:{rows:[{f:'site'},{f:'famille'}],cols:[{f:'date',g:'annee'}],vals:[{f:'ca',a:'sum'},{f:'marge',a:'sum'}]}});
  mk({id:'EP-DEMO-3',type:'chart',src:'ventesMois',nom:'CA et marge par famille',desc:'Histogramme comparant CA et marge par famille d\'articles (exploration famille › dépôt › représentant)',
    gr:{kind:'multi',x:{f:'famille'},ser:[{f:'ca',a:'sum'},{f:'marge',a:'sum'}],tri:'val-desc',titre:'CA et marge par famille',unite:'Ar',chain:['famille','depot','representant']}});
  mk({id:'EP-DEMO-4',type:'chart',src:'ventesMois',nom:'Évolution du CA (année › mois › jour)',desc:'Courbe du chiffre d\'affaires ; cliquer une année descend aux mois',
    gr:{kind:'line',x:{f:'date',g:'annee'},ser:[{f:'ca',a:'sum'},{f:'encaisse',a:'sum'}],titre:'CA et encaissements',unite:'Ar'}});
  mk({id:'EP-DEMO-5',type:'chart',src:'stock',nom:'Valeur du stock par dépôt',desc:'Anneau de la valeur du stock (CMUP) par dépôt',gr:{kind:'donut',x:{f:'depot'},ser:[{f:'valeur',a:'sum'}],tri:'val-desc',etiq:true,titre:'Stock valorisé par dépôt',chain:['depot','famille','article']}});
  mk({id:'EP-DEMO-6',type:'dash',src:'ventesMois',nom:'Tableau de bord commercial',desc:'KPI, graphiques et tableau croisé ; période globale et filtres croisés au clic',
    db:{gf:{per:'',d1:'',d2:'',conds:[]},items:[
      {id:'i1',k:'kpi',w:3,titre:'Chiffre d\'affaires',cfg:{src:'ventesMois',f:'ca',a:'sum'}},
      {id:'i2',k:'kpi',w:3,titre:'Marge brute',cfg:{src:'ventesMois',f:'marge',a:'sum'}},
      {id:'i3',k:'prog',w:3,titre:'Encaissement / CA',cfg:{src:'ventesMois',f:'encaisse',a:'sum',objF:'ca'}},
      {id:'i4',k:'kpi',w:3,titre:'Pièces de vente',cfg:{src:'ventes',f:'n',a:'count'}},
      {id:'i5',k:'etat',w:6,ref:'EP-DEMO-3'},{id:'i6',k:'etat',w:6,ref:'EP-DEMO-4'},
      {id:'i7',k:'etat',w:8,ref:'EP-DEMO-2'},{id:'i8',k:'list',w:4,titre:'Clients : plus gros encours',cfg:{src:'clients',f:'encours',top:5,champs:['client','encours']}}]}});
  return D; };
X.epL = charger() || demo();
X.ep = X.ep || {vue:'liste', cur:null, hist:[], fut:[], q:'', tab:'tous', ctab:0, sel:null, drill:[], dirty:false, fq:''};

/* ══ 7. Liste des états ══ */
const TYPES = {table:'Tableau simple',pivot:'Tableau croisé dynamique',chart:'Graphique',dash:'Tableau de bord'};
const ICO = {table:'▦',pivot:'⊞',chart:'▮',dash:'◫'};
/* icônes SVG (24×24, trait 1.8, couleur héritée) ; ICO reste utilisé là où seul du texte est possible (<option>) */
const ICOP = {
  table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 14.75h18"/>',
  pivot:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M9.5 4v16"/><rect x="3" y="4" width="6.5" height="5.5" fill="currentColor" stroke="none" opacity=".25"/>',
  chart:'<rect x="4" y="11" width="4" height="9" rx="1"/><rect x="10" y="5" width="4" height="15" rx="1"/><rect x="16" y="14" width="4" height="6" rx="1"/>',
  dash:'<rect x="3" y="3" width="8" height="10" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/>'
};
const icoSvg = t => '<svg class="ep-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICOP[t]+'</svg>';
const TYPD = {table:'Lignes et colonnes, filtres, tris et totaux',pivot:'Regroupements en lignes et colonnes avec calculs',chart:'Représentation visuelle des données',dash:'Assemblage de plusieurs états sur une page'};
W.epTab = t => { X.ep.tab=t; render(); };
W.epRech = v => { X.ep.q=v; render(); };
W.epFav = id => { const e=X.epL.find(x=>x.id===id); if(!e) return; e.favs=e.favs||[]; const i=e.favs.indexOf(moi()); if(i>=0) e.favs.splice(i,1); else e.favs.push(moi()); sauver(); render(); };
W.epOuvrir = id => { const e=X.epL.find(x=>x.id===id); if(!e||!accessible(e)) return toast('Accès refusé','Cet état ou sa source de données n\'est pas accessible avec votre profil.','err');
  Object.assign(X.ep,{vue:'edit',cur:JSON.parse(JSON.stringify(e)),hist:[],fut:[],ctab:0,sel:null,drill:[],dirty:false}); if(S.route!==RT) go(RT); else render(); };
W.epDupliquer = id => { const e=X.epL.find(x=>x.id===id); if(!e) return; const d=JSON.parse(JSON.stringify(e)); Object.assign(d,{id:nid(),nom:e.nom+' (copie)',createur:moi(),favs:[],cree:maintenant(),modif:maintenant(),partage:{mode:'perso',users:[],groupes:[]}});
  X.epL.unshift(d); sauver(); render(); toast('État dupliqué',d.nom+' · état personnel','ok'); };
W.epSupprimerOk = id => { X.epL=X.epL.filter(x=>x.id!==id); X.epL.forEach(e=>{ if(e.db&&e.db.items) e.db.items=e.db.items.filter(it=>it.ref!==id); }); sauver(); closeModal();
  if(X.ep.cur&&X.ep.cur.id===id) X.ep.vue='liste'; render(); toast('État supprimé','Les tableaux de bord qui l\'utilisaient ont été mis à jour.','ok'); };
xmodal('ep-suppr', id => { const e=X.epL.find(x=>x.id===id)||{}; const util=X.epL.filter(x=>x.db&&(x.db.items||[]).some(it=>it.ref===id)).map(x=>x.nom);
  return {s:'m',t:'Supprimer « '+esc(e.nom)+' » ?',b:'<p>L\'état sera supprimé définitivement.</p>'+(util.length?xnote('Utilisé dans : <b>'+util.map(esc).join(', ')+'</b>. Le composant correspondant y sera retiré.','w'):''),
    f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp"><button class="b b-d" onclick="'+H('epSupprimerOk',id)+'">Supprimer</button></div>'}; });
xmodal('ep-renommer', id => { const e=(id==='cur'?X.ep.cur:X.epL.find(x=>x.id===id))||{};
  return {s:'m',t:'Renommer l\'état',b:'<div class="f"><label>Nom <span class="req">*</span></label><input data-k="epn" value="'+esc(e.nom)+'"></div><div class="f" style="margin-top:10px"><label>Description</label><input data-k="epd" value="'+esc(e.desc||'')+'"></div>',
    f:xpied(1,H('epRenommerOk',id),'Renommer')}; });
W.epRenommerOk = id => { const m=document.querySelector('#overlay .mod'), n=m.querySelector('[data-k=epn]').value.trim(), d=m.querySelector('[data-k=epd]').value.trim(); if(!n) return toast('Nom obligatoire','Saisissez le nom de l\'état','err');
  if(id==='cur'){ mut(c=>{ c.nom=n; c.desc=d; },1); closeModal(); render(); return; }
  const e=X.epL.find(x=>x.id===id); if(!modifiable(e)) return toast('Modification refusée','Seul le créateur peut renommer cet état.','err'); e.nom=n; e.desc=d; e.modif=maintenant(); sauver(); closeModal(); render(); };
function liste(){ const q=sansAccent(X.ep.q||'').toLowerCase(), r=moi();
  const A=X.epL.filter(accessible), L=A.filter(e=>(X.ep.tab==='tous'||(X.ep.tab==='fav'&&(e.favs||[]).indexOf(r)>=0)||(X.ep.tab==='perso'&&e.createur===r)||(X.ep.tab==='part'&&e.createur!==r))
    && (!q || sansAccent(e.nom+' '+(e.desc||'')+' '+TYPES[e.type]+' '+(SRC[e.src]||{}).lb).toLowerCase().indexOf(q)>=0));
  const tabs=[['tous','Tous',A.length],['fav','Favoris',A.filter(e=>(e.favs||[]).indexOf(r)>=0).length],['perso','Mes états',A.filter(e=>e.createur===r).length],['part','Partagés avec moi',A.filter(e=>e.createur!==r).length]];
  const part = e => { const p=e.partage||{}; return p.mode==='tous'?xb('Tous','o'):p.mode==='users'?xb((p.users||[]).length+' utilisateur(s)','i'):p.mode==='groupe'?xb('Groupe : '+(p.groupes||[]).map(g=>(GROUPES[g]||[g])[0]).join(', '),'i'):xb('Personnel','n'); };
  return xnote('Créez vos propres <b>tableaux</b>, <b>tableaux croisés dynamiques</b>, <b>graphiques</b> et <b>tableaux de bord</b> à partir des données de l\'application. Les états sont enregistrés dans ce navigateur ; un état partagé n\'est visible que des utilisateurs choisis qui ont aussi accès à sa source de données.','i')
    +'<div class="tabsl">'+tabs.map(t=>'<button class="tabl'+(X.ep.tab===t[0]?' on':'')+'" onclick="'+H('epTab',t[0])+'">'+t[1]+' <span class="mini">'+t[2]+'</span></button>').join('')+'</div>'
    +'<div class="filters" style="margin-top:12px"><div class="f"><label>Recherche</label><input value="'+esc(X.ep.q)+'" placeholder="Nom, description, type, source" style="width:280px" onchange="epRech(this.value)"></div></div>'
    +(L.length?xtable(['','État','Type','Source','Partage','Modifié','Créé par',''],L.map(e=>[
      '<button class="ep-star'+((e.favs||[]).indexOf(r)>=0?' on':'')+'" title="Favori" onclick="'+H('epFav',e.id)+'">★</button>',
      '<a href="javascript:void 0" onclick="'+H('epOuvrir',e.id)+'"><b>'+esc(e.nom)+'</b></a><div class="mini">'+esc(e.desc||'')+'</div>',
      '<span class="ep-tl"><span class="ep-ty">'+icoSvg(e.type)+'</span>'+TYPES[e.type]+'</span>', e.type==='dash'?'<span class="mini">'+[...new Set(sourcesDe(e))].map(s=>esc((SRC[s]||{}).lb||s)).join(', ')+'</span>':esc((SRC[e.src]||{}).lb||e.src),
      part(e), '<span class="mini">'+esc(e.modif||'')+'</span>', esc(nomU(e.createur)),
      '<div style="display:flex;gap:6px;white-space:nowrap">'+xbtn('Ouvrir',H('epOuvrir',e.id),'p',1)+xbtn('Dupliquer',H('epDupliquer',e.id),'s',1)
        +(modifiable(e)?xbtn('Renommer',H('modal','ep-renommer',e.id),'s',1)+xbtn('Supprimer',H('modal','ep-suppr',e.id),'s',1):'')+'</div>']),'<span>'+L.length+' état(s)</span>')
      :xnote(A.length?'Aucun état ne correspond.':'Aucun état disponible : créez votre premier état.','i')); }

/* ══ 8. Éditeur : historique (annuler / rétablir), modifications ══ */
const mut = (fn,sans) => { const E=X.ep; E.hist.push(JSON.stringify(E.cur)); if(E.hist.length>60) E.hist.shift(); E.fut=[]; fn(E.cur); E.dirty=true; if(!sans) render(); };
W.epAnnuler = () => { const E=X.ep; if(!E.hist.length) return; E.fut.push(JSON.stringify(E.cur)); E.cur=JSON.parse(E.hist.pop()); E.dirty=true; render(); };
W.epRetablir = () => { const E=X.ep; if(!E.fut.length) return; E.hist.push(JSON.stringify(E.cur)); E.cur=JSON.parse(E.fut.pop()); E.dirty=true; render(); };
const setP = (o,path,v) => { const k=path.split('.'); let x=o; k.slice(0,-1).forEach(p=>{ if(x[p]==null||typeof x[p]!=='object') x[p]={}; x=x[p]; }); x[k[k.length-1]]=v; };
const getP = (o,path) => path.split('.').reduce((x,p)=>x==null?x:x[p],o);
W.epSet = (path,v) => mut(c=>setP(c,path,v));
W.epNum = (path,v) => mut(c=>setP(c,path,v===''?'':+String(v).replace(',','.')));
W.epBool = (path,v) => mut(c=>setP(c,path,!!v));
W.epPush = (path,item) => mut(c=>{ const a=getP(c,path)||[]; a.push(item); setP(c,path,a); });
W.epDel = (path,i) => mut(c=>{ const a=getP(c,path)||[]; a.splice(i,1); setP(c,path,a); });
W.epMove = (path,i,d) => mut(c=>{ const a=getP(c,path)||[], j=i+d; if(j<0||j>=a.length) return; const t=a[i]; a[i]=a[j]; a[j]=t; });
W.epFermer = () => { if(X.ep.dirty) return modal('ep-quitter'); X.ep.vue='liste'; render(); };
W.epQuitter = enr => { closeModal(); if(enr && !epEnregistrer()) return; X.ep.dirty=false; X.ep.vue='liste'; render(); };
xmodal('ep-quitter',()=>({s:'m',t:'Modifications non enregistrées',b:'<p>Les modifications de « '+esc(X.ep.cur.nom)+' » seront perdues si vous quittez sans enregistrer.</p>',
  f:'<button class="b b-s" onclick="closeModal()">Continuer l\'édition</button><div class="sp"><button class="b b-d" onclick="epQuitter(0)">Quitter sans enregistrer</button> <button class="b b-p" onclick="epQuitter(1)">Enregistrer et quitter</button></div>'}));
W.epEnregistrer = () => { const c=X.ep.cur; if(!c.nom||!String(c.nom).trim()){ toast('Nom obligatoire','Donnez un nom à l\'état (Renommer).','err'); return false; }
  if(c.id){ const e=X.epL.find(x=>x.id===c.id); if(e && !modifiable(e)){ modal('ep-sous'); return false; }
    c.modif=maintenant(); const i=X.epL.findIndex(x=>x.id===c.id); if(i>=0) X.epL[i]=JSON.parse(JSON.stringify(c)); else X.epL.unshift(JSON.parse(JSON.stringify(c))); }
  else { c.id=nid(); c.createur=moi(); c.cree=c.modif=maintenant(); X.epL.unshift(JSON.parse(JSON.stringify(c))); }
  if(!sauver()) return false; X.ep.dirty=false; render(); toast('État enregistré',c.nom+' · '+TYPES[c.type],'ok'); return true; };
xmodal('ep-sous',()=>({s:'m',t:'Enregistrer sous',b:(X.ep.cur.id&&!modifiable(X.epL.find(x=>x.id===X.ep.cur.id))?xnote('Cet état appartient à '+esc(nomU(X.ep.cur.createur))+' : enregistrez-en une copie personnelle.','i'):'')
  +'<div class="f"><label>Nom du nouvel état <span class="req">*</span></label><input data-k="epn" value="'+esc(X.ep.cur.nom+' (copie)')+'"></div>',f:xpied(1,'epSousOk()','Enregistrer')}));
W.epSousOk = () => { const n=document.querySelector('#overlay [data-k=epn]').value.trim(); if(!n) return toast('Nom obligatoire','','err');
  Object.assign(X.ep.cur,{id:'',nom:n,favs:[],createur:moi(),partage:{mode:'perso',users:[],groupes:[]}}); closeModal(); epEnregistrer(); };
W.epActualiser = () => { render(); toast('Données actualisées','Calcul relancé sur les données actuelles de l\'application','ok'); };

/* ── Nouvel état ── */
xmodal('ep-nouveau',()=>{ const S_=Object.keys(SRC).filter(srcOk);
  return {s:'m',t:'Nouvel état',b:'<div class="f"><label>Nom <span class="req">*</span></label><input data-k="epn" placeholder="Ex. : Ventes du mois par vendeur"></div>'
    +'<div class="f" style="margin-top:10px"><label>Description</label><input data-k="epd"></div>'
    +'<div class="f" style="margin-top:12px"><label>Type d\'état</label><div class="ep-types">'+Object.keys(TYPES).map((t,i)=>'<label class="ep-type"><input type="radio" name="ept" value="'+t+'"'+(i?'':' checked')+' onchange="document.getElementById(\'ep-srcf\').style.display=this.value===\'dash\'?\'none\':\'\'"><span class="ep-ti">'+icoSvg(t)+'</span><span class="ep-tx"><b>'+TYPES[t]+'</b><span class="mini">'+TYPD[t]+'</span></span><span class="ep-tr"></span></label>').join('')+'</div></div>'
    +'<div class="f" id="ep-srcf" style="margin-top:12px"><label>Source de données</label><select data-k="eps">'+S_.map(k=>'<option value="'+k+'">'+esc(SRC[k].lb)+'</option>').join('')+'</select>'
    +'<span class="hint">Seules les sources autorisées pour votre profil sont proposées</span></div>',
    f:xpied(1,'epCreer()','Créer')}; });
W.epCreer = () => { const m=document.querySelector('#overlay .mod'), n=m.querySelector('[data-k=epn]').value.trim(), t=(m.querySelector('[name=ept]:checked')||{}).value||'table', s=m.querySelector('[data-k=eps]').value;
  if(!n) return toast('Nom obligatoire','Saisissez le nom du nouvel état','err');
  const e=nouvelEtat(t,s,n,m.querySelector('[data-k=epd]').value.trim()); if(t==='table') e.champs=SRC[s].ch.slice(0,6).map(x=>x.k);
  closeModal(); Object.assign(X.ep,{vue:'edit',cur:e,hist:[],fut:[],ctab:0,sel:null,drill:[],dirty:true}); if(S.route!==RT) go(RT); else render(); };

/* ── Ajout d'un champ (clic ou glisser-déposer) dans la zone par défaut du type d'état ── */
const ajouterChamp = (c,k,zone) => { const t=champ(c.src,k).t, dim=!estNum(t); if(zone==='pcols') zone='cols';
  if(c.type==='table'){ if(c.champs.indexOf(k)<0) c.champs.push(k); return; }
  if(c.type==='pivot'){ const z=zone||(dim?'rows':'vals'); if(z==='vals') c.pv.vals.push({f:k,a:estNum(t)?'sum':'count'}); else if(z==='filt') c.filtres.conds.push({f:k,op:opsDe(t)[0],v:''}); else (c.pv[z]=c.pv[z]||[]).push(estDate(t)?{f:k,g:'mois'}:{f:k}); return; }
  if(c.type==='chart'){ const z=zone||(dim&&!(c.gr.x||{}).f?'x':dim?'split':'ser'); if(z==='x') c.gr.x=estDate(t)?{f:k,g:'mois'}:{f:k}; else if(z==='split') c.gr.split=k; else c.gr.ser.push({f:k,a:estNum(t)?'sum':'count'}); } };
W.epAjout = (k,zone) => { if(k) mut(c=>ajouterChamp(c,k,zone)); };
W.epSrc = s => { if(!srcOk(s)) return; X.ep.drill=[]; mut(c=>{ c.src=s; c.champs=c.type==='table'?SRC[s].ch.slice(0,6).map(x=>x.k):[]; c.cols={}; c.filtres={mode:'AND',conds:[]}; c.tris=[]; c.grp=''; c.tot={}; c.cf=[];
  c.pv=Object.assign(c.pv||{},{rows:[],cols:[],vals:[],vf:{}}); c.gr=Object.assign(c.gr||{},{x:{},ser:[],split:'',chain:[],sx:'',sy:''}); }); };
/* glisser-déposer : champ → zone ; colonne → réordonner ; élément de zone → autre zone ; composant de tableau de bord → déplacer */
W.epDrag = (e,kind,val) => { e.stopPropagation(); e.dataTransfer.setData('text/plain',JSON.stringify([kind,val])); e.dataTransfer.effectAllowed='move'; };
W.epOver = e => { e.preventDefault(); e.currentTarget.classList.add('ep-ov'); };
W.epOut = e => e.currentTarget.classList.remove('ep-ov');
W.epDrop = (e,zone,idx) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.classList.remove('ep-ov'); let d; try { d=JSON.parse(e.dataTransfer.getData('text/plain')); } catch(_){ return; }
  const kind=d[0], val=d[1];
  mut(c=>{
    if(zone==='cols'){ if(kind==='field'){ if(c.champs.indexOf(val)<0) c.champs.splice(idx==null?c.champs.length:idx,0,val); }
      else if(kind==='col'){ const i=c.champs.indexOf(val); if(i<0) return; c.champs.splice(i,1); c.champs.splice(idx==null?c.champs.length:Math.min(idx,c.champs.length),0,val); } return; }
    if(['rows','pcols','vals','filt'].indexOf(zone)>=0){ const z=zone==='pcols'?'cols':zone;
      if(kind==='field') return ajouterChamp(c,val,z);
      if(kind==='pz'){ const arr=val.z==='filt'?c.filtres.conds:c.pv[val.z]; const it=arr.splice(val.i,1)[0]; if(!it) return; const t=champ(c.src,it.f).t;
        if(z==='filt') c.filtres.conds.push({f:it.f,op:opsDe(t)[0],v:''}); else if(z==='vals') c.pv.vals.push({f:it.f,a:estNum(t)?'sum':'count'});
        else c.pv[z].push(estDate(t)?{f:it.f,g:it.g||'mois'}:{f:it.f}); } return; }
    if(['x','ser','split'].indexOf(zone)>=0 && kind==='field') return ajouterChamp(c,val,zone);
    if(zone==='dash'){ const I=c.db.items; if(kind==='etat'){ const e2=X.epL.find(x=>x.id===val); I.splice(idx==null?I.length:idx,0,{id:nid(),k:'etat',w:e2&&e2.type==='chart'?6:12,ref:val}); }
      else if(kind==='item'){ const i=I.findIndex(x=>x.id===val), j=idx==null?I.length-1:idx; if(i<0||i===j) return; const t=I.splice(i,1)[0]; I.splice(j,0,t); } }
  }); };

/* ══ 9. Exploration : clic sur un graphique ══
   Graphique seul : drill-down (année › mois › jour, ou hiérarchie de champs) ; au dernier niveau : drill-through (lignes d'origine).
   Tableau de bord : filtre croisé sur les autres composants (même clic = retrait). */
const NEXTG = {annee:'mois',trim:'mois',mois:'jour'};
const condDe = (f,v,g) => { if(!g) return {f:f,op:'eq',v:v==='(vide)'?'':v};
  if(g==='annee') return {f:f,op:'bt',v:v+'-01-01',v2:v+'-12-31'}; if(g==='mois') return {f:f,op:'bt',v:v+'-01',v2:v+'-31'};
  if(g==='trim'){ const q=+String(v).slice(6); return {f:f,op:'bt',v:String(v).slice(0,4)+'-'+pad2((q-1)*3+1)+'-01',v2:String(v).slice(0,4)+'-'+pad2(q*3)+'-31'}; } return {f:f,op:'eq',v:v}; };
W.epClic = (ctx,f,v,g,sf,sv) => { const E=X.ep;
  if(ctx==='ed'){ const G=E.cur.gr, ch=G.chain||[], ix=ch.indexOf(f), nxt=g&&NEXTG[g]?{f:f,g:NEXTG[g]}:ix>=0&&ch[ix+1]?{f:ch[ix+1]}:null;
    const cd=[condDe(f,v,g)].concat(sf?[{f:sf,op:'eq',v:sv}]:[]);
    if(!nxt) return epDetail('ed',{conds:cd});
    E.drill.push({x:JSON.parse(JSON.stringify(G.x)),conds:cd,lib:bucketLib(v,g)}); G.x=nxt; render(); return; }
  E.sel = E.sel&&E.sel.f===f&&E.sel.v===v ? null : {f:f,v:v,g:g,lib:bucketLib(v,g),item:ctx}; render(); };
W.epRemonter = () => { const E=X.ep, d=E.drill.pop(); if(d) E.cur.gr.x=d.x; render(); };
W.epDrillRaz = () => { const E=X.ep; if(E.drill.length) E.cur.gr.x=E.drill[0].x; E.drill=[]; render(); };
const drillF = () => X.ep.drill.length?[{mode:'AND',conds:[].concat.apply([],X.ep.drill.map(d=>d.conds))}]:[];
/* détail : ctx = 'ed' (état en cours) ou id de composant ; dr = {conds} ou {rk, ck} (cellule du tableau croisé) */
W.epDetail = (ctx,dr) => { X.ep.det={ctx:ctx,dr:dr}; modal('ep-detail'); };
const etatDe = ctx => { if(ctx==='ed') return X.ep.cur; const it=((X.ep.cur.db||{}).items||[]).find(x=>x.id===ctx); return it&&it.ref?X.epL.find(x=>x.id===it.ref):null; };
xmodal('ep-detail',()=>{ const D=X.ep.det, st=etatDe(D.ctx); if(!st) return {s:'m',t:'Détail',b:vide('État introuvable.'),f:'<button class="b b-p" onclick="closeModal()">Fermer</button>'};
  let R=donnees(st,D.ctx==='ed'?drillF():filtresDash(st.src,null)), crit=[];
  if(D.dr.conds){ R=filtrer(R,{mode:'AND',conds:D.dr.conds},st.src); crit=D.dr.conds.map(x=>lib(st.src,x.f)+' = '+(x.op==='bt'?bucketLib(x.v)+' → '+bucketLib(x.v2):bucketLib(x.v))); }
  else { const P=st.pv;
    if(D.dr.rk && D.dr.rk!=='*'){ const parts=D.dr.rk.split('¦'); R=R.filter(r=>{ const a=cle(r,P.rows); return parts.every((p,i)=>p==='*'||a[i]===p); });
      crit=crit.concat(parts.map((p,i)=>p==='*'?'':dimLib(st,P.rows[i])+' = '+bucketLib(p,P.rows[i].g)).filter(Boolean)); }
    if(D.dr.ck!=null){ R=R.filter(r=>cle(r,P.cols).join('¦')===D.dr.ck); if(P.cols.length) crit.push(P.cols.map(d=>dimLib(st,d)).join(' · ')+' = '+D.dr.ck.split('¦').map((x,i)=>bucketLib(x,(P.cols[i]||{}).g)).join(' · ')); } }
  const C=SRC[st.src].ch;
  return {s:'l',t:'Détail des enregistrements · '+esc(st.nom),b:xnote((crit.length?'<b>'+crit.map(esc).join(' · ')+'</b> · ':'')+R.length+' enregistrement(s) à l\'origine de la valeur (drill-through).','i')
    +'<div class="ep-scroll">'+matHtml({head:C.map(x=>x.lb),num:C.map(x=>estNum(x.t)),body:R.slice(0,500).map(r=>({k:'r',v:C.map(x=>fmt(r[x.k],x.t)),bg:[]}))})+'</div>'
    +(R.length>500?'<div class="mini">500 premières lignes affichées.</div>':''),f:'<button class="b b-p" onclick="closeModal()">Fermer</button>'}; });

/* ══ 10. Tableau de bord ══ */
const KCOMP = {etat:'Tableau, tableau croisé ou graphique enregistré',kpi:'Indicateur (KPI)',prog:'Indicateur de progression',list:'Liste (meilleurs éléments)'};
/* filtres appliqués à un composant : période et conditions globales (si sa source a le champ), filtre croisé (sauf sur le composant cliqué) */
const filtresDash = (src,itemId) => { const c=X.ep.cur||{}, gf=(c.db||{}).gf||{}, has=f=>SRC[src]&&SRC[src].ch.some(x=>x.k===f), L=[];
  if(gf.per && has('date')) L.push({f:'date',op:'per',v:gf.per,v2:gf.d1,v3:gf.d2});
  (gf.conds||[]).forEach(x=>{ if(x.f&&x.v!==''&&has(x.f)) L.push(x); });
  const s=X.ep.sel; if(s && s.item!==itemId && has(s.f)) L.push(condDe(s.f,s.v,s.g));
  return L.length?[{mode:'AND',conds:L}]:[]; };
function composant(it){
  if(it.k==='etat'){ const e=X.epL.find(x=>x.id===it.ref); if(!e) return vide('État introuvable (supprimé).'); if(!accessible(e)) return vide('Accès non autorisé à cet état.');
    const ex=filtresDash(e.src,it.id);
    if(e.type==='chart') return svgChart(e,ex,it.id);
    if(e.type==='pivot'){ const M=matPivot(e,ex); return M.body.length?'<div class="ep-scroll">'+matHtml(M,{drill:it.id})+'</div>':vide('Aucune donnée pour ces filtres.'); }
    if(e.type==='table'){ const M=matTable(e,ex,50); return '<div class="ep-scroll">'+matHtml(M)+'</div>'+(M.n>50?'<div class="mini">50 premières lignes sur '+M.n+'.</div>':''); }
    return vide('Un tableau de bord ne peut pas en contenir un autre.'); }
  const g=it.cfg||{}; if(!srcOk(g.src)) return vide('Source non autorisée.'); const R=donnees({src:g.src,filtres:g.filtres||{mode:'AND',conds:[]},tris:[]},filtresDash(g.src,it.id)), t=champ(g.src,g.f).t;
  const val = agg(R,g.f,g.a||'sum'), vt = g.a==='count'||g.a==='dcount'?'int':t;
  if(it.k==='kpi') return '<div class="ep-kpi"><div class="v">'+esc(fmt(val,vt))+'</div><div class="l">'+esc((g.f?lib(g.src,g.f):'Enregistrements')+' · '+AGG[g.a||'sum'])+' · '+R.length+' ligne(s)</div></div>';
  if(it.k==='prog'){ const obj=g.objF?agg(R,g.objF,'sum'):+g.obj||0, p=obj?val/obj*100:0;
    return '<div class="ep-kpi"><div class="v">'+(obj?p.toLocaleString('fr-FR',{maximumFractionDigits:1})+' %':'—')+'</div><div class="ep-prog"><i style="width:'+Math.min(100,Math.max(0,p)).toFixed(1)+'%;background:'+(p>=100?'#16A34A':p>=70?'#2563EB':'#D97706')+'"></i></div>'
      +'<div class="l">'+esc(fmt(val,vt))+' sur '+esc(fmt(obj,g.objF?champ(g.src,g.objF).t:t))+' ('+esc(g.objF?lib(g.src,g.objF):'objectif')+')</div></div>'; }
  if(it.k==='list'){ const K=(g.champs||[]).length?g.champs:[g.f], L=R.slice().sort((a,b)=>cmpV(b[g.f],a[g.f])).slice(0,g.top||5);
    return matHtml({head:K.map(k=>lib(g.src,k)),num:K.map(k=>estNum(champ(g.src,k).t)),body:L.map(r=>({k:'r',v:K.map(k=>fmt(r[k],champ(g.src,k).t)),bg:[]}))}); }
  return ''; }
const titreIt = it => it.titre || (it.k==='etat'?((X.epL.find(x=>x.id===it.ref)||{}).nom||'État'):KCOMP[it.k]);
const WS = [3,4,6,8,12];
W.epItW = (id,d) => mut(c=>{ const it=c.db.items.find(x=>x.id===id); if(!it) return; const i=WS.indexOf(it.w||6); it.w=WS[Math.max(0,Math.min(WS.length-1,(i<0?2:i)+d))]; });
W.epItH = id => mut(c=>{ const it=c.db.items.find(x=>x.id===id); if(it) it.h=it.h==='l'?'':'l'; });
W.epItMv = (id,d) => mut(c=>{ const I=c.db.items, i=I.findIndex(x=>x.id===id), j=i+d; if(i<0||j<0||j>=I.length) return; const t=I[i]; I[i]=I[j]; I[j]=t; });
W.epItDel = id => mut(c=>{ c.db.items=c.db.items.filter(x=>x.id!==id); });
W.epItTitre = (id,v) => mut(c=>{ const it=c.db.items.find(x=>x.id===id); if(it) it.titre=v; });
W.epSelRaz = () => { X.ep.sel=null; render(); };
function dashHtml(edit){ const c=X.ep.cur, I=(c.db||{}).items||[], s=X.ep.sel, se=s&&etatDe(s.item);
  return (s?'<div class="ep-crumb">Filtre croisé : <b>'+esc(lib(se?se.src:c.src,s.f)+' = '+s.lib)+'</b> '+xbtn('Voir le détail',H('epDetail',s.item,{conds:[condDe(s.f,s.v,s.g)]}),'s',1)+' '+xbtn('✕ Retirer le filtre','epSelRaz()','s',1)+'</div>':'')
    +'<div class="ep-dash"'+(edit?' ondragover="epOver(event)" ondragleave="epOut(event)" ondrop="'+H('epDrop',EV,'dash',null)+'"':'')+'>'
    +(I.length?I.map((it,i)=>'<div class="ep-it'+(it.h==='l'?' haut':'')+'" style="grid-column:span '+(it.w||6)+'"'+(edit?' ondragover="epOver(event)" ondragleave="epOut(event)" ondrop="'+H('epDrop',EV,'dash',i)+'"':'')+'>'
      +'<div class="ep-ith"'+(edit?' draggable="true" ondragstart="'+H('epDrag',EV,'item',it.id)+'" title="Glisser pour déplacer"':'')+'><b>'+esc(titreIt(it))+'</b>'
      +(edit?'<span class="ep-itb"><button onclick="'+H('epItMv',it.id,-1)+'" title="Avant">◀</button><button onclick="'+H('epItMv',it.id,1)+'" title="Après">▶</button><button onclick="'+H('epItW',it.id,-1)+'" title="Plus étroit">−</button><button onclick="'+H('epItW',it.id,1)+'" title="Plus large">+</button><button onclick="'+H('epItH',it.id)+'" title="Hauteur">↕</button><button onclick="'+H('modal','ep-comp',it.id)+'" title="Paramètres">⚙</button><button onclick="'+H('epItDel',it.id)+'" title="Retirer">✕</button></span>':'')+'</div>'
      +'<div class="ep-itc">'+composant(it)+'</div></div>').join(''):'<div style="grid-column:span 12">'+vide('Tableau de bord vide : ajoutez des composants (bouton « Ajouter un composant », ou glissez un état enregistré depuis la gauche).')+'</div>')+'</div>'; }
/* fenêtre d'ajout / paramétrage d'un composant */
xmodal('ep-comp', id => { const c=X.ep.cur, it=id?c.db.items.find(x=>x.id===id):null, g=(it&&it.cfg)||{}, k=it?it.k:'etat', S_=Object.keys(SRC).filter(srcOk), src=g.src||S_[0];
  const E=X.epL.filter(e=>e.type!=='dash'&&accessible(e)), opt=(L,v)=>L.map(o=>'<option value="'+esc(o[0])+'"'+(o[0]===v?' selected':'')+'>'+esc(o[1])+'</option>').join('');
  const champs = s => SRC[s].ch.map(x=>[x.k,x.lb]), nums = s => SRC[s].ch.filter(x=>estNum(x.t)).map(x=>[x.k,x.lb]);
  return {s:'m',t:it?'Paramètres du composant':'Ajouter un composant',b:
    '<div class="f"><label>Type de composant</label><select data-k="epck" onchange="epCompMaj()"'+(it?' disabled':'')+'>'+opt(Object.keys(KCOMP).map(x=>[x,KCOMP[x]]),k)+'</select></div>'
    +'<div class="f" style="margin-top:10px"><label>Titre</label><input data-k="epct" value="'+esc(it?it.titre||'':'')+'" placeholder="Titre affiché (facultatif)"></div>'
    +'<div data-p="etat" style="margin-top:10px"><div class="f"><label>État enregistré</label><select data-k="epcr">'+opt(E.map(e=>[e.id,ICO[e.type]+' '+e.nom+' · '+TYPES[e.type]]),it&&it.ref)+'</select><span class="hint">Tableau, tableau croisé ou graphique déjà enregistré</span></div></div>'
    +'<div data-p="cfg" style="margin-top:10px"><div class="frow fr2"><div class="f"><label>Source</label><select data-k="epcs" onchange="epCompMaj(1)">'+opt(S_.map(s=>[s,SRC[s].lb]),src)+'</select></div>'
    +'<div class="f"><label>Calcul</label><select data-k="epca">'+opt(Object.keys(AGG).map(a=>[a,AGG[a]]),g.a||'sum')+'</select></div></div>'
    +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Champ</label><select data-k="epcf">'+opt(champs(src),g.f)+'</select></div>'
    +'<div class="f" data-p="prog"><label>Objectif (champ ou valeur fixe)</label><select data-k="epco"><option value="">Valeur fixe ↓</option>'+opt(nums(src),g.objF)+'</select><input data-k="epcv" style="margin-top:6px" placeholder="Valeur fixe" value="'+esc(g.obj||'')+'"></div>'
    +'<div class="f" data-p="list"><label>Nombre d\'éléments</label><input data-k="epcn" type="number" min="1" max="50" value="'+(g.top||5)+'"></div></div>'
    +'<div class="f" data-p="list" style="margin-top:10px"><label>Colonnes affichées (Ctrl + clic)</label><select data-k="epcc" multiple size="5">'+opt(champs(src),'')+'</select></div></div>',
    f:xpied(1,H('epCompOk',id||''),it?'Enregistrer':'Ajouter')}; });
W.epCompMaj = chg => { const m=document.querySelector('#overlay .mod'); if(!m||!m.querySelector('[data-k=epck]')) return; const k=m.querySelector('[data-k=epck]').value;
  m.querySelector('[data-p=etat]').style.display=k==='etat'?'':'none'; m.querySelector('[data-p=cfg]').style.display=k==='etat'?'none':'';
  m.querySelectorAll('[data-p=prog]').forEach(x=>x.style.display=k==='prog'?'':'none'); m.querySelectorAll('[data-p=list]').forEach(x=>x.style.display=k==='list'?'':'none');
  if(chg){ const s=m.querySelector('[data-k=epcs]').value, o=SRC[s].ch.map(x=>'<option value="'+x.k+'">'+esc(x.lb)+'</option>').join('');
    m.querySelector('[data-k=epcf]').innerHTML=o; m.querySelector('[data-k=epcc]').innerHTML=o;
    m.querySelector('[data-k=epco]').innerHTML='<option value="">Valeur fixe ↓</option>'+SRC[s].ch.filter(x=>estNum(x.t)).map(x=>'<option value="'+x.k+'">'+esc(x.lb)+'</option>').join(''); } };
(function(){ const o=document.getElementById('overlay'); if(o) new MutationObserver(()=>{ const m=o.querySelector('[data-k=epck]'); if(m&&!m.dataset.init){ m.dataset.init=1; epCompMaj(); } }).observe(o,{childList:true,subtree:true}); })();
W.epCompOk = id => { const m=document.querySelector('#overlay .mod'), g=k=>(m.querySelector('[data-k='+k+']')||{}).value||'', k=g('epck');
  const it = {id:id||nid(), k:k, w:k==='etat'?6:3, titre:g('epct')};
  if(k==='etat'){ if(!g('epcr')) return toast('État obligatoire','Choisissez un état enregistré (créez-le d\'abord si besoin).','err'); it.ref=g('epcr'); }
  else { if(k==='prog'&&!g('epco')&&!(+g('epcv')>0)) return toast('Objectif obligatoire','Choisissez un champ objectif ou saisissez une valeur fixe.','err');
    it.cfg={src:g('epcs'),f:g('epcf'),a:g('epca'),objF:g('epco'),obj:g('epcv'),top:+g('epcn')||5,champs:[...m.querySelector('[data-k=epcc]').selectedOptions].map(o=>o.value)}; if(k==='list') it.w=4; }
  mut(c=>{ const I=c.db.items, i=I.findIndex(x=>x.id===id); if(i>=0){ it.w=I[i].w; it.h=I[i].h; I[i]=it; } else I.push(it); },1); closeModal(); render(); };

/* ══ 11. Partage ══ */
xmodal('ep-partage',()=>{ const p=X.ep.cur.partage||{mode:'perso'}, R=Object.keys(ROLES).filter(r=>r!==X.ep.cur.createur);
  const rd=(v,l,h)=>'<label class="perm" style="margin:0 0 8px"><input type="radio" name="epp" value="'+v+'"'+(p.mode===v?' checked':'')+'> <span><b>'+l+'</b> <span class="mini">'+h+'</span></span></label>';
  return {s:'m',t:'Partager l\'état',b:rd('perso','État personnel','visible par vous seul')+rd('users','Utilisateurs choisis','cochés ci-dessous')+rd('groupe','Groupe','profils du groupe choisi')+rd('tous','Tous les utilisateurs autorisés','tous les profils ayant accès à la source')
    +'<div class="f" style="margin-top:8px"><label>Utilisateurs</label><div class="ep-chk">'+R.map(r=>'<label class="perm"><input type="checkbox" data-u="'+r+'"'+((p.users||[]).indexOf(r)>=0?' checked':'')+'> <span>'+esc(nomU(r))+' <span class="mini">'+esc(ROLES[r].n)+'</span></span></label>').join('')+'</div></div>'
    +'<div class="f" style="margin-top:8px"><label>Groupes</label><div class="ep-chk">'+Object.keys(GROUPES).map(g=>'<label class="perm"><input type="checkbox" data-g="'+g+'"'+((p.groupes||[]).indexOf(g)>=0?' checked':'')+'> <span>'+GROUPES[g][0]+' <span class="mini">'+GROUPES[g][1].map(nomU).join(', ')+'</span></span></label>').join('')+'</div></div>'
    +xnote('Un utilisateur ne voit l\'état que s\'il a aussi le droit d\'accès à sa source de données.','i'),
    f:xpied(1,'epPartageOk()','Appliquer')}; });
W.epPartageOk = () => { const m=document.querySelector('#overlay .mod'), mode=(m.querySelector('[name=epp]:checked')||{}).value||'perso';
  const users=[...m.querySelectorAll('[data-u]:checked')].map(x=>x.dataset.u), groupes=[...m.querySelectorAll('[data-g]:checked')].map(x=>x.dataset.g);
  if(mode==='users'&&!users.length) return toast('Aucun utilisateur','Cochez au moins un utilisateur.','err'); if(mode==='groupe'&&!groupes.length) return toast('Aucun groupe','Cochez au moins un groupe.','err');
  mut(c=>{ c.partage={mode:mode,users:users,groupes:groupes}; },1); closeModal(); render(); toast('Partage mis à jour','Enregistrez l\'état pour l\'appliquer.','i'); };

/* ══ 12. Exports : Excel, CSV, PDF / impression, copie, image du graphique ══ */
const matsEtat = st => st.type==='dash' ? ((st.db||{}).items||[]).map(it=>{ const e=it.k==='etat'?X.epL.find(x=>x.id===it.ref):null;
    if(e&&accessible(e)&&e.type!=='dash'){ const M=matrice(e,filtresDash(e.src,it.id)); M.titre=titreIt(it); return M; }
    if(!e&&it.cfg&&srcOk(it.cfg.src)){ const d=document.createElement('div'); d.innerHTML=composant(it);
      const tb=d.querySelector('table'); if(tb) return {titre:titreIt(it),crit:[],head:[...tb.querySelectorAll('th')].map(x=>x.textContent),num:[...tb.querySelectorAll('th')].map(x=>x.classList.contains('r')),body:[...tb.querySelectorAll('tbody tr')].map(tr=>({k:'r',v:[...tr.cells].map(x=>x.textContent),bg:[]}))};
      return {titre:titreIt(it),crit:[],head:['Indicateur','Valeur'],num:[false,false],body:[{k:'r',v:[titreIt(it),d.textContent.trim()],bg:[]}]}; } return null; }).filter(Boolean)
  : [matrice(st,st.type==='chart'?drillF():[])];
const telecharger = (nom,contenu,type) => { const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([contenu],{type:type})); a.download=nom; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); };
const nomFic = st => String(st.nom||'etat').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'').toLowerCase()+'-'+AUJ();
const lignesM = M => [M.head].concat(M.body.map(x=>x.k==='g'?[x.v[0]].concat(M.head.slice(1).map(()=>'')):x.v));
W.epExport = f => { const st=X.ep.cur, Ms=matsEtat(st); closeModal(); if(!Ms.length) return toast('Rien à exporter','L\'état ne contient aucune donnée.','warn');
  const ent = ['Édité le '+maintenant()+' par '+nomU(moi())];
  if(f==='csv'){ const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
    telecharger(nomFic(st)+'.csv','﻿'+[].concat.apply([],Ms.map(M=>[[M.titre]].concat(ent.concat(M.crit).map(x=>[x]),lignesM(M),[[]]))).map(l=>l.map(q).join(';')).join('\r\n'),'text/csv;charset=utf-8');
    return toast('Export CSV',Ms.length+' tableau(x) · filtres, tris, regroupements et totaux inclus','ok'); }
  if(f==='xls'){ const html='<html><head><meta charset="utf-8"><style>td,th{border:1px solid #bbb;padding:3px 6px;font:10pt Arial}th{background:#D6E2F0}.ep-g td{background:#EAF0F7;font-weight:bold}.ep-s td,.ep-t td{background:#F1F3F6;font-weight:bold}.r{text-align:right}</style></head><body>'
      +Ms.map(M=>'<h3>'+esc(M.titre)+'</h3>'+ent.concat(M.crit).map(x=>'<div>'+esc(x)+'</div>').join('')+matHtml(M).replace('class="ep-tbl"','border="1"')).join('<br>')+'</body></html>';
    telecharger(nomFic(st)+'.xls',html,'application/vnd.ms-excel'); return toast('Export Excel','Classeur téléchargé (mise en forme, totaux et critères inclus)','ok'); }
  if(f==='copie'){ const t=Ms.map(M=>[M.titre].concat(lignesM(M).map(l=>l.join('\t'))).join('\n')).join('\n\n');
    const repli=()=>{ const z=document.createElement('textarea'); z.value=t; document.body.appendChild(z); z.select(); document.execCommand('copy'); z.remove(); toast('Données copiées','Collez-les dans Excel ou un e-mail','ok'); };
    if(navigator.clipboard) navigator.clipboard.writeText(t).then(()=>toast('Données copiées','Collez-les dans Excel ou un e-mail','ok'),repli); else repli(); return; }
  if(f==='svg'){ const s=document.querySelector('#pg .ep-svg'); if(!s) return toast('Aucun graphique','Aucun graphique affiché à exporter.','warn');
    telecharger(nomFic(st)+'.svg','<?xml version="1.0" encoding="UTF-8"?>'+s.outerHTML.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg" font-family="Arial"'),'image/svg+xml'); return toast('Image du graphique','Fichier SVG téléchargé','ok'); }
  if(f==='pdf'){ setTimeout(()=>{ modal('ep-imp'); setTimeout(()=>{ if(typeof etsPrint==='function') etsPrint(); else window.print(); },400); },50); } };
xmodal('ep-export',()=>{ const st=X.ep.cur, b=(f,t,d)=>'<button class="ep-exp" onclick="'+H('epExport',f)+'"><b>'+t+'</b><span class="mini">'+d+'</span></button>';
  return {s:'m',t:'Exporter « '+esc(st.nom)+' »',b:'<div class="ep-exps">'+b('xls','Excel','Tableau mis en forme, totaux, critères')+b('csv','CSV','Séparateur « ; », compatible Excel')+b('pdf','PDF / Impression','Aperçu imprimable (Enregistrer en PDF)')
    +b('copie','Copier les données','Presse-papiers, collable dans Excel')+(st.type==='chart'||st.type==='dash'?b('svg','Image du graphique','Fichier SVG du premier graphique affiché'):'')+'</div>',f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });
xmodal('ep-imp',()=>{ const st=X.ep.cur;
  return {s:'l',t:esc(st.nom),b:'<div class="ets-prev"><div class="mini">'+esc(TYPES[st.type])+(st.type==='dash'?'':' · '+esc((SRC[st.src]||{}).lb||''))+' · édité le '+esc(maintenant())+' par '+esc(nomU(moi()))+'</div>'
    +critTxt(st).map(x=>'<div class="mini">'+esc(x)+'</div>').join('')+'<div style="margin-top:10px">'+vueResultat(st,false)+'</div></div>',f:'<div class="ets-fo">'+xpied(1,'etsPrint()','Imprimer')+'</div>'}; });

/* ══ 13. Écran de l'éditeur : zone 1 champs | zone 2 conception + zone 4 aperçu | zone 3 configuration ; barre d'actions ══ */
function vueResultat(st,edit){ if(st.type==='dash') return dashHtml(edit);
  if(st.type==='chart') return svgChart(st,drillF(),edit?'ed':null);
  if(st.type==='pivot'){ const M=matPivot(st); return M.body.length?'<div class="ep-scroll">'+matHtml(M,{drill:edit?'ed':null})+'</div><div class="mini">'+M.n+' enregistrement(s) source'+(edit?' · cliquez une valeur pour voir son détail (drill-through)':'')+'</div>':vide('Aucune donnée : ajoutez des dimensions et des valeurs, ou élargissez les filtres.'); }
  const M=matTable(st,[],edit?300:0); if(!M.head.length) return vide('Ajoutez des colonnes : cliquez un champ à gauche ou glissez-le dans la barre des colonnes.');
  const C=M.keys, w=C.map(k=>((st.cols||{})[k]||{}).w);
  return '<div class="ep-scroll">'+matHtml(M,{w:w,dh:edit?(i=>' draggable="true" ondragstart="'+H('epDrag',EV,'col',C[i])+'" ondragover="epOver(event)" ondragleave="epOut(event)" ondrop="'+H('epDrop',EV,'cols',i)+'" title="Glisser pour déplacer la colonne"'):null})+'</div>'
    +'<div class="mini">'+M.n+' ligne(s)'+(edit&&M.n>300?' · 300 premières affichées (l\'export reprend tout)':'')+'</div>'; }
let tRech = null;
W.epChampRech = v => { X.ep.fq=v; clearTimeout(tRech); tRech=setTimeout(()=>{ render(); const i=document.getElementById('ep-fq'); if(i){ i.focus(); i.setSelectionRange(v.length,v.length); } },300); };
/* Zone 1 — sources et champs */
function zoneChamps(c){ if(c.type==='dash'){ const E=X.epL.filter(e=>e.type!=='dash'&&accessible(e));
    return '<div class="ep-zt">Composants</div>'+xbtn('+ Ajouter un composant',H('modal','ep-comp',''),'p',1)
      +'<div class="ep-zt" style="margin-top:12px">États enregistrés</div><div class="mini" style="margin-bottom:4px">Glisser dans le tableau de bord, ou cliquer +</div>'
      +E.map(e=>'<div class="ep-fd" draggable="true" ondragstart="'+H('epDrag',EV,'etat',e.id)+'"><span class="ep-fl"><span class="ep-ty">'+icoSvg(e.type)+'</span>'+esc(e.nom)+'</span><button onclick="'+H('epDashAdd',e.id)+'" title="Ajouter">+</button></div>').join(''); }
  const q=sansAccent(X.ep.fq||'').toLowerCase(), S_=Object.keys(SRC).filter(srcOk), Cs=SRC[c.src].ch.filter(x=>!q||sansAccent(x.lb).toLowerCase().indexOf(q)>=0);
  const used = k => c.type==='table'?c.champs.indexOf(k)>=0:c.type==='pivot'?[].concat(c.pv.rows,c.pv.cols,c.pv.vals).some(x=>x.f===k):((c.gr.x||{}).f===k||c.gr.split===k||c.gr.ser.some(x=>x.f===k));
  return '<div class="ep-zt">Source de données</div><select style="width:100%" onchange="epSrc(this.value)">'+S_.map(s=>'<option value="'+s+'"'+(s===c.src?' selected':'')+'>'+esc(SRC[s].lb)+'</option>').join('')+'</select>'
    +'<div class="ep-zt" style="margin-top:10px">Champs disponibles</div><input id="ep-fq" placeholder="Rechercher un champ" value="'+esc(X.ep.fq||'')+'" oninput="epChampRech(this.value)" style="width:100%">'
    +Object.keys(CAT).map(k=>{ const L=Cs.filter(x=>x.cat===k); return L.length?'<div class="ep-cat">'+CAT[k]+'</div>'+L.map(x=>'<div class="ep-fd'+(used(x.k)?' used':'')+'" draggable="true" ondragstart="'+H('epDrag',EV,'field',x.k)+'" title="'+esc(TYP[x.t])+' · glisser vers une zone, ou cliquer +">'
      +'<span><i class="ep-t">'+({txt:'Aa',int:'123',dec:'1,5',mt:'Ar',pct:'%',date:'Date',dt:'Heure',bool:'O/N'})[x.t]+'</i>'+esc(x.lb)+'</span><button onclick="'+H('epAjout',x.k,null)+'" title="Ajouter">+</button></div>').join(''):''; }).join('')
    +(Cs.length?'':'<div class="mini">Aucun champ ne correspond.</div>')
    +'<div class="ep-zt" style="margin-top:12px">Aperçu des données</div><div class="mini">'+SRC[c.src].rows().length+' enregistrement(s) dans la source</div>'+xbtn('Voir un extrait',H('modal','ep-apercu',''),'s',1); }
xmodal('ep-apercu',()=>{ const c=X.ep.cur, C=SRC[c.src].ch, R=SRC[c.src].rows().slice(0,20);
  return {s:'l',t:'Aperçu des données · '+esc(SRC[c.src].lb),b:'<div class="ep-scroll">'+matHtml({head:C.map(x=>x.lb+' ('+TYP[x.t]+')'),num:C.map(x=>estNum(x.t)),body:R.map(r=>({k:'r',v:C.map(x=>fmt(r[x.k],x.t)),bg:[]}))})+'</div><div class="mini">20 premiers enregistrements, sans filtre.</div>',f:'<button class="b b-p" onclick="closeModal()">Fermer</button>'}; });
W.epDashAdd = id => mut(c=>{ const e=X.epL.find(x=>x.id===id); c.db.items.push({id:nid(),k:'etat',w:e&&e.type==='chart'?6:12,ref:id}); });
/* Zone 2 — conception : barre des colonnes, zones du tableau croisé, axes du graphique */
const zoneDrop = (key,t,items) => '<div class="ep-pz"><div class="ep-zt">'+t+'</div><div class="ep-drop" ondragover="epOver(event)" ondragleave="epOut(event)" ondrop="'+H('epDrop',EV,key,null)+'">'+(items||'<span class="mini">Déposer un champ ici</span>')+'</div></div>';
const granSel = (path,g) => ' <select onchange="'+H('epSet',path,TV)+'">'+Object.keys(GRAN).map(x=>'<option value="'+x+'"'+(g===x?' selected':'')+'>'+GRAN[x]+'</option>').join('')+'</select>';
const aggSel = (path,a) => ' <select onchange="'+H('epSet',path,TV)+'">'+Object.keys(AGG).map(x=>'<option value="'+x+'"'+((a||'sum')===x?' selected':'')+'>'+AGG[x]+'</option>').join('')+'</select>';
const pchip = (lb,zone,i,extra) => '<span class="ep-chip" draggable="true" ondragstart="'+H('epDrag',EV,'pz',{z:zone,i:i})+'">'+lb+(extra||'')+'<button onclick="'+H('epDel',zone==='filt'?'filtres.conds':'pv.'+zone,i)+'" title="Retirer">✕</button></span>';
function zoneConception(c){
  if(c.type==='table') return '<div class="ep-zt">Colonnes <span class="mini">glisser pour réordonner · déposer un champ pour l\'ajouter</span></div><div class="ep-drop" ondragover="epOver(event)" ondragleave="epOut(event)" ondrop="'+H('epDrop',EV,'cols',null)+'">'
    +(c.champs.length?c.champs.map((k,i)=>'<span class="ep-chip'+(((c.cols||{})[k]||{}).hide?' off':'')+'" draggable="true" ondragstart="'+H('epDrag',EV,'col',k)+'" ondragover="epOver(event)" ondragleave="epOut(event)" ondrop="'+H('epDrop',EV,'cols',i)+'">'+esc(colLib(c,k))+'<button onclick="'+H('epDel','champs',i)+'" title="Retirer">✕</button></span>').join(''):'<span class="mini">Déposez ici les champs à afficher</span>')+'</div>'
    +'<div style="margin:8px 0"><input placeholder="Rechercher dans les données" value="'+esc(c.q||'')+'" onchange="'+H('epSet','q',TV)+'" style="width:260px"></div>';
  if(c.type==='pivot'){ const dim = zone => (c.pv[zone]||[]).map((d,i)=>pchip(esc(lib(c.src,d.f)),zone,i,estDate(champ(c.src,d.f).t)?granSel('pv.'+zone+'.'+i+'.g',d.g):'')).join('');
    return '<div class="ep-pzs">'+zoneDrop('filt','Filtres',c.filtres.conds.map((x,i)=>pchip(esc(lib(c.src,x.f)),'filt',i)).join(''))+zoneDrop('pcols','Colonnes',dim('cols'))+zoneDrop('rows','Lignes',dim('rows'))
      +zoneDrop('vals','Valeurs',c.pv.vals.map((v,i)=>pchip(esc(v.f?lib(c.src,v.f):'Enregistrements'),'vals',i,aggSel('pv.vals.'+i+'.a',v.a))).join(''))+'</div>'
      +'<div class="mini" style="margin:4px 0 8px">Glissez les champs entre les zones, comme un tableau croisé Excel. Les conditions des filtres se règlent dans l\'onglet « Filtres » à droite.</div>'; }
  if(c.type==='chart'){ const G=c.gr;
    const crumb = X.ep.drill.length?'<div class="ep-crumb">Exploration : <b>'+X.ep.drill.map(d=>esc(d.lib)).join(' › ')+'</b> '+xbtn('◀ Niveau précédent','epRemonter()','s',1)+' '+xbtn('Tout remonter','epDrillRaz()','s',1)+' '+xbtn('Détail des lignes',H('epDetail','ed',{conds:[]}),'s',1)+'</div>':'';
    const peut = X.ep.drill.length||(G.chain||[]).length||(G.x&&G.x.g&&NEXTG[G.x.g]);
    return (G.kind==='scatter'?'<div class="mini" style="margin-bottom:8px">Dispersion : choisissez l\'axe X et l\'axe Y (champs numériques) dans l\'onglet « Graphique ».</div>':'<div class="ep-pzs">'
      +zoneDrop('x','Axe X (catégories)',G.x&&G.x.f?'<span class="ep-chip">'+esc(lib(c.src,G.x.f))+(estDate(champ(c.src,G.x.f).t)?granSel('gr.x.g',G.x.g):'')+'<button onclick="'+H('epSet','gr.x',{})+'">✕</button></span>':'')
      +zoneDrop('ser','Séries (valeurs)',G.ser.map((s,i)=>'<span class="ep-chip">'+esc(s.f?lib(c.src,s.f):'Enregistrements')+aggSel('gr.ser.'+i+'.a',s.a)+'<button onclick="'+H('epDel','gr.ser',i)+'">✕</button></span>').join(''))
      +zoneDrop('split','Une série par valeur de (légende)',G.split?'<span class="ep-chip">'+esc(lib(c.src,G.split))+'<button onclick="'+H('epSet','gr.split','')+'">✕</button></span>':'')+'</div>')+crumb
      +'<div class="mini" style="margin:4px 0 8px">'+(peut?'Cliquez une barre, un secteur ou un point pour descendre d\'un niveau (drill-down) ; au dernier niveau, le clic affiche les lignes d\'origine (drill-through).':'Cliquez une barre ou un point pour afficher les lignes d\'origine (drill-through). Définissez une hiérarchie dans l\'onglet « Exploration » pour descendre d\'un niveau.')+'</div>'; }
  return ''; }
/* Zone 3 — configuration (onglets) */
const ctab = labels => '<div class="ep-ctabs">'+labels.map((l,i)=>'<button class="'+(X.ep.ctab===i?'on':'')+'" onclick="'+H('epCtab',i)+'">'+l+'</button>').join('')+'</div>';
W.epCtab = i => { X.ep.ctab=i; render(); };
const selO = (L,v) => L.map(o=>'<option value="'+esc(o[0])+'"'+(String(o[0])===String(v)?' selected':'')+'>'+esc(o[1])+'</option>').join('');
const chOpts = (c,flt) => SRC[c.src].ch.filter(flt||(()=>true)).map(x=>[x.k,x.lb]);
function panFiltres(c,path){ const F_=getP(c,path)||{mode:'AND',conds:[]}, ch0=SRC[c.src].ch[0];
  return '<div class="ep-zt">Conditions <select onchange="'+H('epSet',path+'.mode',TV)+'"><option value="AND"'+(F_.mode!=='OR'?' selected':'')+'>Toutes (ET)</option><option value="OR"'+(F_.mode==='OR'?' selected':'')+'>Au moins une (OU)</option></select></div>'
    +(F_.conds||[]).map((x,i)=>{ const t=champ(c.src,x.f).t, p=path+'.conds.'+i, ev=k=>H('epSet',p+'.'+k,TV), dt=estDate(t)?'date':'text';
      return '<div class="ep-cond"><select onchange="'+H('epCondF',path,i,TV)+'">'+selO(chOpts(c),x.f)+'</select><select onchange="'+ev('op')+'">'+selO(opsDe(t).map(o=>[o,OPS[o]]),x.op)+'</select>'
        +(x.op==='per'?'<select onchange="'+ev('v')+'"><option value="">—</option>'+selO(Object.keys(PER).map(k=>[k,PER[k]]),x.v)+'</select>'+(x.v==='custom'?'<input type="date" value="'+esc(x.v2||'')+'" onchange="'+ev('v2')+'"><input type="date" value="'+esc(x.v3||'')+'" onchange="'+ev('v3')+'">':'')
          :['em','nem'].indexOf(x.op)>=0?'':t==='bool'?'<select onchange="'+ev('v')+'"><option value="">—</option>'+selO([['true','Oui'],['false','Non']],x.v)+'</select>'
          :'<input type="'+dt+'" value="'+esc(x.v||'')+'" placeholder="'+(x.op==='in'?'valeur1; valeur2; …':'Valeur')+'" onchange="'+ev('v')+'">'+(x.op==='bt'?'<input type="'+dt+'" value="'+esc(x.v2||'')+'" placeholder="et" onchange="'+ev('v2')+'">':''))
        +'<button onclick="'+H('epDel',path+'.conds',i)+'" title="Retirer">✕</button></div>'; }).join('')
    +xbtn('+ Ajouter une condition',H('epPush',path+'.conds',{f:ch0.k,op:opsDe(ch0.t)[0],v:''}),'s',1); }
/* changement de champ d'une condition : opérateur réinitialisé selon le type */
W.epCondF = (path,i,f) => mut(c=>{ const x=getP(c,path).conds[i]; x.f=f; x.op=opsDe(champ(c.src,f).t)[0]; x.v=''; x.v2=''; x.v3=''; });
function panTris(c){ return '<div class="ep-zt">Tris</div>'+(c.tris||[]).map((t,i)=>'<div class="ep-cond"><select onchange="'+H('epSet','tris.'+i+'.f',TV)+'">'+selO(chOpts(c),t.f)+'</select><select onchange="'+H('epSet','tris.'+i+'.dir',TV)+'">'+selO([['asc','Croissant'],['desc','Décroissant']],t.dir)+'</select>'
    +'<button onclick="'+H('epMove','tris',i,-1)+'" title="Priorité plus haute">▲</button><button onclick="'+H('epDel','tris',i)+'">✕</button></div>').join('')+xbtn('+ Ajouter un tri',H('epPush','tris',{f:SRC[c.src].ch[0].k,dir:'asc'}),'s',1); }
const CHG = ['site','depot','famille','client','representant','article','statut','vendeur','fournisseur'];
const CHGL = {site:'Site',depot:'Dépôt',famille:'Famille d\'articles',client:'Client',representant:'Représentant',article:'Article (référence)',statut:'Statut',vendeur:'Vendeur',fournisseur:'Fournisseur'};
W.epChain = (i,v) => mut(c=>{ const ch=(c.gr.chain||[]).slice(); ch[i]=v; c.gr.chain=ch.filter(Boolean); });
function panConfig(c){
  if(c.type==='table'){ const t=ctab(['Colonnes','Filtres','Tris et groupes','Calculs','Mise en forme']);
    if(X.ep.ctab===1) return t+panFiltres(c,'filtres');
    if(X.ep.ctab===2) return t+panTris(c)+'<div class="ep-zt" style="margin-top:12px">Regrouper les lignes par</div><select style="width:100%" onchange="'+H('epSet','grp',TV)+'"><option value="">Aucun regroupement</option>'+selO(chOpts(c),c.grp)+'</select>';
    if(X.ep.ctab===3) return t+'<div class="ep-zt">Totaux et sous-totaux par colonne</div>'+(c.champs.map(k=>'<div class="ep-row"><span>'+esc(colLib(c,k))+'</span><select onchange="'+H('epSet','tot.'+k,TV)+'"><option value="none">—</option>'+selO(Object.keys(AGG).filter(a=>estNum(champ(c.src,k).t)||a==='count'||a==='dcount').map(a=>[a,AGG[a]]),(c.tot||{})[k])+'</select></div>').join('')||'<span class="mini">Aucune colonne.</span>')+'<div class="mini">Somme, moyenne, minimum, maximum, nombre ; sous-totaux à chaque groupe si un regroupement est choisi.</div>';
    if(X.ep.ctab===4) return t+'<div class="ep-zt">Mise en forme conditionnelle</div>'+(c.cf||[]).map((r,i)=>'<div class="ep-cond"><select onchange="'+H('epSet','cf.'+i+'.f',TV)+'">'+selO(chOpts(c),r.f)+'</select><select onchange="'+H('epSet','cf.'+i+'.op',TV)+'">'+selO(['eq','ne','gt','lt','ct','em','nem'].map(o=>[o,OPS[o]]),r.op)+'</select><input value="'+esc(r.v||'')+'" style="width:80px" onchange="'+H('epSet','cf.'+i+'.v',TV)+'"><input type="color" value="'+esc(r.coul||'#FEF3C7')+'" onchange="'+H('epSet','cf.'+i+'.coul',TV)+'"><button onclick="'+H('epDel','cf',i)+'">✕</button></div>').join('')
      +xbtn('+ Ajouter une règle',H('epPush','cf',{f:c.champs[0]||SRC[c.src].ch[0].k,op:'gt',v:'0',coul:'#FEF3C7'}),'s',1)
      +'<div class="ep-zt" style="margin-top:12px">Titre et description</div><input value="'+esc(c.nom)+'" onchange="'+H('epSet','nom',TV)+'" style="width:100%"><input value="'+esc(c.desc||'')+'" placeholder="Description" onchange="'+H('epSet','desc',TV)+'" style="width:100%;margin-top:6px">';
    return t+'<div class="ep-zt">Colonnes : ordre, libellé, largeur, format</div>'+(c.champs.map((k,i)=>{ const o=(c.cols||{})[k]||{}, p='cols.'+k;
      return '<div class="ep-colc"><div class="ep-row"><b>'+esc(lib(c.src,k))+'</b><span><button onclick="'+H('epMove','champs',i,-1)+'" title="Monter">▲</button><button onclick="'+H('epMove','champs',i,1)+'" title="Descendre">▼</button><button onclick="'+H('epBool',p+'.hide',!o.hide)+'" title="'+(o.hide?'Afficher':'Masquer')+'">'+(o.hide?'Masquée':'Visible')+'</button><button onclick="'+H('epDel','champs',i)+'" title="Retirer">✕</button></span></div>'
        +'<div class="ep-row"><input value="'+esc(o.lb||'')+'" placeholder="Libellé : '+esc(lib(c.src,k))+'" onchange="'+H('epSet',p+'.lb',TV)+'"><input type="number" min="40" max="600" value="'+esc(o.w||'')+'" placeholder="Largeur" style="width:80px;flex:none" onchange="'+H('epNum',p+'.w',TV)+'">'
        +'<select onchange="'+H('epSet',p+'.fmt',TV)+'">'+selO(Object.keys(FMT).map(f=>[f,FMT[f]]),o.fmt||'auto')+'</select></div></div>'; }).join('')||'<span class="mini">Aucune colonne.</span>'); }
  if(c.type==='pivot'){ const t=ctab(['Disposition','Filtres','Options']), P=c.pv, vf=P.vf||{};
    if(X.ep.ctab===1) return t+panFiltres(c,'filtres')+'<div class="ep-zt" style="margin-top:12px">Filtre sur un indicateur</div><div class="ep-cond"><select onchange="'+H('epSet','pv.vf.i',TV)+'">'+selO((P.vals.length?P.vals:[{f:null,a:'count'}]).map((v,i)=>[i,valLib(c,v)]),vf.i)+'</select><select onchange="'+H('epSet','pv.vf.op',TV)+'"><option value="">—</option>'+selO(['gt','lt','eq','bt'].map(o=>[o,OPS[o]]),vf.op)+'</select><input value="'+esc(vf.v==null?'':vf.v)+'" placeholder="Valeur" style="width:90px" onchange="'+H('epSet','pv.vf.v',TV)+'">'+(vf.op==='bt'?'<input value="'+esc(vf.v2||'')+'" placeholder="et" style="width:90px" onchange="'+H('epSet','pv.vf.v2',TV)+'">':'')+'</div><div class="mini">Masque les lignes dont le total de l\'indicateur ne respecte pas la condition.</div>';
    if(X.ep.ctab===2) return t+'<div class="ep-zt">Totaux</div>'+xchk(P.sub!==false,H('epBool','pv.sub',TC),'Sous-totaux (1er niveau de lignes)')+xchk(P.totR!==false,H('epBool','pv.totR',TC),'Total général (dernière ligne)')+xchk(P.totC!==false,H('epBool','pv.totC',TC),'Total par ligne (dernière colonne)')
      +'<div class="ep-zt" style="margin-top:12px">Tri des lignes</div><select style="width:100%" onchange="'+H('epSet','pv.tri',TV)+'">'+selO([['lbl','Libellé croissant'],['lbl-desc','Libellé décroissant'],['val-desc','1re valeur décroissante'],['val-asc','1re valeur croissante']],P.tri)+'</select>'
      +'<div class="ep-zt" style="margin-top:12px">Titre</div><input value="'+esc(c.nom)+'" style="width:100%" onchange="'+H('epSet','nom',TV)+'">';
    return t+'<div class="ep-zt">Champs placés</div><div class="mini">Lignes : '+(P.rows.map(d=>esc(dimLib(c,d))).join(' › ')||'—')+'<br>Colonnes : '+(P.cols.map(d=>esc(dimLib(c,d))).join(' › ')||'—')+'<br>Valeurs : '+(P.vals.map(v=>esc(valLib(c,v))).join(', ')||'Nombre d\'enregistrements')+'</div>'
      +'<div class="ep-zt" style="margin-top:12px">Ajouter un champ</div>'+[['rows','Lignes'],['cols','Colonnes'],['vals','Valeurs'],['filt','Filtres']].map(z=>'<div class="ep-row"><span>'+z[1]+'</span><select onchange="'+H('epAjout',TV,z[0])+'"><option value="">+ champ…</option>'+selO(chOpts(c,z[0]==='vals'?(x=>estNum(x.t)):null),'')+'</select></div>').join(''); }
  if(c.type==='chart'){ const t=ctab(['Graphique','Filtres et tris','Exploration']), G=c.gr;
    if(X.ep.ctab===1) return t+panFiltres(c,'filtres')+'<div style="height:10px"></div>'+panTris(c);
    if(X.ep.ctab===2) return t+'<div class="ep-zt">Hiérarchie de drill-down</div><div class="mini" style="margin-bottom:6px">Niveaux successifs (ex. Site › Dépôt › Article). Pour une date en axe X : Année › Mois › Jour automatiquement.</div>'
      +[0,1,2].map(i=>'<div class="ep-row"><span>Niveau '+(i+1)+'</span><select onchange="'+H('epChain',i,TV)+'"><option value="">—</option>'+selO(chOpts(c,x=>!estNum(x.t)),(G.chain||[])[i])+'</select></div>').join('');
    return t+'<div class="ep-zt">Type</div><div class="ep-gks">'+Object.keys(GK).map(k=>'<button class="'+((G.kind||'bar')===k?'on':'')+'" onclick="'+H('epSet','gr.kind',k)+'">'+GK[k]+'</button>').join('')+'</div>'
      +(G.kind==='scatter'?'<div class="ep-row" style="margin-top:8px"><span>Axe X</span><select onchange="'+H('epSet','gr.sx',TV)+'">'+selO([['','—']].concat(chOpts(c,x=>estNum(x.t))),G.sx)+'</select></div><div class="ep-row"><span>Axe Y</span><select onchange="'+H('epSet','gr.sy',TV)+'">'+selO([['','—']].concat(chOpts(c,x=>estNum(x.t))),G.sy)+'</select></div>':'')
      +'<div class="ep-zt" style="margin-top:10px">Textes</div><input value="'+esc(G.titre||'')+'" placeholder="Titre" style="width:100%" onchange="'+H('epSet','gr.titre',TV)+'"><input value="'+esc(G.sous||'')+'" placeholder="Sous-titre" style="width:100%;margin-top:6px" onchange="'+H('epSet','gr.sous',TV)+'">'
      +'<div class="ep-row" style="margin-top:6px"><span>Unité</span><input value="'+esc(G.unite||'')+'" style="width:90px;flex:none" onchange="'+H('epSet','gr.unite',TV)+'"></div>'
      +'<div class="ep-zt" style="margin-top:10px">Affichage</div>'+xchk(G.legende!==false,H('epBool','gr.legende',TC),'Légende')+xchk(!!G.etiq,H('epBool','gr.etiq',TC),'Étiquettes de valeurs')
      +'<div class="ep-row"><span>Couleurs</span><select onchange="'+H('epSet','gr.pal',TV)+'">'+selO([['','Standard'],['chaud','Chaudes'],['vert','Vertes']],G.pal||'')+'</select></div>'
      +'<div class="ep-row"><span>Tri</span><select onchange="'+H('epSet','gr.tri',TV)+'">'+selO([['lbl','Catégorie croissante'],['lbl-desc','Catégorie décroissante'],['val-desc','Valeur décroissante'],['val-asc','Valeur croissante']],G.tri||'lbl')+'</select></div>'
      +'<div class="ep-row"><span>N premiers seulement</span><input type="number" min="0" value="'+esc(G.top||'')+'" style="width:70px;flex:none" onchange="'+H('epNum','gr.top',TV)+'"></div>'
      +'<div class="ep-zt" style="margin-top:10px">Données du graphique</div><div class="ep-scroll" style="max-height:200px">'+matHtml(matChart(c,drillF()))+'</div>'; }
  if(c.type==='dash'){ const t=ctab(['Filtres globaux','Composants']), gf=c.db.gf||{};
    if(X.ep.ctab===1) return t+'<div class="ep-zt">Titres des composants</div>'+(c.db.items.map(it=>'<div class="ep-row"><input value="'+esc(it.titre||'')+'" placeholder="'+esc(titreIt(it))+'" onchange="'+H('epItTitre',it.id,TV)+'"><span class="mini">'+(it.w||6)+'/12</span></div>').join('')||'<span class="mini">Aucun composant.</span>')
      +'<div class="mini" style="margin-top:6px">Largeur (− +), hauteur (↕), ordre (◀ ▶ ou glisser l\'en-tête) et paramètres (⚙) depuis chaque composant.</div>';
    return t+'<div class="ep-zt">Période d\'analyse</div><select style="width:100%" onchange="'+H('epSet','db.gf.per',TV)+'"><option value="">Toutes les dates</option>'+selO(Object.keys(PER).map(k=>[k,PER[k]]),gf.per)+'</select>'
      +(gf.per==='custom'?'<div class="ep-row"><input type="date" value="'+esc(gf.d1||'')+'" onchange="'+H('epSet','db.gf.d1',TV)+'"><input type="date" value="'+esc(gf.d2||'')+'" onchange="'+H('epSet','db.gf.d2',TV)+'"></div>':'')
      +'<div class="mini">Appliquée au champ Date de chaque source.</div>'
      +'<div class="ep-zt" style="margin-top:12px">Filtres globaux</div>'
      +(gf.conds||[]).map((x,i)=>'<div class="ep-cond"><select onchange="'+H('epSet','db.gf.conds.'+i+'.f',TV)+'">'+selO(CHG.map(k=>[k,CHGL[k]]),x.f)+'</select><select onchange="'+H('epSet','db.gf.conds.'+i+'.op',TV)+'">'+selO(['eq','ne','ct','in'].map(o=>[o,OPS[o]]),x.op)+'</select><input value="'+esc(x.v||'')+'" placeholder="'+(x.op==='in'?'v1; v2':'Valeur')+'" onchange="'+H('epSet','db.gf.conds.'+i+'.v',TV)+'"><button onclick="'+H('epDel','db.gf.conds',i)+'">✕</button></div>').join('')
      +xbtn('+ Ajouter un filtre global',H('epPush','db.gf.conds',{f:'site',op:'eq',v:''}),'s',1)
      +'<div class="mini" style="margin-top:6px">Chaque filtre s\'applique aux composants dont la source possède le champ.</div>'
      +'<div class="mini" style="margin-top:10px"><b>Interactions</b> : cliquer une barre, un secteur ou un point filtre les autres composants (filtre croisé) ; cliquer une valeur d\'un tableau croisé affiche les enregistrements d\'origine.</div>'; }
  return ''; }
function editeur(){ const c=X.ep.cur, own=!c.id||modifiable(X.epL.find(x=>x.id===c.id)), E=X.ep;
  const bar = '<div class="ep-bar">'+xbtn('＋ Nouveau',H('modal','ep-nouveau',''),'s',1)+xbtn('Enregistrer','epEnregistrer()',own?'p':'s',1)+xbtn('Enregistrer sous',H('modal','ep-sous',''),'s',1)
    +'<span class="ep-sep"></span><button class="b b-s b-sm" onclick="epAnnuler()"'+(E.hist.length?'':' disabled')+' title="Annuler la dernière modification">↶ Annuler</button><button class="b b-s b-sm" onclick="epRetablir()"'+(E.fut.length?'':' disabled')+' title="Rétablir">↷ Rétablir</button>'
    +xbtn('⟳ Actualiser','epActualiser()','s',1)+'<span class="ep-sep"></span>'+xbtn('Exporter',H('modal','ep-export',''),'s',1)+xbtn('Partager',H('modal','ep-partage',''),'s',1)+xbtn('Renommer',H('modal','ep-renommer','cur'),'s',1)
    +'<span style="margin-left:auto"></span>'+(E.dirty?'<span class="mini" style="color:var(--warn,#d97706)">● Modifications non enregistrées</span>':'<span class="mini">✓ Enregistré</span>')+xbtn('Fermer','epFermer()','s',1)+'</div>';
  return '<div class="ep-head"><div><span class="ep-ty">'+icoSvg(c.type)+'</span> <b style="font-size:17px">'+esc(c.nom)+'</b> '+xb(TYPES[c.type],'i')+(c.type!=='dash'?' <span class="mini">· '+esc((SRC[c.src]||{}).lb||'')+'</span>':'')
    +(c.desc?'<div class="mini">'+esc(c.desc)+'</div>':'')+(!own?'<div class="mini" style="color:var(--warn,#d97706)">État de '+esc(nomU(c.createur))+' : vos modifications s\'enregistrent en copie personnelle (« Enregistrer sous »).</div>':'')+'</div></div>'+bar
    +'<div class="ep-ed'+(c.type==='dash'?' dash':'')+'"><div class="ep-z1">'+zoneChamps(c)+'</div><div class="ep-z2">'+zoneConception(c)+'<div class="ep-z4"><div class="ep-zt">Aperçu</div>'+vueResultat(c,true)+'</div></div><div class="ep-z3">'+panConfig(c)+'</div></div>'; }

/* ══ 14. Styles ══ */
(function(){ if(document.getElementById('ep-css')) return; const s=document.createElement('style'); s.id='ep-css'; s.textContent=
  '.ep-ed{display:grid;grid-template-columns:240px minmax(0,1fr) 310px;gap:12px;margin-top:10px}.ep-ed.dash{grid-template-columns:220px minmax(0,1fr) 280px}'
 +'.ep-z1,.ep-z3{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:10px;max-height:calc(100vh - 230px);overflow:auto;font-size:13px}'
 +'.ep-z2{min-width:0}.ep-z4{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:10px;margin-top:8px}'
 +'.ep-zt{font-weight:700;font-size:12px;color:var(--ink-2,#374151);margin:4px 0 6px;display:flex;gap:6px;align-items:center;justify-content:space-between}.ep-zt select{font-size:12px;height:28px;padding:0 6px;width:auto}'
 +'.ep-cat{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#9ca3af;margin:10px 0 3px}'
 +'.ep-fd{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border:1px solid transparent;border-radius:6px;cursor:grab}.ep-fd:hover{background:#f3f6fb;border-color:#dbe3ef}.ep-fd.used span{font-weight:600;color:var(--accent,#2563eb)}'
 +'.ep-fd button,.ep-chip button,.ep-itb button,.ep-cond button,.ep-colc button{border:0;background:none;cursor:pointer;color:#6b7280;font-size:12px;padding:0 3px}.ep-fd button:hover,.ep-chip button:hover,.ep-itb button:hover{color:#111}'
 +'.ep-t{display:inline-block;min-width:28px;font-style:normal;font-size:9.5px;color:#6b7280;background:#f1f3f6;border-radius:4px;text-align:center;margin-right:6px;padding:0 2px}'
 +'.ep-drop{min-height:38px;border:1.5px dashed #c9d3e1;border-radius:8px;padding:6px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;background:#fbfcfe}.ep-ov{background:#e8f0fe!important;outline:2px dashed #2563eb}'
 +'.ep-chip{display:inline-flex;align-items:center;gap:4px;background:#eef3fb;border:1px solid #c9d6ea;border-radius:14px;padding:2px 6px 2px 10px;font-size:12px;cursor:grab}.ep-chip.off{opacity:.5;text-decoration:line-through}.ep-chip select{font-size:11px;height:22px;padding:0 4px;border-radius:6px;width:auto}'
 +'.ep-pzs{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ep-pz{min-width:0}'
 +'.ep-cond{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid #f1f3f6}.ep-cond select,.ep-cond input{height:30px;font-size:12px;padding:0 6px;max-width:100%;flex:1 1 90px;min-width:0}.ep-cond input[type=color]{flex:0 0 36px;padding:2px}'
 +'.ep-row{display:flex;gap:6px;align-items:center;justify-content:space-between;margin:4px 0}.ep-row select,.ep-row input{height:30px;font-size:12px;padding:0 6px;min-width:0;flex:1 1 auto}.ep-row>span{flex:none}'
 +'.ep-colc{border:1px solid #eef0f3;border-radius:8px;padding:6px;margin-bottom:6px}'
 +'.ep-ctabs{display:flex;flex-wrap:wrap;gap:2px;border-bottom:1px solid #e5e7eb;margin:-2px 0 10px}.ep-ctabs button{border:0;background:none;padding:6px 8px;font:inherit;font-size:12px;cursor:pointer;border-bottom:2px solid transparent}.ep-ctabs button.on{border-bottom-color:var(--accent,#2563eb);color:var(--accent,#2563eb);font-weight:600}'
 +'.ep-gks{display:flex;flex-wrap:wrap;gap:4px}.ep-gks button{border:1px solid #d6dce5;background:#fff;border-radius:6px;padding:4px 7px;font-size:11.5px;cursor:pointer}.ep-gks button.on{background:var(--accent,#2563eb);color:#fff;border-color:transparent}'
 +'.ep-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:8px 10px;margin-top:8px}.ep-sep{width:1px;height:22px;background:#e5e7eb;margin:0 2px}'
 +'.ep-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.ep-ty{display:inline-flex;flex:none;vertical-align:middle;width:22px;height:22px;align-items:center;justify-content:center;background:#eef3fb;border-radius:6px;color:var(--accent,#2563eb)}.ep-ty svg{width:14px;height:14px;display:block}'
 +'.ep-scroll{max-height:440px;overflow:auto}.ep-tbl{width:100%;border-collapse:collapse;font-size:12.5px}.ep-tbl th{position:sticky;top:0;background:#f5f6f8;text-align:left;font-weight:700;padding:6px 8px;border-bottom:1px solid #dfe3e8;white-space:nowrap}.ep-tbl th.r{text-align:right}'
 +'.ep-tbl th[draggable]{cursor:grab}.ep-tbl td{padding:5px 8px;border-bottom:1px solid #f0f2f5}.ep-tbl .r{text-align:right;white-space:nowrap}.ep-tbl tr.ep-g td{background:#d6e2f0;font-weight:600}.ep-tbl tr.ep-s td{background:#eef2f7;font-weight:600}.ep-tbl tr.ep-t td{background:#dfe6ef;font-weight:700}'
 +'.ep-tbl td.ep-dr{cursor:pointer}.ep-tbl td.ep-dr:hover{background:#e8f0fe;text-decoration:underline}'
 +'.ep-svg{width:100%;height:auto;overflow:visible}.ep-svg [onclick]:hover{opacity:.8}.ep-gt{font-weight:700;margin-bottom:4px}.ep-leg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:11.5px;color:#4b5563;margin:2px 0 6px}.ep-leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}'
 +'.ep-kpi{padding:6px 2px}.ep-kpi .v{font-size:24px;font-weight:800;color:var(--ink,#111827)}.ep-kpi .l{font-size:12px;color:#6b7280;margin-top:2px}.ep-prog{height:8px;background:#eef0f3;border-radius:6px;overflow:hidden;margin:6px 0}.ep-prog i{display:block;height:100%}'
 +'.ep-vide{padding:22px;text-align:center;color:#6b7280;font-size:13px;border:1px dashed #d6dce5;border-radius:8px}'
 +'.ep-dash{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:10px;min-height:120px;border-radius:10px}.ep-it{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:8px 10px;min-width:0}'
 +'.ep-it .ep-itc{max-height:360px;overflow:auto}.ep-it.haut .ep-itc{max-height:640px}.ep-ith{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;font-size:13px}.ep-ith[draggable]{cursor:grab}.ep-itb{white-space:nowrap}'
 +'.ep-crumb{display:flex;flex-wrap:wrap;gap:6px;align-items:center;background:#fff7e6;border:1px solid #f4d9a6;border-radius:8px;padding:6px 10px;margin:6px 0;font-size:12.5px}'
 +'.ep-star{border:0;background:none;font-size:18px;color:#d1d5db;cursor:pointer}.ep-star.on{color:#f59e0b}'
 +'.ep-types{display:grid;grid-template-columns:1fr;gap:8px}'
 +'.ep-type{position:relative;display:grid;grid-template-columns:36px minmax(0,1fr) 18px;gap:12px;align-items:center;border:1px solid #e5e7eb;border-radius:10px;padding:8px 12px;margin:0;cursor:pointer;background:#fff;transition:border-color .15s,background .15s,box-shadow .15s}'
 +'.ep-type:hover{border-color:#c9d6ea;background:#f8fafd}.ep-type input{position:absolute;opacity:0;width:0;height:0;margin:0;pointer-events:none}'
 +'.ep-ti{display:flex;width:36px;height:36px;align-items:center;justify-content:center;background:#eef3fb;border-radius:8px;color:var(--accent,#2563eb)}.ep-ti svg{width:20px;height:20px;display:block}'
 +'.ep-tx{display:flex;flex-direction:column;gap:1px;min-width:0}.ep-tx b{font-size:13.5px}'
 +'.ep-tr{width:16px;height:16px;box-sizing:border-box;border:2px solid #c3cbd8;border-radius:50%;justify-self:end}'
 +'.ep-type input:checked ~ .ep-tr{border-color:var(--accent,#2563eb);background:radial-gradient(circle,var(--accent,#2563eb) 0 3px,transparent 3.5px)}'
 +'.ep-type input:checked ~ .ep-ti{background:var(--accent,#2563eb);color:#fff}'
 +'.ep-type:has(input:checked){border-color:var(--accent,#2563eb);background:#f3f7ff;box-shadow:0 0 0 1px var(--accent,#2563eb) inset}'
 +'.ep-type input:focus-visible ~ .ep-tr{outline:2px solid var(--accent,#2563eb);outline-offset:2px}'
 +'.ep-tl,.ep-fl{display:inline-flex;align-items:center;gap:8px}.ep-fl{min-width:0}'
 +'.ep-chk{display:flex;flex-direction:column;gap:6px;max-height:170px;overflow:auto}.ep-exps{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ep-exp{display:flex;flex-direction:column;align-items:flex-start;gap:3px;border:1px solid #e5e7eb;background:#fff;border-radius:10px;padding:10px;cursor:pointer;text-align:left}.ep-exp:hover{border-color:var(--accent,#2563eb)}'
 +'@media(max-width:1200px){.ep-ed,.ep-ed.dash{grid-template-columns:1fr}.ep-z1,.ep-z3{max-height:none}}'
 +'@media print{.ep-dash{display:block}.ep-it{break-inside:avoid;margin-bottom:10px}.ep-scroll,.ep-it .ep-itc{max-height:none;overflow:visible}}';
  document.head.appendChild(s); })();

/* ══ 15. Écran, menu ══ */
xscr(RT,'États personnalisés',['Pilotage','États personnalisés'],'RAPPORTS_CONSULTATION',()=>X.ep.vue==='edit'&&X.ep.cur?editeur():liste(),
  {sub:'Tableaux, tableaux croisés dynamiques, graphiques et tableaux de bord construits à partir des données de l\'application',
   acts:()=>X.ep.vue==='edit'?'':xbtn('Nouvel état',H('modal','ep-nouveau',''),'p')});
(function(){ const n=(typeof NAV!=='undefined'?NAV:[]).find(x=>x.id==='pilotage'); if(n && !n.sub.some(s=>s[1]===RT)){ const i=n.sub.findIndex(s=>s[1]==='/pilotage/rapports'); n.sub.splice(i>=0?i+1:n.sub.length,0,['États personnalisés',RT]); } })();
/* contrôle depuis la console / tests */
W.EP = {SRC:SRC, matrice:matrice, matPivot:matPivot, matTable:matTable, matChart:matChart, donnees:donnees, filtrer:filtrer, periode:periode, agg:agg, test:test};
})();
