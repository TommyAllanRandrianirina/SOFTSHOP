/* ══════════════════════════════════════════════════════════════════
   EXTENSIONS — PARAMÉTRAGE ET OUTILS (§1.2 à 1.4, 3.3, 7, 8, 9)
   ══════════════════════════════════════════════════════════════════ */

/* ═══ 1.2 Libellés multilingues (FR, MG, EN) ═══ */
X.lbl = [
  {r:'ART-00412',fr:'Riz Makalioka 25 kg',mg:'Vary Makalioka 25 kg',en:'Makalioka rice 25 kg'},
  {r:'ART-00087',fr:'Huile Soavita 5 L',mg:'Menaka Soavita 5 L',en:'Soavita oil 5 L'},
  {r:'ART-00551',fr:'Sucre roux 1 kg',mg:'Siramamy mena 1 kg',en:''},
  {r:'ART-00920',fr:'Café Dzama 500 g',mg:'',en:'Dzama coffee 500 g'},
  {r:'ART-01455',fr:'Eau Cristalline 1,5 L',mg:'Rano Cristalline 1,5 L',en:'Cristalline water 1.5 L'}
];
X.docLbl = {'Devis':{fr:'Devis',mg:'Tolotra vidiny',en:'Quotation'},'Bon de livraison':{fr:'Bon de livraison',mg:'Taratasy fandefasana',en:'Delivery note'},'Facture':{fr:'Facture',mg:'Faktiora',en:'Invoice'}};
X.langU = 'FR';
const libelleArt = (l,lg) => l[lg.toLowerCase()] || l.fr;
xscr('/parametrage/langues','Libellés multilingues',['Paramétrage','Libellés multilingues'],'REFERENTIEL_GESTION',()=>{
  const lg=X.langU, manque=X.lbl.reduce((a,l)=>a+(!l.mg)+(!l.en),0);
  return xnote('Chaque article, famille, document et libellé d\'écran peut avoir une traduction par langue. La langue est définie <b>par utilisateur</b> et <b>par client</b> ; les documents imprimés sont générés dans la langue du client. Si une traduction manque, le <b>libellé par défaut (FR)</b> s\'affiche.','i')
   +'<div class="filters"><div class="f" style="flex-direction:row;align-items:center;gap:8px"><label>Langue de l\'utilisateur ('+esc(ROLES[S.role].u)+')</label>'+xsel(['FR','MG','EN'],lg,'X.langU=this.value;render()','80px')+'</div>'+(manque?xb(manque+' traduction(s) manquante(s)','w'):'')+'</div>'
   +xtable(['Référence','Libellé par défaut (FR)','Malagasy (MG)','Anglais (EN)','Affiché en '+lg],X.lbl.map((l,i)=>['<span class="mini">'+l.r+'</span>','<b>'+esc(l.fr)+'</b>',
      '<input style="width:190px" value="'+esc(l.mg)+'" placeholder="— traduction manquante" onchange="X.lbl['+i+'].mg=this.value;render()">',
      '<input style="width:190px" value="'+esc(l.en)+'" placeholder="— traduction manquante" onchange="X.lbl['+i+'].en=this.value;render()">',
      (l[lg.toLowerCase()]?esc(l[lg.toLowerCase()]):'<span style="color:var(--warn)">'+esc(l.fr)+' <span class="mini">(défaut)</span></span>')]))
   +'<div style="height:16px"></div>'+xcard('Documents imprimés dans la langue du client',xtable(['Document','FR','MG','EN'],Object.keys(X.docLbl).map(d=>[d,X.docLbl[d].fr,X.docLbl[d].mg,X.docLbl[d].en]),
     '<span>Client EPICERIE MAHAMASINA (langue MG) → les devis, BL et factures sont imprimés en malagasy</span>'),'c12');
},{sub:'Traductions par langue (FR, MG, EN) des articles, familles, documents et libellés d\'écran'});

/* ═══ 1.3 Codes-barres prix / poids (cas charcuterie) ═══ */
X.cb = {fmt:{pref:'21',nCode:5,nVal:5,dec:3}, art:[{code:'00101',d:'Jambon cuit (au kg)',pu:42000,type:'poids'},{code:'00102',d:'Saucisson sec (au kg)',pu:65000,type:'poids'},{code:'00201',d:'Terrine maison (prix imprimé)',pu:0,type:'prix'}], scan:'2100101012508'};
function ean13Cle(d12){ let s=0; for(let i=0;i<12;i++) s+=(+d12[i])*(i%2?3:1); return (10-s%10)%10; }
function fabriquerEan(code,val){ const f=X.cb.fmt, base=f.pref+code+String(val).padStart(f.nVal,'0'); return base+ean13Cle(base); }
function analyserEan(s){
  const f=X.cb.fmt; s=String(s).replace(/\s/g,'');
  if(!/^\d{13}$/.test(s)) return {ko:'Le code doit comporter 13 chiffres'};
  if(ean13Cle(s.slice(0,12))!==+s[12]) return {ko:'Clé de contrôle invalide (attendue : '+ean13Cle(s.slice(0,12))+')'};
  if(s.slice(0,f.pref.length)!==f.pref) return {ko:'Préfixe '+s.slice(0,f.pref.length)+' ≠ préfixe prix/poids '+f.pref+' : code-barres article standard'};
  const code=s.slice(f.pref.length,f.pref.length+f.nCode), val=+s.slice(f.pref.length+f.nCode,f.pref.length+f.nCode+f.nVal), a=X.cb.art.find(x=>x.code===code);
  if(!a) return {ko:'Code article '+code+' inconnu'};
  if(a.type==='poids'){ const q=val/Math.pow(10,f.dec); return {a:a,code:code,val:val,q:q,m:Math.round(q*a.pu),txt:'Poids '+FQ(q)+' kg'}; }
  return {a:a,code:code,val:val,q:1,m:val,txt:'Montant encodé '+F(val)+' Ar'};
}
xscr('/parametrage/codes-barres','Codes-barres prix / poids',['Paramétrage','Codes-barres prix/poids'],'REFERENTIEL_GESTION',()=>{
  const f=X.cb.fmt, r=analyserEan(X.cb.scan);
  return xgrid(
   xcard('Format de lecture (type EAN-13)','<div class="frow fr4" style="grid-template-columns:repeat(4,1fr)">'+fld('Préfixe',f.pref,{on:'X.cb.fmt.pref=this.value'})+fld('Chiffres du code article',f.nCode,{num:1,on:'X.cb.fmt.nCode=xnum(this.value)'})+fld('Chiffres du poids',f.nVal,{num:1,on:'X.cb.fmt.nVal=xnum(this.value)'})+fld('Décimales du poids',f.dec,{num:1,on:'X.cb.fmt.dec=xnum(this.value)'})+'</div>'
     +'<div class="mini">Structure : [préfixe '+f.pref.length+'] [code article '+f.nCode+'] [poids ou prix '+f.nVal+'] [clé 1] = '+(f.pref.length+f.nCode+f.nVal+1)+' chiffres (13 attendus)</div>'
     +'<div style="height:12px"></div>'+xtable(['Code article','Désignation','Type','>Prix au kg'],X.cb.art.map(a=>['<span class="mono">'+a.code+'</span>',esc(a.d),xb(a.type==='poids'?'Au poids':'Au prix','i'),a.pu?F(a.pu):'—']),'<span>Chaque article a un format de lecture paramétrable, avec ou sans décimales</span>'),'c6')
   +xcard('Simulateur de scan en caisse','<div class="f"><label>Code-barres scanné</label><input class="num" style="font-size:16px;letter-spacing:.08em" value="'+esc(X.cb.scan)+'" oninput="X.cb.scan=this.value;majScanCb()" id="cb-in"></div>'
     +'<div id="cb-res" style="margin-top:10px">'+resScan(r)+'</div>'
     +'<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><span class="mini" style="align-self:center">Exemples :</span>'
     +[[ '00101',1250],['00102',840],['00201',18500]].map(e=>'<button class="b b-s b-sm" onclick="X.cb.scan=fabriquerEan(\''+e[0]+'\','+e[1]+');render()">'+fabriquerEan(e[0],e[1])+'</button>').join('')+'</div>','c6'));
},{sub:'Lecture d\'un code-barres EAN-13 portant préfixe, code article, puis poids ou prix encodé'});
function resScan(r){ return r.ko ? '<div class="note note-d" style="margin:0"><div>'+esc(r.ko)+'</div></div>'
  : '<div class="tot" style="border:1px solid var(--line);border-radius:var(--r-lg)"><div class="tr"><span>Article extrait</span><b>'+esc(r.a.d)+'</b></div><div class="tr"><span>Valeur lue</span><b>'+r.txt+'</b></div>'
    +'<div class="tr big"><span>Montant à encaisser</span><b>'+F(r.m)+' Ar</b></div></div>'; }
function majScanCb(){ const e=document.getElementById('cb-res'); if(e) e.innerHTML=resScan(analyserEan(X.cb.scan)); }

/* ═══ 1.4 QR codes ═══ */
X.qr = {type:'Article', id:'ART-00412'};
const QR_OBJ = {'Article':['ART-00412','ART-00087','ART-01455'],'Emplacement':['DEP-VENTE/A-01-1','DEP-RESERVE/R-01-1'],'Document (BL, facture)':['BLV-2026-000318','FV-2026-000142'],'Transfert':['TR-2026-0021','TR-2026-0022']};
const QR_USAGE = {'Article':'Ouvre la fiche article · inventaire par scan','Emplacement':'Inventaire et mouvement par emplacement','Document (BL, facture)':'Valide une réception, une livraison ou un départ camion','Transfert':'Valide la réception d\'un transfert'};
function qrSvg(txt){
  let h=2166136261; for(let i=0;i<txt.length;i++){ h^=txt.charCodeAt(i); h=Math.imul(h,16777619); }
  const n=25, c=6; let o='<svg viewBox="0 0 '+(n*c)+' '+(n*c)+'" width="190" height="190" style="background:#fff;border:6px solid #fff;border-radius:6px"><rect width="100%" height="100%" fill="#fff"/>';
  const finder=(x,y)=>{ o+='<rect x="'+x*c+'" y="'+y*c+'" width="'+7*c+'" height="'+7*c+'" fill="#18244F"/><rect x="'+(x+1)*c+'" y="'+(y+1)*c+'" width="'+5*c+'" height="'+5*c+'" fill="#fff"/><rect x="'+(x+2)*c+'" y="'+(y+2)*c+'" width="'+3*c+'" height="'+3*c+'" fill="#18244F"/>'; };
  const dansFinder=(i,j)=>(i<8&&j<8)||(i>n-9&&j<8)||(i<8&&j>n-9);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ if(dansFinder(i,j)) continue; h=Math.imul(h^(i*31+j*17),2246822519)>>>0; if(h%100<46) o+='<rect x="'+i*c+'" y="'+j*c+'" width="'+c+'" height="'+c+'" fill="#18244F"/>'; }
  finder(0,0); finder(n-7,0); finder(0,n-7); return o+'</svg>';
}
xscr('/parametrage/qr-codes','QR codes',['Paramétrage','QR codes'],'STOCK_CONSULTATION',()=>{
  const Q=X.qr, payload='softshop://'+Q.type.split(' ')[0].toLowerCase()+'/'+Q.id;
  return xgrid(
   xcard('Génération','<div class="frow fr2"><div class="f"><label>Objet</label>'+xsel(Object.keys(QR_OBJ),Q.type,'X.qr.type=this.value;X.qr.id=QR_OBJ[this.value][0];render()')+'</div>'
     +'<div class="f"><label>Identifiant</label>'+xsel(QR_OBJ[Q.type],Q.id,'X.qr.id=this.value;render()')+'</div></div>'
     +'<div style="display:flex;gap:18px;align-items:center;margin-top:12px;flex-wrap:wrap">'+qrSvg(payload)+'<div><div class="mini">Contenu encodé</div><div class="mono" style="font-size:12.5px;margin:4px 0 10px">'+esc(payload)+'</div>'
     +'<div style="color:var(--ink-2);font-size:12.5px;max-width:30ch">'+esc(QR_USAGE[Q.type])+'</div><div style="margin-top:10px;display:flex;gap:6px">'+xbtn('Imprimer l\'étiquette',"toast('Étiquette QR','Envoyée à l\\'imprimante (modèle « étiquette »)')",'p',1)+'</div></div></div>'
     +'<div class="mini" style="margin-top:8px">Aperçu illustratif du motif — l\'encodage QR réel est produit par le module d\'impression.</div>','c6')
   +xcard('Scan depuis un smartphone ou un lecteur','<ul style="margin:0 0 12px;padding-left:18px;line-height:1.8"><li>Ouvrir la fiche (article, emplacement, document)</li><li>Valider une réception, une livraison ou un départ camion</li><li>Réaliser un inventaire par scan</li></ul>'
     +xbtn('Simuler un scan',"simulerScanQr()",'p')+'<div id="qr-res" style="margin-top:12px"></div>','c6'));
},{sub:'QR code pour un article, un emplacement, un document ou un transfert'});
function simulerScanQr(){ const Q=X.qr, e=document.getElementById('qr-res'); const act={'Article':'Fiche article ouverte · stock '+FQ((artDe(Q.id).q||0))+' · prix '+F(artDe(Q.id).pv)+' Ar','Emplacement':'Emplacement '+Q.id+' · inventaire ouvert','Document (BL, facture)':'Document '+Q.id+' · réception / livraison à valider','Transfert':'Transfert '+Q.id+' · réception à valider'}[Q.type];
  e.innerHTML=xnote('<b>QR lu</b> · '+esc(act),'o'); }

/* ═══ 3.3 Droits par dépôt ═══ */
const DROITS = ['Consultation','Entrée','Sortie','Transfert','Inventaire','Validation'];
const USERS_DR = ['Lova Andry','Naina Rabe','Tiana Randria','Hery Rakoto'];
X.dr = {}; X.drSel = {u:'Lova Andry', doc:'Tous les documents'};
(function(){ const d={}; USERS_DR.forEach(u=>{ d[u]={}; DB.depots.forEach(p=>{ d[u][p.c]=[]; }); });
  d['Lova Andry']['DEP-VENTE']=DROITS.slice(); d['Lova Andry']['DEP-RESERVE']=DROITS.slice(); d['Lova Andry']['DEP-QUAR']=['Consultation','Inventaire'];
  d['Naina Rabe']['DEP-RESERVE']=['Consultation','Entrée']; d['Tiana Randria']['DEP-VENTE']=['Consultation','Sortie'];
  d['Hery Rakoto']['DEP-VENTE']=['Consultation','Sortie']; X.dr=d; })();
xscr('/parametrage/droits-depots','Droits par dépôt',['Paramétrage','Droits par dépôt'],'ADMIN_UTILISATEURS',()=>{
  const u=X.drSel.u, visibles=DB.depots.filter(p=>X.dr[u][p.c].length);
  return xnote('Les droits sont définis <b>par utilisateur, par dépôt et par type de document</b>. Un utilisateur ne voit et ne manipule que les dépôts qui lui sont autorisés.','i')
   +'<div class="filters"><div class="f" style="flex-direction:row;align-items:center;gap:8px"><label>Utilisateur</label>'+xsel(USERS_DR,u,'X.drSel.u=this.value;render()','180px')+'<label>Document</label>'+xsel(['Tous les documents','Bon de transfert','Bon de livraison','Inventaire','Entrée / sortie'],X.drSel.doc,'X.drSel.doc=this.value;render()','200px')+'</div></div>'
   +xtable(['Dépôt'].concat(DROITS),DB.depots.map(p=>['<b>'+p.c+'</b> <span class="mini">'+esc(p.n)+'</span>'].concat(DROITS.map(d=>'<input type="checkbox" '+(X.dr[u][p.c].includes(d)?'checked':'')+' onchange="basculerDroit(\''+u+'\',\''+p.c+'\',\''+d+'\')">'))),
     '<span>'+esc(u)+' voit '+visibles.length+' dépôt(s) sur '+DB.depots.length+' : '+(visibles.map(p=>p.c).join(', ')||'aucun')+'</span>');
},{sub:'Consultation, entrée, sortie, transfert, inventaire, validation'});
function basculerDroit(u,p,d){ const a=X.dr[u][p], i=a.indexOf(d); if(i<0){ a.push(d); if(d!=='Consultation'&&!a.includes('Consultation')) a.unshift('Consultation'); } else a.splice(i,1); render(); }

