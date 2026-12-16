/* ══════════════════════════════════════════════════════════════════
   VENTES — TOURNÉES DES COMMERCIAUX (remplace « Tournée instantanée » d'ext-evol.js)
   Une tournée = un commercial, une date, un type et des arrêts :
   • arrêts définis par une liste de clients, ou par un circuit de prospection
     (clients de la zone du circuit, plus des prospects saisis librement) ;
   • type Livraison : véhicule, chauffeur et articles chargés ; sur l'application mobile, la vente se fait
     directement en Bon de livraison + Facture, uniquement sur ces articles (dans la limite du chargé) ;
   • tous les types : prise de commande sur l'application mobile en Bon de commande (commande client),
     avec la liste des articles en stock.
   Statut d'exécution (st, utilisé par l'application mobile) : Préparée → Ouverte (disponible sur l'application mobile) → Clôturée.
   Validation par le Manager (wf, avant l'exécution) :
     Brouillon → Soumise à validation (en attente) → Validée → [Ouverte = En cours d'exécution] → [Clôturée = Terminée]
     Rejetée (commentaire obligatoire) → Modifiée → Soumise … ; Annulée (motif obligatoire).
     Une tournée ne s'ouvre (exécution) qu'une fois validée ; modifier une tournée validée demande une nouvelle validation.
   Écran Manager : Ventes › Tournée › Validation des tournées (droit TOURNEE_VALIDATION).
   Ordre des visites modifiable ; estimation distance / durée à partir des positions GPS (X.gps, X.depotGps).
   Site : chaque tournée appartient au site actif à sa création (périmètre, ext-sites-droits.js).
   Retire aussi « Portail client et vente en ligne » (écran et menu).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;

/* ── Portail client et vente en ligne retiré ── */
delete SCR['/ventes/portail'];
{ const v = NAV.find(n=>n.id==='ventes'); if(v) v.sub = v.sub.filter(s=>s[1]!=='/ventes/portail'); }

const TYPES_T = ['Livraison','Prospection','Visite clientèle','Autre'];
/* commercial d'une tournée : vendeurs et livreurs actifs du référentiel (Paramétrage › Collaborateurs) */
const COMMERCIAUX = () => window.collabNoms ? collabNoms(['Commercial','Livreur']) : (X.col||[]).filter(c=>(c.f||[]).some(f=>/Commercial|Livreur/.test(f))).map(c=>c.n);
const CHAUFFEURS = () => { const c=window.collabNoms ? collabNoms(['Chauffeur','Livreur']) : []; (X.veh||[]).forEach(v=>{ if(v.ch && c.indexOf(v.ch)<0) c.push(v.ch); }); return c; };
const clientsZone = z => CLIENTS().filter(c=>{ const g=(X.gps||{})[c.n]; return g && g.zone===z; }).map(c=>c.n);
const circuits = () => (X.circ||[]);
const vehicules = () => (X.veh||[]).map(v=>v.im||v.imm||v.n||v.id).filter(Boolean);
const stArret = s => ({'À visiter':'n','Visité':'i','Absent':'w','Commande prise':'o','Livré':'o'})[s]||'n';
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const now = () => (typeof heureNow==='function' ? heureNow() : aujourdhui);
const okSite = s => !W.SITES || W.SITES.ok(s);
/* Statut affiché : exécution (st) puis validation (wf) */
const WF = {brouillon:['Brouillon','n'], soumise:['Soumise · en attente de validation','w'], validee:['Validée','i'], rejetee:['Rejetée','d'], modifiee:['Modifiée · à resoumettre','w'], annulee:['Annulée','n']};
const etat = t => t.st==='Clôturée' ? ['Terminée','o'] : t.st==='Ouverte' ? ['En cours d\'exécution','i'] : (WF[t.wf]||WF.brouillon);
const badge = t => { const e=etat(t); return xb(e[0],e[1]); };
const decision = (t,action,com) => { (t.hv=t.hv||[]).unshift([now(), user(), action, com||'']); };

/* ── Tournées de démonstration ── */
const T = X.trn = [];
const nouvelle = o => Object.assign({id:'', type:'Prospection', com:'Mialy Rasoanaivo', date:'14/08/2026', veh:'', chauffeur:'', mode:'clients', circ:'',
  stops:[], arts:[], st:'Préparée', wf:'brouillon', hv:[], site:DB.site, docs:[]}, o);
