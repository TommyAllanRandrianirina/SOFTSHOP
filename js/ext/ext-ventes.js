/* ══════════════════════════════════════════════════════════════════
   EXTENSIONS — VENTES ET CLIENTS (§2.1 à 2.9, 10)
   Fidélité, commissions, tarifs et remises, multi-échéances, devises,
   fiche client GPS, commande mobile, portail et vente en ligne,
   encaissements par canal.
   ══════════════════════════════════════════════════════════════════ */

/* ═══ 2.3 Tarification et remises (remplace la page d'attente « Tarifs ») ═══ */
X.tarCl = [{cl:'BOUTIQUE TANA CENTRE',r:'ART-00412',prix:112000},{cl:'EPICERIE MAHAMASINA',r:'ART-01455',prix:1650}];
X.tarGr = [{who:'cat:Épicerie',p:[{q:10,coef:.97},{q:50,coef:.94}]},{who:'cl:RESTAURANT LE JARDIN',p:[{q:20,coef:.95}]}];
X.remCl = [{cl:'EPICERIE MAHAMASINA',pct:3},{cl:'SUPERETTE IVANDRY',pct:2}];
X.remGr = [{who:'cat:Boissons',p:[{q:24,pct:3},{q:100,pct:6}]},{who:'cl:BOUTIQUE TANA CENTRE',p:[{q:10,pct:2},{q:50,pct:4}]}];
/* Grilles tarifaires : définies dès le chargement (la vente et la fiche client en ont besoin). */
function grillesInit(){
  if(X.grillesDef) return;
  X.grillesDef=[{code:'STANDARD',libelle:'Tarif de base',ordre:1,parDefaut:true,etat:'ACTIF',desc:'Prix catalogue public',coef:1.00,cli:0,modeDef:'HT',prix:[]},{code:'DETAIL',libelle:'Détail',ordre:2,parDefaut:false,etat:'ACTIF',desc:'Clients particuliers et boutiques',coef:1.00,cli:12,modeDef:'TTC',prix:[{r:'ART-01455',mode:'TTC',val:2000},{r:'ART-01230',mode:'TTC',val:2900}]},{code:'DEMI-GROS',libelle:'Demi-gros',ordre:3,parDefaut:false,etat:'ACTIF',desc:'Revendeurs — volume moyen',coef:0.90,cli:5,modeDef:'HT',prix:[{r:'ART-00412',mode:'HT',val:105000}]},{code:'GROS',libelle:'Gros / B2B',ordre:4,parDefaut:false,etat:'ACTIF',desc:'Grossistes et grands comptes',coef:0.80,cli:3,modeDef:'HT',prix:[]}];
}
grillesInit();

/* ═══ Prix de vente appliqué dans le traitement des ventes ═══
   1. Grille tarifaire paramétrée sur la fiche du client : si l'article y figure, son prix.
   2. Sinon (article absent de la grille, client sans grille, client comptoir) : tarification standard
      = prix de vente de la fiche article (grille « Tarif de base », par défaut). */
const grNorm = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
window.grilleClient = function(nomClient){
  if(!nomClient) return null;
  const t = CLIENTS().find(c=>c.n===nomClient); if(!t) return null;
  const e = (X.tx||{})[t.c], lib = (e && e.grille!=null) ? e.grille : (t.cat||'');
  if(!lib) return null;
  grillesInit();
  return X.grillesDef.find(g=>g.code!=='STANDARD' && g.etat!=='INACTIF' && (grNorm(g.libelle)===grNorm(lib) || grNorm(g.code)===grNorm(lib))) || null;
};
window.prixVenteClient = function(nomClient, r){
  const a = artDe(r), g = grilleClient(nomClient), l = g && (g.prix||[]).find(x=>x.r===r);
  if(l) return {prix:l.val, mode:l.mode, grille:g.libelle, src:'grille'};
  return {prix:a.pv, mode:a.pvType||'HT', grille:g?g.libelle:null, src:'standard'};
};
/* Point de vente : recalcule les prix du panier quand le client change. */
window.posAppliquerGrille = function(){
  (S.cart||[]).forEach(l=>{ const p=prixVenteClient(S.client,l.r); l.pv=p.prix; l.src=p.src; l.grille=p.grille; });
};

X.hier = {tarif:['Tarif particulier du client (article)','Grille de quantités du client','Grille de quantités de la catégorie','Grille tarifaire de la fiche client, sinon tarif standard'],
          remise:['Remise particulière du client','Grille de remise du client','Grille de remise de la catégorie']};
X.sim = {cl:'EPICERIE MAHAMASINA',r:'ART-00412',q:60};
function paliersApplicables(liste,who,q){ const e=liste.find(x=>x.who===who); if(!e) return null;
  return e.p.filter(p=>q>=p.q).sort((a,b)=>b.q-a.q)[0]||null; }
/* Prix et remise selon les règles de Catalogue › Tarifs (hiérarchies ordonnables).
   base (facultatif) : prix de la grille tarifaire choisie dans une pièce de vente ; sinon grille de la fiche client. */