/* ═══ 7. Alertes et notifications ═══ */
X.notif = [
  ['Réappro (automate)','Envoi de la proposition de réappro','Responsable dépôt',true,true,'Quotidienne 06:00'],
  ['Stock minimum','Stock inférieur au seuil','Responsable dépôt, Acheteur',true,true,'Immédiate'],
  ['Date de péremption proche','Lot dont la date est inférieure au délai paramétré (15 j)','Responsable dépôt',true,true,'Quotidienne 07:00'],
  ['Article périmé','Date dépassée (blocage de la vente possible)','Responsable dépôt, Gérant',true,true,'Immédiate'],
  ['Échéance échue','Échéance client ou fournisseur non réglée','Comptable, Recouvreur',true,false,'Quotidienne 08:00'],
  ['Logistique : article livré','Livraison validée','Commercial',false,true,'Immédiate'],
  ['Logistique : anomalie','Écart ou incident de livraison','Gérant, Responsable dépôt',true,true,'Immédiate']
];
xscr('/parametrage/notifications','Alertes et notifications',['Paramétrage','Alertes'],'REFERENTIEL_GESTION',()=>
  xnote('Canaux : <b>e-mail</b> et <b>notification dans l\'application</b>. Les règles (seuils, destinataires, fréquence) sont paramétrables.','i')
  +xtable(['Alerte','Déclencheur','Destinataires','E-mail','Application','Fréquence',''],X.notif.map((n,i)=>['<b>'+esc(n[0])+'</b>',esc(n[1]),'<input style="width:170px" value="'+esc(n[2])+'" onchange="X.notif['+i+'][2]=this.value">',
    '<input type="checkbox" '+(n[3]?'checked':'')+' onchange="X.notif['+i+'][3]=this.checked">','<input type="checkbox" '+(n[4]?'checked':'')+' onchange="X.notif['+i+'][4]=this.checked">',
    xsel(['Immédiate','Quotidienne 06:00','Quotidienne 07:00','Quotidienne 08:00','Hebdomadaire'],n[5],'X.notif['+i+'][5]=this.value','150px'),
    '<button class="b b-s b-sm" onclick="toast(\'Alerte de test\',\''+esc(n[0]).replace(/'/g,'\\\'')+' · envoyée à \'+X.notif['+i+'][2])">Tester</button>']),'<span>'+X.notif.filter(n=>n[3]||n[4]).length+' alertes actives</span>'),
  {sub:'Règles d\'alerte : réappro, stock minimum, péremption, échéances, logistique'});

/* ═══ 8.1 Modèles dynamiques de mise en page ═══ */
X.modl = {type:'Facture', langue:'FR', blocs:{entete:['Logo','N° de pièce','Date','Client'], corps:['Tableau des lignes'], pied:['Total TTC','Mentions légales']}, palette:['Logo','N° de pièce','Date','Client','Adresse de livraison','Tableau des lignes','Total HT','Total TTC','Mentions légales','QR code','Code-barres','Signature']};
X.affect = {'Devis':'Modèle Devis 2026','Bon de livraison':'Modèle BL avec QR','Facture':'Modèle Facture standard','Étiquette':'Étiquette gondole','Ticket':'Ticket 80 mm'};
xscr('/parametrage/modeles','Modèles de mise en page',['Paramétrage','Modèles de mise en page'],'REFERENTIEL_GESTION',()=>{
  const M=X.modl;
  const zone=(k,t)=>'<div ondragover="event.preventDefault()" ondrop="deposerChamp(event,\''+k+'\')" style="border:1.5px dashed var(--line-2);border-radius:var(--r);padding:10px;margin-bottom:10px;min-height:54px"><div class="mini" style="margin-bottom:6px">'+t+'</div>'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap">'+(M.blocs[k].map((c,i)=>'<span class="fchip on" style="cursor:default">'+esc(c)+' <span class="x" style="cursor:pointer" onclick="retirerChamp(\''+k+'\','+i+')">×</span></span>').join('')||'<span class="mini">Déposez des champs ici</span>')+'</div></div>';
  return xgrid(
   xcard('Éditeur','<div class="frow fr2"><div class="f"><label>Type de document</label>'+xsel(Object.keys(X.affect),M.type,'X.modl.type=this.value;render()')+'</div><div class="f"><label>Langue</label>'+xsel(['FR','MG','EN'],M.langue,'X.modl.langue=this.value;render()')+'</div></div>'
     +'<div class="mini" style="margin:10px 0 6px">Glissez un champ vers une zone (ou cliquez pour l\'ajouter à l\'en-tête)</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">'
     +M.palette.map(c=>'<span class="fchip" draggable="true" ondragstart="event.dataTransfer.setData(\'text/plain\',\''+c+'\')" onclick="ajouterChamp(\'entete\',\''+c+'\')">'+esc(c)+'</span>').join('')+'</div>'
     +zone('entete','En-tête')+zone('corps','Corps')+zone('pied','Pied de page')
     +'<div style="display:flex;gap:8px">'+xbtn('Enregistrer le modèle',"toast('Modèle enregistré','Affecté au type « '+X.modl.type+' » en langue '+X.modl.langue)",'p')+'</div>','c8')
   +xcard('Aperçu','<div style="background:#fff;color:#0B1332;border:1px solid var(--line);border-radius:6px;padding:16px;font-size:11px;min-height:300px">'
     +'<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;border-bottom:2px solid #2E427B;padding-bottom:8px;margin-bottom:10px">'+M.blocs.entete.map(c=>'<b>'+apercuChamp(c,M)+'</b>').join('')+'</div>'
     +'<div>'+M.blocs.corps.map(c=>c==='Tableau des lignes'?'<table style="width:100%;font-size:10px"><thead><tr><th>Article</th><th>Qté</th><th>PU</th><th>Total</th></tr></thead><tbody><tr><td>Riz Makalioka 25 kg</td><td>10</td><td>118 000</td><td>1 180 000</td></tr></tbody></table>':apercuChamp(c,M)).join('<br>')+'</div>'
     +'<div style="border-top:1px solid #ccc;margin-top:12px;padding-top:8px">'+M.blocs.pied.map(c=>apercuChamp(c,M)).join(' · ')+'</div></div>','c4')
   +xcard('Affectation par type de document et par langue',xtable(['Type de document','Modèle affecté','FR','MG','EN'],Object.keys(X.affect).map(k=>[k,'<b>'+esc(X.affect[k])+'</b>','✔','✔',k==='Facture'?'—':'✔'])),'c12'));
},{sub:'Éditeur par glisser-déposer : devis, BL, facture, étiquette, ticket'});
function apercuChamp(c,M){ const m={'Logo':'[LOGO]','N° de pièce':M.type+' N° 000142','Date':'12/08/2026','Client':'BOUTIQUE TANA CENTRE','Adresse de livraison':'Lot IVT 12, Analakely','Total HT':'Total HT 1 377 500','Total TTC':'Total TTC 1 653 000 Ar','Mentions légales':'Document établi par SOFTMARKET SARL','QR code':'[QR]','Code-barres':'|||| ||| ||||','Signature':'Signature : ________'}; return esc(m[c]||c); }
function ajouterChamp(k,c){ if(!X.modl.blocs[k].includes(c)){ X.modl.blocs[k].push(c); render(); } }
function retirerChamp(k,i){ X.modl.blocs[k].splice(i,1); render(); }
function deposerChamp(e,k){ e.preventDefault(); const c=e.dataTransfer.getData('text/plain'); if(c) ajouterChamp(k,c); }

/* ═══ 8.2 Traçabilité Mobile Money / Banking ═══
   Écran, données (X.mm) et fenêtre de saisie déplacés dans ext-reglements.js : menu Règlements › Mobile Money.
   Le lien est retiré de Paramétrage ; l'ancienne route /parametrage/mobile-money reste valide (alias). */
(function(){ const R='/parametrage/mobile-money';
  if(typeof PARAM_GROUPES!=='undefined') PARAM_GROUPES.forEach(g=>{ const i=g[1].indexOf(R); if(i>=0) g[1].splice(i,1); });
  const p=NAV.find(n=>n.id==='param'); if(p) p.sub=p.sub.filter(s=>s[1]!==R); })();

/* ═══ 9. Consultation des documents depuis l'historique du cycle de vie ═══ */
(function(){
  const base = SCR['/document']; if(!base) return;
  const rOrig = base.r;
  base.r = function(){
    const d = docCourant();
    const chaine = DB.docs.concat(DB.achats).filter(x=>x.tc&&x.tc===d.tc).sort((a,b)=>jjmmaa(a.d)-jjmmaa(b.d));
    const evts = chaine.map(x=>({n:x.n,l:x.tyl,d:x.d,e:x.el,cur:x.n===d.n}));
    const blk = '<div class="card c12" style="margin-top:16px"><div class="ch"><h3>Historique du cycle de vie</h3><span class="mini">cliquez sur un document pour l\'ouvrir</span></div>'
      +'<div style="display:flex;gap:10px;flex-wrap:wrap">'+evts.map(e=>'<button class="b '+(e.cur?'b-p':'b-s')+'" '+(e.cur?'disabled':'onclick="go(\'/document/'+e.n+'\')"')+'><span class="mono">'+e.n+'</span> <span class="mini">'+esc(e.l)+' · '+e.d+' · '+esc(e.e)+'</span></button>').join('')
      +(evts.length?'':'<span class="mini">Aucun document lié</span>')+'</div></div>';
    return rOrig.call(this) + blk;
  };
})();

/* ═══ Paramétrage des modes de paiement (alimente la caisse et l'encaissement) ═══
   Types proposés à la création : Espèces, Chèque, Carte bancaire, Mobile money.
   Virement et Crédit sont des modes système (non créables, non supprimables). */
/* cpt / jnl : compte général et journal de comptabilisation, repris par défaut dans la saisie des règlements */
X.pm = [
  {code:'ESP',lib:'Espèces',type:'Espèces',ref:'Aucune',ops:[],caisse:true,actif:true,sys:false,cpt:'531000',jnl:'CAI'},
  {code:'MM',lib:'Mobile money',type:'Mobile money',ref:'Obligatoire',ops:['MVola','Orange Money','Airtel Money'],caisse:true,actif:true,sys:false,cpt:'512100',jnl:'BNI'},
  {code:'CB',lib:'Carte bancaire',type:'Carte bancaire',ref:'Facultative',ops:[],caisse:true,actif:true,sys:false,cpt:'512100',jnl:'BNI'},
  {code:'CHQ',lib:'Chèque',type:'Chèque',ref:'Obligatoire',ops:[],caisse:true,actif:true,sys:false,cpt:'512100',jnl:'BNI'},
  {code:'VIR',lib:'Virement',type:'Virement',ref:'Facultative',ops:[],caisse:true,actif:true,sys:true,cpt:'512100',jnl:'BNI'},
  {code:'CRE',lib:'À crédit',type:'Crédit',ref:'Aucune',ops:[],caisse:true,actif:true,sys:true,cpt:'',jnl:''},
  /* Modes système rattachés aux fonctionnalités Ventes › Fidélisation › Bons d'achat et Ventes › Fidélisation › Fidélité client (lien) :
     le règlement se fait par numéro de bon ou par points, en caisse et sur les documents de vente */
  {code:'BA',lib:'Bon d\'achat',type:'Bon d\'achat',ref:'Aucune',ops:[],caisse:true,actif:true,sys:true,cpt:'419800',jnl:'OD',lien:'bon'},
  {code:'PF',lib:'Points de fidélité',type:'Points de fidélité',ref:'Aucune',ops:[],caisse:true,actif:true,sys:true,cpt:'709700',jnl:'OD',lien:'pts'}];
/* Comptes de comptabilisation des bons d'achat et des points (plan comptable) */
if(X.pc && Array.isArray(X.pc.rows)){ const rows=X.pc.rows, niv=c=>{ const r=rows.find(x=>x.code.length===c.length); return r?r.niv:4; };
  [['419','Clients · avances et bons émis',{}],['419800','Clients · bons d\'achat émis',{mvt:true}],['709','Rabais, remises et ristournes accordés',{}],['709700','RRR accordés · fidélité (points)',{mvt:true}]]
    .forEach(([c,lib,e])=>{ if(rows.some(r=>r.code===c)) return;
      const o=Object.assign({code:c,lib:lib,niv:niv(c),actif:true,an:0,mvt:false,tiers:false,imm:false,let_:false,sa:false,ax:[]},e);
      const at=rows.findIndex(r=>r.code>c);   /* ordre du plan comptable */ rows.splice(at<0?rows.length:at,0,o); }); }
