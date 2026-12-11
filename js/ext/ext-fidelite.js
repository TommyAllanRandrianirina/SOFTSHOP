/* ══════════════════════════════════════════════════════════════════
   VENTES — FIDÉLITÉ CLIENT : PARAMÉTRAGE DES POINTS (remplace l'écran d'ext-ventes.js)
   • Période de validité du programme (dates d'attribution des points).
   • Règles d'attribution (ajout, modification, suppression), chacune avec sa période :
     – par montant d'achat : chaque tranche de X Ar TTC → N points (achat minimum facultatif) ;
     – par article : chaque Q unités de l'article → N points ;
     – par famille d'articles : chaque Q unités d'un article de la famille → N points.
   • Validité des points obtenus : durée en mois à partir de la date d'achat.
   • Correspondance : P points = un montant (bon d'achat en Ar) ou une remise (%), seuil minimum d'utilisation.
   • Simulateur : un achat → points gagnés par règle, date d'expiration, valeur des points.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const P = X.fid2 = {debut:'01/01/2026', fin:'31/12/2026', validite:12, seuil:100, conv:{mode:'montant', pts:100, val:5000},
  regles:[
    {id:'R1', type:'montant', cible:'', par:10000, min:0, pts:1, debut:'01/01/2026', fin:'31/12/2026', actif:true},
    {id:'R2', type:'categorie', cible:'Boissons', par:12, min:0, pts:2, debut:'01/01/2026', fin:'31/12/2026', actif:true},
    {id:'R3', type:'article', cible:'ART-00412', par:1, min:0, pts:5, debut:'01/08/2026', fin:'31/08/2026', actif:true}]};
/* Extension des paramètres sans supprimer les clés déjà utilisées par le programme. */
Object.assign(P,{code:P.code||'FID-2026', nom:P.nom||'Programme fidélité client', description:P.description||'', actif:P.actif!==false,
  arrondi:P.arrondi||'inferieur', cartePrefix:P.cartePrefix||'FID', cartes:P.cartes||{}, exclusions:P.exclusions||[], niveaux:P.niveaux||[], clients:P.clients||{mode:'tous',categorie:'',codes:[]}, portee:P.portee||{type:'tous',cible:''}});
P.clients.codes=P.clients.codes||[];
P.portee=P.portee||{type:'tous',cible:''};
P.portee.cibles=P.portee.cibles||(P.portee.type==='article'&&P.portee.cible?[P.portee.cible]:[]);
const TYPES_R = {montant:'Montant d\'achat', article:'Article', categorie:'Catégorie d\'articles', gamme:'Gamme'};
const gammes = () => (typeof CAT_GAMMES!=='undefined'?CAT_GAMMES:[]).map(g=>[g.id,g.lib]);
const libGamme = id => { const g=gammes().find(x=>x[0]===id); return g?g[1]:id; };
const gammeDe = r => ((typeof ART_EXT!=='undefined'&&ART_EXT[r])||{}).gamme||'';
const jour = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m ? Date.UTC(+m[3],+m[2]-1,+m[1]) : NaN; };
const fmtJ = t => { const d=new Date(t), z=n=>String(n).padStart(2,'0'); return z(d.getUTCDate())+'/'+z(d.getUTCMonth()+1)+'/'+d.getUTCFullYear(); };
const plusMois = (s,m) => { const t=jour(s); if(isNaN(t)) return '—'; const d=new Date(t); d.setUTCMonth(d.getUTCMonth()+m); return fmtJ(d.getTime()); };
const valeurPts = n => Math.floor(n/P.conv.pts)*P.conv.val;   /* Ar ou % selon le mode */
const libConv = () => P.conv.pts+' points = '+(P.conv.mode==='montant' ? F(P.conv.val)+' Ar de bon d\'achat' : String(P.conv.val).replace('.',',')+' % de remise');
const libRegle = r => r.type==='montant' ? 'Chaque tranche de '+F(r.par)+' Ar'+(r.min?' (achat ≥ '+F(r.min)+' Ar)':'')+' → '+r.pts+' point(s)'
  : 'Chaque '+FQ(r.par)+' unité(s) '+(r.type==='article'?'de « '+esc(artDe(r.cible).d)+' »':r.type==='gamme'?'de la gamme « '+esc(libGamme(r.cible))+' »':'de la catégorie « '+esc(r.cible)+' »')+' → '+r.pts+' point(s)';