function prixClient(cl,r,q,base){
  const a=artDe(r), pc=base||prixVenteClient(cl,r), orig=base?'':' (fiche client)';
  const res={base:a.pv, grille:pc.grille, dansGrille:pc.src==='grille', prixGrille:pc.prix, prix:pc.prix,
    src: pc.src==='grille' ? 'Grille tarifaire « '+pc.grille+' »'+orig : 'Tarif standard'+(pc.grille?' (article absent de la grille « '+pc.grille+' »)':''),
    rem:0, srcRem:'Aucune remise'};
  for(const h of X.hier.tarif){
    if(h.indexOf('particulier')>=0){ const t=X.tarCl.find(x=>x.cl===cl&&x.r===r); if(t){ res.prix=t.prix; res.src=h; break; } }
    else if(h.indexOf('du client')>=0){ const p=paliersApplicables(X.tarGr,'cl:'+cl,q); if(p){ res.prix=Math.round(a.pv*p.coef); res.src=h+' (≥ '+p.q+')'; break; } }
    else if(h.indexOf('catégorie')>=0){ const p=paliersApplicables(X.tarGr,'cat:'+a.c,q); if(p){ res.prix=Math.round(a.pv*p.coef); res.src=h+' (≥ '+p.q+')'; break; } }
    else break;
  }
  for(const h of X.hier.remise){
    if(h.indexOf('particulière')>=0){ const t=X.remCl.find(x=>x.cl===cl); if(t){ res.rem=t.pct; res.srcRem=h; break; } }
    else if(h.indexOf('du client')>=0){ const p=paliersApplicables(X.remGr,'cl:'+cl,q); if(p){ res.rem=p.pct; res.srcRem=h+' (≥ '+p.q+')'; break; } }
    else if(h.indexOf('catégorie')>=0){ const p=paliersApplicables(X.remGr,'cat:'+a.c,q); if(p){ res.rem=p.pct; res.srcRem=h+' (≥ '+p.q+')'; break; } }
  }
  res.net=Math.round(res.prix*(1-res.rem/100)); res.tot=res.net*q; return res;
}
const libWho = w => w.indexOf('cat:')===0?'Catégorie '+w.slice(4):'Client '+w.slice(3);
xscr('/catalogue/tarifs','Tarifs et remises',['Catalogue','Tarifs'],'TARIF_GESTION',()=>{
  /* Ordre d'affichage des onglets : Définition des grilles en premier (onglet 0 = ouverture par défaut).
     t = contenu affiché : 0 particuliers, 1 grilles de quantités, 2 remises, 3 hiérarchie, 4 définition des grilles. */
  const TAR_ORD=[4,0,1,2,3], t=TAR_ORD[xt('tar')]??4, S0=X.sim, R=prixClient(S0.cl,S0.r,S0.q);
  /* Hiérarchie : une règle par ligne (rang, libellé, puis boutons ↑ ↓ dans une colonne fixe à droite, alignés d'une ligne à l'autre) ;
     gabarit .ra et icônes raSvg (boutons-action.js) ; ↑ inactif sur la première règle, ↓ sur la dernière. */
  const hierBtn=(k,i,d,on)=>'<button class="ra"'+(on?' onclick="monterHier(\''+k+'\','+i+','+d+')"':' disabled')
    +' title="'+(d<0?'Priorité plus haute':'Priorité plus basse')+'" aria-label="'+(d<0?'Monter':'Descendre')+'">'+raSvg(d<0?'up':'down')+'</button>';
  const hier=(k,titre)=>xcard(titre,'<ol style="margin:0;padding:0;list-style:none">'+X.hier[k].map((h,i,L)=>'<li style="display:flex;align-items:center;gap:12px;padding:8px 0'+(i?';border-top:1px solid var(--line)':'')+'">'
    +'<span style="flex:0 0 24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:'+(i?'var(--neutral-100);color:var(--neutral-600)':'var(--navy-700);color:#fff')+'">'+(i+1)+'</span>'
    +'<span style="flex:1;min-width:0">'+esc(h)+'</span>'
    +'<span style="flex:0 0 70px;display:flex;gap:6px;justify-content:flex-end">'+hierBtn(k,i,-1,i>0)+hierBtn(k,i,1,i<L.length-1)+'</span></li>').join('')+'</ol>'
    +'<div class="mini" style="margin-top:8px">La première règle qui s\'applique est retenue (rang 1 = priorité la plus haute).</div>','c6');
  grillesInit();
  const GD = X.grillesDef;
  if(!X.grilleForm) X.grilleForm={mode:'',idx:-1,code:'',libelle:'',desc:'',coef:'1.00',etat:'ACTIF',modeDef:'HT',prix:[]};
  const GF = X.grilleForm;
  return xtabs('tar',['Définition des grilles','Tarifs particuliers','Grilles de quantités','Remises','Hiérarchie et simulateur'])+(
   t===0? trfTabParticuliers()
   :t===1? trfTabQuantites()
   :t===2? trfTabRemises()
   : t!==4? xgrid(hier('tarif','Hiérarchie des tarifs')+hier('remise','Hiérarchie des remises')
      +xcard('Simulateur de prix','<div class="frow fr3"><div class="f"><label>Client</label>'+xsel(CLIENTS().map(c=>c.n),S0.cl,'X.sim.cl=this.value;render()')+'</div>'
       +'<div class="f"><label>Article</label>'+xsel(ARTS().filter(a=>a.q!==null).map(a=>[a.r,a.d]),S0.r,'X.sim.r=this.value;render()')+'</div>'
       +'<div class="f"><label>Quantité</label><input class="num" value="'+S0.q+'" onchange="X.sim.q=xnum(this.value);render()"></div></div>'
       +xtable(['Étape','Règle appliquée','>Valeur'],[['Prix de base','Tarif standard',F(R.base)+' Ar'],['Grille de la fiche client',esc(R.grille||'Aucune grille (tarif standard)'),R.grille?(R.dansGrille?F(R.prixGrille)+' Ar':'article absent → tarif standard'):'—'],['Prix retenu',esc(R.src),'<b>'+F(R.prix)+' Ar</b>'],['Remise',esc(R.srcRem),R.rem+' %'],['Prix net unitaire','',F(R.net)+' Ar'],['Total ('+S0.q+')','','<b>'+F(R.tot)+' Ar</b>']]),'c12'))
   : (function(){
      /* ─ Formulaire inline ajout / modification ─ */
      var showForm = GF.mode !== '';
      var formHtml = '';
      if(showForm){
        var lecture = GF.mode==='view';
        var titre = GF.mode==='new' ? 'Nouvelle grille tarifaire' : lecture ? 'Grille tarifaire — '+esc(GF.code) : 'Modifier la grille — '+esc(GF.code);
        formHtml = ''
         +'<div class="frow fr2" style="margin-bottom:10px">'
         +'<div class="f"><label>Code <span style="color:var(--err)">*</span></label>'
         +(GF.mode==='new'
           ? '<input id="gf-code" class="mono" value="'+esc(GF.code)+'" placeholder="ex: EXPORT" oninput="window.normCode(this)" style="text-transform:uppercase">'
           : '<input class="mono" value="'+esc(GF.code)+'" disabled style="opacity:.5">')
         +'</div>'
         +'<div class="f"><label>Libellé <span style="color:var(--err)">*</span></label>'
         +'<input id="gf-lib" value="'+esc(GF.libelle)+'" placeholder="Nom affiché" oninput="X.grilleForm.libelle=this.value"></div></div>'
         +'<div class="f" style="margin-bottom:10px"><label>Description</label>'
         +'<input id="gf-desc" value="'+esc(GF.desc)+'" placeholder="Utilisé dans les listes déroulantes et fiches client" oninput="X.grilleForm.desc=this.value"></div>'
         +'<div class="frow fr3" style="margin-bottom:14px">'
         +'<div class="f"><label>Coefficient <span style="color:var(--err)">*</span></label>'
         +'<input id="gf-coef" class="num" value="'+esc(GF.coef)+'" placeholder="ex: 0.90" oninput="X.grilleForm.coef=this.value">'
         +'<div class="mini">1.00 = prix standard, 0.85 = -15 %</div></div>'
         +'<div class="f"><label>État</label>'
         +'<select onchange="X.grilleForm.etat=this.value">'
         +'<option'+(GF.etat==='ACTIF'?' selected':'')+'  value="ACTIF">Actif</option>'
         +'<option'+(GF.etat==='INACTIF'?' selected':'')+' value="INACTIF">Inactif</option>'
         +'</select></div>'
         +'</div>'
         +'<div class="tabsl" style="margin-top:6px">'
           +'<button class="tabl'+(GF.onglet!=='ttc'?' on':'')+'" onclick="X.grilleForm.onglet=\'prix\';render()">Tarification par article</button>'
           +'<button class="tabl'+(GF.onglet==='ttc'?' on':'')+'" onclick="X.grilleForm.onglet=\'ttc\';render()">Comparatif TTC par catégorie comptable</button></div>'
         +(GF.onglet==='ttc' ? grComparTTC(GF) : grSectionArticles(GF))
         ;
        if(lecture) formHtml = catLecture(formHtml, true);
        formHtml += '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">'
         +(lecture ? catPiedLecture('X.grilleForm.mode=String();render()','window.editGrille('+GF.idx+')','TARIF_GESTION')
         : '<button class="b b-s" onclick="X.grilleForm.mode=String();render()">Annuler</button>'
         +'<button class="b b-p" onclick="window.saveGrille()">Enregistrer</button>')
         +'</div>';
        formHtml = '<div>'+formHtml+'</div>';
      }
      /* ─ Tableau des grilles ─ */
      var prixEx = function(coef){ return '<span style="color:var(--ink-3);font-size:12px">ex: 10 000 → <b>'+Math.round(10000*coef).toLocaleString('fr-FR')+'</b> Ar</span>'; };
      var lignes = GD.map(function(g,i){
        var defBadge = g.parDefaut
          ? '<span style="background:#22c55e;color:#fff;padding:2px 8px;border-radius:10px;font-size:11px;white-space:nowrap">Par défaut</span>'
          : '<button class="ra" style="font-size:11px" onclick="window.setDefautGrille('+i+')" title="Définir comme grille par défaut">Définir défaut</button>';
        var etatBadge = g.etat==='ACTIF'
          ? '<span style="background:#3b82f6;color:#fff;padding:2px 8px;border-radius:10px;font-size:11px">Actif</span>'
          : '<span style="background:#f59e0b;color:#fff;padding:2px 8px;border-radius:10px;font-size:11px">Inactif</span>';
        var actions = catActions({perm:'TARIF_GESTION', voir:'window.voirGrille('+i+')', modif:'window.editGrille('+i+')', suppr:'window.suppGrille('+i+')',
          bloque: g.parDefaut ? 'la grille par défaut ne peut pas être supprimée' : grStd(g) ? 'la grille standard contient tous les articles' : ''});
        return [
          '<code style="font-size:11px;background:var(--surface-3);padding:2px 6px;border-radius:4px">'+esc(g.code)+'</code>',
          '<b>'+esc(g.libelle)+'</b>'+(g.desc?'<div class="mini">'+esc(g.desc)+'</div>':''),
          g.cli ? '<span style="font-weight:600">'+g.cli+'</span> <span class="mini">client(s)</span>' : '<span class="mini">0</span>',
          defBadge,
          etatBadge,
          '<b style="font-size:15px">'+(g.coef*100).toFixed(0)+' %</b><br>'+prixEx(g.coef)
            +(grStd(g)?'<div class="mini">tous les articles · prix de la fiche article</div>'
              :(g.prix&&g.prix.length)?'<div class="mini">+ '+g.prix.length+' prix par article</div>':''),
          actions
        ];
      });
      var footer = '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">'
        +'<span class="mini">'+GD.length+' grille(s) · '+GD.filter(function(g){return g.etat==='ACTIF';}).length+' active(s)</span>'
        +(showForm ? '' : xbtn('+ Nouvelle grille',"window.newGrille()",'p'))
        +'</div>';
      /* ─ Tableau récap prix par grille ─ */
      var artsActifs = ARTS().filter(function(a){ return a.pv && a.pv>0; }).slice(0,10);
      var colsGr = ['Article'].concat(GD.map(function(g){ return g.libelle+(g.parDefaut?' ★':''); }));
      var lignesPrix = artsActifs.map(function(a){
        return ['<b>'+esc(a.d)+'</b><div class="mini">'+esc(a.r)+'</div>'].concat(
          GD.map(function(g){
            var p = prixGrille(g, a);
            return (g.parDefaut?'<b>':'')+Math.round(p.ht).toLocaleString('fr-FR')+' Ar'+(g.parDefaut?'</b>':'')
              +(p.art?' <span title="Prix défini pour cet article (saisi en '+p.mode+')" style="color:var(--accent)">●</span>':'');
          })
        );
      });
      return xgrid(
        (showForm ? xcard(titre, formHtml, 'c12') : '')
        +xcard('Grilles tarifaires définies',
          xtable(['Code','Libellé','>Clients','','État','>Coefficient',''], lignes, footer)
          ,'c12')
        +xcard('Aperçu des prix par grille <span class="mini">(10 premiers articles avec prix de vente)</span>',
          xtable(colsGr, lignesPrix, '<span class="mini">Prix de vente saisis ; article sans prix dans la grille (pas de ●) : tarification standard. ★ = grille par défaut</span>')
          ,'c12')
      );
    })()
  );
},{sub:'Tarifs et remises par client, par grille de quantités (catégorie ou client) et hiérarchie d\'application',acts:()=>{ const i=xt('tar');   /* bouton contextuel selon l'onglet affiché */
  return i===0 ? xbtn('+ Nouvelle grille','window.newGrille()','p')
       : i===1 ? xbtn('+ Nouveau tarif particulier',"trfOuvrir('tarCl')",'p')
       : i===2 ? xbtn('+ Nouvelle grille de quantités',"trfOuvrir('tarGr')",'p')
       : i===3 ? xbtn('+ Nouvelle remise client',"trfOuvrir('remCl')",'p')+' '+xbtn('+ Nouvelle grille de remise',"trfOuvrir('remGr')",'s')
       : ''; }});
function monterHier(k,i,d){ const a=X.hier[k], j=i+d; if(j<0||j>=a.length) return; [a[i],a[j]]=[a[j],a[i]]; render(); }

/* ═══ Tarifs particuliers, grilles de quantités, remises : ajout, modification, suppression ═══
   Formulaire en ligne commun : X.trf = {k: 'tarCl'|'tarGr'|'remCl'|'remGr', idx: -1 (ajout) | i, d: brouillon}.
   Les champs texte écrivent dans le brouillon sans render (focus conservé). */
