/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — EXTENSIONS « FONCTIONNALITÉS COMPLÉMENTAIRES »
   Socle : état X, aides de rendu, menus ajoutés, données de démonstration.
   Chargé après modals.js et avant app.js. N'altère aucun écran existant
   sauf ceux qui n'étaient que des pages d'attente (patron) ou que le
   document « Softshop – Fonctionnalités complémentaires » complète.
   ══════════════════════════════════════════════════════════════════ */

const X = {tab:{}};
const xt = k => X.tab[k]||0;
const xtabs = (k,labels) => '<div class="tabsl">'+labels.map((l,i)=>
  '<button class="tabl'+(xt(k)===i?' on':'')+'" onclick="X.tab[\''+k+'\']='+i+';render()">'+l+'</button>').join('')+'</div>';

/* Tableau : un en-tête commençant par « > » aligne la colonne à droite (chiffres),
   par « # » la passe en police mono. */
function xtable(heads, rows, foot){
  const cl = heads.map(h=>h[0]==='>'?'n':h[0]==='#'?'mono':'');
  return '<div class="tw"><table><thead><tr>'+heads.map(h=>'<th'+(h[0]==='>'?' class="r"':'')+'>'+esc(h.replace(/^[>#]/,''))+'</th>').join('')
    +'</tr></thead><tbody>'
    +(rows.length?rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+(cl[i]?' class="'+cl[i]+'"':'')+'>'+c+'</td>').join('')+'</tr>').join('')
      :'<tr><td colspan="'+heads.length+'" style="text-align:center;color:var(--ink-3);padding:26px">Aucune ligne</td></tr>')
    +'</tbody></table>'+(foot?'<div class="tfoot">'+foot+'</div>':'')+'</div>';
}
const xb = (t,k) => '<span class="bg bg-'+(k||'n')+'">'+esc(t)+'</span>';       // n i w o d
/* Choix d'une option en cartes, au lieu d'une liste déroulante (fenêtres « Nouveau ») : une ligne par option
   (icône, libellé et rôle, code, case ronde) ; colonnes alignées d'une ligne à l'autre ; la ligne choisie est surlignée
   (bordure, fond et pastille marine, coche). opts : [{v, l, d, ic, c}] (rôle d, icône ic : tracé SVG 24×24, code c facultatifs) ;
   chg : code exécuté au changement (this.value = option choisie). Valeur lue par xchoixVal(nom). */
const XCHOIX_IC = '<circle cx="12" cy="12" r="3"/>';
const XCHOIX_CSS = '.tdoc-g{display:flex;flex-direction:column;gap:8px;margin-top:6px}'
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
  +'.tdoc:has(input:focus-visible){outline:2px solid var(--navy-700,#2E427B);outline-offset:2px}';
function xchoix(nom, opts, sel, chg){
  if(!document.getElementById('xchoix-css')){ const st=document.createElement('style'); st.id='xchoix-css'; st.textContent=XCHOIX_CSS; document.head.appendChild(st); }
  return '<div class="tdoc-g" role="radiogroup">'+opts.map(o=>'<label class="tdoc"><input type="radio" name="'+nom+'" value="'+esc(o.v)+'"'+(String(o.v)===String(sel)?' checked':'')+(chg?' onchange="'+chg+'"':'')+'>'
      +'<span class="tdoc-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(o.ic||XCHOIX_IC)+'</svg></span>'
      +'<span class="tdoc-t"><b>'+esc(o.l)+'</b>'+(o.d?'<small>'+esc(o.d)+'</small>':'')+'</span>'+(o.c?'<span class="tdoc-c">'+esc(o.c)+'</span>':'')
      +'<span class="tdoc-o"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg></span></label>').join('')
    +'</div>'; }
const xchoixVal = nom => { const e=document.querySelector('input[name="'+nom+'"]:checked'); return e?e.value:''; };
const xnote = (t,k) => '<div class="note note-'+(k||'i')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg><div>'+t+'</div></div>';
const xkpi = (l,v,u,sub) => '<div class="card c3 kpi"><div class="l">'+l+'</div><div class="v">'+v+(u?' <span class="u">'+u+'</span>':'')+'</div>'+(sub?'<div class="cmp">'+sub+'</div>':'')+'</div>';
const xcard = (t,body,cls,right) => '<div class="card '+(cls||'c12')+'"><div class="ch"><h3>'+t+'</h3>'+(right||'')+'</div>'+body+'</div>';
const xgrid = h => '<div class="grid">'+h+'</div>';
const xbtn = (l,fn,k,sm) => '<button class="b b-'+(k||'s')+(sm?' b-sm':'')+'" onclick="'+fn+'">'+l+'</button>';
const xsel = (opts,val,fn,w) => '<select onchange="'+fn+'" style="'+(w?'width:'+w:'')+'">'+opts.map(o=>{const v=Array.isArray(o)?o[0]:o,l=Array.isArray(o)?o[1]:o;return '<option value="'+esc(v)+'"'+(String(v)===String(val)?' selected':'')+'>'+esc(l)+'</option>';}).join('')+'</select>';
const xchk = (on,fn,l) => '<label class="perm"><input type="checkbox"'+(on?' checked':'')+' onchange="'+fn+'"> <span>'+l+'</span></label>';
const xjauge = (v,max,unit) => { const p=Math.min(100,v/max*100), bad=v>max;
  return '<div style="min-width:130px"><div style="font-size:11.5px;display:flex;justify-content:space-between"><span class="mini" style="'+(bad?'color:var(--danger)':'')+'">'+FQ(v)+' / '+FQ(max)+' '+unit+'</span></div>'
   +'<div class="bar"><i style="width:'+p.toFixed(0)+'%;background:'+(bad?'var(--danger)':p>85?'var(--warn)':'var(--accent)')+'"></i></div></div>'; };
/* Écran simple : n'a qu'à fournir titre, chemin, permission et rendu. */
function xscr(route, t, bc, perm, r, o){
  o=o||{};
  SCR[route] = {t:t, perm:perm, bc:bc, sub:o.sub?()=>o.sub:null, acts:o.acts||null,
    r(){ if(S.state==='loading') return skeleton(8); if(S.state==='error') return errState('Impossible de charger « '+t+' »');
         return r(); }};
  if(!SCR[route].sub) delete SCR[route].sub;
  if(!SCR[route].acts) delete SCR[route].acts;
}
/* Fenêtre simple : xmodal('clé', arg=>({s:'m',t:'Titre',b:'…',f:'…'})). */
function xmodal(k,fn){ MODALS[k]=fn; }
const xpied = (ok,fn,lib) => '<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp"><button class="b b-p" onclick="'+fn+'">'+(lib||'Valider')+'</button></div>';
const xnum = (v) => { const n=NUM(v); return isNaN(n)?0:n; };
const xfin = (m) => { closeModal(); render(); if(m) toast(m[0],m[1]||'',m[2]||'ok'); };
const aujourdhui = DATE_SYS.fr;   /* date du PC : js/date-systeme.js */

/* ── Menus ajoutés ─────────────────────────────────────────────────── */
IC.prod = '<path d="M3 21V9l6 4V9l6 4V5h6v16z"/><path d="M7 17h2M12 17h2M17 17h2"/>';
IC.logi = '<rect x="1.5" y="7" width="13" height="9" rx="1"/><path d="M14.5 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>';
document.documentElement.style.setProperty('--d-prod','#AEB091');
document.documentElement.style.setProperty('--d-logi','#A9BDEE');
(function(){
  const at = id => NAV.findIndex(n=>n.id===id);
  NAV.splice(at('achats'),0,{id:'prod',lb:'Production',ic:'prod',dc:'--d-prod',r:'/production/ordres',perm:'STOCK_GESTION',sub:[
    ['Nomenclatures','/production/nomenclatures'],['Ordres de fabrication','/production/ordres'],['Bons de fabrication','/production/bons']]});
  NAV.splice(at('stocks'),0,{id:'logi',lb:'Logistique',ic:'logi',dc:'--d-logi',r:'/logistique/dispatch',perm:'STOCK_CONSULTATION',sub:[
    ['Picking et départ camion','/logistique/picking'],['Suivi des livraisons','/logistique/livraisons'],
    ['Encaissements livreurs','/logistique/encaissements'],['Recouvrement','/logistique/recouvrement'],
    ['Véhicules','/logistique/vehicules'],['Collaborateurs','/logistique/collaborateurs']]});
  const add=(id,items)=>NAV[at(id)].sub.push(...items);
  add('achats',[['Réception sur commande','/achats/reception-bc']]);
  add('ventes',[['Reliquats','/ventes/reliquats'],['Multi-échéances','/ventes/echeances'],['Fidélité client','/ventes/fidelite'],
    ['Commissions','/ventes/commissions'],
    ['Commande mobile','/ventes/commande-mobile'],['Portail client et vente en ligne','/ventes/portail']]);
  /* Devises et cours : un seul écran dans Comptabilité (référentiel, devise de tenue, cours, écarts de change) */
  NAV[at('compta')].sub.forEach(s=>{ if(s[1]==='/comptabilite/devises') s[0]='Devises et cours'; });
  add('stocks',[['Stock disponible','/stocks/disponible'],['Réservations','/stocks/reservations'],
    ['Historique des mouvements','/stocks/historique'],['Inventaire à date','/stocks/inventaire-date']]);
  add('pilotage',[['Encaissements par canal','/pilotage/canaux']]);
  add('param',[['Droits par dépôt','/parametrage/droits-depots'],['Libellés multilingues','/parametrage/langues'],
    ['Codes-barres prix/poids','/parametrage/codes-barres'],['QR codes','/parametrage/qr-codes'],
    ['Modèles de mise en page','/parametrage/modeles'],['Mobile Money','/parametrage/mobile-money'],['Alertes et notifications','/parametrage/notifications']]);
})();

/* Paramétrage : la liste à plat est trop longue, les entrées sont regroupées en sous-menus.
   Sous-menu = [libellé, routes, icône]. Appliqué par ext-menus.js, une fois que tous les fichiers ont ajouté leurs entrées
   (Collaborateurs et Services sont ajoutés après ce fichier). Une entrée absente de ces groupes reste une entrée simple, après eux. */
const PARAM_GROUPES = [
  ['Organisation', ['/parametrage/societe','/parametrage/sites','/parametrage/depots','/parametrage/caisses'], 'orga'],
  ['Utilisateurs et accès', ['/parametrage/utilisateurs','/parametrage/collaborateurs','/parametrage/services',
                             '/parametrage/profils','/parametrage/droits-depots'], 'collab'],
  ['Règles de gestion', ['/parametrage/modes-paiement','/parametrage/mobile-money','/parametrage/numerotation','/parametrage/validite','/parametrage/langues'], 'regles'],
  ['Étiquettes et impression', ['/parametrage/codes-barres','/parametrage/qr-codes','/parametrage/modeles'], 'etiq'],
  ['Système et données', ['/parametrage/imports','/parametrage/audit','/parametrage/licence','/parametrage/modules',
                          '/parametrage/notifications','/parametrage/base-donnees'], 'systeme']
];

/* Alertes ajoutées (§7). */
DB.alertes.push(
  {l:2,t:'Date de péremption proche',m:'Lot SAUC-0826 · Saucisson sec 500 g · péremption 28/08/2026 (14 j)',a:'il y a 3 h',r:'/stocks/disponible',u:1},
  {l:2,t:'Échéance échue',m:'Échéance 2/3 · FV-2026-000141 · 1 272 000 Ar · échue depuis 6 jours',a:'il y a 5 h',r:'/ventes/echeances',u:1},
  {l:3,t:'Logistique : anomalie de livraison',m:'BLV-2026-000322 · 2 cartons endommagés · SUPERETTE IVANDRY',a:'hier 16:40',r:'/logistique/livraisons',u:1},
  {l:1,t:'Réappro : proposition à valider',m:'Propositions de transfert interne et de bon de commande',a:'hier 06:00',r:'/stocks/seuils',u:0});

/* ── Données de démonstration communes ─────────────────────────────── */
DB.depots = [
  {c:'DEP-VENTE',  n:'Magasin de vente', site:'Analakely', type:'Rayon'},
  {c:'DEP-RESERVE',n:'Réserve centrale',  site:'Analakely', type:'Réserve'},
  {c:'DEP-QUAR',   n:'Quarantaine',       site:'Analakely', type:'Quarantaine'},
  {c:'DEP-IVATO',  n:'Dépôt Ivato',       site:'Ivato',     type:'Réserve'}
];
/* Stock par article et dépôt : réel (re), entrées attendues (en), sorties prévues (so), réservé (rs). */
DB.stkDep = {
  'ART-00412':{'DEP-VENTE':{re:42,en:0,so:6,rs:10},'DEP-RESERVE':{re:180,en:100,so:20,rs:30},'DEP-IVATO':{re:25,en:0,so:0,rs:0}},
  'ART-00087':{'DEP-VENTE':{re:8,en:0,so:2,rs:4},'DEP-RESERVE':{re:60,en:0,so:0,rs:12},'DEP-IVATO':{re:5,en:0,so:0,rs:0}},
  'ART-01230':{'DEP-VENTE':{re:340,en:0,so:20,rs:0},'DEP-RESERVE':{re:600,en:0,so:0,rs:50},'DEP-IVATO':{re:90,en:0,so:0,rs:0}},
  'ART-00551':{'DEP-VENTE':{re:0,en:0,so:0,rs:0},'DEP-RESERVE':{re:150,en:200,so:0,rs:40},'DEP-IVATO':{re:0,en:0,so:0,rs:0}},
  'ART-00920':{'DEP-VENTE':{re:76,en:0,so:5,rs:6},'DEP-RESERVE':{re:40,en:0,so:0,rs:0},'DEP-QUAR':{re:12,en:0,so:0,rs:0}},
  'ART-01455':{'DEP-VENTE':{re:512,en:0,so:60,rs:0},'DEP-RESERVE':{re:1500,en:600,so:0,rs:200},'DEP-IVATO':{re:240,en:0,so:0,rs:0}},
  'ART-00733':{'DEP-VENTE':{re:-4,en:48,so:0,rs:0},'DEP-RESERVE':{re:96,en:0,so:0,rs:24}},
  'ART-02001':{'DEP-VENTE':{re:180,en:0,so:0,rs:0},'DEP-RESERVE':{re:400,en:0,so:0,rs:0}},
  'ART-02110':{'DEP-VENTE':{re:1240,en:0,so:0,rs:0},'DEP-RESERVE':{re:3000,en:0,so:0,rs:0}},
  'ART-00300':{'DEP-VENTE':{re:64,en:0,so:0,rs:0},'DEP-RESERVE':{re:80,en:0,so:0,rs:0}},
  'ART-01780':{'DEP-VENTE':{re:96,en:0,so:0,rs:0},'DEP-RESERVE':{re:220,en:0,so:0,rs:0}}
};
/* Données ajoutées par ext-donnees.js : articles et clients propres aux écrans d'extension (les listes d'origine ne changent pas). */
X.artPlus = []; X.clPlus = [];
const ARTS = () => DB.articles.concat(X.artPlus);
const artDe = r => ARTS().find(a=>a.r===r)||{r:r,d:r,cmup:0,pv:0,u:'U',c:''};
const CLIENTS = () => DB.tiers.filter(t=>t.t==='C').concat(X.clPlus);