/* Comptes et journaux proposés pour un mode rattaché (bon / points) : comptes de détail de tiers, charges et produits, tous les journaux actifs */
window.PM_CPTS_LIEN = () => ((X.pc && X.pc.rows) || []).filter(r=>r.code.length>=6 && r.actif!==false && /^[4-7]/.test(r.code)).map(r=>({code:r.code, lib:r.lib}));
window.PM_JNLS_TOUS = () => ((X.cj && X.cj.rows) || []).filter(j=>j.st==='Actif').map(j=>({code:j.code, lib:j.nom, cpt:j.cpt}));
/* Mode rattaché actif (et, si caisse, ouvert au point de vente) : lien 'bon' ou 'pts' */
window.PM_LIEN_ACTIF = (lien, caisse) => (X.pm||[]).some(m=>m.lien===lien && m.actif && (!caisse || m.caisse));
/* Comptes généraux de trésorerie (classe 5, comptes de détail) et journaux de trésorerie actifs (Comptabilité) */
window.PM_CPTS = () => ((X.pc && X.pc.rows) || []).filter(r=>r.code.charAt(0)==='5' && r.code.length>=6 && r.actif!==false).map(r=>({code:r.code, lib:r.lib}));
window.PM_JNLS = () => ((X.cj && X.cj.rows) || []).filter(j=>j.st==='Actif' && (j.type==='Trésorerie' || j.nature==='Banque' || j.nature==='Caisse')).map(j=>({code:j.code, lib:j.nom, cpt:j.cpt}));
const pmCptLib = c => { if(!c) return '—'; const r=PM_CPTS().concat(PM_CPTS_LIEN()).find(x=>x.code===c); return c+(r?' · '+r.lib:''); };
const pmJnlLib = c => { if(!c) return '—'; const j=PM_JNLS_TOUS().find(x=>x.code===c); return c+(j?' · '+j.lib:''); };
const PM_TYPES=['Espèces','Chèque','Carte bancaire','Mobile money'], PM_OPS=['MVola','Orange Money','Airtel Money'];
const PM_REF={'Espèces':'Aucune','Chèque':'Obligatoire','Carte bancaire':'Facultative','Mobile money':'Obligatoire'};
/* ordre : ordre d'affichage au point de vente · alim : alimente la caisse / session de caisse · rendu : autorise le rendu de monnaie (défauts selon le type) */
const PM_PARAM={'Espèces':[true,true],'Chèque':[true,false],'Carte bancaire':[true,false],'Mobile money':[true,false]};
X.pm.forEach((m,i)=>{ const d=PM_PARAM[m.type]||[false,false]; if(m.ordre==null) m.ordre=i; if(m.alim==null) m.alim=d[0]; if(m.rendu==null) m.rendu=d[1]; });
/* la caisse ne propose que les modes actifs et ouverts à la caisse */
/* Bon d'achat et points : en caisse, ils passent par le bouton « 🎟 Bon / points » (numéro du bon, points du client), pas par la liste des modes */
function pmSync(){ MODES_PAIEMENT.length=0; X.pm.filter(m=>m.actif&&m.caisse&&!m.lien).sort((a,b)=>a.ordre-b.ordre).forEach(m=>MODES_PAIEMENT.push([m.lib,m.code,m.type,m.ref,m.ops.slice()])); }
pmSync();
xscr('/parametrage/modes-paiement','Modes de paiement',['Paramétrage','Modes de paiement'],'REFERENTIEL_GESTION',()=>{
  const nA=X.pm.filter(m=>m.actif&&m.caisse).length;
  return xnote('Les modes actifs et ouverts à la caisse sont proposés <b>au point de vente</b> (vente au comptoir, règlement). Un mode <b>Mobile money</b> demande l\'<b>opérateur</b> et la <b>référence de paiement</b> ; un chèque demande son numéro. Une désactivation s\'applique aux prochains encaissements.','i')
   +xgrid(xkpi('Modes définis',X.pm.length,'','')+xkpi('Proposés en caisse',nA,'','actifs')+xkpi('Inactifs',X.pm.filter(m=>!m.actif).length,'',''))
   +xtable(['Code','Libellé','Type','Référence','Opérateurs','Compte général','Journal','Caisse','Statut',''],X.pm.map((m,i)=>['<span class="mono">'+esc(m.code)+'</span>','<b>'+esc(m.lib)+'</b>'+(m.sys?' <span class="mini">(système)</span>':'')+(m.lien?'<br><span class="mini" style="color:var(--accent)">Ventes uniquement · '+(m.lien==='bon'?'Ventes › Fidélisation › Bons d’achat':'Ventes › Fidélisation › Fidélité client')+'</span>':''),esc(m.type),m.ref,m.ops.length?esc(m.ops.join(', ')):'—',
      '<span class="mini">'+esc(pmCptLib(m.cpt))+'</span>','<span class="mini">'+esc(pmJnlLib(m.jnl))+'</span>',m.caisse?(m.lien?'Oui <span class="mini">(🎟 Bon / points)</span>':'Oui'):'Non',xb(m.actif?'Actif':'Inactif',m.actif?'o':'w'),
      xbtn('Modifier',"modal('pm-form','"+i+"')",'s',1)+' '+xbtn(m.actif?'Désactiver':'Activer',"pmBasc("+i+")",'s',1)]));
},{sub:'Espèces, chèque, carte bancaire, Mobile money : référence, opérateurs et disponibilité en caisse',acts:()=>xbtn('Nouveau mode de paiement',"modal('pm-form','')",'p')});
window.pmBasc = i => { const m=X.pm[i];
  if(m.actif && X.pm.filter(x=>x.actif&&x.caisse&&!x.lien).length<=1 && m.caisse && !m.lien) return toast('Désactivation impossible','La caisse doit garder au moins un mode de paiement actif.','err');
  m.actif=!m.actif; pmSync(); render(); toast(m.actif?'Mode activé':'Mode désactivé',m.lib+(m.actif?' · de nouveau proposé en caisse':' · retiré de la caisse')); };
xmodal('pm-form',a=>{ const i=a===''?-1:+a, m=i>=0?X.pm[i]:{code:'',lib:'',type:'Espèces',ref:'Aucune',ops:[],caisse:true,actif:true,sys:false,ordre:X.pm.reduce((a,x)=>Math.max(a,x.ordre+1),0),alim:true,rendu:true}, nw=i<0, ro=m.sys;
  const sel=(k,opts,v,fn,dis)=>'<select data-k="'+k+'"'+(fn?' onchange="'+fn+'"':'')+(dis?' disabled':'')+'>'+opts.map(o=>'<option'+(o===v?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select>';
  return {s:'m',t:nw?'Nouveau mode de paiement':'Modifier le mode de paiement',
   b:'<div class="frow fr2">'+fld('Libellé',m.lib,{req:1,k:'pml',ph:'ex. Orange Money'})+fld('Code',m.code,{req:1,k:'pmc',ph:'ex. OM',ro:!nw})+'</div>'
   +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Type <span class="req">*</span></label>'+(ro?'<input value="'+esc(m.type)+'" disabled>':sel('pmt',PM_TYPES,m.type,'pmType(this.value)',!nw))+'</div>'
   +'<div class="f"><label>Référence de paiement</label>'+sel('pmr',['Aucune','Facultative','Obligatoire'],m.ref)+'</div></div>'
   +(m.lien?'<div style="margin-top:10px">'+xnote(m.lien==='bon'
      ? 'Mode rattaché à <b>Ventes › Fidélisation › Bons d\'achat</b> : le règlement se fait par le numéro (ou le QR code) d\'un bon valide, utilisé en une seule fois. Proposé dans la saisie des règlements clients, sur les factures de vente et au point de vente (bouton 🎟 Bon / points).'
      : 'Mode rattaché à <b>Ventes › Fidélisation › Fidélité client</b> : le règlement se fait en points, selon la correspondance et le seuil du programme. Proposé dans la saisie des règlements clients, sur les factures de vente et au point de vente (bouton 🎟 Bon / points).','i')+'</div>':'')
   +'<div class="f" id="pm-ops" style="margin-top:10px;'+(m.type==='Mobile money'?'':'display:none')+'"><label>Opérateurs proposés <span class="req">*</span></label><div style="display:flex;gap:16px">'
     +PM_OPS.map(o=>'<label class="perm"><input type="checkbox" data-k="pmo" value="'+esc(o)+'"'+(m.ops.includes(o)||(nw&&false)?' checked':'')+'> <span>'+esc(o)+'</span></label>').join('')+'</div></div>'
   /* Comptabilisation : compte général et journal repris par défaut dans les règlements */
   +'<div class="frow fr2" style="margin-top:10px">'
     +'<div class="f"><label>Compte général</label><select data-k="pmcpt" onchange="pmCpt(this.value)"><option value="">— Aucun —</option>'
       +(m.lien?PM_CPTS_LIEN():PM_CPTS()).map(c=>'<option value="'+esc(c.code)+'"'+(c.code===(m.cpt||'')?' selected':'')+'>'+esc(c.code+' · '+c.lib)+'</option>').join('')+'</select>'
       +'<span class="hint">'+(m.lien?'Compte de contrepartie de l\'encaissement.':'Compte de trésorerie (classe 5) débité ou crédité.')+'</span></div>'
     +'<div class="f"><label>Journal</label><select data-k="pmjnl"><option value="">— Aucun —</option>'
       +(m.lien?PM_JNLS_TOUS():PM_JNLS()).map(j=>'<option value="'+esc(j.code)+'"'+(j.code===(m.jnl||'')?' selected':'')+'>'+esc(j.code+' · '+j.lib)+'</option>').join('')+'</select>'
       +'<span class="hint">'+(m.lien?'Journal de comptabilisation (opérations diverses).':'Journal de trésorerie de comptabilisation.')+'</span></div>'
   +'</div>'
   /* Point de vente : ordre d'affichage, puis options de caisse (cases empilées sur une verticale) */
   +'<div class="frow fr2" style="margin-top:10px"><div class="f"><label>Ordre POS <span class="req">*</span></label><input type="number" data-k="pmord" min="0" max="9999" value="'+m.ordre+'">'
     +'<span class="hint">Ordre croissant d\'affichage au point de vente (0–9999).</span></div></div>'
   +'<div style="margin-top:12px;display:grid;gap:10px">'
     +'<label class="perm"><input type="checkbox" data-k="pmk"'+(m.caisse?' checked':'')+'> <span>Proposé au point de vente</span></label>'
     +'<label class="perm"><input type="checkbox" data-k="pmal"'+(m.alim?' checked':'')+'> <span>Alimente la caisse / session de caisse</span></label>'
     +'<label class="perm"><input type="checkbox" data-k="pmre"'+(m.rendu?' checked':'')+'> <span>Autorise le rendu de monnaie</span></label>'
     +'<label class="perm"><input type="checkbox" data-k="pma"'+(m.actif?' checked':'')+'> <span>Actif</span></label></div>',
   f:xpied(1,"pmSave('"+a+"')",nw?'Créer':'Enregistrer')}; });
/* Choix du compte : propose le journal de trésorerie rattaché à ce compte */
window.pmCpt = c => { const m=document.querySelector('#overlay .mod'), j=PM_JNLS().find(x=>x.cpt===c), s=m&&m.querySelector('[data-k=pmjnl]'); if(s&&j) s.value=j.code; };
window.pmType = t => { const m=document.querySelector('#overlay .mod'); m.querySelector('[data-k=pmr]').value=PM_REF[t]; m.querySelector('#pm-ops').style.display=t==='Mobile money'?'':'none';
  const d=PM_PARAM[t]||[false,false]; m.querySelector('[data-k=pmal]').checked=d[0]; m.querySelector('[data-k=pmre]').checked=d[1]; };
window.pmSave = a => { const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']'), i=a===''?-1:+a, lib=g('pml').value.trim(), code=g('pmc').value.trim().toUpperCase();
  const ty=i>=0&&X.pm[i].sys?X.pm[i].type:g('pmt').value, ops=[...m.querySelectorAll('[data-k=pmo]:checked')].map(x=>x.value);
  const ord=parseInt(g('pmord').value,10);
  if(!lib||!code) return toast('Saisie incomplète','Libellé et code obligatoires.','err');
  if(isNaN(ord)||ord<0||ord>9999) return toast('Ordre POS invalide','Saisissez un entier compris entre 0 et 9999.','err');
  if(X.pm.some((x,k)=>k!==i&&x.code===code)) return toast('Code déjà utilisé',code+' existe déjà.','err');
  if(X.pm.some((x,k)=>k!==i&&x.lib.toLowerCase()===lib.toLowerCase())) return toast('Libellé déjà utilisé',lib+' existe déjà.','err');
  if(ty==='Mobile money'&&!ops.length) return toast('Opérateur obligatoire','Cochez au moins un opérateur Mobile money.','err');
  const o={code:code,lib:lib,type:ty,ref:g('pmr').value,ops:ty==='Mobile money'?ops:[],caisse:g('pmk').checked,actif:g('pma').checked,ordre:ord,alim:g('pmal').checked,rendu:g('pmre').checked,sys:i>=0&&X.pm[i].sys,cpt:g('pmcpt').value,jnl:g('pmjnl').value};
  if(i>=0) Object.assign(X.pm[i],o,{code:X.pm[i].code}); else X.pm.push(o);
  if(!X.pm.some(x=>x.actif&&x.caisse&&!x.lien)){ if(i>=0) X.pm[i].actif=X.pm[i].caisse=true; else X.pm.pop(); return toast('Enregistrement refusé','La caisse doit garder au moins un mode de paiement actif.','err'); }
  pmSync(); xfin([i>=0?'Mode de paiement modifié':'Mode de paiement créé',lib+' · '+ty+(o.actif&&o.caisse?' · disponible en caisse':'')]); };

/* ═══ Échéances de paiement des documents de vente et d'achat ═══
   Échéancier saisissable : dates, montants et mode de règlement ; la somme doit égaler le TTC.
   Modèles : comptant, 30 jours, 30/60/90 jours, acompte 50 %. Modifiable tant que le document
   n'est ni partiellement transformé ni réglé. À défaut de saisie : une échéance unique à la date d'échéance du document. */
(function(){
const W = window, base = SCR['/document']; if(!base) return;
const MODES = ['Espèces','Chèque','Virement','Mobile money','Carte bancaire'];
const dm = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); if(!m) return null; const t=Date.UTC(+m[3],+m[2]-1,+m[1]); const d=new Date(t); return d.getUTCDate()===+m[1]&&d.getUTCMonth()===+m[2]-1?t:null; };
const fm = t => { const d=new Date(t), p=n=>String(n).padStart(2,'0'); return p(d.getUTCDate())+'/'+p(d.getUTCMonth()+1)+'/'+d.getUTCFullYear(); };
const plus = (s,j) => { const t=dm(s)||dm(aujourdhui); return fm(t+j*86400000); };
/* Échéances dans la devise de saisie de la pièce (d.dev, d.cours) ; contre-valeur en Ar (devise de tenue) */
const total = d => d.n==='FV-2026-000142'?1659600:(d.dev && d.ttcD!=null ? d.ttcD : d.ttc);
const kD = d => d.dev ? (+d.cours||1) : 1, symD = d => W.DV_API ? W.DV_API.symb(d) : (d.dev || 'Ar');   /* signe de la devise (€, $…) */
const rnd = (d,v) => d.dev ? Math.round(v*100)/100 : Math.round(v);
const FD = (d,v) => d.dev ? new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v||0) : F(v||0);
const egal = (a,b) => Math.abs(a-b) < 0.005;
/* Saisie de la date : date du jour par défaut ; calendrier ou saisie directe (champ date du navigateur) */
const dep = d => d.ech||[{d:d.ec||aujourdhui,m:total(d),mode:'Virement'}];
const versIso = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m ? m[3]+'-'+m[2]+'-'+m[1] : ''; };
/* pendant la frappe ou le choix dans le calendrier : date enregistrée sans redessiner l'écran (la saisie n'est pas interrompue) ;
   sortie du champ : écran mis à jour (statut de l'échéance) */
W.echDate = (i,v,fin) => { const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||''), l=cur()[i]; if(!l) return;
  l.d = m ? m[3]+'/'+m[2]+'/'+m[1] : ''; if(fin) render(); };
const D = X.echDoc = {n:'',L:null};            /* brouillon en cours de saisie */
const cur = () => { const d=docCourant(); if(D.n!==d.n){ D.n=d.n; D.L=dep(d).map(x=>Object.assign({},x)); } return D.L; };
const modif = d => d.e!==3&&d.e!==6;
const statut = (d,L) => { const fac=d.ty==='FV'||d.ty==='FA'||d.ty==='FAC', pay=fac&&d.rr!=null?Math.max(0,total(d)-d.rr/kD(d)):0; let cum=0, now=dm(aujourdhui);
  return L.map(l=>{ cum+=+l.m||0; if(l.acompte) return ['Acompte '+l.acompte,'o']; if(d.e===6||(fac&&pay>0&&cum<=pay)) return ['Réglée','o']; if(!fac) return ['Prévue','i']; const t=dm(l.d); return t!=null&&t<now?['En retard','d']:['À échoir','w']; }); };
const montants = (d,n) => { const T=total(d), b=d.dev?Math.floor(T/n*100)/100:Math.floor(T/n); return Array.from({length:n},(_,i)=>i===n-1?rnd(d,T-b*(n-1)):b); };
W.echModele = k => { const d=docCourant(), r=d.d, mo=(dep(d)[0]||{}).mode||'Virement'; let L;
  if(k==='cpt') L=[{d:r,m:total(d),mode:'Espèces'}];
  else if(k==='30') L=[{d:plus(r,30),m:total(d),mode:mo}];
  else if(k==='3x'){ const M=montants(d,3); L=[30,60,90].map((j,i)=>({d:plus(r,j),m:M[i],mode:mo})); }
  else { const a=rnd(d,total(d)/2); L=[{d:r,m:a,mode:mo},{d:plus(r,30),m:rnd(d,total(d)-a),mode:mo}]; }
  D.n=d.n; D.L=L; render(); };
W.echAjout = () => { const d=docCourant(), L=cur(), reste=rnd(d,total(d)-L.reduce((s,l)=>s+(+l.m||0),0)); L.push({d:aujourdhui,m:reste,mode:(L[0]||{}).mode||'Virement'}); render(); };
W.echSupp = i => { const L=cur(); if(L.length<2) return toast('Suppression impossible','Un document garde au moins une échéance.','warn'); L.splice(i,1); render(); };
/* Part en % : le montant de l'échéance = part × montant à payer (total TTC). Montant saisi : la part est recalculée.
   Parts totalisant 100 % : l'arrondi est porté sur la dernière échéance (somme exacte). */