const trfCats = () => [...new Set(ARTS().map(a=>a.c))].filter(Boolean).sort();
const trfCls  = () => CLIENTS().map(c=>c.n);
const trfActs = (k,i) => catActions({perm:'TARIF_GESTION', voir:'trfVoir(\''+k+'\','+i+')', modif:'trfOuvrir(\''+k+'\','+i+')', suppr:'trfSuppr(\''+k+'\','+i+')'});
const trfOpts = (L,ph) => [['',ph||'— Sélectionner —']].concat(L);
function trfForm(titre, body){
  if(X.trf && X.trf.lecture){   /* consultation : lecture seule, Fermer / Modifier */
    const t = titre.replace(/^Modifier (le |la )/,''); 
    return xcard(t.charAt(0).toUpperCase()+t.slice(1), catLecture(body,true)+'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">'
      +catPiedLecture('X.trf=null;render()',"trfOuvrir('"+X.trf.k+"',"+X.trf.idx+")",'TARIF_GESTION')+'</div>','c12');
  }
  return xcard(titre, body+'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">'
    +xbtn('Annuler','X.trf=null;render()','s')+xbtn('Enregistrer','trfSave()','p')+'</div>','c12');
}
function trfWho(d){
  return '<div class="frow fr2"><div class="f"><label>Périmètre *</label>'
    +xsel([['cat','Catégorie d\'articles'],['cl','Client']],d.wt,"X.trf.d.wt=this.value;X.trf.d.wv='';render()")+'</div>'
    +'<div class="f"><label>'+(d.wt==='cat'?'Catégorie':'Client')+' *</label>'+xsel(trfOpts(d.wt==='cat'?trfCats():trfCls()),d.wv,'X.trf.d.wv=this.value')+'</div></div>';
}
function trfPaliers(d, lib, aide){
  return '<div style="margin-top:12px"><b>Paliers</b> <span class="mini">'+aide+'</span>'
    +xtable(['>Quantité ≥','>'+lib,''], d.p.map((p,i)=>[
      '<input class="num" style="width:120px" value="'+(p.q>0?p.q:'')+'" placeholder="ex. 10" oninput="X.trf.d.p['+i+'].q=xnum(this.value)">',
      '<input class="num" style="width:120px" value="'+(p.v>0?String(p.v).replace('.',','):'')+'" placeholder="'+(lib.indexOf('Coef')===0?'ex. 95':'ex. 3')+'" oninput="X.trf.d.p['+i+'].v=xnum(this.value)">',
      d.p.length>1?'<button class="ra" title="Retirer le palier" onclick="X.trf.d.p.splice('+i+',1);render()">✕</button>':'']))
    +xbtn('+ Ajouter un palier','X.trf.d.p.push({q:0,v:0});render()','s',1)+'</div>';
}
window.trfOuvrir = function(k, i){
  const nouv = i==null || i<0; let d;
  if(k==='tarCl'){ const x = nouv ? {cl:'',r:'',prix:0} : X.tarCl[i]; d = {cl:x.cl, r:x.r, prix:x.prix}; }
  else if(k==='remCl'){ const x = nouv ? {cl:'',pct:0} : X.remCl[i]; d = {cl:x.cl, pct:x.pct}; }
  else { const x = nouv ? null : X[k][i], who = x ? x.who : 'cat:', s = who.indexOf(':');
    d = {wt:who.slice(0,s), wv:who.slice(s+1),
         p: x ? x.p.map(p=>({q:p.q, v: k==='tarGr' ? Math.round(p.coef*10000)/100 : p.pct})) : [{q:0,v:0}]}; }
  X.trf = {k:k, idx: nouv?-1:i, d:d};
  X.tab['tar'] = (k==='tarCl') ? 1 : (k==='tarGr') ? 2 : 3;   /* onglet qui porte ce formulaire */
  render(); window.scrollTo(0,0);
};
window.trfVoir = function(k, i){ trfOuvrir(k, i); X.trf.lecture = true; render(); };
window.trfSave = function(){
  const T=X.trf, d=T.d, k=T.k, L=X[k], err=m=>{ toast('Saisie incomplète',m,'err'); };
  let o, lib;
  if(k==='tarCl'){
    if(!d.cl) return err('Choisissez le client'); if(!d.r) return err('Choisissez l\'article');
    if(!(d.prix>0)) return err('Saisissez le tarif particulier');
    if(L.some((x,j)=>j!==T.idx && x.cl===d.cl && x.r===d.r)) return err('Ce client a déjà un tarif particulier pour cet article : modifiez-le');
    o = {cl:d.cl, r:d.r, prix:d.prix}; lib = d.cl+' · '+artDe(d.r).d+' : '+F(d.prix)+' Ar';
  } else if(k==='remCl'){
    if(!d.cl) return err('Choisissez le client');
    if(!(d.pct>0 && d.pct<100)) return err('La remise doit être comprise entre 0 et 100 %');
    if(L.some((x,j)=>j!==T.idx && x.cl===d.cl)) return err('Ce client a déjà une remise particulière : modifiez-la');
    o = {cl:d.cl, pct:d.pct}; lib = d.cl+' : '+d.pct+' %';
  } else {
    if(!d.wv) return err('Choisissez '+(d.wt==='cat'?'la catégorie':'le client'));
    const who = d.wt+':'+d.wv;
    if(L.some((x,j)=>j!==T.idx && x.who===who)) return err('Ce périmètre a déjà une grille : modifiez-la');
    const ps = d.p.filter(p=>p.q>0 || p.v>0);
    if(!ps.length) return err('Ajoutez au moins un palier');
    if(ps.some(p=>!(p.q>0))) return err('Chaque palier doit avoir une quantité supérieure à 0');
    if(new Set(ps.map(p=>p.q)).size!==ps.length) return err('Deux paliers ont la même quantité');
    if(k==='tarGr' && ps.some(p=>!(p.v>0 && p.v<=200))) return err('Coefficient en % du tarif standard, par exemple 95 pour −5 %');
    if(k==='remGr' && ps.some(p=>!(p.v>0 && p.v<100))) return err('Chaque remise doit être comprise entre 0 et 100 %');
    o = {who:who, p: ps.sort((a,b)=>a.q-b.q).map(p=> k==='tarGr' ? {q:p.q, coef:p.v/100} : {q:p.q, pct:p.v})};
    lib = libWho(who)+' · '+o.p.length+' palier(s)';
  }
  const modif = T.idx>=0; if(modif) L[T.idx]=o; else L.push(o);
  X.trf = null; render(); toast(modif?'Modifié':'Ajouté', lib, 'ok');
};
window.trfSuppr = function(k, i){
  const L=X[k], x=L[i]; if(!x) return;
  if(!confirm('Supprimer « '+(k==='tarCl'||k==='remCl' ? x.cl : libWho(x.who))+' » ?')) return;
  const o=L.splice(i,1)[0]; if(X.trf && X.trf.k===k) X.trf=null; render();
  toast('Supprimé', k==='tarCl'||k==='remCl' ? o.cl : libWho(o.who), 'ok', ()=>{ L.splice(i,0,o); render(); });
};
/* ── Onglet Tarifs particuliers ── */
function trfTabParticuliers(){
  const T = X.trf && X.trf.k==='tarCl' ? X.trf : null; let form='';
  if(T){ const d=T.d, a=d.r?artDe(d.r):null, pg=(d.cl&&d.r)?prixVenteClient(d.cl,d.r):null;
    form = trfForm(T.idx>=0?'Modifier le tarif particulier':'Nouveau tarif particulier',
      '<div class="frow fr3"><div class="f"><label>Client *</label>'+xsel(trfOpts(trfCls()),d.cl,'X.trf.d.cl=this.value;render()')+'</div>'
      +'<div class="f"><label>Article *</label>'+xsel(trfOpts(ARTS().filter(a=>a.pv>0).map(a=>[a.r,a.r+' — '+a.d])),d.r,'X.trf.d.r=this.value;render()')+'</div>'
      +'<div class="f"><label>Tarif particulier (Ar) *</label><input class="num" value="'+(d.prix>0?F(d.prix):'')+'" placeholder="0" oninput="X.trf.d.prix=xnum(this.value)"></div></div>'
      +(a ? '<div class="mini" style="margin-top:6px">Tarif standard : '+F(a.pv)+' Ar'
        +(pg && pg.src==='grille' ? ' · grille « '+esc(pg.grille)+' » de la fiche client : '+F(pg.prix)+' Ar' : '')+'</div>' : ''));
  }
  return xgrid(form + xcard('Tarifs particuliers par client et par article',
    xtable(['Client','Article','>Tarif standard','>Tarif particulier','>Écart',''], X.tarCl.map((x,i)=>{ const a=artDe(x.r);
      return [esc(x.cl), esc(a.d)+'<div class="mini">'+esc(x.r)+'</div>', F(a.pv), '<b>'+F(x.prix)+'</b>', (x.prix-a.pv>0?'+':'')+F(x.prix-a.pv), trfActs('tarCl',i)]; }),
      '<span>Un tarif particulier prime sur les grilles (voir Hiérarchie et simulateur)</span>'
      +(T?'':' '+xbtn('+ Nouveau tarif particulier',"trfOuvrir('tarCl')",'p',1))),'c12'));
}
/* ── Onglet Grilles de quantités ── */
function trfTabQuantites(){
  const T = X.trf && X.trf.k==='tarGr' ? X.trf : null;
  const form = T ? trfForm(T.idx>=0?'Modifier la grille de quantités':'Nouvelle grille de quantités',
    trfWho(T.d)+trfPaliers(T.d,'Coefficient (% du tarif standard)','à partir de cette quantité, prix = tarif standard × coefficient (95 = −5 %)')) : '';
  return xgrid(form + xcard('Grilles de quantités',
    xtable(['Périmètre','>Palier : quantité ≥','>Coefficient sur tarif standard',''], X.tarGr.flatMap((g,gi)=>g.p.map((p,i)=>[
      i?'':'<b>'+esc(libWho(g.who))+'</b>', p.q, FQ(p.coef*100)+' %', i?'':trfActs('tarGr',gi)])),
      '<span>Grille par catégorie ou par client</span>'+(T?'':' '+xbtn('+ Nouvelle grille de quantités',"trfOuvrir('tarGr')",'p',1))),'c12'));
}
/* ── Onglet Remises ── */
function trfTabRemises(){
  const T = X.trf && (X.trf.k==='remCl' || X.trf.k==='remGr') ? X.trf : null; let form='';
  if(T && T.k==='remCl') form = trfForm(T.idx>=0?'Modifier la remise particulière':'Nouvelle remise particulière',
    '<div class="frow fr2"><div class="f"><label>Client *</label>'+xsel(trfOpts(trfCls()),T.d.cl,'X.trf.d.cl=this.value')+'</div>'
    +'<div class="f"><label>Remise (%) *</label><input class="num" value="'+(T.d.pct>0?String(T.d.pct).replace('.',','):'')+'" placeholder="ex. 3" oninput="X.trf.d.pct=xnum(this.value)"></div></div>'
    +'<div class="mini" style="margin-top:6px">S\'applique à toute quantité et à tous les articles du client.</div>');
  if(T && T.k==='remGr') form = trfForm(T.idx>=0?'Modifier la grille de remise':'Nouvelle grille de remise',
    trfWho(T.d)+trfPaliers(T.d,'Remise (%)','à partir de cette quantité, la remise s\'applique'));
  return xgrid(form
    + xcard('Remises particulières par client',
        xtable(['Client','>Remise',''], X.remCl.map((r,i)=>['<b>'+esc(r.cl)+'</b>', String(r.pct).replace('.',',')+' %', trfActs('remCl',i)]),
          '<span>Toute quantité</span>'+(T?'':' '+xbtn('+ Nouvelle remise client',"trfOuvrir('remCl')",'p',1))),'c6')
    + xcard('Grilles de remise par quantité',
        xtable(['Périmètre','>Quantité ≥','>Remise',''], X.remGr.flatMap((g,gi)=>g.p.map((p,i)=>[
          i?'':'<b>'+esc(libWho(g.who))+'</b>', p.q, String(p.pct).replace('.',',')+' %', i?'':trfActs('remGr',gi)])),
          '<span>Par catégorie ou par client</span>'+(T?'':' '+xbtn('+ Nouvelle grille de remise',"trfOuvrir('remGr')",'p',1))),'c6'));
}

/* ─── Grille tarifaire : prix de vente par article ───
   Le type (HT / TTC) est une indication du tarif : il n'entraîne aucun calcul.
   Le montant saisi est conservé tel quel ; la taxe dépend de la catégorie comptable. */

/* Prix de vente de l'article = tarification standard. Une seule source : l'article.
   a.pv = prix de vente saisi ; a.pvType = 'HT' | 'TTC' (indicatif).
   La fiche article et la grille STANDARD lisent artPrixSaisi() et écrivent par artSetPrix(). */
/* ─── Onglet de la grille « Comparatif TTC par catégorie comptable » ───
   La grille n'est liée à aucune catégorie comptable : pour chaque article, on compare le prix TTC
   obtenu dans chaque catégorie comptable de vente. Le taux vient du code taxe paramétré sur la catégorie
   (Comptabilité › Catégories comptables et Codes Taxe) : pourcentage, ou montant fixe (« Quantite »).
   Un article peut avoir plusieurs catégories comptables de vente (fiche article) : elles sont repérées par ●. */
