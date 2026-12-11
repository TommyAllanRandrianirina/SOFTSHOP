/* ══════════════════════════════════════════════════════════════════
   TRÉSORERIE › RECOUVREMENT — PLANS DE RECOUVREMENT
   Un plan de recouvrement affecte des factures à un recouvreur pour une période.
   Unicité :
     • chaque plan a un numéro unique PRC-AAAA-NNNN, jamais réutilisé (même après suppression d'un brouillon) ;
     • un recouvreur par plan : un recouvreur ne porte qu'un seul plan ouvert (Brouillon ou En cours) à la fois ;
     • une facture n'appartient qu'à un seul plan ouvert (Brouillon ou En cours) : elle ne peut pas être
       ajoutée à un autre plan tant que le sien n'est pas clôturé ou annulé.
   Cycle : Brouillon (modifiable) → En cours (les factures passent au recouvreur du plan, relances saisies
   depuis le plan) → Clôturé (montant recouvré figé par facture) ; Brouillon ou En cours → Annulé.
   Données : X.rp = {seq, list:[{n, date, rv, deb, fin, notes, st, fa:[n° facture], l:{facture:{reste0, reste1}},
             h:[[action, date, utilisateur]]}], f, ed}
   Factures : X.rec (ext-logistique.js) ; X.rec[i].plan = n° du plan en cours.
   Remplace l'écran /logistique/recouvrement d'ext-logistique.js (même route, même relance).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window; if(!X.rec) return;
const ST = ['Brouillon','En cours','Clôturé','Annulé'], STK = ['n','i','o','d'];
const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const now = () => (typeof heureNow==='function' ? heureNow() : aujourdhui);
const qs = s => "'"+String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
const iso = d => { const m=/^(\d{2})\/(\d{2})\/(\d{4})/.exec(d||''); return m ? m[3]+'-'+m[2]+'-'+m[1] : ''; };
const frd = s => s ? s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4) : '';
/* recouvreurs actifs du référentiel (Paramétrage › Collaborateurs, type Recouvreur) */
const recouvreurs = () => window.collabNoms ? collabNoms(['Recouvreur']) : (X.col||[]).filter(c=>c.f.includes('Recouvreur')).map(c=>c.n);
const recDe = fa => X.rec.find(r=>r.fa===fa);
const ouvert = P => P.st===0 || P.st===1;
/* Un recouvreur par plan : un recouvreur ne porte qu'un seul plan ouvert (brouillon ou en cours) à la fois */
const planDuRecouvreur = (rv, sauf) => (X.rp?X.rp.list:[]).find(Q=>Q!==sauf && ouvert(Q) && Q.rv===rv);
const recouvreursLibres = sauf => recouvreurs().filter(n=>!planDuRecouvreur(n, sauf));

/* ── Données ── */
const RP = X.rp = X.rp || {seq:0, list:[], f:{st:'*', q:''}, ed:null};
const numero = () => 'PRC-2026-'+String(++RP.seq).padStart(4,'0');
const hist = (P,a) => P.h.unshift([a, now(), user()]);
/* plan ouvert (Brouillon / En cours) qui contient déjà la facture, hors le plan P */
const planDe = (fa, sauf) => RP.list.find(P=>P!==sauf && ouvert(P) && P.fa.includes(fa));
if(!RP.list.length){
  const P={n:numero(), date:'01/08/2026', rv:'Fara Rasoa', deb:'01/08/2026', fin:'31/08/2026', notes:'Relance des impayés Épicerie Mahamasina', st:1,
    fa:['FV-2026-000131','FV-2026-000141'], l:{}, h:[['Plan lancé · 2 facture(s) affectée(s) à Fara Rasoa','01/08 09:10','F. Rasoa'],['Plan créé','01/08 09:00','F. Rasoa']]};
  P.fa.forEach(fa=>{ const r=recDe(fa); if(r){ P.l[fa]={reste0:r.reste}; r.plan=P.n; r.rv=P.rv; } });
  RP.list.push(P);
}
const cur = () => RP.list.find(P=>P.n===RP.ed);
/* lignes du plan : reste au lancement, reste actuel (ou à la clôture), recouvré */
const lignes = P => P.fa.map(fa=>{ const r=recDe(fa)||{fa:fa, cl:'—', ech:'', jr:0, reste:0}, L=P.l[fa]||{};
  const r0 = L.reste0!=null ? L.reste0 : r.reste, r1 = P.st===2&&L.reste1!=null ? L.reste1 : r.reste;
  return {r:r, fa:fa, reste0:r0, reste:r1, recouvre:Math.max(0, r0-r1)}; });
