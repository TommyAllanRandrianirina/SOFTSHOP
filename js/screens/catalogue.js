/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — CATALOGUE
   Articles — liste enrichie + fiche avec sections collapsibles.
   ══════════════════════════════════════════════════════════════════ */

/* ─── État fiche article ─────────────────────────────────────────── */
var ART = {
  mode:'list',
  cur:null,
  tab:'fiche',
  tarifSub:'client',   /* sous-onglet de l'onglet Tarif : 'client' | 'fourn' */
  open:{identification:true, classement:true, taxe:false, logistique:true, stock:true, composition:true}
};

window.artToggle = function(sec){
  ART.open[sec] = !ART.open[sec];
  if(S && S.route==='/catalogue/articles') render();
};

window.artTab = function(t){
  ART.tab = t;
  if(S && S.route==='/catalogue/articles') render();
};

window.artTarifSub = function(s){
  ART.tarifSub = s;
  if(S && S.route==='/catalogue/articles') render();
};

/* Grilles tarifaires (source : Catalogue › Tarifs). Si l'écran Tarifs expose ses grilles (window.TARIF_GRILLES) elles sont reprises,
   sinon valeurs par défaut identiques à l'écran. window.tarifPrixArticle(réf, code) permet à l'écran Tarifs de fournir un prix particulier. */