const grTaxe = code => (typeof CAT_TAXES!=='undefined' ? CAT_TAXES : []).find(t=>t.id===code) || null;
const grTauxLib = tx => tx.typeTaux==='Quantite' ? '+ '+F(tx.taux)+' Ar' : String(tx.taux).replace('.',',')+' %';
const grTTC = (ht,tx) => tx.typeTaux==='Quantite' ? ht+tx.taux : ht*(1+tx.taux/100);
const grHT  = (ttc,tx) => tx.typeTaux==='Quantite' ? ttc-tx.taux : ttc/(1+tx.taux/100);
/* Prix d'un article dans la grille en cours de saisie (formulaire) : ligne de la grille, sinon
   prix de la fiche (grille standard) ou coefficient × prix standard (autre grille). */
function grPrixForm(GF, a){
  const l=(GF.prix||[]).find(x=>x.r===a.r);
  if(l) return {val:l.val, mode:l.mode, src:'grille'};
  /* article absent de la grille : tarification standard (règle appliquée aux ventes) */
  return {val:a.pv, mode:a.pvType||'HT', src: GF.std ? 'grille' : 'standard'};
}
function grComparTTC(GF){
  const cats = (typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES : []).filter(c=>c.domaine==='Vente' && c.actif!==false)
    .map(c=>({c:c, tx:grTaxe(c.codeTaxe)}));
  const q = (GF.q||'').toLowerCase(), seul = !!GF.cmpSeul;
  const arts = ARTS().filter(a=>a.pv>0 && (!q || (a.r+' '+a.d+' '+a.c).toLowerCase().indexOf(q)>=0));
  /* Affectations de vente de l'article : le code taxe peut être propre à l'article. */
  const affsArt = a => { const e=(typeof ART_EXT!=='undefined' && ART_EXT[a.r]) || {};
    return (e.categoriesComptables||[]).filter(x=>x.type==='Vente'); };
  const lignes = arts.map(a=>{
    const p = grPrixForm(GF,a), mode = p.mode, val = p.val, affs = affsArt(a);
    return ['<div style="min-width:210px"><b>'+esc(a.d)+'</b><div class="mini">'+esc(a.r)+(affs.length?' · '+affs.map(x=>esc(x.categorie)).join(', '):' · aucune catégorie de vente')+'</div></div>',
      xb(mode, mode==='TTC'?'i':'n'),
      F(Math.round(val))+(p.src==='standard'?' <span class="mini" title="Article absent de la grille : tarification standard">standard</span>':'')]
     .concat(cats.map(k=>{
       const aff = affs.find(x=>x.categorie===k.c.lib);
       if(seul && !aff) return '<span class="mini">—</span>';
       /* taux de l'article (affectation), sinon taux par défaut de la catégorie */
       const code = (aff && aff.codeTaxe) || k.c.codeTaxe || '', tx = grTaxe(code);
       const propre = aff && aff.codeTaxe && aff.codeTaxe!==k.c.codeTaxe;
       const tauxL = '<div class="mini"'+(propre?' style="color:var(--accent);font-weight:600" title="Code taxe propre à cet article"':'')+'>'
         +(tx ? grTauxLib(tx) : 'taxe ?')+' · '+esc(code||'aucun')+(aff?'':' (défaut)')+'</div>';
       if(!tx) return '<span class="mini" style="color:var(--danger)" title="Code taxe non paramétré">—</span>'+tauxL;
       const ttc = mode==='HT' ? grTTC(val,tx) : val, ht = mode==='HT' ? val : grHT(val,tx);
       const st = aff ? '' : ' style="color:var(--ink-3)"';
       return '<span'+st+'>'+(aff?'<b>':'')+F(Math.round(ttc))+(aff?'</b> <span title="Catégorie comptable de vente de l\'article" style="color:var(--accent)">●</span>':'')+'</span>'
         +(mode==='TTC'?'<div class="mini">HT '+F(Math.round(ht))+'</div>':'')+tauxL;
     }));
  });
  const manquants = cats.filter(k=>!k.tx);
  return '<div class="gr-cmp" style="padding-top:10px"><style>.gr-cmp th{white-space:normal;vertical-align:bottom}</style>'
    +'<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px">'
    +'<div class="f" style="min-width:260px"><label>Rechercher un article</label><input value="'+esc(GF.q||'')+'" placeholder="Référence, désignation, catégorie…" onchange="X.grilleForm.q=this.value;render()"></div>'
    +'<label style="display:flex;gap:6px;align-items:center;font-size:13px;padding-bottom:8px"><input type="checkbox"'+(seul?' checked':'')+' onchange="X.grilleForm.cmpSeul=this.checked;render()"> Seulement les catégories affectées à chaque article</label>'
    +'</div>'
    +'<div class="mini" style="margin-bottom:8px">Le taux est celui de l\'article (affectation comptable de sa fiche) ; à défaut, celui de la catégorie. Taux par défaut : '
      +cats.map(k=>esc(k.c.lib)+' — '+esc(k.c.codeTaxe||'aucun')+' '+(k.tx?'('+grTauxLib(k.tx)+')':'<span style="color:var(--danger)">(non paramétré)</span>')).join(' · ')+'</div>'
    +(manquants.length ? xnote('Code taxe non paramétré pour '+manquants.map(k=>'<b>'+esc(k.c.lib)+'</b> ('+esc(k.c.codeTaxe||'aucun')+')').join(', ')
        +' : créez-le dans Comptabilité › Codes Taxe ou changez le code taxe dans Comptabilité › Catégories comptables.','w') : '')
    +xtable(['Article','Type','>Prix de vente'].concat(cats.map(k=>'>TTC '+k.c.lib)), lignes,
      '<span class="mini">'+arts.length+' article(s) · prix saisis de cette grille (non enregistrés compris) · type HT : TTC = prix + taxe de la catégorie · type TTC : le TTC est le prix saisi, HT dessous · ● catégorie comptable de vente affectée à l\'article (fiche article)</span>')
    +'</div>';
}

window.artPrixSaisi = function(a){ return {type:a.pvType||'HT', val:a.pv||0}; };
window.artSetPrix = function(a,t,val){ a.pvType=t; a.pv=val; };
const grStd = g => g && g.code==='STANDARD';
/* Prix d'un article dans une grille.
   Grille standard : tous les articles, au prix de vente de la fiche article.
   Autre grille : prix défini pour l'article, sinon coefficient × prix standard. */
