/* ══════════════════════════════════════════════════════════════════
   VÉHICULES ET CONDUCTEURS — mode « Shop lié à FLEET » / « Shop autonome »
   • Lié : véhicules et conducteurs sont repris de FLEET (lecture seule, mêmes écrans et mêmes colonnes) ;
     seules les informations propres à SOFTSHOP se modifient : capacités, dépôt, zones de livraison desservies,
     fonction Shop du conducteur.
   • Autonome : le Shop crée et modifie lui-même ses véhicules et conducteurs avec les mêmes champs que FLEET.
   Données fictives.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const ok = (t,d) => toast(t,d||'','ok'), ko = (t,d) => toast(t,d||'','err'), wa = (t,d) => toast(t,d||'','warn');
const v = k => { const e=document.querySelector('#overlay [data-k='+k+']'); return e?e.value.trim():''; };
const ft = X.ft, fl = X.fl, JOUR = DATE_SYS.reel ? DATE_SYS.iso : '2026-10-19';   /* date propre à la démonstration de la flotte */
const jours = d => Math.round((new Date(d)-new Date(JOUR))/864e5);
const dueBg = d => jours(d)<0?'d':jours(d)<=30?'w':'o';
const stK = s => ({'Disponible':'o','En mission':'i','En maintenance':'w','En panne':'d','Réformé':'n','Actif':'o','En congé':'i','Suspendu':'d','En tournée':'i'}[s]||'n');
const MAPST = {'Disponible':'Disponible','En mission':'En tournée','En maintenance':'En maintenance','En panne':'En maintenance','Réformé':'En maintenance'};
const CAP = {'Pick-up':[1000,6],'4x4':[800,4],'SUV':[500,3],'Citadine':[300,1.5],'Minibus':[1200,8],'Camion':[3500,18],'Tracteur routier':[25000,90],'Moto':[50,.3],'Engin':[0,0]};
const SITES = ['Antananarivo','Toamasina','Mahajanga'], SERV = ['Direction','Logistique','Exploitation','Commercial','Transport','Pool'];
const TYPES = Object.keys(CAP), ENER = ['Gazole','Essence','Électrique','Hybride'], STF = ['Disponible','En mission','En maintenance','En panne','Réformé'];
X.fliRef = {types:TYPES, ener:ENER, sites:SITES, serv:SERV, st:STF};   /* repris par l'import Excel (ext-docs-import.js) */
const slug = n => n.toLowerCase().replace(/[^a-z]/g,'');
const mmaa = d => d.slice(5,7)+'/'+d.slice(0,4);
const hh = s => [...String(s)].reduce((a,c)=>a+c.charCodeAt(0),0);
const stShop = s => s==='Disponible'?'Disponible':s==='En mission'?'En tournée':'En maintenance';

/* ── Parc FLEET complet (remplace l’échantillon de l’écran d’échanges) ── */
const FV = [
 ['4521 TBA','Toyota','Hilux 2.4 D-4D','Pick-up','Gazole',2022,'Antananarivo','Logistique','R. Andriamanana',68420,'Disponible','2026-10-22','2027-03-02'],
 ['2210 TAE','Mitsubishi','L200','Pick-up','Gazole',2017,'Toamasina','Exploitation','F. Rakotobe',141900,'En maintenance','2027-03-31','2026-10-13'],
 ['7310 TBD','Toyota','Land Cruiser 79','4x4','Gazole',2021,'Antananarivo','Direction','N. Razafy',96210,'En mission','2027-03-31','2027-05-01'],
 ['3345 TBC','Isuzu','NPR','Camion','Gazole',2019,'Antananarivo','Transport','H. Rasoanaivo',203450,'En mission','2027-01-10','2026-11-08'],
 ['1187 TBB','Renault','Duster','SUV','Essence',2023,'Mahajanga','Commercial','L. Randria',54300,'En mission','2027-06-01','2026-12-31'],
 ['8890 TBC','Hyundai','H-1','Minibus','Gazole',2020,'Antananarivo','Pool','',77010,'Disponible','2027-02-10','2027-04-04'],
 ['0981 TAA','Nissan','Patrol','4x4','Gazole',2009,'Antananarivo','Pool','',412000,'En panne','2026-12-01','2026-09-15'],
 ['5602 TBD','Suzuki','Swift','Citadine','Essence',2024,'Antananarivo','Pool','P. Rakoto',23880,'Disponible','2027-08-20','2027-08-20'],
 ['6643 TAF','Mercedes-Benz','Actros','Tracteur routier','Gazole',2016,'Toamasina','Transport','J. Rabe',318700,'En mission','2027-01-15','2027-02-02'],
 ['6650 TAF','Mercedes-Benz','Atego','Camion','Gazole',2018,'Antananarivo','Transport','D. Rakotoarison',156900,'Disponible','2027-02-14','2027-01-20'],
 ['2958 TBA','Toyota','Hiace','Minibus','Gazole',2020,'Toamasina','Logistique','',98770,'En maintenance','2027-04-02','2027-06-11']];
ft.veh.length = 0;
FV.forEach(a=>ft.veh.push({im:a[0],marque:a[1],modele:a[2],tv:a[3],ener:a[4],annee:a[5],site:a[6],serv:a[7],cond:a[8],km:a[9],st:a[10],ass:a[11],ct:a[12],ref:'FLT-V-'+String(100+hh(a[0])%900)}));
const FD = [
 ['R. Andriamanana','C-0012','034 02 100 12','Antananarivo','B, C','2028-05-14','4521 TBA','Actif'],['F. Rakotobe','C-0017','034 02 100 17','Toamasina','B','2027-02-02','2210 TAE','Actif'],
 ['N. Razafy','C-0021','034 02 100 21','Antananarivo','B, D','2029-01-20','7310 TBD','Actif'],['H. Rasoanaivo','C-0025','034 02 100 25','Antananarivo','B, C, EC','2027-09-30','3345 TBC','Actif'],
 ['L. Randria','C-0031','034 02 100 31','Mahajanga','B','2026-12-12','1187 TBB','Actif'],['P. Rakoto','C-0034','034 02 100 34','Antananarivo','B','2030-03-03','5602 TBD','En congé'],
 ['J. Rabe','C-0040','034 02 100 40','Toamasina','C, EC','2027-06-18','6643 TAF','Actif'],['D. Rakotoarison','C-0044','034 02 100 44','Antananarivo','C, EC','2026-09-30','6650 TAF','Suspendu']].map(a=>({nom:a[0],mat:a[1],tel:a[2],site:a[3],cat:a[4],exp:a[5],veh:a[6],st:a[7]}));
const fli = X.fli = {lien:false,loc:null,ajoutCol:[],q:'',site:'',st:'',dq:''};
X.vsh = {}; X.dx = {};
const fOf = im => ft.veh.find(y=>y.im===im);

