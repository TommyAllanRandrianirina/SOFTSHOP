/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — CATALOGUE
   Articles — liste enrichie + fiche avec sections collapsibles.
   ══════════════════════════════════════════════════════════════════ */

/* ─── État fiche article ─────────────────────────────────────────── */
var ART = {
  mode:'list',
  cur:null,
  tab:'fiche',
  open:{identification:true, classement:true, taxe:false, logistique:false, stock:true, composition:true}
};

window.artToggle = function(sec){
  ART.open[sec] = !ART.open[sec];
  if(S && S.route==='/catalogue/articles') render();
};

window.artTab = function(t){
  ART.tab = t;
  if(S && S.route==='/catalogue/articles') render();
};

window.artNatureChange = function(val){
  if(typeof window.ART_EXT_CUR === 'undefined' || !window.ART_EXT_CUR) window.ART_EXT_CUR = {};
  window.ART_EXT_CUR.nature = val;
  if(S && S.route==='/catalogue/articles') render();
};

function artCard(id, title, content, icon, badge){
  var open = ART.open.hasOwnProperty(id) ? ART.open[id] : true;
  var ico  = icon || '';
  var bdg  = badge ? '<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:1px 7px;border-radius:10px;margin-left:6px">'+badge+'</span>' : '';
  var chevUp = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>';
  var chevDn = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';
  return '<div class="card pad0 da-coll-card" id="art-sec-'+id+'">'
    +'<div class="ch da-coll-ch" onclick="artToggle(\''+id+'\')" style="cursor:pointer;user-select:none;display:flex;align-items:center;justify-content:space-between;padding:10px 14px">'
    +'<span style="display:flex;align-items:center;gap:8px">'+ico+'<b>'+title+'</b>'+bdg+'</span>'
    +(open ? chevUp : chevDn)
    +'</div>'
    +'<div class="da-coll-body" style="display:'+(open?'block':'none')+'">'+content+'</div>'
    +'</div>';
}

var ART_S = {q:'', cat:'', actif:'', gamme:''};

function htmlArtList(){
  var L = DB.articles.slice();
  if(ART_S.q) L = L.filter(function(a){ return a.r.toLowerCase().includes(ART_S.q.toLowerCase()) || a.d.toLowerCase().includes(ART_S.q.toLowerCase()); });
  if(ART_S.cat) L = L.filter(function(a){ return a.c === ART_S.cat; });
  if(ART_S.gamme) L = L.filter(function(a){ var e=ART_EXT[a.r]; return e && e.gamme===ART_S.gamme; });
  if(ART_S.actif==='oui') L = L.filter(function(a){ var e=ART_EXT[a.r]; return !e || e.actif!==false; });
  if(ART_S.actif==='non') L = L.filter(function(a){ var e=ART_EXT[a.r]; return e && e.actif===false; });
  var cats = [];
  DB.articles.forEach(function(a){ if(cats.indexOf(a.c)<0) cats.push(a.c); });

  var entete = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<h3 style="margin:0;font-size:17px;font-weight:700">Articles / Produits</h3>'
    +'<span style="background:var(--primary);color:var(--inv);font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px">'+DB.articles.length+'</span>'
    +'</div>'
    +'<div style="display:flex;gap:8px">'
    +(can('CATALOGUE_GESTION') ? '<button class="b b-p" onclick="ART.mode=\'new\';ART.cur=null;window.ART_EXT_CUR=null;render()">+ Nouvel article</button>' : '')
    +(can('IMPORT_DONNEES') ? '<button class="b b-s" onclick="go(\'/parametrage/imports\')">Importer</button>' : '')
    +'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>'
    +'</div>'
    +'</div>';

  var filtres = '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="flex:1;min-width:200px"><label class="label-sm">RECHERCHE</label>'
    +'<input class="inp" style="width:100%" placeholder="Référence, désignation…" value="'+esc(ART_S.q)+'" oninput="ART_S.q=this.value;render()"></div>'
    +'<div style="min-width:160px"><label class="label-sm">CATÉGORIE</label>'
    +'<select class="inp" onchange="ART_S.cat=this.value;render()"><option value="">Toutes</option>'
    +cats.map(function(c){ return '<option'+(ART_S.cat===c?' selected':'')+'>'+esc(c)+'</option>'; }).join('')
    +'</select></div>'
    +'<div style="min-width:160px"><label class="label-sm">GAMME</label>'
    +'<select class="inp" onchange="ART_S.gamme=this.value;render()"><option value="">Toutes</option>'
    +(typeof CAT_GAMMES !== 'undefined' ? CAT_GAMMES.map(function(g){ return '<option value="'+esc(g.id)+'"'+(ART_S.gamme===g.id?' selected':'')+'>'+esc(g.lib)+'</option>'; }).join('') : '')
    +'</select></div>'
    +'<div style="min-width:140px"><label class="label-sm">ÉTAT</label>'
    +'<select class="inp" onchange="ART_S.actif=this.value;render()"><option value="">Tous</option>'
    +'<option value="oui"'+(ART_S.actif==='oui'?' selected':'')+'>Actifs</option>'
    +'<option value="non"'+(ART_S.actif==='non'?' selected':'')+'>Inactifs</option>'
    +'</select></div></div>';

  var tbody = L.map(function(a){
    var ext   = (typeof ART_EXT !== 'undefined' && ART_EXT[a.r]) ? ART_EXT[a.r] : {};
    var gamme = (typeof CAT_GAMMES !== 'undefined' ? CAT_GAMMES.find(function(g){ return g.id===ext.gamme; }) : null);
    var marge = a.pv && a.cmup ? Math.round((a.pv-a.cmup)/a.pv*100) : null;
    var seuil = ext.seuil || 0;
    var stockBad = a.q !== null && a.q <= seuil;
    var margeBad = marge !== null && marge < 10;
    var actif    = ext.actif !== false;
    var natMap   = {pack_propre:'Pack', pack_somme:'Pack∑'};
    var natureLbl= natMap[ext.nature] || '';
    return '<tr style="cursor:pointer" onclick="ART.cur=\''+esc(a.r)+'\';ART.mode=\'edit\';window.ART_EXT_CUR=null;render()">'
      +'<td><span class="mono" style="font-size:12px">'+esc(a.r)+'</span>'
      +(ext.cb?'<br><span style="font-size:11px;color:var(--ink-3)">'+esc(ext.cb)+'</span>':'')
      +(natureLbl?'<span style="margin-left:4px;font-size:10px;padding:1px 5px;border-radius:4px;background:#fff3cd;color:#856404">'+natureLbl+'</span>':'')
      +'</td>'
      +'<td>'+esc(a.d)+'</td>'
      +'<td>'+esc(a.c)+'</td>'
      +'<td>'+(gamme ? esc(gamme.lib) : '<span style="color:var(--ink-4)">—</span>')+'</td>'
      +'<td style="text-align:right">'+F(a.pv)+' Ar</td>'
      +'<td style="text-align:right">'+F(a.cmup)+' Ar</td>'
      +'<td style="text-align:right;color:'+(margeBad?'var(--err)':'inherit')+'">'+(marge!==null?marge+'%':'—')+'</td>'
      +'<td style="text-align:right;color:'+(stockBad?'var(--err)':'inherit')+'">'+(a.q!==null?FQ(a.q):'—')+'</td>'
      +'<td>'+(actif?'<span class="chip ok">Actif</span>':'<span class="chip" style="background:var(--bg-2);color:var(--ink-3)">Inactif</span>')+'</td>'
      +'<td class="act">'
      +(can('CATALOGUE_GESTION')
        ? '<button class="b b-s b-sm" onclick="event.stopPropagation();ART.cur=\''+esc(a.r)+'\';ART.mode=\'edit\';window.ART_EXT_CUR=null;render()">Modifier</button>'
        : '<button class="b b-s b-sm" onclick="event.stopPropagation();ART.cur=\''+esc(a.r)+'\';ART.mode=\'edit\';window.ART_EXT_CUR=null;render()">Voir</button>')
      +'</td></tr>';
  }).join('');

  return '<div>'+entete+filtres
    +'<div class="card" style="padding:0;overflow:hidden"><div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%"><thead><tr>'
    +'<th>Référence</th><th>Désignation</th><th>Catégorie</th><th>Gamme</th>'
    +'<th style="text-align:right">Prix vente</th><th style="text-align:right">CMUP</th>'
    +'<th style="text-align:right">Marge</th><th style="text-align:right">Stock</th>'
    +'<th>État</th><th></th>'
    +'</tr></thead><tbody>'+tbody+'</tbody></table></div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +L.length+' article(s) · '+L.filter(function(a){ var e=ART_EXT[a.r]; return !e||e.actif!==false; }).length+' actif(s)'
    +'</div></div></div>';
}