function prixGrille(g, a){
  if(grStd(g)) return {ht:a.pv, art:true, mode:a.pvType||'HT'};
  const l=(g.prix||[]).find(x=>x.r===a.r);
  if(l) return {ht:l.val, art:true, mode:l.mode};
  return {ht:a.pv, art:false, mode:a.pvType||'HT'};   /* absent de la grille : tarification standard */
}
/* Lignes de la grille standard : tous les articles, prix repris de la fiche (dans le type déjà choisi). */
function grLignesStandard(g){
  return ARTS().filter(a=>a.pv>0).map(a=>{ const s=artPrixSaisi(a); return {r:a.r, mode:s.type, val:s.val}; });
}
function grSectionArticles(GF){
  const L=GF.prix||[], std=!!GF.std, dispo=ARTS().filter(a=>a.pv>0 && !L.some(l=>l.r===a.r));
  const ajout = std ? ''
    : '<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:10px">'
      +'<div class="f" style="flex:2;min-width:240px"><label>Article</label>'
      +(dispo.length ? '<select id="gf-add-r">'+dispo.map(a=>'<option value="'+esc(a.r)+'">'+esc(a.r)+' — '+esc(a.d)+'</option>').join('')+'</select>'
                     : '<input disabled value="Tous les articles ont déjà un prix dans cette grille">')+'</div>'
      +'<div class="f" style="width:110px"><label>Type</label><select id="gf-add-m"><option value="HT"'+(GF.modeDef!=='TTC'?' selected':'')+'>HT</option><option value="TTC"'+(GF.modeDef==='TTC'?' selected':'')+'>TTC</option></select></div>'
      +'<div class="f" style="width:160px"><label>Prix de vente</label><input id="gf-add-v" class="num" placeholder="0" onkeydown="if(event.key===\'Enter\'){event.preventDefault();window.grAddArt();}"></div>'
      +(dispo.length ? xbtn('Ajouter','window.grAddArt()','p') : '')
      +'</div>';
  const lignes = L.map(function(l,i){
    const a=artDe(l.r)||{r:l.r,d:l.r};
    return ['<b>'+esc(a.d)+'</b><div class="mini">'+esc(a.r)+'</div>',
      xsel([['HT','HT'],['TTC','TTC']],l.mode,'window.grSetMode('+i+',this.value)','90px'),
      '<input id="gfp-in-'+i+'" class="num" style="width:140px'+(l.val>0?'':';border-color:var(--danger)')+'" value="'+(l.val>0?F(Math.round(l.val*100)/100):'')+'" placeholder="Prix '+l.mode+'" oninput="window.grSetPrix('+i+',this.value)">',
      std ? '' : '<button class="ra" title="Retirer l\'article de la grille" onclick="window.grDelArt('+i+')">✕</button>'];
  });
  return '<div style="border-top:1px solid var(--line);padding-top:12px;margin-top:4px">'
    +'<div style="margin-bottom:8px"><b>Tarification par article</b><div class="mini">'
    +(std ? 'Grille standard : elle contient tous les articles. Le prix de vente saisi ici devient le prix de vente de la fiche article.'
          : 'Ajoutez les articles dont le prix diffère du tarif standard. En vente, un client rattaché à cette grille (fiche client) paie ces prix ; pour les autres articles, c\'est la tarification standard.')+'</div></div>'
    +ajout
    +(L.length
      ? xtable(['Article','Type','>Prix de vente',''],lignes,'<span class="mini">'+L.length+' article(s)</span>')
      : '<div class="mini" style="padding:10px 0">Aucun article ajouté : les clients de cette grille paient la tarification standard.</div>')
    +'</div>';
}
window.grAddArt = function(){
  const r=document.getElementById('gf-add-r'), m=document.getElementById('gf-add-m'), v=document.getElementById('gf-add-v');
  if(!r||!r.value) return;
  const val=xnum(v&&v.value);
  if(!(val>0)){ toast('Prix de vente requis','Saisissez le prix de vente de l\'article ('+(m?m.value:'HT')+')','err'); if(v) v.focus(); return; }
  const f=X.grilleForm; f.modeDef=m?m.value:'HT';
  (f.prix=f.prix||[]).push({r:r.value, mode:f.modeDef, val:val});
  render(); const nv=document.getElementById('gf-add-v'); if(nv) nv.focus();
};
/* Saisie d'un prix : mise à jour sur place, sans render(), pour ne pas perdre le focus ni le clic suivant. */
window.grSetPrix = function(i,v){
  const l=X.grilleForm.prix[i]; l.val = xnum(v)||0;
  const inp=document.getElementById('gfp-in-'+i); if(inp) inp.style.borderColor = l.val>0 ? '' : 'var(--danger)';
};
window.grSetMode = function(i,m){
  X.grilleForm.prix[i].mode=m;   /* indicatif : le montant saisi ne change pas, pas de render (focus conservé) */
};
window.grDelArt = function(i){ X.grilleForm.prix.splice(i,1); render(); };
window.normCode = function(el){
  var v = el.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '-');
  el.value = v;
  X.grilleForm.code = v;
};
window.newGrille = function(){
  if(!X.grilleForm) X.grilleForm={};
  X.grilleForm.mode='new'; X.grilleForm.idx=-1;
  X.grilleForm.code=''; X.grilleForm.libelle=''; X.grilleForm.desc='';
  X.grilleForm.coef='1.00'; X.grilleForm.etat='ACTIF';
  X.grilleForm.modeDef='HT'; X.grilleForm.prix=[]; X.grilleForm.std=false; X.grilleForm.onglet='prix'; X.grilleForm.q='';
  X.tab['tar']=0;  /* forcer onglet "Définition des grilles" (premier onglet) */
  render();
};
window.editGrille = function(i){
  var g = X.grillesDef[i];
  if(!X.grilleForm) X.grilleForm={};
  X.grilleForm.mode='edit'; X.grilleForm.idx=i;
  X.grilleForm.code=g.code; X.grilleForm.libelle=g.libelle; X.grilleForm.desc=g.desc||'';
  X.grilleForm.coef=String(g.coef); X.grilleForm.etat=g.etat||'ACTIF';
  X.grilleForm.modeDef=g.modeDef||'HT'; X.grilleForm.std=grStd(g); X.grilleForm.onglet='prix'; X.grilleForm.q='';
  X.grilleForm.prix = grStd(g) ? grLignesStandard(g) : (g.prix||[]).map(function(l){ return {r:l.r,mode:l.mode,val:l.val}; });
  render();
};
window.voirGrille = function(i){ window.editGrille(i); X.grilleForm.mode='view'; render(); window.scrollTo(0,0); };
window.saveGrille = function(){
  var f=X.grilleForm;
  var code=(f.code||'').trim().toUpperCase().replace(/[^A-Z0-9_-]/g,'-');
  var lb=(f.libelle||'').trim();
  var coef=parseFloat(String(f.coef).replace(',','.'));
  if(!code){ toast('Code requis','Saisissez un code pour la grille','err'); return; }
  if(!lb){ toast('Libellé requis','Saisissez un libellé','err'); return; }
  if(isNaN(coef)||coef<=0){ toast('Coefficient invalide','Entrez un nombre positif (ex: 0.90)','err'); return; }
  var prix=(f.prix||[]).map(function(l){ return {r:l.r,mode:l.mode,val:l.val}; });
  var sansPrix=prix.filter(function(l){ return !(l.val>0); });
  if(sansPrix.length){ toast('Prix manquant',sansPrix.length+' article(s) sans prix de vente ('+sansPrix.map(function(l){return l.r;}).slice(0,3).join(', ')+') : saisissez un montant ou retirez la ligne','err'); return; }
  if(f.mode==='new'){
    if(X.grillesDef.find(function(g){ return g.code===code; })){ toast('Code existant','Ce code est déjà utilisé','err'); return; }
    X.grillesDef.push({code:code,libelle:lb,ordre:X.grillesDef.length+1,parDefaut:false,etat:f.etat,desc:f.desc||'',coef:coef,cli:0,modeDef:f.modeDef||'HT',prix:prix});
    toast('Grille créée','La grille '+lb+' a été ajoutée'+(prix.length?' avec '+prix.length+' prix par article':''),'ok');
  } else {
    var g=X.grillesDef[f.idx];
    g.libelle=lb; g.desc=f.desc||''; g.coef=coef; g.etat=f.etat; g.modeDef=f.modeDef||'HT'; g.prix=prix;
    if(grStd(g)){   /* tarif standard = prix de vente de la fiche article : on écrit sur l'article */
      prix.forEach(function(l){ var a=ARTS().find(function(x){ return x.r===l.r; }); if(a) artSetPrix(a,l.mode,l.val); });
      g.prix=[];
    }
    toast('Grille modifiée','La grille '+lb+' a été mise à jour','ok');
  }
  X.grilleForm.mode=''; render();
};
window.suppGrille = function(i){
  var g = X.grillesDef[i];
  if(g.parDefaut){ toast('Suppression impossible','La grille par défaut ne peut pas être supprimée','err'); return; }
  if(grStd(g)){ toast('Suppression impossible','La grille standard contient tous les articles et ne peut pas être supprimée','err'); return; }
  if(!confirm('Supprimer la grille tarifaire « '+g.libelle+' » ('+g.code+') ?')) return;
  X.grillesDef.splice(i,1);
  X.grillesDef.forEach(function(gg,j){ gg.ordre=j+1; });
  if(X.grilleForm && X.grilleForm.idx===i) X.grilleForm.mode='';
  toast('Grille supprimée','La grille '+g.libelle+' a été retirée','ok', function(){ X.grillesDef.splice(i,0,g); X.grillesDef.forEach(function(gg,j){ gg.ordre=j+1; }); render(); });
  render();
};
window.setDefautGrille = function(i){
  X.grillesDef.forEach(function(g){ g.parDefaut=false; });
  X.grillesDef[i].parDefaut=true;
  render();
};

/* ═══ 2.1 Fidélisation par points ═══ */
X.fid = {x:10000, pts:1, qte:[{fam:'Boissons',par:12,pts:2}], seuil:100, conv:{pts:100, remise:5000}, valid:12, cumul:[{de:5000000,pct:2},{de:10000000,pct:3}]};
X.pts = {'CLI-000142':{solde:420,h:[['12/08/2026','Gain · FV-2026-000142',165],['01/08/2026','Utilisation · remise 5 000 Ar',-100],['15/07/2026','Expiration',-30]]},
         'CLI-000087':{solde:135,h:[['11/08/2026','Gain · FV-2026-000141',318]]}, 'CLI-000311':{solde:64,h:[]}, 'CLI-000205':{solde:210,h:[]}};
X.cumulAn = {'CLI-000142':7340000,'CLI-000087':11200000,'CLI-000311':2100000,'CLI-000205':4650000};
X.fs = {montant:250000, qte:24};
const gainPoints = (m,q) => Math.floor(m/X.fid.x)*X.fid.pts + Math.floor(q/X.fid.qte[0].par)*X.fid.qte[0].pts;
xscr('/ventes/fidelite','Fidélité client par points',['Ventes','Fidélité'],'TIERS_CONSULTATION',()=>{
  const t=xt('fid'), F0=X.fid, fs=X.fs;
  return xtabs('fid',['Règles de gain','Comptes clients','Remise de fidélité annuelle'])+(
   t===0? xgrid(
     xcard('Règles de gain',
      '<div class="frow fr3">'+fld('Montant d\'achat (Ar)',F(F0.x),{num:1,on:'X.fid.x=xnum(this.value)||1',hint:'par tranche'})+fld('Points gagnés',F0.pts,{num:1,on:'X.fid.pts=xnum(this.value)'})+fld('Famille concernée',F0.qte[0].fam,{ro:1,hint:'et/ou par quantité'})+'</div>'
      +'<div class="frow fr3">'+fld('Quantité (par)',F0.qte[0].par,{num:1,on:'X.fid.qte[0].par=xnum(this.value)||1'})+fld('Points',F0.qte[0].pts,{num:1,on:'X.fid.qte[0].pts=xnum(this.value)'})+fld('Validité des points (mois)',F0.valid,{num:1,on:'X.fid.valid=xnum(this.value)'})+'</div>'
      +'<div class="frow fr3">'+fld('Seuil minimum de conversion',F0.seuil,{num:1,on:'X.fid.seuil=xnum(this.value)'})+fld('Points convertis',F0.conv.pts,{num:1,on:'X.fid.conv.pts=xnum(this.value)||1'})+fld('Remise obtenue (Ar)',F(F0.conv.remise),{num:1,on:'X.fid.conv.remise=xnum(this.value)'})+'</div>','c6')
     +xcard('Simulateur de gain',
      '<div class="frow fr3">'+fld('Montant de l\'achat (Ar)',F(fs.montant),{num:1,on:'X.fs.montant=xnum(this.value);majSimFid()',k:'fm'})+fld('Famille','Boissons',{ro:1})+fld('Quantité de la famille',fs.qte,{num:1,on:'X.fs.qte=xnum(this.value);majSimFid()',k:'fq'})+'</div>'
      +'<div class="tot" id="sim-fid" style="border:1px solid var(--line);border-radius:var(--r-lg)">'+simFid()+'</div>'
      +'<div class="note note-w" style="margin:12px 0 0"><div>Les points sont <b>annulés</b> en cas d\'avoir ou d\'annulation de facture. Le solde est visible en caisse et sur le portail client.</div></div>','c6'))
   :t===1? xtable(['Client','>Solde de points','Équivalent','Historique récent',''],CLIENTS().map(c=>{const p=X.pts[c.c]||{solde:0,h:[]};return ['<b>'+esc(c.n)+'</b>','<b>'+p.solde+'</b>',F(Math.floor(p.solde/F0.conv.pts)*F0.conv.remise)+' Ar',
       '<div class="mini">'+(p.h.slice(0,3).map(h=>h[0]+' · '+esc(h[1])+' · <b>'+(h[2]>0?'+':'')+h[2]+'</b>').join('<br>')||'—')+'</div>',
       '<button class="b b-p b-sm" onclick="convertirPoints(\''+c.c+'\')">Convertir en remise</button>'];}),'<span>Conversion possible à partir de '+F0.seuil+' points</span>')
   : xnote('Une remise de fidélité peut dépendre du <b>cumul annuel des achats</b>, remis à zéro chaque 1er janvier (prochaine réinitialisation : 01/01/2027).','i')
     +xtable(['Client','>Cumul 2026 (Ar)','Palier atteint','>Remise de fidélité','Prochain palier'],CLIENTS().map(c=>{const cu=X.cumulAn[c.c]||0, pal=F0.cumul.filter(p=>cu>=p.de).pop(), nx=F0.cumul.find(p=>cu<p.de);
       return ['<b>'+esc(c.n)+'</b>',F(cu),pal?'≥ '+F(pal.de):'—','<b>'+(pal?pal.pct:0)+' %</b>',nx?'encore '+F(nx.de-cu)+' Ar pour '+nx.pct+' %':'palier maximal'];}),
       '<span>Paliers : '+F0.cumul.map(p=>'≥ '+F(p.de)+' → '+p.pct+' %').join(' · ')+'</span>'));
},{sub:'Points gagnés par tranche d\'achat ou par quantité, convertibles en remise'});
function simFid(){ const g=gainPoints(X.fs.montant,X.fs.qte);
  return '<div class="tr"><span>Points sur le montant ('+Math.floor(X.fs.montant/X.fid.x)+' tranche(s) × '+X.fid.pts+')</span><b>'+Math.floor(X.fs.montant/X.fid.x)*X.fid.pts+'</b></div>'
   +'<div class="tr"><span>Points sur la quantité ('+Math.floor(X.fs.qte/X.fid.qte[0].par)+' × '+X.fid.qte[0].pts+')</span><b>'+Math.floor(X.fs.qte/X.fid.qte[0].par)*X.fid.qte[0].pts+'</b></div>'
   +'<div class="tr big"><span>Points gagnés</span><b>'+g+'</b></div>'; }