/* ── Bascule Shop lié à FLEET / autonome ── */
W.fliLien = on => { if(on===fli.lien) return;
  if(on&&!X.mod.fleet) return ko('Module FLEET inactif','Activez FLEET dans Paramétrage › Modules.');
  if(on){
    const sansCode=X.col.filter(c=>(c.f||[]).some(t=>t==='Chauffeur'||t==='Livreur')&&!c.code);
    if(sansCode.length) return ko('Code consommateur requis','Attribuez un code à chaque conducteur dans Paramétrage › Consommateurs : '+sansCode.map(c=>c.n).join(', ')+'.');
    const nouveaux=FD.filter(d=>!X.col.some(c=>c.n===d.nom));
    if(nouveaux.length) return ko('Conducteurs à importer','Importez d’abord chaque conducteur depuis Logistique › Conducteurs et attribuez-lui manuellement un code consommateur.');
    fli.loc = X.veh.map(o=>Object.assign({},o,{zones:o.zones?o.zones.slice():o.zones})); let rep=0, abs=0, dr=0; const nv=[];
    ft.veh.forEach(f=>{ const o=X.veh.find(x=>x.im===f.im), sh=X.vsh[f.im]||{}, cap=CAP[f.tv]||[1000,6];
      const n=Object.assign({},o||{},{im:f.im,type:f.tv,kg:(o&&o.kg)||sh.kg||cap[0],m3:(o&&o.m3)||sh.m3||cap[1],ch:f.cond||'—',st:MAPST[f.st],src:'FLEET',fleet:f.ref});
      if(!o&&sh.zones) n.zones=sh.zones.slice(); nv.push(n); if(o) rep++; });
    X.veh.filter(x=>!ft.veh.some(f=>f.im===x.im)).forEach(x=>{ x.src='Shop'; nv.push(x); abs++; });
    X.veh.length=0; nv.forEach(n=>X.veh.push(n));
    FD.forEach(d=>{ if(!X.col.some(c=>c.n===d.nom)) return;
      dr++;
      fl.cd[d.nom]=Object.assign(fl.cd[d.nom]||{},{permis:d.cat,exp:mmaa(d.exp),ref:'FLT-C-'+d.mat.slice(2)}); });
    fli.lien=true; if(W.ftSync) W.ftSync(); render(); ok('Shop lié à FLEET',rep+' véhicule(s) rapproché(s), '+(ft.veh.length-rep)+' repris de FLEET, '+dr+' conducteur(s) repris, '+abs+' véhicule(s) absent(s) de FLEET');
  } else { X.veh.length=0; fli.loc.forEach(o=>{ const sh=X.vsh[o.im]; if(sh){ o.kg=sh.kg||o.kg; o.m3=sh.m3||o.m3; if(sh.zones) o.zones=sh.zones.slice(); } delete o.src; X.veh.push(o); });
    fli.ajoutCol.forEach(n=>{ const i=X.col.findIndex(c=>c.n===n); if(i>=0) X.col.splice(i,1); delete fl.cd[n]; }); X.col.forEach(c=>{ delete c.src; }); fli.ajoutCol=[];
    fli.lien=false; render(); wa('Shop autonome','Les véhicules et conducteurs sont de nouveau gérés dans le Shop.'); } };
const bandeau = () => xnote(fli.lien?'<b>Shop lié à FLEET</b> : véhicules et conducteurs sont repris de FLEET (lecture seule). Seules les informations propres à SOFTSHOP se modifient : <b>capacités, dépôt, zones de livraison desservies, fonction Shop</b>.':'<b>Shop autonome</b> : véhicules et conducteurs se créent et se modifient dans le Shop, avec les mêmes champs que dans FLEET.',fli.lien?'i':'w')
  +'<div style="display:flex;gap:8px;align-items:center;margin:8px 0"><label class="mini">Mode</label>'+xsel([['non','Shop autonome'],['oui','Shop lié à FLEET']],fli.lien?'oui':'non',"fliLien(this.value==='oui')",'200px')
  +(fli.lien?xbtn('Resynchroniser depuis FLEET',"ftSync()",'s'):'')+'</div>';
W.fliF = (k,val) => { fli[k]=val; render(); };
const filtre = () => '<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap"><input style="width:240px" placeholder="Rechercher…" value="'+esc(fli.q)+'" onchange="fliF(\'q\',this.value)">'
  +'<select onchange="fliF(\'st\',this.value)"><option value="">Tous les statuts</option>'+STF.map(s=>'<option'+(fli.st===s?' selected':'')+'>'+s+'</option>').join('')+'</select></div>';

/* ── Véhicules ── */
const vf = x => { const f=fOf(x.im)||{}; return (fli.lien||x.fleet)&&f.im?{marque:f.marque,modele:f.modele,tv:f.tv,ener:f.ener,annee:f.annee,site:f.site,serv:f.serv,cond:f.cond||'—',km:f.km,st:f.st}
  :{marque:x.marque||'—',modele:x.modele||x.type,tv:x.tv||x.type,ener:x.ener||'Gazole',annee:x.annee||'—',site:x.site||'Antananarivo',serv:x.serv||'Logistique',cond:x.ch||'—',km:x.km||0,st:x.st}; };
const zTxt = x => { const z=vzones(x); return z.length?z.map(s=>xb(s,'i')).join(' '):'<span class="mini">Toutes</span>'; };
/* Onglets communs : Conducteurs · Véhicules · Fonctions dans le Shop. */
function tabsCV(a){
  if(fli.emb) return '';
  const T=[['c','Conducteurs','/logistique/conducteurs'],['v','Véhicules','/logistique/vehicules'],['f','Fonctions dans le Shop','/logistique/collaborateurs']];
  return '<div class="tabsl" role="tablist">'+T.map(t=>'<button class="tabl'+(t[0]===a?' on':'')+'" role="tab" aria-selected="'+(t[0]===a)+'" onclick="go(\''+t[2]+'\')">'+t[1]+'</button>').join('')+'</div>';
}
xscr('/logistique/vehicules','Véhicules',['Logistique','Véhicules'],'STOCK_CONSULTATION',()=>{
  const q=fli.q.toLowerCase(); const L=X.veh.map((x,i)=>({x:x,i:i,f:vf(x)})).filter(r=>(!q||(r.x.im+' '+r.f.marque+' '+r.f.modele+' '+r.f.cond).toLowerCase().indexOf(q)>=0)&&(!fli.st||r.f.st===fli.st));
  return tabsCV('v')+filtre()+syncEmb('v')
   +xtable(['Immatriculation','Marque','Modèle','Type','Conducteur','Statut','FLEET','Zones de livraison desservies'],L.map(r=>[
     '<a style="color:var(--accent);cursor:pointer;font-weight:700" onclick="modal(\'fli-veh\','+r.i+')">'+esc(r.x.im)+'</a>'+(r.x.src==='Shop'?'<div class="mini" style="color:var(--warn)">Absent de FLEET</div>':''),
     esc(r.f.marque),esc(r.f.modele),r.f.tv,esc(r.f.cond),xb(r.f.st,stK(r.f.st)),vBadge(r.x),zTxt(r.x)]),
     '<span>'+L.length+' véhicule(s) · '+L.filter(r=>r.f.st==='Disponible').length+' disponible(s)</span>');
},{sub:'Même fiche que dans FLEET, avec en plus les capacités et les zones de livraison desservies',acts:()=>xbtn('Ajouter un véhicule',"modal('fli-newv')",'p')+' '+syncBtn('v')});
W.fliAjoutLie = () => wa('Création dans FLEET','En mode lié, les véhicules et conducteurs se créent dans FLEET ; ils sont repris à la prochaine synchronisation.');
const idF = (x,f,ro) => {
  const d=ro?{ro:1}:{}; return '<div class="frow fr3">'+fld('Immatriculation',x.im,Object.assign({k:'fvi'},ro?{ro:1}:{req:1}))+fld('Marque',f.marque,Object.assign({k:'fvm'},d))+fld('Modèle',f.modele,Object.assign({k:'fvd'},d))+'</div>'
   +'<div class="frow fr3">'+(ro?fld('Type',f.tv,{ro:1}):fld('Type','',{sel:TYPES,val:f.tv,k:'fvt'}))+(ro?fld('Énergie',f.ener,{ro:1}):fld('Énergie','',{sel:ENER,val:f.ener,k:'fve'}))+fld('Année',f.annee,Object.assign({k:'fva',num:1},d))+'</div>'
   +'<div class="frow fr3">'+(ro?fld('Site',f.site,{ro:1}):fld('Site','',{sel:SITES,val:f.site,k:'fvs'}))+(ro?fld('Service',f.serv,{ro:1}):fld('Service','',{sel:SERV,val:f.serv,k:'fvv'}))+fld('Conducteur',f.cond==='—'?'':f.cond,Object.assign({k:'fvc'},d))+'</div>'
   +'<div class="frow fr2">'+fld('Kilométrage',F(f.km||0),Object.assign({k:'fvk',num:1},d))+(ro?fld('Statut',f.st,{ro:1}):fld('Statut','',{sel:STF,val:f.st,k:'fvu'}))+'</div>'; };