const familles = () => [...new Set(ARTS().map(a=>a.c))].filter(Boolean).sort();
const active = (r, date) => { const t=jour(date); return r.actif && t>=jour(r.debut) && t<=jour(r.fin) && t>=jour(P.debut) && t<=jour(P.fin); };

/* Points gagnés pour un achat [{r, q}] à une date */
function points(lignes, date){
  const eligibles=lignes.filter(l=>{ if(P.exclusions.includes(l.r)) return false; const a=artDe(l.r); return P.portee.type==='tous'||(P.portee.type==='article'?(P.portee.cibles||[]).includes(l.r):P.portee.type==='categorie'?a.c===P.portee.cible:P.portee.type==='gamme'?gammeDe(l.r)===P.portee.cible:true); });
  const ttc = eligibles.reduce((s,l)=>{ const a=artDe(l.r), ligne=l.montantTTC!=null?l.montantTTC:l.q*a.pv*(1+(a.tva!=null?a.tva:20)/100)*(l.facteur==null?1:l.facteur); return s+ligne; },0);
  return {ttc:ttc, det:P.regles.map(r=>{
    if(!active(r,date)) return {r:r, n:0, base:'hors période ou inactive'};
    if(r.type==='montant'){ if(ttc<(r.min||0)) return {r:r, n:0, base:'achat inférieur au minimum'}; return {r:r, n:Math.floor(ttc/r.par)*r.pts, base:F(Math.round(ttc))+' Ar TTC'}; }
    const q=eligibles.filter(l=>r.type==='article' ? l.r===r.cible : r.type==='gamme' ? gammeDe(l.r)===r.cible : artDe(l.r).c===r.cible).reduce((s,l)=>s+l.q,0);
    return {r:r, n:Math.floor(q/r.par)*r.pts, base:FQ(q)+' unité(s)'};
  })};
}
const clientFid = code => CLIENTS().find(c=>c.c===code);
const grilleClientCode = c => { const e=(X.tx||{})[c.c], lib=e&&e.grille!=null?e.grille:(c.cat||''), g=(X.grillesDef||[]).find(x=>x.etat!=='INACTIF'&&(x.code===lib||x.libelle===lib)); return g?g.code:((e&&e.grille==='')||lib?'STANDARD':''); };
const eligibilite = code => { const c=clientFid(code); if(!P.actif) return 'Programme inactif'; if(!c) return 'Client requis';
  if(P.clients && P.clients.mode==='selection' && !(P.clients.codes||[]).includes(code)) return 'Client non sélectionné';
  if(P.clients && P.clients.mode==='categorie' && grilleClientCode(c)!==P.clients.categorie) return 'Grille tarifaire non concernée'; return ''; };