function htmlArtFiche(){
  var isNew = ART.mode==='new';
  var a = isNew ? {r:'',d:'',c:'',u:'',pv:0,cmup:0,q:0,s:0,tva:20}
                : (DB.articles.find(function(x){ return x.r===ART.cur; }) || {r:'',d:'',c:'',u:'',pv:0,cmup:0,q:0,s:0,tva:20});
  var extBase = isNew
    ? {cb:'',nature:'simple',gamme:'',compteAchat:'',compteVente:'',suivi:true,actif:true,modeStock:'cmup',seuil:0,logistique:[],fournisseurs:[],consigneRef:'',consigneValeur:null,consigneAuto:true,composition:[{art:'',qte:1}]}
    : ((typeof ART_EXT !== 'undefined' && ART_EXT[a.r]) ? ART_EXT[a.r] : {cb:'',nature:'simple',gamme:'',compteAchat:'',compteVente:'',suivi:true,actif:true,modeStock:'cmup',seuil:0,logistique:[],fournisseurs:[],consigneRef:'',consigneValeur:null,consigneAuto:true,composition:[{art:'',qte:1}]});
  if(!extBase.composition) extBase.composition = [{art:'',qte:1}];
  if(!extBase.logistique)   extBase.logistique   = [];
  if(!extBase.fournisseurs) extBase.fournisseurs = [];
  if(extBase.consigneAuto === undefined) extBase.consigneAuto = true;
  if(!extBase.modeStock)   extBase.modeStock   = extBase.lot ? 'lot' : 'cmup';
  var ext = (typeof window.ART_EXT_CUR !== 'undefined' && window.ART_EXT_CUR) ? window.ART_EXT_CUR : extBase;
  if(!ext.composition)  ext.composition  = [{art:'',qte:1}];
  if(!ext.modeStock)    ext.modeStock    = 'cmup';
  if(!ext.fournisseurs) ext.fournisseurs = [];
  if(ext.consigneAuto === undefined) ext.consigneAuto = true;
  var nature = ext.nature || 'simple';
  var isPack = nature === 'pack_propre' || nature === 'pack_somme';
  var editable = can('CATALOGUE_GESTION');
  var cats  = []; DB.articles.forEach(function(x){ if(cats.indexOf(x.c)<0) cats.push(x.c); });
  var units  = typeof CAT_UNITES    !== 'undefined' ? CAT_UNITES    : [];
  var gammes = typeof CAT_GAMMES    !== 'undefined' ? CAT_GAMMES    : [];
  var catCpt = typeof CAT_COMPTABLES!== 'undefined' ? CAT_COMPTABLES: [];
  var logOpts= typeof CAT_LOGISTIQUES!=='undefined' ? CAT_LOGISTIQUES: [];
  var ro  = editable ? '' : ' readonly';
  var dis = editable ? '' : ' disabled';

  var titre = '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px">'
    +'<div style="display:flex;align-items:center;gap:10px">'
    +'<button class="b b-s" onclick="ART.mode=\'list\';window.ART_EXT_CUR=null;render()">← Retour</button>'
    +'<h3 style="margin:0;font-size:17px;font-weight:700">'+(isNew ? 'Nouvel article' : esc(a.d))+'</h3>'
    +(isNew ? '' : '<span class="mono" style="font-size:12px;color:var(--ink-3);background:var(--bg-2);padding:2px 8px;border-radius:6px">'+esc(a.r)+'</span>')
    +(isPack ? '<span style="font-size:12px;padding:2px 8px;border-radius:6px;background:#fff3cd;color:#856404;font-weight:600">Pack</span>' : '')
    +'</div>'
    +(editable ? '<div style="display:flex;gap:8px">'
      +'<button class="b b-s" onclick="ART.mode=\'list\';window.ART_EXT_CUR=null;render()">Annuler</button>'
      +'<button class="b b-p" onclick="toast(\''+(isNew?'Créé':'Enregistré')+'\',\''+(isNew?'Nouvel article créé.':'Fiche mise à jour.')+'\')">'+(isNew?'Créer':'Enregistrer')+'</button>'
      +'</div>' : '')
    +'</div>';

  /* ── Identification ── */
  var secIdent = '<div style="padding:14px">'
    +'<div style="display:flex;gap:16px;align-items:flex-start;margin-bottom:12px">'
    +'<div style="flex-shrink:0">'
      +'<div style="width:96px;height:96px;border-radius:10px;border:2px dashed var(--line);background:var(--bg-2);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;cursor:'+(editable?'pointer':'default')+'" '+(editable?'onclick="document.getElementById(\'art-img-input\').click()"':'')+'>'
        +'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--ink-4)" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>'
        +'<span style="font-size:10px;color:var(--ink-3);margin-top:4px;text-align:center;padding:0 6px">'+(editable?'Ajouter<br>une image':'Aucune image')+'</span>'
      +'</div>'
      +(editable ? '<input type="file" id="art-img-input" accept="image/*" style="display:none" onchange="artImgPreview(this)">' : '')
    +'</div>'
    +'<div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:12px">'
      +'<div><label class="label-sm">RÉFÉRENCE *</label>'
        +(isNew ? '<input class="inp" style="width:100%" value="'+esc(a.r)+'" placeholder="ART-XXXXX">'
                : '<input class="inp" style="width:100%;background:var(--bg-2)" readonly value="'+esc(a.r)+'">')
      +'</div>'
      +'<div><label class="label-sm">CODE-BARRES</label>'
        +'<input class="inp" style="width:100%"'+ro+' value="'+esc(ext.cb)+'" placeholder="EAN-13 / Code interne">'
      +'</div>'
      +'<div style="grid-column:1/-1"><label class="label-sm">DÉSIGNATION *</label>'
        +'<input class="inp" style="width:100%"'+ro+' value="'+esc(a.d)+'" placeholder="Dénomination commerciale">'
      +'</div>'
    +'</div>'
    +'</div>'
    +'<div><label class="label-sm">DESCRIPTION</label>'
      +'<textarea class="inp" rows="2" style="width:100%;resize:vertical"'+ro+' placeholder="Description, notes internes…"></textarea>'
    +'</div>'
    +'</div>';

  /* ── Classement ── */
  var secClass = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:14px">'
    +'<div><label class="label-sm">CATÉGORIE *</label>'
      +'<select class="inp" style="width:100%"'+dis+'><option value="">— Sélectionner —</option>'
      +cats.map(function(c){ return '<option'+(a.c===c?' selected':'')+'>'+esc(c)+'</option>'; }).join('')
      +'</select></div>'
    +'<div><label class="label-sm">UNITÉ DE VENTE *</label>'
      +'<select class="inp" style="width:100%"'+dis+'><option value="">— Sélectionner —</option>'
      +units.map(function(u){ return '<option value="'+esc(u.abreg)+'"'+(a.u===u.abreg?' selected':'')+'>'+esc(u.lib)+' ('+esc(u.abreg)+')</option>'; }).join('')
      +'</select></div>'
    +'<div><label class="label-sm">GAMME</label>'
      +'<select class="inp" style="width:100%"'+dis+'><option value="">Sans gamme</option>'
      +gammes.map(function(g){ return '<option value="'+esc(g.id)+'"'+(ext.gamme===g.id?' selected':'')+'>'+esc(g.lib)+'</option>'; }).join('')
      +'</select></div>'
    +'<div><label class="label-sm">NATURE *</label>'
      +'<select class="inp" style="width:100%"'+dis+' onchange="artNatureChange(this.value)">'
      +'<option value="simple"'+(nature==='simple'?' selected':'')+'>Produit simple</option>'
      +'<option value="pack_propre"'+(nature==='pack_propre'?' selected':'')+'>Pack (prix propre)</option>'
      +'<option value="consigne">Consigne (bouteille / bonbonne)</option>'+'<option value="pack_somme"'+(nature==='pack_somme'?' selected':'')+'>Pack (prix = somme des composants)</option>'
      +'</select></div>'
    +(nature==='pack_propre' ? '<div><label class="label-sm">PRIX DU PACK (Ar)</label><input class="inp" type="number" style="width:100%" min="0"'+ro+' value="'+a.pv+'"></div>' : '')
    +(nature==='pack_somme'  ? '<div style="padding:8px 10px;background:var(--bg-2);border-radius:8px;font-size:12.5px;color:var(--ink-2)">Prix calculé automatiquement : somme des prix des composants.</div>' : '')
    +'</div>';

  /* ── Taxe et comptabilité ── */
  var catAchat = catCpt.filter(function(c){ return c.domaine==='Achat'; });
  var catVente = catCpt.filter(function(c){ return c.domaine==='Vente'; });
  var secTaxe = '<div style="padding:14px">'
    +'<div style="background:var(--bg-2);border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:12.5px;color:var(--ink-2);display:flex;align-items:center;justify-content:space-between;gap:8px">'
      +'<span>Ventilation comptable des documents. Les catégories sont définies dans <b>Comptabilité → Catégories comptables</b>.</span>'
      +'<button class="b b-s" style="font-size:11.5px;white-space:nowrap" onclick="go(\'/comptabilite/categories-comptables\')">Gérer ›</button>'
    +'</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
    +'<div><label class="label-sm">CODE TAXE / TVA (%)</label>'
      +'<input class="inp" type="number" style="width:100%" min="0" max="100" step="0.1"'+ro+' value="'+a.tva+'" placeholder="20">'
    +'</div>'
    +'<div></div>'
    +'<div><label class="label-sm">CATÉGORIE COMPTABLE — ACHAT</label>'
      +'<select class="inp" style="width:100%"'+dis+'><option value="">— Sélectionner —</option>'
      +catAchat.map(function(c){ return '<option value="'+esc(c.id)+'"'+(ext.compteAchat===c.id?' selected':'')+'>'+esc(c.id)+' — '+esc(c.lib)+'</option>'; }).join('')
      +'</select>'
      +(catAchat.length===0 ? '<div style="font-size:11.5px;color:#856404;margin-top:3px">Aucune catégorie achat. <a onclick="go(\'/comptabilite/categories-comptables\')" style="cursor:pointer;text-decoration:underline">Créer ›</a></div>' : '')
    +'</div>'
    +'<div><label class="label-sm">CATÉGORIE COMPTABLE — VENTE</label>'
      +'<select class="inp" style="width:100%"'+dis+'><option value="">— Sélectionner —</option>'
      +catVente.map(function(c){ return '<option value="'+esc(c.id)+'"'+(ext.compteVente===c.id?' selected':'')+'>'+esc(c.id)+' — '+esc(c.lib)+'</option>'; }).join('')
      +'</select>'
      +(catVente.length===0 ? '<div style="font-size:11.5px;color:#856404;margin-top:3px">Aucune catégorie vente. <a onclick="go(\'/comptabilite/categories-comptables\')" style="cursor:pointer;text-decoration:underline">Créer ›</a></div>' : '')
    +'</div>'
    +'</div></div>';

  /* ── Logistique ── */
  var artLogs   = ext.logistique  || [];
  var artFourns = ext.fournisseurs || [];  // [{id,lib,delai,cond,qte,principal}]

  var fournsRows = artFourns.length === 0
    ? '<tr><td colspan="8" style="text-align:center;padding:16px;color:var(--ink-3);font-size:12.5px">Aucun fournisseur ajouté — cliquez sur <b>+ Ajouter</b></td></tr>'
    : artFourns.map(function(f,i){
        var isPrinc = f.principal === true;
        return '<tr style="'+(isPrinc ? 'background:rgba(var(--primary-rgb,59,130,246),.07)' : '')+'">'
          +'<td style="padding:7px 8px;text-align:center">'
            +'<span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;border:2px solid '+(isPrinc ? 'var(--primary)' : 'var(--line)')+';cursor:pointer" onclick="artFournPrincipal('+i+')" title="Définir comme principal">'
              +(isPrinc ? '<span style="width:10px;height:10px;border-radius:50%;background:var(--primary);display:block"></span>' : '')
            +'</span>'
          +'</td>'
          +'<td style="padding:7px 8px;font-size:13px;font-weight:'+(isPrinc ? '600' : '400')+'">'
            +esc(f.lib||'—')+(isPrinc ? ' <span style="font-size:11px;color:var(--primary);font-weight:400">(principal)</span>' : '')
          +'</td>'
          +'<td style="padding:7px 8px;font-size:12px;font-family:monospace;color:var(--ink-2)">'+esc(f.refArt||'—')+'</td>'
          +'<td style="padding:7px 8px;font-size:12px">'+(f.uniteAchatId ? '<span class="mono" style="font-size:11px">'+esc(f.uniteAchatId)+'</span> '+esc(f.uniteAchatAbr||'') : '—')+'</td>'
          +'<td style="padding:7px 8px;font-size:13px;text-align:center">'+esc(f.qteAchat != null ? String(f.qteAchat) : '—')+'</td>'
          +'<td style="padding:7px 8px;font-size:13px;text-align:center">'+esc(f.qteVente != null ? String(f.qteVente) : '—')+'</td>'
          +'<td style="padding:7px 8px;font-size:13px;text-align:center">'+esc(f.delai != null ? String(f.delai) : '—')+'</td>'
          +'<td style="padding:7px 8px;text-align:center">'
            +(editable ? '<button class="b b-s b-sm" onclick="artFournDel('+i+')" style="color:var(--err)" title="Supprimer">🗑</button>' : '')
          +'</td>'
        +'</tr>';
      }).join('');

  var secLogi = '<div style="padding:14px">'
    +'<div style="background:var(--bg-2);border-radius:8px;padding:8px 12px;margin-bottom:14px;font-size:12.5px;color:var(--ink-2)">'
      +'Gérez les fournisseurs de cet article, désignez le fournisseur principal et configurez les circuits de livraison autorisés.'
    +'</div>'

    /* Modal fournisseur */
    +(typeof ART_FOURN_MODAL !== 'undefined' && ART_FOURN_MODAL.open ? (function(){
      var tiers = (window.DB && window.DB.tiers) ? window.DB.tiers.filter(function(t){ return t.t==='F'; }) : [];
      var tiersOpts = tiers.length
        ? tiers.map(function(t){ return '<option value="'+esc(t.c||'')+'|'+esc(t.n||'')+'">'+esc(t.c+' — '+t.n)+'</option>'; }).join('')
        : '<option value="">— Aucun fournisseur disponible —</option>';
      var unitsOpts = (typeof CAT_UNITES !== 'undefined' ? CAT_UNITES : []).map(function(u){ return '<option value="'+esc(u.id)+'|'+esc(u.abreg)+'">'+esc(u.id+' — '+u.lib+' ('+u.abreg+')')+'</option>'; }).join('');
      return '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
        +'<div class="card" style="width:500px;max-width:96vw;padding:0;overflow:hidden">'
          +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
            +'<b style="font-size:15px">Rattacher un fournisseur</b>'
            +'<button onclick="artFournCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
          +'</div>'
          +'<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
            +'<div>'
              +'<label class="label-sm">FOURNISSEUR *</label>'
              +'<select id="fourn-modal-sel" class="inp" style="width:100%" onchange="artFournSelChange(this)">'
                +'<option value="">— Sélectionner —</option>'
                +tiersOpts
              +'</select>'
              +'<input type="hidden" id="fourn-modal-id" value="">'
              +'<input type="hidden" id="fourn-modal-lib" value="">'
            +'</div>'
            +'<div>'
              +'<label class="label-sm">RÉFÉRENCE ARTICLE FOURNISSEUR</label>'
              +'<input id="fourn-modal-ref" class="inp" style="width:100%" placeholder="ex: REF-12345">'
            +'</div>'
            +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
              +'<div>'
                +'<label class="label-sm">DÉLAI DE LIVRAISON (jours)</label>'
                +'<input id="fourn-modal-delai" class="inp" type="number" min="0" style="width:100%" placeholder="ex: 7" value="7">'
              +'</div>'
              +'<div>'
                +'<label class="label-sm">PRIX D\'ACHAT (Ar)</label>'
                +'<input id="fourn-modal-prix" class="inp" type="number" min="0" style="width:100%" placeholder="ex: 5000">'
              +'</div>'
            +'</div>'
            +'<div>'
              +'<label class="label-sm">UNIT\u00c9 D\'ACHAT</label>'
              +'<select id="fourn-modal-unite" class="inp" style="width:100%" onchange="artFournUniteChange(this)">'
                +'<option value="">— Sélectionner —</option>'
                +unitsOpts
              +'</select>'
            +'</div>'
            
            +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
              +'<div>'
                +'<label class="label-sm">QTÉ CONDITIONNEMENT (achat)</label>'
                +'<input id="fourn-modal-qteachat" class="inp" type="number" min="1" style="width:100%" placeholder="12">'
              +'</div>'
              +'<div>'
                +'<label class="label-sm">QTÉ STOCK VENTE CORRESPONDANTE</label>'
                +'<input id="fourn-modal-qtevente" class="inp" type="number" min="1" style="width:100%" placeholder="12">'
              +'</div>'
            +'</div>'
          +'</div>'
          +'<div style="padding:12px 16px;border-top:1px solid var(--line);display:flex;justify-content:flex-end;gap:8px">'
            +'<button class="b b-s" onclick="artFournCloseModal()">Annuler</button>'
            +'<button class="b b-p" onclick="artFournSaveModal()">Rattacher</button>'
          +'</div>'
        +'</div>'
      +'</div>';
    })() : '')

        /* Bloc tableau fournisseurs */
    +'<div style="margin-bottom:16px">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">'
        +'<label class="label-sm" style="margin-bottom:0">FOURNISSEURS DE CET ARTICLE</label>'
        +(editable ? '<button class="b b-s b-sm" onclick="artFournOpenModal()" style="font-size:12px;padding:4px 12px">+ Ajouter un fournisseur</button>' : '')
      +'</div>'
      +'<div style="border:1px solid var(--line);border-radius:8px;overflow:hidden">'
        +'<table style="width:100%;border-collapse:collapse">'
          +'<thead><tr style="background:var(--bg-2)">'
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:center;width:36px">★</th>'
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:left">FOURNISSEUR</th>'
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:left">RÉF. ARTICLE FOURN.</th>'
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:left">UNITÉ D\'ACHAT</th>'
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:center;width:60px">QTÉ COND.</th>'
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:center;width:60px">QTÉ VENTE</th>'
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:center;width:60px">DÉLAI (j)</th>'
            +'<th style="padding:7px 8px;width:36px"></th>'
          +'</tr></thead>'
          +'<tbody>'+fournsRows+'</tbody>'
        +'</table>'
      +'</div>'
    +'</div>'

    /* Poids / Volume */
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">'
      +'<div><label class="label-sm">POIDS UNITAIRE (kg)</label>'
        +'<input class="inp" type="number" min="0" step="0.001" style="width:100%"'+ro+' value="'+(ext.poids||'')+'" placeholder="ex: 0.500">'
        +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">Poids brut unitaire en kilogrammes</div>'
      +'</div>'
      +'<div><label class="label-sm">VOLUME UNITAIRE (m³)</label>'
        +'<input class="inp" type="number" min="0" step="0.000001" style="width:100%"'+ro+' value="'+(ext.volume||'')+'" placeholder="ex: 0.002">'
        +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">Volume brut unitaire en mètres cubes</div>'
      +'</div>'
    +'</div>'

    /* Circuits de livraison */
    +'<div><label class="label-sm">CIRCUITS DE LIVRAISON AUTORISÉS</label>'
      +'<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px">'
      +(logOpts.length > 0
        ? logOpts.map(function(l){ var on=artLogs.indexOf(l.id)>=0; return '<label style="display:flex;align-items:center;gap:5px;padding:4px 10px;border-radius:6px;border:1px solid var(--line);cursor:pointer;font-size:13px"><input type="checkbox"'+(on?' checked':'')+dis+'>'+esc(l.lib)+'</label>'; }).join('')
        : '<span style="font-size:12.5px;color:var(--ink-3)">Circuits non configurés — rendez-vous dans <b>Logistique → Circuits</b>.</span>')
      +'</div>'
    +'</div>'
  +'</div>';

  /* ── Consigne ── */
  var consigneRef  = ext.consigneRef  || '';   // id article consigne rattaché
  var consigneAuto = ext.consigneAuto !== false; // ajout automatique ventes+achats
  var consigneArtLib = '';
  if(consigneRef && typeof ART_EXT !== 'undefined'){
    var cRef = Object.values(ART_EXT).find(function(a){ return a.r === consigneRef || a.id === consigneRef; });
    if(cRef) consigneArtLib = cRef.d || cRef.lib || consigneRef;
  }

  /* Liste des articles de type consigne disponibles */
  var consigneArts = typeof ART_EXT !== 'undefined'
    ? Object.values(ART_EXT).filter(function(a){ return a.nature === 'consigne'; })
    : [];

  var secConsigne = '<div style="padding:14px">'
    +'<div style="background:var(--bg-2);border-radius:8px;padding:8px 12px;margin-bottom:14px;font-size:12.5px;color:var(--ink-2)">'
      +'Associez un article de consigne (bouteille, bonbonne, conteneur…) à cet article. '
      +'Il sera automatiquement ajouté lors des ventes et des achats.'
    +'</div>'

    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'

      /* Sélecteur article consigne */
      +'<div style="grid-column:1/-1"><label class="label-sm">ARTICLE DE CONSIGNE RATTACHÉ</label>'
        +'<div style="display:flex;gap:8px;align-items:center">'
          +'<select class="inp" id="art-consigne-ref" style="flex:1"'+dis+' onchange="artConsigneChange(this.value)">'
            +'<option value="">— Aucune consigne —</option>'
            +(consigneArts.length > 0
              ? consigneArts.map(function(a){ return '<option value="'+esc(a.id)+'"'+(a.id===consigneRef?' selected':'')+'>'+esc(a.lib)+(a.pxVte ? ' — '+FQ(a.pxVte)+' Ar' : '')+'</option>'; }).join('')
              : (consigneRef ? '<option value="'+esc(consigneRef)+'" selected>'+esc(consigneArtLib||consigneRef)+'</option>' : '')
            )
            +(consigneArts.length === 0 && !consigneRef ? '<option disabled value="">Aucun article de type « consigne » défini</option>' : '')
          +'</select>'
          +(editable ? '<button class="b b-s b-sm" onclick="go(\'#\');" style="white-space:nowrap;font-size:12px" title="Créer un article consigne">+ Créer</button>' : '')
        +'</div>'
        +(consigneArts.length === 0 ? '<div style="font-size:11.5px;color:var(--ink-3);margin-top:4px">Pour créer un article consigne, définissez sa <b>Nature = Consigne</b> dans la section Classement.</div>' : '')
      +'</div>'

      /* Valeur de la consigne */
      +'<div><label class="label-sm">VALEUR DE LA CONSIGNE (Ar)</label>'
        +'<input class="inp" type="number" min="0" step="1" style="width:100%"'+ro+' value="'+(ext.consigneValeur != null ? ext.consigneValeur : '')+'" placeholder="ex: 500">'
        +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">Montant unitaire de la consigne</div>'
      +'</div>'

      /* Toggle ajout automatique */
      +'<div style="display:flex;align-items:center;gap:12px;padding:10px 14px;background:var(--bg-2);border-radius:8px;grid-column:1/-1">'
        +'<div style="flex:1">'
          +'<div style="font-weight:600;font-size:13.5px">Ajout automatique aux ventes et achats</div>'
          +'<div style="font-size:12px;color:var(--ink-3)">La consigne est automatiquement incluse dans chaque ligne de vente ou d\'achat</div>'
        +'</div>'
        +'<span style="display:inline-block;width:40px;height:22px;border-radius:11px;background:'+(consigneAuto ? 'var(--ok)' : 'var(--ink-4)')+';position:relative;cursor:'+(editable?'pointer':'default')+'" onclick="'+(editable?'artConsigneToggle()':'')+'">'
          +'<span style="display:block;width:18px;height:18px;border-radius:50%;background:#fff;position:absolute;top:2px;'+(consigneAuto ? 'right:2px' : 'left:2px')+';box-shadow:0 1px 3px rgba(0,0,0,.2)"></span>'
        +'</span>'
      +'</div>'
    +'</div>'
  +'</div>';

  /* ── Stock ── */
  var togSuivi = '<div style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:var(--bg-2);border-radius:8px">'
    +'<div><div style="font-weight:600;font-size:13.5px">Produit suivi en stock</div>'
      +'<div style="font-size:12px;color:var(--ink-3)">Activer la gestion des mouvements de stock</div></div>'
    +'<span style="display:inline-block;width:40px;height:22px;border-radius:11px;background:'+(ext.suivi?'var(--ok)':'var(--ink-4)')+';position:relative">'
      +'<span style="display:block;width:18px;height:18px;border-radius:50%;background:#fff;position:absolute;top:2px;'+(ext.suivi?'right:2px':'left:2px')+';box-shadow:0 1px 3px rgba(0,0,0,.2)"></span>'
    +'</span></div>';
  var modesStock = [
    {v:'cmup',   l:'Coût moyen unitaire pondéré (CMUP)'},
    {v:'fifo',   l:'Premier entré, premier sorti (FIFO)'},
    {v:'lifo',   l:'Dernier entré, premier sorti (LIFO)'},
    {v:'lot',    l:'Gestion par lot / numéro de série'},
    {v:'manuel', l:'Manuel (sans calcul automatique)'}
  ];
  var stockExtra = ext.suivi ? (
    '<div><label class="label-sm">MODE DE GESTION DU STOCK</label>'
      +'<select class="inp" style="width:100%"'+dis+'>'
      +modesStock.map(function(m){ return '<option value="'+m.v+'"'+(ext.modeStock===m.v?' selected':'')+'>'+m.l+'</option>'; }).join('')
      +'</select></div>'
    +'<div><label class="label-sm">SEUIL D\'ALERTE</label>'
      +'<input class="inp" type="number" style="width:100%" min="0"'+ro+' value="'+(ext.seuil||0)+'">'
      +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">Alerte si stock ≤ cette valeur</div>'
    +'</div>'
  ) : '';
  var togActif = '<div style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:var(--bg-2);border-radius:8px">'
    +'<div><div style="font-weight:600;font-size:13.5px">Article actif</div>'
      +'<div style="font-size:12px;color:var(--ink-3)">Un article inactif ne peut pas être vendu ni commandé</div></div>'
    +'<span style="display:inline-block;width:40px;height:22px;border-radius:11px;background:'+(ext.actif!==false?'var(--ok)':'var(--ink-4)')+';position:relative">'
      +'<span style="display:block;width:18px;height:18px;border-radius:50%;background:#fff;position:absolute;top:2px;'+(ext.actif!==false?'right:2px':'left:2px')+';box-shadow:0 1px 3px rgba(0,0,0,.2)"></span>'
    +'</span></div>';
  var secStock = '<div style="padding:14px;display:grid;grid-template-columns:1fr 1fr;gap:12px">'+togSuivi+stockExtra+togActif+'</div>';

  /* ── Composition (pack) ── */
  var compLines = ext.composition || [{art:'',qte:1}];
  var artOptions = DB.articles.filter(function(x){ var e=ART_EXT[x.r]; return !e||e.nature==='simple'||!e.nature; })
    .map(function(x){ return '<option value="'+esc(x.r)+'">'+esc(x.r)+' — '+esc(x.d)+'</option>'; }).join('');
  var compTable = '<table style="width:100%;border-collapse:collapse;font-size:13.5px">'
    +'<thead><tr>'
    +'<th style="text-align:left;padding:4px 8px;color:var(--ink-3);font-weight:600;border-bottom:1px solid var(--line)"> </th>'
    +'<th style="text-align:left;padding:4px 8px;color:var(--ink-3);font-weight:600;border-bottom:1px solid var(--line)">Composant</th>'
    +'<th style="text-align:right;padding:4px 8px;color:var(--ink-3);font-weight:600;border-bottom:1px solid var(--line)">Quantité</th>'
    +(editable ? '<th style="border-bottom:1px solid var(--line)"></th>' : '')
    +'</tr></thead><tbody>'
    +compLines.map(function(c,i){
      return '<tr>'
        +'<td style="padding:6px 8px;color:var(--ink-3);width:30px">'+(i+1)+'</td>'
        +'<td style="padding:6px 8px"><select class="inp" style="width:100%"'+dis+'><option value="">Choisir un produit</option>'+artOptions+'</select></td>'
        +'<td style="padding:6px 8px;width:100px"><input class="inp" type="number" min="1" step="0.001" style="width:100%;text-align:right"'+ro+' value="'+c.qte+'"></td>'
        +(editable ? '<td style="padding:6px 8px;width:40px;text-align:center"><button class="b b-s" style="padding:2px 6px;color:var(--err)">🗑</button></td>' : '')
        +'</tr>';
    }).join('')
    +'</tbody></table>';
  var compErr = (compLines.length===0 || (compLines.length===1 && !compLines[0].art))
    ? '<div style="color:var(--err);font-size:12.5px;margin-bottom:8px">Un pack doit contenir au moins un composant.</div>' : '';
  var secCompo = '<div style="padding:14px">'
    +'<div style="background:var(--bg-2);border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;color:var(--ink-2);display:flex;align-items:center;gap:8px">'
      +'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>'
      +'Un composant est toujours un produit simple : les packs ne s\'imbriquent pas.'
    +'</div>'
    +compErr+compTable
    +(editable ? '<button class="b b-s" style="margin-top:10px;font-size:13px" onclick="toast(\'Composant\',\'Ajout d\\\'un composant\')">+ Ajouter un composant</button>' : '')
    +'</div>';

  /* ── Icônes ── */
  var icoIdent = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>';
  var icoClass = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';
  var icoTaxe  = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>';
  var icoLogi  = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>';
  var icoStock = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>';
  var icoConsigne = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"></path></svg>';
  var icoCompo = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>';

  /* ── Navigation par onglets (pack uniquement) ── */
  var tabFiche = !isPack || ART.tab !== 'composition';
  var tabNav = isPack
    ? '<div style="display:flex;gap:0;border-bottom:2px solid var(--line);margin-bottom:14px">'
        +'<button onclick="artTab(\'fiche\')" style="padding:9px 20px;border:none;background:transparent;cursor:pointer;font-size:14px;font-weight:'+(tabFiche?'700':'400')+';color:'+(tabFiche?'var(--primary)':'var(--ink-2)')+';border-bottom:2px solid '+(tabFiche?'var(--primary)':'transparent')+';margin-bottom:-2px">Fiche article</button>'
        +'<button onclick="artTab(\'composition\')" style="padding:9px 20px;border:none;background:transparent;cursor:pointer;font-size:14px;font-weight:'+(!tabFiche?'700':'400')+';color:'+(!tabFiche?'var(--primary)':'var(--ink-2)')+';border-bottom:2px solid '+(!tabFiche?'var(--primary)':'transparent')+';margin-bottom:-2px">Composition'
          +(compLines.filter(function(c){ return c.art; }).length ? ' <span style="background:var(--primary);color:#fff;font-size:11px;font-weight:700;padding:1px 6px;border-radius:10px;margin-left:4px">'+compLines.filter(function(c){ return c.art; }).length+'</span>' : '')
        +'</button>'
      +'</div>'
    : '';

  var ficheCards = '<div style="display:flex;flex-direction:column;gap:10px">'
    +artCard('identification','Identification',secIdent,icoIdent)
    +artCard('classement','Classement',secClass,icoClass)
    +artCard('taxe','Taxe et comptabilité',secTaxe,icoTaxe)
    +artCard('logistique','Logistique',secLogi,icoLogi)
    +artCard('stock','Stock et disponibilité',secStock,icoStock)
    +artCard('consigne','Consigne',secConsigne,icoConsigne)
    +'</div>';

  return '<div>'+titre+tabNav
    +(tabFiche ? ficheCards : secCompo)
    +'</div>';

}