const pct = (l,T) => l.p!=null ? l.p : (T ? Math.round(l.m/T*10000)/100 : 0);
const pctLib = v => String(Math.round(v*100)/100).replace('.',',');
W.echSet = (i,k,v) => { const L=cur(), l=L[i], d=docCourant(), T=total(d);
  if(k==='p'){ const p=Math.min(100, Math.max(0, xnum(v)||0)); l.p=p; l.m=rnd(d,T*p/100);
    const sp=L.reduce((s,x)=>s+pct(x,T),0);
    if(Math.abs(sp-100)<0.005){ const der=L[L.length-1]; der.m=rnd(d,T-L.slice(0,-1).reduce((s,x)=>s+(+x.m||0),0)); } }
  else if(k==='m'){ l.m=rnd(d,xnum(v)); delete l.p; }
  else l[k]=v;
  render(); };
W.echOk = () => { const d=docCourant(), L=cur(), T=total(d), s=L.reduce((a,l)=>a+(+l.m||0),0), t0=dm(d.d);
  for(let i=0;i<L.length;i++) if(dm(L[i].d)==null) return toast('Date invalide','Échéance '+(i+1)+' : format jj/mm/aaaa','err');
  /* classement automatique par date croissante (à date égale : acompte d'abord, puis ordre de saisie) */
  const ordre=L.map(l=>dm(l.d)).join(); L.sort((a,b)=>dm(a.d)-dm(b.d) || (a.acompte?-1:b.acompte?1:0));
  const reclasse = ordre!==L.map(l=>dm(l.d)).join();
  for(let i=0;i<L.length;i++){ const t=dm(L[i].d);
    if(t0!=null&&t<t0) return toast('Date antérieure au document','Échéance du '+L[i].d+' avant le '+d.d,'err');
    /* même signe que le total : négatif pour une facture de retour ou d'avoir */
    if(!(L[i].m*(T<0?-1:1)>0)) return toast('Montant invalide','Échéance '+(i+1)+' : montant non nul et du même signe que le total requis.','err'); }
  if(!egal(s,T)) return toast('Total différent du document','Échéancier '+FD(d,s)+' '+symD(d)+' · document '+FD(d,T)+' '+symD(d)+' (écart '+FD(d,T-s)+' '+symD(d)+')','err');
  d.ech=L.map(x=>Object.assign({},x)); d.ec=L[L.length-1].d; render(); toast('Échéancier enregistré',d.n+' · '+L.length+' échéance'+(L.length>1?'s':'')+(reclasse?' · classées par date croissante':'')+' · dernière le '+d.ec,'ok'); };
const rO = base.r;
base.r = function(){
  let h=rO.apply(this,arguments); const d=docCourant(), L=cur(), T=total(d), s=L.reduce((a,l)=>a+(+l.m||0),0), ecart=T-s, ed=modif(d), st=statut(d,L), mo=Array.from(new Set(MODES.concat(X.pm?X.pm.filter(m=>m.actif).map(m=>m.lib):[])));
  const bt=(l,k)=>'<button class="b b-s" style="padding:3px 10px;font-size:12px" onclick="echModele(\''+k+'\')">'+l+'</button>';
  const rows=L.map((l,i)=>{ const e2=ed&&!l.acompte; return '<tr'+(l.acompte?' style="background:var(--neutral-50)" title="Échéance créée par l\'acompte '+esc(l.acompte)+' : non modifiable"':'')+'><td class="mini">'+(i+1)+'</td>'
    +'<td>'+(e2?'<input type="date" value="'+versIso(l.d)+'" min="2000-01-01" max="9999-12-31" style="width:150px" title="Saisissez la date ou choisissez-la dans le calendrier" onchange="echDate('+i+',this.value)" onblur="echDate('+i+',this.value,1)">':esc(l.d))+'</td>'
    +'<td class="n">'+(e2?'<input value="'+FD(d,l.m)+'" style="width:120px;text-align:right" onchange="echSet('+i+',\'m\',this.value)">':'<b>'+FD(d,l.m)+'</b>')+'</td>'
    +(d.dev?'<td class="n mini">'+F((+l.m||0)*kD(d))+'</td>':'')+''
    +'<td>'+(e2?'<select onchange="echSet('+i+',\'mode\',this.value)">'+mo.map(x=>'<option'+(x===l.mode?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select>':esc(l.mode))+'</td>'
    +'<td class="n">'+(e2?'<input value="'+pctLib(pct(l,T))+'" style="width:70px;text-align:right" title="Part du montant à payer ; le montant est recalculé" onchange="echSet('+i+',\'p\',this.value)"> %'
      :'<span class="mini">'+pctLib(pct(l,T))+' %</span>')+'</td>'
    +'<td>'+xb(st[i][0],st[i][1])+'</td><td class="act">'+(e2?'<button class="ra" title="Supprimer" onclick="echSupp('+i+')">✕</button>':'')+'</td></tr>'; }).join('');
  const card='<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Échéances de paiement</h3>'
    +'<span class="mini">'+(ed?'la somme des échéances doit égaler le total TTC':'document non modifiable')+'</span>'
    +(ed?'<button class="more" onclick="echAjout()">+ Ajouter une échéance</button>':'')+'</div>'
    +(ed?'<div style="display:flex;gap:6px;flex-wrap:wrap;padding:0 16px 10px"><span class="mini" style="align-self:center">Modèles :</span>'+bt('Comptant','cpt')+bt('30 jours','30')+bt('30 / 60 / 90 jours','3x')+bt('Acompte 50 % + solde à 30 jours','50')+'</div>':'')
    +'<div style="overflow:auto"><table><thead><tr><th style="width:34px">#</th><th>Date d\'échéance</th><th class="r">Montant ('+symD(d)+')</th>'+(d.dev?'<th class="r">Contre-valeur ('+symD({})+')</th>':'')+'<th>Mode de règlement</th><th class="r">Part (%)</th><th>Statut</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
    +'<div style="display:flex;gap:16px;align-items:center;padding:10px 16px;border-top:1px solid var(--line);flex-wrap:wrap"><span>Total échéances <b>'+FD(d,s)+' '+symD(d)+'</b>'+(d.dev?' <span class="mini">('+F(s*kD(d))+' '+symD({})+')</span>':'')+'</span><span>Total TTC <b>'+FD(d,T)+' '+symD(d)+'</b>'+(d.dev?' <span class="mini">('+F(T*kD(d))+' '+symD({})+' · cours '+FQ(kD(d))+')</span>':'')+'</span><span>Total des parts <b>'+pctLib(L.reduce((a,l)=>a+pct(l,T),0))+' %</b></span>'
    +(egal(ecart,0)?xb('Équilibré','o'):xb('Écart '+FD(d,ecart)+' '+symD(d),'d'))+(ed?'<span style="margin-left:auto"><button class="b b-p" onclick="echOk()">Enregistrer l\'échéancier</button></span>':'')+'</div></div>';
  const k='<div class="card c12 pad0"><div class="ch" style="padding:14px 16px 0;margin-bottom:8px"><h3>Lignes</h3>', i=h.indexOf(k);
  return i<0?h+card:h.slice(0,i)+card+h.slice(i); };
})();

/* ═══ Paramétrage de la société (ref.Societes · ref.SocieteLogos) ═══
   Remplace le stub « Société » de patrons.js. Blocs : logo, identité, coordonnées, mentions légales, paramètres métier. */
X.soc = {
  rs:'SOFTMARKET SARL', nc:'SoftMarket', sigle:'SOFTM', fj:'SARL', fjAutre:'', nif:'3001234567', stat:'47191 11 2019 0 10234', rcs:'2019 B 00456',
  logo:'logo-softmarket.png', logoDate:'12/03/2026',
  adr:'Lot II M 45 Ankorondrano', ville:'Antananarivo', cp:'101', pays:'Madagascar', tel:'+261 20 22 123 45', fax:'+261 20 22 123 46',
  email:'contact@softmarket.mg', web:'www.softmarket.mg', ctc:'Rakoto Andry', ctcFn:'Directeur général', ctcTel:'034 12 345 67',
  pied:'Merci de votre visite. Les marchandises vendues ne sont ni reprises ni échangées.',
  act:'Supérette', actAutre:'', devise:'Ariary (MGA)', tva:'Réel normal (20 %)', ex:'2026 : 01/01/2026 au 31/12/2026', exDebut:'2026-01-01', legis:'Madagascar',
  sitesMax:5, sitesActifs:3, couleur1:'#1f5eff', couleur2:'#0f172a',
  lic:{n:'LIC-2026-00417', ed:'Professionnelle', ech:'31/12/2026'},
  modules:['Ventes','Point de vente','Achats','Stocks','Trésorerie','Tiers','Catalogue','Comptabilité']
};
const SOC_FJ = ['SARL','SA','SARLU','SNC','EI','Association','Autre'];
const SOC_ACT = ['Supérette','Grande distribution','Entreprise (commerce de gros / B2B)','Projet (société de chantier / projet)','Autres (pharmacie, restauration, etc.)'];
const SOC_DEVISES = ['Ariary (MGA)','Euro (EUR)','Dollar US (USD)','Roupie mauricienne (MUR)'];
const SOC_TVA = ['Réel normal (20 %)','Réel simplifié','Non assujetti','Régime de l\'impôt synthétique'];
const SOC_EXERCICES = ['2026 : 01/01/2026 au 31/12/2026','2025 : 01/01/2025 au 31/12/2025'];
const SOC_PAYS = {'Madagascar':'TVA 20 %, NIF et STAT obligatoires, plan comptable PCG 2005','France':'TVA 20 % / 10 % / 5,5 %, SIREN et SIRET, plan comptable PCG','Maurice':'TVA 15 %, BRN et TAN, normes IFRS','Comores':'TVA 10 %, NIF obligatoire, plan comptable SYSCOHADA'};
const SOC_ICO = {
  id:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 10h8M8 14h5"/>',
  tel:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  web:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  usr:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  lic:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  mod:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  site:'<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-7h6v7"/>',
  loc:'<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pos:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  img:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  up:'<path d="M12 16V4m0 0-4 4m4-4 4 4M4 20h16"/>',
  bank:'<path d="M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',
  doc:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/>',
  brief:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  cog:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  col:'<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="15.5" cy="10" r="1.2"/>'
};
/* Icône de ligne : colonne fixe de 24 px, donc toutes les icônes sont alignées sur la même verticale */
const socIco = k => '<span style="flex:0 0 24px;width:24px;display:flex;align-items:center;justify-content:center;color:var(--ink-3)"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+SOC_ICO[k]+'</svg></span>';
const socLigne = (k,lb,v) => '<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--line)">'+socIco(k)+'<span class="mini" style="flex:0 0 130px">'+lb+'</span><span style="flex:1">'+v+'</span></div>';
const socSel = (lb,opts,v,k,req) => '<div class="f"><label>'+lb+(req?' <span class="req">*</span>':'')+'</label><select onchange="X.soc.'+k+'=this.value;'+(k==='act'||k==='legis'||k==='fj'?'render()':'')+'">'
  +opts.map(o=>'<option'+(o===v?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select></div>';
/* Forme juridique : « Autre » remplace la liste par une zone de saisie (suggestions = formes listées) ;
   saisir ou choisir une forme listée ramène à la liste */
window.socFj = v => { const t=v.trim(), f=SOC_FJ.find(x=>x!=='Autre'&&x.toLowerCase()===t.toLowerCase());
  if(f){ X.soc.fj=f; X.soc.fjAutre=''; render(); } else X.soc.fjAutre=t; };
const socFjChamp = s => s.fj!=='Autre' ? socSel('Forme juridique',SOC_FJ,s.fj,'fj',1)
  : '<div class="f"><label>Forme juridique <span class="req">*</span></label><input list="soc-fj" value="'+esc(s.fjAutre)+'" placeholder="Saisir la forme juridique" onchange="socFj(this.value)">'
    +'<datalist id="soc-fj">'+SOC_FJ.filter(x=>x!=='Autre').map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>';
/* Exercice comptable : début saisi, fin = début + 1 an − 1 jour ; X.soc.ex garde le libellé « année : début au fin » lu par les autres écrans */
const socFr = d => d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
const socFinEx = d => { const t=new Date(d+'T00:00:00Z'); t.setUTCFullYear(t.getUTCFullYear()+1); t.setUTCDate(t.getUTCDate()-1); return t.toISOString().slice(0,10); };
window.socExDebut = v => { if(!v) return; const s=X.soc; s.exDebut=v; s.ex=v.slice(0,4)+' : '+socFr(v)+' au '+socFr(socFinEx(v)); render(); };
const socFld = (lb,k,o) => fld(lb,X.soc[k],Object.assign({on:'X.soc.'+k+'=this.value'},o||{}));
/* Carte de section : pastille d'icône (colonne fixe, alignée sur la même verticale pour toutes les sections), titre et sous-titre */
const socCarte = (k,t,st,corps) => '<div class="card c12" style="margin-bottom:16px"><div class="ch" style="justify-content:flex-start;gap:12px;margin-bottom:14px">'
  +'<span style="flex:0 0 34px;width:34px;height:34px;border-radius:var(--r-lg);display:flex;align-items:center;justify-content:center;background:var(--accent-soft,#e8eefc);color:var(--accent,#1f5eff)">'
  +'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+SOC_ICO[k]+'</svg></span>'
  +'<div><h3>'+t+'</h3>'+(st?'<div class="mini">'+st+'</div>':'')+'</div></div>'+corps+'</div>';
const socRang = (...c) => '<div class="frow fr'+c.length+'" style="margin-bottom:12px">'+c.join('')+'</div>';
xscr('/parametrage/societe','Société',['Paramétrage','Société'],'ADMIN_PARAMETRAGE',()=>{
  const s=X.soc;
  return socCarte('img','Logo de la société','PNG ou SVG, fond transparent recommandé. 512×512 px max.',
      '<div style="display:grid;grid-template-columns:200px 1fr;gap:16px;align-items:stretch">'
       +'<div style="min-height:200px;border:1px dashed var(--line);border-radius:var(--r-lg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:var(--ink-3);'
         +'background-color:#fff;background-image:linear-gradient(45deg,#eef0f3 25%,transparent 25%,transparent 75%,#eef0f3 75%),linear-gradient(45deg,#eef0f3 25%,transparent 25%,transparent 75%,#eef0f3 75%);background-size:16px 16px;background-position:0 0,8px 8px">'
         +(s.logo?'<b style="font-size:34px;color:'+esc(s.couleur1)+'">'+esc(s.sigle.slice(0,2))+'</b><span class="mini">'+esc(s.logo)+'</span>'
           :'<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6">'+SOC_ICO.img+'</svg><span>Logo</span>')+'</div>'
       +'<div style="min-height:200px;border:1px dashed var(--line);border-radius:var(--r-lg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;cursor:pointer;color:var(--ink-3)" onclick="socLogo()">'
         +'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+SOC_ICO.up+'</svg>'
         +'<b style="color:var(--ink)">Glisser une image ou cliquer</b><span class="mini">JPG, PNG, WEBP ou SVG — 2 Mo max.</span></div></div>'
      +'<div style="margin-top:14px;display:flex;gap:10px">'+xbtn('Importer une image',"socLogo()",'p')
        +'<button class="b b-d" '+(s.logo?'':'disabled ')+'onclick="socLogoRetirer()">Supprimer</button></div>')
   +socCarte('bank','Identité','Dénomination, forme juridique et siège de la société',
      '<div style="margin-bottom:12px">'+socFld('Raison sociale','rs',{req:1})+'</div>'
     +socRang(socFld('Nom commercial','nc'),socFld('Sigle / Code société','sigle',{req:1,ph:'ex. SOFTM'}))
     +socRang(socFjChamp(s),socSel('Pays',Object.keys(SOC_PAYS),s.pays,'pays'))
     +'<div style="margin-bottom:12px">'+socFld('Adresse du siège','adr')+'</div>'
     +socRang(socFld('Ville','ville'),socFld('Code postal','cp')))
   +socCarte('mail','Coordonnées','Téléphone, e-mail, site web et contact principal',
      socRang(socFld('Téléphone','tel'),socFld('E-mail','email',{req:1}))
     +socRang(socFld('Fax','fax'),socFld('Site web','web'))
     +socRang(socFld('Contact principal','ctc',{ph:'Nom et prénom'}),socFld('Fonction','ctcFn'),socFld('Téléphone du contact','ctcTel')))
   +socCarte('doc','Mentions légales','Identifiants fiscaux et mentions imprimées sur les documents',
      socRang(socFld('NIF (numéro d\'identification fiscale)','nif',{req:1}),socFld('STAT (numéro statistique)','stat'),socFld('Registre du commerce (RCS)','rcs',{ph:'ex. 2024B00123'}))
     +'<div>'+socFld('Pied de page ticket','pied',{ph:'Mentions affichées en bas du ticket caisse'})+'</div>')
   +socCarte('brief','Paramètres métier','Activité, devise, TVA, exercice et législation',
      '<div style="margin-bottom:12px">'+socSel('Type d\'activité',SOC_ACT,s.act,'act',1)+'</div>'
     +(s.act.indexOf('Autres')===0?'<div style="margin-bottom:12px">'+socFld('Précisez l\'activité','actAutre',{ph:'ex. Pharmacie, restauration…'})+'</div>':'')
     +socRang(socSel('Devise principale',SOC_DEVISES,s.devise,'devise',1),socSel('Régime de TVA',SOC_TVA,s.tva,'tva',1))
     +socRang('<div class="f"><label>Début de l\'exercice comptable <span class="req">*</span></label><input type="date" value="'+esc(s.exDebut)+'" onchange="socExDebut(this.value)"></div>',
        '<div class="f"><label>Fin de l\'exercice (automatique, 1 an)</label><input type="date" value="'+socFinEx(s.exDebut)+'" disabled></div>',
        socSel('Pays de la législation',Object.keys(SOC_PAYS),s.legis,'legis',1))
     +xnote('Législation <b>'+esc(s.legis)+'</b> : '+esc(SOC_PAYS[s.legis])+'.','w'));
},{sub:'Identité légale de la société — tickets, documents et rapports',acts:()=>xbtn('Enregistrer','socEnregistrer()','p')});
window.socLogo = () => { X.soc.logo='logo-'+(X.soc.sigle||'societe').toLowerCase()+'.png'; X.soc.logoDate=aujourdhui; render(); toast('Logo téléversé',X.soc.logo+' · enregistré dans ref.SocieteLogos','ok'); };
window.socLogoRetirer = () => { X.soc.logo=''; render(); toast('Logo retiré','Les documents s\'impriment sans logo','warn'); };
window.socEnregistrer = () => { const s=X.soc;
  if(!s.rs.trim()||!s.sigle.trim()||!s.nif.trim()) return toast('Saisie incomplète','Raison sociale, sigle et NIF sont obligatoires.','err');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email.trim())) return toast('Email invalide','Format attendu : nom@domaine.mg','err');
  if(s.act.indexOf('Autres')===0&&!s.actAutre.trim()) return toast('Activité à préciser','Précisez l\'activité (pharmacie, restauration, etc.).','err');
  if(s.fj==='Autre'&&!s.fjAutre.trim()) return toast('Forme juridique à préciser','Saisissez la forme juridique de la société.','err');
  if(!s.exDebut) return toast('Exercice incomplet','Renseignez la date de début de l\'exercice comptable.','err');
  if(s.sitesActifs>s.sitesMax) return toast('Limite de la licence dépassée',s.sitesActifs+' sites actifs pour '+s.sitesMax+' autorisés.','err');
  toast('Société enregistrée','Inscrit au journal d\'audit (ACC-10)','ok'); };

/* ═══ Projets (société de chantier / projet) ═══
   Liste + fenêtre de saisie, sur le modèle de l'application SoftShop : code, libellé, dates, bailleur, statut, actions.
   Menu : Paramétrage › Organisation › Projets, juste après Société (groupe PARAM_GROUPES défini dans ext-core.js).
   Un site peut être rattaché à un projet (Sites › Rattachement) lorsque l'écran Sites est présent. */
(function(){ const g=typeof PARAM_GROUPES!=='undefined'&&PARAM_GROUPES.find(x=>x[0]==='Organisation');
  if(g&&g[1].indexOf('/parametrage/projets')<0){ const i=g[1].indexOf('/parametrage/societe'); g[1].splice(i<0?0:i+1,0,'/parametrage/projets'); } })();
/* Icônes d'action : SVG de 16 px dans un bouton de 30 px, dans une colonne de largeur fixe,
   donc toutes les icônes tombent sur la même verticale d'une ligne à l'autre. */
const PRM_ICO = {
  plus:'<path d="M12 5v14M5 12h14"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'
};
const prmIco = k => '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+PRM_ICO[k]+'</svg>';
/* Colonne d'actions : [icône, infobulle, code JS] ; largeur calculée = colonne identique sur toutes les lignes */
const prmActs = l => { const w=l.length*30+(l.length-1)*6;
  return '<div style="display:flex;align-items:center;justify-content:flex-start;gap:6px;width:'+w+'px">'+l.map(a=>
    '<button class="ra" title="'+a[1]+'" aria-label="'+a[1]+'" onclick="'+a[2]+'" style="flex:0 0 30px;width:30px;height:30px;padding:0;display:flex;align-items:center;justify-content:center">'+prmIco(a[0])+'</button>').join('')+'</div>'; };
X.bailleurs = ['Banque mondiale','AFD','Union européenne','USAID','Fonds propres'];
X.projets = [
  {code:'CHANTIER-RN7',lib:'Réhabilitation RN7 Antsirabe',deb:'2026-01-05',fin:'2027-12-31',bailleur:'Banque mondiale',actif:true},
  {code:'ECOLE-AMBOHI',lib:'Construction école Ambohimanarina',deb:'2026-03-01',fin:'2026-12-18',bailleur:'AFD',actif:true},
  {code:'ADDUCTION-EAU',lib:'Adduction d\'eau Ambatolampy',deb:'2026-02-10',fin:'2028-06-30',bailleur:'Union européenne',actif:true},
  {code:'DEMO',lib:'Projet de démonstration',deb:'2026-01-01',fin:'2026-12-31',bailleur:'Fonds propres',actif:true},
  {code:'PONT-IKOPA',lib:'Pont d\'Ikopa',deb:'2024-04-15',fin:'2025-11-30',bailleur:'USAID',actif:false},
  {code:'ANDY',lib:'ANDY',deb:'2026-01-01',fin:'2029-12-31',bailleur:'',actif:true},
  {code:'ANGEMA',lib:'ANGEMA',deb:'2026-01-01',fin:'2099-12-01',bailleur:'',actif:true},
  {code:'COMPTA_ENTREPRISE',lib:'COMPTA ENTREPRISE',deb:'2026-01-01',fin:'2099-12-31',bailleur:'',actif:true},
  {code:'CPTHASN',lib:'COMPTA HASINA',deb:'2026-01-01',fin:'2028-12-31',bailleur:'',actif:true},
  {code:'CPTTPE',lib:'COMPTA TPE',deb:'2026-01-01',fin:'2040-12-31',bailleur:'',actif:true},
  {code:'DL',lib:'DATA LAB',deb:'2026-01-01',fin:'2099-12-31',bailleur:'',actif:true},
  {code:'FANIRY-DEMO',lib:'FNR-DEMO',deb:'2026-10-01',fin:'2026-12-31',bailleur:'',actif:true}
];
X.projF = {q:'',etat:'Tous les statuts'};
const projFr = iso => iso?iso.split('-').reverse().join('/'):'—';
const projSites = code => (X.sites||[]).filter(s=>s.projet===code);
xscr('/parametrage/projets','Projets',['Paramétrage','Projets'],'REFERENTIEL_GESTION',()=>{
  const F=X.projF, q=sansAccent(F.q.trim()), L=X.projets.map((p,i)=>[p,i]).sort((a,b)=>a[0].code.localeCompare(b[0].code)).filter(([p])=>(!q||sansAccent(p.code+' '+p.lib).includes(q))&&(F.etat==='Tous les statuts'||(F.etat==='Actifs')===p.actif));
  return '<div class="filters"><div class="f"><label>Recherche</label><input class="proj-q" style="width:320px" placeholder="Code ou libellé…" value="'+esc(F.q)+'" oninput="projRecherche(this)"></div>'
    +'<div class="f"><label>Statut</label>'+xsel(['Tous les statuts','Actifs','Inactifs'],F.etat,'X.projF.etat=this.value;render()','180px')+'</div></div>'
   +xgrid(xcard('Projets ('+L.length+')',
      xtable(['Code','Libellé','Date de début','Date de fin','Bailleur','Statut','Actions'],L.map(([p,i])=>[
        xb(p.code,'i'),'<b>'+esc(p.lib)+'</b>',projFr(p.deb),projFr(p.fin),esc(p.bailleur),xb(p.actif?'Actif':'Inactif',p.actif?'o':'w'),
        prmActs([['plus','Rattacher un site','projSiteNouveau('+i+')'],['eye','Voir','projVoir('+i+')'],['edit','Modifier',"modal('projet-form','"+i+"')"],['trash','Supprimer','projSupp('+i+')']])]),
        '<span>'+X.projets.filter(p=>p.actif).length+' actif(s) sur '+X.projets.length+' projet(s)</span>'),'c12'));
},{sub:'Paramétrage · projets, bailleurs et dates de réalisation (société de chantier)',acts:()=>xbtn('+ Nouveau projet',"modal('projet-form','')",'p')});
window.projRecherche = el => { const pos=el.selectionStart; X.projF.q=el.value; render();
  const i=document.querySelector('#pg .proj-q'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} } };