const totaux = P => { const L=lignes(P); return {n:L.length, du:L.reduce((s,l)=>s+l.reste0,0), reste:L.reduce((s,l)=>s+l.reste,0), rec:L.reduce((s,l)=>s+l.recouvre,0)}; };

/* ── Actions ── */
W.rpF = (k,v) => { RP.f[k]=v; render(); };
W.rpOuvrir = n => { RP.ed=n; X.tab.rcv=1; render(); window.scrollTo(0,0); };
W.rpFermer = () => { RP.ed=null; render(); };
W.rpNouveau = () => { if(!recouvreursLibres(null).length) return toast('Aucun recouvreur disponible','Chaque recouvreur porte déjà un plan ouvert : clôturez ou annulez un plan avant d\'en créer un nouveau','err');
  const P={n:numero(), date:aujourdhui, rv:recouvreursLibres(null)[0], deb:aujourdhui, fin:'', notes:'', st:0, fa:[], l:{}, h:[]};
  hist(P,'Plan créé'); RP.list.unshift(P); RP.ed=P.n; X.tab.rcv=1; render(); toast('Plan de recouvrement créé', P.n+' · choisissez le recouvreur et les factures'); };
W.rpSet = (k,v) => { const P=cur(); if(!P||P.st!==0) return; if(k==='deb'||k==='fin') v=frd(v);
  if(k==='fin' && v && P.deb && iso(v)<iso(P.deb)) return toast('Période invalide','La fin du plan ne peut pas précéder son début','err');
  if(k==='deb' && v && P.fin && iso(P.fin)<iso(v)) return toast('Période invalide','Le début du plan ne peut pas suivre sa fin','err');
  if(k==='rv'){ const o=planDuRecouvreur(v, P); if(o) return toast('Recouvreur déjà affecté', v+' porte le plan '+o.n+' ('+ST[o.st].toLowerCase()+'). Un recouvreur par plan.','err'); }
  P[k]=v; if(k==='rv') hist(P,'Recouvreur : '+v); render(); };
W.rpNotes = v => { const P=cur(); if(P && ouvert(P)) P.notes=v; };
W.rpAjouter = fa => { const P=cur(); if(!P||P.st!==0||!fa) return; const r=recDe(fa); if(!r) return;
  if(P.fa.includes(fa)) return toast('Facture déjà dans le plan', fa,'warn');
  const o=planDe(fa,P); if(o) return toast('Facture déjà affectée', fa+' appartient au plan '+o.n+' ('+ST[o.st].toLowerCase()+', '+o.rv+'). Une facture ne peut figurer que dans un seul plan ouvert.','err');
  if(!(r.reste>0)) return toast('Facture soldée', fa+' : aucun reste dû','err');
  P.fa.push(fa); render(); };
W.rpAjouterTout = () => { const P=cur(); if(!P||P.st!==0) return; const L=dispo(P); L.forEach(r=>P.fa.push(r.fa)); render(); toast('Factures ajoutées', L.length+' facture(s) disponible(s) ajoutée(s)'); };
W.rpRetirer = fa => { const P=cur(); if(!P||P.st!==0) return; P.fa=P.fa.filter(x=>x!==fa); render(); };
W.rpLancer = () => { const P=cur(); if(!P||P.st!==0) return;
  if(!P.rv) return toast('Recouvreur obligatoire','Choisissez le recouvreur du plan','err');
  { const o=planDuRecouvreur(P.rv, P); if(o) return toast('Recouvreur déjà affecté', P.rv+' porte le plan '+o.n+'. Un recouvreur par plan : choisissez un autre recouvreur.','err'); }
  if(!P.deb||!P.fin) return toast('Période obligatoire','Indiquez le début et la fin du plan','err');
  if(!P.fa.length) return toast('Aucune facture','Ajoutez au moins une facture à recouvrer','err');
  const pris=P.fa.map(fa=>[fa,planDe(fa,P)]).filter(x=>x[1]);
  if(pris.length) return toast('Factures déjà affectées', pris.map(x=>x[0]+' → '+x[1].n).join(', '),'err');
  P.fa.forEach(fa=>{ const r=recDe(fa); P.l[fa]={reste0:r.reste}; r.plan=P.n; r.rv=P.rv; });
  P.st=1; hist(P,'Plan lancé · '+P.fa.length+' facture(s) affectée(s) à '+P.rv); render();
  toast('Plan lancé', P.n+' · '+P.fa.length+' facture(s) affectée(s) à '+P.rv,'ok'); };