var ART_FOURN_MODAL = typeof ART_FOURN_MODAL !== 'undefined' ? ART_FOURN_MODAL : {open:false};
window.artFournOpenModal = function(){ ART_FOURN_MODAL = {open:true}; render(); };
window.artFournSelChange = function(sel){
  var parts = sel.value.split('|');
  var id = document.getElementById('fourn-modal-id'); if(id) id.value = parts[0]||'';
  var lib = document.getElementById('fourn-modal-lib'); if(lib) lib.value = parts[1]||'';
};
window.artFournUniteChange = function(sel){
  var qa = document.getElementById('fourn-modal-qteachat'); if(qa) qa.value='';
  var qv = document.getElementById('fourn-modal-qtevente'); if(qv) qv.value='';
};
window.artFournCloseModal = function(){ ART_FOURN_MODAL = {open:false}; render(); };
window.artFournAdd = window.artFournOpenModal; /* compat */
window.artFournSaveModal = function(){
  if(!window.ART_EXT_CUR) window.ART_EXT_CUR = {};
  if(!window.ART_EXT_CUR.fournisseurs) window.ART_EXT_CUR.fournisseurs = [];
  var fournId  = (document.getElementById('fourn-modal-id')||{value:''}).value.trim();
  var fournLib = (document.getElementById('fourn-modal-lib')||{value:''}).value.trim();
  if(!fournLib){ toast('Erreur','Veuillez sélectionner un fournisseur'); return; }
  var refArt  = (document.getElementById('fourn-modal-ref')||{value:''}).value.trim();
  var prix    = parseFloat((document.getElementById('fourn-modal-prix')||{value:''}).value)||null;
  var delai   = parseInt((document.getElementById('fourn-modal-delai')||{value:'0'}).value)||0;
  var uniteVal = (document.getElementById('fourn-modal-unite')||{value:''}).value;
  var uniteParts = uniteVal ? uniteVal.split('|') : ['',''];
  var uniteAchatId = uniteParts[0];
  var uniteAchatAbr = uniteParts[1]||'';
  var enumVal = (document.getElementById('fourn-modal-enum')||{value:''}).value;
  var enumId  = enumVal ? enumVal.split('|')[0] : '';
  var qteAchat = parseInt((document.getElementById('fourn-modal-qteachat')||{value:''}).value)||null;
  var qteVente = parseInt((document.getElementById('fourn-modal-qtevente')||{value:''}).value)||null;
  var isPrinc = window.ART_EXT_CUR.fournisseurs.length === 0;
  window.ART_EXT_CUR.fournisseurs.push({
    id: fournId||('F'+Date.now()), lib: fournLib,
    refArt: refArt, prix: prix, delai: delai,
    uniteAchatId: uniteAchatId, uniteAchatAbr: uniteAchatAbr,
    enumId: enumId, qteAchat: qteAchat, qteVente: qteVente,
    principal: isPrinc
  });
  ART_FOURN_MODAL = {open:false};
  render();
  toast('Fournisseur rattaché','ok');
};