X.fidClientQ=X.fidClientQ||'';
const normClientFid=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const clientsVisibles=()=>{ const q=normClientFid(X.fidClientQ).trim(); return CLIENTS().filter(c=>!q||normClientFid(c.n+' '+c.c+' '+(c.tel||'')).includes(q)); };
const nomsClientsChoisis=()=>CLIENTS().filter(c=>P.clients.codes.includes(c.c)).map(c=>c.n).join(', ')||'Aucun client sélectionné';
X.fidArticleQ=X.fidArticleQ||'';
const articlesVisibles=()=>{ const q=normClientFid(X.fidArticleQ).trim(); return ARTS().filter(a=>a.pv>0&&(!q||normClientFid(a.r+' '+a.d+' '+a.c).includes(q))); };
W.fidRechercheArticle=el=>{ X.fidArticleQ=el.value; if(typeof renderGardeFocus==='function') renderGardeFocus(el); else render(); };
W.fidArticleToggle=(ref,on)=>{ const s=new Set(P.portee.cibles||[]); if(on)s.add(ref);else s.delete(ref); P.portee.cibles=[...s]; P.portee.cible=P.portee.cibles[0]||''; const n=document.querySelector('.fid-article-count'); if(n)n.textContent=s.size+' article(s) sélectionné(s)'; };
W.fidToutArticles=on=>{ const s=new Set(P.portee.cibles||[]); articlesVisibles().forEach(a=>on?s.add(a.r):s.delete(a.r)); P.portee.cibles=[...s]; P.portee.cible=P.portee.cibles[0]||''; render(); };
W.fidRechercheClient=el=>{ X.fidClientQ=el.value; if(typeof renderGardeFocus==='function') renderGardeFocus(el); else render(); };
W.fidClientToggle = (code,on) => { const s=new Set(P.clients.codes||[]); if(on)s.add(code);else s.delete(code); P.clients.codes=[...s]; const n=document.querySelector('.fid-client-count'); if(n)n.textContent=s.size+' client(s) sélectionné(s)'; const v=document.querySelector('.fid-client-selected'); if(v)v.textContent=nomsClientsChoisis(); };
W.fidToutClients = on => { const s=new Set(P.clients.codes||[]); clientsVisibles().forEach(c=>on?s.add(c.c):s.delete(c.c)); P.clients.codes=[...s]; render(); };
function crediter(code, lignes, date, piece){
  if(!code || !P.actif || eligibilite(code)) return {gagnes:0, raison:eligibilite(code)||'Programme inactif'};
  X.fidTransactions=X.fidTransactions||[]; if(X.fidTransactions.some(m=>m.piece===piece&&m.type==='acquisition')) return {gagnes:0, doublon:true};
  const r=points(lignes,date), n=r.det.reduce((s,x)=>s+x.n,0); if(!n) return {gagnes:0};
  const cp=X.pts[code]||(X.pts[code]={solde:0,h:[]}), avant=cp.solde||0; cp.solde=avant+n;
  (cp.h=cp.h||[]).unshift([date,'Gain · '+piece,n]);
  X.fidTransactions.unshift({id:'FID-'+Date.now(),date,client:code,programme:P.code,piece,type:'acquisition',credit:n, debit:0,avant,apres:cp.solde,expiration:plusMois(date,P.validite)});
  return {gagnes:n,solde:cp.solde,expiration:plusMois(date,P.validite)};
}
function carteClient(code){ const c=clientFid(code); if(!c) return ''; if(!P.cartes[code]) P.cartes[code]=P.cartePrefix+'-'+String(code).replace(/\D/g,'').padStart(6,'0'); return P.cartes[code]; }
W.fidCarte = i => { const c=CLIENTS()[i]; const n=carteClient(c.c); render(); toast('Carte de fidélité attribuée',n+' · '+c.n,'ok'); };
W.FID_API = {points:points, valeurPts:valeurPts, plusMois:plusMois, P:P, crediter:crediter, eligibilite:eligibilite};

/* ── Formulaire de règle (ajout / modification) ── */
W.fidRegle = i => { const r = i>=0 ? Object.assign({}, P.regles[i]) : {id:'', type:'montant', cible:'', par:10000, min:0, pts:1, debut:P.debut, fin:P.fin, actif:true};
  X.fidF = {i:i, r:r}; X.tab['fid2']=0; render(); window.scrollTo(0,0); };
W.fidSet = (k,v) => { X.fidF.r[k]=v; };
W.fidSave = () => { const F_=X.fidF, r=F_.r, e=m=>toast('Règle incomplète',m,'err');
  r.par=xnum(r.par); r.pts=xnum(r.pts); r.min=xnum(r.min)||0;
  if(r.type!=='montant' && !r.cible) return e(r.type==='article'?'Choisissez l\'article':r.type==='gamme'?'Choisissez la gamme':'Choisissez la catégorie');
  if(!(r.par>0)) return e(r.type==='montant'?'Montant de la tranche supérieur à 0':'Quantité supérieure à 0');
  if(!(r.pts>0)) return e('Nombre de points supérieur à 0');
  if(isNaN(jour(r.debut)) || isNaN(jour(r.fin)) || jour(r.fin)<jour(r.debut)) return e('Période de la règle : dates jj/mm/aaaa, fin après début');
  if(r.type==='montant') r.cible='';
  if(F_.i>=0) P.regles[F_.i]=r; else { r.id='R'+(Math.max(0,...P.regles.map(x=>+x.id.slice(1)))+1); P.regles.push(r); }
  X.fidF=null; render(); toast(F_.i>=0?'Règle modifiée':'Règle ajoutée', r.id+' · '+TYPES_R[r.type]+' · '+r.pts+' point(s)','ok'); };
