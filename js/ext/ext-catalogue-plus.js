/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — CATALOGUE COMPLÉMENTAIRE
   Gammes, Unités, Promotions — remplace les stubs patrons.js.
   ══════════════════════════════════════════════════════════════════ */

/* ─── Colonne Actions standard du Catalogue : Voir · Modifier · Supprimer ───
   o.voir / o.modif / o.suppr : appels onclick ; o.perm : permission de gestion
   (CATALOGUE_GESTION par défaut) ; o.bloque : raison qui interdit la suppression
   (corbeille grisée, le clic explique pourquoi) ; o.extra : boutons spécifiques
   placés avant la corbeille. Sans la permission, seul « Voir » est proposé. */
window.catActions = function(o){
  var g = can(o.perm||'CATALOGUE_GESTION');
  var suppr = o.bloque
    ? '<button class="ra ra-del ra-off" title="Suppression impossible : '+esc(o.bloque)+'" aria-label="Supprimer (impossible)" aria-disabled="true"'
      +' onclick="event.stopPropagation();toast(\'Suppression impossible\',\''+esc(o.bloque).replace(/'/g,'\\\'')+'\',\'warn\')">'+raSvg('trash')+'</button>'
    : raBtn('trash','Supprimer','event.stopPropagation();'+o.suppr);
  return raBtn('eye','Voir','event.stopPropagation();'+o.voir)
    +(g && o.modif ? raBtn('edit','Modifier','event.stopPropagation();'+o.modif) : '')
    +(g && o.extra ? o.extra : '')
    +(g && (o.suppr || o.bloque) ? suppr : '');
};
/* Consultation : les champs d'une fiche passent en lecture seule.
   boutons = true : les boutons du contenu (ajout de ligne, retrait…) aussi, sauf les onglets (.tabl). */