window.artFournDel = function(idx){
  if(!window.ART_EXT_CUR || !window.ART_EXT_CUR.fournisseurs) return;
  var arr = window.ART_EXT_CUR.fournisseurs;
  var wasPrinc = arr[idx] && arr[idx].principal;
  arr.splice(idx, 1);
  /* Si on supprime le principal et qu'il en reste, le 1er devient principal */
  if(wasPrinc && arr.length > 0) arr[0].principal = true;
  render();
};

window.artFournPrincipal = function(idx){
  if(!window.ART_EXT_CUR || !window.ART_EXT_CUR.fournisseurs) return;
  window.ART_EXT_CUR.fournisseurs.forEach(function(f,i){ f.principal = (i === idx); });
  render();
};

window.artConsigneChange = function(val){
  if(!window.ART_EXT_CUR) window.ART_EXT_CUR = {};
  window.ART_EXT_CUR.consigneRef = val;
  render();
};

window.artConsigneToggle = function(){
  if(!window.ART_EXT_CUR) window.ART_EXT_CUR = {};
  window.ART_EXT_CUR.consigneAuto = !(window.ART_EXT_CUR.consigneAuto !== false);
  render();
};

window.artImgPreview = function(input){
  if(!input.files || !input.files[0]) return;
  var reader = new FileReader();
  reader.onload = function(e){
    var box = input.parentElement.querySelector('div');
    if(box){ box.style.background='transparent'; box.innerHTML='<img src="'+e.target.result+'" style="width:100%;height:100%;object-fit:cover;border-radius:8px">'; }
  };
  reader.readAsDataURL(input.files[0]);
};