W.rpCloturer = () => { const P=cur(); if(!P||P.st!==1) return; const T=totaux(P);
  P.fa.forEach(fa=>{ const r=recDe(fa); if(r){ (P.l[fa]=P.l[fa]||{reste0:r.reste}).reste1=r.reste; if(r.plan===P.n) r.plan=null; } });
  P.st=2; hist(P,'Plan clôturé · recouvré '+F(T.rec)+' Ar sur '+F(T.du)+' Ar'); render();
  toast('Plan clôturé', P.n+' · '+F(T.rec)+' Ar recouvrés · '+F(T.reste)+' Ar restent dus (factures libérées pour un nouveau plan)','ok'); };
W.rpAnnuler = () => { const P=cur(); if(!P||!ouvert(P)) return;
  P.fa.forEach(fa=>{ const r=recDe(fa); if(r && r.plan===P.n) r.plan=null; });
  P.st=3; hist(P,'Plan annulé'); render(); toast('Plan annulé', P.n+' · factures libérées','warn'); };
W.rpSupprimer = () => { const P=cur(); if(!P||P.st!==0) return toast('Suppression impossible','Seul un plan en brouillon peut être supprimé','err');
  RP.list.splice(RP.list.indexOf(P),1); RP.ed=null; render(); toast('Brouillon supprimé', P.n+' · ce numéro ne sera pas réutilisé'); };
W.rpRelance = fa => { const i=X.rec.findIndex(r=>r.fa===fa); if(i>=0) modal('rec-relance', i); };

/* factures disponibles pour le plan : reste dû, pas dans un autre plan ouvert */
const dispo = P => X.rec.filter(r=>r.reste>0 && !P.fa.includes(r.fa) && !planDe(r.fa,P));