(function(){
  const anaCl = clientsZone('Analakely');
  T.push(nouvelle({id:'TRN-2026-0041', type:'Livraison', veh:vehicules()[0]||'4521 TBA', mode:'clients', st:'Ouverte',
    stops:['BOUTIQUE TANA CENTRE','EPICERIE MAHAMASINA','SUPERETTE IVANDRY'].map(c=>({cl:c, st:'À visiter'})),
    arts:[['ART-00412',36],['ART-01455',240],['ART-00920',60],['ART-01230',120]].map(x=>({r:x[0], ch:x[1], vd:0}))}));
  T.push(nouvelle({id:'TRN-2026-0042', type:'Prospection', mode:'circuit', circ:'CIR-ANA', st:'Ouverte',
    stops:(anaCl.length?anaCl:['BOUTIQUE TANA CENTRE']).map(c=>({cl:c, st:'À visiter'})).concat([{cl:'Épicerie Soa (Tsaralalana)', prospect:true, st:'À visiter'}])}));
  T.push(nouvelle({id:'TRN-2026-0044', type:'Livraison', veh:vehicules()[1]||vehicules()[0]||'5032 TBC', mode:'circuit', circ:'CIR-ANK', st:'Ouverte',
    stops:[], arts:[['ART-01455',120],['ART-00087',24],['ART-03005',48]].map(x=>({r:x[0], ch:x[1], vd:0}))}));
  T.push(nouvelle({id:'TRN-2026-0043', type:'Visite clientèle', com:'Tiana Randria', date:'15/08/2026', mode:'clients', st:'Préparée', wf:'soumise',
    stops:['RESTAURANT LE JARDIN','SUPERETTE IVANDRY'].map(c=>({cl:c, st:'À visiter'}))}));
  /* tournées déjà ouvertes : réputées validées ; chauffeur habituel du véhicule */
  T.forEach(t=>{ const v=(X.veh||[]).find(x=>x.im===t.veh); if(v&&!t.chauffeur) t.chauffeur=v.ch||'';
    if(t.st==='Ouverte'){ t.wf='validee'; t.hv=[['13/08 17:30','R. Andria','Validée','']]; }
    if(t.wf==='soumise') t.hv=[['14/08 09:10','Tiana Randria','Soumise à validation','']]; });
})();
const prochainId = () => 'TRN-2026-'+String(Math.max(40,...T.map(t=>+t.id.slice(-4)))+1).padStart(4,'0');
const tourDe = id => T.find(t=>t.id===id);
W.TRN_API = {T:T, tourDe:tourDe, ouvertes:()=>T.filter(t=>t.st==='Ouverte'),
  /* clients proposés sur le mobile : arrêts définis, ou clients du circuit pour une livraison sur circuit */
  clientsProposes:t => livCircuit(t) ? [...new Set(clientsCircuit(t).concat(t.stops.map(s=>s.cl)))] : null,
  etat:t=>etat(t), ajouterArret:(id,cl)=>ajouterArret(id,cl)};