const shopBloc = x => '<div style="margin:14px 0 6px;font-weight:700;border-bottom:1px solid var(--line);padding-bottom:4px">Propre à SOFTSHOP</div><div class="frow fr3">'
  +fld('Capacité (kg)',x.kg||0,{num:1,k:'fkg'})+fld('Capacité (m³)',x.m3||0,{num:1,k:'fm3'})+fld('Dépôt de rattachement','',{sel:DB.depots.map(d=>d.n),val:x.depot||DB.depots[0].n,k:'fdp'})+'</div>'+zonesChk(vzones(x));
xmodal('fli-veh',i=>{ const x=X.veh[i], f=vf(x), ro=(fli.lien||!!x.fleet)&&!!fOf(x.im), d=fOf(x.im);
  return {s:'l',t:'Fiche véhicule · '+x.im,b:(ro?xnote('Véhicule lié à FLEET : FLEET fait foi pour l’identité, le statut, l’assurance et le contrôle technique (lecture seule). Seules les informations propres à SOFTSHOP se modifient.','i'):'')+idF(x,f,ro)
    +(d?'<div class="frow fr3" style="margin-top:6px">'+fld('Assurance valide jusqu’au',d.ass,{ro:1})+fld('Contrôle technique jusqu’au',d.ct,{ro:1})+fld('Réf. FLEET',d.ref||'—',{ro:1})+'</div>':'')+shopBloc(x),
    f:xpied(1,'fliSave('+i+')','Enregistrer')}; });
W.fliSave = i => { const x=X.veh[i], ro=(fli.lien||!!x.fleet)&&!!fOf(x.im), kg=xnum(v('fkg')), m3=xnum(v('fm3'));
  if(kg<=0||m3<=0) return ko('Capacités invalides','Poids et volume doivent être positifs.');
  if(!ro){ if(!v('fvi')) return ko('Immatriculation obligatoire'); Object.assign(x,{im:v('fvi'),marque:v('fvm'),modele:v('fvd'),tv:v('fvt'),type:v('fvt'),ener:v('fve'),annee:v('fva'),site:v('fvs'),serv:v('fvv'),ch:v('fvc')||'—',km:xnum(v('fvk')),st:stShop(v('fvu'))}); }
  x.kg=kg; x.m3=m3; x.depot=v('fdp'); x.zones=zonesLues(); X.vsh[x.im]={kg:kg,m3:m3,zones:x.zones.slice()};
  xfin(['Véhicule enregistré',x.im+' · '+(x.zones.length?x.zones.join(', '):'toutes les zones')]); };
xmodal('fli-newv',()=>({s:'l',t:'Ajouter un véhicule',b:idF({im:''},{marque:'',modele:'',tv:'Pick-up',ener:'Gazole',annee:'',site:'Antananarivo',serv:'Logistique',cond:'',km:0,st:'Disponible'},false)+shopBloc({kg:1000,m3:6,zones:[]}),f:xpied(1,'fliNew()','Créer le véhicule')}));
W.fliNew = () => { const kg=xnum(v('fkg')), m3=xnum(v('fm3')); if(!v('fvi')) return ko('Immatriculation obligatoire'); if(X.veh.some(x=>x.im===v('fvi'))) return ko('Immatriculation déjà utilisée',v('fvi')); if(kg<=0||m3<=0) return ko('Capacités invalides');
  X.veh.push({im:v('fvi'),marque:v('fvm')||'—',modele:v('fvd')||v('fvt'),tv:v('fvt'),type:v('fvt'),ener:v('fve'),annee:v('fva')||'—',site:v('fvs'),serv:v('fvv'),ch:v('fvc')||'—',km:xnum(v('fvk')),st:stShop(v('fvu')),kg:kg,m3:m3,depot:v('fdp'),zones:zonesLues()});
  xfin(['Véhicule créé',v('fvi')]); };
W.fliVersFleet = i => { const x=X.veh[i], f=vf(x); ft.veh.push({im:x.im,marque:f.marque,modele:f.modele,tv:f.tv,ener:f.ener,annee:f.annee,site:f.site,serv:f.serv,cond:f.cond==='—'?'':f.cond,km:f.km,st:'Disponible',ass:'2027-01-01',ct:'2027-01-01',ref:'FLT-V-'+String(100+hh(x.im)%900)}); x.src='FLEET'; x.fleet=fOf(x.im).ref; render(); ok('Véhicule créé dans FLEET',x.im); };

/* ── Conducteurs ── */
const colDrv = () => X.col.filter(c=>c.f.includes('Chauffeur')||c.f.includes('Livreur'));
const dRow = c => { const cd=fl.cd[c.n]||{}, fd=FD.find(d=>d.nom===c.n), ex=X.dx[c.n]||{};
  if((fli.lien||(fl.cd[c.n]||{}).ref)&&fd) return {n:c.n,mat:fd.mat,tel:fd.tel,site:fd.site,cat:fd.cat,exp:fd.exp,veh:fd.veh,st:fd.st,ro:true,c:c};
  const exp=ex.exp||(cd.exp?cd.exp.split('/')[1]+'-'+cd.exp.split('/')[0]+'-28':''); const vh=X.veh.find(x=>x.ch===c.n);
  return {n:c.n,mat:ex.mat||'—',tel:ex.tel||'—',site:ex.site||'Antananarivo',cat:cd.permis||ex.cat||'—',exp:exp,veh:(ex.veh||(vh&&vh.im)||'—'),st:ex.st||'Actif',ro:false,c:c}; };