/* ── Fiche plan ── */
function fiche(P){ const ed=P.st===0, T=totaux(P), L=lignes(P), taux=T.du?Math.round(T.rec/T.du*1000)/10:0;
  const ro = v => '<input readonly value="'+esc(v||'—')+'">';
  const barre = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'+xbtn('← Plans de recouvrement','rpFermer()','s')
    +(P.st===0?xbtn('Lancer le plan','rpLancer()','p')+xbtn('Supprimer','rpSupprimer()','s'):'')
    +(P.st===1?xbtn('Clôturer le plan','rpCloturer()','p'):'')+(ouvert(P)?xbtn('Annuler le plan','rpAnnuler()','d'):'')+'</div>';
  const info = [
    'Brouillon : choisissez le recouvreur, la période et les factures. Une facture déjà dans un autre plan ouvert ne peut pas être ajoutée.',
    'En cours : les factures sont affectées à '+esc(P.rv)+'. Saisissez les relances depuis le plan ; le montant recouvré se met à jour avec les paiements.',
    'Clôturé : montants recouvrés figés à la clôture. Les factures encore dues peuvent entrer dans un nouveau plan.',
    'Annulé : les factures ont été libérées.'][P.st];
  const tete = xcard('Plan de recouvrement · <span class="mono">'+esc(P.n)+'</span> '+xb(ST[P.st],STK[P.st]),
    '<div class="frow fr4" style="align-items:end">'
    +'<div class="f"><label>Recouvreur <span class="req">*</span></label>'+(ed?xsel(recouvreursLibres(P).length?recouvreursLibres(P):[P.rv||''],P.rv,"rpSet('rv',this.value)",'100%')
      +'<span class="hint">Un recouvreur par plan : ceux qui portent déjà un plan ouvert ne sont pas proposés</span>':ro(P.rv))+'</div>'
    +'<div class="f"><label>Début <span class="req">*</span></label>'+(ed?'<input type="date" value="'+iso(P.deb)+'" onchange="rpSet(\'deb\',this.value)">':ro(P.deb))+'</div>'
    +'<div class="f"><label>Fin <span class="req">*</span></label>'+(ed?'<input type="date" value="'+iso(P.fin)+'" onchange="rpSet(\'fin\',this.value)">':ro(P.fin))+'</div>'
    +'<div class="f"><label>Créé le</label>'+ro(P.date)+'</div></div>'
    +'<div class="f" style="margin-top:10px"><label>Notes</label><input value="'+esc(P.notes)+'"'+(ouvert(P)?' onchange="rpNotes(this.value)"':' readonly')+' placeholder="Objectif, consignes au recouvreur…"></div>','c12');
  const kpis = xgrid(xkpi('Factures',T.n,'','dans le plan')+xkpi('À recouvrer',F(T.du),'Ar',P.st===0?'reste dû actuel':'au lancement du plan')
    +xkpi('Recouvré',F(T.rec),'Ar',taux+' % du montant')+xkpi('Reste dû',F(T.reste),'Ar',P.st===2?'à la clôture':'à ce jour'));
  const D = ed ? dispo(P) : [];
  const ajout = ed ? '<div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap;margin-top:12px"><div class="f" style="min-width:320px"><label>Ajouter une facture</label>'
      +(D.length?xsel([['','Choisir une facture disponible…']].concat(D.map(r=>[r.fa, r.fa+' · '+r.cl+' · '+F(r.reste)+' Ar'+(r.jr?' · '+r.jr+' j de retard':'')])),'','rpAjouter(this.value)','100%')
        :'<input readonly value="Aucune facture disponible (toutes dans un plan ouvert ou soldées)">')+'</div>'
      +(D.length?xbtn('Ajouter les '+D.length+' factures disponibles','rpAjouterTout()','s'):'')+'</div>' : '';
  const tab = xtable(['Facture','Client','Échéance','>Retard (j)','>'+(P.st===0?'Reste dû':'Dû au lancement'),'>Recouvré','>Reste dû','Dernier résultat',''],
    L.map(l=>['<span class="mono">'+esc(l.fa)+'</span>', esc(l.r.cl), esc(l.r.ech||''), l.r.jr?'<b style="color:var(--danger)">'+l.r.jr+'</b>':'—', F(l.reste0),
      l.recouvre?'<b style="color:var(--ok)">'+F(l.recouvre)+'</b>':'—', F(l.reste), l.r.res?esc(l.r.res):'<span class="mini">aucune relance</span>',
      ed?'<button class="b b-s b-sm" onclick="rpRetirer('+qs(l.fa)+')">Retirer</button>':P.st===1&&l.reste>0?'<span style="white-space:nowrap">'+(W.rpEncaisser?'<button class="b b-p b-sm" onclick="rpEncaisser('+qs(l.fa)+')">Encaisser</button> ':'')
        +'<button class="b b-s b-sm" onclick="rpRelance('+qs(l.fa)+')">Saisir la relance</button></span>':'']),
    '<span>'+T.n+' facture(s)</span><span>Recouvré <b>'+F(T.rec)+' Ar</b> sur '+F(T.du)+' Ar</span>');
  return barre+xnote(info, P.st===3?'w':'i')+xgrid(tete)+'<div style="height:14px"></div>'+kpis+'<div style="height:14px"></div>'
    +xgrid(xcard('Factures du plan', tab+ajout, 'c12'))+'<div style="height:14px"></div>'
    +xgrid(xcard('Historique du plan', xtable(['Action','Date et heure','Utilisateur'], P.h.map(h=>[esc(h[0]),esc(h[1]),esc(h[2])])), 'c12')); }

/* ── Onglet Factures à recouvrer (le recouvreur d'une facture en plan est celui du plan) ── */
function ongletFactures(){ const par={}; X.rec.forEach(r=>{ const p=par[r.rv]=par[r.rv]||{n:0,m:0,s:0}; p.n++; p.m+=r.reste; if(r.res) p.s++; });
  const sansPlan=X.rec.filter(r=>r.reste>0&&!planDe(r.fa)).length;
  return xnote('Affectez les factures à un recouvreur au moyen d\'un <b>plan de recouvrement</b> (onglet « Plans de recouvrement »). <b>'+sansPlan+'</b> facture(s) due(s) hors plan.','i')
    /* Tableau compact (7 colonnes) : retard sous l'échéance, plan sous le recouvreur */
    +'<div class="rg-tab">'+xtable(['Facture','Client','Échéance','>Reste dû','Recouvreur · plan','Dernier résultat',''],X.rec.map((r,i)=>{ const P=planDe(r.fa);
      return ['<span class="mono">'+r.fa+'</span>', esc(r.cl), esc(r.ech)+(r.jr?'<div class="mini" style="color:var(--danger);font-weight:600">'+r.jr+' j de retard</div>':''), F(r.reste),
        (P&&P.st===1 ? esc(r.rv) : '<span class="mini">'+esc(r.rv||'—')+'</span>')
          +'<div>'+(P ? '<a href="javascript:void 0" onclick="rpOuvrir('+qs(P.n)+')"><b class="mono">'+P.n+'</b></a> '+xb(ST[P.st],STK[P.st]) : '<span class="mini">hors plan</span>')+'</div>',
        r.res?'<span class="mini">'+esc(r.res)+'</span>':'<span class="mini">aucune relance</span>', '<span style="white-space:nowrap">'+(r.reste>0&&W.rpEncaisser?'<button class="b b-p b-sm" onclick="rpEncaisser('+qs(r.fa)+')">Encaisser</button> ':'')
          +'<button class="b b-s b-sm" onclick="modal(\'rec-relance\','+i+')">Relance</button></span>']; }),
     '<span>Total à recouvrer <b>'+F(X.rec.reduce((a,r)=>a+r.reste,0))+' Ar</b></span>')+'</div>'
   +'<div style="height:16px"></div>'+xcard('État de suivi par recouvreur',xtable(['Recouvreur','>Factures','>Montant à recouvrer','>Relancées','>Plans en cours'],
     Object.keys(par).map(k=>[esc(k),par[k].n,F(par[k].m),par[k].s+' / '+par[k].n, RP.list.filter(P=>P.st===1&&P.rv===k).length])),'c12'); }