/* ── Formulaire (création / modification) : X.trnF = {idx, d: copie de travail} ── */
const copie = t => JSON.parse(JSON.stringify(t));
const jsq = s => esc(s).replace(/'/g,"\\'");
/* Livraison sur circuit : le circuit est défini, pas les clients (choisis sur le mobile au fil de la tournée) */
const livCircuit = d => d.type==='Livraison' && d.mode==='circuit';
const clientsCircuit = d => { const c=circuits().find(x=>x.id===d.circ); return c ? clientsZone(c.zone) : []; };
function arretsCircuit(d){
  if(livCircuit(d)) return [];
  return clientsCircuit(d).map(n=>({cl:n, st:'À visiter'}));
}
/* ── Estimation distance / durée : dépôt → arrêts dans l'ordre → dépôt (positions GPS connues) ── */
const VIT = 22, ARRET_MIN = 12;
function estimation(d){ const pts=d.stops.map(s=>(X.gps||{})[s.cl]).filter(Boolean); if(!pts.length || typeof kmEntre!=='function' || !X.depotGps) return null;
  let km=0, p=X.depotGps; pts.forEach(q=>{ km+=kmEntre(p,q)*1.3; p=q; }); km+=kmEntre(p,X.depotGps)*1.3;
  return {km:km, min:km/VIT*60+pts.length*ARRET_MIN, n:pts.length, sans:d.stops.length-pts.length}; }
const estTxt = d => { const e=estimation(d); return e ? FQ(Math.round(e.km*10)/10)+' km · '+Math.floor(e.min/60)+' h '+String(Math.round(e.min%60)).padStart(2,'0')+(e.sans?' <span class="mini">('+e.sans+' arrêt(s) sans position)</span>':'') : '<span class="mini">positions GPS inconnues</span>'; };
function formHtml(F){
  const d=F.d, liv=d.type==='Livraison';
  const tous=CLIENTS().map(c=>c.n), sel=new Set(d.stops.filter(s=>!s.prospect).map(s=>s.cl));
  const prospects=d.stops.filter(s=>s.prospect).map(s=>s.cl).join('\n');
  const artsDispo=ARTS().filter(a=>a.pv>0 && a.q!=null && a.q>0 && !d.arts.some(x=>x.r===a.r));
  const vh=vehicules(); if(d.veh && vh.indexOf(d.veh)<0) vh.push(d.veh);
  const ch=CHAUFFEURS(); if(d.chauffeur && ch.indexOf(d.chauffeur)<0) ch.push(d.chauffeur);
  const ordre=d.stops.filter(s=>!s.prospect);
  return xcard(F.idx>=0?'Modifier la tournée '+esc(d.id):'Nouvelle tournée '+esc(d.id),
    (F.idx>=0 && d.wf==='validee' && d.st==='Préparée' ? xnote('Tournée validée : toute modification enregistrée demandera une <b>nouvelle validation</b> du Manager.','w') : '')
    +(d.wf==='rejetee' ? xnote('Rejetée par le Manager : <b>'+esc(((d.hv||[])[0]||[])[3]||'')+'</b>','w') : '')
    +'<div class="frow fr3"><div class="f"><label>Type de tournée *</label>'+xsel(TYPES_T, d.type, 'trnType(this.value)')+'</div>'
    +'<div class="f"><label>Commercial / responsable *</label>'+xsel(COMMERCIAUX(), d.com, 'trnSet(\'com\',this.value)')+'</div>'
    +'<div class="f"><label>Date *</label><input value="'+esc(d.date)+'" oninput="trnSet(\'date\',this.value)" placeholder="jj/mm/aaaa"></div></div>'
    +(liv?'<div class="frow fr3"><div class="f"><label>Véhicule *</label>'+xsel([['','— Choisir —']].concat(vh), d.veh, 'trnVeh(this.value)')+'</div>'
      +'<div class="f"><label>Chauffeur</label>'+xsel([['','— Aucun —']].concat(ch), d.chauffeur||'', 'trnSet(\'chauffeur\',this.value)')+'</div></div>':'')
    +'<div style="margin-top:12px"><b>Arrêts de la tournée</b></div>'
    +'<div style="display:flex;gap:6px;margin:8px 0">'+[['clients','Liste de clients'],['circuit', liv?'Circuit (clients non définis)':'Circuit de prospection']].map(m=>
      '<button class="b '+(d.mode===m[0]?'b-p':'b-s')+'" onclick="trnMode(\''+m[0]+'\')">'+m[1]+'</button>').join('')+'</div>'
    +(d.mode==='clients'
      ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px">'+tous.map(n=>
          '<label style="display:flex;gap:8px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:8px 10px;cursor:pointer"><input type="checkbox"'+(sel.has(n)?' checked':'')+' onchange="trnClient(\''+jsq(n)+'\',this.checked)"> '+esc(n)+'</label>').join('')+'</div>'
      : '<div class="frow fr2"><div class="f"><label>Circuit</label>'+xsel([['','— Choisir un circuit —']].concat(circuits().map(c=>[c.id,c.nom+' ('+c.zone+')'])), d.circ, 'trnCircuit(this.value)')+'</div>'
          +'<div class="f"><label>'+(livCircuit(d)?'Clients proposés sur le mobile (non définis à l\'avance)':'Clients à visiter (définis par le circuit)')+'</label><input readonly value="'+esc((livCircuit(d)?clientsCircuit(d):d.stops.filter(s=>!s.prospect).map(s=>s.cl)).join(', ')||'Aucun client localisé dans la zone')+'"></div></div>')
    +(ordre.length>1 ? '<div style="margin-top:12px"><b>Ordre des visites</b> <span class="mini">estimation '+estTxt(d)+'</span></div>'
      +xtable(['#','Client / point de livraison','Position',''], ordre.map((s,i)=>{ const g=(X.gps||{})[s.cl];
        return [i+1, esc(s.cl), g?'<span class="mini">'+g.lat.toFixed(4)+', '+g.lon.toFixed(4)+' · '+esc(g.zone||'')+'</span>':'<span class="mini">—</span>',
          '<span style="white-space:nowrap">'+(i>0?'<button class="ra" title="Monter" onclick="trnOrdre('+i+',-1)">↑</button> ':'')+(i<ordre.length-1?'<button class="ra" title="Descendre" onclick="trnOrdre('+i+',1)">↓</button>':'')+'</span>']; })) : '')
    +(!liv ? '<div class="f" style="margin-top:10px"><label>Prospects à visiter (un par ligne)</label><textarea rows="2" oninput="trnProspects(this.value)" placeholder="Nom du prospect, quartier">'+esc(prospects)+'</textarea></div>' : '')
    +(liv ? '<div style="margin-top:14px"><b>Articles chargés</b> <span class="mini">seuls ces articles pourront être vendus en livraison (Bon de livraison + Facture) depuis l\'application mobile</span></div>'
      +xtable(['Article','>Stock dépôt','>Quantité chargée',''], d.arts.map((x,i)=>{ const a=artDe(x.r);
        return [esc(a.d)+' <span class="mini">'+esc(x.r)+'</span>', FQ(a.q||0)+' '+esc(a.u||''),
          '<input class="num" style="width:100px" value="'+FQ(x.ch)+'" oninput="trnArtQ('+i+',this.value)">', '<button class="ra" onclick="trnArtDel('+i+')">✕</button>']; }))
      +(artsDispo.length ? '<div style="display:flex;gap:8px;align-items:flex-end;margin-top:8px"><div class="f" style="flex:1"><label>Article</label><select id="trn-art">'
          +artsDispo.map(a=>'<option value="'+a.r+'">'+esc(a.r+' — '+a.d)+'</option>').join('')+'</select></div>'
          +'<div class="f" style="width:120px"><label>Quantité</label><input id="trn-q" class="num" value="1"></div>'+xbtn('Charger','trnArtAdd()','s')+'</div>' : '') : '')
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">'+xbtn('Annuler','X.trnF=null;render()','s')+xbtn('Enregistrer la tournée','trnSave()','p')+'</div>','c12');
}
W.trnSet = (k,v) => { X.trnF.d[k]=v; };
W.trnVeh = v => { const d=X.trnF.d; d.veh=v; const x=(X.veh||[]).find(y=>y.im===v); if(x && x.ch) d.chauffeur=x.ch; render(); };
W.trnType = ty => { const d=X.trnF.d; d.type=ty; if(d.mode==='circuit') d.stops=arretsCircuit(d).concat(ty==='Livraison'?[]:d.stops.filter(s=>s.prospect)); render(); };
W.trnMode = m => { const d=X.trnF.d; d.mode=m; const p=d.stops.filter(s=>s.prospect); d.stops=(m==='circuit'?arretsCircuit(d):[]).concat(p); render(); };
W.trnClient = (n,on) => { const d=X.trnF.d; d.stops=d.stops.filter(s=>s.prospect||s.cl!==n); if(on) d.stops.splice(d.stops.filter(s=>!s.prospect).length,0,{cl:n,st:'À visiter'}); render(); };
W.trnCircuit = id => { const d=X.trnF.d; d.circ=id; d.stops=arretsCircuit(d).concat(d.stops.filter(s=>s.prospect)); render(); };
W.trnProspects = v => { const d=X.trnF.d; d.stops=d.stops.filter(s=>!s.prospect).concat(v.split('\n').map(x=>x.trim()).filter(Boolean).map(x=>({cl:x,prospect:true,st:'À visiter'}))); };
/* ordre des visites : échange avec l'arrêt voisin (clients seulement, les prospects restent en fin) */
W.trnOrdre = (i,dir) => { const d=X.trnF.d, c=d.stops.filter(s=>!s.prospect), p=d.stops.filter(s=>s.prospect), j=i+dir; if(j<0||j>=c.length) return;
  const x=c[i]; c[i]=c[j]; c[j]=x; d.stops=c.concat(p); render(); };
W.trnArtQ = (i,v) => { X.trnF.d.arts[i].ch=xnum(v)||0; };
W.trnArtDel = i => { X.trnF.d.arts.splice(i,1); render(); };
W.trnArtAdd = () => { const r=(document.getElementById('trn-art')||{}).value, q=xnum((document.getElementById('trn-q')||{}).value);
  if(!r) return; if(!(q>0)) return toast('Quantité invalide','Saisissez une quantité supérieure à 0','err');
  X.trnF.d.arts.push({r:r,ch:q,vd:0}); render(); };
W.trnNouvelle = () => { X.trnF={idx:-1, d:nouvelle({id:prochainId(), date:DATE_SYS.fr, site:DB.site})}; render(); window.scrollTo(0,0); };
W.trnModifier = i => { const t=T[i]; if(t.st==='Clôturée') return toast('Tournée terminée','Elle n\'est plus modifiable','err');
  if(t.wf==='annulee') return toast('Tournée annulée','Elle n\'est plus modifiable','err');
  if(t.wf==='soumise' && t.st==='Préparée') return toast('Tournée en attente de validation','Attendez la décision du Manager ou retirez la soumission','err');
  X.trnF={idx:i, d:copie(t)}; render(); window.scrollTo(0,0); };
W.trnSave = () => {
  const F=X.trnF, d=F.d, err=m=>toast('Tournée incomplète',m,'err');
  if(!d.com) return err('Choisissez le commercial'); if(!/^\d{2}\/\d{2}\/\d{4}$/.test(String(d.date).trim())) return err('Date au format jj/mm/aaaa');
  if(d.mode==='circuit' && !d.circ) return err('Choisissez le circuit');
  if(!livCircuit(d) && !d.stops.length) return err('Ajoutez au moins un client, un circuit ou un prospect');
  if(d.type==='Livraison'){ if(!d.veh) return err('Choisissez le véhicule de livraison');
    if(d.stops.some(s=>s.prospect)) d.stops=d.stops.filter(s=>!s.prospect);
    if(!d.arts.length || d.arts.some(x=>!(x.ch>0))) return err('Chargez au moins un article, chaque quantité supérieure à 0');
    const trop=d.arts.find(x=>x.ch>(artDe(x.r).q||0)); if(trop) return err('Quantité chargée supérieure au stock du dépôt : '+artDe(trop.r).d); }
  else d.arts=[];
  /* modification d'une tournée validée ou rejetée : à resoumettre ; en cours d'exécution : tracée */
  if(F.idx>=0){ if(d.st==='Préparée' && (d.wf==='validee'||d.wf==='rejetee')){ d.wf='modifiee'; decision(d,'Modifiée'); }
    else if(d.st==='Ouverte') decision(d,'Modifiée en cours d\'exécution'); }
  if(F.idx>=0) T[F.idx]=d; else { decision(d,'Créée (brouillon)'); T.unshift(d); }
  X.trnF=null; X.trnSel=d.id; render(); toast(F.idx>=0?'Tournée modifiée':'Tournée créée', d.id+' · '+d.type+' · '+d.com+' · '+(livCircuit(d)?'circuit '+((circuits().find(c=>c.id===d.circ)||{}).nom||'')+', clients non définis':d.stops.length+' arrêt(s)')+(d.wf==='modifiee'?' · à soumettre de nouveau au Manager':d.wf==='brouillon'?' · à soumettre au Manager':''),'ok');
};
/* ── Circuit de validation ── */
const idx = id => T.findIndex(t=>t.id===id);
const peutValider = t => can('TOURNEE_VALIDATION') ? (okSite(t.site) || (toast('Site non autorisé','Tournée du site '+t.site,'err'),false)) : (toast('Validation réservée au Manager','Droit « Valider ou rejeter une tournée » requis','err'),false);
W.trnSoumettre = i => { const t=T[i]; if(t.st!=='Préparée' || ['brouillon','rejetee','modifiee'].indexOf(t.wf)<0) return;
  if(!livCircuit(t) && !t.stops.length) return toast('Tournée incomplète','Ajoutez au moins un arrêt avant de la soumettre','err');
  t.wf='soumise'; decision(t,'Soumise à validation'); render(); toast('Tournée soumise', t.id+' · en attente de validation par le Manager'); };
W.trnRetirer = i => { const t=T[i]; if(t.st!=='Préparée' || t.wf!=='soumise') return; t.wf='brouillon'; decision(t,'Soumission retirée'); render(); toast('Soumission retirée', t.id+' · de nouveau modifiable'); };
W.trnValider = i => { const t=T[i]; if(t.st!=='Préparée' || t.wf!=='soumise' || !peutValider(t)) return;
  t.wf='validee'; decision(t,'Validée'); render(); toast('Tournée validée', t.id+' · son exécution peut être lancée'); };
W.trnRejeter = i => { const t=T[i]; if(t.st!=='Préparée' || t.wf!=='soumise' || !peutValider(t)) return; modal('trn-decision', {id:t.id, k:'rejet'}); };
W.trnAnnuler = i => { const t=T[i]; if(t.st!=='Préparée' || t.wf==='annulee') return toast('Annulation impossible','Une tournée en cours se clôture','err');
  if(t.wf==='validee' && !can('TOURNEE_VALIDATION')) return toast('Annulation réservée au Manager','La tournée est déjà validée','err');
  modal('trn-decision', {id:t.id, k:'annul'}); };
xmodal('trn-decision', o => { const t=tourDe(o.id), rej=o.k==='rejet';
  return {s:'s', t:(rej?'Rejeter':'Annuler')+' la tournée '+esc(o.id), b:'<div class="mini" style="margin-bottom:8px">'+esc(t.type)+' · '+esc(t.com)+' · '+esc(t.date)+' · '+t.stops.length+' arrêt(s)</div>'
    +'<div class="f"><label>'+(rej?'Motif du rejet':'Motif de l\'annulation')+' <span class="req">*</span></label><textarea id="trn-dec-c" rows="3" placeholder="'+(rej?'Ce qui doit être corrigé avant une nouvelle soumission':'')+'"></textarea></div>',
    f:xpied(1,"trnDecisionOk('"+jsq(o.id)+"','"+o.k+"')", rej?'Rejeter':'Annuler la tournée')}; });
W.trnDecisionOk = (id,k) => { const t=tourDe(id), c=((document.getElementById('trn-dec-c')||{}).value||'').trim();
  if(!c) return toast('Commentaire obligatoire', k==='rejet'?'Indiquez le motif du rejet':'Indiquez le motif de l\'annulation','err');
  t.wf=k==='rejet'?'rejetee':'annulee'; decision(t,k==='rejet'?'Rejetée':'Annulée',c); closeModal(); render();
  toast(k==='rejet'?'Tournée rejetée':'Tournée annulée', id+(k==='rejet'?' · renvoyée au préparateur':''),'warn'); };
W.trnOuvrir = i => { const t=T[i]; if(t.wf!=='validee') return toast('Validation requise','La tournée doit être validée par le Manager avant son exécution','err');
  t.st='Ouverte'; decision(t,'Exécution lancée'); render(); toast('Tournée ouverte', t.id+' · disponible sur l\'application mobile de '+t.com,'ok'); };
W.trnCloturer = i => { const t=T[i]; t.st='Clôturée'; decision(t,'Terminée'); render();
  const reste=t.arts.reduce((s,x)=>s+Math.max(0,x.ch-x.vd),0);
  toast('Tournée clôturée', t.id+(t.type==='Livraison'?' · '+FQ(reste)+' unité(s) restante(s) retournée(s) au dépôt':'')+' · '+t.docs.length+' document(s)','ok'); };
W.trnSuppr = i => { if(T[i].wf!=='brouillon') return toast('Suppression impossible','Seul un brouillon se supprime ; annulez la tournée','err');
  const t=T.splice(i,1)[0]; render(); toast('Tournée supprimée', t.id,'ok',()=>{ T.splice(i,0,t); render(); }); };
/* ajout d'un arrêt depuis un autre écran (points de livraison) : tournée modifiable seulement */
function ajouterArret(id, cl){ const t=tourDe(id); if(!t) return false;
  if(t.st!=='Préparée' || t.wf==='soumise' || t.wf==='annulee'){ toast('Tournée non modifiable', id+' · '+etat(t)[0],'err'); return false; }
  if(t.stops.some(s=>s.cl===cl)){ toast('Arrêt déjà présent', cl+' est déjà dans '+id,'warn'); return false; }
  if(livCircuit(t)){ toast('Livraison sur circuit','Les clients de cette tournée sont choisis sur le mobile','err'); return false; }
  t.mode='clients';
  t.stops.splice(t.stops.filter(s=>!s.prospect).length,0,{cl:cl,st:'À visiter'});
  if(t.wf==='validee'||t.wf==='rejetee') t.wf='modifiee';
  decision(t,'Arrêt ajouté : '+cl); return true; }

/* ── Détail d'une tournée (écran des tournées et écran Manager) ── */
const avancement = t => { const vis=t.stops.filter(s=>s.st!=='À visiter').length, n=t.stops.length, p=n?Math.round(vis*100/n):0;
  return '<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;min-width:60px;height:6px;border-radius:3px;background:var(--line)"><div style="width:'+p+'%;height:100%;border-radius:3px;background:var(--ok)"></div></div><span class="mini">'+vis+'/'+n+'</span></div>'; };
const infoClient = n => { const c=CLIENTS().find(x=>x.n===n || n.indexOf(x.n+' — ')===0); if(!c) return '';
  const lieu=n.indexOf(' — ')>0 ? n.split(' — ')[1] : null, L=((X.lieux||{})[c.c]||[]), l=lieu?L.find(x=>x.nom===lieu):L.find(x=>x.defaut)||L[0];
  const cmd=(DB.docs||[]).filter(d=>d.tc===c.c && ['BC','BCV','BLV'].indexOf(d.ty)>=0 && d.e!==3 && d.e!==6);
  return '<div class="mini">'+esc(c.c)+(c.tel?' · '+esc(c.tel):'')+(l?' · '+esc(l.nom)+(l.adresse?', '+esc(l.adresse):'')+(l.contact?' · '+esc(l.contact):''):'')+'</div>'
    +(cmd.length?'<div class="mini">À livrer : '+cmd.map(d=>esc(d.n)+' ('+F(d.ttc||0)+' Ar)').join(', ')+'</div>':''); };
/* plan schématique des arrêts dans l'ordre de visite */
function plan(t){ const D=X.depotGps; if(!D) return ''; const pts=t.stops.map((s,i)=>({s:s,i:i,g:(X.gps||{})[s.cl]})).filter(x=>x.g); if(!pts.length) return '<div class="mini">Aucune position GPS pour ces arrêts.</div>';
  const kx=105, ky=111, Wd=520, H=240, P=(la,lo)=>[(lo-D.lon)*kx,-(la-D.lat)*ky], all=[P(D.lat,D.lon)].concat(pts.map(x=>P(x.g.lat,x.g.lon)));
  const x0=Math.min(...all.map(p=>p[0])), x1=Math.max(...all.map(p=>p[0])), y0=Math.min(...all.map(p=>p[1])), y1=Math.max(...all.map(p=>p[1]));
  const s=Math.min((Wd-40)/((x1-x0)||1),(H-40)/((y1-y0)||1)), Tr=p=>[20+(p[0]-x0)*s,20+(p[1]-y0)*s], d=Tr(all[0]);
  const chemin=[d].concat(pts.map(x=>Tr(P(x.g.lat,x.g.lon)))).concat([d]).map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  return '<svg viewBox="0 0 '+Wd+' '+H+'" style="width:100%;height:auto"><rect width="'+Wd+'" height="'+H+'" rx="8" fill="var(--surface-3)" opacity=".6"/>'
    +'<polyline points="'+chemin+'" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 4"/>'
    +pts.map((x,k)=>{ const p=Tr(P(x.g.lat,x.g.lon)); return '<g><circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="9" fill="var(--accent)"/><text x="'+p[0].toFixed(1)+'" y="'+(p[1]+3.5).toFixed(1)+'" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">'+(k+1)+'</text><title>'+esc(x.s.cl)+'</title></g>'; }).join('')
    +'<rect x="'+(d[0]-6).toFixed(1)+'" y="'+(d[1]-6).toFixed(1)+'" width="12" height="12" fill="#fff" stroke="var(--ink)" stroke-width="2"><title>Dépôt</title></rect></svg>'
    +'<div class="mini">□ dépôt · ① ② … ordre de visite · plan schématique à l\'échelle</div>'; }
const histoCard = (t,cls) => xcard('Historique des validations', (t.hv||[]).length ? xtable(['Date','Par','Décision','Commentaire'], t.hv.map(h=>[esc(h[0]),esc(h[1]),esc(h[2]),esc(h[3]||'')])) : '<div class="mini">Aucune décision.</div>', cls||'c12');
const ressources = t => '<div class="frow fr2" style="margin-bottom:10px"><div class="f"><label>Responsable</label><input readonly value="'+esc(t.com)+'"></div>'
  +'<div class="f"><label>Date</label><input readonly value="'+esc(t.date)+'"></div>'
  +'<div class="f"><label>Véhicule · chauffeur</label><input readonly value="'+esc(t.type==='Livraison'?(t.veh||'—')+' · '+(t.chauffeur||'—'):'Sans véhicule')+'"></div>'
  +'<div class="f"><label>Estimation</label><div style="padding:8px 0">'+estTxt(t)+'</div></div></div>';
const arretsTable = t => xtable(['#','Client / point de livraison','Statut'], t.stops.map((s,i)=>[i+1, esc(s.cl)+(s.prospect?' <span class="mini">prospect</span>':'')+infoClient(s.cl), xb(s.st, stArret(s.st))]));

/* ── Écran des tournées ── */
const visibles = () => T.filter(t=>okSite(t.site) && (!t.site || t.site===DB.site));
xscr('/ventes/tournee-instantanee','Tournées commerciales',['Ventes','Tournées'],'DOCUMENTS_VENTE_GESTION',()=>{
  const V=visibles(), sel = (tourDe(X.trnSel) && V.indexOf(tourDe(X.trnSel))>=0 ? tourDe(X.trnSel) : V[0]);
  const liste = xcard('Tournées · site '+esc(DB.site), V.length ? xtable(['N°','Type','Commercial','Date','Avancement','Statut',''], V.map(t=>{ const i=T.indexOf(t);
      return ['<a class="mono" style="cursor:pointer;color:var(--accent)" onclick="X.trnSel=\''+t.id+'\';render()">'+t.id+'</a>'+(sel&&sel.id===t.id?' ●':''),
        esc(t.type)+(t.type==='Livraison'?'<div class="mini">'+esc(t.veh)+(t.chauffeur?' · '+esc(t.chauffeur):'')+'</div>':''), esc(t.com), esc(t.date),
        (livCircuit(t) ? t.stops.length+' livré(s)<div class="mini">clients non définis</div>' : avancement(t))+(t.mode==='circuit'?'<div class="mini">'+esc((circuits().find(c=>c.id===t.circ)||{}).nom||'circuit')+'</div>':''),
        badge(t),
        '<span style="white-space:nowrap">'
          +(t.st==='Préparée'&&['brouillon','rejetee','modifiee'].indexOf(t.wf)>=0?xbtn('Soumettre','trnSoumettre('+i+')','p',1)+' ':'')
          +(t.st==='Préparée'&&t.wf==='soumise'&&can('TOURNEE_VALIDATION')?xbtn('Valider / rejeter',"X.tvSel='"+t.id+"';X.tvOng='attente';go('/ventes/tournees-validation')",'p',1)+' ':'')
          +(t.st==='Préparée'&&t.wf==='validee'?xbtn('Lancer l\'exécution','trnOuvrir('+i+')','p',1)+' ':'')
          +(t.st==='Ouverte'?xbtn('Clôturer','trnCloturer('+i+')','s',1)+' ':'')
          +(t.st!=='Clôturée'&&t.wf!=='annulee'&&!(t.st==='Préparée'&&t.wf==='soumise')?'<button class="ra" title="Modifier" onclick="trnModifier('+i+')">✎</button> ':'')
          +(t.st==='Préparée'&&t.wf==='soumise'?'<button class="ra" title="Retirer la soumission" onclick="trnRetirer('+i+')">↶</button> ':'')
          +(t.st==='Préparée'&&t.wf!=='annulee'&&t.wf!=='brouillon'?'<button class="ra" title="Annuler la tournée" onclick="trnAnnuler('+i+')">⊘</button> ':'')
          +(t.wf==='brouillon'&&t.st==='Préparée'?'<button class="ra" title="Supprimer" onclick="trnSuppr('+i+')">✕</button>':'')+'</span>']; }),
      '<span>Brouillon → Soumise → Validée (Manager) → En cours d\'exécution → Terminée · une tournée ouverte est proposée sur l\'application mobile du commercial</span>')
      : '<div class="mini">Aucune tournée sur le site '+esc(DB.site)+'.</div>','c12');
  const detail = !sel ? '' :
    xcard('Arrêts · '+esc(sel.id)+' · '+esc(sel.type)+' '+badge(sel), ressources(sel)+(livCircuit(sel) ? '<div class="mini" style="margin-bottom:8px">Circuit <b>'+esc((circuits().find(c=>c.id===sel.circ)||{}).nom||'')+'</b> : clients non définis à l\'avance. '
        +'Clients proposés sur le mobile : '+esc(clientsCircuit(sel).join(', ')||'aucun client localisé (tous les clients sont proposés)')+'.</div>' : '')
      + arretsTable(sel),'c6')
    +(sel.type==='Livraison'
      ? xcard('Articles chargés · '+esc(sel.veh), xtable(['Article','>Chargé','>Livré','>Restant'], sel.arts.map(x=>{ const a=artDe(x.r);
          return [esc(a.d), FQ(x.ch), FQ(x.vd), '<b>'+FQ(Math.max(0,x.ch-x.vd))+'</b>']; }),
          '<span>Vente en livraison : Bon de livraison + Facture, uniquement sur ces articles</span>'),'c6')
      : xcard('Saisie sur l\'application mobile', '<div class="mini" style="line-height:1.6">Tournée de type <b>'+esc(sel.type)+'</b> : prise de commande en <b>Bon de commande</b> (commande client) '
          +'avec la liste des articles en stock. Les prix et remises suivent les règles de Catalogue › Tarifs et la fiche de chaque client.</div>','c6'))
    +histoCard(sel,'c6')
    +xcard('Documents de la tournée ('+sel.docs.length+')', sel.docs.length
        ? xtable(['Pièce','Client','>Total TTC',''], sel.docs.map(x=>['<b class="mono">'+x.n+'</b> <span class="mini">'+esc(x.tyl)+'</span>', esc(x.t), F(x.ttc), xbtn('Ouvrir','go(\'/document/'+x.n+'\')','s',1)]))
        : '<div class="mini">Aucun document synchronisé pour cette tournée.</div>','c6');
  return xnote('Définissez la tournée du commercial : <b>liste de clients</b> à visiter (ordre de visite modifiable) ou <b>circuit de prospection</b>. '
      +'La tournée est <b>soumise au Manager</b> ; elle ne peut être exécutée qu\'une fois <b>validée</b>. '
      +'En <b>livraison</b>, l\'application mobile vend directement en Bon de livraison + Facture sur les articles chargés ; '
      +'pour tous les types de tournée, la prise de commande se fait en Bon de commande avec les articles en stock.','i')
    + xgrid((X.trnF ? formHtml(X.trnF) : '') + liste + detail);
},{sub:'Tournées des commerciaux : préparation, validation par le Manager, exécution et suivi',
   acts:()=>xbtn('+ Nouvelle tournée','trnNouvelle()','p')});
{ const v = NAV.find(n=>n.id==='ventes'); if(v) v.sub.forEach(s=>{ if(s[1]==='/ventes/tournee-instantanee') s[0]='Tournées commerciales'; }); }

/* ── Écran Manager : validation des tournées ── */
X.tvSel = X.tvSel || null; X.tvOng = X.tvOng || 'attente';
xscr('/ventes/tournees-validation','Validation des tournées',['Ventes','Tournée','Validation des tournées'],'TOURNEE_VALIDATION',()=>{
  const P=T.filter(t=>okSite(t.site)), att=P.filter(t=>t.st==='Préparée'&&t.wf==='soumise');
  const dec=[]; P.forEach(t=>(t.hv||[]).forEach(h=>{ if(/Validée|Rejetée|Annulée/.test(h[2])) dec.push([t,h]); }));
  const L=X.tvOng==='toutes'?P:att;
  const sel=tourDe(X.tvSel) && L.indexOf(tourDe(X.tvSel))>=0 ? tourDe(X.tvSel) : L[0];
  const ong='<div class="tabsl">'+[['attente','À valider',att.length],['decisions','Historique des décisions',dec.length],['toutes','Toutes les tournées',P.length]].map(o=>'<button class="tabl'+(X.tvOng===o[0]?' on':'')+'" onclick="X.tvOng=\''+o[0]+'\';render()">'+o[1]+' <span class="mini">'+o[2]+'</span></button>').join('')+'</div><div style="height:12px"></div>';
  const intro=xnote('Tournées des sites '+esc((W.SITES?W.SITES.autorises():[DB.site]).join(', '))+'. Vérifiez les points de livraison, l\'ordre des visites et les ressources, puis <b>validez</b> ou <b>rejetez</b> (commentaire obligatoire). Seule une tournée validée peut être exécutée.','i');
  if(X.tvOng==='decisions') return intro+ong+(dec.length?xtable(['Date','Tournée','Décision','Par','Commentaire'], dec.sort((a,b)=>b[1][0].localeCompare(a[1][0])).map(x=>[esc(x[1][0]),'<a class="mono" style="cursor:pointer;color:var(--accent)" onclick="X.tvSel=\''+x[0].id+'\';X.tvOng=\'toutes\';render()">'+x[0].id+'</a>', xb(x[1][2], /Validée/.test(x[1][2])?'o':/Rejetée/.test(x[1][2])?'d':'n'), esc(x[1][1]), esc(x[1][3]||'')]),'<span>'+dec.length+' décision(s)</span>'):xnote('Aucune décision enregistrée.','i'));
  const liste=L.length ? xtable(['N°','Type','Responsable','Date','Arrêts','Estimation','Statut',''], L.map(t=>['<a class="mono" style="cursor:pointer;color:var(--accent)" onclick="X.tvSel=\''+t.id+'\';render()">'+t.id+'</a>'+(sel&&sel.id===t.id?' ●':''),
      esc(t.type), esc(t.com), esc(t.date), livCircuit(t)?'circuit':t.stops.length, estTxt(t), badge(t), xbtn('Détail',"X.tvSel='"+t.id+"';render()",'s',1)]),'<span>'+L.length+' tournée(s)</span>')
    : xnote('Aucune tournée en attente de validation.','i');
  const i=sel?idx(sel.id):-1;
  const detail = !sel ? '' : xgrid(
      xcard('Tournée '+esc(sel.id)+' · '+esc(sel.type)+' '+badge(sel), ressources(sel)
        +'<div style="display:flex;gap:8px;margin-bottom:12px">'+(sel.st==='Préparée'&&sel.wf==='soumise'?xbtn('Valider la tournée','trnValider('+i+')','p')+xbtn('Rejeter','trnRejeter('+i+')','s'):'<span class="mini">Aucune décision attendue sur cette tournée.</span>')+'</div>'
        +arretsTable(sel)
        +(sel.type==='Livraison'&&sel.arts.length?'<div style="margin-top:10px"><b>Articles chargés</b>'+xtable(['Article','>Quantité','>Stock'],sel.arts.map(x=>{ const a=artDe(x.r); return [esc(a.d),FQ(x.ch),'<span style="color:'+(x.ch>(a.q||0)?'var(--danger)':'inherit')+'">'+FQ(a.q||0)+'</span>']; }))+'</div>':''),'c8')
      +xcard('Points de livraison et ordre de visite', plan(sel),'c4')+histoCard(sel,'c12'));
  return intro+ong+liste+'<div style="height:16px"></div>'+detail;
},{sub:'Tournées en attente, détail, décision et historique'});

/* menu : « Validation des tournées » dans le sous-menu Tournée (ext-menus.js construit les sous-menus après ce fichier) */
document.addEventListener('DOMContentLoaded',()=>{ const v=NAV.find(n=>n.id==='ventes'); if(!v) return;
  const g=v.sub.find(s=>Array.isArray(s[3]) && s[3].some(x=>x[1]==='/ventes/tournee-instantanee')); if(!g || g[2].indexOf('/ventes/tournees-validation')>=0) return;
  const k=g[3].findIndex(x=>x[1]==='/ventes/tournee-instantanee'); g[3].splice(k+1,0,['Validation des tournées','/ventes/tournees-validation']); g[2].push('/ventes/tournees-validation');
  if(typeof render==='function') render(); });
})();
