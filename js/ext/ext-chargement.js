/* ══════════════════════════════════════════════════════════════════
   CHARGEMENT PAR VAGUE ET CONTRÔLE SÉCURITÉ
   Chaîne : planning validé → vague de livraison (WMS) → préparation →
   chargement validé par le chauffeur (scan du QR de chaque BL, liste des
   articles à charger) → contrôle sécurité (scan du QR de la vague) → sortie.
   Remplace l'écran « Chargement du camion et sécurité » d'ext-logistique.js.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const TS=['Planifiée','Chargée','Sortie validée','Sortie bloquée'], CL=['n','w','o','d'];
const des = a => { try{ return artDe(a).d||a; }catch(e){ return a; } };
/* QR code réel (bibliothèque js/lib/qrcode.js, norme ISO 18004) : lisible par tout scanner ou smartphone.
   Le contenu est encodé en UTF-8 ; niv = niveau de correction d'erreur L, M, Q ou H. */
function qr(code,sz,niv){ let q; try{ q=qrcode(0,niv||'M'); q.addData(String(code),'Byte'); q.make(); }catch(e){
    return '<span class="qrb" style="display:inline-block;background:#fff;padding:4px;border:1px solid var(--danger);border-radius:6px;width:'+sz+'px;font-size:10px;color:var(--danger)">Contenu trop long pour un QR code</span>'; }
  const n=q.getModuleCount(), m=2, t=n+2*m, e=sz/t; let r='';
  for(let y=0;y<n;y++){ let x=0; while(x<n){ if(!q.isDark(y,x)){ x++; continue; } let l=1; while(x+l<n&&q.isDark(y,x+l)) l++; r+='<rect x="'+((x+m)*e).toFixed(2)+'" y="'+((y+m)*e).toFixed(2)+'" width="'+(l*e+.3).toFixed(2)+'" height="'+(e+.3).toFixed(2)+'"/>'; x+=l; } }
  return '<span class="qrb" style="display:inline-block;background:#fff;padding:4px;border:1px solid var(--line);border-radius:6px;line-height:0"><svg width="'+sz+'" height="'+sz+'" viewBox="0 0 '+sz+' '+sz+'" fill="#000" shape-rendering="crispEdges"><rect width="'+sz+'" height="'+sz+'" fill="#fff"/>'+r+'</svg></span>'; }
const cV = id => 'SOFTSHOP/VAGUE/'+id, cB = n => 'SOFTSHOP/BL/'+n;
window.chQr = (code,sz,niv) => qr(code,sz||96,niv);
window.chCodeVague = cV;
/* tableau avec rupture par BL : groupes [{t:titre HTML, rows:[[cellules]], pied:HTML}] */
window.chRupture = (heads,groups) => { const cl=heads.map(h=>h[0]==='>'?' class="r"':''), n=heads.length;
  return '<div class="tw"><table><thead><tr>'+heads.map((h,i)=>'<th'+cl[i]+'>'+esc(h.replace(/^>/,''))+'</th>').join('')+'</tr></thead><tbody>'
   +groups.map(g=>'<tr><td colspan="'+n+'" style="background:var(--surface-2,#EEF1F7);border-top:2px solid var(--line);padding:8px 12px">'+g.t+'</td></tr>'
     +g.rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+(heads[i][0]==='>'?' class="n"':'')+'>'+c+'</td>').join('')+'</tr>').join('')
     +(g.pied?'<tr><td colspan="'+n+'" style="text-align:right;font-size:12px;color:var(--ink-3)">'+g.pied+'</td></tr>':'')).join('')
   +'</tbody></table></div>'; };