function majSimFid(){ const t=document.getElementById('sim-fid'); if(t) t.innerHTML=simFid(); }
function convertirPoints(c){ const p=X.pts[c]||(X.pts[c]={solde:0,h:[]}), F0=X.fid;
  if(p.solde<F0.seuil){ toast('Seuil non atteint','Minimum '+F0.seuil+' points · solde '+p.solde,'err'); return; }
  const n=Math.floor(p.solde/F0.conv.pts), used=n*F0.conv.pts; p.solde-=used; p.h.unshift([aujourdhui,'Utilisation · remise '+F(n*F0.conv.remise)+' Ar',-used]);
  render(); toast('Points convertis',used+' points → remise de '+F(n*F0.conv.remise)+' Ar'); }

/* ═══ 2.2 Barème de commissionnement ═══ */
X.com = {base:'enc', bareme:[{p:'Commercial',de:0,a:1000000,t:1},{p:'Commercial',de:1000000,a:3000000,t:1.5},{p:'Commercial',de:3000000,a:1e12,t:2},{p:'Livreur',de:0,a:1e12,t:.3}],
  ventes:[{c:'Tiana Randria',p:'Commercial',doc:'FV-2026-000142',em:1653000,enc:0},{c:'Tiana Randria',p:'Commercial',doc:'FV-2026-000141',em:3180000,enc:1660000},
          {c:'Tiana Randria',p:'Commercial',doc:'FV-2026-000140',em:640000,enc:640000},{c:'Tiana Randria',p:'Commercial',doc:'AV-2026-000012',em:-200000,enc:-200000},
          {c:'Fara Rasoa',p:'Commercial',doc:'FV-2026-000139',em:1104000,enc:1104000},{c:'Jean Rakoto',p:'Livreur',doc:'BLV-2026-000314',em:310000,enc:310000}]};
function tauxCom(p,m){ const t=X.com.bareme.filter(b=>b.p===p&&Math.abs(m)>=b.de&&Math.abs(m)<b.a)[0]; return t?t.t:0; }
xscr('/ventes/commissions','Commissions',['Ventes','Commissions'],'TIERS_CONSULTATION',()=>{
  const C=X.com, lignes=C.ventes.map(v=>{const base=C.base==='enc'?v.enc:v.em, t=tauxCom(v.p,v.em); return Object.assign({base:base,t:t,com:base*t/100},v);});
  const par={}; lignes.forEach(l=>{par[l.c]=(par[l.c]||0)+l.com;});
  return xgrid(
   xcard('Barème de commissionnement',xtable(['Profil','>De (Ar)','>À (Ar)','>Taux'],C.bareme.map(b=>[b.p,F(b.de),b.a>=1e12?'et plus':F(b.a),b.t+' %']),'<span>Taux par tranche de montant de vente · possible aussi par article ou par famille</span>'),'c6')
   +xcard('Mode de calcul','<div class="f"><label>Le calcul porte sur</label>'+xsel([['enc','Les factures encaissées'],['em','Les factures émises']],C.base,'X.com.base=this.value;render()')+'</div>'
     +'<div style="height:12px"></div>'+xtable(['Collaborateur','>Commission (Ar)'],Object.keys(par).map(k=>[esc(k),'<b>'+F(par[k])+'</b>']),'<span>Période : '+DATE_SYS.mois+' · avoirs et retours déduits</span>'),'c6')
   +xcard('Détail par document',xtable(['Collaborateur','Document','>Montant émis','>Encaissé','>Base retenue','>Taux','>Commission'],lignes.map(l=>[esc(l.c),'<span class="mono">'+l.doc+'</span>',F(l.em),F(l.enc),F(l.base),l.t+' %',
     '<b style="color:'+(l.com<0?'var(--danger)':'inherit')+'">'+F(l.com)+'</b>'])),'c12'));
},{sub:'Taux rattachés à un collaborateur ou à un profil · état par collaborateur et par période',acts:()=>xbtn('Exporter l\'état',"modal('export')")});

/* ═══ 2.4 Multi-échéances sur documents de vente et d'achat ═══ */
X.ech = {
  vente:{doc:'FV-2026-000141',tiers:'EPICERIE MAHAMASINA',ttc:3180000,l:[{lib:'Acompte à la commande',pct:30,date:'11/08/2026',mode:'Virement',pay:954000},{lib:'À la livraison',pct:40,date:'25/08/2026',mode:'Chèque',pay:0},{lib:'À 60 jours',pct:30,date:'10/10/2026',mode:'Virement',pay:0}]},
  achat:{doc:'BC-2026-000089',tiers:'GRANDS MOULINS DAKAR',ttc:8400000,l:[{lib:'À la commande',pct:50,date:'06/08/2026',mode:'Virement',pay:4200000},{lib:'À la réception',pct:50,date:'20/08/2026',mode:'Virement',pay:0}]}
};
const jjmmaa = s => { const p=s.split('/'); return new Date(+p[2],+p[1]-1,+p[0]); };
const montantEch = (E,l) => Math.round(E.ttc*l.pct/100);
function statutEch(E,l){ const m=montantEch(E,l); if(l.pay>=m) return ['Payée','o']; if(l.pay>0) return ['Partielle','w'];
  return jjmmaa(l.date)<jjmmaa(aujourdhui)?['Échue','d']:['À venir','n']; }
xscr('/ventes/echeances','Multi-échéances',['Ventes','Multi-échéances'],'DOCUMENTS_VENTE_GESTION',()=>{
  const k=xt('ech')===0?'vente':'achat', E=X.ech[k], sp=E.l.reduce((a,l)=>a+l.pct,0), ok=sp===100;
  return xtabs('ech',['Document de vente','Document d\'achat'])
   +'<div class="filters"><div class="f" style="flex-direction:row;align-items:center;gap:8px"><b>'+E.doc+'</b><span>'+esc(E.tiers)+'</span><span class="mini">Total TTC '+F(E.ttc)+' Ar</span></div></div>'
   +xtable(['Libellé','>%','>Montant (Ar)','Date','Mode de règlement','>Réglé','Statut',''],E.l.map((l,i)=>{const st=statutEch(E,l);
     return ['<input value="'+esc(l.lib)+'" style="width:170px" onchange="X.ech.'+k+'.l['+i+'].lib=this.value">','<input class="num" style="width:60px" value="'+l.pct+'" onchange="X.ech.'+k+'.l['+i+'].pct=xnum(this.value);render()">',
      F(montantEch(E,l)),'<input value="'+l.date+'" style="width:100px" onchange="X.ech.'+k+'.l['+i+'].date=this.value;render()">',xsel(['Espèces','Chèque','Virement','MVola','Orange Money','Airtel Money'],l.mode,'X.ech.'+k+'.l['+i+'].mode=this.value',''),
      '<input class="num" style="width:100px" value="'+F(l.pay)+'" onchange="X.ech.'+k+'.l['+i+'].pay=xnum(this.value);render()">',xb(st[0],st[1]),
      '<button class="ra" title="Supprimer" onclick="X.ech.'+k+'.l.splice('+i+',1);render()">×</button>'];}),
     '<span>Somme des échéances <b style="color:'+(ok?'var(--ok)':'var(--danger)')+'">'+sp+' %</b> '+(ok?'· égale au total TTC':'· doit égaler 100 % du total TTC')+'</span>')
   +'<div style="margin-top:12px;display:flex;gap:8px">'+xbtn('+ Ajouter une échéance','ajouterEch(\''+k+'\')')+xbtn('Enregistrer l\'échéancier','enregistrerEch(\''+k+'\')','p')+'</div>';
},{sub:'Un document découpé en plusieurs échéances (ex. 30 % à la commande, 40 % à la livraison, 30 % à 60 jours)'});
function ajouterEch(k){ X.ech[k].l.push({lib:'Nouvelle échéance',pct:0,date:aujourdhui,mode:'Virement',pay:0}); render(); }
function enregistrerEch(k){ const E=X.ech[k], sp=E.l.reduce((a,l)=>a+l.pct,0);
  if(sp!==100){ toast('Échéancier incohérent','La somme des échéances ('+sp+' %) doit égaler 100 % du total TTC','err'); return; }
  toast('Échéancier enregistré',E.l.length+' échéances suivies séparément · alertes sur les échéances échues'); }

/* ═══ 2.6 Devises ═══ */
X.dev = {EUR:[['01/08/2026',4890],['08/08/2026',4925],['12/08/2026',4950],['14/08/2026',4962]], USD:[['01/08/2026',4510],['08/08/2026',4535],['14/08/2026',4548]]};
X.dd = {dev:'EUR',date:'12/08/2026',mt:1000,manuel:null,log:[['10/08/2026 09:12','R. Andria','EUR','4 925 → 4 930','Négociation fournisseur']]};
const coursA = (d,date) => { const l=X.dev[d].filter(c=>jjmmaa(c[0])<=jjmmaa(date)).sort((a,b)=>jjmmaa(b[0])-jjmmaa(a[0]))[0]; return l?l[1]:X.dev[d][0][1]; };
xscr('/ventes/devises','Devises et cours',['Comptabilité','Devises et cours'],'REGLEMENT_GESTION',()=>{
  const D=X.dd, prop=coursA(D.dev,D.date), cours=D.manuel||prop, reglt=coursA(D.dev,aujourdhui), ecart=D.mt*(reglt-cours);
  return xgrid(
   xcard('Historique des cours',xtable(['Devise','Date','>Cours (Ar)'],Object.keys(X.dev).flatMap(d=>X.dev[d].slice().reverse().map(c=>[d,c[0],F(c[1])])),'<span>Un cours par devise et par date, conservé dans un historique</span>'),'c6','<button class="more" onclick="modal(\'cours-new\')">+ Saisir un cours</button>')
   +xcard('Cours proposé sur un document',
     '<div class="frow fr3"><div class="f"><label>Devise</label>'+xsel(Object.keys(X.dev),D.dev,'X.dd.dev=this.value;X.dd.manuel=null;render()')+'</div>'
     +'<div class="f"><label>Date du document</label><input value="'+D.date+'" onchange="X.dd.date=this.value;X.dd.manuel=null;render()"></div>'
     +'<div class="f"><label>Montant en devise</label><input class="num" value="'+D.mt+'" onchange="X.dd.mt=xnum(this.value);render()"></div></div>'
     +'<div class="frow fr2"><div class="f"><label>Cours proposé à la date</label><input class="num" value="'+F(prop)+'" readonly></div>'
     +'<div class="f"><label>Cours retenu (modifiable, tracé)</label><input class="num" value="'+F(cours)+'" onchange="modifierCours(this.value)"></div></div>'
     +'<div class="tot" style="border:1px solid var(--line);border-radius:var(--r-lg)"><div class="tr"><span>Contre-valeur du document</span><b>'+F(D.mt*cours)+' Ar</b></div>'
     +'<div class="tr"><span>Cours au règlement ('+aujourdhui+')</span><b>'+F(reglt)+'</b></div><div class="tr big"><span>Écart de change au règlement</span><b style="color:'+(ecart<0?'var(--danger)':'var(--ok)')+'">'+(ecart>0?'+':'')+F(ecart)+' Ar</b></div></div>','c6')
   +xcard('Modifications de cours tracées',xtable(['Date','Utilisateur','Devise','Cours','Motif'],D.log.map(r=>r.map(esc))),'c12'));
},{sub:'Cours saisi par date · proposé automatiquement à la création d\'un document · écarts de change au règlement'});
function modifierCours(v){ const n=xnum(v); if(n<=0) return; const D=X.dd, prop=coursA(D.dev,D.date); D.manuel=n===prop?null:n;
  if(D.manuel) D.log.unshift([aujourdhui+' '+new Date().toTimeString().slice(0,5),ROLES[S.role].u,D.dev,F(prop)+' → '+F(n),'Modification manuelle sur document']); render(); }
