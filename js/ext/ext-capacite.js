/* ═════════════════════════════════════════════════════════════════
   Logistique — prévision de charge et automatisation
   (inspiré de la vidéo « 6 outils et techniques pour optimiser la logistique » :
   planification des capacités, optimisation des itinéraires, inventaire,
   WMS, TMS, automatisation des tâches répétitives). Données fictives.
   ═════════════════════════════════════════════════════════════════ */
(function(){
const P='/logistique/';
X.cap = X.cap||{seuil:80, auto:{reappro:true,blCmd:true,replan:true,dlc:true}, trajets:2};
const dm = s => { const a=String(s||'').split('/'); return new Date(2026,(+a[1]||1)-1,+a[0]||1); };
const fdm = d => String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');
const dk = s => dm(s).getTime();
const flotte = () => X.veh.filter(v=>v.st==='Disponible');
const capKg = () => flotte().reduce((a,v)=>a+v.kg,0)*X.cap.trajets;
const capM3 = () => flotte().reduce((a,v)=>a+v.m3,0)*X.cap.trajets;
const livreurs = () => X.col.filter(c=>(c.f||[]).some(f=>f==='Livreur'||f==='Chauffeur')).length;
/* charge à livrer par date prévue : BL validés non encore livrés */
function charge(){ const m={}; X.liv.filter(l=>l.st<=2).forEach(l=>{ const o=m[l.date]||(m[l.date]={d:l.date,bl:0,kg:0,m3:0,cl:new Set(),lignes:0}); o.bl++; o.kg+=l.kg; o.m3+=l.m3; o.cl.add(l.cl); o.lignes+=l.l.length; });
  return Object.values(m).sort((a,b)=>dk(a.d)-dk(b.d)); }
const taux = o => Math.max(o.kg/Math.max(1,capKg()), o.m3/Math.max(1,capM3()));
const etat = t => t>1?['Surcharge','d']:t*100>=X.cap.seuil?['Tendu','w']:['Conforme','o'];
function lisser(){ let n=0, g=0; while(g++<50){ const C=charge(), s=C.find(o=>taux(o)>1); if(!s) break;
    const bl=X.liv.filter(l=>l.date===s.d&&l.st<=1&&!l.tour&&!l.vague).sort((a,b)=>a.kg-b.kg)[0]; if(!bl) break;
    let d=dm(s.d); for(let k=0;k<14;k++){ d=new Date(d.getTime()+864e5); const c=C.find(o=>o.d===fdm(d)); const t=c?taux({kg:c.kg+bl.kg,m3:c.m3+bl.m3}):taux({kg:bl.kg,m3:bl.m3}); if(t<=X.cap.seuil/100||k===13){ bl.date=fdm(d); n++; break; } } }
  return n; }
window.capLisser = () => { const n=lisser(); render(); toast(n?'Charge lissée':'Rien à lisser',n?n+' BL reporté(s) sur des jours avec capacité':'Aucune journée en surcharge ou BL déjà planifiés', n?'ok':'warn'); };
window.capSeuil = v => { X.cap.seuil=Math.min(100,Math.max(50,Math.round(xnum(v))||80)); render(); };
window.capTraj = v => { X.cap.trajets=+v; render(); };
window.capAuto = k => { X.cap.auto[k]=!X.cap.auto[k]; render(); };
window.capRun = k => { let m='';
  if(k==='reappro'){ window.wReappro&&wReappro(); return; }
  if(k==='blCmd'){ const L=X.cmdCli.filter(c=>!c.bl); let n=0; L.forEach(c=>{ try{ if(cmdVersBl(c.n,1)) n++; }catch(e){} }); render(); toast(n?'BL générés':'Rien à générer',n?n+' commande(s) transformée(s) en bon de livraison':'Toutes les commandes ont déjà un BL', n?'ok':'warn'); return; }
  if(k==='replan'){ if(window.dsReprogPassage){ dsReprogPassage(); } else toast('Replanification','Fonction indisponible','warn'); return; }
  if(k==='dlc'){ window.wAlerteDlc&&wAlerteDlc(); } };

/* historique des plans : chaque planification automatique est conservée */
X.hist = X.hist||[];
(function(){ const o=window.dsPlanifier; if(typeof o!=='function') return; window.dsPlanifier=function(){ const av=X.ds.routes.length; o.apply(this,arguments); const R=X.ds.routes.filter(r=>r.jour===X.ds.jour), rap=X.ds.rapport||{hj:[],sg:[]};
  if(R.length||rap.hj.length||rap.sg.length) X.hist.unshift({h:heureNow(),jour:X.ds.jour,it:R.length,arrets:R.reduce((a,r)=>a+(r.n||0),0),km:Math.round(R.reduce((a,r)=>a+(r.km||0),0)*10)/10,hj:rap.hj.length,sg:rap.sg.length,par:(X.ds.par.zc!==false?'zones/circuits':'angle')+(X.ds.par.jours!==false?' · jours de passage':'')+(X.ds.par.retour?' · retour dépôt':'')}); }; })();
xscr(P+'capacite','Prévision, qualité de service et automatisation',['Logistique','Prévision et automatisation'],'STOCK_CONSULTATION',()=>{
  const C=charge(), cap=capKg(), tot=C.reduce((a,o)=>a+o.kg,0), pic=C.reduce((a,o)=>Math.max(a,taux(o)),0), sur=C.filter(o=>taux(o)>1), liv=X.liv, fait=liv.filter(l=>l.st===3).length, enc=liv.filter(l=>l.st>=2).length;
  const prep=Math.max(1,Math.round(C.reduce((a,o)=>Math.max(a,o.lignes),0)/6)), nbLiv=livreurs();
  return xgrid(xkpi('Charge à livrer',F(tot)+' kg',C.reduce((a,o)=>a+o.bl,0)+' BL',C.length+' jour(s) de livraison')+xkpi('Capacité par jour',F(cap)+' kg','',flotte().length+' véhicule(s) disponible(s) × '+X.cap.trajets+' trajet(s)')
    +xkpi('Pic de charge',FQ(Math.round(pic*100)),'%',sur.length?sur.length+' jour(s) en surcharge':'dans la capacité')+xkpi('Taux de service',enc?FQ(Math.round(fait/enc*100)):'—','%','BL livrés / BL partis ou livrés')
    +xcard('Prévision de la charge par jour de livraison (capacité des véhicules)',
      '<div class="filters" style="gap:10px;align-items:center"><label class="mini">Seuil « tendu » (%)</label><input class="num" style="width:70px" value="'+X.cap.seuil+'" onkeydown="if(event.key===\'Enter\')capSeuil(this.value)">'
      +'<label class="mini">Trajets par véhicule et par jour</label>'+xsel([['1','1'],['2','2 (avec retour au dépôt)'],['3','3']],String(X.cap.trajets),'capTraj(this.value)','210px')+'</div>'
      +xtable(['Livraison prévue','>BL','Clients','>Poids (kg)','>Volume (m³)','Charge / capacité','>Lignes à préparer','Préparateurs requis','Conseil','Statut'],C.map(o=>{ const t=taux(o), e=etat(t), exces=Math.max(0,Math.ceil((o.kg-cap)/Math.max(1,flotte()[0]?flotte()[0].kg:1)));
        return ['<b>'+o.d+'</b> <span class="mini">'+['dim','lun','mar','mer','jeu','ven','sam'][dm(o.d).getDay()]+'.</span>',o.bl,o.cl.size,F(o.kg),FQ(Math.round(o.m3*10)/10),
          '<div class="bar" style="min-width:110px"><i style="width:'+Math.min(100,t*100).toFixed(0)+'%;background:'+(t>1?'var(--danger)':t*100>=X.cap.seuil?'var(--warn,#AA9E39)':'var(--ok)')+'"></i></div><span class="mini">'+Math.round(t*100)+' %</span>',
          o.lignes,Math.max(1,Math.round(o.lignes/6))+' (dispo. '+Object.keys(X.w.prod).length+')',
          t>1?'Reporter des BL ou ajouter '+Math.max(1,exces)+' véhicule(s)':t*100>=X.cap.seuil?'Surveiller, éviter d\'ajouter des BL':'Capacité disponible : '+F(Math.round(cap-o.kg))+' kg',xb(e[0],e[1])]; }),
        '<span>'+C.length+' jour(s) · charge = BL validés et non livrés regroupés par date de livraison prévue · capacité = véhicules « Disponible »</span>')
      +'<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'+xbtn('Lisser la charge','capLisser()','p',1)+'<span class="mini" style="align-self:center">reporte les plus petits BL non planifiés des jours en surcharge vers le premier jour avec capacité</span></div>','c12')
    +xcard('Ressources disponibles',[['Véhicules disponibles',flotte().length+' / '+X.veh.length],['Chauffeurs / livreurs',nbLiv],['Préparateurs entrepôt',Object.keys(X.w.prod).length],['Préparateurs requis au pic',prep],['Vagues ouvertes',X.w.vg.filter(v=>v.st!=='Expédiée').length]].map(x=>'<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)"><span>'+x[0]+'</span><b>'+x[1]+'</b></div>').join('')
      +(Object.keys(X.w.prod).length<prep?xnote('Effectif de préparation insuffisant au pic de charge.','w'):''),'c4')
    +xcard('Statut des livraisons',(()=>{ const S=[['Prévu',X.liv.filter(l=>l.st<=1).length,'#AA9E39'],['En route',X.liv.filter(l=>l.st===2).length,'#455D9C'],['Terminé',X.liv.filter(l=>l.st===3).length,'#047857'],['Livré avec anomalie',X.liv.filter(l=>l.st===3&&l.anom).length,'#BE123C']], mx=Math.max(1,...S.map(x=>x[1])); return S.map(x=>'<div style="margin-bottom:9px"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px"><span>'+x[0]+'</span><b class="mini">'+x[1]+'</b></div><div class="bar"><i style="width:'+(x[1]/mx*100).toFixed(0)+'%;background:'+x[2]+'"></i></div></div>').join(''); })(),'c4')
    +xcard('Satisfaction des clients',(()=>{ const B=X.fb, moy=B.length?B.reduce((a,b)=>a+b.note,0)/B.length:0; return '<div style="display:flex;align-items:baseline;gap:8px;margin-bottom:8px"><b style="font-size:26px">'+(B.length?FQ(Math.round(moy*10)/10):'—')+'</b><span class="mini">/ 5 · '+B.length+' avis</span></div>'+[5,4,3,2,1].map(k=>{ const n=B.filter(b=>b.note===k).length; return '<div style="display:flex;align-items:center;gap:8px;font-size:12px;margin-bottom:3px"><span style="width:14px">'+k+'</span><div class="bar" style="flex:1"><i style="width:'+(B.length?n/B.length*100:0).toFixed(0)+'%;background:'+(k>=4?'#047857':k===3?'#AA9E39':'#BE123C')+'"></i></div><span class="mini" style="width:18px">'+n+'</span></div>'; }).join('')+'<div class="mini" style="margin-top:8px">'+B.filter(b=>b.avis).slice(0,3).map(b=>esc(b.cl)+' · '+b.note+'/5 : '+esc(b.avis)).join('<br>')+'</div>'; })(),'c4')
    +xcard('Historique des plans',X.hist.length?xtable(['Heure','Jour','>Itinéraires','>Arrêts','>Distance','>Hors jour','>Sans GPS','Paramètres'],X.hist.slice(0,8).map(h=>[h.h,h.jour,h.it,h.arrets,FQ(h.km)+' km',h.hj,h.sg,'<span class="mini">'+esc(h.par)+'</span>'])):'<div class="mini">Aucune planification automatique lancée : chaque exécution sera conservée ici.</div>','c12')
    +xcard('Automatisation des tâches répétitives',[['reappro','Réapprovisionnement automatique du picking','tâches de réappro quand le stock passe sous le minimum'],['blCmd','Génération des BL à partir des commandes clients','une commande validée devient un bon de livraison'],['replan','Reprogrammation au prochain passage','les livraisons hors jour de passage sont décalées'],['dlc','Alerte DLC proche','lots à moins de 30 jours à écouler en priorité']].map(a=>'<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)"><input type="checkbox" '+(X.cap.auto[a[0]]?'checked':'')+' onchange="capAuto(\''+a[0]+'\')"><div style="flex:1"><b>'+a[1]+'</b><div class="mini">'+a[2]+'</div></div>'+xbtn('Exécuter maintenant','capRun(\''+a[0]+'\')','s',1)+'</div>').join(''),'c12'));
},{sub:'Planification des capacités, statut des livraisons, satisfaction des clients, historique des plans et règles d\'automatisation'});

/* ── Paramètres de livraison (inspirés des paramètres d'OptimoRoute) ── */
window.parZv = v => { X.logiPar.zv=v; render(); toast('Zones de service',{pref:'Affectation prioritaire',cloture:'Clôture des véhicules',restreindre:'Zones réservées à leurs véhicules',suspendu:'Zones de service suspendues'}[v]); };
window.parLibre = v => { X.logiPar.zlibre=v; render(); };
window.parPod = (k,v) => { X.logiPar.pod[k]=v; render(); };
xscr(P+'parametres','Paramètres de livraison',['Logistique','Paramètres de livraison'],'STOCK_CONSULTATION',()=>{
  const m=X.logiPar.zv||'pref', MZ=[['pref','Affectation prioritaire (par défaut)','Le planificateur choisit en priorité le véhicule rattaché à la zone du client, mais peut en prendre un autre si besoin.'],['cloture','Clôture des véhicules','Un véhicule ne livre que dans ses zones. Les véhicules sans zone sont libres ou non selon l\'option ci-dessous.'],['restreindre','Zones réservées à leurs véhicules','Les clients d\'une zone rattachée ne sont servis que par les véhicules de cette zone ; les autres zones restent libres.'],['suspendu','Suspendre les zones de service','Le rattachement des véhicules aux zones est ignoré à la planification.']];
  const PD=X.logiPar.pod, OPT=[['off','Désactivé'],['opt','Optionnel'],['req','Requis']];
  return xnote('Ces paramètres s\'appliquent à la planification automatique et à la réception des livraisons par le livreur.','i')
   +xcard('Zones de service des véhicules',MZ.map(z=>'<label class="perm" style="align-items:flex-start;margin-bottom:8px"><input type="radio" name="zv" '+(m===z[0]?'checked':'')+' onchange="parZv(\''+z[0]+'\')"> <span><b>'+z[1]+'</b><div class="mini">'+z[2]+'</div></span></label>').join('')
     +(m==='cloture'?'<label class="perm" style="margin-left:24px"><input type="checkbox" '+(X.logiPar.zlibre!==false?'checked':'')+' onchange="parLibre(this.checked)"> <span>Autoriser les véhicules sans zone désignée à livrer partout</span></label>':'')
     +'<div class="mini" style="margin-top:8px">Rattachement des véhicules : <a href="#/logistique/vehicules">Conducteurs et véhicules</a> · zones : <a href="#/logistique/zones">Zones et circuits</a></div>','c12')
   +xcard('Preuve de livraison à la réception',xtable(['Élément','Livraison'],[['Signature du client',xsel(OPT,PD.sig,'parPod(\'sig\',this.value)','150px')],['Note de livraison',xsel(OPT,PD.note,'parPod(\'note\',this.value)','150px')],['Photo de la livraison',xsel(OPT,PD.photo,'parPod(\'photo\',this.value)','150px')]])
     +'<div class="mini" style="margin-top:8px">Si un élément est « Requis », le livreur ne peut pas valider la livraison sans le renseigner.</div>','c12');
},{sub:'Zones de service des véhicules et preuve de livraison'});
})();