W.fidSuppr = i => { const r=P.regles.splice(i,1)[0]; render(); toast('Règle supprimée', r.id,'ok',()=>{ P.regles.splice(i,0,r); render(); }); };
W.fidActif = (i,on) => { P.regles[i].actif=on; render(); };
W.fidProg = (k,v) => { if(k==='validite'||k==='seuil') P[k]=xnum(v)||0; else if(k==='pts'||k==='val') P.conv[k]=xnum(v)||0; else if(k==='mode') { P.conv.mode=v; render(); } else if(k==='cibleClients') P.clients.mode=v; else if(k==='categorieClients') P.clients.categorie=v; else if(k==='codesClients') P.clients.codes=String(v||'').split(',').map(x=>x.trim()).filter(Boolean); else if(k==='porteeType'){P.portee.type=v;P.portee.cible='';render();} else if(k==='porteeCible') P.portee.cible=v; else P[k]=v; };
W.fidProgOk = () => { if(isNaN(jour(P.debut))||isNaN(jour(P.fin))||jour(P.fin)<jour(P.debut)) return toast('Période invalide','Dates jj/mm/aaaa, fin après début','err');
  if(P.portee.type==='article'&&!(P.portee.cibles||[]).length) return toast('Portée produit incomplète','Sélectionnez au moins un article concerné','err');
  if((P.portee.type==='categorie'||P.portee.type==='gamme')&&!P.portee.cible) return toast('Portée produit incomplète','Choisissez la catégorie ou la gamme concernée','err');
  if(!(P.validite>0)) return toast('Validité invalide','Durée de validité des points en mois, supérieure à 0','err');
  if(!(P.conv.pts>0 && P.conv.val>0)) return toast('Correspondance invalide','Nombre de points et valeur supérieurs à 0','err');
  render(); toast('Paramètres enregistrés', 'Du '+P.debut+' au '+P.fin+' · points valables '+P.validite+' mois · '+libConv(),'ok'); };

function formRegle(){
  const F_=X.fidF; if(!F_) return ''; const r=F_.r;
  return xcard(F_.i>=0?'Modifier la règle '+r.id:'Nouvelle règle d\'attribution',
    '<div class="frow fr3"><div class="f"><label>Attribution selon *</label>'+xsel(Object.keys(TYPES_R).map(k=>[k,TYPES_R[k]]), r.type, "fidSet('type',this.value);X.fidF.r.cible='';render()")+'</div>'
    +(r.type==='article' ? '<div class="f"><label>Article *</label>'+xsel([['','— Choisir —']].concat(ARTS().filter(a=>a.pv>0).map(a=>[a.r,a.r+' — '+a.d])), r.cible, "fidSet('cible',this.value)")+'</div>'
     : r.type==='categorie' ? '<div class="f"><label>Catégorie d\'articles *</label>'+xsel([['','— Choisir —']].concat(familles()), r.cible, "fidSet('cible',this.value)")+'</div>'
     : r.type==='gamme' ? '<div class="f"><label>Gamme *</label>'+xsel([['','— Choisir —']].concat(gammes()), r.cible, "fidSet('cible',this.value)")+'</div>'
     : '<div class="f"><label>Achat minimum (Ar TTC)</label><input class="num" value="'+(r.min||'')+'" placeholder="0" oninput="fidSet(\'min\',this.value)"></div>')
    +'<div class="f"><label>'+(r.type==='montant'?'Tranche d\'achat (Ar TTC) *':'Par quantité de *')+'</label><input class="num" value="'+r.par+'" oninput="fidSet(\'par\',this.value)"></div></div>'
    +'<div class="frow fr3"><div class="f"><label>Points attribués *</label><input class="num" value="'+r.pts+'" oninput="fidSet(\'pts\',this.value)"></div>'
    +'<div class="f"><label>Valable du *</label><input value="'+esc(r.debut)+'" oninput="fidSet(\'debut\',this.value)" placeholder="jj/mm/aaaa"></div>'
    +'<div class="f"><label>au *</label><input value="'+esc(r.fin)+'" oninput="fidSet(\'fin\',this.value)" placeholder="jj/mm/aaaa"></div></div>'
    +'<div class="mini">Période d\'attribution de la règle : un achat hors de cette période ne rapporte pas de points au titre de cette règle.</div>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">'+xbtn('Annuler','X.fidF=null;render()','s')+xbtn('Enregistrer la règle','fidSave()','p')+'</div>','c12');
}