xmodal('cours-new',()=>({s:'s',t:'Saisir un cours',b:'<div class="frow">'+'<div class="f"><label>Devise</label>'+xsel(Object.keys(X.dev),'EUR','')+'</div>'+fld('Date',aujourdhui,{req:1,k:'cd'})+fld('Cours (Ar)','',{num:1,req:1,k:'cc'})+'</div>',f:xpied(1,'creerCours()','Enregistrer')}));
function creerCours(){ const m=document.querySelector('#overlay .mod'), d=m.querySelector('select').value, dt=m.querySelector('[data-k=cd]').value, c=xnum(m.querySelector('[data-k=cc]').value);
  if(!/^\d\d\/\d\d\/\d{4}$/.test(dt)||c<=0){ toast('Saisie invalide','Date jj/mm/aaaa et cours positif obligatoires','err'); return; }
  X.dev[d].push([dt,c]); X.dev[d].sort((a,b)=>jjmmaa(a[0])-jjmmaa(b[0])); xfin(['Cours enregistré',d+' au '+dt+' : '+F(c)+' Ar']); }

/* ═══ 2.7 Fiche client : langue, points, GPS (remplace la page d'attente « Clients ») ═══ */
X.langCl = {'CLI-000142':'FR','CLI-000087':'MG','CLI-000311':'FR','CLI-000205':'EN'};
const lienCarte = g => 'https://www.openstreetmap.org/?mlat='+g.lat+'&mlon='+g.lon+'#map=16/'+g.lat+'/'+g.lon;
xscr('/tiers/clients','Clients',['Tiers','Clients'],'TIERS_CONSULTATION',()=>
  xtable(['Code','Client','Téléphone','Langue des documents','>Points fidélité','>Encours','Position GPS (optionnelle)',''],CLIENTS().map(c=>{const g=X.gps[c.n];
    return ['<span class="mono">'+c.c+'</span>','<b>'+esc(c.n)+'</b>',c.tel,xsel(['FR','MG','EN'],X.langCl[c.c]||'FR','X.langCl[\''+c.c+'\']=this.value;toast(\'Langue du client\',\'Devis, BL et factures générés en \'+this.value)','70px'),
     (X.pts[c.c]||{solde:0}).solde,F(c.enc),
     g?'<span class="mini">'+g.lat.toFixed(4)+', '+g.lon.toFixed(4)+'</span> <a href="'+lienCarte(g)+'" target="_blank" rel="noopener" style="color:var(--accent)">Carte ↗</a>':'<span class="mini">non renseignée</span>',
     '<button class="b b-s b-sm" onclick="modal(\'gps-client\',\''+c.c+'\')">Localiser</button>'];}),
   '<span>La position alimente la logistique (circuits et répartition des livraisons)</span>'),
  {sub:'Fiche client : langue, points de fidélité et localisation GPS',acts:()=>xbtn('Nouveau client',"modal('client-rapide')",'p')});
xmodal('gps-client',cc=>{ const c=CLIENTS().find(x=>x.c===cc), g=X.gps[c.n]||{lat:'',lon:''}; return {s:'m',t:'Localisation · '+c.n,b:
  '<div class="frow fr2">'+fld('Latitude',g.lat,{k:'glat',ph:'-18.9137'})+fld('Longitude',g.lon,{k:'glon',ph:'47.5216'})+'</div>'
  +'<div style="display:flex;gap:8px;margin-bottom:10px">'+xbtn('Capter depuis le smartphone','captagePosition()')+'</div>'
  +'<div class="note note-i" style="margin-bottom:0"><div>La zone de livraison est déduite de la position la plus proche des circuits existants.</div></div>',f:xpied(1,'enregistrerGps(\''+cc+'\')','Enregistrer')}; });
function captagePosition(){ const m=document.querySelector('#overlay .mod'); m.querySelector('[data-k=glat]').value=(-18.9137+Math.random()*0.01).toFixed(4); m.querySelector('[data-k=glon]').value=(47.5216+Math.random()*0.01).toFixed(4); toast('Position captée','Précision ± 12 m'); }
function enregistrerGps(cc){ const c=CLIENTS().find(x=>x.c===cc), m=document.querySelector('#overlay .mod'), la=NUM(m.querySelector('[data-k=glat]').value), lo=NUM(m.querySelector('[data-k=glon]').value);
  if(isNaN(la)||isNaN(lo)||Math.abs(la)>90||Math.abs(lo)>180){ toast('Coordonnées invalides','Latitude entre −90 et 90, longitude entre −180 et 180','err'); return; }
  X.gps[c.n]=Object.assign(X.gps[c.n]||{zone:'Analakely'},{lat:la,lon:lo}); xfin(['Position enregistrée',c.n]); }

/* ═══ 2.8 Prise de commande sur smartphone ou tablette ═══ */
X.mob = {online:false, client:'EPICERIE MAHAMASINA', panier:{}, queue:[{n:'CM-MOB-0011',cl:'RESTAURANT LE JARDIN',tot:182000,gps:'-18.8741, 47.5190',h:'14/08 08:12',vendeur:'Tiana Randria'}], sync:'14/08 06:30'};
xscr('/ventes/commande-mobile','Commande mobile',['Ventes','Commande mobile'],'DOCUMENTS_VENTE_GESTION',()=>{
  const M=X.mob, arts=ARTS().filter(a=>a.q!==null).slice(0,6);
  const tot=Object.keys(M.panier).filter(r=>M.panier[r]>0).reduce((a,r)=>a+prixClient(M.client,r,M.panier[r]).tot,0);
  const tel='<div style="width:340px;max-width:100%;border:8px solid #243569;border-radius:28px;background:var(--surface);overflow:hidden;margin:0 auto">'
    +'<div style="background:'+(M.online?'var(--ok)':'var(--warn)')+';color:#fff;padding:6px 12px;font-size:11.5px;display:flex;justify-content:space-between"><span>'+(M.online?'● En ligne':'○ Hors connexion')+'</span><span>Synchro '+M.sync+'</span></div>'
    +'<div style="padding:12px"><div class="f"><label>Client visité</label>'+xsel(CLIENTS().map(c=>c.n),M.client,'X.mob.client=this.value;render()')+'</div>'
    +'<div style="margin-top:10px">'+arts.map(a=>{const q=M.panier[a.r]||0, p=prixClient(M.client,a.r,Math.max(q,1)), s=stkLigne(a.r,'*');
      return '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:0"><b style="font-size:12.5px">'+esc(a.d)+'</b><div class="mini">stock '+FQ(s.re-s.rs)+' · '+F(p.net)+' Ar'+(p.rem?' (−'+p.rem+' %)':'')+'</div></div>'
       +'<button class="ra" onclick="mobQte(\''+a.r+'\',-1)">−</button><b style="min-width:22px;text-align:center">'+q+'</b><button class="ra" onclick="mobQte(\''+a.r+'\',1)">＋</button></div>';}).join('')+'</div>'
    +'<div style="padding:10px 0;display:flex;justify-content:space-between"><span>Total HT</span><b>'+F(tot)+' Ar</b></div>'
    +'<div class="mini" style="margin-bottom:8px">Position GPS enregistrée à la commande (preuve de visite)</div>'
    +'<button class="b b-p" style="width:100%" onclick="mobCommander()">Enregistrer la commande</button></div></div>';
  return xnote('<b>Mobile hors connexion.</b> La prise de commande fonctionne sans réseau ; les commandes sont synchronisées plus tard. Une synchronisation en début de journée initialise les changements (tarifs, remises, stock). Les commandes arrivent en <b>brouillon</b> ou <b>validé</b> selon le profil.','i')
   +xgrid('<div style="grid-column:span 5;min-width:0">'+tel+'</div><div style="grid-column:span 7;min-width:0">'
     +xcard('Connexion','<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">'+xchk(M.online,'X.mob.online=this.checked;render()','Réseau disponible')+xbtn('Synchroniser maintenant','mobSync()','p',1)+'</div>','c12')
     +'<div style="height:14px"></div>'+xcard('Commandes en attente de synchronisation ('+M.queue.length+')',xtable(['N°','Client','>Total HT','Position GPS','Saisie le','Vendeur'],M.queue.map(q=>['<span class="mono">'+q.n+'</span>',esc(q.cl),F(q.tot),'<span class="mini">'+q.gps+'</span>',q.h,esc(q.vendeur)])),'c12')+'</div>');
},{sub:'Interface simple pour mobile et tablette : catalogue, stock disponible, tarifs et remises du client'});
function mobQte(r,d){ X.mob.panier[r]=Math.max(0,(X.mob.panier[r]||0)+d); render(); }
function mobCommander(){ const M=X.mob, ls=Object.keys(M.panier).filter(r=>M.panier[r]>0); if(!ls.length){ toast('Panier vide','Ajoutez au moins un article','warn'); return; }
  const tot=ls.reduce((a,r)=>a+prixClient(M.client,r,M.panier[r]).tot,0), n='CM-MOB-00'+(12+M.queue.length);
  const g=X.gps[M.client]; M.queue.push({n:n,cl:M.client,tot:tot,gps:g?g.lat.toFixed(4)+', '+g.lon.toFixed(4):'—',h:heureNow().slice(0,11),vendeur:ROLES[S.role].u}); M.panier={};
  if(M.online) mobSync(); else { render(); toast('Commande enregistrée hors connexion',n+' · synchronisation différée'); } }