/* ── Accès aux données ── */
const livsT = T => X.liv.filter(l=>l.tour===T.id);
const vgT = T => { if(T.vague){ const w=X.w.vg.find(v=>v.id===T.vague); if(w) return w; } const l=livsT(T).find(x=>x.vague); return l?(X.w.vg.find(v=>v.id===l.vague)||null):null; };
const cleT = T => { const v=vgT(T); return v?v.id:T.id; };           // identifiant de la vague (ou de la tournée à défaut)
const tourDe = c => X.tour.find(T=>T.id===c)||X.tour.find(T=>cleT(T)===c);
const routeT = T => (X.ds&&X.ds.routes||[]).find(r=>r.tour===T.id);
const chauffeurT = T => { const r=routeT(T); return r?r.ch:'—'; };
const ck = (T,n,a) => !!(T.ck&&T.ck[n+'|'+a]);
const sk = (T,n,a) => !!(T.sk&&T.sk[n+'|'+a]);
const nbCk = (T,l) => l.l.filter(x=>ck(T,l.n,x[0])).length;
const nbSk = (T,l) => l.l.filter(x=>sk(T,l.n,x[0])).length;
const manqueBl = (T,l) => { const v=vgT(T); return v?v.lignes.filter(x=>x.bl===l.n&&x.manque):[]; };
const prepOk = l => !window.wmsEtat||l.pret||l.prepare||l.st>=2;   // préparation WMS terminée : seul cas où le BL peut être scanné au chargement
const prepT = l => window.wmsEtat?wmsEtat(l):{t:'—',k:'n'};
X.pkf = {q:'',tour:'*'}; X.ctl = {c:''};
window.pkF = (k,v) => { X.pkf[k]=v; render(); };
window.pkReset = () => { X.pkf={q:'',tour:'*'}; render(); };