window.catLecture = function(html, boutons){
  html = html.replace(/<(input|select|textarea)\b/g,'<$1 disabled');
  return boutons ? html.replace(/<button\b(?![^>]*class="tabl)/g,'<button disabled') : html;
};
/* Suppression confirmée d'un élément de liste, réversible depuis le message */
window.catSupprimer = function(liste, i, quoi, libelle){
  var x = liste[i]; if(!x) return;
  if(!confirm('Supprimer '+quoi+' « '+libelle+' » ?')) return;
  liste.splice(i,1);
  var nom = quoi.replace(/^(la |le |l')/,'');   /* « la catégorie » → « Catégorie » */
  toast('Suppression effectuée', nom.charAt(0).toUpperCase()+nom.slice(1)+' « '+libelle+' »', 'ok', function(){ liste.splice(i,0,x); render(); });
  render();
};
/* Pied de fiche en consultation : Fermer + passer en modification */
window.catPiedLecture = function(fermer, modifier, perm){
  return '<button class="b b-s" onclick="'+fermer+'">Fermer</button>'
    +(can(perm||'CATALOGUE_GESTION') ? '<button class="b b-p" onclick="'+modifier+'">Modifier</button>' : '');
};

/* ─── Données démo ──────────────────────────────────────────────── */
const CAT_GAMMES = [
  {id:'GAM-001', lib:'Riz et céréales',    fam:'Alimentaire', arts:4, actif:true,  desc:'Toutes les références de riz, farine, maïs'},
  {id:'GAM-002', lib:'Huiles et matières grasses', fam:'Alimentaire', arts:3, actif:true, desc:'Huiles végétales, beurre, margarine'},
  {id:'GAM-003', lib:'Boissons',           fam:'Alimentaire', arts:5, actif:true,  desc:'Eau, jus, sodas, boissons chaudes'},
  {id:'GAM-004', lib:'Hygiène & beauté',   fam:'Non-alimentaire', arts:6, actif:true, desc:'Savons, shampooings, cosmétiques'},
  {id:'GAM-005', lib:'Fournitures scolaires', fam:'Non-alimentaire', arts:4, actif:true, desc:'Cahiers, stylos, cartables'},
  {id:'GAM-006', lib:'Textile',            fam:'Non-alimentaire', arts:2, actif:false, desc:'Vêtements et accessoires'},
  {id:'GAM-007', lib:'Produits laitiers',  fam:'Alimentaire', arts:3, actif:true,  desc:'Lait, fromage, yaourts'},
];

const CAT_UNITES = [
  {id:'U-KG',  lib:'Kilogramme', abreg:'kg',   type:'Poids',   enum:[]},
  {id:'U-L',   lib:'Litre',      abreg:'L',    type:'Volume',  enum:[]},
  {id:'U-PC',  lib:'Pièce',      abreg:'pce',  type:'Unité',   enum:[]},
  {id:'U-BT',  lib:'Bouteille',  abreg:'bt',   type:'Conditionnement', enum:[
    {id:'U-BT-6',  lib:'Bouteille de 6',  qte:6},
    {id:'U-BT-12', lib:'Bouteille de 12', qte:12},
    {id:'U-BT-24', lib:'Bouteille de 24', qte:24}
  ]},
  {id:'U-SAC', lib:'Sac',        abreg:'sac',  type:'Conditionnement', enum:[
    {id:'U-SAC-5',  lib:'Sac 5 kg',  qte:5},
    {id:'U-SAC-25', lib:'Sac 25 kg', qte:25}
  ]},
  {id:'U-BX',  lib:'Boîte',      abreg:'bte',  type:'Conditionnement', enum:[
    {id:'U-BX-6',  lib:'Boîte de 6',  qte:6},
    {id:'U-BX-12', lib:'Boîte de 12', qte:12},
    {id:'U-BX-24', lib:'Boîte de 24', qte:24},
    {id:'U-BX-48', lib:'Boîte de 48', qte:48}
  ]},
  {id:'U-CAR', lib:'Carton',     abreg:'ctn',  type:'Conditionnement', enum:[
    {id:'U-CAR-6',  lib:'Carton de 6',  qte:6},
    {id:'U-CAR-12', lib:'Carton de 12', qte:12},
    {id:'U-CAR-24', lib:'Carton de 24', qte:24}
  ]},
  {id:'U-M',   lib:'Mètre',      abreg:'m',    type:'Longueur', enum:[]},
];


/* ─── CATÉGORIES (/catalogue/categories) ─────────────────────────── */
/* parent : identifiant de la catégorie mère (null = catégorie principale) ;
   arts : articles rattachés directement à la catégorie (sans ses sous-catégories) */
var CAT_CATEGORIES = [
  {id:'CAT-001', lib:'Épicerie',         desc:'Produits alimentaires courants',         actif:true,  arts:0,  parent:null},
  {id:'CAT-008', lib:'Riz et céréales',   desc:'Riz, farines, maïs',                    actif:true,  arts:0,  parent:'CAT-001'},
  {id:'CAT-011', lib:'Riz',               desc:'Riz blanc, riz parfumé',                actif:true,  arts:4,  parent:'CAT-008'},
  {id:'CAT-012', lib:'Farines',           desc:'Farine de blé, de maïs',                actif:true,  arts:3,  parent:'CAT-008'},
  {id:'CAT-009', lib:'Huiles et condiments', desc:'Huiles végétales, sel, sucre',       actif:true,  arts:5,  parent:'CAT-001'},
  {id:'CAT-002', lib:'Boissons',          desc:'Eaux, jus, sodas, boissons chaudes',    actif:true,  arts:0,  parent:null},
  {id:'CAT-010', lib:'Eaux et jus',       desc:'Eaux minérales, jus de fruits',         actif:true,  arts:5,  parent:'CAT-002'},
  {id:'CAT-013', lib:'Boissons chaudes',  desc:'Café, thé, chocolat',                   actif:true,  arts:3,  parent:'CAT-002'},
  {id:'CAT-003', lib:'Produits laitiers', desc:'Lait, fromages, yaourts',               actif:true,  arts:5,  parent:null},
  {id:'CAT-004', lib:'Hygiène & beauté',  desc:'Savons, shampoings, cosmétiques',       actif:true,  arts:9,  parent:null},
  {id:'CAT-005', lib:'Fournitures',       desc:'Articles de bureau, scolaires',         actif:true,  arts:4,  parent:null},
  {id:'CAT-006', lib:'Textile',           desc:'Vêtements et accessoires de mode',      actif:false, arts:2,  parent:null},
  {id:'CAT-007', lib:'Informatique',      desc:'Matériel et accessoires informatiques', actif:true,  arts:0,  parent:null},
];
/* Arborescence propre à chaque société : Catégorie › Sous-catégorie › … › Article,
   de 1 niveau (pas de sous-catégorie) à CATG_NIV_MAX niveaux */
const CATG_NIV_MAX = 5;
var CATG_PARAM = {niveaux:3};
const CATG_S = {q:'', actif:'', sel:[]};   /* sel : chemin sélectionné, un identifiant par colonne */
var CATG_MODAL = {open:false, mode:'new', idx:-1, parent:''};
window.catgGet      = function(id){ return CAT_CATEGORIES.find(function(c){ return c.id===id; }); };
window.catgEnfants  = function(id){ return CAT_CATEGORIES.filter(function(c){ return (c.parent||null)===id; }); };
window.catgNiveau   = function(c){ var n=1, p=c; while(p && p.parent && (p=catgGet(p.parent))) n++; return n; };
/* profondeur de la branche sous c (1 = sans sous-catégorie) */
window.catgHauteur  = function(c){ return 1 + catgEnfants(c.id).reduce(function(m,e){ return Math.max(m, catgHauteur(e)); }, 0); };
window.catgArtsCumul = function(c){ return c.arts + catgEnfants(c.id).reduce(function(a,e){ return a+catgArtsCumul(e); }, 0); };
window.catgChemin   = function(c){ var t=[], p=c.parent && catgGet(c.parent); while(p){ t.unshift(p.lib); p = p.parent && catgGet(p.parent); } return t.join(' › '); };
window.catgDescendant = function(c, anc){ var p=c.parent && catgGet(c.parent); while(p){ if(p.id===anc) return true; p = p.parent && catgGet(p.parent); } return false; };
/* parcours en profondeur : chaque catégorie suivie de ses sous-catégories */
window.catgArbre = function(){ var r=[]; (function f(pid){ catgEnfants(pid).forEach(function(c){ r.push(c); f(c.id); }); })(null); return r; };
/* sélection d'une catégorie : sa colonne et les colonnes de ses parents restent ouvertes */
window.catgSel = function(id){
  var t=[], c=catgGet(id);
  while(c){ t.unshift(c.id); c = c.parent && catgGet(c.parent); }
  CATG_S.sel = t; CATG_S.q = ''; CATG_S.actif = ''; render();
};
/* niveau créé sous le dernier niveau de la société : l'arborescence s'étend (jusqu'à CATG_NIV_MAX) */
window.catgEtendre = function(n){
  if(n <= CATG_PARAM.niveaux) return;
  CATG_PARAM.niveaux = n;
  toast('Arborescence','Étendue à '+n+' niveaux pour '+(DB.societe||'la société'),'ok');
};
/* choix de la catégorie parente dans l'arbre de la fiche, sans re-rendu (garde la saisie) */
window.catgChoixParent = function(el, id){
  document.getElementById('catg-modal-parent').value = id;
  Array.prototype.forEach.call(el.parentNode.children, function(r){ r.style.background=''; r.style.boxShadow=''; r.setAttribute('aria-selected','false'); });
  el.style.background = 'var(--accent-soft)'; el.style.boxShadow = 'inset 4px 0 0 var(--primary)'; el.setAttribute('aria-selected','true');
  var n = document.getElementById('catg-modal-niv'); if(n) n.textContent = el.getAttribute('data-niv');
};
window.catgOpenAjout = function(parent){ CATG_MODAL.open=true; CATG_MODAL.mode='new'; CATG_MODAL.idx=-1; CATG_MODAL.parent=parent||''; render(); };
window.catgNiveaux = function(v){
  v = parseInt(v,10);
  var util = CAT_CATEGORIES.reduce(function(m,c){ return Math.max(m, catgNiveau(c)); }, 1);
  if(v < util){ toast('Arborescence','Des sous-catégories existent jusqu\'au niveau '+util+' : réduisez-les avant de passer à '+v+' niveau(x)','warn'); render(); return; }
  CATG_PARAM.niveaux = v;
  toast('Arborescence','Catégories sur '+v+' niveau(x) pour '+(DB.societe||'la société'),'ok');
  render();
};
window.catgOpenNew  = function(){ catgOpenAjout(''); };
window.catgOpenSous = function(i){ var c=CAT_CATEGORIES[i]; if(c) catgOpenAjout(c.id); };
window.catgOpenEdit = function(i){ CATG_MODAL.open=true; CATG_MODAL.mode='edit'; CATG_MODAL.idx=i; render(); };
window.catgOpenView = function(i){ CATG_MODAL.open=true; CATG_MODAL.mode='view'; CATG_MODAL.idx=i; render(); };
window.catgDelete = function(i){ var c=CAT_CATEGORIES[i]; if(c) catSupprimer(CAT_CATEGORIES, i, c.parent?'la sous-catégorie':'la catégorie', c.lib); };
window.catgCloseModal = function(){ CATG_MODAL.open=false; render(); };
window.catgSave = function(){
  var id    = document.getElementById('catg-modal-id')    ? document.getElementById('catg-modal-id').value.trim()    : '';
  var lib   = document.getElementById('catg-modal-lib')   ? document.getElementById('catg-modal-lib').value.trim()   : '';
  var desc  = document.getElementById('catg-modal-desc')  ? document.getElementById('catg-modal-desc').value.trim()  : '';
  var actif = document.getElementById('catg-modal-actif') ? document.getElementById('catg-modal-actif').checked : true;
  var parent = document.getElementById('catg-modal-parent') ? document.getElementById('catg-modal-parent').value || null : null;
  if(!lib){ toast('Erreur','Le libellé est obligatoire'); return; }
  var pc = parent ? catgGet(parent) : null;
  if(CATG_MODAL.mode === 'new'){
    if(!id){ toast('Erreur','L\'identifiant est obligatoire'); return; }
    if(CAT_CATEGORIES.some(function(c){ return c.id===id; })){ toast('Erreur','Cet identifiant existe déjà'); return; }
    if(pc && catgNiveau(pc) >= CATG_NIV_MAX){ toast('Erreur','Niveau maximum atteint ('+CATG_NIV_MAX+')'); return; }
    catgEtendre(pc ? catgNiveau(pc)+1 : 1);
    CAT_CATEGORIES.push({id:id, lib:lib, desc:desc, actif:actif, arts:0, parent:parent});
    toast('Nouvelle catégorie',(pc?'Sous-catégorie "'+lib+'" ajoutée dans "'+pc.lib+'"':'Catégorie "'+lib+'" ajoutée'));
  } else {
    var c = CAT_CATEGORIES[CATG_MODAL.idx];
    if(pc && (pc.id===c.id || catgDescendant(pc, c.id))){ toast('Erreur','Une catégorie ne peut pas être rangée dans sa propre branche'); return; }
    if((pc ? catgNiveau(pc) : 0) + catgHauteur(c) > CATG_NIV_MAX){ toast('Erreur','Ce déplacement dépasse les '+CATG_NIV_MAX+' niveaux de l\'arborescence'); return; }
    catgEtendre((pc ? catgNiveau(pc) : 0) + catgHauteur(c));
    c.lib=lib; c.desc=desc; c.actif=actif; c.parent=parent;
    toast('Modification','Catégorie "'+lib+'" mise à jour');
  }
  CATG_MODAL.open = false;
  catgSel(CATG_MODAL.mode==='new' ? id : c.id);
};
xscr('/catalogue/categories', 'Catégories', ['Catalogue', 'Catégories'], 'CATALOGUE_CONSULTATION', function(){
  /* sans filtre : une colonne par niveau ; avec filtre : résultats à plat, chemin rappelé */
  var filtre = !!(CATG_S.q || CATG_S.actif);
  var L = catgArbre();
  /* chemin sélectionné : s'arrête à la première catégorie disparue (suppression) */
  var sel = []; CATG_S.sel.every(function(id){ var c=catgGet(id); if(c && (c.parent||null)===(sel.length?sel[sel.length-1].id:null)){ sel.push(c); return true; } return false; });
  CATG_S.sel = sel.map(function(c){ return c.id; });
  if(CATG_S.q) L = L.filter(function(c){ return c.lib.toLowerCase().includes(CATG_S.q.toLowerCase()) || c.id.toLowerCase().includes(CATG_S.q.toLowerCase()); });
  if(CATG_S.actif==='oui') L = L.filter(function(c){ return c.actif; });
  if(CATG_S.actif==='non') L = L.filter(function(c){ return !c.actif; });
  var modal = '';
  if(typeof CATG_MODAL !== 'undefined' && CATG_MODAL.open){
    var isView = CATG_MODAL.mode==='view';
    var isEdit = CATG_MODAL.mode==='edit' || isView;
    var cur = isEdit ? CAT_CATEGORIES[CATG_MODAL.idx] : null;
    var par = cur ? (cur.parent||'') : CATG_MODAL.parent;
    /* parent possible : niveau libre sous lui (CATG_NIV_MAX), hors de la branche de la catégorie modifiée */
    var possible = function(p){
      if(cur && (p.id===cur.id || catgDescendant(p, cur.id))) return false;
      return catgNiveau(p) + (cur ? catgHauteur(cur) : 1) <= CATG_NIV_MAX;
    };
    var ligneArbre = function(id, niv, html, ok, extra){
      var on = par===id;
      return '<div role="option" aria-selected="'+on+'" data-niv="'+niv+'"'
        +(ok && !isView ? ' onclick="catgChoixParent(this,\''+id+'\')" style="cursor:pointer;' : ' style="cursor:default;opacity:'+(ok?1:.45)+';')
        +'padding:6px 10px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:8px;'
        +(on?'background:var(--accent-soft);box-shadow:inset 4px 0 0 var(--primary)':'')+'">'+html+(extra||'')+'</div>';
    };
    var arbreHtml = ligneArbre('', 1, '<i style="color:var(--ink-3)">Aucune (catégorie principale)</i>', true)
      +catgArbre().map(function(p){
        var n = catgNiveau(p);
        return ligneArbre(p.id, n+1,
          '<span style="padding-left:'+((n-1)*18)+'px;color:var(--ink-3)">'+(n>1?'↳':'')+'</span>'
          +'<b style="font-size:12.5px">'+esc(p.lib)+'</b>'
          +'<span class="mono" style="font-size:10.5px;color:var(--ink-3)">'+esc(p.id)+'</span>',
          possible(p),
          '<span style="margin-left:auto;font-size:10.5px;color:var(--ink-3)">Niv. '+n+(p.actif?'':' · Inactive')+'</span>');
      }).join('');
    var nivPar = par ? catgNiveau(catgGet(par))+1 : 1;
    modal = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
      +'<div class="card" style="width:560px;max-width:95vw;max-height:95vh;overflow-y:auto;padding:0">'
        +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
          +'<b style="font-size:15px">'+(isView?'Catégorie '+esc(cur.id):isEdit?'Modifier la catégorie':par?'Nouvelle sous-catégorie':'Nouvelle catégorie')+'</b>'
          +'<button onclick="catgCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
        +'</div>'
        +'<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
          +(isEdit ? '' :
            '<div>'
              +'<label class="label-sm">IDENTIFIANT *</label>'
              +'<input id="catg-modal-id" class="inp" style="width:100%" placeholder="ex : CAT-010">'
              +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">Code unique, ex : CAT-001, CAT-010</div>'
            +'</div>'
          )
          +(CATG_PARAM.niveaux > 1 ?
            '<div>'
              +'<label class="label-sm">CATÉGORIE PARENTE</label>'
              +'<input type="hidden" id="catg-modal-parent" value="'+esc(par)+'">'
              +'<div role="listbox" aria-label="Catégorie parente" style="border:1px solid var(--line);border-radius:var(--r,8px);max-height:240px;overflow-y:auto">'+arbreHtml+'</div>'
              +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">'+(cur?'Niveau':'Niveau de la nouvelle catégorie')+' : <b id="catg-modal-niv">'+nivPar+'</b> · '+CATG_PARAM.niveaux+' niveau(x) affiché(s), jusqu\'à '+CATG_NIV_MAX+' : Catégorie › Sous-catégorie › … › Article</div>'
            +'</div>'
          : '')
          +'<div>'
            +'<label class="label-sm">LIBELLÉ *</label>'
            +'<input id="catg-modal-lib" class="inp" style="width:100%" placeholder="ex : Épicerie" '+(cur?'value="'+esc(cur.lib)+'"':'')+'>'
          +'</div>'
          +'<div>'
            +'<label class="label-sm">DESCRIPTION</label>'
            +'<input id="catg-modal-desc" class="inp" style="width:100%" placeholder="Description courte de la catégorie" '+(cur?'value="'+esc(cur.desc)+'"':'')+'>'
          +'</div>'
          +(isEdit ?
            '<div style="display:flex;align-items:center;gap:10px">'
              +'<input id="catg-modal-actif" type="checkbox" '+(cur&&cur.actif?'checked':'')+'>'
              +'<label for="catg-modal-actif" style="font-size:13px;cursor:pointer">Catégorie active</label>'
            +'</div>'
          : '')
        +'</div>'
        +'<div style="padding:12px 16px;border-top:1px solid var(--bd);display:flex;justify-content:flex-end;gap:8px">'
          +(isView ? catPiedLecture('catgCloseModal()','catgOpenEdit('+CATG_MODAL.idx+')')
          : '<button class="b b-s" onclick="catgCloseModal()">Annuler</button>'
          +'<button class="b b-p" onclick="catgSave()">'+(isEdit?'Enregistrer':'Ajouter')+'</button>')
        +'</div>'
      +'</div>'
    +'</div>';
    if(isView) modal = catLecture(modal);
  }
  var kpis = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:14px">'
    +'<div class="card kpi" style="margin:0"><div class="l">Catégories actives</div><div class="v" style="color:var(--ok)">'+CAT_CATEGORIES.filter(function(c){return c.actif;}).length+'</div></div>'
    +'<div class="card kpi" style="margin:0"><div class="l">Total articles</div><div class="v">'+CAT_CATEGORIES.reduce(function(a,c){return a+c.arts;},0)+'</div></div>'
    +'<div class="card kpi" style="margin:0"><div class="l">Catégories inactives</div><div class="v" style="color:var(--ink-3)">'+CAT_CATEGORIES.filter(function(c){return !c.actif;}).length+'</div></div>'
    +'</div>';
  var entete = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<h3 style="margin:0;font-size:17px;font-weight:700">Catégories d\'articles</h3>'
    +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+CAT_CATEGORIES.length+'</span>'
    +'</div>'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<label class="label-sm" style="margin:0" title="Nombre de niveaux de l\'arborescence pour la société">ARBORESCENCE</label>'
    +'<select class="inp" style="width:auto" onchange="catgNiveaux(this.value)"'+(can('CATALOGUE_GESTION')?'':' disabled')+'>'
    +[1,2,3,4,5].slice(0,CATG_NIV_MAX).map(function(n){ return '<option value="'+n+'"'+(CATG_PARAM.niveaux===n?' selected':'')+'>'+(n===1?'1 niveau (sans sous-catégorie)':n+' niveaux')+'</option>'; }).join('')
    +'</select>'
    +(can('CATALOGUE_GESTION') ? '<button class="b b-p" onclick="catgOpenNew()">+ Nouvelle catégorie</button>' : '')
    +'</div>'
    +'</div>';
  var filtres = '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
    +'<input class="inp" style="width:100%" placeholder="Libellé, identifiant…" value="'+esc(CATG_S.q)+'" oninput="CATG_S.q=this.value;render()"></div>'
    +'<div style="min-width:140px"><label class="label-sm">ÉTAT</label>'
    +'<select class="inp" onchange="CATG_S.actif=this.value;render()">'
    +'<option value="">Toutes</option>'
    +'<option value="oui"'+(CATG_S.actif==="oui"?' selected':'')+'>Actives</option>'
    +'<option value="non"'+(CATG_S.actif==="non"?' selected':'')+'>Inactives</option>'
    +'</select></div>'
    +'</div>';
  var etat = function(c){ return c.actif ? '<span class="bg bg-o">Active</span>' : '<span class="bg bg-n">Inactive</span>'; };
  var actions = function(c){
    var ri = CAT_CATEGORIES.indexOf(c), niv = catgNiveau(c), sous = catgEnfants(c.id).length;
    /* « + » toujours à la même place : grisé au dernier niveau */
    var ajout = niv < CATG_NIV_MAX
      ? raBtn('plus','Ajouter une sous-catégorie','event.stopPropagation();catgOpenSous('+ri+')')
      : '<button class="ra ra-off" title="Niveau maximum atteint ('+CATG_NIV_MAX+')" aria-label="Ajouter une sous-catégorie (impossible)" aria-disabled="true"'
        +' onclick="event.stopPropagation();toast(\'Niveau maximum atteint\',\'L\\\'arborescence compte au plus '+CATG_NIV_MAX+' niveaux\',\'warn\')">'+raSvg('plus')+'</button>';
    return catActions({voir:'catgOpenView('+ri+')', modif:'catgOpenEdit('+ri+')', suppr:'catgDelete('+ri+')',
      extra: CATG_PARAM.niveaux > 1 ? ajout : '',
      bloque: sous ? sous+' sous-catégorie(s) rattachée(s) à cette catégorie'
            : c.arts ? c.arts+' article(s) rattaché(s) à cette catégorie' : ''});
  };
  var corps;
  if(filtre){
    /* résultats à plat ; un clic ouvre la catégorie dans les colonnes */
    corps = '<div style="overflow-x:auto"><table class="tbl" style="width:100%">'
      +'<thead><tr><th>Identifiant</th><th>Libellé / Description</th><th>Niveau</th><th style="text-align:right">Articles</th><th>État</th><th>Actions</th></tr></thead><tbody>'
      +L.map(function(c){
        var sous = catgEnfants(c.id).length;
        return '<tr style="cursor:pointer" title="Afficher dans l\'arborescence" onclick="catgSel(\''+c.id+'\')">'
          +'<td><span class="mono" style="font-size:11px;color:var(--ink-3)">'+esc(c.id)+'</span></td>'
          +'<td><b>'+esc(c.lib)+'</b><div style="font-size:11.5px;color:var(--ink-3)">'+esc([catgChemin(c), c.desc].filter(Boolean).join(' › '))+'</div></td>'
          +'<td><span class="bg bg-n">Niv. '+catgNiveau(c)+'</span></td>'
          +'<td style="text-align:right"><b>'+catgArtsCumul(c)+'</b>'+(sous?'<div style="font-size:11px;color:var(--ink-3)">'+sous+' sous-cat.</div>':'')+'</td>'
          +'<td>'+etat(c)+'</td>'
          +'<td class="act">'+actions(c)+'</td></tr>';
      }).join('')
      +'</tbody></table></div>';
  } else {
    /* colonnes en cascade : colonne k = sous-catégories de la catégorie choisie en colonne k-1 */
    var gere = can('CATALOGUE_GESTION');
    var cols = [];
    /* colonne de plus sous le dernier niveau sélectionné : on y crée directement un niveau inférieur */
    var nbCols = CATG_PARAM.niveaux > 1 ? Math.min(CATG_NIV_MAX, Math.max(CATG_PARAM.niveaux, sel.length+1)) : 1;
    for(var k=0; k<nbCols; k++){
      var pere = k ? sel[k-1] : null;
      var items = (k===0 || pere) ? catgEnfants(pere ? pere.id : null) : null;
      var titre = k===0 ? 'Catégories' : pere ? esc(pere.lib) : 'Niveau '+(k+1);
      cols.push('<div style="border-left:'+(k?'1px solid var(--line)':'0')+';min-width:230px;display:flex;flex-direction:column">'
        +'<div style="padding:8px 12px;background:var(--neutral-100,#E9EBF0);border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;gap:8px">'
          +'<span class="label-sm" style="margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+titre+'</span>'
          +'<span style="font-size:11px;color:var(--ink-3);white-space:nowrap">Niv. '+(k+1)+(k>=CATG_PARAM.niveaux?' · nouveau':items?' · '+items.length:'')+'</span>'
        +'</div>'
        +(items === null
          ? '<div style="padding:14px 12px;font-size:12px;color:var(--ink-3)">Sélectionnez une catégorie à gauche</div>'
          : (gere ? '<div role="button" tabindex="0" onclick="catgOpenAjout(\''+(pere?pere.id:'')+'\')" style="padding:9px 12px;border-bottom:1px solid var(--line);cursor:pointer;font-size:13px;font-weight:600;color:var(--primary)">+ Ajouter un nouvel élément</div>' : '')
            +items.map(function(c){
              var on = sel[k] && sel[k].id===c.id, sous = catgEnfants(c.id).length;
              return '<div role="button" tabindex="0" onclick="catgSel(\''+c.id+'\')" title="'+esc(c.desc)+'"'
                +' style="padding:8px 10px 8px 12px;border-bottom:1px solid var(--line);cursor:pointer;display:grid;grid-template-columns:1fr auto 16px;gap:8px;align-items:center;'
                +(on?'background:var(--accent-soft);box-shadow:inset 4px 0 0 var(--primary)':'')+(c.actif?'':';opacity:.6')+'">'
                +'<div style="min-width:0"><b style="font-size:13px">'+esc(c.lib)+'</b>'+(c.actif?'':' <span class="bg bg-n" style="font-size:10px">Inactive</span>')
                  +'<div style="font-size:11px;color:var(--ink-3)"><span class="mono">'+esc(c.id)+'</span>'+(c.desc?' · '+esc(c.desc):'')+'</div></div>'
                +'<div style="text-align:right;font-size:12px"><b>'+catgArtsCumul(c)+'</b><div style="font-size:10.5px;color:var(--ink-3)">art.</div></div>'
                /* chevron : même verticale dans toute la colonne (vide sans sous-catégorie) */
                +'<span style="width:16px;height:16px;color:var(--ink-3);transform:rotate(-90deg)">'+(sous ? raSvg('down') : '')+'</span>'
              +'</div>';
            }).join('')
            +(items.length ? '' : '<div style="padding:14px 12px;font-size:12px;color:var(--ink-3)">Aucune sous-catégorie</div>'))
      +'</div>');
    }
    /* fiche de la catégorie sélectionnée : toutes les informations et ses actions */
    var cs = sel[sel.length-1], fiche;
    if(cs){
      var nsous = catgEnfants(cs.id).length;
      fiche = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,auto));gap:10px 28px;align-items:start;flex:1">'
        +'<div><div class="label-sm">IDENTIFIANT</div><span class="mono">'+esc(cs.id)+'</span></div>'
        +'<div><div class="label-sm">LIBELLÉ / DESCRIPTION</div><b>'+esc(cs.lib)+'</b><div style="font-size:11.5px;color:var(--ink-3)">'+esc(cs.desc)+'</div></div>'
        +'<div><div class="label-sm">CHEMIN</div>'+esc([catgChemin(cs), cs.lib].filter(Boolean).join(' › '))+'</div>'
        +'<div><div class="label-sm">NIVEAU</div><span class="bg bg-n">Niv. '+catgNiveau(cs)+'</span></div>'
        +'<div><div class="label-sm">ARTICLES</div><b>'+catgArtsCumul(cs)+'</b>'+(nsous?' <span style="font-size:11px;color:var(--ink-3)">dont '+cs.arts+' en direct · '+nsous+' sous-cat.</span>':'')+'</div>'
        +'<div><div class="label-sm">ÉTAT</div>'+etat(cs)+'</div>'
        +'</div>'
        +'<div class="act" style="white-space:nowrap">'+actions(cs)+'</div>';
    } else {
      fiche = '<div style="font-size:12.5px;color:var(--ink-3)">Sélectionnez une catégorie pour afficher sa fiche et ses actions.</div>';
    }
    corps = '<div style="display:grid;grid-template-columns:repeat('+nbCols+',minmax(230px,1fr));overflow-x:auto;min-height:320px">'+cols.join('')+'</div>'
      +'<div style="padding:12px 14px;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">'+fiche+'</div>';
  }
  return '<div>'+modal+kpis+entete+filtres
    +'<div class="card" style="padding:0;overflow:hidden">'
    +corps
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +L.length+' catégorie(s) · '+L.filter(function(c){return c.actif;}).length+' active(s) · arborescence sur '+CATG_PARAM.niveaux+' niveau(x)'
    +'</div>'
    +'</div></div>';
});

/* ─── GAMMES (/catalogue/gammes) ─────────────────────────────────── */
const GAM_S = {q:'', fam:'', actif:''};
var GAM_MODAL = {open:false, mode:'new', idx:-1};
window.gamOpenNew  = function(){ GAM_MODAL.open=true; GAM_MODAL.mode='new'; GAM_MODAL.idx=-1; render(); };
window.gamOpenEdit = function(i){ GAM_MODAL.open=true; GAM_MODAL.mode='edit'; GAM_MODAL.idx=i; render(); };
window.gamOpenView = function(i){ GAM_MODAL.open=true; GAM_MODAL.mode='view'; GAM_MODAL.idx=i; render(); };
window.gamDelete = function(i){ var g=CAT_GAMMES[i]; if(g) catSupprimer(CAT_GAMMES, i, 'la gamme', g.lib); };
window.gamCloseModal = function(){ GAM_MODAL.open=false; render(); };
window.gamSave = function(){
  var id    = document.getElementById('gam-modal-id')    ? document.getElementById('gam-modal-id').value.trim()    : '';
  var lib   = document.getElementById('gam-modal-lib')   ? document.getElementById('gam-modal-lib').value.trim()   : '';
  var desc  = document.getElementById('gam-modal-desc')  ? document.getElementById('gam-modal-desc').value.trim()  : '';
  var fam   = document.getElementById('gam-modal-fam')   ? document.getElementById('gam-modal-fam').value.trim()   : '';
  var actif = document.getElementById('gam-modal-actif') ? document.getElementById('gam-modal-actif').checked : true;
  if(!lib){ toast('Erreur','Le libellé est obligatoire'); return; }
  if(!fam){ toast('Erreur','La catégorie est obligatoire'); return; }
  if(GAM_MODAL.mode === 'new'){
    if(!id){ toast('Erreur','L\'identifiant est obligatoire'); return; }
    if(CAT_GAMMES.some(function(g){ return g.id===id; })){ toast('Erreur','Cet identifiant existe déjà'); return; }
    CAT_GAMMES.push({id:id, lib:lib, fam:fam, arts:0, actif:actif, desc:desc});
    toast('Nouvelle gamme','Gamme "'+lib+'" ajoutée');
  } else {
    var g = CAT_GAMMES[GAM_MODAL.idx];
    g.lib=lib; g.fam=fam; g.desc=desc; g.actif=actif;
    toast('Modification','Gamme "'+lib+'" mise à jour');
  }
  GAM_MODAL.open = false;
  render();
};

xscr('/catalogue/gammes', 'Gammes', ['Catalogue', 'Gammes'], 'CATALOGUE_CONSULTATION', ()=>{
  let L = CAT_GAMMES.slice();
  if(GAM_S.q) L = L.filter(g => g.lib.toLowerCase().includes(GAM_S.q.toLowerCase()) || g.id.toLowerCase().includes(GAM_S.q.toLowerCase()));
  if(GAM_S.fam) L = L.filter(g => g.fam === GAM_S.fam);
  if(GAM_S.actif==='oui') L = L.filter(g => g.actif);
  if(GAM_S.actif==='non') L = L.filter(g => !g.actif);
  const familles = [...new Set(CAT_GAMMES.map(g=>g.fam))];
  const famillesAll = ['Alimentaire','Non-alimentaire','Textile','Hygiène','Informatique','Autre'];
  var modal = '';
  if(typeof GAM_MODAL !== 'undefined' && GAM_MODAL.open){
    var isView = GAM_MODAL.mode==='view';
    var isEdit = GAM_MODAL.mode==='edit' || isView;
    var cur = isEdit ? CAT_GAMMES[GAM_MODAL.idx] : null;
    var famOpts = famillesAll.map(function(f){
      return '<option value="'+esc(f)+'"'+(cur&&cur.fam===f?' selected':'')+((!cur&&f==='Alimentaire')?' selected':'')+'>'+esc(f)+'</option>';
    }).join('');
    modal = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
      +'<div class="card" style="width:500px;max-width:95vw;padding:0;overflow:hidden">'
        +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
          +'<b style="font-size:15px">'+(isView?'Gamme '+esc(cur.id):isEdit?'Modifier la gamme':'Nouvelle gamme')+'</b>'
          +'<button onclick="gamCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
        +'</div>'
        +'<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
          +(isEdit ? '' :
            '<div>'
              +'<label class="label-sm">IDENTIFIANT *</label>'
              +'<input id="gam-modal-id" class="inp" style="width:100%" placeholder="ex : GAM-010">'
              +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">Code unique, ex : GAM-001, GAM-010</div>'
            +'</div>'
          )
          +'<div>'
            +'<label class="label-sm">LIBELLÉ *</label>'
            +'<input id="gam-modal-lib" class="inp" style="width:100%" placeholder="ex : Produits laitiers" '+(cur?'value="'+esc(cur.lib)+'"':'')+'>'
          +'</div>'
          +'<div>'
            +'<label class="label-sm">DESCRIPTION</label>'
            +'<input id="gam-modal-desc" class="inp" style="width:100%" placeholder="Description courte de la gamme" '+(cur?'value="'+esc(cur.desc)+'"':'')+'>'
          +'</div>'
          +'<div>'
            +'<label class="label-sm">CATÉGORIE *</label>'
            +'<select id="gam-modal-fam" class="inp" style="width:100%">'+famOpts+'</select>'
          +'</div>'
          +(isEdit ?
            '<div style="display:flex;align-items:center;gap:10px">'
              +'<input id="gam-modal-actif" type="checkbox" '+(cur&&cur.actif?'checked':'')+'>'
              +'<label for="gam-modal-actif" style="font-size:13px;cursor:pointer">Gamme active</label>'
            +'</div>'
          : '')
        +'</div>'
        +'<div style="padding:12px 16px;border-top:1px solid var(--bd);display:flex;justify-content:flex-end;gap:8px">'
          +(isView ? catPiedLecture('gamCloseModal()','gamOpenEdit('+GAM_MODAL.idx+')')
          : '<button class="b b-s" onclick="gamCloseModal()">Annuler</button>'
          +'<button class="b b-p" onclick="gamSave()">'+(isEdit?'Enregistrer':'Ajouter')+'</button>')
        +'</div>'
      +'</div>'
    +'</div>';
    if(isView) modal = catLecture(modal);
  }
  const entete = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<h3 style="margin:0;font-size:17px;font-weight:700">Gammes d\'articles</h3>'
    +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+CAT_GAMMES.length+'</span>'
    +'</div>'
    +(can('CATALOGUE_GESTION') ? '<button class="b b-p" onclick="gamOpenNew()">+ Nouvelle gamme</button>' : '')
    +'</div>';
  const filtres = '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
    +'<input class="inp" style="width:100%" placeholder="Libellé, identifiant…" value="'+esc(GAM_S.q)+'" oninput="GAM_S.q=this.value;render()"></div>'
    +'<div style="min-width:180px"><label class="label-sm">CATÉGORIE</label>'
    +'<select class="inp" onchange="GAM_S.fam=this.value;render()">'
    +'<option value="">Toutes les catégories</option>'
    +familles.map(f=>'<option'+(GAM_S.fam===f?' selected':'')+'>'+esc(f)+'</option>').join('')
    +'</select></div>'
    +'<div style="min-width:140px"><label class="label-sm">ÉTAT</label>'
    +'<select class="inp" onchange="GAM_S.actif=this.value;render()">'
    +'<option value="">Tous</option>'
    +'<option value="oui"'+(GAM_S.actif==="oui"?' selected':'')+'>Actives</option>'
    +'<option value="non"'+(GAM_S.actif==="non"?' selected':'')+'>Inactives</option>'
    +'</select></div>'
    +'</div>';
  const tbody = L.map(function(g){
    var ri = CAT_GAMMES.indexOf(g);
    return '<tr>'
      +'<td><span class="mono" style="font-size:11px;color:var(--ink-3)">'+esc(g.id)+'</span></td>'
      +'<td><b>'+esc(g.lib)+'</b><div style="font-size:11.5px;color:var(--ink-3)">'+esc(g.desc)+'</div></td>'
      +'<td>'+esc(g.fam)+'</td>'
      +'<td style="text-align:right"><b>'+g.arts+'</b></td>'
      +'<td>'+(g.actif ? '<span class="bg bg-o">Active</span>' : '<span class="bg bg-n">Inactive</span>')+'</td>'
      +'<td class="act">'
      +catActions({voir:'gamOpenView('+ri+')', modif:'gamOpenEdit('+ri+')', suppr:'gamDelete('+ri+')',
          bloque: g.arts ? g.arts+' article(s) rattaché(s) à cette gamme' : ''})
      +'</td></tr>';
  }).join('');
  return '<div>'+modal+entete+filtres
    +'<div class="card" style="padding:0;overflow:hidden">'
    +'<div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%">'
    +'<thead><tr><th>Identifiant</th><th>Libellé / Description</th><th>Catégorie</th><th style="text-align:right">Articles</th><th>État</th><th>Actions</th></tr></thead>'
    +'<tbody>'+tbody+'</tbody>'
    +'</table>'
    +'</div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +L.length+' gamme(s) · '+L.filter(g=>g.actif).length+' active(s)'
    +'</div>'
    +'</div></div>';
});

/* ─── UNITÉS (/catalogue/unites) ───────────────────── */
const UNT_S = {q:'', type:''};
var UNT_MODAL = {open:false, mode:'new', idx:-1, tab:'general'};
var UNT_ENUM_EDIT = {open:false, enumIdx:-1};

window.untOpenNew = function(){ UNT_MODAL={open:true, mode:'new', idx:-1, tab:'general'}; UNT_ENUM_EDIT={open:false,enumIdx:-1}; render(); };
window.untOpenEdit = function(i){ UNT_MODAL={open:true, mode:'edit', idx:i, tab:'general'}; UNT_ENUM_EDIT={open:false,enumIdx:-1}; render(); };
window.untOpenView = function(i){ UNT_MODAL={open:true, mode:'view', idx:i, tab:'general'}; UNT_ENUM_EDIT={open:false,enumIdx:-1}; render(); };
/* Nombre d'articles exprimés dans l'unité (code article « u » = abréviation ou suffixe du code unité) */
window.untUsage = function(u){ return (typeof ARTS==='function'?ARTS():[]).filter(function(a){ var x=String(a.u||'').toUpperCase(); return x && (x===String(u.abreg).toUpperCase() || 'U-'+x===u.id); }).length; };
window.untDelete = function(i){ var u=CAT_UNITES[i]; if(u) catSupprimer(CAT_UNITES, i, "l'unité", u.lib); };
window.untCloseModal = function(){ UNT_MODAL.open=false; UNT_ENUM_EDIT.open=false; render(); };
window.untSetTab = function(t){ UNT_MODAL.tab=t; render(); };

window.untSave = function(){
  var id   = document.getElementById('unt-modal-id')   ? document.getElementById('unt-modal-id').value.trim()   : '';
  var lib  = document.getElementById('unt-modal-lib')  ? document.getElementById('unt-modal-lib').value.trim()  : '';
  var abr  = document.getElementById('unt-modal-abr')  ? document.getElementById('unt-modal-abr').value.trim()  : '';
  var type = document.getElementById('unt-modal-type') ? document.getElementById('unt-modal-type').value.trim() : '';
  if(!lib){ toast('Erreur','Le libellé est obligatoire'); return; }
  if(!abr){ toast('Erreur',"L'abréviation est obligatoire"); return; }
  if(!type){ toast('Erreur','Le type est obligatoire'); return; }
  if(UNT_MODAL.mode === 'new'){
    if(!id){ toast('Erreur',"L'identifiant est obligatoire"); return; }
    var exists = CAT_UNITES.some(function(u){ return u.id === id; });
    if(exists){ toast('Erreur','Cet identifiant existe déjà'); return; }
    CAT_UNITES.push({id:id, lib:lib, abreg:abr, type:type, enum:[]});
    toast('Nouvelle unité','Unité "'+lib+'" ajoutée');
  } else {
    var u = CAT_UNITES[UNT_MODAL.idx];
    u.lib = lib; u.abreg = abr; u.type = type;
    toast('Modification','Élément "'+lib+'" mis à jour');
  }
  UNT_MODAL.open = false;
  render();
};

/* ─ Gestion énumérés conditionnement ─ */
window.untEnumOpenNew = function(){
  UNT_ENUM_EDIT={open:true, enumIdx:-1}; render();
};
window.untEnumOpenEdit = function(ei){
  UNT_ENUM_EDIT={open:true, enumIdx:ei}; render();
};
window.untEnumClose = function(){
  UNT_ENUM_EDIT.open=false; render();
};
window.untEnumSave = function(){
  var u = CAT_UNITES[UNT_MODAL.idx];
  if(!u) return;
  if(!u.enum) u.enum=[];
  var eid  = (document.getElementById('ue-id')||{value:''}).value.trim();
  var elib = (document.getElementById('ue-lib')||{value:''}).value.trim();
  var eqte = parseInt((document.getElementById('ue-qte')||{value:'0'}).value)||0;
  if(!eid){ toast('Erreur','Le code identifiant est obligatoire'); return; }
  if(!elib){ toast('Erreur','Le libellé est obligatoire'); return; }
  if(eqte<=0){ toast('Erreur','La quantité doit être > 0'); return; }
  if(UNT_ENUM_EDIT.enumIdx===-1){
    var allEnum = CAT_UNITES.reduce(function(acc,x){ return acc.concat(x.enum||[]); },[]);
    if(allEnum.some(function(e){ return e.id===eid; })){ toast('Erreur','Ce code identifiant existe déjà'); return; }
    u.enum.push({id:eid, lib:elib, qte:eqte});
    toast('Énuméré ajouté','"'+elib+'" ajouté');
  } else {
    var en = u.enum[UNT_ENUM_EDIT.enumIdx];
    en.id=eid; en.lib=elib; en.qte=eqte;
    toast('Modification','"'+elib+'" mis à jour');
  }
  UNT_ENUM_EDIT.open=false;
  render();
};
window.untEnumDelete = function(ei){
  var u = CAT_UNITES[UNT_MODAL.idx];
  if(!u||!u.enum||!u.enum[ei]) return;
  if(!confirm('Supprimer l\'énuméré « '+u.enum[ei].lib+' » ?')) return;
  u.enum.splice(ei,1);
  toast('Supprimé','Énuméré supprimé');
  render();
};


xscr('/catalogue/unites', 'Unités de mesure', ['Catalogue', 'Unités de mesure'], 'CATALOGUE_CONSULTATION', ()=>{
  let L = CAT_UNITES.slice();
  if(UNT_S.q) L = L.filter(u => u.lib.toLowerCase().includes(UNT_S.q.toLowerCase()) || u.abreg.toLowerCase().includes(UNT_S.q.toLowerCase()));
  if(UNT_S.type) L = L.filter(u => u.type === UNT_S.type);

  const types = [...new Set(CAT_UNITES.map(u=>u.type))];
  const typesAll = ['Poids','Volume','Unité','Conditionnement','Longueur','Surface','Autre'];

  /* ── Modal Ajout / Modification ── */
  var modal = '';
  if(typeof UNT_MODAL !== 'undefined' && UNT_MODAL.open){
    var isView = UNT_MODAL.mode === 'view';
    var isEdit = UNT_MODAL.mode === 'edit' || isView;
    var cur = isEdit ? CAT_UNITES[UNT_MODAL.idx] : null;
    var title = isView ? 'Unité '+esc(cur.id) : isEdit ? 'Modifier l\'unité' : 'Nouvelle unité';
    var typesOpts = typesAll.map(function(t){
      return '<option value="'+esc(t)+'"'+(cur && cur.type===t ? ' selected' : '')+((!cur && t==='Unité') ? ' selected' : '')+'>'+esc(t)+'</option>';
    }).join('');
    /* Determine if current type is Conditionnement (for new: check selected via DOM – default show both tabs but enum only active for Conditionnement) */
    var curType = cur ? cur.type : 'Unité';
    var isCondit = curType === 'Conditionnement';
    var tab = UNT_MODAL.tab || 'general';
    /* Tab bar */
    var tabBar = '<div style="display:flex;border-bottom:1px solid var(--bd);background:var(--bg-2)">'
      +'<button onclick="untSetTab(\'general\')" style="padding:10px 18px;border:none;background:none;cursor:pointer;font-size:13px;font-weight:600;border-bottom:'+(tab==='general'?'2px solid var(--primary);color:var(--primary)':'2px solid transparent;color:var(--ink-2)')+';margin-bottom:-1px">Général</button>'
      +(isCondit || (isEdit && cur && cur.type==='Conditionnement') ? '<button onclick="untSetTab(\'enum\')" style="padding:10px 18px;border:none;background:none;cursor:pointer;font-size:13px;font-weight:600;border-bottom:'+(tab==='enum'?'2px solid var(--primary);color:var(--primary)':'2px solid transparent;color:var(--ink-2)')+';margin-bottom:-1px">Énumérés'+(cur && cur.enum && cur.enum.length ? ' <span style=\'background:var(--primary);color:var(--inv);font-size:10px;padding:1px 6px;border-radius:10px\'>'+cur.enum.length+'</span>' : '')+'</button>' : '')
      +'</div>';
    /* Tab général content */
    var tabGeneral = '<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
      +(isEdit ? '' :
        '<div>'
          +'<label class="label-sm">IDENTIFIANT *</label>'
          +'<input id="unt-modal-id" class="inp" style="width:100%" placeholder="ex: U-BOX" '+(cur ? 'value="'+esc(cur.id)+'"' : '')+'>'
          +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">Code unique, ex: U-KG, U-BT, U-M</div>'
        +'</div>'
      )
      +'<div>'
        +'<label class="label-sm">LIBELLÉ *</label>'
        +'<input id="unt-modal-lib" class="inp" style="width:100%" placeholder="ex: Kilogramme" '+(cur ? 'value="'+esc(cur.lib)+'"' : '')+'>'
      +'</div>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
        +'<div>'
          +'<label class="label-sm">ABRÉVIATION *</label>'
          +'<input id="unt-modal-abr" class="inp" style="width:100%" placeholder="ex: kg" '+(cur ? 'value="'+esc(cur.abreg)+'"' : '')+'>'
        +'</div>'
        +'<div>'
          +'<label class="label-sm">TYPE *</label>'
          +'<select id="unt-modal-type" class="inp" style="width:100%" onchange="UNT_MODAL.tab=\'general\';render();">'
            +typesOpts
          +'</select>'
        +'</div>'
      +'</div>'
    +'</div>';
    /* Tab énumérés content */
    var tabEnum = '';
    if(cur && cur.type === 'Conditionnement'){
      var enumRows = (cur.enum||[]).map(function(e,ei){
        return '<tr>'
          +'<td><span class="mono" style="font-size:11px">'+esc(e.id)+'</span></td>'
          +'<td>'+esc(e.lib)+'</td>'
          +'<td style="text-align:center">'+e.qte+'</td>'
          +(isView ? '' : '<td class="act">'
          +(can('CATALOGUE_GESTION') ? raBtn('edit','Modifier','untEnumOpenEdit('+ei+')')+raBtn('trash','Supprimer','untEnumDelete('+ei+')') : '')
          +'</td>')+'</tr>';
      }).join('');
      /* Inline edit form for enum */
      var enumForm = '';
      if(typeof UNT_ENUM_EDIT !== 'undefined' && UNT_ENUM_EDIT.open){
        var ee = UNT_ENUM_EDIT.enumIdx >= 0 ? cur.enum[UNT_ENUM_EDIT.enumIdx] : null;
        enumForm = '<div style="background:var(--bg-2);border:1px solid var(--bd);border-radius:6px;padding:12px;margin-top:10px">'
          +'<div style="font-weight:600;font-size:13px;margin-bottom:10px;color:var(--primary)">'+(ee ? 'Modifier l\'énuméré' : 'Nouvel énuméré')+'</div>'
          +'<div style="display:grid;grid-template-columns:1fr 2fr 80px;gap:8px;align-items:end">'
            +'<div>'
              +'<label class="label-sm">CODE *</label>'
              +'<input id="ue-id" class="inp" style="width:100%" placeholder="ex: U-BX-12" '+(ee ? 'value="'+esc(ee.id)+'"' : '')+(ee ? ' readonly' : '')+'>'
            +'</div>'
            +'<div>'
              +'<label class="label-sm">LIBELLÉ *</label>'
              +'<input id="ue-lib" class="inp" style="width:100%" placeholder="ex: Boîte de 12" '+(ee ? 'value="'+esc(ee.lib)+'"' : '')+'>'
            +'</div>'
            +'<div>'
              +'<label class="label-sm">QUANTITÉ *</label>'
              +'<input id="ue-qte" class="inp" style="width:100%" type="number" min="1" placeholder="12" '+(ee ? 'value="'+ee.qte+'"' : '')+'>'
            +'</div>'
          +'</div>'
          +'<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">'
            +'<button class="b b-s b-sm" onclick="untEnumClose()">Annuler</button>'
            +'<button class="b b-p b-sm" onclick="untEnumSave()">'+(ee ? 'Enregistrer' : 'Ajouter')+'</button>'
          +'</div>'
        +'</div>';
      }
      tabEnum = '<div style="padding:12px 16px">'
        +(can('CATALOGUE_GESTION') && !UNT_ENUM_EDIT.open && !isView ? '<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><button class="b b-p b-sm" onclick="untEnumOpenNew()">+ Ajouter un énuméré</button></div>' : '')
        +(cur.enum && cur.enum.length ? '<table class="tbl" style="width:100%;font-size:13px">'
          +'<thead><tr><th>Code</th><th>Libellé</th><th>Quantité</th>'+(isView?'':'<th>Actions</th>')+'</tr></thead>'
          +'<tbody>'+enumRows+'</tbody>'
          +'</table>'
          : '<div style="text-align:center;padding:20px;color:var(--ink-3);font-size:13px">Aucun énuméré — cliquez « + Ajouter » pour en créer un.</div>')
        +enumForm
      +'</div>';
    }
    modal = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
      +'<div class="card" style="width:520px;max-width:96vw;padding:0;overflow:hidden">'
        +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
          +'<b style="font-size:15px">'+title+'</b>'
          +'<button onclick="untCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
        +'</div>'
        +tabBar
        +(tab==='general' ? tabGeneral : tabEnum)
        +'<div style="padding:12px 16px;border-top:1px solid var(--bd);display:flex;justify-content:flex-end;gap:8px">'
          +(isView ? catPiedLecture('untCloseModal()','untOpenEdit('+UNT_MODAL.idx+')')
          : '<button class="b b-s" onclick="untCloseModal()">Annuler</button>'
          +(tab==='general' ? '<button class="b b-p" onclick="untSave()">'+(isEdit ? 'Enregistrer' : 'Ajouter')+'</button>' : ''))
        +'</div>'
      +'</div>'
    +'</div>';
    if(isView) modal = catLecture(modal);
  }

  const entete = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<h3 style="margin:0;font-size:17px;font-weight:700">Unités de mesure</h3>'
    +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+CAT_UNITES.length+'</span>'
    +'</div>'
    +(can('CATALOGUE_GESTION') ? '<button class="b b-p" onclick="untOpenNew()">+ Nouvelle unité</button>' : '')
    +'</div>';

  const filtres = '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
    +'<input class="inp" style="width:100%" placeholder="Libellé, abréviation…" value="'+esc(UNT_S.q)+'" oninput="UNT_S.q=this.value;render()"></div>'
    +'<div style="min-width:160px"><label class="label-sm">TYPE</label>'
    +'<select class="inp" onchange="UNT_S.type=this.value;render()">'
    +'<option value="">Tous les types</option>'
    +types.map(t=>'<option'+(UNT_S.type===t?' selected':'')+'>'+esc(t)+'</option>').join('')
    +'</select></div>'
    +'</div>';

  const tbody = L.map(function(u){
    var realIdx = CAT_UNITES.indexOf(u);
    var enumBadge = (u.type==='Conditionnement' && u.enum && u.enum.length)
      ? '<span style="display:inline-block;background:var(--primary);color:var(--inv);font-size:10px;font-weight:700;padding:1px 7px;border-radius:10px;margin-left:6px">'+u.enum.length+' énumérés</span>'
      : (u.type==='Conditionnement' ? '<span style="display:inline-block;background:var(--bg-2);color:var(--ink-3);font-size:10px;padding:1px 7px;border-radius:10px;margin-left:6px">0 énuméré</span>' : '');
    return '<tr>'
      +'<td><span class="mono" style="font-size:11px;color:var(--ink-3)">'+esc(u.id)+'</span></td>'
      +'<td><b>'+esc(u.lib)+'</b>'+enumBadge+'</td>'
      +'<td><span class="mono bg bg-n" style="font-size:12px">'+esc(u.abreg)+'</span></td>'
      +'<td>'+esc(u.type)+'</td>'
      +'<td class="act">'
      +(function(){ var n=untUsage(u); return catActions({voir:'untOpenView('+realIdx+')', modif:'untOpenEdit('+realIdx+')', suppr:'untDelete('+realIdx+')',
          bloque: n ? n+' article(s) exprimé(s) dans cette unité' : ''}); })()
      +'</td></tr>';
  }).join('');

  return '<div>'+modal+entete+filtres
    +'<div class="card" style="padding:0;overflow:hidden">'
    +'<div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%">'
    +'<thead><tr><th>Identifiant</th><th>Libellé</th><th>Abréviation</th><th>Type</th><th>Actions</th></tr></thead>'
    +'<tbody>'+tbody+'</tbody>'
    +'</table>'
    +'</div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +L.length+' unité(s)'
    +'</div>'
    +'</div></div>';
});
/* ─── PROMOTIONS (/catalogue/promotions) ─────────────────────────── */
const CAT_PROMOS = [
  {id:'PRO-001', lib:'Promo Rentrée 2026',    type:'Remise %',    val:15, deb:'01/09/2026', fin:'30/09/2026',
   gammes:['GAM-005'], categories:[], articles:[], clients:[], actif:false, usage:47},
  {id:'PRO-002', lib:'Pack Eau x6',           type:'Qté gratuite',val:1,  deb:'01/08/2026', fin:'31/08/2026',
   gammes:['GAM-003'], categories:[], articles:[], clients:[], actif:false, usage:112},
  {id:'PRO-003', lib:'Fidélité Or -10%',      type:'Remise %',    val:10, deb:'01/01/2026', fin:'31/12/2026',
   gammes:[], categories:[], articles:[], clients:['CLI-000142'], actif:true, usage:234},
  {id:'PRO-004', lib:'Déstockage Textile',    type:'Remise %',    val:30, deb:'10/11/2026', fin:'30/11/2026',
   gammes:['GAM-006'], categories:[], articles:[], clients:[], actif:true, usage:0},
  {id:'PRO-005', lib:'Achat 3 = 2 Hygiène',  type:'3 pour 2',    val:0,  deb:'15/11/2026', fin:'15/12/2026',
   gammes:[], categories:['CAT-005'], articles:[], clients:[], actif:true, usage:8}
];

var PRM_S = {q:'', actif:''};
var PRM_MODAL = {open:false, mode:'new', idx:-1, tab:'info'};
var PRM_SEL = {
  gammes:[], categories:[], articles:[], clients:[],
  qGam:'', qCat:'', qArt:'', qCli:''
};

function prmResGam(p){
  if(!p.gammes||!p.gammes.length) return 'Toutes gammes';
  if(p.gammes.length===1){var g=CAT_GAMMES.find(function(x){return x.id===p.gammes[0];}); return g?g.lib:p.gammes[0];}
  return p.gammes.length+' gamme(s)';
}
function prmResCat(p){
  if(!p.categories||!p.categories.length) return 'Toutes catégories';
  if(p.categories.length===1){var c=CAT_CATEGORIES.find(function(x){return x.id===p.categories[0];}); return c?c.lib:p.categories[0];}
  return p.categories.length+' catégorie(s)';
}
function prmResArt(p){
  if(!p.articles||!p.articles.length) return 'Tous articles';
  if(p.articles.length===1){var a=ARTS().find(function(x){return x.r===p.articles[0];}); return a?a.d:p.articles[0];}
  return p.articles.length+' article(s)';
}
function prmResCli(p){
  if(!p.clients||!p.clients.length) return 'Tous clients';
  if(p.clients.length===1){var cl=CLIENTS().find(function(x){return x.c===p.clients[0];}); return cl?cl.n:p.clients[0];}
  return p.clients.length+' client(s)';
}

window.prmOpenNew = function(){
  PRM_MODAL={open:true,mode:'new',idx:-1,tab:'info'};
  PRM_SEL={gammes:[],categories:[],articles:[],clients:[],qGam:'',qCat:'',qArt:'',qCli:''};
  render();
};
window.prmOpenEdit = function(i){
  PRM_MODAL={open:true,mode:'edit',idx:i,tab:'info'};
  var p=CAT_PROMOS[i];
  PRM_SEL={
    gammes:(p.gammes||[]).slice(), categories:(p.categories||[]).slice(),
    articles:(p.articles||[]).slice(), clients:(p.clients||[]).slice(),
    qGam:'', qCat:'', qArt:'', qCli:''
  };
  render();
};
window.prmOpenView = function(i){ prmOpenEdit(i); PRM_MODAL.mode='view'; render(); };
window.prmDelete = function(i){ var p=CAT_PROMOS[i]; if(p) catSupprimer(CAT_PROMOS, i, 'la promotion', p.lib); };
window.prmCloseModal = function(){ PRM_MODAL.open=false; render(); };
window.prmSetTab = function(t){ PRM_MODAL.tab=t; render(); };

window.prmRemove = function(axis, id){
  if(axis==='gam'){ var i=PRM_SEL.gammes.indexOf(id); if(i>=0) PRM_SEL.gammes.splice(i,1); }
  if(axis==='cat'){ var i=PRM_SEL.categories.indexOf(id); if(i>=0) PRM_SEL.categories.splice(i,1); }
  if(axis==='art'){ var i=PRM_SEL.articles.indexOf(id); if(i>=0) PRM_SEL.articles.splice(i,1); }
  if(axis==='cli'){ var i=PRM_SEL.clients.indexOf(id); if(i>=0) PRM_SEL.clients.splice(i,1); }
  render();
};
window.prmAdd = function(axis){
  var sel=document.getElementById('prm-add-'+axis);
  if(!sel||!sel.value) return;
  var id=sel.value;
  if(axis==='gam'  && PRM_SEL.gammes.indexOf(id)<0)     PRM_SEL.gammes.push(id);
  if(axis==='cat'  && PRM_SEL.categories.indexOf(id)<0) PRM_SEL.categories.push(id);
  if(axis==='art'  && PRM_SEL.articles.indexOf(id)<0)   PRM_SEL.articles.push(id);
  if(axis==='cli'  && PRM_SEL.clients.indexOf(id)<0)    PRM_SEL.clients.push(id);
  render();
};
window.prmQGam = function(v){ PRM_SEL.qGam=v; render(); };
window.prmQCat = function(v){ PRM_SEL.qCat=v; render(); };
window.prmQArt = function(v){ PRM_SEL.qArt=v; render(); };
window.prmQCli = function(v){ PRM_SEL.qCli=v; render(); };
window.prmToggle = function(i){ CAT_PROMOS[i].actif=!CAT_PROMOS[i].actif; render(); };

function prmBlocAdd(axis, label, allItems, keyId, keyLib, selIds, q, onQ, lecture){
  var filtres = q
    ? allItems.filter(function(x){
        return (x[keyLib]||'').toLowerCase().includes(q.toLowerCase())
            || (x[keyId]||'').toLowerCase().includes(q.toLowerCase());
      })
    : allItems;
  var tags = selIds.length
    ? selIds.map(function(id){
        var item = allItems.find(function(x){ return x[keyId]===id; });
        var lbl  = item ? item[keyId]+' — '+item[keyLib] : id;
        return '<span style="display:inline-flex;align-items:center;gap:4px;background:var(--primary-10,#e8f5ef);color:var(--primary);'
          +'border:1px solid var(--primary);border-radius:14px;padding:3px 10px 3px 8px;font-size:12px;font-weight:500">'
          +esc(lbl)
          +(lecture ? '' : '<button onclick="prmRemove(\''+axis+'\',\''+esc(id)+'\')" style="background:none;border:none;cursor:pointer;'
          +'color:var(--primary);font-size:14px;line-height:1;padding:0 0 0 2px" title="Retirer">&#x2715;</button>')
          +'</span>';
      }).join('')
    : '<span style="font-size:12px;color:var(--ink-4);font-style:italic">Aucun — s\'applique à tout</span>';
  var opts = filtres
    .filter(function(x){ return selIds.indexOf(x[keyId])<0; })
    .map(function(x){ return '<option value="'+esc(x[keyId])+'">'+esc(x[keyId])+' — '+esc(x[keyLib])+'</option>'; })
    .join('');
  return '<div style="margin-bottom:14px">'
    +'<div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-2);margin-bottom:6px">'
    +label+'<span style="font-weight:400;color:var(--ink-4);margin-left:6px">'
    +(selIds.length ? selIds.length+' sélectionné(s)' : 'Tous')
    +'</span></div>'
    +'<div style="display:flex;flex-wrap:wrap;gap:6px;min-height:34px;padding:6px;background:var(--bg);border:1px solid var(--bd);border-radius:6px;margin-bottom:8px">'
    +tags+'</div>'
    +(lecture ? '' : '<div style="display:flex;gap:6px;align-items:stretch">'
      +'<input class="inp" style="flex:1;min-width:0" placeholder="Filtrer…" value="'+esc(q)+'" oninput="'+onQ+'(this.value)">'
      +'<select id="prm-add-'+axis+'" class="inp" style="flex:2;min-width:0">'
      +'<option value="">— Choisir —</option>'
      +opts
      +'</select>'
      +'<button class="b b-p" onclick="prmAdd(\''+axis+'\')" style="white-space:nowrap">+ Ajouter</button>'
    +'</div>')
    +'</div>';
}

window.prmSave = function(){
  var isEdit = PRM_MODAL.mode==='edit';
  var id  = isEdit ? CAT_PROMOS[PRM_MODAL.idx].id
                   : ((document.getElementById('prm-modal-id')||{value:''}).value.trim().toUpperCase());
  var lib = (document.getElementById('prm-modal-lib')||{value:''}).value.trim();
  var typ = (document.getElementById('prm-modal-type')||{value:''}).value;
  var val = parseFloat((document.getElementById('prm-modal-val')||{value:'0'}).value)||0;
  var deb = (document.getElementById('prm-modal-deb')||{value:''}).value.trim();
  var fin = (document.getElementById('prm-modal-fin')||{value:''}).value.trim();
  var actif = document.getElementById('prm-modal-actif') ? document.getElementById('prm-modal-actif').checked : true;
  if(!lib){ toast('Erreur','Le libellé est obligatoire'); PRM_MODAL.tab='info'; render(); return; }
  if(!deb||!fin){ toast('Erreur','Les dates sont obligatoires'); PRM_MODAL.tab='info'; render(); return; }
  if(!isEdit && !id){ toast('Erreur','La référence est obligatoire'); PRM_MODAL.tab='info'; render(); return; }
  if(!isEdit && CAT_PROMOS.some(function(p){ return p.id===id; })){
    toast('Erreur','Cette référence existe déjà'); PRM_MODAL.tab='info'; render(); return;
  }
  var rec = {
    id:id, lib:lib, type:typ, val:val, deb:deb, fin:fin,
    gammes:PRM_SEL.gammes.slice(), categories:PRM_SEL.categories.slice(),
    articles:PRM_SEL.articles.slice(), clients:PRM_SEL.clients.slice(),
    actif:actif, usage: isEdit ? CAT_PROMOS[PRM_MODAL.idx].usage : 0
  };
  if(isEdit){ CAT_PROMOS[PRM_MODAL.idx]=rec; toast('Modification','Promotion "'+lib+'" mise à jour.'); }
  else       { CAT_PROMOS.push(rec);          toast('Nouvelle promotion','"'+lib+'" ajoutée.'); }
  PRM_MODAL.open=false; render();
};

xscr('/catalogue/promotions','Promotions',['Catalogue','Promotions'],null,function(){
  var types=['Remise %','Remise Ar','Qté gratuite','3 pour 2'];
  var allArts  = ARTS().slice(0,100);
  var allClis  = CLIENTS();
  var isView   = PRM_MODAL.mode==='view';
  var isEdit   = PRM_MODAL.mode==='edit' || isView;
  var cur      = isEdit ? CAT_PROMOS[PRM_MODAL.idx] : null;
  var L = CAT_PROMOS.slice();
  if(PRM_S.q)      L=L.filter(function(p){return p.id.toLowerCase().includes(PRM_S.q.toLowerCase())||p.lib.toLowerCase().includes(PRM_S.q.toLowerCase());});
  if(PRM_S.actif==='oui') L=L.filter(function(p){return p.actif;});
  if(PRM_S.actif==='non') L=L.filter(function(p){return !p.actif;});

  var modal='';
  if(PRM_MODAL.open){
    var tab = PRM_MODAL.tab||'info';
    var tabInfo='';
    if(tab==='info'){
      tabInfo=
        (!isEdit?'<div>'
          +'<label class="label-sm">RÉFÉRENCE *</label>'
          +'<input id="prm-modal-id" class="inp" style="width:100%" placeholder="ex : PRO-006">'
        +'</div>':'')
        +'<div>'
          +'<label class="label-sm">LIBELLÉ *</label>'
          +'<input id="prm-modal-lib" class="inp" style="width:100%" placeholder="ex : Promo Noël 2026" '+(cur?'value="'+esc(cur.lib)+'"':'')+'>'
        +'</div>'
        +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
          +'<div><label class="label-sm">TYPE *</label>'
            +'<select id="prm-modal-type" class="inp" style="width:100%">'
            +types.map(function(t){return '<option'+(cur&&cur.type===t?' selected':'')+'>'+t+'</option>';}).join('')
            +'</select>'
          +'</div>'
          +'<div><label class="label-sm">VALEUR</label>'
            +'<input id="prm-modal-val" type="number" min="0" class="inp" style="width:100%" placeholder="0" '+(cur?'value="'+cur.val+'"':'')+'>'
          +'</div>'
        +'</div>'
        +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
          +'<div><label class="label-sm">DATE DÉBUT *</label>'
            +'<input id="prm-modal-deb" class="inp" style="width:100%" placeholder="JJ/MM/AAAA" '+(cur?'value="'+esc(cur.deb)+'"':'')+'>'
          +'</div>'
          +'<div><label class="label-sm">DATE FIN *</label>'
            +'<input id="prm-modal-fin" class="inp" style="width:100%" placeholder="JJ/MM/AAAA" '+(cur?'value="'+esc(cur.fin)+'"':'')+'>'
          +'</div>'
        +'</div>'
        +(isEdit?'<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">'
          +'<input id="prm-modal-actif" type="checkbox" '+(cur&&cur.actif?'checked':'')+'> Promotion active'
        +'</label>':'');
    }
    var tabCrit='';
    if(tab==='crit'){
      var bGam = prmBlocAdd('gam','Gammes',    CAT_GAMMES,      'id','lib',PRM_SEL.gammes,    PRM_SEL.qGam,'prmQGam',isView);
      var bCat = prmBlocAdd('cat','Catégories',CAT_CATEGORIES,'id','lib',PRM_SEL.categories,PRM_SEL.qCat,'prmQCat',isView);
      var bArt = prmBlocAdd('art','Articles',  allArts,         'r','d',   PRM_SEL.articles,  PRM_SEL.qArt,'prmQArt',isView);
      var bCli = prmBlocAdd('cli','Clients',   allClis,         'c','n',   PRM_SEL.clients,   PRM_SEL.qCli,'prmQCli',isView);
      tabCrit = bGam+bCat+bArt+bCli;
    }
    var nbCrit = PRM_SEL.gammes.length+PRM_SEL.categories.length+PRM_SEL.articles.length+PRM_SEL.clients.length;
    var badgeCrit = nbCrit ? '<span style="background:var(--primary);color:var(--inv);border-radius:10px;font-size:10px;font-weight:700;padding:1px 6px;margin-left:5px">'+nbCrit+'</span>' : '';
    function tabBtn(id, lbl, active){
      return '<button onclick="prmSetTab(\''+id+'\')" style="padding:7px 16px;border:none;border-bottom:'
        +(active?'2px solid var(--primary);color:var(--primary);font-weight:700':'2px solid transparent;color:var(--ink-2)')
        +';background:none;cursor:pointer;font-size:13px">'+lbl+'</button>';
    }
    var tabs='<div style="display:flex;border-bottom:1px solid var(--bd);margin:-16px -16px 16px;padding:0 12px">'
      +tabBtn('info','Informations générales',tab==='info')
      +tabBtn('crit','Critères'+badgeCrit,tab==='crit')
      +'</div>';
    modal='<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px">'
      +'<div class="card" style="width:600px;max-width:98vw;max-height:92vh;padding:0;overflow:hidden;display:flex;flex-direction:column">'
        +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between;flex-shrink:0">'
          +'<b style="font-size:15px">'+(isView?'Promotion '+esc(cur.id):isEdit?'Modifier la promotion':'Nouvelle promotion')+'</b>'
          +'<button onclick="prmCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
        +'</div>'
        +'<div style="padding:16px;overflow-y:auto;display:flex;flex-direction:column;gap:12px;flex:1">'
          +tabs
          +tabInfo
          +tabCrit
        +'</div>'
        +'<div style="padding:12px 16px;border-top:1px solid var(--bd);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-shrink:0">'
          +'<span>'
          +(tab==='info'
            ? '<button class="b b-s" onclick="prmSetTab(\'crit\')">Suivant : Critères ›</button>'
            : '<button class="b b-s" onclick="prmSetTab(\'info\')">‹ Infos générales</button>')
          +'</span>'
          +'<div style="display:flex;gap:8px">'
            +(isView ? catPiedLecture('prmCloseModal()','prmOpenEdit('+PRM_MODAL.idx+')','TARIF_GESTION')
            : '<button class="b b-s" onclick="prmCloseModal()">Annuler</button>'
            +'<button class="b b-p" onclick="prmSave()">'+(isEdit?'Enregistrer':'Ajouter')+'</button>')
          +'</div>'
        +'</div>'
      +'</div>'
    +'</div>';
    if(isView) modal = catLecture(modal);
  }

  var kpis='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:14px">'
    +'<div class="card kpi" style="margin:0"><div class="l">Promotions actives</div><div class="v" style="color:var(--ok)">'+CAT_PROMOS.filter(function(p){return p.actif;}).length+'</div></div>'
    +'<div class="card kpi" style="margin:0"><div class="l">Utilisations totales</div><div class="v">'+CAT_PROMOS.reduce(function(a,p){return a+p.usage;},0)+'</div></div>'
    +'<div class="card kpi" style="margin:0"><div class="l">Promotions expirées</div><div class="v" style="color:var(--ink-3)">'+CAT_PROMOS.filter(function(p){return !p.actif;}).length+'</div></div>'
    +'</div>';
  var entete='<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<h3 style="margin:0;font-size:17px;font-weight:700">Promotions</h3>'
    +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+CAT_PROMOS.length+'</span>'
    +'</div>'
    +(can('TARIF_GESTION')?'<button class="b b-p" onclick="prmOpenNew()">+ Nouvelle promotion</button>':'')
    +'</div>';
  var filtres='<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
    +'<input class="inp" style="width:100%" placeholder="Libellé, référence…" value="'+esc(PRM_S.q)+'" oninput="PRM_S.q=this.value;render()"></div>'
    +'<div style="min-width:140px"><label class="label-sm">ÉTAT</label>'
    +'<select class="inp" onchange="PRM_S.actif=this.value;render()">'
    +'<option value="">Toutes</option>'
    +'<option value="oui"'+(PRM_S.actif==='oui'?' selected':'')+'>Actives</option>'
    +'<option value="non"'+(PRM_S.actif==='non'?' selected':'')+'>Expirées</option>'
    +'</select></div>'
    +'</div>';
  var tbody=L.map(function(p){
    var ri=CAT_PROMOS.indexOf(p);
    return '<tr>'
      +'<td><span class="mono" style="font-size:11px;color:var(--ink-3)">'+esc(p.id)+'</span></td>'
      +'<td><b>'+esc(p.lib)+'</b></td>'
      +'<td><span class="bg bg-i" style="font-size:11px">'+esc(p.type)+'</span></td>'
      +'<td style="text-align:right"><b style="color:var(--ok)">'+(p.val?p.val+(p.type.includes('%')?'%':' art.'):'&mdash;')+'</b></td>'
      +'<td class="mono" style="font-size:12px">'+esc(p.deb)+' → '+esc(p.fin)+'</td>'
      +'<td style="font-size:12px">'+esc(prmResGam(p))+'</td>'
      +'<td style="font-size:12px">'+esc(prmResCat(p))+'</td>'
      +'<td style="font-size:12px">'+esc(prmResArt(p))+'</td>'
      +'<td style="font-size:12px">'+esc(prmResCli(p))+'</td>'
      +'<td style="text-align:right">'+p.usage+'</td>'
      +'<td>'+(p.actif?'<span class="bg bg-o">Active</span>':'<span class="bg bg-n">Expirée</span>')+'</td>'
      +'<td class="act">'
      +catActions({perm:'TARIF_GESTION', voir:'prmOpenView('+ri+')', modif:'prmOpenEdit('+ri+')', suppr:'prmDelete('+ri+')',
          extra: raBtn('power', p.actif?'Désactiver':'Activer', 'event.stopPropagation();prmToggle('+ri+')'),
          bloque: p.usage ? 'promotion déjà appliquée '+p.usage+' fois — désactivez-la plutôt' : ''})
      +'</td></tr>';
  }).join('');
  return '<div>'+modal+kpis+entete+filtres
    +'<div class="card" style="padding:0;overflow:hidden">'
    +'<div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%;min-width:900px">'
    +'<thead><tr><th>Référence</th><th>Libellé</th><th>Type</th><th style="text-align:right">Valeur</th><th>Période</th><th>Gammes</th><th>Catégories</th><th>Articles</th><th>Clients</th><th style="text-align:right">Util.</th><th>État</th><th>Actions</th></tr></thead>'
    +'<tbody>'+tbody+'</tbody>'
    +'</table>'
    +'</div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +L.length+' promotion(s) · '+L.filter(function(p){return p.actif;}).length+' active(s)'
    +'</div>'
    +'</div></div>';
});



/* ─── Données enrichies articles (utilisées par /catalogue/articles) */
var ART_EXT = {
  'ART-00412':{cb:'3700123456789', nature:'simple', gamme:'GAM-001', compteAchat:'60100', compteVente:'70100', suivi:true, actif:true, lot:false, seuil:20,
    conds:[{enumId:'U-BX-12', qteVente:12, cb:'3700123456796'},{enumId:'U-CAR-24', qteVente:24, cb:'3700123456802'}],
    /* Fournisseur : achat au kg, 25 kg = 1 sac (unité de vente) */
    fournisseurs:[{id:'FRN-000021', lib:'GRANDS MOULINS DAKAR', refArt:'GMD-RIZ-MAK', prix:3800, uniteAchatId:'U-KG', uniteAchatAbr:'kg', qteAchat:25, qteVente:1, delai:7, principal:true}]},
  /* Fournisseur : achat au carton, 1 carton = 4 bidons (unité de vente) */
  'ART-00087':{cb:'', nature:'simple', gamme:'GAM-001', compteAchat:'60100', compteVente:'70100', suivi:true, actif:true, lot:false, seuil:25, conds:[],
    fournisseurs:[{id:'FRN-000045', lib:'SOCIETE HUILERIE SOA', refArt:'HS-SOAV-5L', prix:108000, uniteAchatId:'U-CAR', uniteAchatAbr:'ctn', qteAchat:1, qteVente:4, delai:5, principal:true}]},
  'ART-03001':{cb:'3760045678901', nature:'simple', gamme:'GAM-004', compteAchat:'60200', compteVente:'70200', suivi:true, actif:true, lot:false, seuil:30, conds:[]},
  'ART-03002':{cb:'',              nature:'simple', gamme:'GAM-004', compteAchat:'60200', compteVente:'70200', suivi:true, actif:true, lot:false, seuil:10, conds:[]},
  'ART-03003':{cb:'3760011223344', nature:'simple', gamme:'GAM-001', compteAchat:'60100', compteVente:'70100', suivi:true, actif:true, lot:false, seuil:50,
    conds:[{enumId:'U-SAC-5', qteVente:5, cb:'3760011223351'},{enumId:'U-SAC-25', qteVente:25, cb:'3760011223368'}]},
  'ART-03004':{cb:'3760099887766', nature:'simple', gamme:'GAM-004', compteAchat:'60200', compteVente:'70200', suivi:true, actif:true, lot:false, seuil:15, conds:[]},
  'ART-03005':{cb:'3760055443322', nature:'simple', gamme:'GAM-003', compteAchat:'60100', compteVente:'70100', suivi:true, actif:true, lot:false, seuil:40,
    conds:[{enumId:'U-BT-6', qteVente:6, cb:'3760055443339'},{enumId:'U-BT-24', qteVente:24, cb:'3760055443346'}]},
  'ART-03006':{cb:'3760012398765', nature:'simple', gamme:'GAM-001', compteAchat:'60100', compteVente:'70100', suivi:true, actif:true, lot:false, seuil:80, conds:[]},
  'ART-03007':{cb:'3760087654321', nature:'simple', gamme:'GAM-004', compteAchat:'60200', compteVente:'70200', suivi:true, actif:true, lot:false, seuil:30, conds:[]},
  'ART-03008':{cb:'3760013579246', nature:'simple', gamme:'GAM-003', compteAchat:'60300', compteVente:'70300', suivi:true, actif:true, lot:false, seuil:12, conds:[]}
};

var COMPTES_ACHAT = [
  {id:'60100',lib:'Achats — Alimentaire'},
  {id:'60200',lib:'Achats — Produits d\'entretien'},
  {id:'60300',lib:'Achats — Boissons & alcools'},
  {id:'60400',lib:'Achats — Fournitures'},
  {id:'60500',lib:'Achats — Textile'}
];
var COMPTES_VENTE = [
  {id:'70100',lib:'Ventes — Alimentaire'},
  {id:'70200',lib:'Ventes — Produits d\'entretien'},
  {id:'70300',lib:'Ventes — Boissons & alcools'},
  {id:'70400',lib:'Ventes — Fournitures'},
  {id:'70500',lib:'Ventes — Textile'}
];

/* ─── Catégories comptables (partagées article + écran comptabilité) */
var CAT_TAXES = [
  {id:'TVA20',  lib:'TVA 20%',                         cptTaxe:'445710', taux:20,     sens:'Collectée', actif:true},
  {id:'TVA10',  lib:'TVA 10%',                         cptTaxe:'445710', taux:10,     sens:'Collectée', actif:true},
  {id:'TVA0',   lib:'TVA 0% (exonéré)',                cptTaxe:'',       taux:0,      sens:'Collectée', actif:true},
  {id:'EXON',   lib:'Exonéré (export)',                cptTaxe:'',       taux:0,      sens:'Collectée', actif:true},
  {id:'RC2',    lib:'Contribution recyclage déchet 10%',cptTaxe:'708855', taux:0.4739, sens:'Collectée', actif:true},
  {id:'RIB',    lib:'Redevance infrastructure',     cptTaxe:'708800', taux:0,      sens:'Collectée', actif:true}
];

/* ─── État écran Codes Taxe ── */
var CTAX_S = {q:'', sens:''};
var CTAX_MODAL = {open:false, mode:'new', cur:null};

window.ctaxOpenModal = function(mode, id){
  CTAX_MODAL.open = true; CTAX_MODAL.mode = mode; CTAX_MODAL.cur = id||null;
  if(S && S.route==='/comptabilite/codes-taxe') render();
};
window.ctaxCloseModal = function(){
  CTAX_MODAL.open = false;
  if(S && S.route==='/comptabilite/codes-taxe') render();
};
window.ctaxSave = function(){
  var id    = (document.getElementById('ctax-id')||{value:''}).value.trim().toUpperCase();
  var lib   = (document.getElementById('ctax-lib')||{value:''}).value.trim();
  var sens  = (document.getElementById('ctax-sens')||{value:'Collectée'}).value;
  var cpt   = (document.getElementById('ctax-cpt')||{value:''}).value.trim();
  var typeTaux = (document.getElementById('ctax-typetaux')||{value:'Pourcentage'}).value;
  var taux  = parseFloat((document.getElementById('ctax-taux')||{value:'0'}).value)||0;
  var actif = document.getElementById('ctax-actif') ? document.getElementById('ctax-actif').checked : true;
  if(!lib){ toast('Erreur','L\'intitulé est obligatoire'); return; }
  if(CTAX_MODAL.mode==='new'){
    if(!id){ toast('Erreur','Le code taxe est obligatoire'); return; }
    if(CAT_TAXES.some(function(t){ return t.id===id; })){ toast('Erreur','Ce code taxe existe déjà'); return; }
    CAT_TAXES.push({id:id, lib:lib, sens:sens, cptTaxe:cpt, typeTaux:typeTaux, taux:taux, actif:actif});
    toast('Nouveau code taxe','Code "'+id+'" ajouté.');
  } else {
    var t = CAT_TAXES.find(function(x){ return x.id===CTAX_MODAL.cur; });
    if(t){ t.lib=lib; t.sens=sens; t.cptTaxe=cpt; t.typeTaux=typeTaux; t.taux=taux; t.actif=actif; }
    toast('Modification','Code taxe "'+id+'" mis à jour.');
  }
  CTAX_MODAL.open=false; render();
};

xscr('/comptabilite/codes-taxe','Codes Taxe',['Comptabilité','Codes Taxe'],'COMPTA_CONSULTATION',function(){
  var editable = can('COMPTA_PARAMETRAGE') || can('CATALOGUE_GESTION');
  var L = CAT_TAXES.slice();
  if(CTAX_S.q) L = L.filter(function(t){
    return t.id.toLowerCase().includes(CTAX_S.q.toLowerCase())
        || t.lib.toLowerCase().includes(CTAX_S.q.toLowerCase());
  });
  if(CTAX_S.sens) L = L.filter(function(t){ return t.sens === CTAX_S.sens; });

  var entete = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:6px">'
    +'<div>'
      +'<h3 style="margin:0;font-size:17px;font-weight:700;display:flex;align-items:center;gap:10px">Codes Taxe'
      +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+CAT_TAXES.length+'</span>'
      +'</h3>'
      +'<p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-3)">Paramétrage fiscal — TVA, taxes parafiscales, contributions</p>'
    +'</div>'
    +(editable ? '<button class="b b-p" onclick="ctaxOpenModal(\'new\')">+ Nouveau code taxe</button>' : '')
    +'</div>';

  /* Bandeau info SoftAccounting */
  var synchro = '<div style="background:var(--bg-2);border:1px solid var(--line);border-radius:8px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px">'
    +'<div style="display:flex;align-items:center;gap:10px">'
      +'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"></path></svg>'
      +'<div>'
        +'<div style="font-weight:600;font-size:13.5px">Synchronisation SoftAccounting</div>'
        +'<div style="font-size:12px;color:var(--ink-3)">Les codes taxe sont définis dans SoftAccounting (Paramétrage → Taxes). La synchronisation importe automatiquement les codes et leurs taux.</div>'
      +'</div>'
    +'</div>'
    +(editable ? '<button class="b b-s" onclick="toast(\'Synchronisation\',\'Import des codes taxe depuis SoftAccounting…\')" style="white-space:nowrap;font-size:12.5px">'
      +'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px;margin-right:4px"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>'
      +'Synchroniser avec SoftAccounting</button>' : '')
    +'</div>';

  var filtres = '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
      +'<input class="inp" style="width:100%" placeholder="Code ou intitulé…" value="'+esc(CTAX_S.q)+'" oninput="CTAX_S.q=this.value;render()"></div>'
    +'<div style="min-width:180px"><label class="label-sm">SENS</label>'
      +'<select class="inp" onchange="CTAX_S.sens=this.value;render()"><option value="">Tous</option>'
      +'<option value="Collectée"'+(CTAX_S.sens==="Collectée"?' selected':'')+'>Collectée</option>'
      +'<option value="Déductible"'+(CTAX_S.sens==="Déductible"?' selected':'')+'>Déductible</option>'
      +'</select></div>'
    +'</div>';

  var tbody = L.map(function(t){
    return '<tr>'
      +'<td><span class="mono" style="font-weight:700;font-size:13px;color:var(--primary)">'+esc(t.id)+'</span></td>'
      +'<td>'+esc(t.lib)+'</td>'
      +'<td><span style="display:inline-block;padding:2px 10px;border-radius:12px;font-size:12px;background:var(--bg-2);color:var(--ink-2)">'+esc(t.sens||'—')+'</span></td>'
      +'<td class="mono" style="font-size:12.5px">'+esc(t.cptTaxe||'—')+'</td>'
      +'<td style="text-align:right;font-weight:600">'+t.taux+'%</td>'
      +'<td>'+(t.actif!==false?'<span style="color:var(--ok)">●</span> Actif':'<span style="color:var(--ink-4)">●</span> Inactif')+'</td>'
      +'<td class="act">'
      +(can('COMPTA_CONSULTATION')||can('CATALOGUE_CONSULTATION') ? '<button class="b b-s b-sm" onclick="ctaxOpenModal(\'view\',\''+esc(t.id)+'\')">👁</button>' : '')
      +(editable ? '<button class="b b-s b-sm" onclick="ctaxOpenModal(\'edit\',\''+esc(t.id)+'\')">✎</button>' : '')
      +'</td></tr>';
  }).join('');

  var table = '<div class="card" style="padding:0;overflow:hidden"><div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%"><thead><tr>'
    +'<th>CODE TAXE</th><th>INTITULÉ</th><th>SENS</th><th>COMPTE TAXE</th><th style="text-align:right">TAUX</th><th>ÉTAT</th><th>ACTIONS</th>'
    +'</tr></thead><tbody>'+tbody+'</tbody></table></div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +'1 à '+L.length+' sur '+CAT_TAXES.length+' codes taxe'
    +'</div></div>';

  /* Modal création / édition */
  var modal = '';
  if(CTAX_MODAL.open){
    var mt = CTAX_MODAL.cur ? CAT_TAXES.find(function(x){ return x.id===CTAX_MODAL.cur; }) : null;
    var isV = CTAX_MODAL.mode==='view';
    var mdis = isV ? ' disabled' : (editable ? '' : ' disabled');
    var mro  = isV ? ' readonly' : (editable ? '' : ' readonly');
    var mTitle = CTAX_MODAL.mode==='new' ? 'Nouveau code taxe' : CTAX_MODAL.mode==='edit' ? 'Modifier le code taxe' : 'Code taxe';
    modal = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
      +'<div class="card" style="width:460px;max-width:95vw;padding:0;overflow:hidden">'
        +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
          +'<b style="font-size:15px">'+mTitle+'</b>'
          +'<button onclick="ctaxCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">✕</button>'
        +'</div>'
        +'<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
          /* Ligne 1 : Code + Sens */
          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
            +'<div><label class="label-sm">CODE TAXE *</label>'
              +'<input id="ctax-id" class="inp" style="width:100%"'+(mt?' readonly':mro)+' value="'+(mt?esc(mt.id):'')+'" placeholder="ex: RC2">'
              +'<div style="font-size:11px;color:var(--ink-3);margin-top:2px">Code unique, 10 car. max</div>'
            +'</div>'
            +'<div><label class="label-sm">SENS *</label>'
              +'<select id="ctax-sens" class="inp" style="width:100%"'+mdis+'>'
                +'<option value="Collectée"'+(mt&&mt.sens==="Collectée"?' selected':'')+'>+ Collectée</option>'
                +'<option value="Déductible"'+(mt&&mt.sens==="Déductible"?' selected':'')+'>- Déductible</option>'
              +'</select>'
            +'</div>'
          +'</div>'
          /* Intitulé */
          +'<div><label class="label-sm">INTITULÉ *</label>'
            +'<input id="ctax-lib" class="inp" style="width:100%"'+mro+' value="'+(mt?esc(mt.lib):'')+'" placeholder="ex: Contribution recyclage déchet 10%">'
          +'</div>'
          /* Compte taxe */
          +'<div><label class="label-sm">COMPTE TAXE</label>'
            +'<input id="ctax-cpt" class="inp" style="width:100%"'+mro+' value="'+(mt?esc(mt.cptTaxe||''):'')+'" placeholder="ex: 708855">'
            +'<div style="font-size:11px;color:var(--ink-3);margin-top:2px">Compte du plan comptable lié à cette taxe</div>'
          +'</div>'
          /* Taux */
          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
            +'<div><label class="label-sm">TYPE DE TAUX</label>'
              +'<select id="ctax-typetaux" class="inp" style="width:100%"'+mdis+'>'
                +'<option value="Pourcentage"'+(mt&&mt.typeTaux!=="Quantite"?' selected':'')+'>Pourcentage (%)</option>'
                +'<option value="Quantite"'+(mt&&mt.typeTaux==="Quantite"?' selected':'')+'>Quantité (montant fixe)</option>'
              +'</select>'
            +'</div>'
            +'<div><label class="label-sm">TAUX *</label>'
              +'<input id="ctax-taux" class="inp" type="number" style="width:100%" min="0" step="0.0001"'+mro+' value="'+(mt!=null?mt.taux:'')+'" placeholder="ex: 0.4739">'
            +'</div>'
          +'</div>'
          /* Actif */
          +'<label style="display:flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer">'
            +'<input id="ctax-actif" type="checkbox"'+(mt&&mt.actif!==false?' checked':'')+(mt===null?' checked':'')+mdis+'>Code taxe actif'
          +'</label>'
        +'</div>'
        +'<div style="padding:12px 16px;border-top:1px solid var(--line);display:flex;justify-content:flex-end;gap:8px">'
          +'<button class="b b-s" onclick="ctaxCloseModal()">Annuler</button>'
          +(!isV && editable ? '<button class="b b-p" onclick="ctaxSave()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px;margin-right:4px"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>Enregistrer</button>' : '')
        +'</div>'
      +'</div>'
      +'</div>';
  }

  return modal + entete + synchro + filtres + table;
});

var CAT_COMPTABLES = [
  {id:'60100', lib:'Achat local',    domaine:'Achat',  cptGen:'60100000', codeTaxe:'TVA20', actif:true},
  {id:'60200', lib:'Achat import',   domaine:'Achat',  cptGen:'60200000', codeTaxe:'EXON',  actif:true},
  {id:'70100', lib:'Vente grossiste',domaine:'Vente',  cptGen:'70100000', codeTaxe:'TVA20', actif:true},
  {id:'70200', lib:'Vente Export',   domaine:'Vente',  cptGen:'70200000', codeTaxe:'EXON',  actif:true},
  {id:'70300', lib:'Vente \u00e9picerie', domaine:'Vente',  cptGen:'70300000', codeTaxe:'TVA20', actif:true},
  /* Domaine Stock : compte de stock (classe 3) et compte de variation (classe 6), affect\u00e9s \u00e0 chaque D\u00c9P\u00d4T (Param\u00e9trage \u203a D\u00e9p\u00f4ts) */
  {id:'ST-MARCH', lib:'Stock de marchandises', domaine:'Stock', cptGen:'370000', cptVar:'603700', cptAna:'', actif:true},
  {id:'ST-QUAR',  lib:'Stock en quarantaine',  domaine:'Stock', cptGen:'370000', cptVar:'603700', cptAna:'QUARANTAINE', actif:true}
];
/* Sections analytiques (comptabilit\u00e9 analytique) : code \u00e0 5 chiffres, libell\u00e9, plan analytique (PLANS_ANA, Comptabilit\u00e9 \u203a Plans analytiques).
   Dimension en plus du plan comptable, plusieurs plans en parall\u00e8le. Lien des pi\u00e8ces (Informations g\u00e9n\u00e9rales) : code de section.
   20173 : valeur du lien AXELIAISON de TomStock (matrice d'import, 1 208 lignes de mouvements) ; les autres sections sont de d\u00e9monstration. */
var SECTIONS_ANA = [
  {code:'10100', lib:'Direction g\u00e9n\u00e9rale',        plan:'SERV', actif:true},
  {code:'10200', lib:'Service commercial',        plan:'SERV', actif:true},
  {code:'10300', lib:'Service logistique',        plan:'SERV', actif:true},
  {code:'10400', lib:'Administration et finances',plan:'SERV', actif:true},
  {code:'20173', lib:'Axe 20173 (reprise TomStock)', plan:'PROJ', actif:true},
  {code:'20174', lib:'Projet Alpha',              plan:'PROJ', actif:true},
  {code:'20175', lib:'Projet B\u00eata',               plan:'PROJ', actif:true},
  {code:'30101', lib:'Analakely',                 plan:'GEO',  actif:true},
  {code:'30102', lib:'Ivato',                     plan:'GEO',  actif:true},
  {code:'30201', lib:'Direction Toamasina',       plan:'GEO',  actif:true},
  {code:'30301', lib:'Direction Fort-Dauphin',    plan:'GEO',  actif:true},
  {code:'40100', lib:'Budget de fonctionnement',  plan:'BUDG', actif:true}
];
/* Cat\u00e9gorie comptable stock de chaque d\u00e9p\u00f4t (nouveau champ du d\u00e9p\u00f4t) : quarantaine \u00e0 part, sinon marchandises */
(DB.depots||[]).forEach(function(d){ if(d.catStock===undefined) d.catStock = d.type==='Quarantaine' ? 'ST-QUAR' : 'ST-MARCH'; });
/* Cat\u00e9gories comptables : lecture partag\u00e9e (fiche article, d\u00e9p\u00f4ts) */
window.ccatStock = function(){ return CAT_COMPTABLES.filter(function(c){ return c.domaine==='Stock' && c.actif!==false; }); };
window.ccatDe = function(id){ return CAT_COMPTABLES.find(function(c){ return c.id===id; }) || null; };
/* Utilisation d'une cat\u00e9gorie : d\u00e9p\u00f4ts (stock), affectations d'articles (par libell\u00e9, comme la fiche article), clients (vente) */
window.ccatUsage = function(c){
  var deps = c.domaine==='Stock' ? (DB.depots||[]).filter(function(d){ return d.catStock===c.id; }).map(function(d){ return d.c; }) : [];
  var arts = 0; if(typeof ART_EXT!=='undefined') Object.keys(ART_EXT).forEach(function(r){ if((ART_EXT[r].categoriesComptables||[]).some(function(x){ return x.type===c.domaine && x.categorie===c.lib; })) arts++; });
  var cls = c.domaine==='Vente' ? (DB.tiers||[]).filter(function(t){ return t.catCpt===c.lib || t.catCpt===c.id; }).length : 0;
  return {deps:deps, arts:arts, cls:cls, n:deps.length+arts+cls};
};

/* ─── Plan comptable général (comptes disponibles pour affectation article) ── */
var PLAN_COMPTABLE = [
  /* Classe 3 — Stocks (catégories comptables du domaine Stock) */
  {num:'310000', lib:'Matières premières et fournitures liées',classe:'3', type:'Stock'},
  {num:'320000', lib:'Autres approvisionnements',             classe:'3', type:'Stock'},
  {num:'350000', lib:'Stocks de produits',                    classe:'3', type:'Stock'},
  {num:'370000', lib:'Stocks de marchandises',                classe:'3', type:'Stock'},
  {num:'380000', lib:'Stocks en cours de route, en consignation', classe:'3', type:'Stock'},
  {num:'390000', lib:'Dépréciations des stocks',              classe:'3', type:'Stock'},
  /* Classe 6 — Charges */
  {num:'603700', lib:'Variation de stocks de marchandises',   classe:'6', type:'Charge'},
  {num:'601000', lib:'Achats de matières premières',          classe:'6', type:'Charge'},
  {num:'602000', lib:'Achats stockés — autres approv.',       classe:'6', type:'Charge'},
  {num:'603000', lib:'Variation de stocks — matières',        classe:'6', type:'Charge'},
  {num:'604000', lib:'Achats de prestations de services',     classe:'6', type:'Charge'},
  {num:'605000', lib:'Achats de matériels et équipements',    classe:'6', type:'Charge'},
  {num:'606000', lib:'Achats non stockés de matières',        classe:'6', type:'Charge'},
  {num:'607000', lib:'Achats de marchandises',                classe:'6', type:'Charge'},
  {num:'608000', lib:'Frais accessoires sur achats',          classe:'6', type:'Charge'},
  {num:'609000', lib:'Rabais, remises et ristournes obtenus', classe:'6', type:'Charge'},
  {num:'621000', lib:'Rémunérations du personnel ext.',       classe:'6', type:'Charge'},
  {num:'625000', lib:'Déplacements, missions, réceptions',    classe:'6', type:'Charge'},
  {num:'626000', lib:'Frais postaux et de télécommunication', classe:'6', type:'Charge'},
  {num:'627000', lib:'Services bancaires et assimilés',       classe:'6', type:'Charge'},
  {num:'628000', lib:'Divers frais et charges générales',     classe:'6', type:'Charge'},
  {num:'641000', lib:'Rémunérations du personnel',            classe:'6', type:'Charge'},
  {num:'645000', lib:'Charges sociales patronales',           classe:'6', type:'Charge'},
  {num:'661000', lib:"Charges d'int\u00e9r\u00eats",                   classe:'6', type:'Charge'},
  {num:'671000', lib:"Charges exceptionnelles sur op. gestion",classe:'6', type:'Charge'},
  {num:'681000', lib:'Dotations aux amortissements',          classe:'6', type:'Charge'},
  /* Classe 7 — Produits */
  {num:'701000', lib:'Ventes de produits finis',              classe:'7', type:'Produit'},
  {num:'702000', lib:'Ventes de produits intermédiaires',     classe:'7', type:'Produit'},
  {num:'703000', lib:'Ventes de produits résiduels',          classe:'7', type:'Produit'},
  {num:'704000', lib:'Travaux et prestations de services',    classe:'7', type:'Produit'},
  {num:'705000', lib:'\u00c9tudes et recherches factur\u00e9es',        classe:'7', type:'Produit'},
  {num:'706000', lib:'Prestations de services diverses',      classe:'7', type:'Produit'},
  {num:'707000', lib:'Ventes de marchandises',                classe:'7', type:'Produit'},
  {num:'708000', lib:'Produits des activités annexes',        classe:'7', type:'Produit'},
  {num:'709000', lib:'Rabais, remises et ristournes accordés',classe:'7', type:'Produit'},
  {num:'741000', lib:"Subventions d'exploitation",           classe:'7', type:'Produit'},
  {num:'751000', lib:'Redevances pour brevets et licences',   classe:'7', type:'Produit'},
  {num:'754000', lib:'Ristournes et remises rétroactives',    classe:'7', type:'Produit'},
  {num:'761000', lib:'Produits financiers',                   classe:'7', type:'Produit'},
  {num:'771000', lib:'Produits exceptionnels sur opérations', classe:'7', type:'Produit'},
  {num:'781000', lib:'Reprises sur amortissements',           classe:'7', type:'Produit'}
];

/* ─── Circuits logistiques (pour section logistique article) ── */
var CAT_LOGISTIQUES = [
  {id:'LOG-001', lib:'Livraison directe client'},
  {id:'LOG-002', lib:'Dépôt central — Sainte-Marie'},
  {id:'LOG-003', lib:'Dépôt Antananarivo'},
  {id:'LOG-004', lib:'Retrait sur place'}
];

/* ─── Écran Catégories comptables (/comptabilite/categories-comptables) */
var CCAT_S = {q:'', domaine:'', actif:''};
var CCAT_MODAL = {open:false, mode:'new', cur:null};

window.ccatOpenModal = function(mode, id){
  CCAT_MODAL.open = true; CCAT_MODAL.mode = mode; CCAT_MODAL.cur = id||null;
  if(S && S.route==='/comptabilite/categories-comptables'){ render(); var dd=document.getElementById('ccat-domaine'); if(dd) ccatDomaine(dd.value); }
};
window.ccatCloseModal = function(){
  CCAT_MODAL.open = false;
  if(S && S.route==='/comptabilite/categories-comptables') render();
};
window.ccatSave = function(){
  var id      = (document.getElementById('ccat-id')||{value:''}).value.trim();
  var lib     = (document.getElementById('ccat-lib')||{value:''}).value.trim();
  var domaine = (document.getElementById('ccat-domaine')||{value:'Vente'}).value;
  var stock   = domaine==='Stock';
  var cptGen  = (document.getElementById(stock?'ccat-cptstk':'ccat-cptgen')||{value:''}).value.trim();
  var cptVar  = stock ? (document.getElementById('ccat-cptvar')||{value:''}).value.trim() : '';
  var cptAna  = stock ? (document.getElementById('ccat-cptana')||{value:''}).value.trim().toUpperCase() : '';
  var codeTaxe= stock ? '' : (document.getElementById('ccat-codetaxe')||{value:''}).value.trim();
  var actif   = document.getElementById('ccat-actif') ? document.getElementById('ccat-actif').checked : true;
  id = id.toUpperCase();
  if(!lib){ toast('Libellé obligatoire','Nommez la catégorie comptable','err'); return; }
  if(!cptGen){ toast('Compte obligatoire', stock?'Choisissez le compte de stock (classe 3)':'Choisissez le compte général','err'); return; }
  if(stock && !cptVar){ toast('Compte obligatoire','Choisissez le compte de variation de stock (classe 6)','err'); return; }
  if(CCAT_MODAL.mode==='new'){
    if(!/^[A-Z0-9_-]{1,20}$/.test(id)){ toast('Code invalide','1 à 20 caractères : lettres, chiffres, tirets','err'); return; }
    if(CAT_COMPTABLES.some(function(c){ return c.id===id; })){ toast('Code déjà utilisé','La catégorie '+id+' existe déjà','err'); return; }
    CAT_COMPTABLES.push({id:id, lib:lib, domaine:domaine, cptGen:cptGen, cptVar:cptVar, cptAna:cptAna, codeTaxe:codeTaxe, actif:actif});
    toast('Nouvelle catégorie','Catégorie comptable « '+lib+' » ajoutée'+(stock?' · à affecter aux dépôts (Paramétrage › Dépôts)':''),'ok');
  } else {
    var c = CAT_COMPTABLES.find(function(x){ return x.id===CCAT_MODAL.cur; });
    if(!c) return;
    var u = ccatUsage(c);
    if(u.n && c.domaine!==domaine){ toast('Domaine non modifiable','Catégorie utilisée ('+u.n+' affectation(s)) : créez une nouvelle catégorie','err'); return; }
    if(u.deps.length && !actif){ toast('Désactivation impossible','Catégorie affectée aux dépôts '+u.deps.join(', ')+' : changez d\'abord leur catégorie comptable stock','err'); return; }
    var ancien = c.lib;
    c.lib=lib; c.domaine=domaine; c.cptGen=cptGen; c.cptVar=cptVar; c.cptAna=cptAna; c.codeTaxe=codeTaxe; c.actif=actif;
    /* les affectations des articles désignent la catégorie par son libellé : renommage répercuté */
    if(ancien!==lib && typeof ART_EXT!=='undefined') Object.keys(ART_EXT).forEach(function(r){ (ART_EXT[r].categoriesComptables||[]).forEach(function(x){ if(x.type===domaine && x.categorie===ancien) x.categorie=lib; }); });
    toast('Modification','Catégorie comptable « '+lib+' » mise à jour','ok');
  }
  CCAT_MODAL.open=false; render();
};
window.ccatDelete = function(id){
  var idx = CAT_COMPTABLES.findIndex(function(c){ return c.id===id; }); if(idx<0) return;
  var c = CAT_COMPTABLES[idx], u = ccatUsage(c);
  if(u.n){ toast('Suppression impossible','« '+c.lib+' » est utilisée : '+[u.deps.length?u.deps.length+' dépôt(s) ('+u.deps.join(', ')+')':'', u.arts?u.arts+' article(s)':'', u.cls?u.cls+' client(s)':''].filter(Boolean).join(', ')+' · désactivez-la ou retirez ces affectations','err'); return; }
  CAT_COMPTABLES.splice(idx,1); toast('Suppression','« '+c.lib+' » supprimée','ok',function(){ CAT_COMPTABLES.splice(idx,0,c); render(); }); render();
};
/* Fenêtre : champs propres au domaine (Achat / Vente : compte général + code taxe ; Stock : compte de stock + variation + analytique) */
window.ccatDomaine = function(v){
  ['ccat-bloc-av','ccat-bloc-stk'].forEach(function(b){ var e=document.getElementById(b); if(e) e.style.display = (b==='ccat-bloc-stk') === (v==='Stock') ? '' : 'none'; });
  var g=document.getElementById('ccat-cptgen'); if(g){ var cl=v==='Achat'?'6':'7'; Array.prototype.forEach.call(g.options,function(o){ if(o.value) o.hidden = o.getAttribute('data-cl')!==cl && !o.hasAttribute('data-cur'); }); }
};

xscr('/comptabilite/categories-comptables','Catégories comptables',['Comptabilité','Catégories comptables'],'CATALOGUE_CONSULTATION',function(){
  var L = CAT_COMPTABLES.slice();
  if(CCAT_S.q) L = L.filter(function(c){ return c.id.toLowerCase().includes(CCAT_S.q.toLowerCase()) || c.lib.toLowerCase().includes(CCAT_S.q.toLowerCase()); });
  if(CCAT_S.domaine) L = L.filter(function(c){ return c.domaine===CCAT_S.domaine; });
  if(CCAT_S.actif==='oui') L = L.filter(function(c){ return c.actif!==false; });
  if(CCAT_S.actif==='non') L = L.filter(function(c){ return c.actif===false; });

  var entete = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:6px">'
    +'<div>'
      +'<h3 style="margin:0;font-size:17px;font-weight:700;display:flex;align-items:center;gap:10px">Catégories comptables'
      +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+CAT_COMPTABLES.length+'</span>'
      +'</h3>'
      +'<p style="margin:4px 0 0;font-size:12.5px;color:var(--ink-3)">Comptabilité · ventilation des articles en achat et vente (affectées aux articles et aux clients) et en stock (affectées à chaque dépôt, comptes repris par la fiche article).</p>'
    +'</div>'
    +(can('CATALOGUE_GESTION') ? '<button class="b b-p" onclick="ccatOpenModal(\'new\')">+ Nouvelle catégorie comptable</button>' : '')
    +'</div>';

  var filtres = '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
      +'<input class="inp" style="width:100%" placeholder="Code ou libellé…" value="'+esc(CCAT_S.q)+'" oninput="CCAT_S.q=this.value;render()"></div>'
    +'<div style="min-width:180px"><label class="label-sm">DOMAINE</label>'
      +'<select class="inp" onchange="CCAT_S.domaine=this.value;render()"><option value="">Tous les domaines</option>'
      +'<option value="Achat"'+(CCAT_S.domaine==='Achat'?' selected':'')+'>Achat</option>'
      +'<option value="Vente"'+(CCAT_S.domaine==='Vente'?' selected':'')+'>Vente</option>'
      +'<option value="Stock"'+(CCAT_S.domaine==='Stock'?' selected':'')+'>Stock</option>'
      +'</select></div>'
    +'<div style="min-width:160px"><label class="label-sm">ÉTAT</label>'
      +'<select class="inp" onchange="CCAT_S.actif=this.value;render()"><option value="">Tous les états</option>'
      +'<option value="oui"'+(CCAT_S.actif==='oui'?' selected':'')+'>Active</option>'
      +'<option value="non"'+(CCAT_S.actif==='non'?' selected':'')+'>Inactive</option>'
      +'</select></div>'
    +'</div>';

  var tbody = L.map(function(c){
    var actif = c.actif !== false;
    return '<tr>'
      +'<td><span style="display:inline-block;width:28px;height:28px;border-radius:6px;background:var(--primary-10,#e8f5ef);color:var(--primary);font-weight:700;font-size:12px;text-align:center;line-height:28px">'+esc(c.id.slice(0,1))+'</span></td>'
      +'<td class="mono" style="font-size:12px">'+esc(c.id)+'</td>'
      +'<td>'+esc(c.lib)+'</td>'
      +'<td>'+esc(c.domaine)+'</td>'
      +'<td class="mono" style="font-size:12px">'+(c.domaine==='Stock' ? 'Stock '+esc(c.cptGen||'—')+'<br>Variation '+esc(c.cptVar||'—')+(c.cptAna?'<br><span style="font-family:inherit;color:var(--ink-3)">Analytique '+esc(c.cptAna)+'</span>':'') : esc(c.cptGen||'—'))+'</td>'
      +'<td>'+(c.domaine==='Stock' ? '<span style="color:var(--ink-3)">—</span>' : esc(c.codeTaxe||'—'))+'</td>'
      +'<td style="font-size:12px">'+(function(u){ return u.n ? [u.deps.length?'<b>'+u.deps.length+'</b> dépôt(s) <span style="color:var(--ink-3)">'+esc(u.deps.join(', '))+'</span>':'', u.arts?'<b>'+u.arts+'</b> article(s)':'', u.cls?'<b>'+u.cls+'</b> client(s)':''].filter(Boolean).join('<br>') : '<span style="color:var(--ink-3)">'+(c.domaine==='Stock'?'Aucun dépôt':'Non utilisée')+'</span>'; })(ccatUsage(c))+'</td>'
      +'<td>'+(actif ? '<span class="chip ok" style="display:inline-flex;align-items:center;gap:4px"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--ok)"></span>Active</span>' : '<span class="chip" style="background:var(--bg-2);color:var(--ink-3)">Inactive</span>')+'</td>'
      +'<td class="act">'
      +(can('CATALOGUE_CONSULTATION') ? '<button class="b b-s b-sm" onclick="ccatOpenModal(\'view\',\''+esc(c.id)+'\')">👁</button>' : '')
      +(can('CATALOGUE_GESTION')      ? '<button class="b b-s b-sm" onclick="ccatOpenModal(\'edit\',\''+esc(c.id)+'\')">✎</button>' : '')
      +(can('CATALOGUE_GESTION')      ? '<button class="b b-s b-sm" style="color:var(--err)" onclick="ccatDelete(\''+esc(c.id)+'\')">🗑</button>' : '')
      +'</td></tr>';
  }).join('');

  var table = '<div class="card" style="padding:0;overflow:hidden"><div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%"><thead><tr>'
    +'<th></th><th>CODE</th><th>LIBELLÉ</th><th>DOMAINE</th><th>COMPTES</th><th>CODE TAXE</th><th>UTILISATION</th><th>ÉTAT</th><th>ACTIONS</th>'
    +'</tr></thead><tbody>'+tbody+'</tbody></table></div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +'1 à '+L.length+' sur '+L.length+' résultats'
    +'<span style="float:right">Par page <select class="inp" style="display:inline-block;width:60px;padding:1px 4px;font-size:12px"><option>10</option><option>25</option><option>50</option></select>'
    +' &lt; <b>1</b> &gt;</span>'
    +'</div></div>';

  /* Modal */
  var modal = '';
  if(CCAT_MODAL.open){
    var mc = CCAT_MODAL.cur ? CAT_COMPTABLES.find(function(c){ return c.id===CCAT_MODAL.cur; }) : null;
    var isV = CCAT_MODAL.mode==='view';
    var mdis = isV ? ' disabled' : (can('CATALOGUE_GESTION') ? '' : ' disabled');
    var mro  = isV ? ' readonly' : (can('CATALOGUE_GESTION') ? '' : ' readonly');
    var mTitle = CCAT_MODAL.mode==='new' ? 'Nouvelle catégorie comptable' : CCAT_MODAL.mode==='edit' ? 'Modifier la catégorie comptable' : 'Catégorie comptable';
    modal = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
      +'<div class="card" style="width:540px;max-width:95vw;max-height:92vh;overflow-y:auto;padding:0">'
      +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
        +'<b style="font-size:15px">'+mTitle+'</b>'
        +'<button onclick="ccatCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">✕</button>'
      +'</div>'
      +'<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
        +'<div><label class="label-sm">CODE *</label>'
          +'<input id="ccat-id" class="inp" style="width:100%"'+(mc?' readonly':'')+(mc?'':mro)+' value="'+(mc?esc(mc.id):'')+'" placeholder="ex: 70600">'
          +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">20 caractères maximum, enregistré en majuscules</div>'
        +'</div>'
        +'<div><label class="label-sm">LIBELLÉ *</label>'
          +'<input id="ccat-lib" class="inp" style="width:100%"'+mro+' value="'+(mc?esc(mc.lib):'')+'" placeholder="ex: Ventes — Accessoires">'
        +'</div>'
        +'<div><label class="label-sm">DOMAINE *</label>'
          +'<select id="ccat-domaine" class="inp" style="width:100%"'+mdis+' onchange="ccatDomaine(this.value)">'
          +['Achat','Vente','Stock'].map(function(d){ return '<option value="'+d+'"'+((mc?mc.domaine:'Vente')===d?' selected':'')+'>'+d+'</option>'; }).join('')
          +'</select>'
        +'</div>'
        +(function(){ var dom=mc?mc.domaine:'Vente', plan=typeof PLAN_COMPTABLE!=='undefined'?PLAN_COMPTABLE:[], taxes=typeof CAT_TAXES!=='undefined'?CAT_TAXES:[];
          /* liste de comptes d'une classe ; la valeur enregistrée reste proposée même hors du plan */
          var opts=function(cls, cur, filtre){ var L=plan.filter(function(c){ return cls.indexOf(c.classe)>=0 && (!filtre||filtre(c)); });
            return '<option value="">— Sélectionner un compte —</option>'+(cur&&!L.some(function(c){ return c.num===cur; })?'<option value="'+esc(cur)+'" data-cur selected>'+esc(cur)+' — compte enregistré</option>':'')
              +L.map(function(c){ return '<option value="'+esc(c.num)+'" data-cl="'+c.classe+'"'+(c.num===cur?' selected':'')+'>'+esc(c.num+' — '+c.lib)+'</option>'; }).join(''); };
          return '<div id="ccat-bloc-av"'+(dom==='Stock'?' style="display:none"':'')+'>'
              +'<div><label class="label-sm">COMPTE GÉNÉRAL *</label><select id="ccat-cptgen" class="inp" style="width:100%"'+mdis+'>'+opts(['6','7'], mc&&mc.domaine!=='Stock'?mc.cptGen:'')+'</select>'
              +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">Achat : classe 6 · Vente : classe 7. Repris par défaut dans les affectations des articles.</div></div>'
              +'<div style="margin-top:12px"><label class="label-sm">CODE TAXE</label><select id="ccat-codetaxe" class="inp" style="width:100%"'+mdis+'><option value="">— Aucun —</option>'
              +taxes.map(function(t){ return '<option value="'+esc(t.id)+'"'+(mc&&mc.codeTaxe===t.id?' selected':'')+'>'+esc(t.id+' — '+t.lib)+'</option>'; }).join('')+'</select></div></div>'
            +'<div id="ccat-bloc-stk"'+(dom==='Stock'?'':' style="display:none"')+'>'
              +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
              +'<div><label class="label-sm">COMPTE DE STOCK *</label><select id="ccat-cptstk" class="inp" style="width:100%"'+mdis+'>'+opts(['3'], mc&&mc.domaine==='Stock'?mc.cptGen:'')+'</select></div>'
              +'<div><label class="label-sm">COMPTE DE VARIATION *</label><select id="ccat-cptvar" class="inp" style="width:100%"'+mdis+'>'+opts(['6'], mc?mc.cptVar:'', function(c){ return /^603/.test(c.num); })+'</select></div></div>'
              +'<div style="margin-top:12px"><label class="label-sm">SECTION ANALYTIQUE</label><input id="ccat-cptana" class="inp" style="width:100%"'+mro+' value="'+esc(mc&&mc.cptAna||'')+'" placeholder="facultatif, ex. QUARANTAINE"></div>'
              +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:6px">La catégorie Stock s\'affecte à chaque <b>dépôt</b> (Paramétrage › Dépôts) ; la fiche article peut remplacer ses comptes pour un article (onglet Taxe et comptabilité).</div>'
              +(mc?'<div style="font-size:11.5px;margin-top:6px">Dépôts : <b>'+esc(ccatUsage(mc).deps.join(', ')||'aucun')+'</b></div>':'')
            +'</div>'; })()
        +'<label style="display:flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer">'
          +'<input id="ccat-actif" type="checkbox"'+(mc&&mc.actif!==false?' checked':'')+(mc===null?' checked':'')+mdis+'>Catégorie active'
        +'</label>'
      +'</div>'
      +'<div style="padding:12px 16px;border-top:1px solid var(--line);display:flex;justify-content:flex-end;gap:8px">'
        +'<button class="b b-s" onclick="ccatCloseModal()">Annuler</button>'
        +(!isV && can('CATALOGUE_GESTION') ? '<button class="b b-p" onclick="ccatSave()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px;margin-right:4px"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>Enregistrer</button>' : '')
      +'</div>'
      +'</div>'
      +'</div>';
  }

  return modal + entete + filtres + table;
});


/* ══════════════════════════════════════════════════════════════════
   FICHE ARTICLE — onglet « Tarif » (remplace « Fournisseur article »)
   Sous-onglets : Tarifs client | Tarifs fournisseur
   - Tarifs client      : mêmes grilles que Catalogue › Tarifs (source unique)
   - Tarifs fournisseur : ancien contenu de l'onglet « Fournisseur article »
   ══════════════════════════════════════════════════════════════════ */

/* ─── Grilles tarifaires (source unique partagée avec Catalogue › Tarifs) ───
   Si l'écran Catalogue › Tarifs déclare déjà ces grilles, réutiliser sa variable
   et supprimer ce bloc par défaut. */
var TARIF_GRILLES = (typeof TARIF_GRILLES!=='undefined') ? TARIF_GRILLES : [
  {code:'STANDARD',  lib:'Tarif de base', sub:'Prix catalogue public',       coef:100, clients:0,  defaut:true,  actif:true},
  {code:'DETAIL',    lib:'Détail',        sub:'Clients particuliers et boutiques', coef:100, clients:12, defaut:false, actif:true},
  {code:'DEMI-GROS', lib:'Demi-gros',     sub:'Revendeurs — volume moyen',   coef:90,  clients:5,  defaut:false, actif:true},
  {code:'GROS',      lib:'Gros / B2B',    sub:'Grossistes et grands comptes', coef:80, clients:3,  defaut:false, actif:true}
];

/* ─── État onglet Tarif ─── */
var ART_TARIF_S = {sub:'client'};

window.artTarifSetSub = function(s){ ART_TARIF_S.sub=s; render(); };

/* Prix d'un article pour une grille : prix particulier (ART_EXT[ref].tarifs[code]) sinon prix fiche × coefficient.
   Fonction réutilisable par Catalogue › Tarifs (« Aperçu des prix par grille ») → synchronisation dans les deux sens. */
window.artPrixGrille = function(ref, code, prixBase){
  var ext = (typeof ART_EXT!=='undefined' && ART_EXT[ref]) ? ART_EXT[ref] : null;
  var g = TARIF_GRILLES.find(function(x){ return x.code===code; });
  if(ext && ext.tarifs && ext.tarifs[code]!=null) return {prix:ext.tarifs[code], particulier:true};
  return {prix:Math.round((prixBase||0)*(g?g.coef:100)/100), particulier:false};
};

window.artTarifSaveClient = function(ref, code, v){
  var ext = ART_EXT[ref]; if(!ext) return;
  ext.tarifs = ext.tarifs || {};
  var n = parseFloat(String(v).replace(/\s/g,'').replace(',','.'));
  if(isNaN(n) || v==='') delete ext.tarifs[code]; else ext.tarifs[code]=n;
  render();
};

window.artTarifSaveFourn = function(ref, i, champ, v){
  var f = (ART_EXT[ref]||{}).fournisseurs; if(!f || !f[i]) return;
  var n = parseFloat(String(v).replace(/\s/g,'').replace(',','.'));
  f[i][champ] = isNaN(n) ? 0 : n;
  render();
};

window.artTarifFournPrincipal = function(ref, i){
  var f = (ART_EXT[ref]||{}).fournisseurs; if(!f) return;
  f.forEach(function(x, k){ x.principal = (k===i); });
  toast('Fournisseur principal','« '+f[i].lib+' » défini comme fournisseur principal.');
  render();
};

window.artTarifFournSupprimer = function(ref, i){
  var f = (ART_EXT[ref]||{}).fournisseurs; if(!f || !f[i]) return;
  var lib = f[i].lib; f.splice(i,1);
  if(f.length && !f.some(function(x){ return x.principal; })) f[0].principal = true;
  toast('Suppression','Tarif fournisseur « '+lib+' » supprimé.');
  render();
};

/* Icônes d'action — même gabarit (bouton 28×28, SVG 14×14, colonne centrée) → alignement vertical uniforme */
var ART_TARIF_ICO = {
  star:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
  trash:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>',
  link:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>'
};
var ART_TARIF_BTN = 'class="b b-s b-sm" style="width:28px;height:28px;padding:0;display:inline-flex;align-items:center;justify-content:center"';

/* Corps de l'onglet « Tarif » — à appeler depuis la fiche article à la place de l'ancien corps « Fournisseur article ».
   ref = référence article (ex. 'ART-00412'), prixBase = prix de vente de la fiche, editable = droit de modification */
window.artTarifTabHtml = function(ref, prixBase, editable){
  var ext  = (typeof ART_EXT!=='undefined' && ART_EXT[ref]) ? ART_EXT[ref] : {};
  var sub  = ART_TARIF_S.sub;
  var dis  = editable ? '' : ' disabled';

  var sous = '<div style="display:flex;gap:6px;margin-bottom:12px">'
    +['client','fourn'].map(function(k){
      var on = sub===k;
      return '<button class="b '+(on?'b-p':'b-s')+' b-sm" onclick="artTarifSetSub(\''+k+'\')">'+(k==='client'?'Tarifs client':'Tarifs fournisseur')+'</button>';
    }).join('')
    +'</div>';

  /* ── Tarifs client ── */
  if(sub==='client'){
    var tbodyC = TARIF_GRILLES.filter(function(g){ return g.actif; }).map(function(g){
      var p = artPrixGrille(ref, g.code, prixBase);
      var base = g.code==='STANDARD';
      return '<tr>'
        +'<td><span class="mono" style="font-size:12px">'+esc(g.code)+'</span></td>'
        +'<td><b>'+esc(g.lib)+'</b>'+(g.defaut?' <span style="color:var(--ok);font-size:11px">● par défaut</span>':'')
          +'<div style="font-size:11.5px;color:var(--ink-3)">'+esc(g.sub)+'</div></td>'
        +'<td style="text-align:right">'+g.coef+' %</td>'
        +'<td style="text-align:right">'+(base
          ? '<b>'+Number(prixBase||0).toLocaleString('fr-FR')+' Ar</b>'
          : '<input class="inp" style="width:120px;text-align:right"'+dis+' value="'+(p.particulier?p.prix:'')+'" placeholder="'+p.prix.toLocaleString('fr-FR')+'" onchange="artTarifSaveClient(\''+esc(ref)+'\',\''+esc(g.code)+'\',this.value)">')
        +'</td>'
        +'<td>'+(base?'<span style="color:var(--ink-3)">Prix de la fiche</span>':(p.particulier?'<span style="color:var(--primary);font-weight:600">Prix particulier</span>':'<span style="color:var(--ink-3)">Coefficient</span>'))+'</td>'
        +'<td class="act" style="width:44px;text-align:center"></td>'
        +'</tr>';
    }).join('');
    return '<div class="card" style="padding:0;overflow:hidden">'
      +'<div style="padding:12px 16px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--line)">'
        +'<b style="font-size:13.5px">Tarifs client</b>'
        +'<a href="#/catalogue/tarifs" '+ART_TARIF_BTN.replace('width:28px','width:auto;padding:0 10px;gap:6px;width:auto')+' title="Ouvrir Catalogue › Tarifs">'+ART_TARIF_ICO.link+'<span>Catalogue › Tarifs</span></a>'
      +'</div>'
      +sous.replace('margin-bottom:12px','margin:12px 16px')
      +'<div style="overflow-x:auto"><table class="tbl" style="width:100%"><thead><tr>'
        +'<th>CODE</th><th>GRILLE</th><th style="text-align:right">COEFFICIENT</th><th style="text-align:right">PRIX DE VENTE (Ar)</th><th>ORIGINE</th><th></th>'
      +'</tr></thead><tbody>'+tbodyC+'</tbody></table></div>'
      +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
        +TARIF_GRILLES.filter(function(g){ return g.actif; }).length+' grille(s) active(s)'
      +'</div></div>';
  }

  /* ── Tarifs fournisseur (ancien onglet « Fournisseur article ») ── */
  var F = ext.fournisseurs || [];
  var tbodyF = F.map(function(f, i){
    return '<tr>'
      +'<td><span class="mono" style="font-size:12px">'+esc(f.id)+'</span></td>'
      +'<td><b>'+esc(f.lib)+'</b>'+(f.principal?' <span style="color:var(--ok);font-size:11px">● principal</span>':'')+'</td>'
      +'<td class="mono" style="font-size:12.5px">'+esc(f.refArt||'—')+'</td>'
      +'<td style="text-align:right"><input class="inp" style="width:110px;text-align:right"'+dis+' value="'+f.prix+'" onchange="artTarifSaveFourn(\''+esc(ref)+'\','+i+',\'prix\',this.value)"> Ar</td>'
      +'<td>'+f.qteAchat+' '+esc(f.uniteAchatAbr)+' = '+f.qteVente+' u. vente</td>'
      +'<td style="text-align:right"><input class="inp" style="width:60px;text-align:right"'+dis+' value="'+f.delai+'" onchange="artTarifSaveFourn(\''+esc(ref)+'\','+i+',\'delai\',this.value)"> j</td>'
      +'<td class="act" style="width:44px;text-align:center">'
        +(editable && !f.principal ? '<button '+ART_TARIF_BTN+' title="Définir comme principal" onclick="artTarifFournPrincipal(\''+esc(ref)+'\','+i+')">'+ART_TARIF_ICO.star+'</button>' : '')
      +'</td>'
      +'<td class="act" style="width:44px;text-align:center">'
        +(editable ? '<button '+ART_TARIF_BTN+' title="Supprimer" onclick="artTarifFournSupprimer(\''+esc(ref)+'\','+i+')">'+ART_TARIF_ICO.trash+'</button>' : '')
      +'</td>'
      +'</tr>';
  }).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--ink-3);padding:16px">Aucun fournisseur pour cet article</td></tr>';
  return '<div class="card" style="padding:0;overflow:hidden">'
    +'<div style="padding:12px 16px;border-bottom:1px solid var(--line)"><b style="font-size:13.5px">Tarifs fournisseur</b></div>'
    +sous.replace('margin-bottom:12px','margin:12px 16px')
    +'<div style="overflow-x:auto"><table class="tbl" style="width:100%"><thead><tr>'
      +'<th>CODE</th><th>FOURNISSEUR</th><th>RÉF. FOURNISSEUR</th><th style="text-align:right">PRIX D\'ACHAT</th><th>CONDITIONNEMENT ACHAT</th><th style="text-align:right">DÉLAI</th><th></th><th></th>'
    +'</tr></thead><tbody>'+tbodyF+'</tbody></table></div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'+F.length+' fournisseur(s)</div>'
  +'</div>';
};