xmodal('projet-form',a=>{ const i=a===''?-1:+a, nw=i<0, p=nw?{code:'',lib:'',deb:'',fin:'',bailleur:'',actif:true}:X.projets[i];
  return {s:'m',t:nw?'Nouveau projet':'Modifier · '+p.code,
   b:'<div class="f"><label>Code <span class="req">*</span></label><input data-k="pjc" maxlength="50" value="'+esc(p.code)+'"'+(nw?'':' disabled')+' style="text-transform:uppercase">'
    +'<div class="mini" style="margin-top:4px">50 caractères maximum, enregistré en majuscules</div></div>'
   +'<div style="height:12px"></div>'+fld('Libellé',p.lib,{req:1,k:'pjl'})
   +'<div class="frow fr2" style="margin-top:12px"><div class="f"><label>Date de début <span class="req">*</span></label><input type="date" data-k="pjd" value="'+esc(p.deb)+'"></div>'
   +'<div class="f"><label>Date de fin <span class="req">*</span></label><input type="date" data-k="pjf" value="'+esc(p.fin)+'"></div></div>'
   +'<div class="f" style="margin-top:12px"><label>Bailleur <span class="req">*</span></label><select data-k="pjb"><option value="">Sélectionner un bailleur…</option>'
    +X.bailleurs.map(b=>'<option'+(b===p.bailleur?' selected':'')+'>'+esc(b)+'</option>').join('')+'</select></div>'
   +'<label class="perm" style="margin-top:12px"><input type="checkbox" data-k="pja"'+(p.actif?' checked':'')+'> <span>Projet actif</span></label>',
   f:xpied(1,'creerProjet('+i+')','Enregistrer')}; });
function creerProjet(i){ const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']').value.trim(), nw=i<0, code=g('pjc').toUpperCase();
  if(!code||!g('pjl')||!g('pjd')||!g('pjf')||!g('pjb')) return toast('Saisie incomplète','Code, libellé, dates et bailleur sont obligatoires.','err');
  if(X.projets.some((x,k)=>k!==i&&x.code===code)) return toast('Code déjà utilisé',code+' existe déjà.','err');
  if(g('pjf')<g('pjd')) return toast('Dates incohérentes','La date de fin précède la date de début.','err');
  const o={code:code,lib:g('pjl'),deb:g('pjd'),fin:g('pjf'),bailleur:g('pjb'),actif:m.querySelector('[data-k=pja]').checked};
  if(nw) X.projets.push(o); else X.projets[i]=o;
  xfin([nw?'Projet créé':'Projet modifié',o.code+' · '+o.lib]); }
window.projVoir = i => { const p=X.projets[i], s=projSites(p.code);
  toast(p.code+' · '+p.lib,'Du '+projFr(p.deb)+' au '+projFr(p.fin)+' · '+p.bailleur+' · '+(s.length?s.length+' site(s) : '+s.map(x=>x.nom).join(', '):'aucun site rattaché')); };
window.projSiteNouveau = i => { if(typeof siteEdit!=='function') return toast('Écran Site indisponible','Rattachez le projet depuis Paramétrage › Site.','warn');
  go('/parametrage/sites'); siteEdit(-1); X.siteForm.projet=X.projets[i].code; render(); };
window.projSupp = i => { const p=X.projets[i];
  if(projSites(p.code).length) return toast('Suppression impossible','Le projet « '+p.code+' » a des sites rattachés.','err');
  X.projets.splice(i,1); render(); toast('Projet supprimé',p.code+' · '+p.lib,'ok'); };

/* ═══ Sites (site de production / point de vente rattaché à un projet) ═══
   Liste + fenêtre de saisie, sur le modèle de l'écran Projets : code, libellé, ville, adresse, état, actions.
   Menu : Paramétrage › Organisation › Sites, juste après Projets (groupe PARAM_GROUPES défini dans ext-core.js). */
(function(){ const g=typeof PARAM_GROUPES!=='undefined'&&PARAM_GROUPES.find(x=>x[0]==='Organisation');
  if(g&&g[1].indexOf('/parametrage/sites')<0){ const i=g[1].indexOf('/parametrage/projets'); g[1].splice(i<0?0:i+1,0,'/parametrage/sites'); } })();
X.projActif = 'COMPTA_ENTREPRISE';
if(!X.sites||!X.sites.length) X.sites = [
  {code:'FNR',nom:'SITE FIANARANTSOA',ville:'FIANARANTSOA',adresse:'',actif:true,projet:'COMPTA_ENTREPRISE',defaut:false,depot:''},
  {code:'TNR',nom:'SITE ANTANANARIVO',ville:'ANTANANARIVO',adresse:'',actif:true,projet:'COMPTA_ENTREPRISE',defaut:false,depot:''},
  /* sites des dépôts de démo (DB.depots, ext-core.js) : la ville correspond au champ site des dépôts */
  {code:'ANA',nom:'SITE ANALAKELY',ville:'ANALAKELY',adresse:'',actif:true,projet:'COMPTA_ENTREPRISE',defaut:true,depot:'DEP-VENTE'},
  {code:'IVA',nom:'SITE IVATO',ville:'IVATO',adresse:'',actif:true,projet:'COMPTA_ENTREPRISE',defaut:false,depot:'DEP-IVATO'}
];
X.siteF = {q:'',etat:'Tous les états',pp:25,pg:1};
X.siteForm = {projet:X.projActif};
window.siteEdit = i => { X.siteForm = {projet:X.projActif}; modal('site-form',String(i<0?'':i)); };
/* « Site par défaut » et « Dépôt par défaut » : saisis dans la fenêtre du site, enregistrés sur le site (champs defaut, depot).
   Un seul site par défaut : en cocher un décoche les autres (creerSite).
   Dépôt par défaut = un dépôt actif du site (Paramétrage › Dépôts) ; vide tant que le site n'a pas de dépôt.
   Un site de cette liste correspond au site d'un dépôt par son code, son libellé ou sa ville. */