/* ── 1 · Chargement : scan du QR du BL → liste des articles à charger ── */
window.chOuvrir = (tid,n) => { const l=livDe(n); if(l&&!prepOk(l)){ toast('Préparation WMS non terminée',n+' : le BL n\'est pas encore disponible au chargement','err'); return; } modal('ch-bl',tid+'|'+n); };
xmodal('ch-bl',arg=>{ const p=String(arg).split('|'), T=X.tour.find(t=>t.id===p[0]), l=livDe(p[1]); if(!T||!l) return {s:'s',t:'BL introuvable',b:xnote('Ce QR ne correspond à aucun BL de la vague.','d'),f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'};
  const fait=T.ld.includes(l.n), v=vgT(T), man=manqueBl(T,l), ligV=v?v.lignes.filter(x=>x.bl===l.n&&!x.manque):[];
  const emp=a=>{ const L=ligV.filter(x=>x.art===a); return L.length?L.map(x=>'<span class="mono">'+(x.loc||'—')+'</span>'+(x.lot?' · '+esc(x.lot):'')).join('<br>'):'—'; };
  const nb=nbCk(T,l), tot=l.l.length;
  return {s:'l',t:'Chargement du BL '+l.n,
    b:'<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:12px">'+qr(cB(l.n),84)+'<div><div class="mini">QR du BL lu</div><b class="mono">'+l.n+'</b>'+(l.cmd?' <span class="mini">· commande '+l.cmd+'</span>':'')+'<br><b>'+esc(l.cl)+'</b> <span class="mini">· livraison du '+l.date+' · '+FQ(l.kg)+' kg</span><br><span class="mini">Vague '+(v?v.id:'—')+' · véhicule '+esc(T.veh)+' · chauffeur '+esc(chauffeurT(T))+'</span></div></div>'
     +(fait?xnote('Ce BL est déjà chargé et validé.','o'):xnote('Cochez chaque article chargé dans le véhicule. Le BL n\'est validé que lorsque tous les articles planifiés sont chargés.','i'))
     +(man.length?xnote(man.length+' article(s) en manque au picking : livraison partielle, ils ne sont pas à charger.','w'):'')
     +'<div style="height:10px"></div>'+xtable(['Chargé','BL','Article','Désignation','>Qté à charger','Emplacement / lot (picking)'],l.l.map(x=>[fait?'✔':'<input type="checkbox" '+(ck(T,l.n,x[0])?'checked ':'')+'onchange="chCk(\''+T.id+'\',\''+l.n+'\',\''+x[0]+'\',this.checked)">','<span class="mono">'+x[0]+'</span>',esc(des(x[0])),String(x[1]),emp(x[0])]),'<b>'+(fait?tot:nb)+' / '+tot+'</b> article(s) chargé(s)'),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'+(fait?'':' <button class="b b-s" onclick="chToutCocher(\''+T.id+'\',\''+l.n+'\')">Tout cocher</button> <button class="b b-p" onclick="chBlOk(\''+T.id+'\',\''+l.n+'\')">Valider le chargement du BL</button>')}; });
window.chCk = (tid,n,a,v) => { const T=X.tour.find(t=>t.id===tid); T.ck=T.ck||{}; T.ck[n+'|'+a]=!!v; renderOverlay(); };
window.chToutCocher = (tid,n) => { const T=X.tour.find(t=>t.id===tid), l=livDe(n); T.ck=T.ck||{}; l.l.forEach(x=>T.ck[n+'|'+x[0]]=true); renderOverlay(); };
window.chBlOk = (tid,n) => { const T=X.tour.find(t=>t.id===tid), l=livDe(n), m=l.l.filter(x=>!ck(T,n,x[0]));
  if(m.length){ toast('Chargement incomplet',m.length+' article(s) non chargé(s) sur '+n,'err'); return; }
  if(!prepOk(l)){ toast('Préparation WMS non terminée',n+' : terminez le picking et le colisage','err'); return; }
  if(!T.ld.includes(n)) T.ld.push(n); closeModal(); render(); toast('BL chargé',n+' · '+l.l.length+' article(s) vérifié(s)'); };
/* validation du chargement de la vague par le chauffeur / livreur */
window.validerDepart = id => { const T=X.tour.find(t=>t.id===id), lv=livsT(T), m=lv.filter(l=>!T.ld.includes(l.n));
  if(m.length){ toast('Chargement incomplet',m.length+' BL à charger et valider : '+m.map(l=>l.n).join(', '),'err'); return; }
  T.st=1; T.chgBy=chauffeurT(T); T.chgH=heureNow(); render(); toast('Chargement validé par '+T.chgBy,cleT(T)+' · BL et articles conformes à la vague · en attente du contrôle sécurité'); };

/* ── 2 · QR de la vague et des BL ── */
xmodal('ch-qr',c=>{ const T=tourDe(c), k=T?cleT(T):c, L=T?livsT(T):[];
  return {s:'m',t:'QR code de la vague '+k,b:'<div style="text-align:center">'+qr(cV(k),190)+'<div class="mono" style="font-size:12px;margin-top:6px">'+cV(k)+'</div><div class="mini" style="margin-top:6px">À imprimer sur la feuille de vague. Le scan ouvre l\'interface de contrôle de la sécurité.</div></div>'
    +(L.length?'<div style="height:12px"></div><b>QR des BL de la vague</b><div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px">'+L.map(l=>'<div style="text-align:center">'+qr(cB(l.n),76)+'<div class="mono" style="font-size:11px">'+l.n+'</div></div>').join('')+'</div>':''),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button> <button class="b b-s" onclick="window.print()">Imprimer</button>'+(T?' <button class="b b-p" onclick="closeModal();ctlOuvrir(\''+k+'\')">Simuler le scan</button>':'')}; });
/* scan simulé : saisie ou choix d'un code */
xmodal('ch-scan',()=>{ const codes=[]; X.tour.filter(T=>T.st<2).forEach(T=>{ codes.push([cV(cleT(T)),'Vague '+cleT(T)+' → contrôle sécurité']); livsT(T).forEach(l=>codes.push([cB(l.n),'BL '+l.n+(T.st===0&&!prepOk(l)?' · préparation WMS non terminée (refusé)':' → liste des articles à charger')])); });
  return {s:'m',t:'Scanner un QR code',b:xnote('Maquette : le scan est simulé. Choisissez un code ou saisissez-le (SOFTSHOP/VAGUE/… ou SOFTSHOP/BL/…).','i')
    +'<div class="f" style="margin-top:10px"><label>Contenu du QR</label><input data-k="qrc" placeholder="SOFTSHOP/VAGUE/VAG-0032" style="width:100%"></div>'
    +'<div style="display:flex;flex-direction:column;gap:6px;margin-top:10px;max-height:240px;overflow:auto">'+codes.map(c=>'<button class="b b-s" style="justify-content:flex-start" onclick="chScan(\''+c[0]+'\')"><span class="mono">'+c[0]+'</span>&nbsp;<span class="mini">'+c[1]+'</span></button>').join('')+'</div>',
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button> <button class="b b-p" onclick="chScan(document.querySelector(\'[data-k=qrc]\').value)">Scanner</button>'}; });
window.chScan = c => { c=String(c||'').trim(); const m=/^SOFTSHOP\/(VAGUE|BL)\/(.+)$/i.exec(c); closeModal();
  if(!m){ toast('QR non reconnu',c||'Aucun contenu','err'); return; }
  if(m[1].toUpperCase()==='VAGUE'){ if(!tourDe(m[2])){ toast('Vague inconnue',m[2],'err'); return; } ctlOuvrir(m[2]); return; }
  const l=livDe(m[2]); if(!l||!l.tour){ toast('BL inconnu ou non planifié',m[2],'err'); return; }
  const T=X.tour.find(t=>t.id===l.tour);
  if(T.st===0){ chOuvrir(T.id,l.n); return; }
  ctlOuvrir(cleT(T)); toast('BL '+l.n,T.st===1?'Contrôle sécurité de la vague '+cleT(T):'Vague déjà '+TS[T.st].toLowerCase()); };

/* ── 3 · Écran de contrôle sécurité (ouvert par le scan du QR de la vague) ── */
window.ctlOuvrir = c => { X.ctl={c:c}; go('/logistique/controle'); };
function majSc(T){ T.sc=livsT(T).filter(l=>l.l.every(x=>sk(T,l.n,x[0]))).map(l=>l.n); }
window.ctlCk = (tid,n,a,v) => { const T=X.tour.find(t=>t.id===tid); T.sk=T.sk||{}; T.sk[n+'|'+a]=!!v; majSc(T); render(); };
window.ctlBl = (tid,n) => { const T=X.tour.find(t=>t.id===tid), l=livDe(n); T.sk=T.sk||{}; l.l.forEach(x=>T.sk[n+'|'+x[0]]=true); majSc(T); render(); toast('BL contrôlé',n+' · articles conformes au chargement'); };
window.ctlTout = tid => { const T=X.tour.find(t=>t.id===tid); T.sk=T.sk||{}; livsT(T).forEach(l=>l.l.forEach(x=>T.sk[l.n+'|'+x[0]]=true)); majSc(T); render(); toast('Contrôle terminé','Tous les BL et articles sont conformes'); };
xscr('/logistique/controle','Contrôle sécurité de la vague',['Logistique','Contrôle sécurité'],'STOCK_CONSULTATION',()=>{
  const T=tourDe(X.ctl.c); if(!T) return emptyState('Aucune vague sélectionnée','Scannez le QR code d\'une vague (Chargement et sécurité › Scanner un QR).','<button class="b b-p" onclick="go(\'/logistique/picking\')">Chargement et sécurité</button>');
  const L=livsT(T), tot=L.reduce((a,l)=>a+l.l.length,0), ok=L.reduce((a,l)=>a+nbSk(T,l),0), enAttente=T.st===1;
  const etapes=[['Préparation WMS',L.every(prepOk)],['Chargement validé par le chauffeur',T.st>=1],['Contrôle sécurité',T.st>=2||(enAttente&&ok===tot&&tot>0)],['Sortie',T.st===2]];
  const bandeau=T.st===0?xnote('Le chauffeur n\'a pas encore validé le chargement : le contrôle sécurité n\'est pas possible.','w'):T.st===2?xnote('Sortie validée : les livraisons sont passées « En cours de livraison ».','o'):T.st===3?xnote('Sortie bloquée : voir le journal des sorties.','d'):(ok===tot?xnote('Tous les BL et articles sont conformes : vous pouvez valider la sortie.','o'):xnote('Contrôlez chaque BL (scan du QR du BL) et chaque article chargé avant de valider la sortie.','i'));
  return '<nav class="stepper" style="margin-bottom:16px">'+etapes.map((e,i)=>'<div class="step'+(e[1]?' done':(i===0||etapes[i-1][1])?' on':'')+'"><span class="sn">'+(e[1]?'✓':i+1)+'</span><span><b style="display:block">'+e[0]+'</b></span></div>').join('')+'</nav>'
   +xgrid(xcard('Vague '+cleT(T)+' '+xb(TS[T.st],CL[T.st]),'<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">'+qr(cV(cleT(T)),92)+'<div style="line-height:1.7"><span class="mini">Tournée</span> <b class="mono">'+T.id+'</b><br><span class="mini">Véhicule</span> <b>'+esc(T.veh)+'</b> · <span class="mini">Chauffeur</span> <b>'+esc(chauffeurT(T))+'</b><br><span class="mini">Livraison du</span> <b>'+T.date+'</b> · <span class="mini">Zone</span> <b>'+esc(T.zone)+'</b><br><span class="mini">Chargement validé</span> <b>'+(T.chgH?T.chgH+' par '+esc(T.chgBy||'—'):(T.st>=1?'oui':'non'))+'</b></div></div>','c8')
     +xkpi('BL contrôlés',L.filter(l=>l.l.every(x=>sk(T,l.n,x[0]))).length+' / '+L.length,'','')+xkpi('Articles conformes',ok+' / '+tot,'',''))
   +'<div style="height:12px"></div>'+bandeau+'<div style="height:12px"></div>'
   +L.map(l=>{ const fait=l.l.every(x=>sk(T,l.n,x[0])), man=manqueBl(T,l);
      return xcard(l.n+' · '+esc(l.cl)+' '+(fait?xb('Conforme','o'):xb(nbSk(T,l)+'/'+l.l.length+' contrôlé(s)','w'))+' <span class="mini">· '+FQ(l.kg)+' kg · livraison du '+l.date+'</span>',
        (man.length?'<div class="mini" style="margin-bottom:6px;color:#BE123C">'+man.length+' article(s) en manque au picking : livraison partielle</div>':'')
        +xtable(['BL','Article','Désignation','>Qté','Chargé (chauffeur)','Conforme (sécurité)'],l.l.map(x=>['<b class="mono">'+l.n+'</b>','<span class="mono">'+x[0]+'</span>',esc(des(x[0])),String(x[1]),ck(T,l.n,x[0])||T.st>=1?xb('Chargé','o'):xb('Non chargé','d'),enAttente?'<input type="checkbox" '+(sk(T,l.n,x[0])?'checked ':'')+'onchange="ctlCk(\''+T.id+'\',\''+l.n+'\',\''+x[0]+'\',this.checked)">':(T.st===2||T.sc.includes(l.n)?'✔':'—')]))
        +(enAttente&&!fait?'<div style="margin-top:8px">'+xbtn('Scanner le QR du BL : tout contrôler','ctlBl(\''+T.id+'\',\''+l.n+'\')','s',1)+'</div>':''),'c12'); }).join('<div style="height:12px"></div>')
   +(enAttente?'<div style="height:14px"></div><div style="display:flex;gap:8px;flex-wrap:wrap">'+xbtn('Valider la sortie','validerSortie(\''+T.id+'\')','p')+xbtn('Bloquer la sortie',"modal('secu-bloc','"+T.id+"')",'d')+xbtn('Tout contrôler (démo)','ctlTout(\''+T.id+'\')','g')+'</div>':'');
},{sub:'Ouvert par le scan du QR de la vague : vérification des BL et des articles chargés avant la sortie du véhicule',acts:()=>xbtn('Scanner un QR',"modal('ch-scan')",'s')+' '+xbtn('Chargement et sécurité',"go('/logistique/picking')",'g')});

/* ── 4 · Écran « Chargement et sécurité » par vague ── */
xscr('/logistique/picking','Chargement et sécurité des vagues',['Logistique','Chargement et sortie'],'STOCK_CONSULTATION',()=>{
  const t=xt('pk'), f=X.pkf, q=sansAccent(f.q||'');
  const T0=X.tour.filter(T=>t===0?T.st===0:T.st===1).filter(T=>(f.tour==='*'||T.id===f.tour)&&(!q||sansAccent(T.id+' '+T.veh+' '+cleT(T)+' '+livsT(T).map(l=>l.n+' '+l.cl).join(' ')).includes(q)));
  const barre='<div class="filters" style="flex-wrap:wrap;gap:8px"><input placeholder="Vague, tournée, véhicule, BL, client… (Entrée)" value="'+esc(f.q||'')+'" style="width:320px" onkeydown="if(event.key===\'Enter\')pkF(\'q\',this.value)">'+(f.q?xbtn('Réinitialiser','pkReset()','s',1):'')+'</div>';
  const bloc=T=>{ const L=livsT(T), v=vgT(T), kg=L.reduce((a,l)=>a+l.kg,0), veh=X.veh.find(x=>x.im===T.veh)||{kg:0}, nf=L.filter(l=>T.ld.includes(l.n)).length, tout=nf===L.length&&L.length>0;
    const entete='<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:10px">'+qr(cV(cleT(T)),72)+'<div style="line-height:1.6"><span class="mini">Vague</span> <b class="mono">'+(v?v.id:'non créée')+'</b> '+(v?xb(v.st,v.st==='Libérée'?'w':'o'):'')+'<br><span class="mini">Véhicule</span> <b>'+esc(T.veh)+'</b> · <span class="mini">Chauffeur</span> <b>'+esc(chauffeurT(T))+'</b> · <b>'+L.length+'</b> BL · <b>'+FQ(kg)+' / '+FQ(veh.kg)+' kg</b></div>'
      +'<div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">'+xbtn('QR de la vague',"modal('ch-qr','"+cleT(T)+"')",'s',1)+(t===1?xbtn('Scanner le QR de la vague',"ctlOuvrir('"+cleT(T)+"')",'p',1):'')+'</div></div>';
    const tab=t===0?xtable(['BL','Client','Livraison','Articles','Préparation WMS','Chargement'],L.map(l=>{ const e=prepT(l), fait=T.ld.includes(l.n);
        return ['<b class="mono">'+l.n+'</b>',esc(l.cl),l.date,l.l.length+' réf. · '+FQ(l.l.reduce((a,x)=>a+x[1],0))+' u.',xb(e.t,e.k),
          fait?xb('✔ Chargé','o'):(prepOk(l)?xbtn('Scanner le QR du BL','chOuvrir(\''+T.id+'\',\''+l.n+'\')','p',1)+(nbCk(T,l)?' <span class="mini">'+nbCk(T,l)+'/'+l.l.length+'</span>':''):xb('En préparation','w'))]; }))
      :xtable(['BL','Client','Articles','Chargement (chauffeur)','Contrôle sécurité'],L.map(l=>['<b class="mono">'+l.n+'</b>',esc(l.cl),String(l.l.length),xb('✔ Chargé','o'),l.l.every(x=>sk(T,l.n,x[0]))?xb('Conforme','o'):xb(nbSk(T,l)+'/'+l.l.length,'w')]));
    const pied=t===0?'<div style="margin-top:10px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span class="mini">'+nf+' / '+L.length+' BL chargé(s) et validé(s)</span><span style="margin-left:auto;display:flex;gap:8px">'+(!v&&window.wmsPrepTour?xbtn('Lancer la préparation dans le WMS','wmsPrepTour(\''+T.id+'\')','s',1):'')+xbtn('Valider le chargement de la vague','validerDepart(\''+T.id+'\')',tout?'p':'s',1)+'</span></div>'
      :'<div style="margin-top:10px" class="mini">Chargement validé '+(T.chgH?'à '+T.chgH+' par '+esc(T.chgBy||'—'):'')+' · ouvrez le contrôle pour vérifier les BL et les articles puis valider la sortie.</div>';
    return xcard('Vague '+cleT(T)+' · '+T.id+' · '+T.date+' · '+esc(T.zone)+' '+xb(TS[T.st],CL[T.st]),entete+tab+pied,'c12'); };
  return xtabs('pk',['Chargement ('+X.tour.filter(T=>T.st===0).length+')','Validation sécurité ('+X.tour.filter(T=>T.st===1).length+')','Journal des sorties'])
   +(t===2?xtable(['Date','Tournée','Agent','Décision','Observation'],X.secuLog.map(r=>r.map(esc)))
    :barre+(T0.length?T0.map(bloc).join('<div style="height:14px"></div>'):emptyState(t===0?'Aucune vague à charger':'Aucun véhicule en attente de sortie','Les vagues apparaissent ici après la validation de la planification'+(t===1?' et du chargement par le chauffeur.':'.'),'')));
},{sub:'Vague préparée → le chauffeur valide chaque BL et ses articles → la sécurité scanne le QR de la vague et valide la sortie',acts:()=>xbtn('Scanner un QR',"modal('ch-scan')",'p')});
})();