xscr('/logistique/conducteurs','Conducteurs',['Logistique','Conducteurs'],'STOCK_CONSULTATION',()=>{
  const q=fli.dq.toLowerCase(); const L=colDrv().map(dRow).filter(r=>!q||(r.n+' '+(r.c.code||'')+' '+r.mat).toLowerCase().indexOf(q)>=0);
  return tabsCV('c')+'<div style="margin-bottom:10px"><input style="width:240px" placeholder="Rechercher…" value="'+esc(fli.dq)+'" onchange="fliF(\'dq\',this.value)"></div>'+syncEmb('d')
   +xtable(['Nom','Code consommateur','Matricule','Téléphone','Site','Catégories','Permis valide jusqu’au','Véhicule','Statut','FLEET','Fonction Shop','Zone habituelle'],L.map(r=>[
     '<a style="color:var(--accent);cursor:pointer;font-weight:700" onclick="modal(\'fli-drv\',\''+esc(r.n)+'\')">'+esc(r.n)+'</a>'+(fli.lien&&!r.ro?'<div class="mini" style="color:var(--warn)">Absent de FLEET</div>':''),
     '<span class="conso-code">'+esc(r.c.code||'À renseigner')+'</span>',r.mat,r.tel,r.site,r.cat,r.exp?xb(r.exp,dueBg(r.exp)):'—',r.veh,xb(r.st,stK(r.st)),dBadge(r.n),r.c.f.join(', '),esc((X.dx[r.n]||{}).zone||'Toutes')]),'<span>'+L.length+' conducteur(s)</span>');
},{sub:'Même fiche que dans FLEET, avec en plus la fonction Shop et la zone habituelle',acts:()=>xbtn('Ajouter un conducteur',"modal('fli-newd')",'p')+' '+syncBtn('d')});
const FONC = ['Chauffeur','Livreur'];
xmodal('fli-drv',n=>{ const c=X.col.find(x=>x.n===n), r=dRow(c), ro=r.ro, ex=X.dx[n]||{};
  return {s:'l',t:'Fiche conducteur · '+n,b:(ro?xnote('Conducteur lié à FLEET : FLEET fait foi pour l’identité, le permis et le statut (lecture seule). Seules la fonction Shop et la zone habituelle se modifient.','i'):'')+'<div class="frow fr3">'+fld('Nom',n,{ro:1})+fld('Matricule',r.mat,{ro:1})+fld('Téléphone',r.tel,ro?{ro:1}:{k:'fdt'})+'</div><div class="frow fr3">'+fld('Site',r.site,{ro:1})+fld('Catégories',r.cat,{ro:1})+'<div class="f"><label>Permis valide jusqu’au</label><input type="date" data-k="fdx" value="'+esc(/^\d{4}-\d{2}-\d{2}$/.test(r.exp||'')?r.exp:'')+'"'+(ro?' disabled':'')+'>'+(ro?'<span class="hint">Repris de FLEET</span>':'')+'</div></div>'
   +'<div style="margin:14px 0 6px;font-weight:700;border-bottom:1px solid var(--line);padding-bottom:4px">Propre à SOFTSHOP</div><div class="f"><label>Fonctions dans le Shop</label><div style="display:flex;gap:14px">'+FONC.map((f,k)=>'<label class="perm" style="margin:0"><input type="checkbox" data-k="fdf'+k+'" '+(c.f.includes(f)?'checked':'')+'> <span>'+f+'</span></label>').join('')+'</div></div>'
   +'<div class="frow fr2">'+fld('Zone de livraison habituelle','',{sel:['Toutes'].concat(X.zones.map(z=>z.nom)),val:ex.zone||'Toutes',k:'fdz'})+'</div>',f:xpied(1,"fliSaveD('"+esc(n)+"')",'Enregistrer')}; });
W.fliSaveD = n => { const c=X.col.find(x=>x.n===n), f=FONC.filter((x,k)=>{ const e=document.querySelector('#overlay [data-k=fdf'+k+']'); return e&&e.checked; });
  if(!f.length) return ko('Fonction obligatoire','Cochez au moins Chauffeur ou Livreur.'); c.f=c.f.filter(x=>FONC.indexOf(x)<0).concat(f); X.dx[n]=Object.assign(X.dx[n]||{},{zone:v('fdz')==='Toutes'?'':v('fdz')});
  const libre=!((fli.lien||(fl.cd[n]||{}).ref)&&FD.some(d=>d.nom===n));
  if(libre&&v('fdt')) X.dx[n].tel=v('fdt');
  /* validité du permis (calendrier) : modifiable si le conducteur n'est pas repris de FLEET */
  if(libre){ const d=v('fdx'); if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return ko('Date de validité obligatoire','Choisissez la date de validité du permis dans le calendrier.');
    X.dx[n].exp=d; fl.cd[n]=Object.assign(fl.cd[n]||{},{exp:mmaa(d)}); }
  xfin(['Conducteur enregistré',n]); };
xmodal('fli-newd',()=>({s:'l',t:'Ajouter un conducteur',b:'<div class="frow fr4">'+fld('Code consommateur','',{req:1,k:'dcode',ph:'CON-0019'})+fld('Nom','',{req:1,k:'dn'})+fld('Matricule','',{k:'dm'})+fld('Téléphone','',{k:'dt'})+'</div><div class="frow fr3">'+fld('Site','',{sel:SITES,k:'ds'})+fld('Catégories de permis','B',{k:'dc'})+'<div class="f"><label>Permis valide jusqu’au <span class="req">*</span></label><input type="date" data-k="dx"></div>'+'</div>',f:xpied(1,'fliNewD()','Créer le conducteur')}));
W.fliNewD = () => { const n=v('dn'), d=v('dx'), controle=W.consoCodeControle(v('dcode')); if(!n) return ko('Nom obligatoire');
 if(!controle.code) return ko('Code consommateur obligatoire');
 if(!controle.format) return ko('Code consommateur invalide','20 caractères maximum : lettres, chiffres, point, tiret ou barre oblique.');
 if(controle.doublon) return ko('Code consommateur déjà utilisé',controle.code);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return ko('Date de validité obligatoire','Choisissez la date de validité du permis dans le calendrier.'); if(X.col.some(c=>c.n===n)) return ko('Conducteur déjà existant',n);
 X.col.push({code:controle.code,n:n,u:slug(n),f:['Chauffeur']}); fl.cd[n]={permis:v('dc'),exp:mmaa(d),ref:''}; X.dx[n]={mat:v('dm'),tel:v('dt'),site:v('ds'),cat:v('dc'),exp:d,st:'Actif'}; xfin(['Conducteur créé',n]); };


/* ══ Zones de livraison ↔ Zones GPS (géorepères) de FLEET ══
   Une zone de « Zones et circuits » (centre GPS + rayon) est publiée dans FLEET comme géorepère « Livraison — zone » ;
   les géorepères créés dans FLEET peuvent être importés comme zones de livraison. Une zone modifiée est resynchronisée. */