const tranchePrix = v => v<5000 ? 'Moins de 5 000 Ar' : v<=20000 ? '5 000 à 20 000 Ar' : 'Plus de 20 000 Ar';
LISTES['/catalogue/articles'] = {
  rows:()=>DB.articles,
  chips:[
    {l:'Catégorie',k:'val',v:a=>a.c},
    {l:'Famille',k:'val',v:a=>a.fam,opts:['Sec','Frais','Non alimentaire']},
    {l:'Actifs',k:'oui',on:true,t:a=>!a.inactif},
    {l:'En stock',k:'oui',t:a=>a.q!==null&&a.q>0},
    {l:'Plage de prix',k:'val',v:a=>tranchePrix(a.pv),opts:['Moins de 5 000 Ar','5 000 à 20 000 Ar','Plus de 20 000 Ar']}
  ],
  q:{ph:'Référence, désignation, code-barres…',txt:a=>a.r+' '+a.d+' '+a.c}
};

SCR['/catalogue/articles'] = {
  t:'Articles', perm:'CATALOGUE_CONSULTATION', bc:['Catalogue','Articles'],
  sub:()=>DB.articles.length+' articles · 5 catégories',
  acts:()=>'',
  r(){
    if(ART.mode==='list') return htmlArtList();
    return htmlArtFiche();
  }
};