/* ── Onglet Plans de recouvrement ── */
function ongletPlans(){ const f=RP.f, q=sansAccent(f.q||'').toLowerCase();
  const rows=RP.list.filter(P=>(f.st==='*'||String(P.st)===f.st)&&(!q||sansAccent(P.n+' '+P.rv+' '+P.notes+' '+P.fa.join(' ')+' '+P.fa.map(fa=>(recDe(fa)||{}).cl).join(' ')).toLowerCase().includes(q)));
  const enc=RP.list.filter(P=>P.st===1), Te=enc.map(totaux);
  return xnote('Chaque plan a un <b>numéro unique</b> et une facture ne figure que dans <b>un seul plan ouvert</b> (brouillon ou en cours). Le lancement affecte les factures au recouvreur du plan ; la clôture fige le montant recouvré.','i')
    +'<div class="tabsl">'+[['*','Tous',RP.list.length]].concat(ST.map((s,i)=>[String(i),s,RP.list.filter(P=>P.st===i).length])).map(x=>'<button class="tabl'+(f.st===x[0]?' on':'')+'" onclick="rpF(\'st\',\''+x[0]+'\')">'+x[1]+' <span class="mini">'+x[2]+'</span></button>').join('')+'</div>'
    +'<div class="filters" style="margin-top:12px"><div class="f"><label>Recherche</label><input value="'+esc(f.q)+'" placeholder="N°, recouvreur, client, facture" style="width:260px" onchange="rpF(\'q\',this.value)"></div></div>'
    +xgrid(xkpi('Plans en cours',enc.length,'',RP.list.filter(P=>P.st===0).length+' brouillon(s)')+xkpi('Montant en recouvrement',F(Te.reduce((s,t)=>s+t.reste,0)),'Ar','reste dû des plans en cours')
      +xkpi('Recouvré (plans en cours)',F(Te.reduce((s,t)=>s+t.rec,0)),'Ar','depuis le lancement')+xkpi('Factures hors plan',X.rec.filter(r=>r.reste>0&&!planDe(r.fa)).length,'','à affecter'))
    +'<div style="height:16px"></div>'
    +(rows.length?xtable(['N°','Recouvreur','Période','>Factures','>À recouvrer','>Recouvré','Statut',''],rows.map(P=>{ const T=totaux(P);
        return ['<a href="javascript:void 0" onclick="rpOuvrir('+qs(P.n)+')"><b class="mono">'+P.n+'</b></a>', esc(P.rv||'—'), esc((P.deb||'—')+' → '+(P.fin||'—')), T.n, F(T.du), F(T.rec),
          xb(ST[P.st],STK[P.st]), xbtn(P.st===0?'Modifier':'Consulter','rpOuvrir('+qs(P.n)+')','s',1)]; }),'<span>'+rows.length+' plan(s)</span>')
     :xnote('Aucun plan ne correspond aux filtres.','i')); }

xscr('/logistique/recouvrement','Recouvrement',['Règlements','Recouvrement'],'REGLEMENT_GESTION',()=>{
  if(RP.ed && cur()) return fiche(cur());
  RP.ed=null; const t=xt('rcv');
  return xtabs('rcv',['Factures à recouvrer ('+X.rec.length+')','Plans de recouvrement ('+RP.list.length+')'])+'<div style="height:14px"></div>'+(t===1?ongletPlans():ongletFactures());
},{sub:'Factures échues et impayées · plans de recouvrement affectant les factures à un recouvreur · résultat de chaque relance',
   acts:()=>RP.ed&&cur()?'':xbtn('Nouveau plan de recouvrement','rpNouveau()','p')});
})();