const GEO = z => 'Livraison — '+z.nom;
const gRow = z => ft.zn.find(x=>x[0]===GEO(z));
ft.zn.forEach(x=>{ if(x[0]==='Siège Antananarivo') x.push(-18.9100,47.5250,0.5); if(x[0]==='Port de Toamasina') x.push(-18.1496,49.4050,2); });
const hhmm = () => { const d=new Date(); return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2); };
const zlog = (sens,det,st) => ft.log.unshift({h:aujourdhui.slice(0,5)+' '+hhmm(),sens:sens,obj:'Zones de livraison',det:det,st:st||'OK'});
const zEtat = z => { const r=gRow(z); return !r?'non':(r[3]===z.lat&&r[4]===z.lon&&r[5]===z.r)?'ok':'maj'; };
W.zfBadge = z => { const e=zEtat(z); return e==='ok'?xb('Géorepère publié','o'):e==='maj'?xb('À resynchroniser','w'):xb('Non publiée','n'); };
const zfPush = z => { const r=gRow(z); if(r){ r[3]=z.lat; r[4]=z.lon; r[5]=z.r; } else ft.zn.push([GEO(z),'Géorepère','SOFTSHOP',z.lat,z.lon,z.r]); };
W.zfSync = () => {
  let n=0,m=0; (X.zones||[]).forEach(z=>{ const e=zEtat(z); if(e==='non') n++; else if(e==='maj') m++; if(e!=='ok') zfPush(z); });
  zlog('SHOP → FLEET',n+' zone(s) publiée(s), '+m+' mise(s) à jour (centre GPS et rayon)');
  render(); (n+m?ok:wa)('Zones synchronisées avec FLEET',n+' publiée(s) · '+m+' mise(s) à jour');
};
W.ftZones = W.zfSync;
W.zfImport = nom => {
  const r=ft.zn.find(x=>x[0]===nom&&x[2]==='FLEET'); if(!r||r[3]===undefined) return;
  if(X.zones.some(z=>z.nom===nom)) return toast('Zone déjà existante','Le nom « '+nom+' » est déjà utilisé','err');
  const z={id:'ZON-'+nom.replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase()+(X.zones.length+1),nom:nom,q:'Importée de FLEET',lat:r[3],lon:r[4],r:r[5],jours:'',frais:5000,h:'24 h',fleet:1};
  X.zones.push(z); let n=0;
  Object.keys(X.gps).forEach(c=>{ const g=X.gps[c]; if((!zoneDeShop(g.zone)||kmEntreShop(g,zoneDeShop(g.zone))>zoneDeShop(g.zone).r)&&kmEntreShop(g,z)<=z.r){ g.zone=z.nom; n++; } });
  zlog('FLEET → SHOP','Géorepère « '+nom+' » importé comme zone de livraison'); X.zSel=nom; render();
  ok('Zone importée de FLEET',nom+' · '+n+' client(s) rattaché(s) — complétez jours, frais et circuit');
};
W.zfCard = () => {
  const L=ft.zn.filter(x=>x[2]==='FLEET'&&x[3]!==undefined);
  return xcard('Zones GPS de FLEET',xnote('Les géorepères créés dans FLEET peuvent devenir des zones de livraison : choisissez ceux à importer, puis rattachez-les à un circuit.','i')
    +xtable(['Géorepère FLEET','#Centre GPS','>Rayon','Statut',''],L.map(x=>{ const z=X.zones.find(y=>y.nom===x[0]);
      return [esc(x[0]),x[3].toFixed(4)+', '+x[4].toFixed(4),x[5]+' km',z?xb('Importée','o'):xb('Non importée','w'),z?'':xbtn('Importer comme zone',"zfImport('"+x[0].replace(/'/g,"\\'")+"')",'s',1)]; })),'c12');
};
{ const E0=W.enregistrerZone; if(E0) W.enregistrerZone=function(id){ const n0=X.zones.length; E0.apply(this,arguments);
    X.zones.forEach(z=>{ const r=gRow(z); if(r&&(r[3]!==z.lat||r[4]!==z.lon||r[5]!==z.r)){ zfPush(z); zlog('SHOP → FLEET','Géorepère « '+GEO(z)+' » mis à jour'); } }); }; }

/* ══ Véhicules et conducteurs ↔ FLEET (même principe que les zones) ══
   Colonne FLEET (lié · à resynchroniser · non publié) et bouton « Synchroniser avec FLEET » : il ouvre la fenêtre fli-sync
   (k = 'v' véhicules, 'd' conducteurs) qui contient la synchronisation (publie ce qui manque dans FLEET et reprend
   le statut / les permis de FLEET) et le tableau d'import des éléments créés dans FLEET (vCard / dCard). */
const vLog = (sens,obj,det) => ft.log.unshift({h:aujourdhui.slice(0,5)+' '+hhmm(),sens:sens,obj:obj,det:det,st:'OK'});
const vEtat = x => { const f=fOf(x.im); return !f?'non':(x.fleet===f.ref&&x.st===MAPST[f.st])?'ok':'maj'; };
W.vBadge = x => { const e=vEtat(x); return e==='ok'?xb('Lié à FLEET','o'):e==='maj'?xb('À resynchroniser','w'):xb('Non publié','n'); };
W.vSync = () => { let n=0,m=0;
  X.veh.forEach((x,i)=>{ const e=vEtat(x); if(e==='ok') return; if(e==='non'){ const f=vf(x);
      ft.veh.push({im:x.im,marque:f.marque,modele:f.modele,tv:f.tv,ener:f.ener,annee:f.annee,site:f.site,serv:f.serv,cond:f.cond==='—'?'':f.cond,km:f.km,st:'Disponible',ass:'2027-01-01',ct:'2027-01-01',ref:'FLT-V-'+String(100+hh(x.im)%900)}); n++; }
    else m++; const g=fOf(x.im); x.fleet=g.ref; x.src='FLEET'; x.st=MAPST[g.st]||x.st; });
  vLog('SHOP → FLEET','Véhicules',n+' véhicule(s) publié(s), '+m+' resynchronisé(s) (statut repris de FLEET)'); if(W.ftSync) W.ftSync(); render();
  (n+m?ok:wa)('Véhicules synchronisés avec FLEET',n+' publié(s) · '+m+' mis à jour'); };
W.vCard = () => { const L=ft.veh.filter(f=>!X.veh.some(x=>x.im===f.im));
  return xcard('Véhicules de FLEET',xnote('Véhicules créés dans FLEET et absents du Shop : cochez ceux qui servent aux livraisons puis importez-les, et indiquez leurs capacités et leurs zones desservies.','i')
    +(L.length?fliTable(['Immatriculation','Marque · modèle','Type','Statut FLEET','Statut'],L.map(f=>[fliChk(f.im),'<b>'+esc(f.im)+'</b>',esc(f.marque+' '+f.modele),f.tv,xb(f.st,stK(f.st)),xb('Non importé','w')])):'<div class="mini">Tous les véhicules de FLEET sont dans le Shop.</div>'),'c12',L.length?fliImpBtn('v'):''); };
/* lot : import de plusieurs véhicules cochés (fliImporter rafraîchit et notifie une seule fois) */
W.vImport = (im,lot) => { const f=fOf(im); if(!f||X.veh.some(x=>x.im===im)) return; const cap=CAP[f.tv]||[1000,6];
  X.veh.push({im:f.im,marque:f.marque,modele:f.modele,tv:f.tv,type:f.tv,ener:f.ener,annee:f.annee,site:f.site,serv:f.serv,ch:f.cond||'—',km:f.km,st:MAPST[f.st],kg:cap[0],m3:cap[1],depot:DB.depots[0].n,zones:[],src:'FLEET',fleet:f.ref});
  vLog('FLEET → SHOP','Véhicules','Véhicule '+im+' importé'); if(lot) return; if(W.ftSync) W.ftSync(); render(); ok('Véhicule importé de FLEET',im+' · complétez capacités et zones desservies'); };
const fdOf = n => FD.find(d=>d.nom===n);
const dEtat = n => { const d=fdOf(n), cd=fl.cd[n]||{}; return !d?'non':(cd.ref&&cd.permis===d.cat&&cd.exp===mmaa(d.exp))?'ok':'maj'; };
W.dBadge = n => { const e=dEtat(n); return e==='ok'?xb('Lié à FLEET','o'):e==='maj'?xb('À resynchroniser','w'):xb('Non publié','n'); };
W.dSync = () => { let n=0,m=0;
  colDrv().forEach(c=>{ const e=dEtat(c.n); if(e==='ok') return; const ex=X.dx[c.n]||{}, cd=fl.cd[c.n]=fl.cd[c.n]||{};
    if(e==='non'){ FD.push({nom:c.n,mat:ex.mat&&ex.mat!=='—'?ex.mat:'C-'+String(50+FD.length),tel:ex.tel||'—',site:ex.site||'Antananarivo',cat:cd.permis||ex.cat||'B',exp:ex.exp||'2028-12-31',veh:ex.veh||'',st:'Actif'}); n++; } else m++;
    const d=fdOf(c.n); cd.permis=d.cat; cd.exp=mmaa(d.exp); cd.ref='FLT-C-'+d.mat.slice(2); X.dx[c.n]=Object.assign(ex,{mat:d.mat,tel:d.tel,site:d.site,cat:d.cat,exp:d.exp,st:d.st}); });
  vLog('SHOP → FLEET','Conducteurs',n+' conducteur(s) publié(s), '+m+' resynchronisé(s) (permis repris de FLEET)'); if(W.ftSync) W.ftSync(); render();
  (n+m?ok:wa)('Conducteurs synchronisés avec FLEET',n+' publié(s) · '+m+' mis à jour'); };
/* ── Conducteur créé depuis Paramétrage › Collaborateurs (même fiche que « Ajouter un conducteur ») ──
   dLieFleet : conducteur repris de FLEET (FLEET fait foi : identité et permis en lecture seule) ;
   dPublier : publication d'un seul conducteur dans FLEET (même règle que « Synchroniser avec FLEET ») ;
   dEnregistrer : écrit la fiche conducteur du Shop (X.dx et permis fl.cd). */
W.dLieFleet = n => !!fdOf(n) && (fli.lien || !!((fl.cd[n]||{}).ref));
W.dModeFleet = () => !!fli.lien;
W.dEnregistrer = (n, d) => { const ex=X.dx[n]=Object.assign(X.dx[n]||{}, {mat:d.mat||'—', tel:d.tel||'—', site:d.site||'Antananarivo', cat:d.cat||'B', exp:d.exp, st:(X.dx[n]||{}).st||'Actif'});
  fl.cd[n]=Object.assign(fl.cd[n]||{}, {permis:ex.cat, exp:mmaa(d.exp), ref:(fl.cd[n]||{}).ref||''}); };
W.dRenommer = (a, b) => { if(a===b) return; if(X.dx[a]){ X.dx[b]=X.dx[a]; delete X.dx[a]; } if(fl.cd[a]){ fl.cd[b]=fl.cd[a]; delete fl.cd[a]; } };
W.dPublier = n => { if(fdOf(n)) return false; const ex=X.dx[n]||{}, cd=fl.cd[n]=fl.cd[n]||{};
  FD.push({nom:n, mat:ex.mat&&ex.mat!=='—'?ex.mat:'C-'+String(50+FD.length), tel:ex.tel||'—', site:ex.site||'Antananarivo', cat:cd.permis||ex.cat||'B', exp:ex.exp||'2028-12-31', veh:ex.veh||'', st:'Actif'});
  const d=fdOf(n); cd.permis=d.cat; cd.exp=mmaa(d.exp); cd.ref='FLT-C-'+d.mat.slice(2); X.dx[n]=Object.assign(ex,{mat:d.mat, st:d.st});
  vLog('SHOP → FLEET','Conducteurs','Conducteur '+n+' publié (créé depuis Paramétrage › Collaborateurs)'); if(W.ftSync) W.ftSync(); return true; };
W.dCard = () => { const L=FD.filter(d=>!X.col.some(c=>c.n===d.nom));
  return xcard('Conducteurs de FLEET',xnote('Conducteurs créés dans FLEET et absents du Shop : cochez ceux qui livrent puis importez-les, et attribuez-leur une fonction et une zone habituelle.','i')
    +(L.length?fliTable(['Nom','Matricule','Site','Catégories','Permis valide jusqu’au','Statut FLEET'],L.map(d=>[fliChk(d.nom),'<b>'+esc(d.nom)+'</b>',d.mat,d.site,d.cat,xb(d.exp,dueBg(d.exp)),xb(d.st,stK(d.st))])):'<div class="mini">Tous les conducteurs de FLEET sont dans le Shop.</div>'),'c12',L.length?fliImpBtn('d'):''); };
/* Import des conducteurs cochés : une seule fenêtre, un code consommateur par conducteur, puis retour à la fenêtre fli-sync */
let dLot = [];
xmodal('fli-import-d',L=>({s:'m',t:'Importer '+L.length+' conducteur(s) de FLEET',b:xnote('Les conducteurs seront créés dans Paramétrage › Consommateurs. Attribuez à chacun un code manuel unique.','i')
  +L.map((n,i)=>'<div class="frow fr2" style="margin-top:10px">'+fld('Code consommateur','',{req:1,k:'flicode'+i,ph:'CON-0019'})+fld('Conducteur',esc(n),{ro:1})+'</div>').join(''),f:xpied(1,'dImportSave()',L.length>1?'Importer les conducteurs':'Importer le conducteur')}));
W.dImportSave = () => { const C=[];
 for(const [i,n] of dLot.entries()){ const controle=W.consoCodeControle(v('flicode'+i));
  if(!controle.code) return ko('Code consommateur obligatoire',n);
  if(!controle.format) return ko('Code consommateur invalide',n+' · 20 caractères maximum : lettres, chiffres, point, tiret ou barre oblique.');
  if(controle.doublon||C.includes(controle.code)) return ko('Code consommateur déjà utilisé',n+' · '+controle.code);
  C.push(controle.code); }
 dLot.forEach((n,i)=>{ const d=fdOf(n); if(!d||X.col.some(c=>c.n===n)) return;
  X.col.push({code:C[i],n:n,u:slug(n),f:['Chauffeur'],src:'FLEET'}); fl.cd[n]={permis:d.cat,exp:mmaa(d.exp),ref:'FLT-C-'+d.mat.slice(2)};
  X.dx[n]={mat:d.mat,tel:d.tel,site:d.site,cat:d.cat,exp:d.exp,veh:d.veh,st:d.st};
  vLog('FLEET → SHOP','Conducteurs','Conducteur '+n+' importé'); });
 if(W.ftSync) W.ftSync(); render(); modal('fli-sync','d'); ok(dLot.length+' conducteur(s) importé(s) de FLEET',C.join(', ')+' · attribuez fonction et zone habituelle'); };
/* ── Fenêtre « Synchroniser avec FLEET » (commune aux véhicules et aux conducteurs) ── */
const SYNC = {v:{lib:'véhicules', etat:()=>X.veh.map(vEtat), sync:'vSync()', carte:()=>vCard()},
              d:{lib:'conducteurs', etat:()=>colDrv().map(c=>dEtat(c.n)), sync:'dSync()', carte:()=>dCard()}};
const syncBtn = k => xbtn('Synchroniser avec FLEET',"modal('fli-sync','"+k+"')",'s');
/* Tableau d'import (vCard / dCard) : case à cocher en première colonne, « tout cocher » dans l'en-tête (toutCocher, modals.js)
   et un seul bouton « Importer » en haut de la carte, avec le nombre de lignes cochées */
const fliChk = id => '<input type="checkbox" data-fli="'+esc(id)+'" aria-label="'+esc(id)+'" onchange="fliCompte()">';
const fliTable = (heads,rows) => xtable(['',...heads],rows).replace('<th></th>','<th style="width:34px"><input type="checkbox" aria-label="Tout sélectionner" onchange="toutCocher(this);fliCompte()"></th>');
const fliImpBtn = k => '<span style="margin-left:auto">'+xbtn('Importer (<span data-fli-n>0</span>)',"fliImporter('"+k+"')",'p',1)+'</span>';
const fliCoches = () => [...document.querySelectorAll('#overlay input[data-fli]:checked')].map(c=>c.dataset.fli);
W.fliCompte = () => document.querySelectorAll('#overlay [data-fli-n]').forEach(s=>{ s.textContent=fliCoches().length; });
W.fliImporter = k => { const L=fliCoches();
  if(!L.length) return wa('Aucune ligne cochée','Cochez les '+SYNC[k].lib+' de FLEET à importer.');
  if(k==='d'){ dLot=L; return modal('fli-import-d',L); }
  L.forEach(im=>vImport(im,1)); if(W.ftSync) W.ftSync(); render();
  ok(L.length+' véhicule(s) importé(s) de FLEET',L.join(', ')+' · complétez capacités et zones desservies'); };
/* écran repris dans le menu FLEET (fli.emb) : pas de barre d'actions, le bouton est placé au-dessus de la liste */
const syncEmb = k => fli.emb ? '<div style="display:flex;justify-content:flex-end;margin-bottom:10px">'+syncBtn(k)+'</div>' : '';
xmodal('fli-sync',k=>{ const S=SYNC[k], E=S.etat(), n=E.filter(e=>e==='non').length, m=E.filter(e=>e==='maj').length;
  return {s:'l',t:'Synchroniser les '+S.lib+' avec FLEET',
    b:xnote('<b>Synchroniser</b> publie dans FLEET les '+S.lib+' du Shop qui n’y sont pas et reprend de FLEET '+(k==='v'?'le statut':'les permis')+' de ceux qui sont liés. '
      +'À publier : <b>'+n+'</b> · à resynchroniser : <b>'+m+'</b>.',n+m?'w':'i')
      +'<div style="height:12px"></div>'+S.carte(),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp">'+xbtn('Synchroniser les '+S.lib,S.sync,'p')+'</div>'}; });

/* ══ Circuit de livraison validé → FLEET (comparaison prévu / réel) ══
   Le circuit validé (itinéraire partagé) est envoyé à FLEET avec ses arrêts, sa distance et sa durée prévues ;
   FLEET suit le trajet réel (GPS) et renvoie le réel : l'écart est calculé et affiché dans le Shop comme dans FLEET. */
ft.circ = ft.circ||[];
const hm_ = m => { m=Math.round(m); return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
W.fcEnvoyer = () => { const J=X.ds.jour, rs=X.ds.routes.filter(r=>r.jour===J&&r.statut!=='Brouillon');
  if(!rs.length) return wa('Aucun circuit validé','Planifiez puis partagez (validez) les itinéraires du '+J+' avant de les envoyer à FLEET.');
  let n=0,m=0;
  rs.forEach(r=>{ const st=r.stops.filter(i=>i!=='DEPOT').map(id=>X.ds.cmds.find(c=>c.id===id)).filter(Boolean);
    const o={ref:'CIR-'+r.id,jour:J,ch:r.ch,veh:r.veh,km:Math.round(r.km*10)/10,dur:Math.round(r.retour-r.start),dep:hm_(r.start),
      arrets:st.map(c=>({cl:c.cl,hp:hm_(c.deb),lat:(X.gps[c.cl]||{}).lat,lon:(X.gps[c.cl]||{}).lon})),st:'En attente du réel',reel:null,env:aujourdhui.slice(0,5)+' '+hhmm()};
    const k=ft.circ.findIndex(c=>c.ref===o.ref); if(k>=0){ ft.circ[k]=o; m++; } else { ft.circ.push(o); n++; } });
  vLog('SHOP → FLEET','Circuits de livraison',n+' circuit(s) envoyé(s), '+m+' mis à jour pour le '+J+' (arrêts, distance et durée prévus)');
  render(); ok('Circuits envoyés à FLEET',n+' envoyé(s) · '+m+' mis à jour — FLEET les compare au trajet réel'); };
W.fcReel = ref => { const c=ft.circ.find(x=>x.ref===ref); if(!c) return; const h=hh(ref)%17;
  const km=Math.round(c.km*(1+((h%9)-2)/50)*10)/10, dur=Math.round(c.dur*(1+((h%7)-1)/25)), faits=h%5===0?c.arrets.length-1:c.arrets.length;
  c.reel={km:km,dur:dur,faits:Math.max(0,faits),ret:hm_((+c.dep.slice(0,2))*60+(+c.dep.slice(3))+dur)};
  const ek=(km-c.km)/c.km*100; c.st=(Math.abs(ek)<=5&&faits===c.arrets.length&&dur-c.dur<=15)?'Conforme':'Écart';
  vLog('FLEET → SHOP','Circuits de livraison','Trajet réel de '+c.ch+' reçu : '+km+' km, '+dur+' min, '+c.reel.faits+'/'+c.arrets.length+' arrêt(s)'); render();
  (c.st==='Conforme'?ok:wa)('Trajet réel reçu de FLEET',c.ch+' · '+(c.st==='Conforme'?'conforme au circuit validé':'écart avec le circuit validé')); };
const sgn = v => (v>0?'+':'')+String(Math.round(v*10)/10).replace('.',',');
W.fcTable = () => !ft.circ.length?xnote('Aucun circuit reçu. Dans Logistique › Commandes et livraisons › Planifier et optimiser, partagez les itinéraires puis cliquez sur « Envoyer à FLEET ».','i')
  :xtable(['Circuit','Conducteur','Véhicule','Jour','>Arrêts prévus','>Km prévus','>Durée prévue','>Arrêts réalisés','>Km réels','>Durée réelle','>Écart km','>Écart durée','Statut',''],ft.circ.map(c=>{ const r=c.reel;
    return ['<b>'+esc(c.ref)+'</b>',esc(c.ch),esc(c.veh),c.jour,c.arrets.length,FQ(c.km),c.dur+' min',r?r.faits:'—',r?FQ(r.km):'—',r?r.dur+' min':'—',r?sgn((r.km-c.km)/c.km*100)+' %':'—',r?sgn(r.dur-c.dur)+' min':'—',
      xb(c.st,c.st==='Conforme'?'o':c.st==='Écart'?'w':'i'),r?'':xbtn('Recevoir le trajet réel',"fcReel('"+c.ref+"')",'s',1)]; }),
    '<span>Prévu = circuit validé dans le Shop · réel = trajet GPS suivi dans FLEET</span>');
W.fcCard = () => '<div style="height:16px"></div>'+xcard('Circuits envoyés à FLEET (prévu / réel)',fcTable(),'c12');
{ const D0=SCR['/logistique/dispatch']; if(D0){ const o=D0.r; D0.r=function(){ const h=o.apply(this,arguments); return xt('dsm')===1?h+fcCard():h; }; } }

/* ── Menu FLEET : les onglets Véhicules et Conducteurs reprennent les écrans du menu principal ──
   (mêmes fiches, mêmes filtres, mêmes actions) ; les contrôles propres à FLEET restent dessous. */
{
  const F0=SCR['/logistique/fleet']; if(!F0) return; const orig=F0.r;
  const LB8=['Véhicules','Conducteurs','Demandes de vente','Expéditions','Carburant et pièces','Achats et factures','Zones GPS','Échanges'], LB=LB8.concat(['Circuits (prévu / réel)']);
  F0.r=function(){
    const i=xt('fl'), t8=xtabs('fl',LB8), tN=xtabs('fl',LB);
    if(i===8) return tN+'<div style="height:12px"></div>'+xnote('Circuits de livraison validés dans le Shop et envoyés à FLEET ; FLEET suit le trajet réel et le compare au circuit prévu.','i')+fcTable();
    let h=orig(); if(h.indexOf(t8)===0) h=tN+h.slice(t8.length); if(i>1&&i!==6) return h;
    const tabs=tN, ctl=h.indexOf(tabs)===0?h.slice(tabs.length):h;
    fli.emb=true; let m=''; try{ m=SCR[i===0?'/logistique/vehicules':i===1?'/logistique/conducteurs':'/logistique/zones'].r(); }finally{ fli.emb=false; }
    return tabs+m+'<div style="height:16px"></div>'+xcard(i===0?'Contrôles FLEET avant dispatch':i===1?'Permis et aptitude (FLEET)':'Géorepères et plages horaires FLEET',ctl,'c12');
  };
}
})();

/* ══ PILOTAGE : revue des états — doublons supprimés, regroupement par type d'indicateurs ══
   - « Ventes et marges », « Stocks et valorisation », « Créances et encaissements » et « Comparaison des sites »
     (écrans vides du patron) sont remplacés par les tableaux de bord détaillés ; leurs liens restent valables.
   - « Représentants » et « Retours » : un seul écran à deux onglets (le graphique « retours par représentant » n'existe plus qu'une fois).
   - « Encaissement et créances » et « Encaissements par canal » : un seul écran à deux onglets.
   - « Ventes par dépôt », « CA par délai de paiement » et « CA et encaissement par client » ne sont plus répétés dans « Ventes et rentabilité ».
   - « Stocks dormants » (Classements) fait doublon avec « Stock mort » des états de stock : onglet retiré. */
(function(){
  const fusion = (route,t,bc,key,onglets,alias) => {
    const R=onglets.map(o=>SCR[o[1]]._r0||SCR[o[1]].r);   /* rendu sans la barre d'onglets Pilotage (ajoutée une seule fois à l'écran fusionné) */
    xscr(route,t,bc,'RAPPORTS_CONSULTATION',()=>{ const i=xt(key)||0; return xtabs(key,onglets.map(o=>o[0]))+R[i](); },{sub:onglets.map(o=>o[0]).join(' · ')});
    (alias||[]).forEach(a=>{ SCR[a]=SCR[route]; });
  };
  fusion('/pilotage/tb/representants','Représentants et retours',['Pilotage','Représentants et retours'],'rr',
    [['Performance des représentants','/pilotage/tb/representants'],['Retours et avoirs','/pilotage/tb/retours']],['/pilotage/tb/retours']);
  fusion('/pilotage/tb/encaissement','Encaissements et créances',['Pilotage','Encaissements et créances'],'ec',
    [['Créances et délais de paiement','/pilotage/tb/encaissement'],['Encaissements par canal','/pilotage/canaux']],['/pilotage/canaux','/pilotage/creances']);
  SCR['/pilotage/ventes']=SCR['/pilotage/tb/ventes']; SCR['/pilotage/stocks']=SCR['/pilotage/tb/stocks']; SCR['/pilotage/sites']=SCR['/pilotage/tb/groupes'];
  /* Le menu latéral ne garde que les regroupements ; les états s'affichent en onglets (comme l'entrepôt WMS). */
  const GR=[
   ['Vue d’ensemble',[['Synthèse d’activité','/pilotage'],['Tableaux par thème','/pilotage/tableaux']]],
   ['Ventes et commercial',[['Ventes et rentabilité','/pilotage/tb/ventes',['/pilotage/ventes']],['Évolution du CA','/pilotage/tb/evolution'],['Ventes par groupe et dépôt','/pilotage/tb/groupes',['/pilotage/sites']],['Représentants et retours','/pilotage/tb/representants',['/pilotage/tb/retours']],['Classements','/pilotage/classements']]],
   ['Stocks et logistique',[['Stocks et rotation','/pilotage/tb/stocks',['/pilotage/stocks']],['Logistique et livraisons','/pilotage/tb/logistique']]],
   ['Trésorerie et recouvrement',[['Encaissements et créances','/pilotage/tb/encaissement',['/pilotage/creances','/pilotage/canaux']]]],
   ['Équipe, outils et rapports',[['Tâches de l’équipe','/pilotage/taches-equipe'],['Affectation par listing','/pilotage/affectations'],['Récupération OCR','/pilotage/ocr'],['Bibliothèque de rapports','/pilotage/rapports']]]];
  const gDe={}; GR.forEach((g,i)=>g[1].forEach((p,j)=>{ gDe[p[1]]=[i,j]; (p[2]||[]).forEach(x=>gDe[x]=[i,j]); }));
  const barrePil = () => { const c=gDe[key()]; if(!c||GR[c[0]][1].length<2) return '';
    return '<div style="border:1px solid var(--line);border-radius:10px;margin-bottom:14px;background:var(--surface)"><div style="display:flex;gap:6px;flex-wrap:wrap;padding:8px 10px">'
     +GR[c[0]][1].map((p,j)=>'<a href="javascript:void 0" onclick="go(\''+p[1]+'\')" style="text-decoration:none;padding:4px 11px;border-radius:14px;font-size:12.5px;'+(j===c[1]?'background:var(--accent);color:var(--accent-ink,#fff)':'background:var(--surface-3);color:var(--ink)')+'">'+esc(p[0])+'</a>').join('')+'</div></div>'; };
  Object.keys(gDe).forEach(r=>{ if(SCR[r]) SCR[r].bc=['Pilotage',GR[gDe[r][0]][0]]; });
  /* une seule barre d'onglets par écran : les écrans qui l'ont déjà (ext-pilotage.js) ne sont pas enveloppés une seconde fois */
  new Set(Object.keys(gDe).map(r=>SCR[r]).filter(Boolean)).forEach(sc=>{ if(sc._barrePil) return; const o=sc.r; sc.r=function(){ return barrePil()+o.apply(this,arguments); }; sc._barrePil=1; });
  const n=NAV.find(x=>x.id==='pilotage');
  n.sub=GR.map(g=>[g[0],g[1][0][1],g[1].reduce((a,p)=>a.concat(p[1],p[2]||[]),[])]);
  n.r='/pilotage';
})();