const siteNorm = v => sansAccent(String(v||'')).trim().toLowerCase();
window.siteEgal = (s,v) => !!v && [s.code,s.nom,s.ville].some(x=>x&&siteNorm(x)===siteNorm(v));
window.siteDepots = s => (DB.depots||[]).filter(d=>d.actif!==false&&siteEgal(s,d.site));
window.siteDefaut = s => !!s.defaut;
/* un dépôt enregistré mais devenu inactif ou rattaché à un autre site n'est plus affiché */
window.siteDepotDefaut = s => s.depot&&siteDepots(s).some(d=>d.c===s.depot) ? s.depot : '';
xscr('/parametrage/sites','Site',['Paramétrage','Site'],'REFERENTIEL_GESTION',()=>{
  const F=X.siteF, q=sansAccent(F.q.trim()),
    L=X.sites.map((s,i)=>[s,i]).filter(([s])=>s.projet===X.projActif&&(!q||sansAccent(s.code+' '+s.nom+' '+s.ville).includes(q))&&(F.etat==='Tous les états'||(F.etat==='Actifs')===s.actif)).sort((a,b)=>a[0].code.localeCompare(b[0].code)),
    nb=L.length, pages=Math.max(1,Math.ceil(nb/F.pp)), pg=Math.min(F.pg,pages), d=(pg-1)*F.pp, P=L.slice(d,d+F.pp);
  return '<div class="filters"><div class="f"><label>Recherche</label><input class="site-q" style="width:520px" placeholder="Code, libellé ou ville…" value="'+esc(F.q)+'" oninput="siteRecherche(this)"></div>'
    +'<div class="f"><label>État</label>'+xsel(['Tous les états','Actifs','Inactifs'],F.etat,'X.siteF.etat=this.value;X.siteF.pg=1;render()','220px')+'</div></div>'
   +xgrid(xcard('Sites ('+nb+')',
      xtable(['Code','Libellé','Ville','Adresse','Site par défaut','Dépôt par défaut','État','Actions'],P.map(([s,i])=>[
        xb(s.code,'i'),'<b>'+esc(s.nom)+'</b>',esc(s.ville),esc(s.adresse),
        siteDefaut(s)?xb('Oui','o'):xb('Non','n'),esc(siteDepotDefaut(s)),xb(s.actif?'Actif':'Inactif',s.actif?'o':'w'),
        prmActs([['plus','Ajouter un dépôt',"go('/parametrage/depots')"],['eye','Voir','siteVoir('+i+')'],['edit','Modifier',"modal('site-form','"+i+"')"],['trash','Supprimer','siteSupp('+i+')']])]),
        '<span>'+(nb?'Affichage de '+(d+1)+' à '+(d+P.length)+' sur '+nb+' élément(s)':'Aucun élément')+'</span>'
        +'<span style="margin-left:auto;display:flex;align-items:center;gap:8px"><label class="mini">Lignes par page</label>'+xsel(['10','25','50'],String(F.pp),'X.siteF.pp=+this.value;X.siteF.pg=1;render()','72px')
        +'<button class="b"'+(pg<=1?' disabled':'')+' onclick="X.siteF.pg='+(pg-1)+';render()">‹ Précédent</button>'
        +'<button class="b b-p" disabled>'+pg+'</button>'
        +'<button class="b"'+(pg>=pages?' disabled':'')+' onclick="X.siteF.pg='+(pg+1)+';render()">Suivant ›</button></span>'),'c12'));
},{sub:'Paramétrage · sites rattachés au projet : '+X.projActif,acts:()=>xbtn('+ Nouveau site',"siteEdit(-1)",'p')});
window.siteRecherche = el => { const pos=el.selectionStart; X.siteF.q=el.value; X.siteF.pg=1; render();
  const i=document.querySelector('#pg .site-q'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} } };
xmodal('site-form',a=>{ const i=a===''?-1:+a, nw=i<0, s=nw?{code:'',nom:'',ville:'',adresse:'',actif:true,defaut:false,depot:''}:X.sites[i], D=nw?[]:siteDepots(s);
  return {s:'m',t:nw?'Nouveau site':'Modifier le site',
   b:'<div class="f"><label>Code <span class="req">*</span></label><input data-k="stc" maxlength="20" value="'+esc(s.code)+'"'+(nw?'':' disabled')+' style="text-transform:uppercase">'
    +'<div class="mini" style="margin-top:4px">20 caractères maximum, enregistré en majuscules</div></div>'
   +'<div style="height:12px"></div>'+fld('Libellé',s.nom,{req:1,k:'stl'})
   +'<div style="height:12px"></div>'+fld('Ville',s.ville,{req:1,k:'stv'})
   +'<div style="height:12px"></div>'+fld('Adresse',s.adresse,{k:'sta'})
   +'<div class="f" style="margin-top:12px"><label>Dépôt par défaut</label><select data-k="std"'+(D.length?'':' disabled')+'><option value="">'+(D.length?'— Aucun —':'Aucun dépôt')+'</option>'
    +D.map(d=>'<option value="'+esc(d.c)+'"'+(d.c===s.depot?' selected':'')+'>'+esc(d.c+' — '+d.n)+'</option>').join('')+'</select>'
    +'<div class="mini" style="margin-top:4px">'+(D.length?'Dépôts actifs rattachés à ce site':'Aucun dépôt n\'existe encore pour ce site : créez-le dans Paramétrage › Dépôts')+'</div></div>'
   +'<label class="perm" style="margin-top:12px"><input type="checkbox" data-k="stp"'+(s.defaut?' checked':'')+'> <span>Site par défaut</span></label>'
   +'<label class="perm" style="margin-top:12px"><input type="checkbox" data-k="stt"'+(s.actif?' checked':'')+'> <span>Site actif</span></label>',
   f:xpied(1,'creerSite('+i+')','Enregistrer')}; });
function creerSite(i){ const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']').value.trim(), nw=i<0, code=g('stc').toUpperCase();
  if(!code||!g('stl')||!g('stv')) return toast('Saisie incomplète','Code, libellé et ville sont obligatoires.','err');
  if(X.sites.some((x,k)=>k!==i&&x.code===code)) return toast('Code déjà utilisé',code+' existe déjà.','err');
  const o={code:code,nom:g('stl'),ville:g('stv').toUpperCase(),adresse:g('sta'),actif:m.querySelector('[data-k=stt]').checked,projet:nw?X.siteForm.projet:X.sites[i].projet,
    defaut:m.querySelector('[data-k=stp]').checked,depot:g('std')};
  if(o.defaut) X.sites.forEach(x=>{ x.defaut=false; });   /* un seul site par défaut */
  if(nw) X.sites.push(o); else X.sites[i]=o;
  xfin([nw?'Site créé':'Site modifié',o.code+' · '+o.nom]); }
window.siteVoir = i => { const s=X.sites[i];
  toast(s.code+' · '+s.nom,s.ville+(s.adresse?' · '+s.adresse:'')+' · '+(s.actif?'Actif':'Inactif')+' · projet '+s.projet); };
window.siteSupp = i => { const s=X.sites[i];
  X.sites.splice(i,1); render(); toast('Site supprimé',s.code+' · '+s.nom,'ok'); };

/* ═══ Champ « Site » réutilisable : saisie automatique sur les sites créés dans Paramétrage › Sites ═══
   Affectation FACULTATIVE : champ vide (ou « — Aucun site — ») = caisse / élément non affecté à un site.
   Utilisation dans un formulaire (ex. Caisses, juste sous « Désignation ») :
     +'<div style="height:12px"></div>'+siteChamp(c.site,'csite')
   Utilisation à l'enregistrement :
     const st=siteLire(m,'csite'); if(!st.ok) return toast('Site introuvable','Choisissez un site de la liste ou laissez le champ vide.','err');
     o.site=st.code;   // '' = non affecté
   Affichage dans une liste : siteLibelle(c.site)  →  « TNR — SITE ANTANANARIVO » ou « — » */
window.SITE_AUCUN = '— Aucun site —';
window.siteLibelle = code => { const s=(X.sites||[]).find(x=>x.code===code); return s?s.code+' — '+s.nom:'—'; };
/* sites proposés : ceux du projet actif et actifs (le site déjà affecté reste proposé même s'il est devenu inactif) */
window.siteListe = cur => (X.sites||[]).filter(s=>s.projet===X.projActif&&(s.actif||s.code===cur)).sort((a,b)=>a.code.localeCompare(b.code));
window.siteChamp = (cur,k,opt) => { opt=opt||{}; const id='dl-'+k, v=(cur&&(X.sites||[]).some(s=>s.code===cur))?siteLibelle(cur):'';
  return '<div class="f"><label>'+(opt.label||'Site')+'</label>'
    +'<input data-k="'+k+'" list="'+id+'" autocomplete="off" placeholder="Tapez un code ou un nom de site… (facultatif)" value="'+esc(v)+'">'
    +'<datalist id="'+id+'"><option value="'+esc(SITE_AUCUN)+'">'+siteListe(cur).map(s=>'<option value="'+esc(siteLibelle(s.code))+'">').join('')+'</datalist>'
    +'<div class="mini" style="margin-top:4px">Facultatif : laissez vide pour ne rattacher aucun site</div></div>'; };
/* lecture du champ : {ok:true, code:'TNR'} · {ok:true, code:''} si non affecté · {ok:false} si saisie inconnue */
window.siteLire = (m,k) => { const el=m.querySelector('[data-k='+k+']'), v=el?el.value.trim():'';
  if(!v||v===SITE_AUCUN) return {ok:true,code:''};
  const n=sansAccent(v).toLowerCase(), s=siteListe('').find(x=>sansAccent(siteLibelle(x.code)).toLowerCase()===n||sansAccent(x.code).toLowerCase()===n)
    ||(X.sites||[]).find(x=>x.projet===X.projActif&&sansAccent(siteLibelle(x.code)).toLowerCase()===n);
  return s?{ok:true,code:s.code}:{ok:false}; };

/* ═══ Matrices d'importation (Paramétrage › Matrice) ═══
   Registre des modèles Excel d'import : pour chaque matrice, les colonnes (ordre, en-tête, présence dans le fichier).
   Les en-têtes saisis ici sont ceux du fichier « Télécharger matrice d'importation » et ceux reconnus à l'import.
   Bouton réutilisable dans les listes de consultation : matBtn('articles') · matBtn('ventes') · matBtn('tiers-clients')…
   API : matBtn(clé) · matTelecharger(clé) · matCols(clé) · matLabel(clé,champ) · matActive(clé,champ).
   Menu : Paramétrage, juste après « Modèles de mise en page » (groupe PARAM_GROUPES défini dans ext-core.js). */
(function(){ const R='/parametrage/matrices';
  /* libellé du menu : « Matrice » (ajouté aussi à la liste NAV pour que le menu n'affiche pas la route) */
  if(typeof NAV!=='undefined'){ const p=NAV.find(n=>n.id==='param'); if(p&&!p.sub.some(x=>x[1]===R)) p.sub.push(['Matrice',R]); }
  if(typeof PARAM_GROUPES==='undefined') return;
  if(PARAM_GROUPES.some(g=>g[1].indexOf(R)>=0)) return;
  const g=PARAM_GROUPES.find(x=>x[1].indexOf('/parametrage/modeles')>=0)||PARAM_GROUPES.find(x=>x[0]==='Organisation')||PARAM_GROUPES[PARAM_GROUPES.length-1];
  if(g){ const i=g[1].indexOf('/parametrage/modeles'); g[1].splice(i<0?g[1].length:i+1,0,R); } })();