/* ── Écran ── */
X.fidSim = X.fidSim || {cl:'BOUTIQUE TANA CENTRE', date:'14/08/2026', l:[{r:'ART-00412',q:3},{r:'ART-01455',q:24}]};
xscr('/ventes/fidelite','Fidélité client',['Ventes','Fidélité'],'TIERS_CONSULTATION',()=>{
  const t=xt('fid2');
  const listeClientsFid=clientsVisibles().map(c=>'<label style="display:flex;gap:9px;align-items:center;min-width:0;padding:8px 6px;border-bottom:1px solid var(--line);cursor:pointer"><input type="checkbox" style="box-sizing:border-box;width:16px;height:16px;min-width:16px;padding:0;margin:0;flex:0 0 16px;border:0;border-radius:3px"'+(P.clients.codes.includes(c.c)?' checked':'')+' onchange="fidClientToggle(\''+c.c+'\',this.checked)"><span style="flex:1;min-width:0;line-height:1.35"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(c.n)+'</b><span class="mini" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(c.c)+(c.tel?' · '+esc(c.tel):'')+'</span></span></label>').join('')||'<div class="mini">Aucun client trouvé.</div>';
  const listeArticlesFid=articlesVisibles().map(a=>'<label style="display:flex;gap:9px;align-items:center;min-width:0;padding:8px 6px;border-bottom:1px solid var(--line);cursor:pointer"><input type="checkbox" style="box-sizing:border-box;width:16px;height:16px;min-width:16px;padding:0;margin:0;flex:0 0 16px;border:0;border-radius:3px"'+(P.portee.cibles.includes(a.r)?' checked':'')+' onchange="fidArticleToggle(\''+a.r+'\',this.checked)"><span style="flex:1;min-width:0;line-height:1.35"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(a.d)+'</b><span class="mini" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(a.r)+' · '+esc(a.c)+'</span></span></label>').join('')||'<div class="mini">Aucun article trouvé.</div>';
  const prog = xcard('Programme de fidélité',
      '<div class="frow fr3"><div class="f"><label>Code du programme</label><input value="'+esc(P.code)+'" oninput="fidProg(\'code\',this.value)"></div><div class="f"><label>Intitulé</label><input value="'+esc(P.nom)+'" oninput="fidProg(\'nom\',this.value)"></div><div class="f"><label>État</label>'+xsel([['true','Actif'],['false','Inactif']],String(P.actif),"fidProg('actif',this.value==='true')")+'</div></div>'
      +'<div class="frow fr3"><div class="f"><label>Clients concernés</label>'+xsel([['tous','Tous les clients'],['categorie','Une catégorie'],['selection','Clients sélectionnés']],P.clients.mode,"fidProg('cibleClients',this.value);render()")+'</div>'
      +(P.clients.mode==='categorie'?'<div class="f"><label>Grille tarifaire</label>'+xsel((X.grillesDef||[]).filter(g=>g.etat!=='INACTIF').map(g=>[g.code,g.libelle+' ('+g.code+')']),P.clients.categorie,"fidProg('categorieClients',this.value)")+'</div>':P.clients.mode==='selection'?'<div class="f" style="grid-column:span 2"><label>Clients sélectionnés</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><input class="fsearch fid-client-search" style="max-width:280px" placeholder="Rechercher par nom, code ou téléphone" value="'+esc(X.fidClientQ)+'" oninput="fidRechercheClient(this)"><button class="b b-s b-sm" onclick="fidToutClients(true)">Tout sélectionner</button><button class="b b-s b-sm" onclick="fidToutClients(false)">Désélectionner la liste</button><b class="fid-client-count">'+P.clients.codes.length+' client(s) sélectionné(s)</b></div><div class="mini fid-client-selected" style="max-height:34px;overflow:auto;margin-bottom:8px">'+esc(nomsClientsChoisis())+'</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:0 12px;align-content:start;max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:8px">'+listeClientsFid+'</div></div>':'<div class="f"><label>Description</label><input value="'+esc(P.description)+'" oninput="fidProg(\'description\',this.value)"></div>')+'</div>'
      +'<div class="frow fr3"><div class="f"><label>Articles concernés par le programme</label>'+xsel([['tous','Tous les articles'],['article','Un article'],['categorie','Une catégorie d’articles'],['gamme','Une gamme']],P.portee.type,"fidProg('porteeType',this.value)")+'</div>'
      +(P.portee.type==='article'?'<div class="f" style="grid-column:span 2"><label>Article(s) concerné(s) *</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><input class="fsearch fid-article-search" style="max-width:300px" placeholder="Rechercher par référence, désignation ou catégorie" value="'+esc(X.fidArticleQ)+'" oninput="fidRechercheArticle(this)"><button class="b b-s b-sm" onclick="fidToutArticles(true)">Tout sélectionner</button><button class="b b-s b-sm" onclick="fidToutArticles(false)">Désélectionner la liste</button><b class="fid-article-count">'+P.portee.cibles.length+' article(s) sélectionné(s)</b></div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:0 12px;align-content:start;max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:8px">'+listeArticlesFid+'</div></div>':P.portee.type==='categorie'?'<div class="f"><label>Catégorie concernée *</label>'+xsel([['','— Choisir —']].concat(familles()),P.portee.cible,"fidProg('porteeCible',this.value)")+'</div>':P.portee.type==='gamme'?'<div class="f"><label>Gamme concernée *</label>'+xsel([['','— Choisir —']].concat(gammes()),P.portee.cible,"fidProg('porteeCible',this.value)")+'</div>':'<div class="f"><span class="hint">Le cumul s’applique à tous les articles non exclus.</span></div>')+'</div>'
      +'<div class="frow fr3"><div class="f"><label>Attribution des points du *</label><input value="'+esc(P.debut)+'" oninput="fidProg(\'debut\',this.value)"></div>'
      +'<div class="f"><label>au *</label><input value="'+esc(P.fin)+'" oninput="fidProg(\'fin\',this.value)"></div>'
      +'<div class="f"><label>Validité des points obtenus (mois) *</label><input class="num" value="'+P.validite+'" oninput="fidProg(\'validite\',this.value)"><span class="hint">à compter de la date d\'achat</span></div></div>'
      +'<div style="margin-top:6px"><b>Correspondance des points</b></div>'
      +'<div class="frow fr3"><div class="f"><label>Les points valent *</label>'+xsel([['montant','Un montant (bon d\'achat en Ar)'],['remise','Une remise (%)']], P.conv.mode, "fidProg('mode',this.value)")+'</div>'
      +'<div class="f"><label>Nombre de points *</label><input class="num" value="'+P.conv.pts+'" oninput="fidProg(\'pts\',this.value)"></div>'
      +'<div class="f"><label>'+(P.conv.mode==='montant'?'Valeur (Ar) *':'Remise (%) *')+'</label><input class="num" value="'+P.conv.val+'" oninput="fidProg(\'val\',this.value)"></div></div>'
      +'<div class="frow fr3"><div class="f"><label>Seuil minimum d\'utilisation (points)</label><input class="num" value="'+P.seuil+'" oninput="fidProg(\'seuil\',this.value)"></div></div>'
      +'<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px"><span class="mini">'+esc(libConv())+' · utilisable à partir de '+P.seuil+' points</span>'+xbtn('Enregistrer les paramètres','fidProgOk()','p')+'</div>','c12');
  const regles = xcard('Règles d\'attribution des points', xtable(['N°','Selon','Règle','Période','Active',''], P.regles.map((r,i)=>[r.id, TYPES_R[r.type], libRegle(r), esc(r.debut)+' → '+esc(r.fin),
      '<input type="checkbox"'+(r.actif?' checked':'')+' onchange="fidActif('+i+',this.checked)">',
      '<span style="white-space:nowrap"><button class="ra" title="Modifier" onclick="fidRegle('+i+')">✎</button> <button class="ra" title="Supprimer" onclick="fidSuppr('+i+')">✕</button></span>']),
      '<span>Les points de toutes les règles actives se cumulent sur un même achat</span> '+xbtn('+ Nouvelle règle','fidRegle(-1)','p',1)),'c12');
  const comptes = xtable(['Client','Carte fidélité','>Solde (points)','Valeur','Expire le','Historique récent',''], CLIENTS().map((c,i)=>{ const p=X.pts&&X.pts[c.c]||{solde:0,h:[]};
      const der=(p.h||[]).find(h=>h[2]>0), exp=der?plusMois(der[0],P.validite):'—', v=valeurPts(p.solde);
      return ['<b>'+esc(c.n)+'</b>',esc(P.cartes[c.c]||'—'), '<b>'+p.solde+'</b>', p.solde>=P.seuil ? (P.conv.mode==='montant'?F(v)+' Ar':v+' % de remise') : '<span class="mini">sous le seuil ('+P.seuil+')</span>', exp,
        '<span class="mini">'+(p.h||[]).slice(0,2).map(h=>esc(h[0]+' '+h[1]+' ('+(h[2]>0?'+':'')+h[2]+')')).join(' · ')+'</span>',xbtn(P.cartes[c.c]?'Carte attribuée':'Attribuer carte','fidCarte('+i+')','s',1)]; }),
      '<span>'+esc(libConv())+' · points valables '+P.validite+' mois</span>');
  const mouvements=X.fidTransactions||[], totalSolde=CLIENTS().reduce((s,c)=>s+((X.pts[c.c]||{}).solde||0),0), totalUtilises=mouvements.filter(m=>m.type==='utilisation').reduce((s,m)=>s+(m.debit||0),0), totalGagnes=mouvements.filter(m=>m.type==='acquisition').reduce((s,m)=>s+(m.credit||0),0);
  const historique=xgrid(xkpi('Clients avec un solde',CLIENTS().filter(c=>((X.pts[c.c]||{}).solde||0)>0).length,'','clients adhérents actifs')
    +xkpi('Points en circulation',F(totalSolde),'points',F(valeurPts(totalSolde))+' Ar équivalent')+xkpi('Points attribués',F(totalGagnes),'points','depuis le suivi des transactions')
    +xkpi('Points utilisés',F(totalUtilises),'points','transactions enregistrées')
    +xcard('Journal des mouvements',xtable(['Date','Client','Programme','Pièce','Mouvement','Crédit','Débit','Solde avant','Solde après','Expiration'],mouvements.map(m=>{const c=clientFid(m.client);return [esc(m.date),esc(c?c.n:m.client),esc(m.programme||P.code),esc(m.piece||'—'),m.type==='acquisition'?'Acquisition':m.type==='utilisation'?'Utilisation':esc(m.type),F(m.credit||0),F(m.debit||0),F(m.avant||0),F(m.apres||0),esc(m.expiration||'—')];}),'Aucun mouvement enregistré pour le moment.'),'c12'));
  const S_=X.fidSim, res=points(S_.l, S_.date), tot=res.det.reduce((s,x)=>s+x.n,0), v=valeurPts(tot);
  const sim = xcard('Simulateur d\'achat',
      '<div class="frow fr2"><div class="f"><label>Client</label>'+xsel(CLIENTS().map(c=>c.n), S_.cl, 'X.fidSim.cl=this.value;render()')+'</div>'
      +'<div class="f"><label>Date d\'achat</label><input value="'+esc(S_.date)+'" onchange="X.fidSim.date=this.value;render()"></div></div>'
      +xtable(['Article','>Quantité',''], S_.l.map((l,i)=>[xsel(ARTS().filter(a=>a.pv>0).map(a=>[a.r,a.d]), l.r, 'X.fidSim.l['+i+'].r=this.value;render()'),
        '<input class="num" style="width:90px" value="'+l.q+'" onchange="X.fidSim.l['+i+'].q=xnum(this.value);render()">', '<button class="ra" onclick="X.fidSim.l.splice('+i+',1);render()">✕</button>']))
      +xbtn('+ Ajouter un article','X.fidSim.l.push({r:\'ART-00920\',q:1});render()','s',1),'c6')
    + xcard('Points obtenus', xtable(['Règle','Base','>Points'], res.det.map(x=>[x.r.id+' · '+TYPES_R[x.r.type], x.base, '<b>'+x.n+'</b>']))
      +'<div class="tr" style="margin-top:10px"><span>Achat</span><b>'+F(Math.round(res.ttc))+' Ar TTC</b></div>'
      +'<div class="tr big"><span>Points gagnés</span><b>'+tot+'</b></div>'
      +'<div class="tr"><span>Valables jusqu\'au</span><b>'+plusMois(S_.date, P.validite)+'</b></div>'
      +'<div class="tr"><span>Correspondance</span><b>'+(P.conv.mode==='montant'?F(v)+' Ar':v+' % de remise')+'</b></div>','c6');
  return xtabs('fid2',['Paramétrage','Comptes clients','Simulateur','Historique & indicateurs'])
    + (t===0 ? xgrid(formRegle()+prog+regles) : t===1 ? comptes : t===2 ? xgrid(sim) : historique);
},{sub:'Attribution des points selon le montant et les articles achetés, validité et correspondance en montant ou remise'});
})();
