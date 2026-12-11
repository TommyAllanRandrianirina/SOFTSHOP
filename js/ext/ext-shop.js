/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉTIQUETTES
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const ok = (t,d) => toast(t,d||'','ok');
const ko = (t,d) => toast(t,d||'','err');
const PC = 'REFERENTIEL_GESTION';
const FQ = v => typeof v==='number' ? v.toLocaleString('fr-FR') : v;
const F  = v => typeof v==='number' ? v.toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:0}) : v;
function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

if(!X.shop) X.shop = {};
X.shop.lt = X.shop.lt || [];
X.shop.fa = X.shop.fa || {r:null};
var SH = window.SH || {};
window.SH = SH;
SH.et = {
  dep:'Tous', cat:'Toutes', de:'', a:'', tarifGrille:'Standard',
  actifs:true, cb:false, stock:false, nExemplaires:1,
  type:'Gondole', sym:'EAN-13', ttc:'TTC', symMon:'Ar',
  chDesignation:true, chRef:true, chDeclinaison:false, chCategorie:false,
  chPrix:true, chCB:true, chChiffres:true,
  fmtPre:'Gondole 60x40', fmtL:60, fmtH:40, pageFmt:'A4', ori:'Portrait',
  col:3, lig:6, margeH:5, margeG:5, ecartH:2, ecartV:2, tailleDes:8, taillePrix:14,
  zoom:100, page:1
};
const FMT_PRESETS = [
  {id:'Gondole 60x40',    type:'Gondole',      L:60,  H:40, col:3, lig:6,  pp:18},
  {id:'Gondole 80x50',    type:'Gondole',      L:80,  H:50, col:2, lig:5,  pp:10},
  {id:'Gondole 100x60',   type:'Gondole',      L:100, H:60, col:2, lig:3,  pp:6},
  {id:'Code-barres 40x20',type:'Code-barres',  L:40,  H:20, col:4, lig:12, pp:48},
  {id:'Code-barres 50x25',type:'Code-barres',  L:50,  H:25, col:3, lig:10, pp:30},
  {id:'Code-barres 30x15',type:'Code-barres',  L:30,  H:15, col:4, lig:24, pp:96}
];
W.shEtPreset = function(id){
  var p = FMT_PRESETS.find(function(x){ return x.id===id; });
  if(!p) return;
  SH.et.fmtPre=id; SH.et.type=p.type; SH.et.fmtL=p.L; SH.et.fmtH=p.H; SH.et.col=p.col; SH.et.lig=p.lig;
  render();
};
W.shEtGenerer = function(){
  var e = SH.et;
  var ARTS_ALL = ARTS().filter(function(a){
    if(e.actifs && a.actif === false) return false;  /* actif absent = actif par défaut */
    if(e.cat !== 'Toutes' && a.cat !== e.cat) return false;
    if(e.stock && (a.q === null || a.q <= 0)) return false;
    return true;
  });
  var ARTS_FILT = ARTS_ALL.filter(function(a){
    if(e.de && a.r < e.de) return false;
    if(e.a  && a.r > e.a)  return false;
    return true;
  });
  if(!ARTS_FILT.length){ ko('Aucun article', 'Modifiez les filtres.'); return; }
  ok('Impression lancée', ARTS_FILT.length + ' article(s) · ' + (ARTS_FILT.length * e.nExemplaires) + ' étiquette(s)');
};
W.shEtReset = function(){
  SH.et = {
    dep:'Tous', cat:'Toutes', de:'', a:'', tarifGrille:'Standard',
    actifs:true, cb:false, stock:false, nExemplaires:1,
    type:'Gondole', sym:'EAN-13', ttc:'TTC', symMon:'Ar',
    chDesignation:true, chRef:true, chDeclinaison:false, chCategorie:false,
    chPrix:true, chCB:true, chChiffres:true,
    fmtPre:'Gondole 60x40', fmtL:60, fmtH:40, pageFmt:'A4', ori:'Portrait',
    col:3, lig:6, margeH:5, margeG:5, ecartH:2, ecartV:2, tailleDes:8, taillePrix:14,
    zoom:100, page:1
  };
  render();
};
xscr('/catalogue/etiquettes', 'Étiquettes', ['Catalogue','Étiquettes'], PC, function(){
  var e = SH.et;
  var deps = ['Tous'].concat((DB&&DB.depots?DB.depots:[]).map(function(d){ return d.lib||d.id; }));
  var cats = ['Toutes'].concat(typeof CAT_GAMMES!=='undefined'?CAT_GAMMES.map(function(g){ return g.lib; }):[]);
  var ARTS_ALL = ARTS().filter(function(a){
    if(e.actifs && a.actif === false) return false;  /* actif absent = actif par défaut */
    if(e.cat !== 'Toutes' && a.cat !== e.cat) return false;
    if(e.stock && (a.q === null || a.q <= 0)) return false;
    return true;
  });
  var ARTS_FILT = ARTS_ALL.filter(function(a){
    if(e.de && a.r < e.de) return false;
    if(e.a  && a.r > e.a)  return false;
    return true;
  });
  var nb = ARTS_FILT.length * e.nExemplaires;
  var pp = e.col * e.lig;
  var pages = Math.max(1, Math.ceil(nb / pp));
  var SYMS = ['EAN-13','EAN-8','UPC-A','Code 128','Code 39','QR Code'];
  var TARIFS = ['Standard','Tarif B2B','Tarif Export'];
  function chk(k, lbl){
    return '<label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;margin-bottom:2px">'
      +'<input type="checkbox"'+(e[k]?' checked':'')+' onchange="SH.et.'+k+'=this.checked;render()"> '+lbl+'</label>';
  }
  function num(k, mn, mx){
    return '<input type="number" value="'+e[k]+'" min="'+(mn||0)+'" max="'+(mx||999)+'"'
      +' style="width:100%;box-sizing:border-box;padding:5px 8px;border:1px solid var(--line);border-radius:4px;font-size:12.5px"'
      +' oninput="SH.et.'+k+'=parseInt(this.value)||0;render()">';
  }
  function renderCB(sym, ref, w, h){
    var cbH = h * 0.24;
    var cbW = w * 0.85;
    var inner = '';
    if(sym === 'QR Code'){
      var cell = Math.max(2, Math.floor(cbH / 7));
      var pat = [[1,1,1,1,1,1,1],[1,0,0,0,0,0,1],[1,0,1,1,1,0,1],[1,0,1,0,1,0,1],[1,0,1,1,1,0,1],[1,0,0,0,0,0,1],[1,1,1,1,1,1,1]];
      var rows = '';
      for(var r=0;r<7;r++){
        var row='';
        for(var c=0;c<7;c++) row+='<div style="width:'+cell+'px;height:'+cell+'px;background:'+(pat[r][c]?'#111':'#fff')+';flex-shrink:0"></div>';
        rows+='<div style="display:flex">'+row+'</div>';
      }
      inner = '<div style="display:inline-flex;flex-direction:column;border:2px solid #111;padding:2px;background:#fff">'+rows+'</div>';
      if(e.chChiffres) inner += '<div style="font-size:'+Math.min(6,h*0.1)+'px;color:#555;margin-top:1px">'+ref.substring(0,8)+'</div>';
    } else if(sym === 'EAN-13' || sym === 'EAN-8' || sym === 'UPC-A'){
      var nbBars = sym==='EAN-8' ? 32 : 52;
      var barW = Math.max(1, Math.floor(cbW / nbBars));
      var PATTERN_EAN8  = [1,0,1,1,0,1,0,0,1,1,0,1,0,1,1,0,0,1,1,0,1,0,1,0,1,1,0,1,1,0,1];
      var PATTERN_EAN13 = [1,0,1,0,1,0,1,1,0,1,0,0,1,1,0,0,1,0,1,0,1,0,1,0,1,0,1,1,0,1,0,0,1,1,0,1,0,1,0,1,1,0,1,0,1,0,1,0,1,1,0,1];
      var PATTERN_UPCA  = [1,0,1,0,0,1,1,0,1,0,0,1,0,1,1,0,0,1,0,1,0,1,1,0,1,0,0,1,1,0,1,0,1,0,0,1,1,0,1,0,0,1,0,1,1,0,0,1,0,1,0,1];
      var pat2 = sym==='EAN-8' ? PATTERN_EAN8 : (sym==='UPC-A' ? PATTERN_UPCA : PATTERN_EAN13);
      var bars2='';
      for(var bi=0;bi<pat2.length;bi++){
        var isGuard=(bi<4||bi>pat2.length-5);
        bars2+='<div style="width:'+barW+'px;height:'+(isGuard?cbH*1.1:cbH)+'px;background:'+(pat2[bi]?'#111':'#fff')+';flex-shrink:0;margin:0"></div>';
      }
      var digits = sym==='EAN-8'?'1234 5678':(sym==='UPC-A'?'0 12345 67890 5':'5 901234 123457');
      inner = '<div style="display:flex;align-items:flex-end;overflow:hidden;width:'+cbW+'px">'+bars2+'</div>';
      if(e.chChiffres) inner += '<div style="font-size:'+Math.min(6,h*0.1)+'px;color:#222;letter-spacing:0.5px;font-family:monospace">'+digits+'</div>';
    } else if(sym === 'Code 128'){
      var nbB128 = 44;
      var bW128 = Math.max(1, Math.floor(cbW / (nbB128*1.5)));
      var pats128=[2,1,1,2,1,1,2,1,1,1,2,2,1,1,1,1,2,2,2,1,1,1,1,2,1,1,2,2,1,1,1,2,1,1,2,1,1,2,1,1,1,1,2,1];
      var bars128='';
      var isBlack128=true;
      for(var bi2=0;bi2<pats128.length;bi2++){
        bars128+='<div style="width:'+(bW128*pats128[bi2])+'px;height:'+cbH+'px;background:'+(isBlack128?'#111':'#fff')+';flex-shrink:0;margin:0"></div>';
        isBlack128=!isBlack128;
      }
      inner='<div style="display:flex;align-items:flex-end;overflow:hidden;width:'+cbW+'px">'+bars128+'</div>';
      if(e.chChiffres) inner+='<div style="font-size:'+Math.min(6,h*0.1)+'px;color:#222;letter-spacing:1px;font-family:monospace">'+ref.substring(0,10)+'</div>';
    } else if(sym === 'Code 39'){
      var nbB39 = 36;
      var bW39 = Math.max(1, Math.floor(cbW / (nbB39*1.6)));
      var pats39=[2,1,1,1,1,2,1,1,2,1,1,1,1,2,1,2,1,1,1,1,2,2,1,1,1,1,2,1,1,2,1,1,1,1,2,1];
      var bars39='';
      var isBlack39=true;
      for(var bi3=0;bi3<pats39.length;bi3++){
        bars39+='<div style="width:'+(bW39*pats39[bi3])+'px;height:'+cbH+'px;background:'+(isBlack39?'#111':'#fff')+';flex-shrink:0;margin:0"></div>';
        isBlack39=!isBlack39;
      }
      inner='<div style="display:flex;align-items:flex-end;overflow:hidden;width:'+cbW+'px">'+bars39+'</div>';
      if(e.chChiffres) inner+='<div style="font-size:'+Math.min(6,h*0.1)+'px;color:#222;letter-spacing:1px;font-family:monospace">*'+ref.substring(0,6).toUpperCase()+'*</div>';
    }
    return '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;margin-top:2px">'+inner+'</div>';
  }
  function etiquette(a, w, h){
    var prix = typeof a.pv==='number' ? F(a.pv)+' '+e.symMon : '—';
    var s = 'width:'+w+'px;height:'+h+'px;border:1px solid #ccc;border-radius:3px;'
          + 'background:#fff;display:inline-flex;flex-direction:column;justify-content:space-around;'
          + 'align-items:center;padding:3px;box-sizing:border-box;overflow:hidden;text-align:center;line-height:1.15;';
    var inner = '';
    if(e.chDesignation) inner += '<div style="font-size:'+Math.min(e.tailleDes,h*0.22)+'px;font-weight:600;color:#111;line-height:1.2;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(a.d||a.r)+'</div>';
    if(e.chRef)         inner += '<div style="font-size:'+Math.min(e.tailleDes-1,h*0.16)+'px;color:#666">'+esc(a.r)+'</div>';
    if(e.chPrix)        inner += '<div style="font-size:'+Math.min(e.taillePrix,h*0.28)+'px;font-weight:700;color:#000">'+esc(prix)+'</div>';
    if(e.chCB)          inner += renderCB(e.sym, a.r||'0000000000000', w, h);
    return '<div style="'+s+'">'+inner+'</div>';
  }
  /* Échelle de l'aperçu : 2 px par mm à 100 % (une étiquette de 60 mm fait 120 px à l'écran) */
  var scale = e.zoom / 100 * 2;
  var etW = e.fmtL * scale;
  var etH = e.fmtH * scale;
  var pgStart = (e.page - 1) * pp;
  var pgItems = ARTS_FILT.slice(pgStart, pgStart + pp);
  var preview;
  if(!pgItems.length){
    preview = '<div style="padding:40px;text-align:center;color:var(--ink-3);font-size:13px">'
      +(ARTS_FILT.length ? 'Aucun article sur cette page.' : 'Aucun article ne correspond aux filtres.')+'</div>';
  } else {
    var etHtml = pgItems.map(function(a){ return etiquette(a, etW, etH); }).join(' ');
    /* Planche : la grille reproduit les colonnes du format ; la zone défile si elle dépasse l'écran.
       Colonnes écrites une à une (et non repeat()) pour échapper aux règles responsive qui réduisent les grilles repeat(n). */
    preview = '<div style="overflow:auto;max-height:70vh;background:#f5f5f5;border-radius:4px">'
      +'<div data-grille-fixe style="display:grid;grid-template-columns:'+Array(Math.max(1,e.col)+1).join(etW+'px ')+';gap:'+(e.ecartV*scale)+'px '+(e.ecartH*scale)+'px;'
      +'width:max-content;margin:0 auto;padding:'+(e.margeH*scale)+'px '+(e.margeG*scale)+'px">'+etHtml+'</div></div>';
  }
  var sec1 = '<div style="background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:14px;margin-bottom:12px">'
    +'<div style="display:flex;align-items:center;gap:6px;margin-bottom:12px">'
    +'<span style="background:var(--accent);color:#fff;border-radius:50%;width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700">1</span>'
    +'<b style="font-size:13px">Sélection des articles</b></div>'
    +'<div style="margin-bottom:8px"><div class="mini" style="margin-bottom:3px">Dépôt</div>'
    +xsel(deps, e.dep, 'SH.et.dep=this.value;render()', '100%')+'</div>'
    +'<div style="margin-bottom:8px"><div class="mini" style="margin-bottom:3px">Catégorie</div>'
    +xsel(cats, e.cat, 'SH.et.cat=this.value;render()', '100%')+'</div>'
    +'<div style="display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-bottom:8px">'
    +'<div><div class="mini" style="margin-bottom:3px">De l\'article</div>'
    +xsel([['','Tous']].concat(ARTS_ALL.map(function(a){return [a.r, a.r+(a.d?' · '+a.d:'')];})), e.de, 'SH.et.de=this.value;render()', '100%')+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">À l\'article</div>'
    +xsel([['','Tous']].concat(ARTS_ALL.map(function(a){return [a.r, a.r+(a.d?' · '+a.d:'')];})), e.a, 'SH.et.a=this.value;render()', '100%')+'</div>'
    +'</div>'
    +'<div style="margin-bottom:8px"><div class="mini" style="margin-bottom:3px">Grille tarifaire</div>'
    +xsel(TARIFS, e.tarifGrille, 'SH.et.tarifGrille=this.value;render()', '100%')+'</div>'
    +'<div style="margin-bottom:4px">'+chk('actifs','Articles actifs uniquement')+'</div>'
    +'<div style="margin-bottom:4px">'+chk('cb','Articles avec code-barres')+'</div>'
    +'<div style="margin-bottom:10px">'+chk('stock','Articles en stock uniquement')+'</div>'
    +'<div style="margin-bottom:8px"><div class="mini" style="margin-bottom:3px">Nombre d\'exemplaires</div>'
    +xsel(['Nombre fixe','Par quantité en stock'], e.nExemplaires===1?'Nombre fixe':'Par quantité en stock', 'SH.et.nExemplaires=this.value==="Par quantité en stock"?0:1;render()', '100%')+'</div>'
    +'<div style="margin-bottom:12px"><div class="mini" style="margin-bottom:3px">Exemplaires par article</div>'
    +num('nExemplaires', 1, 50)+'</div>'
    +xbtn('Générer les étiquettes', 'shEtGenerer()', 'p', false)
    +'</div>';
  var sec3 = '<div style="background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:14px;margin-bottom:12px">'
    +'<div style="display:flex;align-items:center;gap:6px;margin-bottom:12px">'
    +'<span style="background:var(--accent);color:#fff;border-radius:50%;width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700">3</span>'
    +'<b style="font-size:13px">Type d\'étiquette</b></div>'
    +'<div style="display:flex;gap:0;margin-bottom:12px">'
    +'<button onclick="SH.et.type=\'Gondole\';render()" style="flex:1;padding:7px 4px;border:1px solid var(--line);border-right:0;border-radius:6px 0 0 6px;background:'+(e.type==='Gondole'?'var(--accent)':'var(--surface)')+';color:'+(e.type==='Gondole'?'#fff':'var(--ink)')+';cursor:pointer;font-size:12px;text-align:center">'
    +'<div style="font-size:16px;margin-bottom:2px">⊡</div>Étiquette de gondole</button>'
    +'<button onclick="SH.et.type=\'Code-barres\';render()" style="flex:1;padding:7px 4px;border:1px solid var(--line);border-radius:0 6px 6px 0;background:'+(e.type==='Code-barres'?'var(--accent)':'var(--surface)')+';color:'+(e.type==='Code-barres'?'#fff':'var(--ink)')+';cursor:pointer;font-size:12px;text-align:center">'
    +'<div style="font-size:16px;margin-bottom:2px">‖‖‖</div>Étiquette code-barres</button>'
    +'</div>'
    +'<div style="margin-bottom:8px"><div class="mini" style="margin-bottom:3px">Symbologie</div>'+xsel(SYMS,e.sym,'SH.et.sym=this.value;render()','100%')+'</div>'
    +'<div style="margin-bottom:8px"><div class="mini" style="margin-bottom:3px">Prix imprimé</div>'+xsel(['Prix TTC','Prix HT'],e.ttc,'SH.et.ttc=this.value;render()','100%')+'</div>'
    +'<div style="margin-bottom:10px"><div class="mini" style="margin-bottom:3px">Symbole monétaire</div>'
    +'<input value="'+esc(e.symMon)+'" style="width:100%;box-sizing:border-box;padding:5px 8px;border:1px solid var(--line);border-radius:4px;font-size:12.5px" oninput="SH.et.symMon=this.value;render()"></div>'
    +'<div style="margin-bottom:4px">'+chk('chDesignation','Afficher la désignation')+'</div>'
    +'<div style="margin-bottom:4px">'+chk('chRef','Afficher la référence')+'</div>'
    +'<div style="margin-bottom:4px">'+chk('chDeclinaison','Afficher la déclinaison')+'</div>'
    +'<div style="margin-bottom:4px">'+chk('chCategorie','Afficher la catégorie')+'</div>'
    +'<div style="margin-bottom:4px">'+chk('chPrix','Afficher le prix')+'</div>'
    +'<div style="margin-bottom:4px">'+chk('chCB','Afficher le code-barres')+'</div>'
    +'<div>'+chk('chChiffres','Afficher les chiffres sous les barres')+'</div>'
    +'</div>';
  var fmt3Presets = [
    ['custom','Format personnalisé'],
    ['Gondole 60x40','Gondole 60×40 mm'],['Gondole 80x50','Gondole 80×50 mm'],
    ['Gondole 100x60','Gondole 100×60 mm'],['Code-barres 40x20','Code-barres 40×20 mm'],
    ['Code-barres 50x25','Code-barres 50×25 mm'],['Code-barres 30x15','Code-barres 30×15 mm']
  ];
  var sec5 = '<div style="background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:14px;margin-bottom:12px">'
    +'<div style="display:flex;align-items:center;gap:6px;margin-bottom:12px">'
    +'<span style="background:var(--accent);color:#fff;border-radius:50%;width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700">5</span>'
    +'<b style="font-size:13px">Format d\'étiquette</b></div>'
    +'<div style="margin-bottom:8px"><div class="mini" style="margin-bottom:3px">Format</div>'
    +xsel(fmt3Presets, e.fmtPre, 'shEtPreset(this.value)', '100%')+'</div>'
    +'<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin-bottom:8px">'
    +'<div><div class="mini" style="margin-bottom:3px">Largeur (mm)</div>'+num('fmtL',10,200)+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">Hauteur (mm)</div>'+num('fmtH',5,200)+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">Colonnes</div>'+num('col',1,10)+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">Lignes</div>'+num('lig',1,20)+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">Marge h (mm)</div>'+num('margeH',0,50)+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">Marge g (mm)</div>'+num('margeG',0,50)+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">Écart h (mm)</div>'+num('ecartH',0,20)+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">Écart v (mm)</div>'+num('ecartV',0,20)+'</div>'
    +'</div>'
    +'<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">'
    +'<div><div class="mini" style="margin-bottom:3px">Format papier</div>'+xsel(['A4','A5','Letter'],e.pageFmt,'SH.et.pageFmt=this.value;render()','100%')+'</div>'
    +'<div><div class="mini" style="margin-bottom:3px">Orientation</div>'+xsel(['Portrait','Paysage'],e.ori,'SH.et.ori=this.value;render()','100%')+'</div>'
    +'</div></div>';
  var zoomRow = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
    +xsel(['50%','75%','100%','125%','150%','200%'], e.zoom+'%', 'SH.et.zoom=parseInt(this.value);render()', '96px')
    +'<span class="mini" style="margin-left:4px">Page '+e.page+' sur '+pages+'</span>'
    +(pages>1?'<button onclick="SH.et.page=Math.max(1,SH.et.page-1);render()" style="padding:1px 7px;border:1px solid var(--line);border-radius:4px;background:var(--surface);cursor:pointer">‹</button>':'')
    +(pages>1?'<button onclick="SH.et.page=Math.min('+pages+',SH.et.page+1);render()" style="padding:1px 7px;border:1px solid var(--line);border-radius:4px;background:var(--surface);cursor:pointer">›</button>':'')
    +'</div>';
  var centre = '<div style="background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:14px">'
    +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">'
    +'<b style="font-size:13px">• Aperçu</b>'
    +'<div style="margin-left:auto;display:flex;align-items:center;gap:6px">'
    +'<span class="mini">Zoom</span>'+zoomRow+'</div></div>'
    +preview+'</div>';
  var sideRecap = '<div style="background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:14px;margin-bottom:10px">'
    +'<b style="font-size:13px">Récapitulatif</b>'
    +'<div style="margin-top:10px;font-size:12.5px">'
    +'<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span class="dim">Type d\'\u00e9tiquette</span><b>'+e.type+'</b></div>'
    +'<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span class="dim">Format</span><b>'+e.fmtL+'\xd7'+e.fmtH+' mm</b></div>'
    +'<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span class="dim">Articles sélectionnés</span><b>'+FQ(ARTS_FILT.length)+'</b></div>'
    +'<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span class="dim">Nb d\'\u00e9tiquettes</span><b>'+FQ(nb)+'</b></div>'
    +'<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span class="dim">Étiquettes par page</span><b>'+FQ(pp)+'</b></div>'
    +'<div style="display:flex;justify-content:space-between;padding:4px 0"><span class="dim">Pages</span><b>'+FQ(pages)+'</b></div>'
    +'</div></div>';
  var sideActions = '<div style="background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:14px;margin-bottom:10px">'
    +'<b style="font-size:13px">Actions</b>'
    +'<div style="margin-top:10px;display:flex;flex-direction:column;gap:6px">'
    +'<button onclick="ok(\'Mod\u00e8le enregistr\u00e9\')" style="display:flex;align-items:center;gap:6px;width:100%;padding:7px 12px;border:1px solid var(--line);border-radius:5px;background:var(--surface);cursor:pointer;font-size:12.5px">💾 Enregistrer le modèle</button>'
    +'<button onclick="ok(\'Mod\u00e8le charg\u00e9\')" style="display:flex;align-items:center;gap:6px;width:100%;padding:7px 12px;border:1px solid var(--line);border-radius:5px;background:var(--surface);cursor:pointer;font-size:12.5px">📂 Charger un modèle</button>'
    +'<button onclick="shEtReset()" style="display:flex;align-items:center;gap:6px;width:100%;padding:7px 12px;border:1px solid var(--line);border-radius:5px;background:var(--surface);cursor:pointer;font-size:12.5px">↺ Réinitialiser</button>'
    +'</div></div>';
  var sideFmts = '<div style="background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:14px">'
    +'<b style="font-size:13px">Formats prédéfinis</b>'
    +'<div style="margin-top:10px">'
    +FMT_PRESETS.map(function(p){
      var active = e.fmtPre === p.id;
      return '<div onclick="shEtPreset(\''+p.id+'\')" style="padding:8px 10px;margin-bottom:6px;border:1px solid '+(active?'var(--accent)':'var(--line)')+';border-radius:5px;cursor:pointer;background:'+(active?'color-mix(in srgb,var(--accent) 12%,var(--surface))':'var(--surface)')+'">'
        +'<div style="font-weight:600;font-size:12.5px;color:'+(active?'var(--accent)':'var(--ink)')+'">'+(p.type)+' '+(p.L)+'\xd7'+(p.H)+' mm</div>'
        +'<div class="mini">'+(p.L)+' \xd7 '+(p.H)+' mm \u2022 '+(p.pp)+' par page</div>'
        +'</div>';
    }).join('')
    +'</div></div>';
  var actBar = '<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-bottom:14px">'
    +'<button onclick="ok(\'Aper\u00e7u avant impression pr\u00eat\')" style="display:flex;align-items:center;gap:5px;padding:6px 12px;border:1px solid var(--line);border-radius:5px;background:var(--surface);cursor:pointer;font-size:12.5px">👁 Aperçu avant impression</button>'
    +xbtn('Imprimer', 'shEtGenerer()', 'p')
    +'<button onclick="ok(\'Export PDF pr\u00eat\')" style="display:flex;align-items:center;gap:5px;padding:6px 12px;border:1px solid var(--line);border-radius:5px;background:var(--surface);cursor:pointer;font-size:12.5px">📄 Exporter en PDF</button>'
    +'</div>';
  return actBar
    +'<div style="display:grid;grid-template-columns:240px 1fr 260px;gap:14px;align-items:start">'
    +'<div style="min-width:0">'+sec1+sec3+sec5+'</div>'
    +'<div style="min-width:0">'+centre+'</div>'
    +'<div style="min-width:0">'+sideRecap+sideActions+sideFmts+'</div>'
    +'</div>';
});
})();