const mc = (k,d,req) => ({k:k,d:d,h:d,on:true,req:!!req});
const MAT_MOD = ['Articles','Achats','Ventes','Stock','Tiers','Paramétrage'];
X.matSel = 'articles';
X.matrices = [
  {key:'articles',module:'Articles',lib:'Articles',file:'matrice-articles',sheet:'Articles',ligne:'article',
    cols:[mc('ref','Référence',1),mc('des','Désignation',1),mc('cb','Code-barres'),mc('nat','Nature'),mc('gam','Gamme'),mc('uni','Unité'),mc('pa','Prix d\'achat'),mc('pv','Prix de vente'),mc('tva','TVA (%)'),
      mc('cpa','Compte achat'),mc('cpv','Compte vente'),mc('suivi','Suivi de stock'),mc('lot','Gestion par lot'),mc('seuil','Seuil d\'alerte'),mc('actif','Actif')],
    ex:[{ref:'ART-00412',des:'Riz Makalioka 25 kg',cb:'3700123456789',nat:'Simple',gam:'GAM-001',uni:'Sac',pa:78000,pv:92000,tva:20,cpa:'60100',cpv:'70100',suivi:'Oui',lot:'Non',seuil:20,actif:'Oui'}],
    notes:['Référence : unique. Une référence déjà existante est mise à jour.','Gamme : identifiant d\'une gamme du catalogue (ex. GAM-001).','Suivi de stock, Gestion par lot, Actif : Oui / Non.']},
  {key:'achats',module:'Achats',lib:'Documents d\'achat (lignes)',file:'matrice-documents-achat',sheet:'Achats',ligne:'ligne de document',
    cols:[mc('num','N° document',1),mc('date','Date',1),mc('tiers','Fournisseur',1),mc('ref','Référence article',1),mc('des','Désignation'),mc('qte','Quantité',1),mc('pu','Prix unitaire'),mc('rem','Remise (%)'),mc('tva','TVA (%)'),mc('dep','Dépôt')],
    ex:[{num:'CF-0001',date:'02/12/2026',tiers:'FOU-0001',ref:'ART-00412',des:'Riz Makalioka 25 kg',qte:40,pu:78000,rem:0,tva:20,dep:'DEP-PRINCIPAL'}],
    notes:['Les lignes portant le même N° document sont regroupées dans un seul document.','Date au format JJ/MM/AAAA. Fournisseur : code du tiers.']},
  {key:'ventes',module:'Ventes',lib:'Documents de vente (lignes)',file:'matrice-documents-vente',sheet:'Ventes',ligne:'ligne de document',
    cols:[mc('num','N° document',1),mc('date','Date',1),mc('tiers','Client',1),mc('ref','Référence article',1),mc('des','Désignation'),mc('qte','Quantité',1),mc('pu','Prix unitaire'),mc('rem','Remise (%)'),mc('tva','TVA (%)'),mc('dep','Dépôt')],
    ex:[{num:'FV-0001',date:'02/12/2026',tiers:'CLI-000142',ref:'ART-00412',des:'Riz Makalioka 25 kg',qte:10,pu:92000,rem:0,tva:20,dep:'DEP-PRINCIPAL'}],
    notes:['Les lignes portant le même N° document sont regroupées dans un seul document.','Date au format JJ/MM/AAAA. Client : code du tiers.']},
  {key:'stock',module:'Stock',lib:'Inventaire / stock initial',file:'matrice-stock',sheet:'Stock',ligne:'article par dépôt',
    cols:[mc('dep','Dépôt',1),mc('ref','Référence article',1),mc('des','Désignation'),mc('qte','Quantité',1),mc('lot','N° de lot'),mc('per','Date de péremption'),mc('cu','Coût unitaire')],
    ex:[{dep:'DEP-PRINCIPAL',ref:'ART-00412',des:'Riz Makalioka 25 kg',qte:120,lot:'',per:'',cu:78000}],
    notes:['Une ligne par article et par dépôt (et par lot si l\'article est géré par lot).','Date de péremption au format JJ/MM/AAAA.']},
  {key:'tiers-clients',module:'Tiers',lib:'Clients',file:'matrice-clients',sheet:'Clients',ligne:'client',
    cols:[mc('code','Code',1),mc('nom','Raison sociale',1),mc('nif','NIF'),mc('stat','STAT'),mc('adr','Adresse'),mc('ville','Ville'),mc('tel','Téléphone'),mc('mail','Email'),mc('pay','Mode de paiement'),mc('plaf','Plafond de crédit'),mc('actif','Actif')],
    ex:[{code:'CLI-000142',nom:'EPICERIE MAHAMASINA',nif:'',stat:'',adr:'Lot 12 Mahamasina',ville:'ANTANANARIVO',tel:'034 00 000 00',mail:'',pay:'Espèces',plaf:0,actif:'Oui'}],
    notes:['Code : unique. Un code déjà existant est mis à jour.','Actif : Oui / Non.']},
  {key:'tiers-fournisseurs',module:'Tiers',lib:'Fournisseurs',file:'matrice-fournisseurs',sheet:'Fournisseurs',ligne:'fournisseur',
    cols:[mc('code','Code',1),mc('nom','Raison sociale',1),mc('nif','NIF'),mc('stat','STAT'),mc('adr','Adresse'),mc('ville','Ville'),mc('tel','Téléphone'),mc('mail','Email'),mc('delai','Délai de paiement (jours)'),mc('actif','Actif')],
    ex:[{code:'FOU-0001',nom:'SOCIETE RIZ DU LAC',nif:'',stat:'',adr:'',ville:'ANTSIRABE',tel:'',mail:'',delai:30,actif:'Oui'}],
    notes:['Code : unique. Un code déjà existant est mis à jour.','Actif : Oui / Non.']},
  /* pc et cj : mêmes champs que l'import de Comptabilité (ext-compta.js) — leurs en-têtes sont repris au téléchargement et à la lecture du fichier */
  {key:'pc',module:'Paramétrage',lib:'Plan comptable',file:'matrice-plan-comptable',sheet:'Plan comptable',ligne:'compte',
    cols:[mc('code','Code',1),mc('lib','Libellé',1),mc('sup','Racine'),mc('actif','Actif'),mc('an','Solde AN'),mc('sa','Sans analytique'),mc('tiers','Tiers'),mc('imm','Immobilisations'),mc('let_','Lettrage'),mc('a0','Axe 1'),mc('a1','Axe 2'),mc('a2','Axe 3')],ex:[],notes:[]},
  {key:'cj',module:'Paramétrage',lib:'Codes journaux',file:'matrice-codes-journaux',sheet:'Codes journaux',ligne:'journal',
    cols:[mc('code','Code',1),mc('lib','Libellé',1),mc('type','Type'),mc('nature','Nature'),mc('cpt','Compte associé'),mc('auto','Numérotation auto'),mc('pre','Préfixe'),mc('sep','Séparateur'),mc('lg','Longueur'),mc('suf','Suffixe'),mc('dn','Dernier numéro'),mc('drf','Exclure DRF'),mc('st','Statut')],ex:[],notes:[]},
  {key:'gammes',module:'Paramétrage',lib:'Gammes d\'articles',file:'matrice-gammes',sheet:'Gammes',ligne:'gamme',
    cols:[mc('id','Identifiant',1),mc('lib','Libellé',1),mc('desc','Description'),mc('fam','Catégorie',1),mc('actif','Actif')],
    ex:[{id:'GAM-010',lib:'Produits laitiers',desc:'Lait, fromage, yaourts',fam:'Alimentaire',actif:'Oui'}],
    notes:['Identifiant : unique. Actif : Oui / Non.']},
  {key:'sites',module:'Paramétrage',lib:'Sites',file:'matrice-sites',sheet:'Sites',ligne:'site',
    cols:[mc('code','Code',1),mc('nom','Libellé',1),mc('ville','Ville',1),mc('adresse','Adresse'),mc('actif','Actif')],
    ex:[{code:'TNR',nom:'SITE ANTANANARIVO',ville:'ANTANANARIVO',adresse:'',actif:'Oui'}],
    notes:['Code : 20 caractères maximum, converti en majuscules. Actif : Oui / Non.']}
];
X.matrices.forEach(m=>m.cols.forEach((c,i)=>{ c.o=i; }));   /* ordre par défaut, pour la réinitialisation */
const matDef = k => X.matrices.find(m=>m.key===k);
/* Format et exemple de chaque colonne : texte, ou fonction évaluée à l'ouverture de la fenêtre (valeurs réelles du catalogue). */
const MAT_ART = {
  ref:['Texte, 20 caractères au plus. Unique : une référence existante est mise à jour.','ART-00412'],
  des:['Texte, 120 caractères au plus.','Riz Makalioka 25 kg'],
  cb:['Chiffres uniquement, 8 à 14 chiffres (EAN). Unique parmi les articles et les conditionnements.','3700123456789'],
  nat:['Texte : nature de l\'article (ex. Simple).','Simple'],
  gam:[()=>typeof CAT_GAMMES!=='undefined'?'Identifiant d\'une gamme existante : '+CAT_GAMMES.slice(0,4).map(g=>g.id).join(', ')+(CAT_GAMMES.length>4?'…':'')+'.':'Identifiant d\'une gamme existante (ex. GAM-001).','GAM-001'],
  uni:[()=>typeof CAT_UNITES!=='undefined'?'Abréviation d\'une unité de mesure existante : '+CAT_UNITES.slice(0,6).map(u=>u.abreg).join(', ')+(CAT_UNITES.length>6?'…':'')+'.':'Abréviation d\'une unité existante (ex. sac, kg, pce).','sac'],
  pa:['Nombre ≥ 0, sans séparateur de milliers (ex. 78000 ou 78000,50). Exprimé dans l\'unité d\'achat.','78000'],
  pv:['Nombre ≥ 0, sans séparateur de milliers.','92000'],
  tva:['Taux en %, de 0 à 100. Doit correspondre à un code taxe existant.','20'],
  cpa:['Numéro d\'un compte de classe 6 existant au plan comptable.','60100'],
  cpv:['Numéro d\'un compte de classe 7 existant au plan comptable.','70100'],
  suivi:['Oui ou Non.','Oui'],
  lot:['Oui ou Non. Oui exige Suivi de stock = Oui.','Non'],
  seuil:['Nombre entier ≥ 0, en unité de vente.','20'],
  actif:['Oui ou Non.','Oui']
};
const matNorm = s => sansAccent(String(s==null?'':s).trim().toLowerCase()).replace(/\s+/g,' ');
const matLabelOf = m => m.module+' › '+m.lib;
const matInfo = {
  articles:'Contrôle à l\'import : une référence déjà existante met à jour la fiche (elle n\'est pas dupliquée). Une référence en double dans le fichier, ou un code-barres déjà utilisé par un autre article, est refusé.'
};
const matFmt = (m,c) => { let f=c.f!==undefined?c.f:(MAT_ART_OF(m,c)[0]); return typeof f==='function'?f():f; };
const matEx  = (m,c) => { const e=c.e!==undefined?c.e:MAT_ART_OF(m,c)[1]; return e==null?'':e; };
function MAT_ART_OF(m,c){ if(m.key==='articles'&&MAT_ART[c.k]) return MAT_ART[c.k];
  const ex=(m.ex&&m.ex[0]&&m.ex[0][c.k]); return [c.k==='actif'?'Oui ou Non.':'Texte.', ex==null?'':ex]; }

window.matCols   = k => { const m=matDef(k); return m?m.cols.filter(c=>c.on).map(c=>({k:c.k,h:c.h})):null; };
window.matLabel  = (k,f) => { const m=matDef(k), c=m&&m.cols.find(x=>x.k===f); return c?c.h:undefined; };
window.matActive = (k,f) => { const m=matDef(k), c=m&&m.cols.find(x=>x.k===f); return c?c.on:true; };
window.matBtn = (k,lib) => '<button class="b mat-dl" onclick="modal(\'matrice\',\''+k+'\')" title="Ouvrir la matrice d\'importation : colonnes, formats, modèle Excel" style="display:inline-flex;align-items:center;gap:8px;background:#e9f8f0;border:1px solid #2fb37a;color:#0f7a4f;font-weight:600">'
  +'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'
  +(lib||'Matrice d\'importation')+'</button>';
let matSxP = null;
const matLoadSX = () => window.XLSX ? Promise.resolve(window.XLSX) : (matSxP = matSxP || new Promise((res,rej)=>{
  const s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  s.onload=()=>window.XLSX?res(window.XLSX):rej(new Error('Bibliothèque Excel indisponible'));
  s.onerror=()=>{ matSxP=null; rej(new Error('Bibliothèque Excel non chargée (connexion ?)')); };
  document.head.appendChild(s); }));
const matSave = (name,blob) => { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); };
const matCsv = aoa => '\ufeff'+aoa.map(r=>r.map(c=>{ const s=String(c==null?'':c); return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }).join(';')).join('\r\n');
window.matTelecharger = k => { const m=matDef(k); if(!m) return toast('Matrice introuvable',String(k),'err');
  /* Plan comptable et codes journaux : modèle complet (exemples + instructions) fourni par Comptabilité, avec les en-têtes paramétrés ici */
  if((k==='pc'||k==='cj') && typeof window[k+'Matrice']==='function') return window[k+'Matrice']();
  const cols=m.cols.filter(c=>c.on); if(!cols.length) return toast('Matrice vide','Aucune colonne n\'est incluse dans « '+m.lib+' ».','err');
  const aoa=[cols.map(c=>c.h)].concat([cols.map(c=>m.ex[0]&&m.ex[0][c.k]!=null?m.ex[0][c.k]:matEx(m,c))]),
    notes=['MATRICE D\'IMPORT — '+m.lib.toUpperCase(),'• Une ligne par '+m.ligne+'. Ne modifiez pas la ligne d\'en-tête ; la ligne d\'exemple peut être remplacée ou supprimée.',
      '• Colonnes obligatoires : '+cols.filter(c=>c.req).map(c=>c.h).join(', ')+'.'].concat(m.notes.map(x=>'• '+x));
  matLoadSX().then(S=>{ const wb=S.utils.book_new(), ws=S.utils.aoa_to_sheet(aoa);
    ws['!cols']=cols.map(c=>({wch:Math.max(c.h.length+3,14)})); S.utils.book_append_sheet(wb,ws,m.sheet);
    const wi=S.utils.aoa_to_sheet(notes.map(x=>[x])); wi['!cols']=[{wch:120}]; S.utils.book_append_sheet(wb,wi,'Instructions');
    const wc=S.utils.aoa_to_sheet([['Colonne','Obligatoire','Format / valeurs acceptées','Exemple']].concat(cols.map(c=>[c.h,c.req?'Oui':'Non',matFmt(m,c),matEx(m,c)]))); wc['!cols']=[{wch:28},{wch:12},{wch:80},{wch:22}]; S.utils.book_append_sheet(wb,wc,'Colonnes');
    S.writeFile(wb,m.file+'.xlsx'); toast('Matrice téléchargée',m.file+'.xlsx · modèle d\'import avec exemple','ok');
  }).catch(()=>{ matSave(m.file+'.csv',new Blob([matCsv(aoa)],{type:'text/csv;charset=utf-8'}));
    toast('Matrice téléchargée (CSV)',m.file+'.csv · la bibliothèque Excel est indisponible','ok'); }); };
xscr('/parametrage/matrices','Matrice',['Paramétrage','Matrice'],'REFERENTIEL_GESTION',()=>{
  const m=matDef(X.matSel)||X.matrices[0], act=m.cols.filter(c=>c.on), nbMod=m.cols.filter(c=>c.h!==c.d).length;
  const lignes=m.cols.map((c,i)=>[
    '<span style="display:inline-flex;gap:4px"><button class="b" style="padding:0 8px"'+(i===0?' disabled':'')+' title="Monter" onclick="matMove(\''+m.key+'\','+i+',-1)">▲</button>'
      +'<button class="b" style="padding:0 8px"'+(i===m.cols.length-1?' disabled':'')+' title="Descendre" onclick="matMove(\''+m.key+'\','+i+',1)">▼</button></span>',
    '<span class="mini">'+esc(c.k)+'</span>'+(c.req?' '+xb('Obligatoire','w'):''),
    esc(c.d),
    '<input style="width:240px" maxlength="60" value="'+esc(c.h)+'" onchange="matHead(\''+m.key+'\','+i+',this.value)">'+(c.h!==c.d?' '+xb('Modifié','i'):''),
    '<label class="perm" style="margin:0"><input type="checkbox"'+(c.on?' checked':'')+(c.req?' disabled':'')+' onchange="matOn(\''+m.key+'\','+i+',this.checked)"> <span>'+(c.on?'Incluse':'Exclue')+'</span></label>']);
  return xnote('Chaque matrice d\'importation est un modèle Excel à télécharger depuis les listes de consultation (bouton <b>Télécharger matrice d\'importation</b>). Ici, vous définissez <b>l\'ordre</b>, le <b>nom de l\'en-tête</b> de chaque colonne et sa <b>présence</b> dans le fichier. Les colonnes obligatoires ne peuvent pas être exclues.')
   +'<div class="filters"><div class="f"><label>Matrice</label>'+xsel(X.matrices.map(matLabelOf),matLabelOf(m),'matSel(this.value)','340px')+'</div>'
   +(nbMod?'<div class="f" style="justify-content:flex-end">'+xb(nbMod+' en-tête(s) modifié(s)','i')+'</div>':'')+'</div>'
   +xgrid(xcard('En-têtes de colonnes · '+matLabelOf(m),
      xtable(['Ordre','Champ','En-tête par défaut','En-tête dans la matrice','Colonne'],lignes,'<span>'+act.length+' colonne(s) incluse(s) sur '+m.cols.length+'</span>'),'c12'))
   +xgrid(xcard('Aperçu de la ligne d\'en-tête du fichier','<div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 0">'
      +(act.length?act.map(c=>'<span style="border:1px solid var(--line);border-radius:6px;padding:4px 10px;font-weight:600;font-size:12.5px">'+esc(c.h)+'</span>').join(''):'<span class="mini">Aucune colonne incluse</span>')+'</div>','c12'));
},{sub:'Paramétrage · en-têtes des colonnes des matrices d\'importation (articles, achats, ventes, stock, tiers, paramétrages)',
   acts:()=>matBtn(X.matSel)+xbtn('Réinitialiser',"matReset()",'s')});
window.matSel = lib => { const m=X.matrices.find(x=>matLabelOf(x)===lib); if(m){ X.matSel=m.key; render(); } };
window.matHead = (key,i,v) => { const m=matDef(key), c=m.cols[i], h=String(v).trim();
  if(!h){ render(); return toast('En-tête vide','Saisissez un nom de colonne.','err'); }
  if(m.cols.some((x,k)=>k!==i&&x.on&&matNorm(x.h)===matNorm(h))){ render(); return toast('En-tête en double','« '+h+' » est déjà utilisé dans cette matrice.','err'); }
  c.h=h; render(); toast('En-tête enregistré',m.lib+' · '+c.d+' → '+h,'ok'); };
window.matOn = (key,i,on) => { const m=matDef(key), c=m.cols[i];
  if(!on&&c.req){ render(); return toast('Colonne obligatoire','« '+c.h+' » ne peut pas être exclue de la matrice.','err'); }
  if(on&&m.cols.some((x,k)=>k!==i&&x.on&&matNorm(x.h)===matNorm(c.h))){ render(); return toast('En-tête en double','Renommez « '+c.h+' » avant de l\'inclure.','err'); }
  c.on=!!on||c.req; render(); toast(c.on?'Colonne incluse':'Colonne exclue',m.lib+' · '+c.h,'ok'); };
window.matMove = (key,i,d) => { const m=matDef(key), j=i+d; if(j<0||j>=m.cols.length) return; const t=m.cols[i]; m.cols[i]=m.cols[j]; m.cols[j]=t; render(); };
window.matReset = () => { const m=matDef(X.matSel); if(!m) return; m.cols.forEach(c=>{ c.h=c.d; c.on=true; }); m.cols.sort((x,y)=>x.o-y.o);
  render(); toast('Matrice réinitialisée',m.lib+' · en-têtes et colonnes par défaut','ok'); };

/* ── Fenêtre « Importer — <menu> » : générée à partir de la matrice (colonnes, obligatoire, format, exemple) ── */
const matPill = req => req
  ? '<span style="display:inline-block;padding:2px 10px;border-radius:999px;font-size:11px;font-weight:700;background:#fde8ea;color:#c0344a">Oui</span>'
  : '<span style="display:inline-block;padding:2px 10px;border-radius:999px;font-size:11px;font-weight:700;background:#eceff4;color:#566075">Non</span>';