function mobSync(){ const M=X.mob; if(!M.online){ toast('Pas de réseau','Activez la connexion pour synchroniser','err'); return; }
  const n=M.queue.length, statut=can('DOCUMENTS_ANNULATION')?'validé':'brouillon'; M.queue=[]; M.sync=heureNow(); render();
  toast('Synchronisation terminée',n+' commande(s) reçue(s) dans Softshop en statut « '+statut+' » · tarifs et remises mis à jour'); }

/* ═══ 2.9 Portail client et vente en ligne ═══ */
X.web = {panier:{}, zone:'Analakely', mode:'Domicile', pay:'MVola', crenau:'Demain 09h–12h', cmds:[['WEB-2026-0071','12/08/2026','Livrée',184000],['WEB-2026-0078','14/08/2026','Expédiée',96500]], recl:[['REC-014','Colis endommagé','En cours']]};
const ZONES = {'Analakely':[3000,'Centre-ville'],'Ivato':[8000,'Périphérie nord'],'Ambohimanarina':[6000,'Nord']};
xscr('/ventes/portail','Portail client et vente en ligne',['Ventes','Portail et vente en ligne'],'DOCUMENTS_VENTE_GESTION',()=>{
  const t=xt('web'), W=X.web, arts=ARTS().filter(a=>a.q!==null&&a.c!=='Services');
  const lignes=Object.keys(W.panier).filter(r=>W.panier[r]>0).map(r=>({a:artDe(r),q:W.panier[r]})), st=lignes.reduce((a,l)=>a+l.a.pv*l.q,0);
  const kg=lignes.reduce((a,l)=>a+l.q*2,0), fr=lignes.length?(W.mode==='Retrait en magasin'?0:(ZONES[W.zone][0]+(W.mode==='Express'?5000:0)+Math.max(0,kg-10)*100)):0;
  return xtabs('web',['Espace client','Catalogue en ligne','Panier et paiement','Livraison et suivi'])+(
   t===0? xgrid(xkpi('Solde client','640 000','Ar','2 échéances')+xkpi('Commandes en cours',1,'','suivi du traitement')+xkpi('Points de fidélité',420,'','soit 20 000 Ar')+xkpi('Réclamations ouvertes',W.recl.length,'','')
      +xcard('Mes commandes',xtable(['N°','Date','Statut','>Montant'],W.cmds.map(c=>[c[0],c[1],xb(c[2],c[2]==='Livrée'?'o':'i'),F(c[3])]),'<span>Le client ne voit que ses propres données · chaque connexion est tracée</span>'),'c6')
      +xcard('Mes réclamations',xtable(['N°','Objet','Statut'],W.recl.map(r=>[r[0],esc(r[1]),xb(r[2],'w')]))+'<div style="margin-top:10px">'+xbtn('Créer une réclamation','creerReclamation()','p',1)+'</div>','c6')
      +xcard('Évolution de mes achats',chart([8,6,9,12,10,14],[7,6,8,9,9,11],110)+'<div class="mini">Millions d\'Ar par mois · filtre par famille et par période</div>','c6')
      +xcard('Compte et connexion','<div class="mini">Inscription et connexion par e-mail, téléphone ou réseaux sociaux · récupération de mot de passe · carnet d\'adresses de livraison</div>'
        +'<div style="margin-top:10px">'+xtable(['Adresse','Zone'],[['Lot IVT 12, Analakely','Analakely'],['Villa 5, Ivato','Ivato']])+'</div>','c6'))
   :t===1? '<div class="filters"><input class="fsearch" placeholder="Rechercher (tolérance aux fautes)…" value="'+esc(W.q||'')+'" oninput="X.web.q=this.value;renderGardeFocus(this)">'
      +xsel([['','Toutes les catégories']].concat([...new Set(arts.map(a=>a.c))]),W.cat||'','X.web.cat=this.value;render()','200px')+'</div>'
      +xgrid(arts.filter(a=>(!W.cat||a.c===W.cat)&&(!W.q||sansAccent(a.d).includes(sansAccent(W.q)))).map(a=>'<div class="card c3"><div style="height:70px;background:var(--surface-3);border-radius:8px;margin-bottom:8px"></div><b style="font-size:13px">'+esc(a.d)+'</b>'
        +'<div class="mini" style="margin:4px 0">'+esc(a.c)+' · '+(a.q>a.s?'En stock':a.q>0?'Stock limité':'Rupture')+'</div><div style="display:flex;align-items:center;gap:8px"><b>'+F(a.pv)+' Ar</b><span style="margin-left:auto"></span>'
        +'<button class="b b-p b-sm" '+(a.q<=0?'disabled':'')+' onclick="webAjout(\''+a.r+'\')">Ajouter</button></div></div>').join(''))
   :t===2? xgrid(xcard('Panier'+(lignes.length?'':' (vide)'),xtable(['Article','>Qté','>Total'],lignes.map(l=>[esc(l.a.d),'<button class="ra" onclick="webQte(\''+l.a.r+'\',-1)">−</button> '+l.q+' <button class="ra" onclick="webQte(\''+l.a.r+'\',1)">＋</button>',F(l.a.pv*l.q)]),'<span>Panier persistant (sauvegardé après déconnexion) · commande en tant qu\'invité possible</span>'),'c8')
      +xcard('Récapitulatif','<div class="f"><label>Moyen de paiement</label>'+xsel(['MVola','Orange Money','Airtel Money','Carte bancaire','Paiement à la livraison'],W.pay,'X.web.pay=this.value;render()')+'</div>'
       +'<div class="f" style="margin-top:8px"><label>Code promo</label><input placeholder="BORA10"></div><div class="tot" style="margin-top:10px;border:1px solid var(--line);border-radius:var(--r-lg)">'
       +'<div class="tr"><span>Sous-total</span><b>'+F(st)+'</b></div><div class="tr"><span>Frais de livraison</span><b>'+F(fr)+'</b></div><div class="tr big"><span>Total à payer</span><b>'+F(st+fr)+' Ar</b></div></div>'
       +'<div style="margin-top:10px">'+xbtn('Valider la commande','webCommander('+(st+fr)+')','p')+'</div>','c4'))
   : xgrid(xcard('Zones, modes et créneaux','<div class="frow fr2"><div class="f"><label>Zone de livraison</label>'+xsel(Object.keys(ZONES),W.zone,'X.web.zone=this.value;render()')+'</div>'
       +'<div class="f"><label>Mode</label>'+xsel(['Domicile','Point relais','Retrait en magasin','Express'],W.mode,'X.web.mode=this.value;render()')+'</div></div>'
       +'<div class="f" style="margin-top:8px"><label>Créneau</label>'+xsel(['Demain 09h–12h','Demain 14h–17h','Après-demain 09h–12h'],W.crenau,'X.web.crenau=this.value')+'</div>'
       +xtable(['Zone','>Frais de base'],Object.keys(ZONES).map(z=>[z,F(ZONES[z][0])]),'<span>Tarification par zone, poids, distance ou montant</span>'),'c6')
      +xcard('Suivi en temps réel','<ol style="list-style:none;padding:0;margin:0">'+['Confirmée','Préparée','Expédiée','En route','Livrée'].map((s,i)=>'<li style="padding:7px 0;display:flex;gap:10px;align-items:center"><span class="bg '+(i<3?'bg-o':'bg-n')+'">'+(i<3?'✔':'○')+'</span>'+s+(i===2?' <span class="mini">· notification envoyée</span>':'')+'</li>').join('')+'</ol>'
       +'<div class="mini">Application livreur : tournées, itinéraire, preuve de livraison (signature, photo, code) · échecs et reprogrammation · retours et remboursements avec bon de retour</div>','c6')));
},{sub:'Espace client (front-office), catalogue en ligne, panier, paiement Mobile Money et livraison',acts:()=>xbtn('Aperçu publication des articles',"toast('Publication en ligne','Case « Article à publier en ligne » sur la fiche article')")});
function webAjout(r){ X.web.panier[r]=(X.web.panier[r]||0)+1; toast('Ajouté au panier',artDe(r).d); }
function webQte(r,d){ X.web.panier[r]=Math.max(0,(X.web.panier[r]||0)+d); render(); }
function webCommander(tot){ const W=X.web, ls=Object.keys(W.panier).filter(r=>W.panier[r]>0); if(!ls.length){ toast('Panier vide','Ajoutez des articles depuis le catalogue','warn'); return; }
  const n='WEB-2026-00'+(79+W.cmds.length-2); W.cmds.push([n,aujourdhui,'Confirmée',tot]); W.panier={}; X.tab.web=0; render(); toast('Commande '+n+' confirmée','Paiement '+W.pay+' · facture et reçu PDF envoyés · notification « confirmée »'); }
function creerReclamation(){ const W=X.web; W.recl.push(['REC-0'+(15+W.recl.length-1),'Nouvelle demande','Ouverte']); render(); toast('Réclamation créée','Suivi du statut et échanges disponibles'); }

/* ═══ 10. Encaissements par canal ═══ */
xscr('/pilotage/canaux','Encaissements par canal',['Pilotage','Encaissements par canal'],'RAPPORTS_CONSULTATION',()=>{
  const p=X.canalP||'mois', k=p==='mois'?1:p==='sem'?.25:.04;
  const canaux=[['Espèces (caisse)',14800000,'var(--accent)'],['Carte bancaire / TPE',6200000,'var(--info)'],['MVola',4650000,'#AA9E39'],['Orange Money',3120000,'#BE123C'],['Airtel Money',1180000,'#575D8F'],['Virement',5400000,'var(--ink-2)'],['Encaissements livreurs',2250000,'var(--ok)'],['Vente en ligne',980000,'var(--warn)']].map(c=>({l:c[0],v:c[1]*k,c:c[2]}));
  const tot=canaux.reduce((a,c)=>a+c.v,0), mm=canaux[2].v+canaux[3].v+canaux[4].v;
  return '<div class="filters">'+xsel([['mois',DATE_SYS.mois[0].toUpperCase()+DATE_SYS.mois.slice(1)],['sem','Semaine '+DATE_SYS.semaine],['jour','Aujourd\'hui']],p,'X.canalP=this.value;render()','180px')+'</div>'
   +xgrid(xkpi('Total encaissé',F(tot),'Ar','tous canaux')+xkpi('Mobile Money',F(mm),'Ar',FQ(mm/tot*100)+' % du total')
      +xkpi('Espèces',F(canaux[0].v),'Ar',FQ(canaux[0].v/tot*100)+' %')+xkpi('Canaux actifs',canaux.length,'','')
      +xcard('Répartition par canal',bars(canaux),'c8')+xcard('Détail',xtable(['Canal','>Montant (Ar)','>Part'],canaux.map(c=>[esc(c.l),F(c.v),FQ(c.v/tot*100)+' %']),'<span>Total <b>'+F(tot)+' Ar</b></span>'),'c4'));
},{sub:'Espèces, carte, Mobile Money, virement, livreurs et vente en ligne',acts:()=>xbtn('Exporter',"modal('export')")});