function artTarifGrilles(){
  if(window.TARIF_GRILLES && window.TARIF_GRILLES.length) return window.TARIF_GRILLES;
  return [
    {code:'STANDARD',  lib:'Tarif de base', sub:'Prix catalogue public',             coef:100, clients:0,  defaut:true,  actif:true},
    {code:'DETAIL',    lib:'Détail',        sub:'Clients particuliers et boutiques', coef:100, clients:12, defaut:false, actif:true},
    {code:'DEMI-GROS', lib:'Demi-gros',     sub:'Revendeurs — volume moyen',         coef:90,  clients:5,  defaut:false, actif:true},
    {code:'GROS',      lib:'Gros / B2B',    sub:'Grossistes et grands comptes',      coef:80,  clients:3,  defaut:false, actif:true}
  ];
}
window.artPrixGrille = function(ref, code, prixBase){
  var part = typeof window.tarifPrixArticle==='function' ? window.tarifPrixArticle(ref, code) : null;
  if(part != null) return {prix:part, particulier:true};
  var g = artTarifGrilles().find(function(x){ return x.code===code; });
  return {prix:Math.round((prixBase||0)*(g?g.coef:100)/100), particulier:false};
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

/* ─── Import par fichier Excel (modal + modèle Excel) ─────────────
   Commun aux articles (Catalogue › Articles) et aux documents d'achat, de vente et de stock (ext-docs-import.js).
   importModalHtml(o) : fenêtre « Importer » ; importXlsx(o) : modèle .xlsx ; importTelecharger(blob, nom) : téléchargement. */
var ART_IMPORT_MODAL = {open:false};

window.artImportOpen  = function(){ ART_IMPORT_MODAL.open = true;  if(S && S.route==='/catalogue/articles') render(); };
window.artImportClose = function(){ ART_IMPORT_MODAL.open = false; if(S && S.route==='/catalogue/articles') render(); };

/* Filtre de la liste des colonnes : masque les lignes sans re-render (le champ garde le focus) ; pre = préfixe des id de la fenêtre */
window.artImportSearch = function(v, pre){
  var q = String(v||'').toLowerCase(), n = 0;
  pre = pre || 'art';
  document.querySelectorAll('#'+pre+'-import-body tr[data-col]').forEach(function(tr){
    var ok = !q || tr.getAttribute('data-col').indexOf(q) >= 0;
    tr.style.display = ok ? '' : 'none';
    if(ok) n++;
  });
  var c = document.getElementById(pre+'-import-count'); if(c) c.textContent = n+' colonne(s)';
};

/* Listes de valeurs acceptées (reprises du paramétrage ; modes de stock = ceux de la fiche article) */
function artImportListes(){
  var cats = typeof CAT_CATEGORIES !== 'undefined' ? CAT_CATEGORIES.map(function(c){ return c.lib; }) : [];
  if(!cats.length) DB.articles.forEach(function(a){ if(cats.indexOf(a.c)<0) cats.push(a.c); });
  return {
    cat:    cats,
    unit:   typeof CAT_UNITES  !== 'undefined' ? CAT_UNITES.map(function(u){ return u.abreg; }) : [],
    gamme:  typeof CAT_GAMMES  !== 'undefined' ? CAT_GAMMES.map(function(g){ return g.lib; })   : [],
    nature: ['Produit simple','Pack (prix propre)','Pack (prix = somme des composants)','Consigne (bouteille / bonbonne)'],
    oui:    ['Oui','Non'],
    ht:     ['HT','TTC'],
    mode:   ['CMUP','FIFO','LIFO','Lot / numéro de série','Manuel']
  };
}

/* Colonnes du modèle = matrice « Articles » de Paramétrage › Matrice, lue aussi par Paramétrage › Imports Excel (ext-imports.js, impColonnes) :
   ordre, en-têtes et colonnes incluses de la matrice (l = nom de colonne, ne pas modifier dans le fichier ; v = liste de valeurs) */
var ART_IMPORT_V = {cat:'cat', u:'unit', gam:'gamme', nature:'nature', mode:'mode', ptype:'ht', patype:'ht', suivi:'oui', actif:'oui', pub:'oui'};
function artImportCols(){
  var L = artImportListes();
  return impColonnes('articles').map(function(c){
    var v = ART_IMPORT_V[c.k], liste = v && v!=='oui' && v!=='ht' && L[v].length ? ' Une valeur parmi : '+L[v].join(' ; ')+'.' : '';
    return {l:c.l, o:c.o, f:c.f+liste, e:c.e, v:v, w:c.w};
  });
}

/* ── Génération du modèle .xlsx (sans bibliothèque : classeur OOXML assemblé en archive ZIP non compressée) ── */
function artXmlEsc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function artColLettre(i){ var s=''; for(i++; i>0; i=Math.floor((i-1)/26)) s = String.fromCharCode(65+(i-1)%26)+s; return s; }
function artCrc32(b){
  var c, crc = -1;
  if(!artCrc32.T){ artCrc32.T = []; for(var n=0;n<256;n++){ c=n; for(var k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; artCrc32.T[n]=c; } }
  for(var i=0;i<b.length;i++) crc = artCrc32.T[(crc^b[i])&255]^(crc>>>8);
  return (crc^-1)>>>0;
}
function artZip(files){
  var enc = new TextEncoder(), parts = [], central = [], off = 0;
  var u16 = function(v){ return [v&255,(v>>8)&255]; }, u32 = function(v){ return [v&255,(v>>8)&255,(v>>16)&255,(v>>>24)&255]; };
  files.forEach(function(f){
    var name = enc.encode(f.n), data = enc.encode(f.d), crc = artCrc32(data);
    var loc = [].concat(u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0x21),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0));
    var cen = [].concat(u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0x21),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off));
    parts.push(new Uint8Array(loc), name, data);
    central.push(new Uint8Array(cen), name);
    off += loc.length + name.length + data.length;
  });
  var cenLen = central.reduce(function(s,x){ return s+x.length; }, 0);
  var end = new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(cenLen),u32(off),u16(0)));
  return new Blob(parts.concat(central, [end]), {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
/* Classeur modèle : o = {feuille: nom de la feuille de saisie, cols: colonnes retenues, L: listes de valeurs,
   cles: listes recopiées dans la feuille « Listes », titres: en-tête de chaque liste}.
   Une colonne dont la liste n'est pas dans « Listes » (Oui/Non, HT/TTC…) reçoit une liste déroulante en ligne. */
function importXlsx(o){
  var cols = o.cols, L = o.L, cles = o.cles, titres = o.titres;
  var cell = function(ref, txt, s){ return '<c r="'+ref+'"'+(s?' s="'+s+'"':'')+' t="inlineStr"><is><t xml:space="preserve">'+artXmlEsc(txt)+'</t></is></c>'; };
  var NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  /* Feuille « Listes » : valeurs acceptées, référencées par les listes déroulantes de la feuille de saisie */
  var max = Math.max.apply(null, [0].concat(cles.map(function(k){ return L[k].length; })));
  var rowsL = '<row r="1">'+cles.map(function(k,i){ return cell(artColLettre(i)+'1', titres[k], 2); }).join('')+'</row>';
  for(var r=0;r<max;r++) rowsL += '<row r="'+(r+2)+'">'+cles.map(function(k,i){ return L[k][r]!=null ? cell(artColLettre(i)+(r+2), L[k][r]) : ''; }).join('')+'</row>';
  /* Feuille de saisie : en-têtes figés ; obligatoires en bleu, facultatives en gris ; listes déroulantes sur les colonnes à valeurs fixes */
  var head = '<row r="1">'+cols.map(function(c,i){ return cell(artColLettre(i)+'1', c.l, c.o ? 1 : 2); }).join('')+'</row>';
  var valid = cols.map(function(c,i){
    if(!c.v || !L[c.v] || !L[c.v].length) return '';
    var x = cles.indexOf(c.v);
    var f = x < 0 ? '"'+L[c.v].join(',')+'"' : 'Listes!$'+artColLettre(x)+'$2:$'+artColLettre(x)+'$'+(L[c.v].length+1);
    return '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="'+artColLettre(i)+'2:'+artColLettre(i)+'1000"><formula1>'+artXmlEsc(f).replace(/&quot;/g,'"')+'</formula1></dataValidation>';
  }).join('');
  var nValid = cols.filter(function(c){ return c.v && L[c.v] && L[c.v].length; }).length;
  var sheet1 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet '+NS+'>'
    +'<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    +'<cols>'+cols.map(function(c,i){ return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+c.w+'" customWidth="1"/>'; }).join('')+'</cols>'
    +'<sheetData>'+head+'</sheetData>'
    +(nValid ? '<dataValidations count="'+nValid+'">'+valid+'</dataValidations>' : '')+'</worksheet>';
  var sheet2 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet '+NS+'><cols><col min="1" max="'+Math.max(1,cles.length)+'" width="34" customWidth="1"/></cols><sheetData>'+rowsL+'</sheetData></worksheet>';
  var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet '+NS+'>'
    +'<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
    +'<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
      +'<fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6B7280"/></patternFill></fill></fills>'
    +'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
    +'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    +'<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
      +'<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
      +'<xf numFmtId="0" fontId="1" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>'
    +'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  var R = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"';
  return artZip([
    {n:'[Content_Types].xml', d:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'},
    {n:'_rels/.rels', d:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships '+R+'><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {n:'xl/workbook.xml', d:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook '+NS+' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+artXmlEsc(o.feuille)+'" sheetId="1" r:id="rId1"/><sheet name="Listes" sheetId="2" r:id="rId2"/></sheets></workbook>'},
    {n:'xl/_rels/workbook.xml.rels', d:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships '+R+'><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
    {n:'xl/styles.xml', d:styles},
    {n:'xl/worksheets/sheet1.xml', d:sheet1},
    {n:'xl/worksheets/sheet2.xml', d:sheet2}
  ]);
}
function artImportXlsx(){
  return importXlsx({feuille:'Articles', cols:artImportCols(), L:artImportListes(), cles:['cat','unit','gamme','nature','mode'],
    titres:{cat:'Catégories',unit:'Unités',gamme:'Gammes',nature:'Natures',mode:'Modes de stock'}});
}

/* Téléchargement d'un modèle généré */
function importTelecharger(blob, nom){
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = nom;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  toast('Modèle Excel', nom+' téléchargé — complétez les lignes sans modifier les en-têtes.','ok');
}
window.artImportModele = function(){ importTelecharger(artImportXlsx(), 'modele_import_articles.xlsx'); };

window.artImportFichier = function(inp){
  var f = inp.files && inp.files[0]; if(!f) return;
  if(!/\.(xlsx|xls|csv)$/i.test(f.name)){ toast('Erreur','Format non pris en charge : utilisez un fichier .xlsx ou .csv'); inp.value=''; return; }
  ART_IMPORT_MODAL.open = false;
  impImporterFichier('articles', f);   /* import réel : Paramétrage › Imports Excel, étape Fichier (ext-imports.js) */
};

/* Fenêtre « Importer » : o = {pre: préfixe des id, titre, intro, note, cols, fermer, modele, fichier : appels onclick / onchange ;
   choix (facultatif) : {nom de colonne: false} = colonnes écartées du modèle, choisir : fonction appelée au clic sur une case, avec le rang de la colonne}.
   Avec « choix », une colonne de cases à cocher (alignées au centre) permet de composer le modèle ; les obligatoires restent cochées. */
function importModalHtml(o){
  var cols = o.cols, pre = o.pre;
  var ico = 'width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"';
  var icoRech = '<svg '+ico+'><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
  var icoDl   = '<svg '+ico+'><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';
  var icoUp   = '<svg '+ico+'><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>';
  var btnIco = 'display:inline-flex;align-items:center;gap:6px';
  var th = 'padding:8px 12px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:left;position:sticky;top:0;background:var(--bg-2)';
  var choix = o.choix, nRet = cols.filter(function(c){ return c.o || !choix || choix[c.l]!==false; }).length;
  var tbody = cols.map(function(c,i){
    return '<tr data-col="'+esc((c.l+' '+c.f).toLowerCase())+'" style="border-bottom:1px solid var(--bd)">'
      +(choix ? '<td style="padding:9px 0;width:44px;text-align:center;vertical-align:top"><input type="checkbox" aria-label="Retenir la colonne '+esc(c.l)+'"'
        +(c.o ? ' checked disabled title="Colonne obligatoire"' : (choix[c.l]!==false?' checked':'')+' onchange="'+o.choisir+'('+i+',this.checked)"')+'></td>' : '')
      +'<td style="padding:9px 12px;font-weight:600;vertical-align:top">'+esc(c.l)+'</td>'
      +'<td style="padding:9px 12px;vertical-align:top"><span style="display:inline-block;padding:1px 9px;border-radius:10px;font-size:11px;font-weight:600;background:'+(c.o?'#fde8e8;color:#b42318':'var(--bg-2);color:var(--ink-3)')+'">'+(c.o?'Oui':'Non')+'</span></td>'
      +'<td style="padding:9px 12px;font-size:12.5px;color:var(--ink-2);vertical-align:top">'+esc(c.f)+'</td>'
      +'<td style="padding:9px 12px;font-size:12.5px;vertical-align:top">'+(c.e ? esc(c.e) : '<span style="color:var(--ink-4)">(vide)</span>')+'</td>'
      +'</tr>';
  }).join('');
  return '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
    +'<div class="card" style="width:920px;max-width:95vw;max-height:92vh;padding:0;overflow:hidden;display:flex;flex-direction:column">'
      +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
        +'<b style="font-size:15px">'+esc(o.titre)+'</b>'
        +'<button onclick="'+o.fermer+'" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
      +'</div>'
      +'<div style="padding:14px 16px 8px;font-size:12.5px;color:var(--ink-2)">'+o.intro+'</div>'
      +'<div style="padding:6px 16px 10px;display:flex;align-items:center;gap:12px">'
        +'<div style="display:flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:6px;padding:0 10px;min-width:240px;color:var(--ink-3)">'+icoRech
          +'<input class="inp" style="border:none;box-shadow:none;padding:6px 0;flex:1" placeholder="Rechercher dans la liste…" oninput="artImportSearch(this.value,\''+pre+'\')"></div>'
        +'<span id="'+pre+'-import-count" style="font-size:12px;color:var(--ink-3)">'+cols.length+' colonne(s)</span>'
        +(choix ? '<span id="'+pre+'-import-ret" style="font-size:12px;color:var(--ink-3);margin-left:auto">'+nRet+' retenue(s) dans le modèle</span>' : '')
      +'</div>'
      +'<div id="'+pre+'-import-body" style="overflow-y:auto;flex:1;border-top:1px solid var(--line)">'
        +'<table style="width:100%;border-collapse:collapse"><thead><tr>'
          +(choix ? '<th style="'+th+';width:44px;padding-left:0;padding-right:0;text-align:center">Modèle</th>' : '')
          +'<th style="'+th+'">Colonne</th><th style="'+th+'">Obligatoire</th><th style="'+th+'">Format / valeurs acceptées</th><th style="'+th+'">Exemple</th>'
        +'</tr></thead><tbody>'+tbody+'</tbody></table>'
      +'</div>'
      +'<div style="margin:10px 16px 0;background:#fff8e1;border:1px solid #f1d98a;border-radius:6px;padding:8px 12px;font-size:12px;color:#7a5b00">'+o.note+'</div>'
      +'<div style="padding:12px 16px;display:flex;justify-content:flex-end;align-items:center;gap:8px">'
        +'<button class="b b-s" onclick="'+o.fermer+'">Annuler</button>'
        +'<button class="b b-s" style="'+btnIco+'" onclick="'+o.modele+'">'+icoDl+'Télécharger le modèle Excel</button>'
        +'<button class="b b-p" style="'+btnIco+'" onclick="document.getElementById(\''+pre+'-import-file\').click()">'+icoUp+'Choisir un fichier…</button>'
        +'<input type="file" id="'+pre+'-import-file" accept=".xlsx,.xls,.csv" style="display:none" onchange="'+o.fichier+'">'
      +'</div>'
    +'</div>'
  +'</div>';
}

function artImportModalHtml(){
  if(!ART_IMPORT_MODAL.open) return '';
  return importModalHtml({pre:'art', titre:'Importer — Articles', cols:artImportCols(),
    intro:'Le fichier (Excel .xlsx ou CSV) doit comporter une première ligne d\'en-têtes avec les colonnes ci-dessous. Téléchargez le modèle : il liste les colonnes de la fiche article, il ne reste qu\'à compléter les lignes sans modifier les noms de colonnes. '
      +'Une ligne sans référence crée un article ; une référence existante met à jour la fiche.',
    note:'Contrôle des doublons à l\'import : une référence existante met à jour la fiche ; un code-barres déjà utilisé par un autre article ou un conditionnement est refusé. Un doublon à l\'intérieur du fichier est refusé.',
    fermer:'artImportClose()', modele:'artImportModele()', fichier:'artImportFichier(this)'});
}

function htmlArtList(){
  window.ART_PV_CUR = null;   /* brouillon du prix de vente de la fiche : abandonné au retour à la liste */
  window.ART_ID_CUR = null;   /* même règle pour la référence, la désignation, la catégorie et l'unité */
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
    +(can('IMPORT_DONNEES') ? '<button class="b b-s" onclick="artImportOpen()">Importer</button>' : '')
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
    return '<tr style="cursor:pointer" onclick="ART.cur=\''+esc(a.r)+'\';ART.mode=\'view\';window.ART_EXT_CUR=null;render()">'
      +'<td><span class="mono" style="font-size:12px">'+esc(a.r)+'</span>'
      +(ext.cb?'<br><span style="font-size:11px;color:var(--ink-3)">'+esc(ext.cb)+'</span>':'')
      +(natureLbl?'<span style="margin-left:4px;font-size:10px;padding:1px 5px;border-radius:4px;background:#fff3cd;color:#856404">'+natureLbl+'</span>':'')
      +(artPublie(a.r)?'<span title="Publié sur le portail client" style="margin-left:4px;font-size:10px;padding:1px 5px;border-radius:4px;background:#e7f6ec;color:#1e7b45">Portail</span>':'')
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
      +catActions({voir:'artOuvrir(\''+esc(a.r)+'\',\'view\')', modif:'artOuvrir(\''+esc(a.r)+'\',\'edit\')', suppr:'artSupprimer(\''+esc(a.r)+'\')',
          bloque: a.q ? 'article encore en stock ('+FQ(a.q)+') — passez-le plutôt en inactif' : ''})
      +'</td></tr>';
  }).join('');

  return '<div>'+artImportModalHtml()+entete+filtres
    +'<div class="card" style="padding:0;overflow:hidden"><div style="overflow-x:auto">'
    +'<table class="tbl" style="width:100%"><thead><tr>'
    +'<th>Référence</th><th>Désignation</th><th>Catégorie</th><th>Gamme</th>'
    +'<th style="text-align:right">Prix vente</th><th style="text-align:right">CMUP</th>'
    +'<th style="text-align:right">Marge</th><th style="text-align:right">Stock</th>'
    +'<th>État</th><th>Actions</th>'
    +'</tr></thead><tbody>'+tbody+'</tbody></table></div>'
    +'<div style="padding:8px 12px;font-size:12.5px;color:var(--ink-2);border-top:1px solid var(--line)">'
    +L.length+' article(s) · '+L.filter(function(a){ var e=ART_EXT[a.r]; return !e||e.actif!==false; }).length+' actif(s)'
    +'</div></div></div>';
}

function htmlArtFiche(){
  var isNew = ART.mode==='new';
  var a = isNew ? {r:'',d:'',c:'',u:'',pv:0,cmup:0,q:0,s:0,tva:20}
                : (DB.articles.find(function(x){ return x.r===ART.cur; }) || {r:'',d:'',c:'',u:'',pv:0,cmup:0,q:0,s:0,tva:20});
  if(ART.mode!=='view') a = Object.assign({}, a, artIdFiche(a.r));
  var extBase = isNew
    ? {cb:'',nature:'simple',gamme:'',compteAchat:'',compteVente:'',suivi:true,actif:true,modeStock:'cmup',seuil:0,logistique:[],fournisseurs:[],consigneRef:'',consigneValeur:null,consigneAuto:true,composition:[{art:'',qte:1}]}
    : ((typeof ART_EXT !== 'undefined' && ART_EXT[a.r]) ? ART_EXT[a.r] : {cb:'',nature:'simple',gamme:'',compteAchat:'',compteVente:'',suivi:true,actif:true,modeStock:'cmup',seuil:0,logistique:[],fournisseurs:[],consigneRef:'',consigneValeur:null,consigneAuto:true,composition:[{art:'',qte:1}],conditionnements:[]});
  if(!extBase.composition) extBase.composition = [{art:'',qte:1}];
  if(!extBase.logistique)   extBase.logistique   = [];
  if(!extBase.fournisseurs) extBase.fournisseurs = [];
  if(extBase.consigneAuto === undefined) extBase.consigneAuto = true;
  if(!extBase.modeStock)   extBase.modeStock   = extBase.lot ? 'lot' : 'cmup';
  var ext = (typeof window.ART_EXT_CUR !== 'undefined' && window.ART_EXT_CUR) ? window.ART_EXT_CUR : extBase;
  if(isNew && !window.ART_EXT_CUR) window.ART_EXT_CUR = ext;   /* nouvel article : brouillon conservé d'un affichage à l'autre (unité d'achat, interrupteurs) */
  if(!ext.composition)  ext.composition  = [{art:'',qte:1}];
  if(!ext.conditionnements) ext.conditionnements = [];
  if(!ext.modeStock)    ext.modeStock    = 'cmup';
  if(!ext.fournisseurs) ext.fournisseurs = [];
  if(ext.consigneAuto === undefined) ext.consigneAuto = true;
  var nature = ext.nature || 'simple';
  var isPack = nature === 'pack_propre' || nature === 'pack_somme';
  var isView = ART.mode==='view';
  var editable = can('CATALOGUE_GESTION') && !isView;
  var cats  = []; DB.articles.forEach(function(x){ if(cats.indexOf(x.c)<0) cats.push(x.c); });
  var units  = typeof CAT_UNITES    !== 'undefined' ? CAT_UNITES    : [];
  var gammes = typeof CAT_GAMMES    !== 'undefined' ? CAT_GAMMES    : [];
  var catCpt = typeof CAT_COMPTABLES!== 'undefined' ? CAT_COMPTABLES: [];
  var catTax = typeof CAT_TAXES      !== 'undefined' ? CAT_TAXES     : [];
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
      +'<button class="b b-s" onclick="ART.mode=\'list\';window.ART_EXT_CUR=null;window.ART_IMG_CUR=null;window.ART_PUB_CUR=null;render()">Annuler</button>'
      +'<button class="b b-p" onclick="artEnregistrer('+(isNew?'true':'false')+')">'+(isNew?'Créer':'Enregistrer')+'</button>'
      +'</div>'
    : (isView && can('CATALOGUE_GESTION') ? '<div style="display:flex;gap:8px"><button class="b b-p" onclick="artOuvrir(\''+esc(a.r)+'\',\'edit\')">Modifier</button></div>' : ''))
    +'</div>';

  /* ── Identification ── */
  var pubOn = isNew ? false : artPubFiche(a.r);
  var secIdent = '<div style="padding:14px">'
    /* Publication sur le portail client : seuls les articles publiés ET disponibles en stock y sont proposés */
    +'<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 12px;margin-bottom:14px;border:1px solid var(--line);border-radius:8px;background:var(--bg-2)">'
      +'<label style="display:flex;align-items:center;gap:8px;font-weight:600;cursor:'+(editable?'pointer':'default')+'"><input type="checkbox" id="art-pub"'+(pubOn?' checked':'')+(editable?'':' disabled')+' onchange="artPubSet(this.checked)"> Publier sur le portail client</label>'
      +'<span id="art-pub-etat" style="font-size:12px;padding:2px 8px;border-radius:6px;'+(pubOn?'background:#e7f6ec;color:#1e7b45':'background:#eef0f3;color:#6b7280')+'">'+(pubOn?'Publié':'Non publié')+'</span>'
      +(isNew ? '' : '<span style="font-size:11.5px;color:var(--ink-3)">Disponible pour le portail : <b>'+(window.dispoPortail && window.dispoPortail(a.r)!=null ? F(window.dispoPortail(a.r))+' '+esc(a.u||'') : 'non géré en stock')+'</b> · les quantités mises au panier sur le portail réservent le stock</span>')
    +'</div>'
    +'<div style="display:flex;gap:16px;align-items:flex-start;margin-bottom:12px">'
    +'<div style="flex-shrink:0;width:96px">'
      +'<div id="art-img-box" title="'+(editable?'Cliquez pour choisir la photo de l\'article':'')+'" style="width:96px;height:96px;border-radius:10px;border:2px '+((isNew ? '' : artImgFiche(a.r)) ? 'solid' : 'dashed')+' var(--line);background:var(--bg-2);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;cursor:'+(editable?'pointer':'default')+'" '+(editable?'onclick="document.getElementById(\'art-img-input\').click()"':'')+'>'
        +artImgBox(isNew ? '' : artImgFiche(a.r), editable)
      +'</div>'
      +(editable ? '<input type="file" id="art-img-input" accept="image/*" style="display:none" onchange="artImgPreview(this)">'
        +'<button type="button" id="art-img-del" class="b b-s b-sm" style="margin-top:6px;width:100%;'+((isNew ? '' : artImgFiche(a.r)) ? '' : 'display:none')+'" onclick="artImgRetirer()">Retirer</button>' : '')
      +(isNew ? '' : '<div style="font-size:10px;color:var(--ink-3);margin-top:4px;text-align:center;line-height:1.3">Photo affichée sur le portail client</div>')
    +'</div>'
    +'<div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:12px">'
      +'<div><label class="label-sm">RÉFÉRENCE *</label>'
        +(isNew ? '<input class="inp" style="width:100%" maxlength="30" value="'+esc(a.ref||'')+'" placeholder="ART-XXXXX (automatique si vide)" onchange="artIdSet(\'ref\',this.value)">'
                : '<input class="inp" style="width:100%;background:var(--bg-2)" readonly value="'+esc(a.r)+'">')
      +'</div>'
      /* Référence secondaire : référence externe de l'article (ART_EXT[réf].ref2), affichable dans les lignes des documents (⚙ Champs affichés) */
      +'<div><label class="label-sm">RÉFÉRENCE SECONDAIRE</label>'
        +'<input class="inp" style="width:100%"'+ro+' value="'+esc(ext.ref2||'')+'" placeholder="Référence externe (fournisseur, client…)" onchange="artExtVal(\'ref2\',this.value.trim())">'
        +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">Affichable dans les documents de stock, d\'achat et de vente</div>'
      +'</div>'
      +'<div style="grid-column:1/-1"><label class="label-sm">CODE-BARRES</label>'
        +'<input id="art-cb" class="inp" style="width:100%"'+ro+' value="'+esc(ext.cb||'')+'" placeholder="EAN-13 / Code interne" onchange="if(window.artCbChange) artCbChange(this.value)">'
        +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">Unique : ni un autre article, ni un conditionnement ne peut l\'utiliser</div>'
      +'</div>'
      +'<div><label class="label-sm">DÉSIGNATION *</label>'
        +'<input class="inp" style="width:100%"'+ro+' value="'+esc(a.d)+'" placeholder="Dénomination commerciale" onchange="artIdSet(\'d\',this.value)">'
      +'</div>'
      /* Article de remplacement principal (ART_EXT[réf].rempPrincipal) : proposé en caisse et dans les documents de vente si l'article est en rupture */
      +'<div><label class="label-sm">ARTICLE DE REMPLACEMENT</label>'
        +'<select class="inp" style="width:100%"'+dis+' onchange="artRempPrincipal(this.value)"><option value="">Aucun</option>'
        +DB.articles.filter(function(x){ return x.r!==a.r; }).map(function(x){ return '<option value="'+esc(x.r)+'"'+(ext.rempPrincipal===x.r?' selected':'')+'>'+esc(x.r+' — '+x.d)+'</option>'; }).join('')
        +'</select>'
        /* cochée : l'onglet « Remplacement » apparaît (après Conditionnement) pour lister plusieurs articles */
        +'<label title="Affiche l\'onglet « Remplacement » pour lister plusieurs articles de remplacement" style="display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-size:12px;color:var(--ink-2);white-space:nowrap;cursor:'+(editable?'pointer':'default')+'">'
          +'<input type="checkbox" style="accent-color:var(--primary);margin:0;width:14px;height:14px"'+(ext.rempOnglet?' checked':'')+dis+' onchange="artRempOnglet(this.checked)">Plusieurs articles de remplacement</label>'
      +'</div>'
    +'</div>'
    +'</div>'
    +'<div><label class="label-sm">DESCRIPTION</label>'
      +'<textarea class="inp" rows="2" style="width:100%;resize:vertical"'+ro+' placeholder="Description, notes internes…" onchange="artExtVal(\'desc\',this.value.trim())">'+esc(ext.desc||'')+'</textarea>'
    +'</div>'
    +'</div>';

  /* ── Classement ── */
  var secClass = '<div style="display:grid;grid-template-columns:1fr;gap:10px;padding:14px">'
    +'<div><label class="label-sm">CATÉGORIE *</label>'
      +'<select class="inp" style="width:100%"'+dis+' onchange="artIdSet(\'c\',this.value)"><option value="">— Sélectionner —</option>'
      +cats.map(function(c){ return '<option'+(a.c===c?' selected':'')+'>'+esc(c)+'</option>'; }).join('')
      +'</select></div>'
    /* Unité d'achat : même liste que l'unité de vente (Catalogue › Unités), enregistrée sur la fiche (ART_EXT[réf].uniteAchat) */
    +'<div><label class="label-sm">UNITÉ D\'ACHAT</label>'
      +'<select class="inp" style="width:100%"'+dis+' onchange="artExtVal(\'uniteAchat\',this.value)"><option value="">— Sélectionner —</option>'
      +units.map(function(u){ return '<option value="'+esc(u.abreg)+'"'+(ext.uniteAchat===u.abreg?' selected':'')+'>'+esc(u.lib)+' ('+esc(u.abreg)+')</option>'; }).join('')
      +'</select></div>'
    +'<div><label class="label-sm">UNITÉ DE VENTE *</label>'
      +'<select class="inp" style="width:100%"'+dis+' onchange="artIdSet(\'u\',this.value)"><option value="">— Sélectionner —</option>'
      +units.map(function(u){ return '<option value="'+esc(u.abreg)+'"'+(a.u===u.abreg?' selected':'')+'>'+esc(u.lib)+' ('+esc(u.abreg)+')</option>'; }).join('')
      +'</select></div>'
    +'<div><label class="label-sm">GAMME</label>'
      +'<select class="inp" style="width:100%"'+dis+' onchange="artExtVal(\'gamme\',this.value)"><option value="">Sans gamme</option>'
      +gammes.map(function(g){ return '<option value="'+esc(g.id)+'"'+(ext.gamme===g.id?' selected':'')+'>'+esc(g.lib)+'</option>'; }).join('')
      +'</select></div>'
    +'<div><label class="label-sm">NATURE *</label>'
      +'<select class="inp" style="width:100%"'+dis+' onchange="artNatureChange(this.value)">'
      +'<option value="simple"'+(nature==='simple'?' selected':'')+'>Produit simple</option>'
      +'<option value="pack_propre"'+(nature==='pack_propre'?' selected':'')+'>Pack (prix propre)</option>'
      +'<option value="consigne">Consigne (bouteille / bonbonne)</option>'+'<option value="pack_somme"'+(nature==='pack_somme'?' selected':'')+'>Pack (prix = somme des composants)</option>'
      +'</select></div>'
    +(nature==='pack_propre' ? '<div><label class="label-sm">PRIX DU PACK (Ar)</label><input class="inp" type="number" style="width:100%" min="0"'+ro+' value="'+a.pv+'"></div>' : '')
    +'</div>';

  /* ── Prix de vente (= tarification standard) ── */
  var pvSig = a.pv+'|'+(a.pvType||'HT');   /* recharge le brouillon si le prix a changé ailleurs (grille standard) */
  if(!window.ART_PV_CUR || window.ART_PV_CUR.r !== a.r || window.ART_PV_CUR.sig !== pvSig){
    var s0 = typeof artPrixSaisi==='function' ? artPrixSaisi(a) : {type:'HT', val:a.pv||0};
    window.ART_PV_CUR = {r:a.r, type:s0.type, val:s0.val, sig:pvSig, pa:(a.pa!==undefined ? (a.pa||0) : (a.cmup||0)), paType:a.paType||'HT'};
  }
  var PV = window.ART_PV_CUR;
  if(PV.pa == null) PV.pa = a.pa!==undefined ? (a.pa||0) : (a.cmup||0);
  if(!PV.paType) PV.paType=a.paType||'HT';
  if(PV.paTTC == null) PV.paTTC = +a.paTTC||0;
  /* Prix : Type + prix de vente (non obligatoire), puis prix d'achat et dernier prix d'achat TTC ; sans textes d'explication */
  var secPrix = '<div style="padding:14px;display:grid;grid-template-columns:110px 1fr;gap:12px;align-items:start">'
    +'<div><label class="label-sm">TYPE</label>'
      +'<select id="art-pv-type" class="inp" style="width:100%"'+dis+' onchange="artPvType(this.value)">'
      +'<option value="HT"'+(PV.type==='HT'?' selected':'')+'>HT</option><option value="TTC"'+(PV.type==='TTC'?' selected':'')+'>TTC</option></select></div>'
    +'<div><label class="label-sm">PRIX DE VENTE (Ar)</label>'
      +'<input id="art-pv-val" class="inp num" style="width:100%"'+ro+' value="'+(PV.val>0?F(PV.val):'')+'" placeholder="0" oninput="artPvVal(this.value)"></div>'
    +'<div id="art-pv-taxe" style="grid-column:1/-1">'+artPvTaxeHtml()+'</div>'
    /* Prix d'achat de la fiche : repris dans les documents d'achat quand le fournisseur n'a pas de prix */
    +'<div><label class="label-sm">TYPE</label><select class="inp" style="width:100%"'+dis+' onchange="artPaType(this.value)">'
      +'<option value="HT"'+(PV.paType==='HT'?' selected':'')+'>HT</option><option value="TTC"'+(PV.paType==='TTC'?' selected':'')+'>TTC</option></select></div>'
    +'<div><label class="label-sm">PRIX D\'ACHAT (Ar)</label>'
      +'<input id="art-pa-val" class="inp num" style="width:100%"'+ro+' value="'+(PV.pa>0?F(PV.pa):'')+'" placeholder="0" oninput="artPaVal(this.value)"></div>'
    +'<div style="grid-column:1/-1"><label class="label-sm">DERNIER PRIX D\'ACHAT TTC (Ar / '+esc(a.u||'unité de vente')+')</label>'
      +'<input id="art-pa-ttc-val" class="inp num" style="width:100%"'+ro+' value="'+(PV.paTTC>0?F(PV.paTTC):'')+'" placeholder="0" oninput="artPaTTCVal(this.value)"></div>'
    +'</div>';

  /* ── Taxe et comptabilité ── (affectations rangées sur l'article : ART_EXT[réf].categoriesComptables) */
  var artCatsCmpta = artCptListe();

  var cptaRows = artCatsCmpta.length === 0
    ? '<tr><td colspan="'+(editable?6:5)+'" style="padding:12px 10px;text-align:center;color:var(--ink-3);font-style:italic;">Aucune affectation définie</td></tr>'
    : artCatsCmpta.map(function(r,i){
        var bgType = r.type==='Vente' ? '#e6f4ea' : r.type==='Stock' ? '#fff4e0' : '#e3f0fd';
        var fgType = r.type==='Vente' ? '#1a7a3a' : r.type==='Stock' ? '#8a5a00' : '#1a4e8a';
        return '<tr style="border-bottom:1px solid var(--bd);">'
          +'<td style="padding:7px 10px;"><span style="background:'+bgType+';border-radius:4px;padding:2px 7px;font-size:11.5px;font-weight:600;color:'+fgType+'">'+esc(r.type||'')+'</span></td>'
          +'<td style="padding:7px 10px;color:var(--ink-1);">'+esc(r.categorie||'—')+'</td>'
          +'<td style="padding:7px 10px;color:var(--ink-2);font-family:monospace;font-size:12px;">'+(r.type==='Stock' ? 'Stock '+esc(r.cptGen||'—')+'<br>Variation '+esc(r.cptVar||'—') : esc(r.cptGen||'—'))+'</td>'
          +'<td style="padding:7px 10px;color:var(--ink-2);font-family:monospace;font-size:12px;">'+esc(r.cptAna||'—')+'</td>'
          +'<td style="padding:7px 10px;color:var(--ink-2);">'+esc(r.codeTaxe||'—')+'</td>'
          +(editable ? '<td style="padding:7px 10px;text-align:center;white-space:nowrap"><button class="b b-s b-sm" onclick="artCatComptaEdit('+i+')" title="Modifier">✎</button> <button class="b b-s b-sm" onclick="artCatComptaDel('+i+')" title="Supprimer">✕</button></td>' : '')
          +'</tr>';
      }).join('');

  var secTaxe = '<div style="padding:14px">'
    +'<div style="background:var(--bg-2);border-radius:8px;padding:12px 14px;margin-bottom:16px;">'
    +'<div style="font-size:12px;font-weight:600;color:var(--ink-2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px;">Catégories comptables</div>'
    +'<div style="font-size:12px;color:var(--ink-3);margin-bottom:10px;">Définissez les affectations comptables par type de mouvement (Achat / Vente / Stock). Le code taxe est associé aux taux dans le paramétrage Codes Taxe. '
    +'En <b>Stock</b>, la catégorie est celle du <b>dépôt</b> (Paramétrage › Dépôts) : une affectation Stock sur l\'article remplace les comptes de la catégorie pour cet article.</div>'
    +'<table style="width:100%;border-collapse:collapse;font-size:12.5px;">'
    +'<thead><tr style="background:var(--bg-3);">'
    +'<th style="padding:7px 10px;text-align:left;font-weight:600;color:var(--ink-2);border-bottom:1px solid var(--bd);">Type</th>'
    +'<th style="padding:7px 10px;text-align:left;font-weight:600;color:var(--ink-2);border-bottom:1px solid var(--bd);">Catégorie comptable</th>'
    +'<th style="padding:7px 10px;text-align:left;font-weight:600;color:var(--ink-2);border-bottom:1px solid var(--bd);">Compte général</th>'
    +'<th style="padding:7px 10px;text-align:left;font-weight:600;color:var(--ink-2);border-bottom:1px solid var(--bd);">Compte analytique</th>'
    +'<th style="padding:7px 10px;text-align:left;font-weight:600;color:var(--ink-2);border-bottom:1px solid var(--bd);">Code taxe</th>'
    +(editable ? '<th style="padding:7px 10px;border-bottom:1px solid var(--bd);"></th>' : '')
    +'</tr></thead><tbody>'
    +cptaRows
    +'</tbody></table>'
    +(editable ? '<div style="margin-top:10px;"><button class="b b-s" onclick="artCatComptaOpenModal()">+ Ajouter une affectation</button></div>' : '')
    +'</div>'
    +artCptStockDepots(artCatsCmpta, a)
    +'</div>';
  /* Fournisseurs de l'article : modifiables par le catalogue, ou en proposition soumise à validation (ext-habilitations.js) */
  var editFourn = editable || !!(window.habFournEdit && window.habFournEdit());
  var artLogs = ext.logistique || [];
  /* ── Onglet Tarif › Tarifs fournisseur (ancien onglet « Fournisseur article ») ── */
  var secLogi = '<div style="padding:14px">'

    /* Bloc tableau fournisseurs */
    +'<div style="margin-bottom:16px">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">'
        +'<label class="label-sm" style="margin-bottom:0">FOURNISSEURS DE CET ARTICLE</label>'
        +(editFourn ? '<button class="b b-s b-sm" onclick="artFournOpenModal()" style="font-size:12px;padding:4px 12px">+ Ajouter un fournisseur</button>' : '')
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
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:right">PRIX D\'ACHAT</th>'
            +'<th style="padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;text-align:center;width:60px">DÉLAI (j)</th>'
            +'<th style="padding:7px 8px;width:64px"></th>'
          +'</tr></thead>'
          +'<tbody>'+(function(){
              var fs = ext.fournisseurs || [];
              if(!fs.length) return '<tr><td colspan="9" style="padding:12px;text-align:center;color:var(--ink-3);font-style:italic;font-size:12.5px">Aucun fournisseur rattaché</td></tr>';
              return fs.map(function(f,i){
                return '<tr style="border-bottom:1px solid var(--bd);">'
                  +'<td style="padding:7px 8px;text-align:center;">'+(f.principal ? '<span style="color:#1a7a3a;font-weight:700" title="Principal">★</span>' : !editFourn ? '<span style="color:var(--ink-4)" title="Fournisseur secondaire">☆</span>' : '<button class="b b-s b-sm" onclick="artFournSetPrincipal('+i+')" title="Définir principal" style="font-size:13px;padding:1px 4px">☆</button>')+'</td>'
                  +'<td style="padding:7px 8px;"><b>'+esc(f.lib||f.nom||f.id||'—')+'</b></td>'
                  +'<td style="padding:7px 8px;font-family:monospace;font-size:12px;color:var(--ink-2)">'+esc(f.refArt||'—')+'</td>'
                  +'<td style="padding:7px 8px;font-size:12px">'+(f.uniteAchatId ? '<span class="mono" style="font-size:11px">'+esc(f.uniteAchatId)+'</span> '+esc(f.uniteAchatAbr||'') : '—')+'</td>'
                  +'<td style="padding:7px 8px;text-align:center;font-family:monospace">'+(f.qteAchat != null ? f.qteAchat : '—')+'</td>'
                  +'<td style="padding:7px 8px;text-align:center;font-family:monospace">'+(f.qteVente != null ? f.qteVente : '—')+'</td>'
                  +'<td style="padding:7px 8px;text-align:right;white-space:nowrap;font-family:monospace">'+(f.prix != null ? F(f.prix)+' Ar'+(f.uniteAchatAbr ? '<span style="color:var(--ink-3)"> / '+esc(f.uniteAchatAbr)+'</span>' : '') : '—')+'</td>'
                  +'<td style="padding:7px 8px;text-align:center;">'+(f.delai != null ? f.delai+' j' : '—')+'</td>'
                  +(editFourn ? '<td style="padding:7px 8px;text-align:center;white-space:nowrap"><button class="b b-s b-sm" onclick="artFournOpenModal('+i+')" title="Modifier la tarification">✎</button> <button class="b b-s b-sm" onclick="artFournDel('+i+')" title="Supprimer">✕</button></td>' : '<td></td>')
                  +'</tr>';
              }).join('');
            })()
          +'</tbody>'
        +'</table>'
      +'</div>'
    +'</div>'
  +'</div>';

  /* ── Onglet Tarif › Tarifs client (grilles de Catalogue › Tarifs) ── */
  var tarifIcoLien = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>';
  var tarifBtnIco = 'class="b b-s b-sm" style="width:28px;height:28px;padding:0;display:inline-flex;align-items:center;justify-content:center"';
  var tarifTh = 'padding:7px 8px;font-size:11px;color:var(--ink-3);font-weight:600;';
  var secTarifClient = '<div style="padding:14px">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">'
      +'<label class="label-sm" style="margin-bottom:0">TARIFS CLIENT DE CET ARTICLE</label>'
      +'<button class="b b-s b-sm" onclick="go(\'/catalogue/tarifs\')" style="font-size:12px;padding:4px 12px">Gérer dans Catalogue › Tarifs</button>'
    +'</div>'
    +'<div style="border:1px solid var(--line);border-radius:8px;overflow:hidden">'
      +'<table style="width:100%;border-collapse:collapse">'
        +'<thead><tr style="background:var(--bg-2)">'
          +'<th style="'+tarifTh+'text-align:left">CODE</th>'
          +'<th style="'+tarifTh+'text-align:left">GRILLE</th>'
          +'<th style="'+tarifTh+'text-align:right">COEFFICIENT</th>'
          +'<th style="'+tarifTh+'text-align:center;width:70px">CLIENTS</th>'
          +'<th style="'+tarifTh+'text-align:right">PRIX DE VENTE</th>'
          +'<th style="padding:7px 8px;width:44px"></th>'
        +'</tr></thead>'
        +'<tbody>'+artTarifGrilles().filter(function(g){ return g.actif!==false; }).map(function(g){
            var pg = artPrixGrille(a.r, g.code, a.pv);
            return '<tr style="border-bottom:1px solid var(--bd);">'
              +'<td style="padding:7px 8px;font-family:monospace;font-size:12px;color:var(--ink-2)">'+esc(g.code)+'</td>'
              +'<td style="padding:7px 8px;"><b>'+esc(g.lib)+'</b>'+(g.defaut ? ' <span style="color:#1a7a3a;font-size:11px">● par défaut</span>' : '')
                +'<div style="font-size:11.5px;color:var(--ink-3)">'+esc(g.sub||'')+'</div></td>'
              +'<td style="padding:7px 8px;text-align:right;font-family:monospace">'+g.coef+' %</td>'
              +'<td style="padding:7px 8px;text-align:center;font-family:monospace">'+(g.clients!=null ? g.clients : '—')+'</td>'
              +'<td style="padding:7px 8px;text-align:right;white-space:nowrap;font-family:monospace">'+F(pg.prix)+' Ar'+(pg.particulier ? ' <span style="color:var(--primary)" title="Prix particulier">●</span>' : '')+'</td>'
              +'<td style="padding:7px 8px;text-align:center;width:44px"><button '+tarifBtnIco+' title="Ouvrir Catalogue › Tarifs" onclick="go(\'/catalogue/tarifs\')">'+tarifIcoLien+'</button></td>'
            +'</tr>';
          }).join('')+'</tbody>'
      +'</table>'
    +'</div>'
  +'</div>';

  var tarifSubBtn = function(k, lib){ return '<button class="b '+(ART.tarifSub===k?'b-p':'b-s')+' b-sm" onclick="artTarifSub(\''+k+'\')">'+lib+'</button>'; };
  var secTarif = '<div style="padding:14px 14px 0;display:flex;gap:6px">'+tarifSubBtn('client','Tarifs client')+tarifSubBtn('fourn','Tarifs fournisseur')+'</div>'
    +(ART.tarifSub==='fourn' ? secLogi : secTarifClient);

  /* ── Logistique (fiche article) : poids, volume, circuits de livraison ── */
  var tareArt = artTare(ext);
  var secLogiFiche = '<div style="padding:14px">'
    /* Poids / Volume */
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">'
      +'<div><label class="label-sm">POIDS BRUT UNITAIRE (kg)</label>'
        +'<input class="inp" type="number" min="0" step="0.001" style="width:100%"'+ro+' value="'+(ext.poids||'')+'" placeholder="ex: 0.500" onchange="artPoids(\'poids\',this.value)">'
        +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">Le produit plus tout l\'emballage, en kilogrammes</div>'
      +'</div>'
      +'<div><label class="label-sm">VOLUME UNITAIRE (m³)</label>'
        +'<input class="inp" type="number" min="0" step="0.000001" style="width:100%"'+ro+' value="'+(ext.volume||'')+'" placeholder="ex: 0.002">'
        +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">Volume brut unitaire en mètres cubes</div>'
      +'</div>'
      /* Poids net : le produit seul, sans emballage (kg ou g) ; tare = brut − net, calculée en lecture seule */
      +'<div><label class="label-sm">POIDS NET</label>'
        +'<div style="display:flex;gap:6px">'
          +'<input class="inp" type="number" min="0" step="0.001" style="flex:1;min-width:0"'+ro+' value="'+(ext.poidsNet||'')+'" placeholder="ex: 0.450" onchange="artPoids(\'poidsNet\',this.value)">'
          +'<select class="inp" style="width:70px"'+dis+' onchange="artPoids(\'poidsNetU\',this.value)">'+['kg','g'].map(function(u){ return '<option'+((ext.poidsNetU||'kg')===u?' selected':'')+'>'+u+'</option>'; }).join('')+'</select>'
        +'</div>'
        +'<div style="font-size:11.5px;color:'+(tareArt<0?'var(--danger)':'var(--ink-3)')+';margin-top:3px">'+(tareArt<0?'Poids net supérieur au poids brut : vérifiez la saisie':'Le produit seul, sans emballage à aucun niveau')+'</div>'
      +'</div>'
      +'<div><label class="label-sm">TARE (kg)</label>'
        +'<input class="inp" style="width:100%;background:var(--bg-2)" readonly value="'+(tareArt===null?'':String(+tareArt.toFixed(3)))+'" placeholder="calculée">'
        +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:3px">L\'emballage seul : poids brut − poids net</div>'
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

  /* ── Stock ── (interrupteurs cliquables en modification ; suivi en stock verrouillé si l'article est déjà mouvementé) */
  var suiviVerrou = !isNew && artMouvemente(a.r);
  var icoVerrou = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:block;flex-shrink:0"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
  var togSuivi = '<div style="display:flex;align-items:center;justify-content:space-between">'
    +'<div><b style="font-size:13.5px">Produit suivi en stock</b>'
      +(suiviVerrou ? '<div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--ink-3);margin-top:2px">'+icoVerrou+'Article déjà mouvementé : le suivi en stock ne peut plus être modifié</div>' : '')
    +'</div>'
    +'<span title="'+(suiviVerrou?'Article déjà mouvementé':'')+'" style="display:inline-block;width:40px;height:22px;border-radius:11px;background:'+(ext.suivi?'var(--ok)':'var(--ink-4)')+';position:relative;cursor:'+(editable?(suiviVerrou?'not-allowed':'pointer'):'default')+(suiviVerrou?';opacity:.6':'')+'" onclick="'+(editable?'artSuiviToggle()':'')+'">'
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
      +'<input class="inp" type="number" style="width:140px" min="0"'+ro+' value="'+(ext.seuil||0)+'"></div>'
  ) : '';
  var togActif = '<div style="display:flex;align-items:center;justify-content:space-between">'
    +'<b style="font-size:13.5px">Article actif</b>'
    +'<span style="display:inline-block;width:40px;height:22px;border-radius:11px;background:'+(ext.actif!==false?'var(--ok)':'var(--ink-4)')+';position:relative;cursor:'+(editable?'pointer':'default')+'" onclick="'+(editable?'artActifToggle()':'')+'">'
      +'<span style="display:block;width:18px;height:18px;border-radius:50%;background:#fff;position:absolute;top:2px;'+(ext.actif!==false?'right:2px':'left:2px')+';box-shadow:0 1px 3px rgba(0,0,0,.2)"></span>'
    +'</span></div>';
  var secStock = '<div style="padding:14px;display:grid;grid-template-columns:1fr;gap:12px">'+togSuivi+togActif+stockExtra+'</div>';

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

  /* ── Conditionnement (vente) ── */
  var condLines = ext.conditionnements || [];
  var condCount = condLines.length;
  var condTbody = condLines.length === 0
    ? '<tr><td colspan="'+(editable?6:4)+'" style="padding:12px 10px;text-align:center;color:var(--ink-3);font-style:italic;">Aucun conditionnement défini</td></tr>'
    : condLines.map(function(c,i){
        return '<tr style="border-bottom:1px solid var(--line)">'
          +'<td style="padding:7px 10px;color:var(--ink-3);font-size:12px;text-align:center">'+(i+1)+'</td>'
          +'<td style="padding:7px 10px;font-weight:500">'+esc(c.lib||'—')+'</td>'
          +'<td style="padding:7px 10px;color:var(--ink-2)">'+esc(c.ref||'—')+'</td>'
          +'<td style="padding:7px 10px;color:var(--ink-2)">'+esc(c.cb||'—')+'</td>'
          +'<td style="padding:7px 10px;text-align:right;color:var(--primary);font-weight:600">'+Number(c.qte||1).toFixed(2)+'</td>'
          +(editable ? '<td style="padding:7px 10px;text-align:center;white-space:nowrap">'
            +'<button class="b b-s b-sm" onclick="artCondEditOpen('+i+')" title="Modifier" style="margin-right:4px">✎</button>'
            +'<button class="b b-s b-sm" onclick="artCondDel('+i+')" title="Supprimer">✕</button>'
            +'</td>' : '')
          +'</tr>';
      }).join('');
  var secCond = '<div style="padding:14px">'
    +'<table style="width:100%;border-collapse:collapse;font-size:13px">'
      +'<thead><tr style="border-bottom:2px solid var(--bd)">'
        +'<th style="padding:7px 10px;text-align:center;font-weight:600;color:var(--ink-3);width:36px">#</th>'
        +'<th style="padding:7px 10px;text-align:left;font-weight:600;color:var(--ink-2)">Énuméré</th>'
        +'<th style="padding:7px 10px;text-align:left;font-weight:600;color:var(--ink-2)">Référence</th>'
        +'<th style="padding:7px 10px;text-align:left;font-weight:600;color:var(--ink-2)">Code barres</th>'
        +'<th style="padding:7px 10px;text-align:right;font-weight:600;color:var(--ink-2)">Quantité</th>'
        +(editable ? '<th style="padding:7px 10px" colspan="2"></th>' : '')
      +'</tr></thead>'
      +'<tbody>'+condTbody+'</tbody>'
    +'</table>'
    +(editable ? '<div style="margin-top:10px"><button class="b b-s" onclick="artCondOpenModal()">+ Ajouter un conditionnement</button></div>' : '')
    +'</div>';

  /* ── Remplacement : article principal puis autres articles de remplacement (onglet activé sur la fiche) ── */
  var rempLines = artRempListe(a.r, ext);
  var rempCount = rempLines.length;
  var rempTh = function(lib, al){ return '<th style="padding:7px 6px;text-align:'+(al||'left')+';font-weight:600;color:var(--ink-2);white-space:normal">'+lib+'</th>'; };
  var rempTbody = rempLines.length === 0
    ? '<tr><td colspan="'+(editable?11:10)+'" style="padding:12px 10px;text-align:center;color:var(--ink-3);font-style:italic;">Aucun remplacement défini</td></tr>'
    : rempLines.map(function(x,i){
        /* ligne Catégorie : tous les articles de la catégorie sont proposés (sens unique, sans stock ni prix propres) */
        var inf = x.cat ? {d:x.cat, stock:'—', pv:'—', ecart:'—'} : artRempInfo(x.r, a), q = '\''+esc(artRempCle(x))+'\'', ed = editable && !x.depuis;
        var nCat = x.cat ? DB.articles.filter(function(y){ return y.c===x.cat && y.r!==a.r; }).length : 0;
        return '<tr style="border-bottom:1px solid var(--line)'+(artRempValide(x)?'':';opacity:.55')+'" title="'+(artRempValide(x)?'':'Hors période de validité')+'">'
          +'<td style="padding:7px 6px;color:var(--ink-3);font-size:12px;text-align:center">'+(i+1)+'</td>'
          /* colonne fixe : l'étoile du principal reste alignée sur une même verticale */
          +'<td style="padding:7px 0;width:22px;text-align:center">'+artRempEtoile(x)+'</td>'
          +'<td style="padding:7px 6px;color:var(--ink-2);white-space:nowrap">'+(x.cat ? '<span style="font-size:11.5px;padding:2px 8px;border-radius:6px;background:var(--bg-2);color:var(--ink-2)">Catégorie</span>' : esc(x.r))+'</td>'
          +'<td style="padding:7px 6px;font-weight:500">'+esc(inf.d)
            +(x.depuis?'<div style="font-size:11px;color:var(--ink-3);font-weight:400">Réciproque, défini sur la fiche '+esc(x.depuis)+'</div>':'')
            +(x.cat?'<div style="font-size:11px;color:var(--ink-3);font-weight:400">'+nCat+' article(s) de la catégorie proposé(s)</div>':'')+'</td>'
          +'<td style="padding:7px 6px">'+(ed && !x.cat
            ? '<select class="inp" style="width:124px" onchange="artRempVal('+q+',\'sens\',this.value)">'
              +'<option value="unique"'+(x.sens!=='reciproque'?' selected':'')+'>Sens unique</option>'
              +'<option value="reciproque"'+(x.sens==='reciproque'?' selected':'')+'>Réciproque</option></select>'
            : (x.sens==='reciproque'?'Réciproque':'Sens unique'))+'</td>'
          +'<td style="padding:7px 6px;text-align:right">'+inf.stock+'</td>'
          +'<td style="padding:7px 6px;text-align:right">'+inf.pv+'</td>'
          +'<td style="padding:7px 6px;text-align:right;white-space:nowrap">'+inf.ecart+'</td>'
          +'<td style="padding:7px 6px">'+(ed ? '<input type="date" class="inp" style="width:130px" value="'+esc(x.debut||'')+'" onchange="artRempVal('+q+',\'debut\',this.value)">' : esc(artRempDate(x.debut)))+'</td>'
          +'<td style="padding:7px 6px">'+(ed ? '<input type="date" class="inp" style="width:130px" value="'+esc(x.fin||'')+'" onchange="artRempVal('+q+',\'fin\',this.value)">' : esc(artRempDate(x.fin)))+'</td>'
          +(editable ? '<td style="padding:7px 6px;text-align:center;white-space:nowrap">'+(ed
            /* gabarit .ra : bouton « principal » grisé (et non retiré) sur la ligne principale, la corbeille reste sur la même verticale */
            ? raBtn('star', x.principal?'Article de remplacement principal':x.cat?'Une catégorie ne peut pas être principale':'Définir comme principal','artRempDefPrincipal('+q+')', x.principal||x.cat?' disabled':'')
              +raBtn('trash','Retirer','artRempDel('+q+')')
            : '')+'</td>' : '')
          +'</tr>';
      }).join('');
  var secRemp = '<div style="padding:14px">'
    +'<div style="background:var(--bg-2);border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;color:var(--ink-2);display:flex;align-items:center;gap:8px">'
      +'<span style="color:var(--primary);display:inline-flex">'+artRempIco('swap',15)+'</span>'
      +'Proposés en caisse et dans les documents de vente quand l\'article est en rupture de stock, dans l\'ordre ci-dessous et pendant leur période de validité.'
    +'</div>'
    +'<table style="width:100%;border-collapse:collapse;font-size:13px">'
      +'<thead><tr style="border-bottom:2px solid var(--bd)">'
        +'<th style="padding:7px 6px;text-align:center;font-weight:600;color:var(--ink-3);width:36px">Rang</th><th style="width:22px"></th>'
        +rempTh('Code')+rempTh('Désignation')+rempTh('Sens')+rempTh('Stock disponible','right')+rempTh('Prix de vente','right')+rempTh('Écart de prix','right')
        +rempTh('Début de validité')+rempTh('Fin de validité')
        +(editable ? '<th style="padding:7px 6px;width:84px"></th>' : '')
      +'</tr></thead>'
      +'<tbody>'+rempTbody+'</tbody>'
    +'</table>'
    +(editable ? '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">'
      /* Remplacer par : un article précis, ou une catégorie (tous ses articles sont proposés à la vente) */
      +'<select id="art-remp-type" class="inp" style="width:130px" onchange="artRempType(this.value)"><option value="article">Article</option><option value="categorie">Catégorie</option></select>'
      +'<select id="art-remp-add" class="inp" style="flex:1 1 260px;max-width:420px"><option value="">— Article de remplacement —</option>'
      +DB.articles.filter(function(x){ return x.r!==a.r && !rempLines.some(function(y){ return y.r===x.r; }); }).map(function(x){ return '<option value="'+esc(x.r)+'">'+esc(x.r+' — '+x.d)+'</option>'; }).join('')
      +'</select>'
      +'<select id="art-remp-cat" class="inp" style="flex:1 1 260px;max-width:420px;display:none"><option value="">— Catégorie de remplacement —</option>'
      +cats.filter(function(c){ return !rempLines.some(function(y){ return y.cat===c; }); }).map(function(c){ return '<option value="'+esc(c)+'">'+esc(c)+'</option>'; }).join('')
      +'</select>'
      +'<select id="art-remp-sens" class="inp" style="width:150px"><option value="unique">Sens unique</option><option value="reciproque">Réciproque</option></select>'
      +'<button class="b b-s" onclick="artRempAjout()">+ Ajouter un remplacement</button>'
    +'</div>' : '')
    +'</div>';

  /* ── Icônes ── */
  var icoIdent = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>';
  var icoClass = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';
  var icoTaxe  = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>';
  var icoLogi  = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>';
  var icoStock = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>';
  var icoConsigne = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"></path></svg>';
  var icoCompo = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>';
  var icoCond  = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>';

  /* ── Navigation par onglets ── */
  var tabIsCond = ART.tab === 'conditionnement';
  var tabIsTaxe = ART.tab === 'taxe';
  var tabIsLogi = ART.tab === 'logistique';
  var tabIsComp = ART.tab === 'composition' && isPack;
  var tabIsRemp = ART.tab === 'remplacement' && !!ext.rempOnglet;
  var tabFiche = !tabIsCond && !tabIsTaxe && !tabIsLogi && !tabIsComp && !tabIsRemp;
  var tabBtnStyle = function(active){ return 'padding:9px 20px;border:none;background:transparent;cursor:pointer;font-size:14px;font-weight:'+(active?'700':'400')+';color:'+(active?'var(--primary)':'var(--ink-2)')+';border-bottom:2px solid '+(active?'var(--primary)':'transparent')+';margin-bottom:-2px'; };
  var tabNav = '<div style="display:flex;gap:0;border-bottom:2px solid var(--line);margin-bottom:14px">'
    +'<button onclick="artTab(\'fiche\')" style="'+tabBtnStyle(tabFiche)+'">Fiche article</button>'
    +(isPack ? '<button onclick="artTab(\'composition\')" style="'+tabBtnStyle(tabIsComp)+'">Composition'
        +(compLines.filter(function(c){ return c.art; }).length ? ' <span style="background:var(--primary);color:#fff;font-size:11px;font-weight:700;padding:1px 6px;border-radius:10px;margin-left:4px">'+compLines.filter(function(c){ return c.art; }).length+'</span>' : '')
        +'</button>' : '')
    +'<button onclick="artTab(\'conditionnement\')" style="'+tabBtnStyle(tabIsCond)+'">Conditionnement'
      +(condCount ? ' <span style="background:var(--primary);color:#fff;font-size:11px;font-weight:700;padding:1px 6px;border-radius:10px;margin-left:4px">'+condCount+'</span>' : '')
    +'</button>'
    +(ext.rempOnglet ? '<button onclick="artTab(\'remplacement\')" style="'+tabBtnStyle(tabIsRemp)+'">Remplacement'
      +(rempCount ? ' <span style="background:var(--primary);color:#fff;font-size:11px;font-weight:700;padding:1px 6px;border-radius:10px;margin-left:4px">'+rempCount+'</span>' : '')
      +'</button>' : '')
    +'<button onclick="artTab(\'logistique\')" style="'+tabBtnStyle(tabIsLogi)+'">Tarif</button>'
    +'<button onclick="artTab(\'taxe\')" style="'+tabBtnStyle(tabIsTaxe)+'">Taxe et comptabilité</button>'
    +'</div>';

  var ficheCards = '<div style="display:flex;flex-direction:column;gap:10px">'
    +artCard('identification','Identification',secIdent,icoIdent)
    /* Classement, Prix et Stock : même hauteur sur la ligne (les cartes s'étirent) */
    +'<style>.art-eq{display:flex;flex-direction:column;min-width:0}.art-eq>.card{flex:1;margin:0}#art-pv-taxe:empty{display:none}</style>'
    +'<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:stretch">'
      +'<div class="art-eq" style="flex:1 1 300px">'+artCard('classement','Classement',secClass,icoClass)+'</div>'
      +'<div class="art-eq" style="flex:1 1 300px">'+artCard('prix','Prix',secPrix,icoTaxe)+'</div>'
      +'<div class="art-eq" style="flex:1 1 300px">'+artCard('stock','Stock et disponibilité',secStock,icoStock)+'</div>'
    +'</div>'
    +'<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:stretch">'
      +'<div class="art-eq" style="flex:1 1 420px">'+artCard('logistique','Logistique',secLogiFiche,icoLogi)+'</div>'
      +'<div class="art-eq" style="flex:1 1 420px">'+artCard('consigne','Consignation',secConsigne,icoConsigne)+'</div>'
    +'</div>'
    +'</div>';

  /* ── Modal : Ajouter un conditionnement ── */
  var modalCond = '';
  if(typeof ART_COND_MODAL !== 'undefined' && ART_COND_MODAL.open){
    var condUnits = (typeof CAT_UNITES !== 'undefined' ? CAT_UNITES : []).filter(function(u){ return u.type === 'Conditionnement'; });
    var condUnitsOpts = condUnits.map(function(u){
      return '<option value="'+esc(u.id)+'"'+(ART_COND_MODAL.uniteId===u.id?' selected':'')+'>'+esc(u.id+' \u2014 '+u.lib+' ('+u.abreg+')')+'</option>';
    }).join('');
    var selUnit = condUnits.find(function(u){ return u.id === ART_COND_MODAL.uniteId; });
    var enumItems = selUnit && selUnit.enum ? selUnit.enum : [];
    var enumOpts = enumItems.map(function(e){
      return '<option value="'+esc(e.id)+'"'+(ART_COND_MODAL.enumId===e.id?' selected':'')+'>'+esc(e.id+' \u2014 '+e.lib)+'</option>';
    }).join('');
    modalCond = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
      +'<div class="card" style="width:480px;max-width:95vw;padding:0;overflow:hidden">'
        +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
          +'<b style="font-size:15px">'+(ART_COND_MODAL.editIdx>=0?'Modifier le conditionnement':'Ajouter un conditionnement')+'</b>'
          +'<button onclick="artCondCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
        +'</div>'
        +'<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
          +'<div>'
            +'<label class="label-sm">UNIT\u00c9 DE CONDITIONNEMENT *</label>'
            +'<select id="cond-modal-unite" class="inp" style="width:100%" onchange="artCondUniteChange(this.value)">'
              +'<option value="">\u2014 S\u00e9lectionner une unit\u00e9 \u2014</option>'
              +(condUnitsOpts||'<option value="" disabled>Aucune unit\u00e9 de type Conditionnement param\u00e9tr\u00e9e</option>')
            +'</select>'
          +'</div>'
          +(ART_COND_MODAL.uniteId
            ? '<div>'
                +'<label class="label-sm">\u00c9NUM\u00c9R\u00c9 *</label>'
                +'<select id="cond-modal-enum" class="inp" style="width:100%" onchange="artCondEnumChange(this.value)">'
                  +'<option value="">\u2014 S\u00e9lectionner un \u00e9num\u00e9r\u00e9 \u2014</option>'
                  +enumOpts
                  +'<option value="__NEW__" style="color:var(--primary);font-weight:600">\u2795 Nouveau code \u00e9num\u00e9r\u00e9...</option>'
                +'</select>'
                +(ART_COND_MODAL.newEnumMode
                  ? '<div style="border:1px solid var(--primary);border-radius:6px;padding:10px;margin-top:6px;background:var(--surface-2)">'
                      +'<div style="font-size:12px;font-weight:600;color:var(--primary);margin-bottom:8px">\u2795 D\u00e9finir un nouvel \u00e9num\u00e9r\u00e9</div>'
                      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'
                        +'<div>'
                          +'<label class="label-sm">CODE *</label>'
                          +'<input id="cond-new-enum-id" class="inp" style="width:100%" value="'+esc(ART_COND_MODAL.newEnumId||'')+'" placeholder="ex: U-BT-10" oninput="artCondNewEnumIdChange(this.value)">'
                        +'</div>'
                        +'<div>'
                          +'<label class="label-sm">LIBELL\u00c9 *</label>'
                          +'<input id="cond-new-enum-lib" class="inp" style="width:100%" value="'+esc(ART_COND_MODAL.newEnumLib||'')+'" placeholder="ex: Bouteille de 10" oninput="artCondNewEnumLibChange(this.value)">'
                        +'</div>'
                      +'</div>'
                      +'<div style="margin-top:6px">'
                        +'<label class="label-sm">QUANTIT\u00c9 PAR D\u00c9FAUT</label>'
                        +'<input id="cond-new-enum-qte" class="inp" type="number" min="1" step="1" style="width:120px" value="'+( ART_COND_MODAL.newEnumQte||1)+'" oninput="artCondNewEnumQteChange(this.value)">'
                      +'</div>'
                    +'</div>'
                  : '')
              +'</div>'
            : '')
          +((ART_COND_MODAL.enumId || ART_COND_MODAL.newEnumMode)
            ? '<div>'
                +'<label class="label-sm">LIBELL\u00c9 (modifiable) *</label>'
                +'<input id="cond-modal-lib" class="inp" style="width:100%" value="'+esc(ART_COND_MODAL.lib||'')+'" placeholder="ex: Bo\u00eete de 12">'
              +'</div>'
              +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
                +'<div>'
                  +'<label class="label-sm">R\u00c9F\u00c9RENCE ARTICLE</label>'
                  +'<input id="cond-modal-ref" class="inp" style="width:100%" value="'+esc(ART_COND_MODAL.ref||'')+'" placeholder="ex: ART-001-BX12">'
                  +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">R\u00e9f. propre \u00e0 cet article</div>'
                +'</div>'
                +'<div>'
                  +'<label class="label-sm">CODE BARRES</label>'
                  +'<input id="cond-modal-cb" class="inp" style="width:100%" value="'+esc(ART_COND_MODAL.cb||'')+'" placeholder="ex: 3700000000000">'
                +'</div>'
              +'</div>'
              +'<div>'
                +'<label class="label-sm">QUANTIT\u00c9 DU CONDITIONNEMENT *</label>'
                +'<input id="cond-modal-qte" class="inp" type="number" min="1" step="1" style="width:100%" value="'+(ART_COND_MODAL.qte||1)+'">'
                +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">Nombre d\'unit\u00e9s de vente dans ce conditionnement (par d\u00e9faut : param\u00e8tre de l\'\u00e9num\u00e9r\u00e9)</div>'
              +'</div>'
            : '')
        +'</div>'
        +'<div style="padding:12px 16px;border-top:1px solid var(--bd);display:flex;justify-content:space-between;align-items:center;gap:8px">'
          +((ART_COND_MODAL.enumId || ART_COND_MODAL.newEnumMode)
            ? '<label style="font-size:12px;color:var(--ink-3);display:flex;align-items:center;gap:6px;cursor:pointer">'
              +'<input type="checkbox" id="cond-modal-save-enum" style="accent-color:var(--primary)">'
              +'Enregistrer aussi dans la liste des \u00e9num\u00e9r\u00e9s de l\'unit\u00e9</label>'
            : '<span></span>')
          +'<div style="display:flex;gap:8px">'
            +'<button class="b b-s" onclick="artCondCloseModal()">Annuler</button>'
            +((ART_COND_MODAL.enumId || ART_COND_MODAL.newEnumMode) ? '<button class="b b-p" onclick="artCondAdd()">'+(ART_COND_MODAL.editIdx>=0?'Enregistrer':'Ajouter')+'</button>' : '')
          +'</div>'
        +'</div>'
      +'</div>'
    +'</div>';
  }

  /* ── Modal : Ajouter un fournisseur ── */
  var modalFourn = '';
  if(typeof ART_FOURN_MODAL !== 'undefined' && ART_FOURN_MODAL.open){
    /* Liste des fournisseurs (Tiers › Fournisseurs) ; ceux déjà rattachés à l'article sont exclus,
       sauf celui de la ligne en cours de modification */
    var tiers = artFournListe(), dejaLies = (ext.fournisseurs||[]).filter(function(f,i){ return i!==ART_FOURN_MODAL.idx; }).map(function(f){ return f.id; });
    var dispo = tiers.filter(function(t){ return dejaLies.indexOf(t.c)<0; });
    var tiersOpts = dispo.map(function(t){ return '<option value="'+esc(t.c)+'">'+esc(t.c+' — '+t.n)+'</option>'; }).join('');
    var tiersAide = !tiers.length ? 'Aucun fournisseur dans Tiers › Fournisseurs.'
      : !dispo.length ? 'Tous les fournisseurs sont déjà rattachés à cet article.'
      : dispo.length+' fournisseur(s) de la liste Tiers › Fournisseurs.';
    modalFourn = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
      +'<div class="card" style="width:460px;max-width:95vw;padding:0;overflow:hidden">'
        +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
          +'<b style="font-size:15px">'+(ART_FOURN_MODAL.idx>=0 ? 'Modifier la tarification fournisseur' : 'Rattacher un fournisseur')+'</b>'
          +'<button onclick="artFournCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
        +'</div>'
        +'<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
          +'<div>'
            +'<label class="label-sm">FOURNISSEUR *</label>'
            +'<select id="fourn-modal-sel" class="inp" style="width:100%" onchange="artFournChoix(this.value)">'
              +'<option value="">— Sélectionner —</option>'
              +tiersOpts
            +'</select>'
            +'<input type="hidden" id="fourn-modal-id" value="">'
            +'<input type="hidden" id="fourn-modal-lib" value="">'
            +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">'+tiersAide
              +' <a href="#" onclick="event.preventDefault();artFournCloseModal();go(\'/tiers/fournisseurs\')" style="color:var(--accent)">Gérer les fournisseurs</a></div>'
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
            +'<label class="label-sm">UNITÉ D\'ACHAT</label>'
            +'<select id="fourn-modal-unite" class="inp" style="width:100%" onchange="artFournUniteResetQte()">'
              +'<option value="">— Sélectionner —</option>'
              +(function(){
                /* Par défaut : unité de vente de la fiche article (1 unité d'achat = 1 unité de vente) */
                var uDef = artUniteFiche(a), UU = typeof CAT_UNITES !== 'undefined' ? CAT_UNITES : [];
                return (UU.some(function(u){ return u.id===uDef.id; }) ? '' : '<option value="'+esc(uDef.id)+'|'+esc(uDef.abreg)+'" selected>'+esc(uDef.abreg+' — Unité de la fiche article')+'</option>')
                  + UU.map(function(u){ return '<option value="'+esc(u.id)+'|'+esc(u.abreg)+'"'+(u.id===uDef.id?' selected':'')+'>'+esc(u.id+' — '+u.lib+' ('+u.abreg+')'+(u.id===uDef.id?' · unité de la fiche article':''))+'</option>'; }).join('');
              })()
            +'</select>'
          +'</div>'

          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
            +'<div>'
              +'<label class="label-sm">QTÉ DE CONDITIONNEMENT (achat)</label>'
              +'<input id="fourn-modal-qteachat" class="inp" type="number" min="0" step="any" style="width:100%" placeholder="ex: 12" value="1" oninput="artFournConvMaj()">'
              +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">Nombre d\'unités d\'achat par conditionnement</div>'
            +'</div>'
            +'<div>'
              +'<label class="label-sm">QTÉ STOCK VENTE CORRESPONDANTE</label>'
              +'<input id="fourn-modal-qtevente" class="inp" type="number" min="0" step="any" style="width:100%" placeholder="ex: 12" value="1" oninput="artFournConvMaj()">'
              +'<div style="font-size:11px;color:var(--ink-3);margin-top:3px">Qté en unité de vente = 1 conditionnement</div>'
            +'</div>'
          +'</div>'
          +'<div id="fourn-modal-conv" style="background:var(--bg-2);border-radius:8px;padding:8px 10px;font-size:12px;color:var(--ink-2);line-height:1.5">Choisissez l\'unité d\'achat et les deux quantités pour voir la conversion.</div>'
        +'</div>'
        +'<div style="padding:12px 16px;border-top:1px solid var(--line);display:flex;justify-content:flex-end;gap:8px">'
          +'<button class="b b-s" onclick="artFournCloseModal()">Annuler</button>'
          +'<button class="b b-p" onclick="artFournAdd()">'+(ART_FOURN_MODAL.idx>=0 ? 'Enregistrer' : 'Rattacher')+'</button>'
        +'</div>'
      +'</div>'
    +'</div>';
  }

  /* ── Modal : Ajouter une affectation comptable ── */
  var modalCpta = '';
  if(typeof ART_CPT_MODAL !== 'undefined' && ART_CPT_MODAL.open){
    var catCptM = typeof CAT_COMPTABLES !== 'undefined' ? CAT_COMPTABLES : [];
    var catTaxM = typeof CAT_TAXES !== 'undefined' ? CAT_TAXES : [];
    var planCpt = typeof PLAN_COMPTABLE !== 'undefined' ? PLAN_COMPTABLE : [];
    /* Options plan comptable groupées par classe */
    var planOptsAchat = planCpt.filter(function(c){ return c.classe==='6'; }).map(function(c,i){
      return '<option value="'+esc(c.num)+'">'+esc(c.num+' — '+c.lib)+'</option>';
    }).join('');
    var planOptsVente = planCpt.filter(function(c){ return c.classe==='7'; }).map(function(c,i){
      return '<option value="'+esc(c.num)+'">'+esc(c.num+' — '+c.lib)+'</option>';
    }).join('');
    var planOptsStock = planCpt.filter(function(c){ return c.classe==='3'; }).map(function(c){
      return '<option value="'+esc(c.num)+'">'+esc(c.num+' — '+c.lib)+'</option>';
    }).join('');
    var planOptsAll = '<optgroup label="Classe 3 — Stocks">'+planOptsStock+'</optgroup>'
      +'<optgroup label="Classe 6 — Charges">'+planOptsAchat+'</optgroup>'
      +'<optgroup label="Classe 7 — Produits">'+planOptsVente+'</optgroup>';
    var planOptsVar = planCpt.filter(function(c){ return /^603/.test(c.num); }).map(function(c){
      return '<option value="'+esc(c.num)+'">'+esc(c.num+' — '+c.lib)+'</option>';
    }).join('');
    var allOpts = catCptM.map(function(c,i){
      return '<option value="'+i+'" data-dom="'+(c.domaine||'')+'">'+esc(c.lib||c.id||'')+'</option>';
    }).join('');
    var taxOpts = catTaxM.map(function(t,i){
      return '<option value="'+i+'">'+esc(t.id+' — '+t.lib)+'</option>';
    }).join('');
    modalCpta = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000;display:flex;align-items:center;justify-content:center">'
      +'<div class="card" style="width:500px;max-width:95vw;padding:0;overflow:hidden">'
        +'<div style="padding:14px 16px;background:var(--primary);color:var(--inv);display:flex;align-items:center;justify-content:space-between">'
          +'<b style="font-size:15px">'+(ART_CPT_MODAL.editIdx>=0?'Modifier l\'affectation comptable':'Ajouter une affectation comptable')+'</b>'
          +'<button onclick="artCatComptaCloseModal()" style="background:none;border:none;color:var(--inv);cursor:pointer;font-size:18px;line-height:1">&#x2715;</button>'
        +'</div>'
        +'<div style="padding:16px;display:flex;flex-direction:column;gap:12px">'
          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">'
            +'<div>'
              +'<label class="label-sm">TYPE *</label>'
              +'<select id="cpta-modal-type" class="inp" style="width:100%" onchange="artCptTypeChange(this.value)">'
                +'<option value="Achat">Achat</option>'
                +'<option value="Vente" selected>Vente</option>'
                +'<option value="Stock">Stock</option>'
              +'</select>'
            +'</div>'
            +'<div id="cpta-modal-taxe-bloc">'
              +'<label class="label-sm">CODE TAXE</label>'
              +'<select id="cpta-modal-taxe" class="inp" style="width:100%">'
                +'<option value="-1">— Aucun —</option>'
                +taxOpts
              +'</select>'
            +'</div>'
          +'</div>'
          +'<div>'
            +'<label class="label-sm">CATÉGORIE COMPTABLE *</label>'
            +'<select id="cpta-modal-cat" class="inp" style="width:100%" onchange="artCptCatChange(this.value)">'
              +'<option value="-1">— Sélectionner —</option>'
              +allOpts
            +'</select>'
            +'<div id="cpta-modal-info" style="font-size:11.5px;color:var(--ink-3);margin-top:4px">Le code taxe est repris de la catégorie comptable choisie.</div>'
          +'</div>'
          +'<div>'
            +'<label id="cpta-modal-cptgen-lbl" class="label-sm">COMPTE GÉNÉRAL</label>'
            +'<select id="cpta-modal-cptgen" class="inp" style="width:100%">'
              +'<option value="">— Sélectionner un compte —</option>'
              +planOptsAll
            +'</select>'
          +'</div>'
          +'<div id="cpta-modal-cptvar-bloc" style="display:none">'
            +'<label class="label-sm">COMPTE DE VARIATION DE STOCK</label>'
            +'<select id="cpta-modal-cptvar" class="inp" style="width:100%">'
              +'<option value="">— Sélectionner un compte —</option>'
              +planOptsVar
            +'</select>'
            +'<div style="font-size:11.5px;color:var(--ink-3);margin-top:4px">Comptes repris de la catégorie Stock ; ils s\'appliquent à cet article dans les dépôts rattachés à cette catégorie.</div>'
          +'</div>'
          +'<div>'
            +'<label class="label-sm">SECTION ANALYTIQUE</label>'
            +'<input id="cpta-modal-cptana" class="inp" style="width:100%" placeholder="ex: ANA-001">'
          +'</div>'
        +'</div>'
        +'<div style="padding:12px 16px;border-top:1px solid var(--line);display:flex;justify-content:flex-end;gap:8px">'
          +'<button class="b b-s" onclick="artCatComptaCloseModal()">Annuler</button>'
          +'<button class="b b-p" onclick="artCatComptaAdd()">'+(ART_CPT_MODAL.editIdx>=0?'Enregistrer':'Ajouter')+'</button>'
        +'</div>'
      +'</div>'
    +'</div>';
  }

  return '<div>'+modalFourn+modalCpta+modalCond+titre+tabNav
    +(tabIsCond ? secCond
      : tabIsRemp ? '<div class="card pad0">'+secRemp+'</div>'
      : tabIsTaxe ? '<div class="card pad0">'+secTaxe+'</div>'
      : tabIsLogi ? '<div class="card pad0">'+secTarif+'</div>'
      : tabIsComp ? secCompo : ficheCards)
    +'</div>';

}

/* ── État modal fournisseur ── */
var ART_FOURN_MODAL = {open:false, idx:-1};
/* idx absent : nouveau rattachement ; idx ≥ 0 : modification de la tarification fournisseur existante */
window.artFournOpenModal = function(idx){
  ART_FOURN_MODAL.open = true;
  ART_FOURN_MODAL.idx = (typeof idx === 'number') ? idx : -1;
  render();
  var f = ART_FOURN_MODAL.idx >= 0 ? (artExtCourant().fournisseurs||[])[ART_FOURN_MODAL.idx] : null;
  if(!f){ artFournConvMaj(); return; }
  var g = function(id){ return document.getElementById(id); }, set = function(id, v){ var e=g(id); if(e) e.value = (v==null ? '' : v); };
  var sel = g('fourn-modal-sel'), cle = f.id;
  if(sel){
    if(![].some.call(sel.options, function(o){ return o.value===cle; })){ var o=document.createElement('option'); o.value=cle; o.textContent=f.id+' — '+(f.lib||''); sel.appendChild(o); }
    sel.value = cle;   /* modifiable : la liste exclut les fournisseurs déjà rattachés, sauf celui de cette ligne */
  }
  set('fourn-modal-id', f.id); set('fourn-modal-lib', f.lib);
  set('fourn-modal-ref', f.refArt); set('fourn-modal-delai', f.delai); set('fourn-modal-prix', f.prix);
  set('fourn-modal-unite', f.uniteAchatId ? f.uniteAchatId+'|'+(f.uniteAchatAbr||'') : '');
  set('fourn-modal-qteachat', f.qteAchat); set('fourn-modal-qtevente', f.qteVente);
  artFournConvMaj();
};
/* Fournisseurs de Tiers › Fournisseurs : base DB de data.js (window.DB est un objet distinct, sans les tiers)
   plus les tiers ajoutés pendant la session (X.clPlus) */
function artFournListe(){
  var base = (typeof DB!=='undefined' && DB.tiers) ? DB.tiers : [];
  var plus = (typeof X!=='undefined' && X.clPlus) ? X.clPlus : [];
  return base.concat(plus.filter(function(c){ return !base.some(function(t){ return t.c===c.c; }); }))
    .filter(function(t){ return t.t==='F'; })
    .sort(function(a,b){ return String(a.n).localeCompare(String(b.n)); });
}
window.artFournChoix = function(code){
  var t = artFournListe().find(function(x){ return x.c===code; });
  var i = document.getElementById('fourn-modal-id'), l = document.getElementById('fourn-modal-lib');
  if(i) i.value = t ? t.c : ''; if(l) l.value = t ? t.n : '';
};
/* Unité de vente de la fiche article, rapprochée du référentiel des unités (abréviation) */
function artUniteFiche(a){
  var u = String((a && a.u) || 'U'), UU = typeof CAT_UNITES !== 'undefined' ? CAT_UNITES : [];
  var x = UU.find(function(y){ return String(y.abreg||'').toLowerCase()===u.toLowerCase() || y.id===u; });
  return x ? {id:x.id, abreg:x.abreg} : {id:'ART-'+u, abreg:u};
}
/* Changement d'unité d'achat : proportion remise à 1 unité d'achat = 1 unité de vente */
window.artFournUniteResetQte = function(){
  var qa = document.getElementById('fourn-modal-qteachat'); if(qa) qa.value='1';
  var qv = document.getElementById('fourn-modal-qtevente'); if(qv) qv.value='1';
  artFournConvMaj();
};
window.artFournCloseModal = function(){
  ART_FOURN_MODAL.open = false; ART_FOURN_MODAL.idx = -1;
  render();
};
/* Données de l'article affiché : reliées à ART_EXT[réf] pour que les documents d'achat
   retrouvent les fournisseurs rattachés (unité d'achat, conditionnement, prix). */
function artExtCourant(){
  if(window.ART_EXT_CUR) return window.ART_EXT_CUR;
  if(ART.mode!=='new' && ART.cur && typeof ART_EXT!=='undefined'){
    if(!ART_EXT[ART.cur]) ART_EXT[ART.cur] = {nature:'simple', suivi:true, actif:true, conds:[]};
    window.ART_EXT_CUR = ART_EXT[ART.cur];
  } else window.ART_EXT_CUR = {};
  return window.ART_EXT_CUR;
}
/* Article déjà mouvementé : présent dans le journal des mouvements (X.mvt) ou avec du stock,
   des entrées ou des sorties dans un dépôt (DB.stkDep) */
function artMouvemente(r){
  if(!r) return false;
  if(typeof X !== 'undefined' && (X.mvt||[]).some(function(m){ return m[4]===r; })) return true;
  var s = DB.stkDep && DB.stkDep[r];
  return !!s && Object.keys(s).some(function(d){ var v = s[d]||{}; return !!(v.re || v.en || v.so); });
}
window.artMouvemente = artMouvemente;
/* Champ de la fiche enregistré sur l'article (unité d'achat, référence secondaire, poids) ;
   sans render (le champ garde le focus), sauf si demandé (valeur calculée affichée, ex. tare) */
window.artExtVal = function(k, v, maj){ artExtCourant()[k] = v; if(maj) render(); };
/* Tare (kg) = poids brut − poids net (net converti en kg) ; null tant que l'un des deux manque */
function artTare(e){
  var b = parseFloat(e.poids), n = parseFloat(e.poidsNet);
  if(isNaN(b) || isNaN(n)) return null;
  return b - (e.poidsNetU==='g' ? n/1000 : n);
}
/* Poids brut, poids net et unité du net : tare recalculée ; contrôle net ≤ brut (avertissement) */
window.artPoids = function(k, v){
  artExtVal(k, v, true);
  if(artTare(artExtCourant()) < 0) toast('Poids incohérents', 'Le poids net dépasse le poids brut : le poids brut comprend le produit et tout son emballage.', 'warn');
};
/* Interrupteurs « Produit suivi en stock » et « Article actif » */
window.artSuiviToggle = function(){
  if(ART.mode!=='new' && artMouvemente(ART.cur)){
    toast('Modification non appliquée', 'Article déjà mouvementé : le suivi en stock ne peut plus être modifié.', 'warn'); return; }
  var e = artExtCourant(); e.suivi = !e.suivi; render();
};
window.artActifToggle = function(){ var e = artExtCourant(); e.actif = e.actif === false; render(); };
/* Rappel du calcul dans la modale : 1 unité d'achat = qté vente / qté conditionnement */
window.artFournConvMaj = function(){
  var g = function(id){ return document.getElementById(id); }, out = g('fourn-modal-conv'); if(!out) return;
  var u = (g('fourn-modal-unite')||{}).value || '', ua = u ? u.split('|')[1] : '';
  var qa = parseFloat((g('fourn-modal-qteachat')||{}).value), qv = parseFloat((g('fourn-modal-qtevente')||{}).value);
  var a = DB.articles.find(function(x){ return x.r===ART.cur; }), uv = a ? (a.u||'U') : 'unité de vente';
  if(!ua || !(qa>0) || !(qv>0)){ out.textContent = 'Choisissez l\'unité d\'achat et les deux quantités pour voir la conversion.'; return; }
  var r = Math.round(qv/qa*10000)/10000;
  out.innerHTML = '<b>'+qa+' '+esc(ua)+' = '+qv+' '+esc(uv)+'</b>'+(qa!==1 ? ' · 1 '+esc(ua)+' = '+String(r).replace('.',',')+' '+esc(uv) : '')
    +'<br>En document d\'achat : Nombre saisi en '+esc(ua)+', quantité stock = Nombre × '+String(r).replace('.',',');
};
window.artFournAdd = function(){
  var ext = artExtCourant();
  if(!ext.fournisseurs) ext.fournisseurs = [];
  /* Récupérer les valeurs du formulaire modal */
  var fournId = document.getElementById('fourn-modal-id') ? document.getElementById('fourn-modal-id').value.trim() : '';
  var fournLib = document.getElementById('fourn-modal-lib') ? document.getElementById('fourn-modal-lib').value.trim() : '';
  var delai = document.getElementById('fourn-modal-delai') ? parseInt(document.getElementById('fourn-modal-delai').value)||0 : 0;
  var refArt = document.getElementById('fourn-modal-ref') ? document.getElementById('fourn-modal-ref').value.trim() : '';
  var prix = document.getElementById('fourn-modal-prix') ? parseFloat(document.getElementById('fourn-modal-prix').value)||null : null;
  var uniteAchatVal = document.getElementById('fourn-modal-unite') ? document.getElementById('fourn-modal-unite').value : '';
  var uniteAchatParts = uniteAchatVal ? uniteAchatVal.split('|') : ['',''];
  var uniteAchatId = uniteAchatParts[0];
  var uniteAchatAbr = uniteAchatParts[1] || '';
  var enumVal = document.getElementById('fourn-modal-enum') ? document.getElementById('fourn-modal-enum').value : '';
  var enumId = enumVal ? enumVal.split('|')[0] : '';
  var qteAchat = document.getElementById('fourn-modal-qteachat') ? parseFloat(document.getElementById('fourn-modal-qteachat').value)||null : null;
  var qteVente = document.getElementById('fourn-modal-qtevente') ? parseFloat(document.getElementById('fourn-modal-qtevente').value)||null : null;
  if(!fournLib){ toast('Erreur','Veuillez sélectionner un fournisseur'); return; }
  if(uniteAchatId && !(qteAchat>0 && qteVente>0)){ toast('Conditionnement incomplet','Avec une unité d\'achat, saisissez la qté de conditionnement et la qté stock vente correspondante','err'); return; }
  if(prix != null && !(prix > 0)){ toast('Prix invalide','Le prix d\'achat doit être supérieur à 0','err'); return; }
  var idx = ART_FOURN_MODAL.idx, ancien = idx >= 0 ? ext.fournisseurs[idx] : null;
  var ligne = {
    id: fournId || ('F'+Date.now()), lib: fournLib,
    refArt: refArt, prix: prix,
    uniteAchatId: uniteAchatId, uniteAchatAbr: uniteAchatAbr,
    enumId: enumId, qteAchat: qteAchat, qteVente: qteVente,
    delai: delai,
    principal: ancien ? !!ancien.principal : ext.fournisseurs.length === 0
  };
  if(ancien) ext.fournisseurs[idx] = ligne; else ext.fournisseurs.push(ligne);
  ART_FOURN_MODAL.open = false; ART_FOURN_MODAL.idx = -1;
  render();
  toast('Fournisseur', ancien ? 'Tarification de '+fournLib+' mise à jour'+(ancien.prix!==prix ? ' · prix '+(prix!=null?F(prix)+' Ar':'retiré') : '') : 'Fournisseur rattaché', 'ok');
};

window.artFournDel = function(idx){
  var ext = artExtCourant(); if(!ext.fournisseurs) return;
  var arr = ext.fournisseurs;
  var wasPrinc = arr[idx] && arr[idx].principal;
  arr.splice(idx, 1);
  /* Si on supprime le principal et qu'il en reste, le 1er devient principal */
  if(wasPrinc && arr.length > 0) arr[0].principal = true;
  render();
};

window.artFournPrincipal = function(idx){
  var ext = artExtCourant(); if(!ext.fournisseurs) return;
  ext.fournisseurs.forEach(function(f,i){ f.principal = (i === idx); });
  render();
};
window.artFournSetPrincipal = window.artFournPrincipal;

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

/* ── État modal conditionnement ── */
var ART_COND_MODAL = {open:false, editIdx:-1, uniteId:'', enumId:'', lib:'', ref:'', cb:'', qte:1, newEnumMode:false, newEnumId:'', newEnumLib:'', newEnumQte:1};
window.artCondOpenModal  = function(){ ART_COND_MODAL = {open:true, editIdx:-1, uniteId:'', enumId:'', lib:'', ref:'', cb:'', qte:1, newEnumMode:false, newEnumId:'', newEnumLib:'', newEnumQte:1}; render(); };
window.artCondCloseModal = function(){ ART_COND_MODAL.open = false; render(); };

/* Sélection de l'unité : met à jour uniteId, reset énuméré */
window.artCondUniteChange = function(uid){
  ART_COND_MODAL.uniteId     = uid;
  ART_COND_MODAL.enumId      = '';
  ART_COND_MODAL.lib         = '';
  ART_COND_MODAL.qte         = 1;
  ART_COND_MODAL.newEnumMode = false;
  ART_COND_MODAL.newEnumId   = '';
  ART_COND_MODAL.newEnumLib  = '';
  ART_COND_MODAL.newEnumQte  = 1;
  render();
};

/* Sélection de l'énuméré : pré-remplit libellé + qté depuis CAT_UNITES */
window.artCondEnumChange = function(eid){
  if(eid === '__NEW__'){
    ART_COND_MODAL.newEnumMode = true;
    ART_COND_MODAL.enumId      = '';
    ART_COND_MODAL.lib         = '';
    ART_COND_MODAL.qte         = 1;
    render();
    return;
  }
  ART_COND_MODAL.newEnumMode = false;
  ART_COND_MODAL.enumId      = eid;
  var units = typeof CAT_UNITES !== 'undefined' ? CAT_UNITES : [];
  var u = units.find(function(x){ return x.id === ART_COND_MODAL.uniteId; });
  var e = u && u.enum ? u.enum.find(function(x){ return x.id === eid; }) : null;
  ART_COND_MODAL.lib = e ? e.lib : '';
  ART_COND_MODAL.qte = e ? e.qte : 1;
  render();
};

/* Saisie inline du nouvel énuméré */
window.artCondNewEnumIdChange  = function(v){ ART_COND_MODAL.newEnumId  = v; };
window.artCondNewEnumLibChange = function(v){
  ART_COND_MODAL.newEnumLib = v;
  /* Pré-remplir le libellé du conditionnement aussi */
  var libEl = document.getElementById('cond-modal-lib');
  if(libEl) libEl.value = v;
  ART_COND_MODAL.lib = v;
};
window.artCondNewEnumQteChange = function(v){
  ART_COND_MODAL.newEnumQte = parseFloat(v)||1;
  ART_COND_MODAL.qte = ART_COND_MODAL.newEnumQte;
  var qEl = document.getElementById('cond-modal-qte');
  if(qEl) qEl.value = ART_COND_MODAL.newEnumQte;
};

/* Ouvrir le modal en mode édition */
window.artCondEditOpen = function(i){
  if(!window.ART_EXT_CUR || !window.ART_EXT_CUR.conditionnements) return;
  var c = window.ART_EXT_CUR.conditionnements[i];
  if(!c) return;
  ART_COND_MODAL = {
    open:true, editIdx:i,
    uniteId: c.uniteId||'',
    enumId:  c.enumId||'',
    lib: c.lib||'', ref: c.ref||'', cb: c.cb||'',
    qte: c.qte||1
  };
  render();
};

window.artCondAdd = function(){
  if(!window.ART_EXT_CUR) window.ART_EXT_CUR = {};
  if(!window.ART_EXT_CUR.conditionnements) window.ART_EXT_CUR.conditionnements = [];
  var lib = document.getElementById('cond-modal-lib')  ? document.getElementById('cond-modal-lib').value.trim()  : ART_COND_MODAL.lib;
  var ref = document.getElementById('cond-modal-ref')  ? document.getElementById('cond-modal-ref').value.trim()  : '';
  var cb  = document.getElementById('cond-modal-cb')   ? document.getElementById('cond-modal-cb').value.trim()   : '';
  var qte = document.getElementById('cond-modal-qte')  ? (parseFloat(document.getElementById('cond-modal-qte').value)||1) : ART_COND_MODAL.qte;
  if(!ART_COND_MODAL.uniteId){ toast('Erreur',"Veuillez sélectionner une unité de conditionnement"); return; }
  /* Si mode "Nouveau énuméré" : créer l'énuméré dans CAT_UNITES avant d'enregistrer */
  if(ART_COND_MODAL.newEnumMode){
    var newId  = (document.getElementById('cond-new-enum-id')  ? document.getElementById('cond-new-enum-id').value.trim()  : ART_COND_MODAL.newEnumId);
    var newLib = (document.getElementById('cond-new-enum-lib') ? document.getElementById('cond-new-enum-lib').value.trim() : ART_COND_MODAL.newEnumLib);
    var newQte = (document.getElementById('cond-new-enum-qte') ? (parseFloat(document.getElementById('cond-new-enum-qte').value)||1) : ART_COND_MODAL.newEnumQte);
    if(!newId)  { toast('Erreur',"Veuillez saisir un code pour le nouvel énuméré"); return; }
    if(!newLib) { toast('Erreur',"Veuillez saisir un libellé pour le nouvel énuméré"); return; }
    var units2 = typeof CAT_UNITES !== 'undefined' ? CAT_UNITES : [];
    var uTarget = units2.find(function(x){ return x.id === ART_COND_MODAL.uniteId; });
    if(uTarget){
      if(!uTarget.enum) uTarget.enum = [];
      if(uTarget.enum.some(function(e){ return e.id === newId; })){
        toast('Erreur',"Ce code énuméré existe déjà dans cette unité"); return;
      }
      uTarget.enum.push({id:newId, lib:newLib, qte:newQte});
      ART_COND_MODAL.enumId     = newId;
      ART_COND_MODAL.lib        = newLib || lib;
      ART_COND_MODAL.qte        = newQte;
      ART_COND_MODAL.newEnumMode= false;
      toast('Unité','Énuméré "'+newLib+'" créé dans '+uTarget.lib);
    }
  }
  if(!ART_COND_MODAL.enumId) { toast('Erreur',"Veuillez sélectionner ou créer un énuméré"); return; }
  if(!lib){ toast('Erreur',"Veuillez saisir un libellé"); return; }
  if(qte < 1){ toast('Erreur',"La quantité doit être \u2265 1"); return; }
  /* Option : enregistrer aussi dans CAT_UNITES */
  var saveEnumCb = document.getElementById('cond-modal-save-enum');
  if(saveEnumCb && saveEnumCb.checked){
    var units = typeof CAT_UNITES !== 'undefined' ? CAT_UNITES : [];
    var uIdx = units.findIndex(function(x){ return x.id === ART_COND_MODAL.uniteId; });
    if(uIdx >= 0){
      var eExists = units[uIdx].enum && units[uIdx].enum.some(function(e){ return e.id === ART_COND_MODAL.enumId; });
      if(!eExists){
        if(!units[uIdx].enum) units[uIdx].enum = [];
        /* Générer un nouvel id pour l\'énuméré s\'il n\'existe pas */
        var newEid = ART_COND_MODAL.enumId || ('E'+(Date.now()%100000));
        units[uIdx].enum.push({id:newEid, lib:lib, qte:qte});
        ART_COND_MODAL.enumId = newEid;
        toast('Unit\u00e9','\u00c9num\u00e9r\u00e9 "'+lib+'" ajout\u00e9 \u00e0 l\'unit\u00e9 '+units[uIdx].lib);
      }
    }
  }
  var rec = {uniteId:ART_COND_MODAL.uniteId, enumId:ART_COND_MODAL.enumId, lib:lib, ref:ref, cb:cb, qte:qte};
  if(ART_COND_MODAL.editIdx >= 0){
    /* Mode modification : mettre à jour la ligne existante */
    window.ART_EXT_CUR.conditionnements[ART_COND_MODAL.editIdx] = rec;
    ART_COND_MODAL.open = false;
    render();
    toast('Conditionnement','Conditionnement modifié');
  } else {
    /* Mode ajout */
    window.ART_EXT_CUR.conditionnements.push(rec);
    ART_COND_MODAL.open = false;
    render();
    toast('Conditionnement','Conditionnement ajouté');
  }
};

window.artCondDel = function(i){
  if(!window.ART_EXT_CUR || !window.ART_EXT_CUR.conditionnements) return;
  window.ART_EXT_CUR.conditionnements.splice(i,1);
  render();
};

/* ─── Articles de remplacement ────────────────────────────────────
   ART_EXT[réf].remplacements : [{r, sens:'unique'|'reciproque', debut, fin}] (dates AAAA-MM-JJ, facultatives)
                                ou {cat, sens:'unique', debut, fin} : tous les articles de la catégorie sont proposés
   ART_EXT[réf].rempPrincipal : article de remplacement principal (champ à côté de la désignation)
   ART_EXT[réf].rempOnglet    : onglet « Remplacement » activé ; sinon seul l'article principal est retenu
   Un lien « Réciproque » vaut aussi dans l'autre sens, sans être recopié sur l'autre fiche.
   Proposés quand l'article est en rupture : caisse (pos.js, addCart) et documents de vente (ext-docs-vente.js, docvArt). */
/* Icônes reprises du gabarit des boutons d'action (boutons-action.js : raSvg) ; repère du principal centré dans sa colonne */
function artRempIco(n, px){ return '<span style="display:inline-flex;width:'+px+'px;height:'+px+'px;vertical-align:middle;flex-shrink:0">'+raSvg(n).replace('<svg ','<svg width="100%" height="100%" ')+'</span>'; }
function artRempEtoile(x){ return x.principal ? '<span title="Article de remplacement principal" style="color:var(--primary)">'+artRempIco('star',14)+'</span>' : ''; }
/* Liens propres à une fiche : tous si l'onglet est activé, sinon le principal seul */
function artRempPropres(ext){
  if(!ext || !ext.remplacements) return [];
  return ext.rempOnglet ? ext.remplacements : ext.remplacements.filter(function(x){ return x.r===ext.rempPrincipal; });
}
/* Liste ordonnée : principal, autres articles de la fiche, puis liens réciproques définis sur d'autres fiches (x.depuis) */
window.artRempListe = function(r, ext){
  ext = ext || (typeof ART_EXT!=='undefined' ? ART_EXT[r] : null);
  var pp = ext ? ext.rempPrincipal : '', existe = function(k){ return DB.articles.some(function(y){ return y.r===k; }); };
  var propres = artRempPropres(ext).filter(function(x){ return x.cat ? DB.articles.some(function(y){ return y.c===x.cat; }) : existe(x.r); })
    .map(function(x){ return Object.assign({principal:!x.cat && x.r===pp}, x); });
  propres.sort(function(x,y){ return y.principal - x.principal; });
  var recip = [];
  if(r && typeof ART_EXT!=='undefined') Object.keys(ART_EXT).forEach(function(k){
    if(k===r || !existe(k) || propres.some(function(x){ return x.r===k; })) return;
    var x = artRempPropres(ART_EXT[k]).find(function(y){ return y.r===r && y.sens==='reciproque'; });
    if(x) recip.push({r:k, sens:'reciproque', debut:x.debut, fin:x.fin, depuis:k, principal:false});
  });
  return propres.concat(recip);
};
/* Clé d'une ligne : référence de l'article, ou « CAT:<catégorie> » */
function artRempCle(x){ return x.cat ? 'CAT:'+x.cat : x.r; }
/* Articles proposés à la vente : lignes valides, une catégorie remplacée par ses articles (hors l'article lui-même et les doublons) */
function artRempCandidats(r){
  var out = [];
  artRempListe(r).filter(artRempValide).forEach(function(x){
    var refs = x.cat ? DB.articles.filter(function(y){ return y.c===x.cat; }).map(function(y){ return y.r; }) : [x.r];
    refs.forEach(function(k){ if(k!==r && !out.some(function(y){ return y.r===k; })) out.push(Object.assign({}, x, {r:k})); });
  });
  return out;
}
/* Période de validité (bornes facultatives) comparée à la date du jour */
function artRempValide(x){ var j = DATE_SYS.iso; return (!x.debut || x.debut<=j) && (!x.fin || x.fin>=j); }
function artRempDate(d){ return d ? d.split('-').reverse().join('/') : '—'; }
/* Stock, prix et écart de prix d'un article de remplacement par rapport à l'article d'origine */
function artRempInfo(r, base){
  var a = DB.articles.find(function(x){ return x.r===r; }) || {d:r, q:null, pv:0, u:''}, e = (a.pv||0)-((base && base.pv)||0);
  return {a:a, d:a.d,
    stock: a.q===null ? '<span style="color:var(--ink-3)">Service</span>' : a.q<=0 ? '<span style="color:var(--danger);font-weight:600">Rupture</span>' : F(a.q)+' '+esc(a.u||''),
    pv: F(a.pv||0)+' Ar',
    ecart: !(base && base.pv>0) ? '—' : e===0 ? '<span style="color:var(--ink-3)">=</span>'
      : '<span style="color:'+(e>0?'var(--danger)':'var(--ok)')+'">'+(e>0?'+':'−')+F(Math.abs(e))+' Ar<div style="font-size:11px">'+(e>0?'+':'−')+Math.abs(Math.round(e/base.pv*100))+' %</div></span>'};
}
/* Champ de la fiche : choix du principal, ajouté en tête de liste s'il n'y figure pas */
window.artRempPrincipal = function(v){
  var ext = artExtCourant(); if(!ext.remplacements) ext.remplacements = [];
  ext.rempPrincipal = v;
  if(v && !ext.remplacements.some(function(x){ return x.r===v; })) ext.remplacements.unshift({r:v, sens:'unique', debut:'', fin:''});
  render();
};
window.artRempOnglet = function(on){
  artExtCourant().rempOnglet = !!on;
  if(!on && ART.tab==='remplacement') ART.tab = 'fiche';
  render();
};
/* Ligne d'ajout : Article (liste des articles, sens) ou Catégorie (liste des catégories, toujours sens unique) */
window.artRempType = function(t){
  var g = function(id){ return document.getElementById(id); }, cat = t==='categorie';
  g('art-remp-add').style.display = cat ? 'none' : '';
  g('art-remp-cat').style.display = cat ? '' : 'none';
  g('art-remp-sens').style.display = cat ? 'none' : '';
};
/* Ajout depuis l'onglet : ni l'article lui-même, ni un article ou une catégorie déjà présents */
window.artRempAjout = function(){
  var s = document.getElementById('art-remp-add'), sens = document.getElementById('art-remp-sens'), v = s ? s.value : '';
  var ext = artExtCourant(), cle = ART.mode==='new' ? '' : ART.cur, ty = document.getElementById('art-remp-type');
  if(ty && ty.value==='categorie'){
    var c = (document.getElementById('art-remp-cat')||{}).value;
    if(!c){ toast('Catégorie requise','Choisissez la catégorie de remplacement','err'); return; }
    if(artRempListe(cle, ext).some(function(x){ return x.cat===c; })){ toast('Déjà présente', 'La catégorie '+c+' figure déjà dans les remplacements','warn'); return; }
    if(!ext.remplacements) ext.remplacements = [];
    ext.remplacements.push({cat:c, sens:'unique', debut:'', fin:''});
    render(); return;
  }
  if(!v){ toast('Article requis','Choisissez l\'article de remplacement','err'); return; }
  if(v===cle){ toast('Article refusé','Un article ne peut pas se remplacer lui-même','err'); return; }
  if(artRempListe(cle, ext).some(function(x){ return x.r===v; })){ toast('Déjà présent', v+' figure déjà dans les articles de remplacement','warn'); return; }
  if(!ext.remplacements) ext.remplacements = [];
  ext.remplacements.push({r:v, sens:sens ? sens.value : 'unique', debut:'', fin:''});
  if(!ext.rempPrincipal) ext.rempPrincipal = v;
  render();
};
window.artRempVal = function(r, k, v){
  var x = (artExtCourant().remplacements||[]).find(function(y){ return artRempCle(y)===r; }); if(!x) return;
  x[k] = v;
  if(x.debut && x.fin && x.fin<x.debut) toast('Période incohérente','La fin de validité précède le début : l\'article ne sera jamais proposé','warn');
  render();
};
window.artRempDefPrincipal = function(r){ artExtCourant().rempPrincipal = r; render(); };
window.artRempDel = function(r){
  var ext = artExtCourant();
  ext.remplacements = (ext.remplacements||[]).filter(function(x){ return artRempCle(x)!==r; });
  var art = ext.remplacements.filter(function(x){ return !x.cat; });
  if(ext.rempPrincipal===r) ext.rempPrincipal = art.length ? art[0].r : '';
  render();
};
/* Rupture de stock : fenêtre des articles de remplacement valides ; false si rien à proposer (comportement d'origine).
   ctx : 'pos' (caisse) ou 'dv' (ligne de saisie d'un document de vente) */
window.artRempProposer = function(r, ctx){
  var a = DB.articles.find(function(x){ return x.r===r; });
  if(!a || a.q===null || a.q>0 || !artRempCandidats(r).length) return false;
  MODALS['art-remplacement'] = artRempModal;   /* MODALS : modals.js, chargé après ce fichier */
  modal('art-remplacement', {r:r, ctx:ctx});
  return true;
};
function artRempModal(o){
  var a = DB.articles.find(function(x){ return x.r===o.r; }), l = artRempCandidats(o.r);
  return {s:'l', t:'Article en rupture — '+a.d, b:
    '<div class="note note-w" style="margin-bottom:12px"><div><b>'+esc(a.r+' — '+a.d)+'</b> est en rupture de stock ('+F(a.q)+' '+esc(a.u||'')+'). '
      +(o.ctx==='pos' ? 'Choisissez un article de remplacement ; en fermant, rien n\'est ajouté au panier.' : 'Choisissez un article de remplacement ou fermez pour garder l\'article sur la ligne.')+'</div></div>'
    +'<div class="tw"><table><thead><tr><th style="width:44px">Rang</th><th style="width:22px"></th><th style="min-width:180px">Article</th><th class="n" style="white-space:normal">Stock disponible</th><th class="n" style="white-space:normal">Prix de vente</th><th class="n" style="white-space:normal">Écart de prix</th><th>Validité</th><th></th></tr></thead><tbody>'
    +l.map(function(x,i){ var inf = artRempInfo(x.r, a), dispo = inf.a.q===null || inf.a.q>0;
      return '<tr><td style="text-align:center">'+(i+1)+'</td>'
        +'<td style="text-align:center">'+artRempEtoile(x)+'</td>'
        +'<td><span class="mono" style="white-space:nowrap">'+esc(x.r)+'</span><div>'+esc(inf.d)+'</div><div class="mini">'+(x.cat ? 'Catégorie '+esc(x.cat) : x.sens==='reciproque'?'Réciproque':'Sens unique')+'</div></td>'
        +'<td class="n">'+inf.stock+'</td><td class="n">'+inf.pv+'</td><td class="n" style="white-space:nowrap">'+inf.ecart+'</td>'
        +'<td style="white-space:nowrap">'+(x.debut||x.fin ? esc(artRempDate(x.debut)+' → '+artRempDate(x.fin)) : 'Permanente')+'</td>'
        +'<td>'+raBtn('check', dispo?'Remplacer par cet article':'Également en rupture', 'artRempChoisir(\''+esc(x.r)+'\',\''+o.ctx+'\')', dispo?'':' disabled')+'</td></tr>';
    }).join('')
    +'</tbody></table></div>',
    f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'};
}
window.artRempChoisir = function(r, ctx){
  closeModal();
  if(ctx==='pos'){ addCart(r); return; }
  var s = document.getElementById('dv-add-a');   /* ligne de saisie du document de vente : article remplacé, prix recalculés */
  if(s){ s.value = r; docvArt(); }
};

/* ── État modal catégorie comptable ── */
var ART_CPT_MODAL = {open:false};
window.artCatComptaOpenModal = function(){
  ART_CPT_MODAL.open = true; ART_CPT_MODAL.editIdx = -1;
  render();
  artCptTypeChange('Vente');   /* liste des catégories filtrée sur le type par défaut */
};
/* Modification d'une affectation : même fenêtre, pré-remplie avec les valeurs enregistrées. */
window.artCatComptaEdit = function(i){
  var x = artCptListe()[i]; if(!x) return;
  var cats = typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES : [], taxes = typeof CAT_TAXES!=='undefined' ? CAT_TAXES : [];
  ART_CPT_MODAL.open = true; ART_CPT_MODAL.editIdx = i;
  render();
  var ty=document.getElementById('cpta-modal-type'); if(ty) ty.value = x.type;
  artCptTypeChange(x.type);
  var ci = cats.findIndex(function(c){ return c.lib===x.categorie && c.domaine===x.type; });
  if(ci<0) ci = cats.findIndex(function(c){ return c.lib===x.categorie; });
  var cs=document.getElementById('cpta-modal-cat'); if(cs && ci>=0){ cs.value=String(ci); artCptCatChange(ci); }
  /* valeurs propres à l'affectation (elles peuvent différer de celles de la catégorie) */
  var ts=document.getElementById('cpta-modal-taxe'); if(ts) ts.value = String(taxes.findIndex(function(t){ return t.id===x.codeTaxe; }));
  var gen=document.getElementById('cpta-modal-cptgen');
  if(gen && x.cptGen){ if(!Array.prototype.some.call(gen.options,function(o){ return o.value===x.cptGen; })) gen.insertAdjacentHTML('beforeend','<option value="'+esc(x.cptGen)+'">'+esc(x.cptGen)+'</option>'); gen.value=x.cptGen; }
  var ana=document.getElementById('cpta-modal-cptana'); if(ana) ana.value = x.cptAna||'';
  var vr=document.getElementById('cpta-modal-cptvar');
  if(vr && x.cptVar){ if(!Array.prototype.some.call(vr.options,function(o){ return o.value===x.cptVar; })) vr.insertAdjacentHTML('beforeend','<option value="'+esc(x.cptVar)+'">'+esc(x.cptVar)+'</option>'); vr.value=x.cptVar; }
};
/* Affectations comptables de l'article affiché, rangées sur l'article (ART_EXT) pour être lues
   partout (prix TTC de la fiche, onglet Comparaison TTC des tarifs). Nouvel article : brouillon. */
function artCptListe(){
  var r = ART.mode==='new' ? null : ART.cur;
  if(r && typeof ART_EXT!=='undefined'){
    if(!ART_EXT[r]) ART_EXT[r] = {};
    if(!ART_EXT[r].categoriesComptables) ART_EXT[r].categoriesComptables = [];
    return ART_EXT[r].categoriesComptables;
  }
  if(!window.ART_EXT_CUR) window.ART_EXT_CUR = {};
  if(!window.ART_EXT_CUR.categoriesComptables) window.ART_EXT_CUR.categoriesComptables = [];
  return window.ART_EXT_CUR.categoriesComptables;
}
/* Comptes de stock de l'article dans chaque dépôt : catégorie comptable stock du DÉPÔT, comptes de l'affectation
   Stock de l'article pour cette catégorie s'il y en a une, sinon comptes de la catégorie. */
function artCptStock(list, depot){
  var cat = depot && depot.catStock && window.ccatDe ? ccatDe(depot.catStock) : null; if(!cat) return null;
  var aff = (list||[]).find(function(x){ return x.type==='Stock' && x.categorie===cat.lib; });
  return {cat:cat, cptGen:(aff&&aff.cptGen)||cat.cptGen||'', cptVar:(aff&&aff.cptVar)||cat.cptVar||'', cptAna:(aff&&aff.cptAna)||cat.cptAna||'', src:aff?'article':'catégorie'};
}
window.artCptStock = artCptStock;
function artCptStockDepots(list, a){
  var D = (DB.depots||[]).filter(function(d){ return d.actif!==false; }); if(!D.length) return '';
  var stk = a && a.r && DB.stkDep ? (DB.stkDep[a.r]||{}) : {};
  var rows = D.map(function(d){ var r=artCptStock(list,d), q=(stk[d.c]||{}).re;
    return '<tr style="border-bottom:1px solid var(--bd)"><td style="padding:6px 10px"><b class="mono">'+esc(d.c)+'</b> <span style="color:var(--ink-3)">'+esc(d.n)+' · '+esc(d.site||'')+'</span></td>'
      +(r ? '<td style="padding:6px 10px">'+esc(r.cat.id+' — '+r.cat.lib)+'</td><td style="padding:6px 10px;font-family:monospace;font-size:12px">'+esc(r.cptGen||'—')+'</td><td style="padding:6px 10px;font-family:monospace;font-size:12px">'+esc(r.cptVar||'—')+'</td>'
          +'<td style="padding:6px 10px">'+esc(r.cptAna||'—')+'</td><td style="padding:6px 10px"><span style="font-size:11.5px;padding:2px 7px;border-radius:4px;background:'+(r.src==='article'?'#fff4e0;color:#8a5a00':'var(--bg-3);color:var(--ink-2)')+'">'+(r.src==='article'?'Article':'Catégorie')+'</span></td>'
        : '<td colspan="5" style="padding:6px 10px;color:var(--danger)">Aucune catégorie comptable stock sur ce dépôt (Paramétrage › Dépôts)</td>')
      +'<td style="padding:6px 10px;text-align:right">'+(q!=null?FQ(q):'—')+'</td></tr>'; }).join('');
  var th = function(t,r){ return '<th style="padding:7px 10px;text-align:'+(r?'right':'left')+';font-weight:600;color:var(--ink-2);border-bottom:1px solid var(--bd)">'+t+'</th>'; };
  return '<div style="background:var(--bg-2);border-radius:8px;padding:12px 14px">'
    +'<div style="font-size:12px;font-weight:600;color:var(--ink-2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px">Comptes de stock par dépôt</div>'
    +'<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr style="background:var(--bg-3)">'
    +th('Dépôt')+th('Catégorie comptable stock')+th('Compte de stock')+th('Compte de variation')+th('Analytique')+th('Source')+th('Stock réel',1)+'</tr></thead><tbody>'+rows+'</tbody></table></div></div>';
}
/* Taxes de vente de l'article : une par affectation « Vente » (son code taxe, sinon celui de la catégorie). */
function artTaxesVente(){
  var cats = typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES : [], taxes = typeof CAT_TAXES!=='undefined' ? CAT_TAXES : [];
  return artCptListe().filter(function(x){ return x.type==='Vente'; }).map(function(v){
    var c = cats.find(function(x){ return x.lib===v.categorie; }), code = v.codeTaxe || (c && c.codeTaxe) || '';
    return {cat:v.categorie, code:code, tx:taxes.find(function(t){ return t.id===code; }) || null};
  });
}
function artPvTaxeHtml(){
  var P = window.ART_PV_CUR || {type:'HT', val:0}, L = artTaxesVente();
  var box = function(h){ return '<div style="background:var(--bg-2);border-radius:8px;padding:9px 12px;font-size:12.5px;color:var(--ink-2)">'+h+'</div>'; };
  if(!L.length) return '';
  var rows = L.map(function(T){
    if(!T.tx) return '<tr><td style="padding:5px 8px"><b>'+esc(T.cat)+'</b></td><td style="padding:5px 8px">'+esc(T.code||'—')+'</td><td colspan="3" style="padding:5px 8px;color:var(--danger)">code taxe non paramétré (Comptabilité › Codes Taxe)</td></tr>';
    var tx = T.tx, fixe = tx.typeTaux==='Quantite', taux = fixe ? '+ '+F(tx.taux)+' Ar' : String(tx.taux).replace('.',',')+' %';
    var ht  = P.type==='HT' ? P.val : (fixe ? P.val-tx.taux : P.val/(1+tx.taux/100));
    var ttc = P.type==='TTC' ? P.val : (fixe ? P.val+tx.taux : P.val*(1+tx.taux/100));
    return '<tr><td style="padding:5px 8px"><b>'+esc(T.cat)+'</b></td><td style="padding:5px 8px">'+esc(T.code)+'</td><td style="padding:5px 8px;text-align:right">'+taux+'</td>'
      +'<td style="padding:5px 8px;text-align:right">'+(P.val>0?F(Math.round(ht)):'—')+'</td><td style="padding:5px 8px;text-align:right"><b>'+(P.val>0?F(Math.round(ttc)):'—')+'</b></td></tr>';
  }).join('');
  return box('<div style="margin-bottom:4px">Prix selon les catégories comptables de vente de l\'article :</div>'
    +'<table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr style="color:var(--ink-3);font-size:11px;text-transform:uppercase">'
    +'<th style="padding:4px 8px;text-align:left">Catégorie comptable</th><th style="padding:4px 8px;text-align:left">Code taxe</th><th style="padding:4px 8px;text-align:right">Taux</th>'
    +'<th style="padding:4px 8px;text-align:right">Prix HT (Ar)</th><th style="padding:4px 8px;text-align:right">Prix TTC (Ar)</th></tr></thead><tbody>'+rows+'</tbody></table>');
}
window.artPvTaxeRefresh = function(){ var e=document.getElementById('art-pv-taxe'); if(e) e.innerHTML=artPvTaxeHtml(); };
/* Modale : catégories filtrées par type ; code taxe repris de la catégorie choisie. */
window.artCptTypeChange = function(type){
  var sel=document.getElementById('cpta-modal-cat'); if(!sel) return;
  var cats = typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES : [];
  sel.innerHTML = '<option value="-1">— Sélectionner —</option>'+cats.map(function(c,i){
    return (c.domaine===type && c.actif!==false) ? '<option value="'+i+'">'+esc(c.id+' — '+c.lib)+'</option>' : ''; }).join('');
  /* Stock : compte de stock + compte de variation, pas de code taxe */
  var stk = type==='Stock', vb=document.getElementById('cpta-modal-cptvar-bloc'), tb=document.getElementById('cpta-modal-taxe-bloc'), lb=document.getElementById('cpta-modal-cptgen-lbl');
  if(vb) vb.style.display = stk ? '' : 'none'; if(tb) tb.style.visibility = stk ? 'hidden' : ''; if(lb) lb.textContent = stk ? 'COMPTE DE STOCK' : 'COMPTE GÉNÉRAL';
  artCptCatChange(-1);
};
window.artCptCatChange = function(idx){
  var cats = typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES : [], taxes = typeof CAT_TAXES!=='undefined' ? CAT_TAXES : [];
  var c = cats[+idx], tsel=document.getElementById('cpta-modal-taxe'), info=document.getElementById('cpta-modal-info'), gen=document.getElementById('cpta-modal-cptgen');
  if(!c){ if(tsel) tsel.value='-1'; if(info) info.textContent='Le code taxe est repris de la catégorie comptable choisie.'; return; }
  var ti = taxes.findIndex(function(t){ return t.id===c.codeTaxe; }), t = taxes[ti];
  if(tsel) tsel.value = String(ti);
  if(gen && c.cptGen && !Array.prototype.some.call(gen.options,function(o){ return o.value===c.cptGen; })) gen.insertAdjacentHTML('beforeend','<option value="'+esc(c.cptGen)+'">'+esc(c.cptGen)+' — compte de la catégorie</option>');
  if(gen && c.cptGen) gen.value = c.cptGen;
  var vr=document.getElementById('cpta-modal-cptvar');
  if(vr){ if(c.cptVar && !Array.prototype.some.call(vr.options,function(o){ return o.value===c.cptVar; })) vr.insertAdjacentHTML('beforeend','<option value="'+esc(c.cptVar)+'">'+esc(c.cptVar)+'</option>'); vr.value = c.cptVar||''; }
  var ana=document.getElementById('cpta-modal-cptana'); if(ana) ana.value = c.cptAna||'';
  if(c.domaine==='Stock'){ var dps=(DB.depots||[]).filter(function(d){ return d.catStock===c.id; }).map(function(d){ return d.c; });
    if(info) info.innerHTML = 'Dépôts rattachés à cette catégorie : <b>'+esc(dps.join(', ')||'aucun')+'</b> (Paramétrage › Dépôts)'; return; }
  if(info) info.innerHTML = t ? 'Code taxe de la catégorie : <b>'+esc(t.id)+'</b> — '+esc(t.lib)+' ('+(t.typeTaux==='Quantite'?'+ '+F(t.taux)+' Ar':String(t.taux).replace('.',',')+' %')+')'
                              : '<span style="color:var(--danger)">Code taxe '+esc(c.codeTaxe||'—')+' non paramétré dans Comptabilité › Codes Taxe</span>';
};
window.artCatComptaCloseModal = function(){
  ART_CPT_MODAL.open = false;
  render();
};
window.artCatComptaAdd = function(){
  var catCpt = typeof CAT_COMPTABLES !== 'undefined' ? CAT_COMPTABLES : [];
  var catTax = typeof CAT_TAXES !== 'undefined' ? CAT_TAXES : [];
  var liste = artCptListe();
  /* Lire les valeurs du formulaire modal */
  var type = document.getElementById('cpta-modal-type') ? document.getElementById('cpta-modal-type').value : 'Achat';
  var catIdx = document.getElementById('cpta-modal-cat') ? parseInt(document.getElementById('cpta-modal-cat').value) : -1;
  var cat = (catIdx >= 0 && catCpt[catIdx]) ? catCpt[catIdx].lib : '';
  var cptGen = document.getElementById('cpta-modal-cptgen') ? document.getElementById('cpta-modal-cptgen').value.trim() : '';
  var cptAna = document.getElementById('cpta-modal-cptana') ? document.getElementById('cpta-modal-cptana').value.trim() : '';
  var taxIdx = document.getElementById('cpta-modal-taxe') ? parseInt(document.getElementById('cpta-modal-taxe').value) : -1;
  var codeTaxe = (taxIdx >= 0 && catTax[taxIdx] && type!=='Stock') ? catTax[taxIdx].id : '';
  var cptVar = type==='Stock' && document.getElementById('cpta-modal-cptvar') ? document.getElementById('cpta-modal-cptvar').value.trim() : '';
  if(!cat){ toast('Erreur','Veuillez sélectionner une catégorie comptable','err'); return; }
  if(type==='Stock' && (!cptGen || !cptVar)){ toast('Comptes obligatoires','Une affectation Stock demande un compte de stock et un compte de variation','err'); return; }
  /* plusieurs catégories comptables par article ; seul le doublon exact (même type, même catégorie) est refusé */
  var ei = ART_CPT_MODAL.editIdx>=0 ? ART_CPT_MODAL.editIdx : -1;
  if(liste.some(function(x,j){ return j!==ei && x.type===type && x.categorie===cat; })){ toast('Déjà affectée','La catégorie « '+cat+' » est déjà affectée en '+type+' à cet article','err'); return; }
  var aff = {type:type, categorie:cat, cptGen:cptGen, cptAna:cptAna, codeTaxe:codeTaxe};
  if(type==='Stock') aff.cptVar = cptVar;
  if(ei>=0) liste[ei] = aff; else liste.push(aff);
  ART_CPT_MODAL.open = false; ART_CPT_MODAL.editIdx = -1;
  render();
  toast('Comptabilité',(ei>=0?'Affectation modifiée':'Affectation ajoutée')+(type==='Vente'?' · prix TTC recalculé':''),'ok');
};

window.artCatComptaDel = function(i){
  artCptListe().splice(i,1);
  render();
};

/* ── Photo de l'article ──
   Réduite à 480 px (JPEG) puis conservée dans le navigateur (localStorage, clé ART_IMG_CLE) à l'enregistrement
   de la fiche. Publiée vers le portail client avec les articles (ext-portail.js : champ img). */
var ART_IMG_CLE = 'softshop.articles.img.v1';
window.ART_IMG = (function(){ try{ return JSON.parse(STOCKAGE.getItem(ART_IMG_CLE)||'{}')||{}; }catch(e){ return {}; } })();
window.artImage = function(r){ return (window.ART_IMG||{})[r] || ''; };
window.ART_IMG_CUR = null;   /* brouillon de la fiche ouverte : {r, src} ; src '' = photo retirée */
function artImgFiche(r){ var c=window.ART_IMG_CUR; if(c && c.r!==r){ window.ART_IMG_CUR=null; c=null; } return c ? c.src : artImage(r); }
function artImgBox(src, editable){
  return src ? '<img src="'+src+'" alt="Photo de l\'article" style="width:100%;height:100%;object-fit:cover">'
    : '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--ink-4)" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>'
      +'<span style="font-size:10px;color:var(--ink-3);margin-top:4px;text-align:center;padding:0 6px">'+(editable?'Ajouter<br>une image':'Aucune image')+'</span>';
}
function artImgMaj(src){ var b=document.getElementById('art-img-box'), x=document.getElementById('art-img-del');
  if(b){ b.innerHTML=artImgBox(src, true); b.style.borderStyle = src ? 'solid' : 'dashed'; } if(x) x.style.display = src ? '' : 'none'; }
window.artImgPreview = function(input){
  var P=window.ART_PV_CUR; if(!input.files || !input.files[0] || !P) return;
  var reader = new FileReader();
  reader.onload = function(e){
    var img = new Image();
    img.onload = function(){ var k=Math.min(1, 480/Math.max(img.width, img.height)), c=document.createElement('canvas');
      c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
      var g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0,c.width,c.height);
      var src=c.toDataURL('image/jpeg', 0.82); window.ART_IMG_CUR={r:P.r, src:src}; artImgMaj(src);
      toast('Photo chargée','Enregistrez la fiche pour la conserver','ok'); };
    img.onerror = function(){ toast('Image illisible','Choisissez un fichier JPEG, PNG ou WebP','err'); };
    img.src = e.target.result;
  };
  reader.readAsDataURL(input.files[0]); input.value='';
};
window.artImgRetirer = function(){ var P=window.ART_PV_CUR; if(!P) return; window.ART_IMG_CUR={r:P.r, src:''}; artImgMaj(''); };
/* ── Publication sur le portail client ──
   Indicateur conservé dans le navigateur (clé ART_PUB_CLE) : {réf: true|false}. Article sans indicateur = publié
   (articles existants de la démonstration). Lu par ext-portail.js (champ pub de l'instantané). */
var ART_PUB_CLE = 'softshop.articles.portail.v1';
window.ART_PUB = (function(){ try{ return JSON.parse(STOCKAGE.getItem(ART_PUB_CLE)||'{}')||{}; }catch(e){ return {}; } })();
window.artPublie = function(r){ return (window.ART_PUB||{})[r] !== false; };
window.ART_PUB_CUR = null;   /* brouillon de la fiche ouverte : {r, v} */
function artPubFiche(r){ var c=window.ART_PUB_CUR; if(c && c.r!==r){ window.ART_PUB_CUR=null; c=null; } return c ? c.v : artPublie(r); }
window.artPubSet = function(v){ var P=window.ART_PV_CUR; if(!P) return; window.ART_PUB_CUR={r:P.r, v:!!v};
  var e=document.getElementById('art-pub-etat'); if(e){ e.textContent=v?'Publié':'Non publié'; e.style.background=v?'#e7f6ec':'#eef0f3'; e.style.color=v?'#1e7b45':'#6b7280'; } };
function artPubEnregistrer(r){
  var c=window.ART_PUB_CUR; if(!c || c.r!==r) return '';
  window.ART_PUB[r]=c.v; window.ART_PUB_CUR=null;
  try{ STOCKAGE.setItem(ART_PUB_CLE, JSON.stringify(window.ART_PUB)); }catch(e){}
  return c.v ? ' · publié sur le portail client' : ' · retiré du portail client';
}
/* Applique le brouillon de photo à l'article ; renvoie un complément pour le message d'enregistrement */
function artImgEnregistrer(r){
  var c=window.ART_IMG_CUR; if(!c || c.r!==r) return '';
  if(c.src) window.ART_IMG[r]=c.src; else delete window.ART_IMG[r];
  window.ART_IMG_CUR=null;
  try{ STOCKAGE.setItem(ART_IMG_CLE, JSON.stringify(window.ART_IMG)); }
  catch(e){ toast('Photo non conservée','Espace du navigateur insuffisant : la photo sera perdue au rechargement','err'); }
  return c.src ? ' · photo enregistrée' : ' · photo retirée';
}

/* ── Prix de vente de la fiche : saisie sur place (pas de render, le focus reste dans le champ) ── */
window.artPvVal = function(v){ window.ART_PV_CUR.val = xnum(v)||0; artPvTaxeRefresh(); var m=document.getElementById('art-pa-marge'); if(m) m.textContent=artPaMarge(); };
/* Prix d'achat de la fiche (brouillon, enregistré avec la fiche) et marge indicative sur le prix de vente HT */
function artPaMarge(){
  var P = window.ART_PV_CUR; if(!P || !(P.pa>0)) return 'Non renseigné : les documents d\'achat proposeront le CMUP';
  var a = DB.articles.find(function(x){ return x.r===P.r; }), pvHT = a ? a.pv : 0;
  return pvHT>0 ? 'Marge sur le prix de vente HT : '+Math.round((pvHT-P.pa)/pvHT*100)+' %' : '';
}
window.artPaVal = function(v){ window.ART_PV_CUR.pa = xnum(v)||0; var m=document.getElementById('art-pa-marge'); if(m) m.textContent=artPaMarge(); };
window.artPaType = function(t){ window.ART_PV_CUR.paType = t==='TTC'?'TTC':'HT'; };
window.artPaTTCVal = function(v){ window.ART_PV_CUR.paTTC = xnum(v)||0; };
window.artPvType = function(t){ window.ART_PV_CUR.type = t; artPvTaxeRefresh(); };   /* le prix saisi n'est jamais modifié */
/* ── Identité de la fiche (référence, désignation, catégorie, unité de vente) : brouillon enregistré avec la fiche ── */
window.ART_ID_CUR = null;    /* {cle: référence de la fiche ouverte ('' = nouvel article), v: {ref, d, c, u} saisis} */
function artIdFiche(r){ var c=window.ART_ID_CUR; if(c && c.cle!==r){ window.ART_ID_CUR=null; c=null; } return c ? c.v : {}; }
window.artIdSet = function(k, v){ var cle = ART.mode==='new' ? '' : ART.cur; artIdFiche(cle);
  if(!window.ART_ID_CUR) window.ART_ID_CUR={cle:cle, v:{}}; window.ART_ID_CUR.v[k]=String(v).trim(); };
/* Saisie refusée : message affiché, rien n'est enregistré */
window.artIdRefus = function(isNew){
  var v=artIdFiche(isNew ? '' : ART.cur), non=function(t,m){ toast(t,m,'err'); return true; };
  if(isNew ? !v.d : v.d==='') return non('Désignation obligatoire','Saisissez la désignation de l\'article');
  if(isNew ? !v.c : v.c==='') return non('Catégorie obligatoire','Choisissez la catégorie de l\'article');
  if(isNew ? !v.u : v.u==='') return non('Unité de vente obligatoire','Choisissez l\'unité de vente de l\'article');
  if(isNew && v.ref){ if(!/^[A-Za-z0-9._\/-]{1,30}$/.test(v.ref)) return non('Référence invalide','30 caractères maximum : lettres, chiffres, point, tiret ou barre oblique');
    if(ARTS().some(function(x){ return x.r.toUpperCase()===v.ref.toUpperCase(); })) return non('Référence déjà utilisée', v.ref.toUpperCase()+' existe déjà'); }
  return false;
};
window.artIdEnregistrer = function(r){
  var a=DB.articles.find(function(x){ return x.r===r; }), v=artIdFiche(r); if(!a || !Object.keys(v).length) return '';
  Object.assign(a, v); window.ART_ID_CUR=null; return ' · identité enregistrée';
};
/* Nouvel article : ajouté au catalogue avec ses prix, sa fiche, sa photo et sa publication */
function artCreer(P){
  var v=artIdFiche(''), ext=window.ART_EXT_CUR||{}, n=Math.max.apply(null, [0].concat(ARTS().map(function(x){ return /^ART-\d+$/.test(x.r) ? +x.r.slice(4) : 0; })))+1;
  var a={r:(v.ref||'ART-'+String(n).padStart(5,'0')).toUpperCase(), d:v.d, c:v.c, u:v.u, pv:0, cmup:P.pa>0?P.pa:0, q:ext.suivi===false?null:0, s:+ext.seuil||0, tva:20,
    pa:P.pa>0?P.pa:null, paType:P.paType||'HT', paTTC:P.paTTC>0?P.paTTC:null};
  DB.articles.push(a); ART_EXT[a.r]=ext; artSetPrix(a, P.type||'HT', P.val>0?P.val:0);
  if(window.ART_IMG_CUR && !window.ART_IMG_CUR.r) window.ART_IMG_CUR.r=a.r;
  window.ART_PUB_CUR = {r:a.r, v:!!(window.ART_PUB_CUR && !window.ART_PUB_CUR.r && window.ART_PUB_CUR.v)};   /* non publié tant que la case n'est pas cochée */
  var pub=window.ART_PUB_CUR.v, ph=artImgEnregistrer(a.r); artPubEnregistrer(a.r); if(pub) ph+=' · publié sur le portail client';
  window.ART_ID_CUR=null; window.ART_PV_CUR=null; artOuvrir(a.r,'view');
  toast('Article créé', a.r+' · '+a.d+ph, 'ok');
}
window.artEnregistrer = function(isNew){
  var P=window.ART_PV_CUR;
  if(!P) return;
  if(isNew){ if(!artIdRefus(true)) artCreer(P); return; }
  if(!isNew){
    var a=DB.articles.find(function(x){ return x.r===P.r; });
    if(a){ a.pa = P.pa>0 ? P.pa : null; a.paType=P.paType||'HT'; a.paTTC=P.paTTC>0?P.paTTC:null; var avant=a.pv; if(P.val>0) artSetPrix(a,P.type,P.val);
      var ph=artImgEnregistrer(a.r)+artPubEnregistrer(a.r); artIdEnregistrer(a.r);
      toast('Enregistré','Fiche mise à jour'+(a.pv!==avant?' · tarification standard : '+F(a.pv)+' Ar HT':'')+ph,'ok'); render(); return; }
  }
  toast('Enregistré','Fiche mise à jour.','ok');
};

/* Ouverture d'une fiche article : 'view' (consultation) ou 'edit' */
window.artOuvrir = function(r, mode){ ART.cur=r; ART.mode=mode; window.ART_EXT_CUR=null; render(); };
/* Suppression d'un article sans stock, réversible depuis le message */
window.artSupprimer = function(r){
  var i = DB.articles.findIndex(function(x){ return x.r===r; }); if(i<0) return;
  var a = DB.articles[i], ext = (typeof ART_EXT!=='undefined') ? ART_EXT[r] : null;
  if(a.q){ toast('Suppression impossible','Article encore en stock ('+FQ(a.q)+').','warn'); return; }
  if(!confirm('Supprimer l\'article « '+a.d+' » ('+r+') ?')) return;
  DB.articles.splice(i,1); if(ext) delete ART_EXT[r];
  toast('Article supprimé', a.d+' ('+r+')', 'ok', function(){ DB.articles.splice(i,0,a); if(ext) ART_EXT[r]=ext; render(); });
  render();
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
    /* Consultation : tous les champs de la fiche (y compris lots, valorisation) en lecture seule */
    return ART.mode==='view' ? catLecture(htmlArtFiche()) : htmlArtFiche();
  }
};