const matRows = m => m.cols.filter(c=>c.on).map(c=>({h:c.h,req:c.req,f:matFmt(m,c),e:matEx(m,c)}));
if(typeof MODALS!=='undefined') MODALS['matrice'] = k => { const m=matDef(k)||X.matrices[0], R=matRows(m), nbReq=R.filter(r=>r.req).length;
  return {s:'l',t:'Importer — '+m.lib,b:
    '<p style="margin:0 0 12px;color:var(--ink-2);font-size:12.5px;line-height:1.5">Le fichier (Excel .xlsx ou CSV) doit comporter une <b>première ligne d\'en-têtes</b> avec les colonnes ci-dessous. Téléchargez le modèle : il contient ces colonnes, une ligne d\'exemple et les instructions. Les en-têtes se paramètrent dans <b>Paramétrage › Matrice</b>.</p>'
    +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">'
      +'<input id="mat-q" placeholder="Rechercher dans la liste…" oninput="matFiltre()" style="width:230px">'
      +'<select id="mat-o" onchange="matFiltre()"><option value="">Toutes les colonnes</option><option value="1">Obligatoires</option><option value="0">Facultatives</option></select>'
      +'<button class="b b-s" onclick="matCsvListe(\''+m.key+'\')">Exporter CSV</button>'
      +'<span id="mat-n" class="mini" style="margin-left:4px">'+R.length+' colonne(s) · '+nbReq+' obligatoire(s)</span></div>'
    +'<div style="max-height:44vh;overflow:auto;border:1px solid var(--line);border-radius:8px"><table class="tbl" id="mat-t" style="width:100%"><thead><tr><th>Colonne</th><th>Obligatoire</th><th>Format / valeurs acceptées</th><th>Exemple</th></tr></thead><tbody>'
    +R.map(r=>'<tr data-req="'+(r.req?1:0)+'"><td><b>'+esc(r.h)+'</b></td><td>'+matPill(r.req)+'</td><td>'+esc(r.f)+'</td><td class="mono" style="font-size:12px">'+(r.e===''?'<span class="mini">(vide)</span>':esc(r.e))+'</td></tr>').join('')
    +'</tbody></table></div>'
    +(matInfo[m.key]?'<div class="note note-w" style="margin-top:12px"><div>'+esc(matInfo[m.key])+'</div></div>':'')
    +'<div id="mat-res" style="margin-top:12px"></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-s" onclick="matTelecharger(\''+m.key+'\')">Télécharger le modèle Excel</button> '
     +'<button class="b b-p" onclick="matFichier(\''+m.key+'\')">Choisir un fichier…</button></div>'}; };
window.matFiltre = () => { const q=matNorm((document.getElementById('mat-q')||{}).value||''), o=(document.getElementById('mat-o')||{}).value||'', t=document.getElementById('mat-t'); if(!t) return;
  let n=0; [...t.tBodies[0].rows].forEach(tr=>{ const ok=(!q||matNorm(tr.innerText).includes(q))&&(o===''||tr.dataset.req===o); tr.style.display=ok?'':'none'; if(ok) n++; });
  const el=document.getElementById('mat-n'); if(el) el.textContent=n+' colonne(s) affichée(s)'; };
window.matCsvListe = k => { const m=matDef(k); matSave(m.file+'-colonnes.csv',new Blob([matCsv([['Colonne','Obligatoire','Format / valeurs acceptées','Exemple']].concat(matRows(m).map(r=>[r.h,r.req?'Oui':'Non',r.f,r.e])))],{type:'text/csv;charset=utf-8'}));
  toast('Liste exportée',m.file+'-colonnes.csv','ok'); };
/* Contrôle du fichier choisi : en-têtes reconnus, colonnes obligatoires présentes, lignes incomplètes, doublons sur la 1re colonne. */
window.matFichier = k => { const m=matDef(k), inp=document.createElement('input'); inp.type='file'; inp.accept='.xlsx,.xls,.csv';
  inp.onchange = () => { const f=inp.files[0]; if(!f) return; const res=document.getElementById('mat-res'); if(res) res.innerHTML='<div class="note note-i"><div>Lecture de « '+esc(f.name)+' »…</div></div>';
    const rd=new FileReader(); rd.onload=()=>matLoadSX().then(S=>{
      const wb=S.read(rd.result,{type:'array'}), aoa=S.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:'',raw:false}).filter(r=>r.some(c=>String(c).trim()!==''));
      const cols=m.cols.filter(c=>c.on), head=(aoa[0]||[]).map(matNorm), idx={}; cols.forEach(c=>{ const i=head.indexOf(matNorm(c.h)); if(i>=0) idx[c.k]=i; });
      const manq=cols.filter(c=>c.req&&idx[c.k]===undefined).map(c=>c.h), inc=(aoa[0]||[]).filter(h=>String(h).trim()&&!cols.some(c=>matNorm(c.h)===matNorm(h))).map(String), L=aoa.slice(1);
      const inc2=[]; L.forEach((r,n)=>{ const vides=cols.filter(c=>c.req&&idx[c.k]!==undefined&&String(r[idx[c.k]]).trim()==='').map(c=>c.h); if(vides.length) inc2.push('ligne '+(n+2)+' : '+vides.join(', ')); });
      const kc=cols[0], seen={}, dbl=[]; if(kc&&idx[kc.k]!==undefined) L.forEach((r,n)=>{ const v=String(r[idx[kc.k]]).trim(); if(!v) return; if(seen[v]) dbl.push(v+' (lignes '+seen[v]+' et '+(n+2)+')'); else seen[v]=n+2; });
      const err=manq.length||inc2.length||dbl.length, li=a=>'<ul style="margin:6px 0 0 18px;padding:0">'+a.slice(0,5).map(x=>'<li>'+esc(x)+'</li>').join('')+(a.length>5?'<li>… et '+(a.length-5)+' autre(s)</li>':'')+'</ul>';
      if(res) res.innerHTML='<div class="note '+(err?'note-w':'note-i')+'"><div><b>'+esc(f.name)+'</b> · '+L.length+' ligne(s) de données.'
        +(manq.length?'<br>Colonne(s) obligatoire(s) absente(s) :'+li(manq):'')
        +(inc2.length?'<br>Lignes incomplètes ('+inc2.length+') :'+li(inc2):'')
        +(dbl.length?'<br>Doublons sur « '+esc(kc.h)+' » ('+dbl.length+') :'+li(dbl):'')
        +(inc.length?'<br>Colonne(s) non reconnue(s), ignorée(s) : '+esc(inc.join(', ')):'')
        +(err?'':'<br>Contrôle réussi. L\'import des données n\'est pas encore branché dans la maquette.')+'</div></div>';
    }).catch(e=>{ if(res) res.innerHTML='<div class="note note-w"><div>'+esc(e.message||'Fichier illisible')+'</div></div>'; });
    rd.readAsArrayBuffer(f); };
  inp.click(); };

/* ═══ Plans analytiques (comptabilité analytique) ═══
   Plans (axes) : code, intitulé, actif ; sections de chaque plan (SECTIONS_ANA, ext-catalogue-plus.js) : code à 5 chiffres, libellé, plan, actif.
   Seuls les plans actifs d'ici sont proposés dans Informations générales des pièces (Plan analytique, puis Section analytique).
   Menu : Comptabilité › Plan et journaux › Plans analytiques, juste sous Plan comptable (sous-menu défini dans ext-menus-groupes.js).
   L'ancienne route /parametrage/plans-analytiques renvoie vers la nouvelle. */
(function(){ const R='/comptabilite/plans-analytiques';
  if(typeof NAV==='undefined') return; const m=NAV.find(n=>n.id==='compta'); if(!m || m.sub.some(x=>x[1]===R)) return;
  const i=m.sub.findIndex(x=>x[1]==='/comptabilite/plan-comptable'); m.sub.splice(i<0?m.sub.length:i+1,0,['Plans analytiques',R]); })();
xscr('/parametrage/plans-analytiques','Plans analytiques',['Comptabilité','Plans analytiques'],'COMPTA_CONSULTATION',()=>{ setTimeout(()=>go('/comptabilite/plans-analytiques'),0); return ''; });
var PLANS_ANA = [
  {code:'SERV', lib:'Service',      actif:true},
  {code:'PROJ', lib:'Projet',       actif:true},
  {code:'GEO',  lib:'Géographique', actif:true},
  {code:'BUDG', lib:'Budget',       actif:false}
];
X.paF = {plan:'', q:''};
const paSections = () => typeof SECTIONS_ANA!=='undefined' ? SECTIONS_ANA : [];
const paNom = c => (PLANS_ANA.find(p=>p.code===c)||{}).lib || c;
xscr('/comptabilite/plans-analytiques','Plans analytiques',['Comptabilité','Plans analytiques'],'COMPTA_CONSULTATION',()=>{
  const F=X.paF, q=sansAccent(F.q.trim()), S=paSections().map((s,i)=>[s,i]).filter(([s])=>(!F.plan||s.plan===F.plan)&&(!q||sansAccent(s.code+' '+s.lib).includes(q)));
  return xgrid(xcard('Plans analytiques ('+PLANS_ANA.length+')',
      xtable(['Code','Intitulé','Sections','Statut','Actions'],PLANS_ANA.map((p,i)=>[
        xb(p.code,'i'),'<b>'+esc(p.lib)+'</b>',paSections().filter(s=>s.plan===p.code).length,xb(p.actif?'Actif':'Inactif',p.actif?'o':'w'),
        prmActs([['plus','Ajouter une section',"modal('pa-section','|"+p.code+"')"],['eye','Voir les sections',"X.paF.plan='"+p.code+"';render()"],['edit','Modifier',"modal('pa-plan','"+i+"')"],['trash','Supprimer','paSupp('+i+')']])]),
      '<span>'+PLANS_ANA.filter(p=>p.actif).length+' plan(s) actif(s) : seuls ceux-ci sont proposés dans les pièces</span>'),'c12')
    +xcard('Sections analytiques ('+S.length+')',
      '<div class="filters"><div class="f"><label>Plan</label>'+xsel([['','Tous les plans']].concat(PLANS_ANA.map(p=>[p.code,p.code+' · '+p.lib])),F.plan,'X.paF.plan=this.value;render()','220px')+'</div>'
      +'<div class="f"><label>Recherche</label><input class="pa-q" style="width:280px" placeholder="Code ou libellé…" value="'+esc(F.q)+'" oninput="paRecherche(this)"></div></div>'
      +xtable(['Code','Libellé','Plan','Statut','Actions'],S.map(([s,i])=>[
        '<b class="mono">'+esc(s.code)+'</b>',esc(s.lib),esc(s.plan+' · '+paNom(s.plan)),xb(s.actif!==false?'Active':'Inactive',s.actif!==false?'o':'w'),
        prmActs([['edit','Modifier',"modal('pa-section','"+i+"|')"],['trash','Supprimer','paSectSupp('+i+')']])])),'c12'));
},{sub:'Comptabilité · axes de la comptabilité analytique et leurs sections, repris dans les informations générales des pièces',acts:()=>xbtn('+ Nouveau plan',"modal('pa-plan','')",'s')+' '+xbtn('+ Nouvelle section',"modal('pa-section','|'+(X.paF.plan||''))",'p')});
window.paRecherche = el => { const pos=el.selectionStart; X.paF.q=el.value; render();
  const i=document.querySelector('#pg .pa-q'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} } };
xmodal('pa-plan',a=>{ const i=a===''?-1:+a, nw=i<0, p=nw?{code:'',lib:'',actif:true}:PLANS_ANA[i];
  return {s:'m',t:nw?'Nouveau plan analytique':'Modifier · '+p.code,
   b:'<div class="frow fr2"><div class="f"><label>Code <span class="req">*</span></label><input data-k="pac" maxlength="10" value="'+esc(p.code)+'"'+(nw?'':' disabled')+' style="text-transform:uppercase"></div>'
    +'<div class="f"><label>Intitulé <span class="req">*</span></label><input data-k="pal" maxlength="60" value="'+esc(p.lib)+'"></div></div>'
    +'<label class="perm" style="margin-top:12px"><input type="checkbox" data-k="paa"'+(p.actif?' checked':'')+'> <span>Plan actif (proposé dans les pièces)</span></label>',
   f:xpied(1,'paEnr('+i+')','Enregistrer')}; });
window.paEnr = i => { const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']').value.trim(), code=g('pac').toUpperCase().replace(/\s/g,'');
  if(!code||!g('pal')) return toast('Saisie incomplète','Code et intitulé sont obligatoires.','err');
  if(PLANS_ANA.some((x,k)=>k!==i&&x.code===code)) return toast('Code déjà utilisé',code+' existe déjà.','err');
  const o={code:code,lib:g('pal'),actif:m.querySelector('[data-k=paa]').checked};
  if(i<0) PLANS_ANA.push(o); else PLANS_ANA[i]=o;
  xfin([i<0?'Plan créé':'Plan modifié',o.code+' · '+o.lib]); };
window.paSupp = i => { const p=PLANS_ANA[i];
  if(paSections().some(s=>s.plan===p.code)) return toast('Suppression impossible','Le plan « '+p.code+' » a des sections : rendez-le inactif.','err');
  PLANS_ANA.splice(i,1); render(); toast('Plan supprimé',p.code+' · '+p.lib,'ok'); };
/* arg : « index|plan » (index vide = nouvelle section, plan proposé par défaut) */
xmodal('pa-section',a=>{ const [ix,pl]=String(a).split('|'), i=ix===''?-1:+ix, nw=i<0, s=nw?{code:'',lib:'',plan:pl||'',actif:true}:paSections()[i];
  return {s:'m',t:nw?'Nouvelle section analytique':'Modifier · '+s.code,
   b:'<div class="frow fr2"><div class="f"><label>Code <span class="req">*</span></label><input data-k="psc" maxlength="5" inputmode="numeric" value="'+esc(s.code)+'"'+(nw?'':' disabled')+' class="mono">'
    +'<div class="mini" style="margin-top:4px">5 chiffres, ex. 20173</div></div>'
    +'<div class="f"><label>Plan analytique <span class="req">*</span></label><select data-k="psp"><option value="">Sélectionner un plan…</option>'
    +PLANS_ANA.map(p=>'<option value="'+esc(p.code)+'"'+(p.code===s.plan?' selected':'')+'>'+esc(p.code+' · '+p.lib+(p.actif?'':' (inactif)'))+'</option>').join('')+'</select></div></div>'
    +'<div class="f" style="margin-top:12px"><label>Libellé <span class="req">*</span></label><input data-k="psl" maxlength="80" value="'+esc(s.lib)+'"></div>'
    +'<label class="perm" style="margin-top:12px"><input type="checkbox" data-k="psa"'+(s.actif!==false?' checked':'')+'> <span>Section active</span></label>',
   f:xpied(1,'paSectEnr('+i+')','Enregistrer')}; });
window.paSectEnr = i => { const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']').value.trim(), code=g('psc');
  if(!code||!g('psl')||!g('psp')) return toast('Saisie incomplète','Code, plan et libellé sont obligatoires.','err');
  if(!/^\d{5}$/.test(code)) return toast('Code invalide','Le code de section compte 5 chiffres (ex. 20173).','err');
  if(paSections().some((x,k)=>k!==i&&x.code===code)) return toast('Code déjà utilisé',code+' existe déjà.','err');
  const o={code:code,lib:g('psl'),plan:g('psp'),actif:m.querySelector('[data-k=psa]').checked};
  if(i<0) SECTIONS_ANA.push(o); else SECTIONS_ANA[i]=o;
  xfin([i<0?'Section créée':'Section modifiée',o.code+' · '+o.lib]); };
window.paSectSupp = i => { const s=paSections()[i], n=(DB.docs||[]).concat(DB.achats||[]).filter(d=>(d.ana||[]).indexOf(s.code)>=0).length;
  if(n) return toast('Suppression impossible','La section '+s.code+' est utilisée par '+n+' pièce(s) : rendez-la inactive.','err');
  SECTIONS_ANA.splice(i,1); render(); toast('Section supprimée',s.code+' · '+s.lib,'ok'); };
