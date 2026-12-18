/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — MODALES
   Catalogue des modales : chacune documente la règle de gestion qu'elle
   applique. Le bouton principal valide d'abord le formulaire (validation.js,
   colonne « Validation » du catalogue §6) ; les modales de calcul
   (encaissement, règlement, mouvement de stock, fermeture de session)
   recalculent leurs totaux à chaque frappe.
   ══════════════════════════════════════════════════════════════════ */

let MODAL=null;
/* Préparation propre à certaines modales, à chaque ouverture. */
const MODAL_INIT = {
  'encaissement':()=>{ S.pay={mode:0, remis:50000}; },
  'fermeture':()=>{ const th=theoFermeture(); S.wiz=1; S.fc=[th[0]-2500,th[1],th[2]]; S.fj={motif:'',com:''}; },
  'reglement':arg=>initReglement(arg),
  'mvt-stock':arg=>{ S.ms={sens:arg&&arg.sens||'Entrée', lignes:[{r:arg&&arg.r||'ART-00087', q:2}]}; }
};
function modal(k,arg){ MODAL={k:k,arg:arg,neuf:true}; if(MODAL_INIT[k]) MODAL_INIT[k](arg); renderOverlay(); }
function closeModal(){ MODAL=null; renderOverlay(); }
const mb = () => document.querySelector('#overlay .mod .mb');
/* Case d'en-tête d'un tableau : coche ou décoche toutes les lignes. */
function toutCocher(el){ el.closest('table').querySelectorAll('tbody input[type=checkbox]').forEach(c=>{ c.checked=el.checked; effacerErreur(c); }); }
const heure = () => new Date().toTimeString().slice(0,5);
const articleRef = r => DB.articles.find(a=>a.r===r);

/* ── Règlement (M-24) : modes de paiement et documents à solder ──── */
function initReglement(arg){
  const facture = typeof arg==='string' ? DB.docs.find(d=>d.n===arg&&d.ty==='FV') : null;
  const ouvert = DB.docs.find(d=>d.ty==='FV'&&d.rr>0&&d.tc);
  const tc = facture ? facture.tc : arg&&arg.tc || (ouvert&&ouvert.tc) || (DB.tiers.find(t=>t.t==='C')||{}).c;
  const tiers = DB.tiers.find(t=>t.c===tc);
  const factures = facture ? [facture] : DB.docs.filter(d=>d.ty==='FV'&&d.tc===tc&&d.rr>0);
  const docs = factures.flatMap(d=>regEcheances(d)).sort((a,b)=>regDateKey(a.date)-regDateKey(b.date));
  const disponible = docs.reduce((s,d)=>s+d.rr,0);
  const montant = facture ? Math.min(1000000,disponible) : 1000000;
  S.rg={source:facture?'facture':'client',facture:facture&&facture.n,tc:tc,tiers:tiers?tiers.n:(facture&&facture.t)||'—',
    ref:nouveauReglementRef(),date:DATE_SYS.fr,imputer:!!facture,
    modes:[{m:'Espèces',v:montant,ref:''}],docs:docs};
  imputerReglement();
}
function regDateKey(date){
  const p=String(date||'').split('/');
  return p.length===3?+(p[2]+p[1]+p[0]):0;
}
function regEcheances(d){
  const lignes=Array.isArray(d.ech)&&d.ech.length?d.ech:[{d:d.ec||d.d,m:d.ttc||d.rr,mode:'Virement'}];
  const historiques=DB.reglements||[];
  const payes=lignes.map((e,i)=>historiques.reduce((s,r)=>s+(r.imputations||[])
    .filter(x=>x.facture===d.n&&x.echeance===i).reduce((a,x)=>a+(+x.montant||0),0),0));
  const connus=lignes.map((e,i)=>Math.max(+e.pay||0,payes[i]));
  const total=lignes.reduce((s,e)=>s+(+e.m||0),0);
  let dejaPaye=Math.max(0,total-Math.max(0,d.rr)-connus.reduce((s,v)=>s+v,0));
  return lignes.map((e,i)=>{
    const resteImplicite=Math.min(Math.max(0,(+e.m||0)-connus[i]),dejaPaye);
    dejaPaye-=resteImplicite;
    return {n:d.n,i:i,date:e.d||d.ec||d.d,montant:+e.m||0,
      rr:Math.max(0,(+e.m||0)-connus[i]-resteImplicite),imp:0};
  }).filter(e=>e.rr>0);
}
function nouveauReglementRef(){
  const dernier=(DB.reglements||[]).reduce((max,r)=>{
    const m=/(\d+)$/.exec(r.ref||''); return m?Math.max(max,+m[1]):max;
  },890);
  return 'ENC-2026-'+String(dernier+1).padStart(6,'0');
}
/* Imputation automatique du plus ancien au plus récent (REG-09). */
function imputerReglement(){
  if(!S.rg.imputer){ S.rg.docs.forEach(d=>d.imp=0); return; }
  let reste=S.rg.modes.reduce((a,m)=>a+(m.v>0?m.v:0),0);
  S.rg.docs.forEach(d=>{ d.imp=Math.min(d.rr,reste); reste-=d.imp; });
}
function totauxReglement(){
  const tm=S.rg.modes.reduce((a,m)=>a+(isNaN(m.v)?0:m.v),0), ti=S.rg.docs.reduce((a,d)=>a+(!isNaN(d.imp)?d.imp:0),0);
  return {tm:tm, ti:ti, na:tm-ti};
}
function majReglement(){
  const r=mb(); if(!r) return;
  const {tm,ti,na}=totauxReglement();
  S.rg.docs.forEach((d,j)=>{ const i=r.querySelector('[data-k="imp'+j+'"]'); if(i&&document.activeElement!==i) i.value=F(d.imp); });
  r.querySelector('[data-t="tm"]').textContent=FS(tm)+' Ar';
  r.querySelector('[data-t="ti"]').textContent=FS(ti)+' Ar';
  r.querySelector('[data-t="na"]').textContent=FS(na)+' Ar';
  const c=r.querySelector('[data-t="ctl"]');
  const facture=S.rg.source==='facture', libre=!facture&&!S.rg.imputer;
  c.textContent = libre?'✓ règlement non imputé':na===0?'✓ paiement entièrement imputé':facture?'✗ écart '+FS(na)+' Ar':'Part non imputée : '+FS(na)+' Ar';
  c.style.color = facture&&na!==0 ? 'var(--danger)' : 'var(--ok)';
}
function regMode(i,champ,el){
  const m=S.rg.modes[i];
  if(champ==='v'){ m.v=NUM(el.value); imputerReglement(); majReglement(); } else m[champ]=el.value;
}
function regModeAjout(){ S.rg.modes.push({m:'Chèque',v:0,ref:''}); renderOverlay(); }
function regModeSuppr(i){ S.rg.modes.splice(i,1); imputerReglement(); renderOverlay(); }
function regAffect(el){ S.rg.imputer=el.checked; imputerReglement(); renderOverlay(); }
function regImp(j,el){ S.rg.docs[j].imp=NUM(el.value); majReglement(); }
function reglesReglement(r){
  const e=regleDate(r,'Date du règlement'), {tm,ti}=totauxReglement(), date=champ(r,'Date du règlement');
  if(date&&!date.value.trim()) e.push([date,'La date du règlement est obligatoire.']);
  S.rg.modes.forEach((m,i)=>{ if(!(m.v>0)) e.push([r.querySelector('[data-k="mv'+i+'"]'),'Le montant de chaque mode doit être supérieur à zéro.']); });
  if(!S.rg.modes.length) e.push([r.querySelector('.tw'),'Ajoutez au moins un mode de paiement.']);
  S.rg.docs.forEach((d,j)=>{ if(S.rg.imputer&&!(d.imp>=0)) e.push([r.querySelector('[data-k="imp'+j+'"]'),'Saisissez un montant imputé positif ou nul.']);
    else if(S.rg.imputer&&d.imp>d.rr) e.push([r.querySelector('[data-k="imp'+j+'"]'),'Imputation supérieure au reste de l’échéance '+d.date+' ('+FS(d.rr)+' Ar).']); });
  if(S.rg.source==='facture'&&tm!==ti) e.push([r.querySelectorAll('.tw')[1],'Pour régler cette facture, le total des modes ('+FS(tm)+' Ar) doit égaler le montant imputé ('+FS(ti)+' Ar).']);
  if(S.rg.source==='client'&&ti>tm) e.push([r.querySelectorAll('.tw')[1],'Le montant imputé ne peut pas dépasser le total du règlement.']);
  return e;
}
function enregistrerReglement(){
  if(!valider('reglement')) return;
  const R=S.rg, {tm,ti}=totauxReglement(), date=champ(mb(),'Date du règlement').value;
  const imputations=R.docs.filter(x=>x.imp>0).map(x=>({facture:x.n,echeance:x.i,date:x.date,montant:x.imp}));
  const factures=[...new Set(imputations.map(x=>x.facture))];
  const reg={ref:R.ref,date:date,client:R.tiers,clientId:R.tc,facture:factures.join(', ')||'—',
    mode:R.modes.map(m=>m.m).join(', '),modes:R.modes.map(m=>({mode:m.m,montant:m.v,ref:m.ref})),
    montant:tm,impute:ti,nonAffecte:tm-ti,imputations:imputations,etat:'Encaissé',
    echeance:[...new Set(imputations.map(x=>x.date))].join(', ')||'—'};
  if(!DB.reglements) DB.reglements=[];
  DB.reglements.push(reg);
  imputations.forEach(x=>{
    const d=DB.docs.find(y=>y.n===x.facture);
    if(!d) return;
    if(!Array.isArray(d.ech)||!d.ech.length) d.ech=[{d:d.ec||d.d,m:d.ttc||d.rr,mode:'Virement',pay:0}];
    d.ech[x.echeance].pay=(+d.ech[x.echeance].pay||0)+x.montant;
    d.rr=Math.max(0,d.rr-x.montant);
    if(d.rr===0){ d.e=6; d.el='Réglé'; }
  });
  closeModal(); render();
  toast('Règlement enregistré',reg.ref+' · '+FS(tm)+' Ar'+(reg.nonAffecte?' · '+FS(reg.nonAffecte)+' Ar non imputés':'')+' · écriture comptable générée','ok');
}

/* ── Mouvement de stock (M-29) ─────────────────────────────────────── */
function majMvtStock(){
  const r=mb(); if(!r) return;
  let tot=0;
  S.ms.lignes.forEach((l,i)=>{ const a=articleRef(l.r), v=(l.q>0?l.q:0)*a.cmup; tot+=v;
    const c=r.querySelector('[data-t="v'+i+'"]'); if(c) c.textContent=FS(v); });
  r.querySelector('[data-t="vt"]').textContent=FS(tot)+' Ar';
}
function msQte(i,el){ S.ms.lignes[i].q=NUM(el.value); majMvtStock(); }
function msSens(el){ S.ms.sens=el.value.indexOf('Sortie')===0?'Sortie':'Entrée'; }
function msSuppr(i){ const l=S.ms.lignes.splice(i,1)[0]; renderOverlay();
  toast('Ligne retirée',articleRef(l.r).d,'ok',()=>{ if(MODAL&&MODAL.k==='mvt-stock'){ S.ms.lignes.splice(i,0,l); renderOverlay(); } }); }
function msAjout(){
  const a=DB.articles.find(x=>x.q!==null&&!S.ms.lignes.some(l=>l.r===x.r));
  if(!a){ toast('Aucun autre article','Tous les articles gérés en stock sont déjà sur le mouvement.','warn'); return; }
  S.ms.lignes.push({r:a.r,q:1}); renderOverlay(); toast('Ligne ajoutée',a.r+' · '+a.d);
}
function validerMvtStock(){
  if(!valider('mvt-stock')) return;
  const sortie=S.ms.sens==='Sortie';
  S.ms.lignes.forEach(l=>{ const a=articleRef(l.r); a.q+= sortie?-l.q:l.q; });
  closeModal(); render();
  toast('Mouvement enregistré',(sortie?'SOR':'ENT')+'-2026-000241 · stock mis à jour, CMUP recalculé','ok');
}

/* ── Fermeture de session (TRE-05, RG-16 à RG-18) ──────────────────── */
const SEUIL_ECART=1000;
const FERM_MODES=['Espèces','Mobile money','Carte'];
/* Théorique par mode ; l'espèce suit les mouvements saisis depuis l'ouverture (RG-16). */
function theoFermeture(){
  /* 1 084 500 Ar au moment de la maquette, prélèvement de 11:24 compris ;
     chaque mouvement saisi ensuite s'y ajoute ou s'en retranche. */
  const {entrees,sorties}=totauxEspeces();
  return [1084500+(entrees-sorties)+100000, 214500, 122000];
}
const ecartsFermeture = () => { const th=theoFermeture(); return S.fc.map((c,i)=>(isNaN(c)?0:c)-th[i]); };
function compter(i,el){
  S.fc[i]=NUM(el.value);
  const r=mb(); if(!r) return;
  const th=theoFermeture(), ec=ecartsFermeture(), tot=ec.reduce((a,v)=>a+v,0);
  ec.forEach((v,j)=>{ const c=r.querySelector('[data-t="ec'+j+'"]'); if(!c) return;
    c.textContent=v===0?'0':(v>0?'+':'')+FS(v); c.style.color=v<0?'var(--danger)':v>0?'var(--warn)':'var(--ink-3)'; c.style.fontWeight=v?'700':''; });
  r.querySelector('[data-t="cpt"]').textContent=F(S.fc.reduce((a,v)=>a+(isNaN(v)?0:v),0))+' Ar';
  const t=r.querySelector('[data-t="ect"]'); t.textContent=FS(tot)+' Ar'; t.style.color=tot?'var(--danger)':'var(--ok)';
}
function reglesFermeture(r){
  if(S.wiz!==1) return [];
  return S.fc.map((v,i)=>!(v>=0)?[r.querySelector('[data-k="fc'+i+'"]'),'Saisissez un montant compté positif ou nul.']:null).filter(Boolean);
}
function fermEtape(d){
  const r=mb();
  if(S.wiz===2&&r){ const m=champ(r,'Motif'), c=champ(r,'Commentaire'); if(m) S.fj.motif=m.value; if(c) S.fj.com=c.value; }
  if(d>0&&!valider('fermeture')) return;
  S.wiz+=d; MODAL.neuf=true; renderOverlay();
}

/* ── Colonnes configurables (M-08) : glisser-déposer à la souris ou au doigt ── */
function glisserColonne(ev){
  const item=ev.target.closest('.perm'), liste=item.parentElement;
  ev.preventDefault(); item.classList.add('drag');
  const bouge=e=>{
    const sous=[...liste.children].find(x=>x!==item&&e.clientY<x.getBoundingClientRect().top+x.offsetHeight/2);
    liste.insertBefore(item, sous||null);
  };
  const fin=()=>{ item.classList.remove('drag'); removeEventListener('pointermove',bouge); removeEventListener('pointerup',fin); };
  addEventListener('pointermove',bouge); addEventListener('pointerup',fin);
}
function appliquerColonnes(){
  if(!valider('colonnes')) return;
  S.cols[S.route+'|'+S.role]=[...mb().querySelectorAll('.cols .perm')].map(l=>({k:l.dataset.k,on:l.querySelector('input').checked}));
  closeModal(); render();
  toast('Colonnes enregistrées','sys_.PreferencesListes','ok');
}

/* ── Export (M-09) : la portée et les colonnes affichées de la liste courante ── */
function exporter(){
  const r=mb(), fmt=champ(r,'Format').value, portee=champ(r,'Portée').value;
  const t=[...document.querySelectorAll('#pg table')].find(x=>x.tHead) ;
  let lignes=[], tetes=[];
  if(t){
    const th=[...t.tHead.rows[0].cells], garde=th.map(c=>!!c.textContent.trim());
    tetes=th.filter((c,i)=>garde[i]).map(c=>c.textContent.trim());
    let trs=[...t.tBodies[0].rows];
    if(portee==='La sélection') trs=trs.filter(tr=>tr.classList.contains('sel'));
    lignes=trs.map(tr=>[...tr.cells].filter((c,i)=>garde[i]).map(c=>c.innerText.replace(/\s*\n\s*/g,' ').trim()));
  }
  if(!lignes.length){ toast('Aucune ligne à exporter','La portée choisie ne contient aucune ligne.','warn'); return; }
  closeModal();
  if(fmt==='CSV'){
    const q=v=>/[";\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;
    const csv='﻿'+[tetes].concat(lignes).map(l=>l.map(q).join(';')).join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    a.download='softshop-'+sansAccent(document.querySelector('#pg h1').textContent).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    toast('Export généré',lignes.length+' ligne'+(lignes.length>1?'s':'')+' · fichier CSV téléchargé · tracé dans sys_.Exports','ok');
  } else toast('Export généré',lignes.length+' ligne'+(lignes.length>1?'s':'')+' · tracé dans sys_.Exports','ok');
}

/* ── Créations : client rapide, article, profil ────────────────────── */
function creerClient(){
  if(!valider('client-rapide')) return;
  const r=mb(), nom=champ(r,'Nom').value.trim();
  const code='CLI-'+String(318+DB.tiers.filter(t=>t.cree).length).padStart(6,'0');
  DB.tiers.push({c:code,n:nom,t:'C',tel:champ(r,'Téléphone').value.trim(),cat:champ(r,'Catégorie').value,
    enc:0,pl:null,r30:0,r60:0,r90:0,rp:0,cree:1});
  S.client=nom; if(typeof posAppliquerGrille==='function') posAppliquerGrille();
  closeModal(); if(POS) renderPOS(); else render();
  toast('Client créé',code+' · code généré par ref.usp_ObtenirProchainNumero','ok');
}
/* Sélection d'un client existant : les prix du panier suivent la grille de sa fiche client. */
function choisirClient(){
  const s=document.getElementById('cli-existant'), nom=s?s.value:'';
  S.client=nom||null; if(typeof posAppliquerGrille==='function') posAppliquerGrille();
  closeModal(); if(POS || document.querySelector('#posRoot .pos')) renderPOS(); else render();
  const g=nom&&typeof grilleClient==='function'?grilleClient(nom):null;
  toast(nom||'Client comptoir', g?'Grille tarifaire « '+g.libelle+' » appliquée ; articles absents de la grille au tarif standard':'Tarification standard','ok');
}
function enregistrerArticle(suite){
  if(!valider('article')) return;
  const r=mb(), a=articleRef(MODAL.arg), v=l=>champ(r,l).value.trim();
  const coche=l=>[...r.querySelectorAll('.perm')].find(x=>x.textContent.trim()===l).querySelector('input').checked;
  const seuil=NUM(v('Seuil minimal'));
  if(a){
    a.d=v('Désignation courte'); a.c=v('Catégorie'); a.u=v('Unité de vente'); if(!isNaN(seuil)&&a.q!==null) a.s=seuil;
    closeModal(); render(); toast('Article modifié',a.r+' · '+a.d,'ok'); return;
  }
  const num=Math.max(...DB.articles.filter(x=>x.r.indexOf('ART-')===0).map(x=>+x.r.slice(4)))+1;
  const ref=v('Référence')||'ART-'+String(num).padStart(5,'0');
  DB.articles.push({r:ref,d:v('Désignation courte'),c:v('Catégorie'),u:v('Unité de vente'),pv:0,cmup:0,
    q:coche('Géré en stock')?0:null,s:isNaN(seuil)?0:seuil,tva:20});
  closeModal(); render();
  toast('Article créé',suite?'Poursuite sur les prix de vente':'Une déclinaison par défaut a été générée automatiquement','ok');
}
function desactiverArticle(r){
  const a=articleRef(r||'ART-00412'); a.inactif=true; closeModal(); render();
  toast('Article désactivé','Reste consultable dans l\'historique','ok',()=>{ a.inactif=false; render(); });
}
function enregistrerSeuil(r){
  if(!valider('seuil')) return;
  const a=articleRef(r||'ART-00087'), s=NUM(champ(mb(),'Seuil minimal').value);
  a.s=s; closeModal(); render(); toast('Seuil enregistré','stock.SeuilsStock','ok');
}
function enregistrerMvtEspeces(){
  if(!valider('mvt-especes')) return;
  const r=mb();
  DB.mvtEsp.push({h:heure(),e:champ(r,'Sens').value==='Entrée'?1:0,mo:champ(r,'Motif').value,m:NUM(champ(r,'Montant').value),u:ROLES[S.role].u});
  closeModal(); render();
  toast('Mouvement enregistré','État de caisse actualisé immédiatement (TRE-03)','ok');
}
function creerProfilModale(){
  if(!valider('profil-new')) return;
  const r=mb(), src=champ(r,'Copier').value, ref=Object.keys(ROLES).find(k=>ROLES[k].n===src),
    code=champ(r,'Code').value.trim().toUpperCase().replace(/\s+/g,'_'), lib=champ(r,'Libellé').value.trim(), desc=(champ(r,'Description')||{}).value||'';
  if(ROLES[code]) return toast('Code déjà utilisé', code+' existe déjà : choisissez un autre code','err');
  if(Object.keys(ROLES).some(k=>ROLES[k].n.toLowerCase()===lib.toLowerCase())) return toast('Libellé déjà utilisé', lib+' existe déjà','err');
  closeModal();
  creerProfil(code, lib, ref?(PERMS[ref]==='*'?TOUTES_PERMS():PERMS[ref].slice()):[]);
  /* le profil copié transmet aussi ses accès par écran ; la description est conservée sur le profil */
  if(ref&&ACCES[ref]) ACCES[code]=Object.assign({},ACCES[ref]);
  ROLES[code].desc=desc; profilsAppliquer();
  toast('Profil créé',ref?'Permissions et accès copiés de « '+src+' » : ajustez-les dans la matrice':'Définissez maintenant ses permissions','ok');
}

const MODALS = {
 'encaissement':()=>{
   /* ttc = reste à payer après les paiements par points de fidélité / bon d'achat (S.deduc, ext-bons.js) */
   const tot=S.cart.reduce((a,l)=>a+l.q*l.pv,0), brut=Math.round(tot*1.2), D=S.deduc||[], ttc=Math.max(0,brut-D.reduce((a,x)=>a+x.m,0)), p=S.pay||{mode:0,remis:50000};
   return {s:'l',t:'Encaissement',b:
    '<div class="grid enc-grid" style="grid-template-columns:1fr 1fr;gap:18px">'
    +'<div><div class="ch"><h3>Modes de paiement</h3></div>'
     +'<div class="pays" style="padding:0;grid-template-columns:1fr 1fr">'
     +MODES_PAIEMENT.map((m,i)=>'<button class="pay'+(i===p.mode?' on':'')+'" aria-pressed="'+(i===p.mode)+'" onclick="choisirMode('+i+')" '
        +'style="'+(i===p.mode?'border-color:var(--accent);background:var(--accent-soft);color:var(--accent)':'')+'">'
        +m[0]+'<small>'+m[1]+'</small></button>').join('')
     +(typeof pfPoints==='function' ? '<button class="pay" onclick="S.encRetour=1;modal(\'paiement-fid\',{pos:1})">Points de fidélité<small>PTS</small></button>'
        +'<button class="pay" onclick="S.encRetour=1;modal(\'paiement-fid\',{pos:1})">Bon d\'achat<small>BA · scan QR</small></button>' : '')+'</div>'
     +'<div class="frow fr2" style="margin-top:14px">'
     +fld('Montant remis',F(p.remis),{num:1,req:1,on:'saisirRemis(this)',k:'remis'})
     +fld('Monnaie à rendre',F(p.remis-ttc>0?p.remis-ttc:0),{num:1,ro:1,hint:'Calcul automatique'})
     +'</div>'
     +(()=>{ const M=MODES_PAIEMENT[p.mode]||[], ops=M[4]||[]; if(M[3]==='Aucune'&&!ops.length) return '';
        return '<div class="frow fr2" style="margin-top:10px">'
         +(ops.length?'<div class="f"><label>Opérateur '+esc(M[0])+' <span class="req">*</span></label><select data-k="mmop" onchange="S.pay.op=this.value">'+ops.map(o=>'<option'+((p.op||ops[0])===o?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select></div>':'')
         +(M[3]!=='Aucune'?fld(labelRef(p.mode),p.ref||'',{req:M[3]==='Obligatoire',ph:'ex. MV240814A1B2',on:'S.pay.ref=this.value',k:'mmref'}):'')+'</div>'; })()
     +(typeMode(p.mode)==='Espèces'?'<div class="chips">'+[500,1000,2000,5000,10000,20000].map(v=>'<button class="fchip" onclick="ajouterRemis('+v+')">'+F(v)+'</button>').join('')+'</div>':'')
    +'</div>'
    +'<div><div class="ch"><h3>Récapitulatif</h3></div>'
     +'<div class="tot" style="border-radius:var(--r-lg);border:1px solid var(--line)">'
     +'<div class="tr"><span>Total HT</span><b>'+F(tot)+'</b></div>'
     +'<div class="tr"><span>TVA 20 %</span><b>'+F(brut-tot)+'</b></div>'
     +(D.length?'<div class="tr"><span>Total TTC</span><b>'+F(brut)+'</b></div>'
       +D.map((x,i)=>'<div class="tr" style="color:var(--ok)"><span>'+(x.type==='bon'?'Bon d\'achat '+esc(x.ref):'Points de fidélité ('+x.pts+')')
         +' <button class="ra" title="Retirer" onclick="S.deduc.splice('+i+',1);renderPOS();renderOverlay()">✕</button></span><b>−'+F(x.m)+'</b></div>').join(''):'')
     +'<div class="tr big"><span>À payer</span><b>'+F(ttc)+' Ar</b></div></div>'
     +'<div class="frow" style="margin-top:14px">'
     +'<label class="perm"><input type="checkbox" checked> <span>Imprimer le ticket</span></label>'
     +'<label class="perm"><input type="checkbox"> <span>Envoyer par courriel au client</span></label>'
     +'<label class="perm"><input type="checkbox" checked> <span>Ouvrir le tiroir-caisse</span></label></div>'
     +'<div class="note note-i" style="margin-bottom:0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
     +'<div>Validation impossible tant que le montant encaissé est inférieur au total dû (POS-08).</div></div>'
    +'</div></div>',
    f:'<button class="b b-s" onclick="closeModal()">Annuler</button>'
      +'<div class="sp"><button class="b b-p b-lg" onclick="encaisser()">Encaisser '+F(ttc)+' Ar</button></div>'};},

 'client-rapide':()=>({s:'s',t:'Client de la vente',b:
   /* Client existant : sa grille tarifaire (fiche client) fixe les prix du panier */
   '<div class="f"><label>Client existant</label><div style="display:flex;gap:8px">'
   +'<select id="cli-existant" style="flex:1"><option value="">Client comptoir (tarification standard)</option>'
   +DB.tiers.filter(t=>t.t==='C').map(t=>{ const g=typeof grilleClient==='function'?grilleClient(t.n):null;
      return '<option value="'+esc(t.n)+'"'+(S.client===t.n?' selected':'')+'>'+esc(t.n)+' — '+esc(g?'grille '+g.libelle:'tarif standard')+'</option>'; }).join('')
   +'</select><button class="b b-p" onclick="choisirClient()">Sélectionner</button></div>'
   +'<div style="font-size:12px;color:var(--ink-3);margin-top:4px">Prix appliqués : grille tarifaire de la fiche client ; article absent de la grille → tarification standard.</div></div>'
   +'<div style="border-top:1px solid var(--line);margin:14px 0 10px;padding-top:10px;font-weight:600">Ou créer un client</div>'
   +fld('Nom ou raison sociale','',{req:1,ph:'Ex. Boutique Ambohipo'})
   +'<div class="frow fr2" style="margin-top:12px">'+fld('Téléphone','',{ph:'034 00 000 00'})+fld('Courriel','',{ph:'facultatif'})+'</div>'
   +fld('Catégorie','',{sel:['Détail','Demi-gros','Gros']})
   +'<div class="note note-w" style="margin-top:14px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
   +'<div><b>Détection de doublon (TIE-06)</b> — la recherche porte sur la raison sociale, le téléphone et les identifiants légaux à l\'enregistrement.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="creerClient()">Créer et sélectionner</button></div>'}),

 'transformer':(n)=>({s:'l',t:'Transformer '+(n||'le document'),b:
   '<div class="frow fr2">'+fld('Type de document cible','',{sel:['Facture (FV)','Bon de livraison (BLV)','Facture de retour (FRV)'],req:1})
   +fld('Date du document cible',DATE_SYS.fr,{req:1})+'</div>'
   +'<div class="ch" style="margin-top:6px"><h3>Lignes à transformer</h3>'
   +'<span class="mini">décochez ou réduisez une quantité pour une transformation partielle (DOC-10)</span></div>'
   +'<div class="tw"><table><thead><tr><th style="width:34px"><input type="checkbox" checked aria-label="Toutes les lignes" onchange="toutCocher(this)"></th><th>Article</th>'
   +'<th class="r">Qté du document</th><th class="r">Déjà transformée</th><th class="r">Restante</th><th class="r">À transformer</th></tr></thead><tbody>'
   +[['ART-00412','Riz Makalioka 25 kg',12,4,8],['ART-00920','Café Dzama 500 g',2,0,2]]
    .map(l=>'<tr><td><input type="checkbox" checked aria-label="'+l[0]+'"></td><td class="mono">'+l[0]+'<br><span style="font-family:var(--sans)">'+l[1]+'</span></td>'
     +'<td class="n">'+l[2]+'</td><td class="n" style="color:var(--ink-3)">'+l[3]+'</td>'
     +'<td class="n"><b>'+l[4]+'</b></td>'
     +'<td class="n"><input class="num" value="'+l[4]+'" data-max="'+l[4]+'" aria-label="Quantité à transformer" style="width:72px;height:28px;text-align:right"></td></tr>').join('')
   +'</tbody></table></div>'
   +'<div class="ch" style="margin-top:14px"><h3>Options</h3></div>'
   +'<label class="perm"><input type="checkbox" checked> <span>Conserver le document d\'origine</span></label>'
   +'<label class="perm"><input type="checkbox"> <span>Actualiser les taux de taxe</span></label>'
   +'<label class="perm"><input type="checkbox" checked> <span>Ouvrir le document créé</span></label>'
   +'<label class="perm"><input type="checkbox"> <span>Imprimer le résultat</span></label>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'transformer\'))return;closeModal();toast(\'Document créé\',\'FV-2026-000143 · le document d\\\'origine reste ouvert avec son reliquat\',\'ok\')">Transformer</button></div>'}),

 'reglement':()=>{
   const R=S.rg, {tm,ti,na}=totauxReglement(), modeFacture=R.source==='facture';
   const modes=['Espèces','Chèque','Virement','Carte bancaire','Mobile money'];
   const controle=modeFacture
     ?(na===0?'✓ paiement entièrement imputé':'✗ écart '+FS(na)+' Ar')
     :(!R.imputer?'✓ règlement non imputé':(na===0?'✓ paiement entièrement imputé':'Part non imputée : '+FS(na)+' Ar'));
   return {s:'l',t:modeFacture?'Régler la facture '+R.facture:'Nouveau règlement client',b:
   '<div class="frow fr3">'+fld('Date du règlement',R.date,{req:1,on:'S.rg.date=this.value'})
   +fld('Tiers',R.tiers,{ro:1})+fld('N° de règlement',R.ref,{ro:1})+'</div>'
   +'<div class="ch"><h3>Modes de paiement</h3><span class="mini">POS-08 — répartition possible sur plusieurs modes</span></div>'
   +'<div class="tw" style="margin-bottom:14px"><table><thead><tr><th>Mode</th><th class="r">Montant</th><th>Référence</th><th></th></tr></thead><tbody>'
   +R.modes.map((m,i)=>'<tr><td><select aria-label="Mode de paiement" onchange="regMode('+i+',\'m\',this)" style="height:28px;border:1px solid var(--line-2);border-radius:4px;background:var(--surface);color:var(--ink)">'
     +modes.map(o=>'<option'+(o===m.m?' selected':'')+'>'+o+'</option>').join('')+'</select></td>'
     +'<td class="n"><input class="num" data-k="mv'+i+'" aria-label="Montant" oninput="regMode('+i+',\'v\',this)" value="'+(isNaN(m.v)?'':FS(m.v))+'" style="width:120px;height:28px;text-align:right"></td>'
     +'<td><input value="'+esc(m.ref)+'" aria-label="Référence" oninput="regMode('+i+',\'ref\',this)" placeholder="Facultatif" style="height:28px;width:100%;border:1px solid var(--line-2);border-radius:4px;background:var(--surface);color:var(--ink);padding:0 8px"></td>'
     +'<td class="act"><button class="ra" title="Retirer ce mode" onclick="regModeSuppr('+i+')">🗑</button></td></tr>').join('')
   +'</tbody></table><div class="tfoot"><span>Total des modes <b data-t="tm">'+FS(tm)+' Ar</b></span>'
   +'<button class="b b-s b-sm" style="margin-left:auto" onclick="regModeAjout()">+ Ajouter un mode</button></div></div>'
   +'<div class="ch"><h3>'+(modeFacture?'Échéances de cette facture':'Imputation aux échéances')+'</h3>'
   +(modeFacture?'<span class="mini">'+esc(R.facture)+' · échéancier enregistré</span>':'')+'</div>'
   +(!modeFacture?'<label class="perm"><input type="checkbox" data-k="rgl-imputer" onchange="regAffect(this)"'+(R.imputer?' checked':'')+'> <span>Imputer ce règlement aux échéances des factures ouvertes de ce client</span></label>':'')
   +'<div class="tw"><table><thead><tr><th>Facture</th><th>Date d’échéance</th>'
   +'<th class="r">Montant échéance</th><th class="r">Reste de l’échéance</th><th class="r">Montant imputé</th></tr></thead><tbody>'
   +(R.docs.length?R.docs.map((d,j)=>'<tr><td class="mono">'+d.n+'</td><td class="mono">'+esc(d.date)+'</td>'
     +'<td class="n">'+F(d.montant)+'</td><td class="n">'+F(d.rr)+'</td>'
     +'<td class="n"><input class="num" data-k="imp'+j+'" aria-label="Montant imputé" oninput="regImp('+j+',this)" value="'+(isNaN(d.imp)?'':F(d.imp))+'"'+(R.imputer?'':' disabled')+' style="width:110px;height:28px;text-align:right"></td></tr>').join('')
     :'<tr><td colspan="5" style="text-align:center;color:var(--ink-3);padding:18px">Aucune échéance ouverte pour ce client.</td></tr>')
   +'</tbody></table><div class="tfoot"><span>Total imputé <b data-t="ti">'+FS(ti)+' Ar</b></span>'
   +'<span>Non affecté <b data-t="na">'+FS(na)+' Ar</b></span><span>Contrôle <b data-t="ctl" style="color:'+(na===0||!modeFacture?'var(--ok)':'var(--danger)')+'">'+controle+'</b></span></div></div>'
   +'<div class="note note-i" style="margin-top:14px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
   +'<div>'+(modeFacture?'Ce règlement ne concerne que la facture affichée.':'Un règlement client peut rester non imputé, ou être imputé sur les échéances de ses factures.')+'</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="enregistrerReglement()">Enregistrer le règlement</button></div>'};},

 'mvt-stock':()=>{
   const M=S.ms, tot=M.lignes.reduce((a,l)=>a+(l.q>0?l.q:0)*articleRef(l.r).cmup,0);
   return {s:'l',t:'Mouvement de stock',b:
   '<div class="frow fr3">'+fld('Nature','',{sel:['Entrée de stock','Sortie de stock'],req:1,val:M.sens+' de stock',chg:'msSens(this)'})
   +fld('Dépôt','DEP-VENTE',{sel:['DEP-VENTE','DEP-RESERVE','DEP-TRANSIT'],req:1})
   +fld('Motif','',{sel:['Casse','Perte','Vol','Don','Consommation interne','Échantillon','Péremption'],req:1})+'</div>'
   +'<div class="tw" style="margin-bottom:12px"><table><thead><tr><th>Article</th><th class="r">Stock actuel</th>'
   +'<th class="r">Quantité</th><th class="r">CMUP</th><th class="r">Valeur</th><th></th></tr></thead><tbody>'
   +M.lignes.map((l,i)=>{ const a=articleRef(l.r);
     return '<tr><td class="mono">'+a.r+'<br><span style="font-family:var(--sans)">'+esc(a.d)+'</span></td>'
     +'<td class="n">'+FQ(a.q)+'</td><td class="n"><input class="num" data-k="q'+i+'" data-ref="'+a.r+'" data-stock="'+a.q+'" aria-label="Quantité" oninput="msQte('+i+',this)" value="'+(isNaN(l.q)?'':FQ(l.q))+'" style="width:76px;height:28px;text-align:right"></td>'
     +'<td class="n">'+FS(a.cmup)+'</td><td class="n"><b data-t="v'+i+'">'+FS((l.q>0?l.q:0)*a.cmup)+'</b></td>'
     +'<td class="act"><button class="ra" title="Retirer la ligne" onclick="msSuppr('+i+')">🗑</button></td></tr>';}).join('')
   +'</tbody></table>'
   +'<div class="tfoot"><span>'+M.lignes.length+' ligne'+(M.lignes.length>1?'s':'')+'</span><span>Valeur totale <b data-t="vt">'+FS(tot)+' Ar</b></span>'
   +'<button class="b b-s b-sm" style="margin-left:auto" onclick="msAjout()">+ Ajouter un article</button></div></div>'
   +fld('Commentaire','',{ta:1,ph:'Obligatoire si le motif l\'exige'})
   +'<div class="note note-w" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
   +'<div><b>STK-05</b> — au-delà de 500 000 Ar, l\'accord d\'un responsable est requis. '
   +'La sortie est valorisée au CMUP en vigueur (RG-11) et le mouvement est <b>immuable</b> : la correction passe par un mouvement inverse.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="validerMvtStock()">Valider le mouvement</button></div>'};},

 'transfert':()=>({s:'m',t:'Transfert entre dépôts',b:
   '<div class="frow fr2">'+fld('Dépôt source','DEP-RESERVE',{sel:['DEP-RESERVE','DEP-VENTE'],req:1})
   +fld('Dépôt destination','DEP-VENTE',{sel:['DEP-VENTE','DEP-RESERVE'],req:1})+'</div>'
   +'<div class="tw" style="margin-bottom:12px"><table><thead><tr><th>Article</th><th class="r">Disponible source</th><th class="r">Quantité</th></tr></thead>'
   +'<tbody><tr><td class="mono">ART-00412 · Riz Makalioka 25 kg</td><td class="n">120</td>'
   +'<td class="n"><input class="num" value="30" data-max="120" aria-label="Quantité" style="width:76px;height:28px;text-align:right"></td></tr></tbody></table></div>'
   +'<div class="note note-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18M14 5l7 7-7 7"/></svg>'
   +'<div><b>Circuit en deux temps (STK-06)</b> — la validation crée la sortie du dépôt source et place la marchandise '
   +'à l\'état <b>en transit</b>. L\'entrée n\'a lieu qu\'à la réception, où tout écart de transport est constaté et régularisé explicitement.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'transfert\'))return;closeModal();toast(\'Transfert créé\',\'BT-2026-000058 · en transit · bon imprimable\',\'ok\')">Créer le transfert</button></div>'}),

 'fermeture':()=>{
   const st=S.wiz, th=theoFermeture(), ec=ecartsFermeture(), tot=ec.reduce((a,v)=>a+v,0);
   const cpt=S.fc.reduce((a,v)=>a+(isNaN(v)?0:v),0);
   const steps=['Montants comptés','Justification des écarts','Récapitulatif'];
   /* RG-18 : modes dont l'écart dépasse le seuil paramétré. */
   const hors=FERM_MODES.map((m,i)=>[m,ec[i]]).filter(x=>Math.abs(x[1])>SEUIL_ECART);
   const art={'Espèces':'les espèces','Mobile money':'le mobile money','Carte':'la carte'};
   const ecHors=hors.reduce((a,x)=>a+x[1],0);
   const motifs=['Erreur de rendu de monnaie','Erreur de comptage','Vol suspecté','Écart non justifié'];
   return {s:'l',t:'Fermeture de la session '+DB.session.num,b:
   '<div class="stepper">'+steps.map((s,i)=>'<div class="step '+(i+1===st?'on':i+1<st?'done':'')+'">'
     +'<span class="sn">'+(i+1<st?'✓':(i+1))+'</span>'+s+'</div>').join('')+'</div>'
   +(st===1?
     '<p style="color:var(--ink-2);margin-top:0">Déclarez les montants réellement comptés, mode de paiement par mode de paiement (TRE-05).</p>'
     +'<div class="tw"><table><thead><tr><th>Mode de paiement</th><th class="r">Théorique</th><th class="r">Compté</th><th class="r">Écart</th></tr></thead><tbody>'
     +FERM_MODES.map((m,i)=>'<tr><td><b>'+m+'</b></td><td class="n">'+F(th[i])+'</td>'
      +'<td class="n"><input class="num" data-k="fc'+i+'" aria-label="Montant compté" oninput="compter('+i+',this)" value="'+(isNaN(S.fc[i])?'':F(S.fc[i]))+'" style="width:120px;height:30px;text-align:right"></td>'
      +'<td class="n" data-t="ec'+i+'" style="color:'+(ec[i]<0?'var(--danger);font-weight:700':ec[i]>0?'var(--warn);font-weight:700':'var(--ink-3)')+'">'+(ec[i]===0?'0':(ec[i]>0?'+':'')+FS(ec[i]))+'</td></tr>').join('')
     +'</tbody></table><div class="tfoot"><span>Théorique total <b>'+F(th[0]+th[1]+th[2])+' Ar</b></span>'
     +'<span>Compté total <b data-t="cpt">'+F(cpt)+' Ar</b></span><span>Écart <b data-t="ect" style="color:'+(tot?'var(--danger)':'var(--ok)')+'">'+FS(tot)+' Ar</b></span></div></div>'
     +'<div class="note note-i" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
     +'<div><b>RG-16</b> — le théorique en espèces vaut fond d\'ouverture + encaissements espèces + entrées − sorties − remboursements. '
     +'Le détail par coupure est facultatif.</div></div>'
   :st===2?
     (hors.length?
     '<div class="note note-w"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
     +'<div><b>RG-18 — justification obligatoire.</b> '
     +(hors.length===1?'L\'écart de '+FS(hors[0][1])+' Ar sur '+art[hors[0][0]]+' dépasse':'Les écarts sur '+hors.map(x=>art[x[0]]).join(' et ')+' dépassent')
     +' le seuil paramétré de '+FS(SEUIL_ECART)+' Ar. '
     +'Un motif et un commentaire sont requis avant de poursuivre.</div></div>'
     +'<div class="frow fr2">'+fld('Motif de l\'écart','',{sel:motifs,req:1,val:S.fj.motif})
     +fld('Montant de l\'écart',FS(ecHors),{num:1,ro:1})+'</div>'
     +fld('Commentaire',esc(S.fj.com),{ta:1,req:1,ph:'Décrivez la cause de l\'écart — champ obligatoire au-delà du seuil'})
     :'<div class="note note-o"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 5 5L20 7"/></svg>'
     +'<div>Aucun écart ne dépasse le seuil paramétré de '+FS(SEUIL_ECART)+' Ar : aucune justification n\'est requise.</div></div>')
   :
     '<div class="note note-o"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 5 5L20 7"/></svg>'
     +'<div>Tous les écarts sont justifiés. La session peut être fermée.</div></div>'
     +'<div class="tw"><table><tbody>'
     +[['Session',DB.session.num],['Caisse',DB.session.caisse],['Caissier','Hery Rakoto'],
       ['Ouverture','14/08/2026 06:48'],['Fond d\'ouverture',F(200000)+' Ar'],
       ['Total encaissé',F(1284500)+' Ar'],['Total compté',F(cpt)+' Ar'],
       ['Écart',' '+FS(tot)+' Ar'],['Motif',hors.length?(S.fj.motif||motifs[0]):'—'],['Nombre de tickets','42']]
      .map(r=>'<tr><td style="color:var(--ink-2);width:220px">'+r[0]+'</td><td><b class="mono">'+r[1]+'</b></td></tr>').join('')
     +'</tbody></table></div>'
     +'<label class="perm" style="margin-top:12px"><input type="checkbox" checked> <span>Imprimer le bordereau de remise de caisse</span></label>'
     +'<div class="note note-d" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
     +'<div><b>Action irréversible.</b> Après fermeture, aucune vente ni aucun mouvement ne sera plus possible sur cette session.</div></div>'),
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +(st>1?'<button class="b b-s" onclick="fermEtape(-1)">Précédent</button>':'')
     +(st<3?'<button class="b b-p" onclick="fermEtape(1)">Suivant</button>'
           :'<button class="b b-p" onclick="closeModal();S.wiz=1;toast(\'Session fermée\',\'SES-2026-000412 · bordereau imprimé · alerte de contrôle créée pour le responsable\',\'ok\')">Fermer la session</button>')
     +'</div>'};},

 'ouvrir-session':()=>({s:'m',t:'Ouvrir une session de caisse',b:
   '<div class="frow fr2">'+fld('Point de vente','Analakely',{sel:['Analakely','Ivandry','Tanjombato'],req:1})
   +fld('Caisse','Caisse 1',{sel:['Caisse 1','Caisse 2'],req:1})+'</div>'
   +'<div class="frow fr2">'+fld('Fond de caisse d\'ouverture','200 000',{num:1,req:1,hint:'Détail par coupure facultatif'})
   +fld('Caissier','Hery Rakoto',{ro:1})+'</div>'
   +fld('Commentaire','',{ta:1,ph:'Facultatif'})
   +'<div class="note note-i" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
   +'<div><b>TRE-01</b> — une caisse ne peut porter qu\'une seule session ouverte à la fois. '
   +'L\'ouverture est refusée si la session précédente de la même caisse n\'a pas été clôturée.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'ouvrir-session\'))return;closeModal();toast(\'Session ouverte\',\'SES-2026-000413 · Caisse 1 · fond 200 000 Ar\',\'ok\');go(\'/tresorerie/etat-de-caisse\')">Ouvrir la session</button></div>'}),

 'mvt-especes':()=>({s:'s',t:"Mouvement d'espèces",b:
   '<div class="frow fr2">'+fld('Sens','',{sel:['Sortie','Entrée'],req:1})
   +fld('Montant','',{num:1,req:1,ph:'0'})+'</div>'
   +fld('Motif','',{sel:['Prélèvement','Approvisionnement','Achat urgent','Erreur de rendu','Avance'],req:1})
   +'<div style="margin-top:12px">'+fld('Commentaire','',{ta:1,req:1,ph:'Obligatoire pour ce motif'})+'</div>'
   +fld('Pièce justificative','',{ph:'Référence facultative'}),
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="enregistrerMvtEspeces()">Enregistrer</button></div>'}),

 'derogation':()=>({s:'s',t:'Dérogation requise',b:
   '<div class="note note-w"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
   +'<div>La remise de <b>18 %</b> dépasse le plafond de <b>10 %</b> autorisé pour le profil Vendeur.</div></div>'
   +fld('Motif','',{sel:['Accord de la direction','Client fidèle','Geste commercial'],req:1})
   +'<div style="margin-top:12px">'+fld('Commentaire','',{ta:1,req:1})+'</div>'
   +fld('Mot de passe du responsable','',{req:1,ph:'••••••••',hint:'Vérifié contre secu.MotsDePasseAction',type:'password'}),
   f:'<button class="b b-s" onclick="closeModal()">Refuser</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'derogation\'))return;closeModal();toast(\'Dérogation accordée\',\'Tracée dans secu.Derogations avec demandeur, approbateur et valeurs\',\'ok\')">Accorder la dérogation</button></div>'}),

 'suppr-impossible':(r)=>({s:'s',t:'Suppression impossible',b:
   '<div class="note note-d" style="margin-bottom:14px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
   +'<div>L\'article <b>'+esc((articleRef(r)||{d:'Riz Makalioka 25 kg'}).d)+'</b> ne peut pas être supprimé.</div></div>'
   +'<p style="margin-top:0">Il est référencé dans :</p>'
   +'<ul style="color:var(--ink-2);font-size:13px;line-height:1.9;padding-left:20px">'
   +'<li><b>18</b> lignes de document</li><li><b>42</b> mouvements de stock</li>'
   +'<li><b>2</b> lignes de tarif</li><li><b>1</b> ligne d\'inventaire en cours</li></ul>'
   +'<p style="color:var(--ink-2);font-size:13px">Vous pouvez le <b>désactiver</b> : il restera consultable dans l\'historique '
   +'mais ne sera plus proposé à la saisie (CAT-01, CAT-10).</p>',
   f:'<button class="b b-s" onclick="closeModal()">Compris</button><div class="sp">'
     +'<button class="b b-p" onclick="desactiverArticle('+(r?'\''+r+'\'':'')+')">Désactiver l\'article</button></div>'}),

 'confirm-suppr':()=>({s:'s',t:'Confirmer la suppression',b:
   '<p style="margin-top:0">Supprimer définitivement le brouillon <b class="mono">DA-2026-000034</b> ?</p>'
   +'<div class="note note-w"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
   +'<div>La suppression n\'est possible que sur un document à l\'état brouillon non lié à une autre pièce (DOC-14). '
   +'L\'opération est inscrite au journal d\'audit.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-d" onclick="closeModal();toast(\'Brouillon supprimé\',\'DA-2026-000034\',\'ok\',1)">Supprimer</button></div>'}),

 'export':()=>({s:'s',t:'Exporter',b:
   fld('Format','',{sel:['Tableur (XLSX)','CSV','Document imprimable (PDF)']})
   +'<div style="margin-top:12px">'+fld('Portée','',{sel:['L\'ensemble filtré','La sélection','La page courante','Toutes les données']})+'</div>'
   +'<label class="perm" style="margin-top:10px"><input type="checkbox" checked> <span>Limiter aux colonnes affichées</span></label>'
   +'<label class="perm"><input type="checkbox" checked> <span>Inclure l\'en-tête de société</span></label>'
   +'<label class="perm"><input type="checkbox"> <span>Rappeler les critères de sélection</span></label>'
   +'<div class="note note-i" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
   +'<div>IMP-02 — toute liste est exportable selon les filtres actifs et les colonnes affichées. L\'export est tracé dans <code style="font-family:var(--mono)">sys_.Exports</code>.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="exporter()">Exporter</button></div>'}),

 'colonnes':()=>{
   const lib=k=>COLS_DOC.find(c=>c.k===k).l;
   return {s:'s',t:'Configurer les colonnes',b:
   '<p style="margin-top:0;color:var(--ink-2);font-size:13px">Glissez pour réordonner. La configuration est conservée par écran et par utilisateur.</p>'
   +'<div class="cols">'+colsDoc(S.route)
    .map(c=>'<label class="perm" data-k="'+c.k+'" style="cursor:grab"><input type="checkbox" '+(c.on?'checked':'')+'> '
     +'<span class="grip" onpointerdown="glisserColonne(event)" style="color:var(--ink-3);cursor:grab">⠿</span> <span>'+lib(c.k)+'</span></label>').join('')+'</div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="appliquerColonnes()">Appliquer</button></div>'};},

 'nouveau-doc':()=>({s:'m',t:'Nouveau document',b:
   /* type en cartes (xchoix, ext-core.js ; rôles et icônes : ext-docs-vente.js) */
   '<div class="f"><label>Type de document <span class="req">*</span></label>'+xchoix('nd-ty',[['DV','Devis'],['BCV','Commande client'],['BLV','Bon de livraison'],['FV','Facture'],['FRV','Facture de retour']].map(([c,l])=>({v:c,l:l,c:c,d:((window.DOC_INFO||{})[c]||{}).d,ic:((window.DOC_INFO||{})[c]||{}).ic})),'DV')+'</div>'
   +'<div style="margin-top:12px">'+fld('Client','',{req:1,ph:'Rechercher un client…',on:'lxNdMaj(this.value)'})+'</div>'
   +'<div class="f" style="margin-top:12px"><label>Lieu de livraison</label><select data-k="lieu" id="nd-lieu"><option value="">Lieu par défaut du client (automatique)</option></select><span class="hint" id="nd-lieu-h">Choisissez un client : son lieu de livraison par défaut est repris automatiquement.</span></div>'
   +'<div class="frow fr2" style="margin-top:12px">'+fld('Date',DATE_SYS.fr,{req:1})+fld('Dépôt','DEP-VENTE',{sel:['DEP-VENTE','DEP-RESERVE']})+'</div>'
   +'<div class="note note-i" style="margin-top:6px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
   +'<div>Le numéro de pièce est généré à l\'enregistrement, sans rupture de séquence (VEN-05).</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'nouveau-doc\'))return;lxNdOk();closeModal();go(\'/document/FV-2026-000142\')">Créer et saisir</button></div>'}),

 'envoyer':(n)=>{
   /* Sans numéro, ou pour FV-2026-000142 : la facture de la maquette. */
   const d=n&&n!=='FV-2026-000142'?DB.docs.concat(DB.achats).find(x=>x.n===n):null;
   return {s:'m',t:'Envoyer par courriel',b:
   fld('Destinataires',!d||d.tc==='CLI-000142'?'contact@boutiquetana.mg':'',{req:1,hint:'Séparez plusieurs adresses par un point-virgule'})
   +'<div style="margin-top:12px">'+fld('Objet',d?d.tyl+' '+d.n+' — '+DB.societe:'Facture FV-2026-000142 — SOFTMARKET SARL')+'</div>'
   +'<div style="margin-top:12px">'+fld('Message','',{ta:1,ph:'Bonjour, veuillez trouver ci-joint votre facture…'})+'</div>'
   +'<div style="margin-top:12px">'+fld('Modèle d\'impression','',{sel:['Facture standard A4','Facture avec conditions détaillées']})+'</div>'
   +'<label class="perm" style="margin-top:8px"><input type="checkbox" checked> <span>M\'envoyer une copie</span></label>'
   +'<div class="note note-o" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 5 5L20 7"/></svg>'
   +'<div><b>MAQ-03</b> — l\'envoi est tracé dans <code style="font-family:var(--mono)">doc.DocumentEnvois</code> : canal, destinataire, état, erreur éventuelle. '
   +'Cette table a été ajoutée à la conception après analyse de POS-09, VEN-02, ACH-04 et DOC-13.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'envoyer\'))return;closeModal();toast(\'Envoi programmé\',\'Le suivi apparaît dans l\\\'onglet Envois du document\',\'ok\')">Envoyer</button></div>'};},

 'gen-da':()=>({s:'m',t:"Générer les demandes d'achat",b:
   '<p style="margin-top:0;color:var(--ink-2)">Une demande d\'achat sera créée par fournisseur principal, avec la quantité de réapprovisionnement de chaque article.</p>'
   +'<div class="tw"><table><thead><tr><th style="width:34px"><input type="checkbox" checked aria-label="Tous les articles" onchange="toutCocher(this)"></th><th>Article</th>'
   +'<th class="r">Disponible</th><th class="r">Seuil</th><th class="r">Qté proposée</th><th>Fournisseur</th></tr></thead><tbody>'
   +[['Sucre roux 1 kg',0,60,120,'GRANDS MOULINS DAKAR'],['Huile Soavita 5 L',8,25,50,'SOCIETE HUILERIE SOA'],
     ['Lait concentré 397 g',-4,40,80,'GRANDS MOULINS DAKAR']]
    .map(a=>'<tr><td><input type="checkbox" checked aria-label="'+a[0]+'"></td><td><b>'+a[0]+'</b></td>'
     +'<td class="n" style="color:var(--danger);font-weight:700">'+a[1]+'</td><td class="n">'+a[2]+'</td>'
     +'<td class="n"><input class="num" value="'+a[3]+'" aria-label="Quantité proposée" style="width:70px;height:28px;text-align:right"></td>'
     +'<td class="mini">'+a[4]+'</td></tr>').join('')
   +'</tbody></table><div class="tfoot"><span>3 articles → <b>2 demandes d\'achat</b></span></div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'gen-da\'))return;closeModal();toast(\'2 demandes créées\',\'DA-2026-000035 et DA-2026-000036 · en attente d\\\'approbation\',\'ok\')">Générer</button></div>'}),

 'seuil':(r)=>{ const a=articleRef(r);
   return {s:'s',t:'Ajuster le seuil',b:
   '<div class="frow fr2">'+fld('Seuil minimal',a?a.s:'25',{num:1,req:1})+fld('Quantité de réapprovisionnement',a?a.s*2:'50',{num:1})+'</div>'
   +fld('Portée','',{sel:['Ce dépôt seulement (DEP-VENTE)','Tous les dépôts']})
   +'<div class="note note-i" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
   +'<div><b>Calcul assisté (STK-03)</b> — sur les 90 derniers jours : consommation moyenne 1,8 / jour, délai fournisseur 12 jours. '
   +'Seuil suggéré : <b>26</b>.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="enregistrerSeuil('+(r?'\''+r+'\'':'')+')">Enregistrer</button></div>'};},

 'article':(r)=>{ const a=articleRef(r), u=['U','KG','L','SAC','PAQ'];
   return {s:'l',t:a?'Modifier l\'article':'Nouvel article',b:
   '<div class="frow fr3">'+fld('Référence',a?a.r:'',a?{ro:1}:{ph:'Générée si vide',hint:'ref.usp_ObtenirProchainNumero'})
   +fld('Catégorie','',{sel:['Épicerie','Boissons','Hygiène','Papeterie','Services'],req:1,val:a&&a.c})
   +fld('Famille (code fournisseur)','',{sel:['—','Sec','Frais','Non alimentaire']})+'</div>'
   +fld('Désignation courte',a?esc(a.d):'',{req:1,ph:'Ex. Riz Makalioka 25 kg'})
   +'<div class="frow fr4" style="margin-top:12px">'+fld('Unité de vente','U',{sel:u,req:1,val:a&&a.u})
   +fld('Unité d\'achat','SAC',{sel:u,req:1,val:a&&a.u})
   +fld('Coefficient','1',{num:1,req:1,hint:'CAT-11'})+fld('TVA','20 %',{sel:['20 %','Exonéré','Hors champ']})+'</div>'
   +'<div class="ch" style="margin-top:8px"><h3>Caractéristiques</h3></div>'
   +'<div style="display:grid;grid-template-columns:repeat(2,1fr)">'
   +'<label class="perm"><input type="checkbox" checked> <span>Vendable</span></label>'
   +'<label class="perm"><input type="checkbox" checked> <span>Achetable</span></label>'
   +'<label class="perm"><input type="checkbox"'+(a&&a.q===null?'':' checked')+'> <span>Géré en stock</span></label>'
   +'<label class="perm"><input type="checkbox"> <span>Suivi par lot</span></label>'
   +'<label class="perm"><input type="checkbox"> <span>Soumis à péremption</span></label>'
   +'<label class="perm"><input type="checkbox"> <span>Quantités décimales autorisées</span></label></div>'
   +'<div class="frow fr3" style="margin-top:12px">'+fld('Seuil minimal',a&&a.q!==null?a.s:'',{num:1})
   +fld('Qté de réapprovisionnement',a&&a.q!==null?a.s*2:'',{num:1})+fld('Marge minimale','',{num:1,ph:'%'})+'</div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +(a?'<button class="b b-p" onclick="enregistrerArticle()">Enregistrer</button>'
        :'<button class="b b-s" onclick="enregistrerArticle(0)">Créer</button>'
        +'<button class="b b-p" onclick="enregistrerArticle(1)">Créer et définir les prix</button>')+'</div>'};},

 'audit-detail':()=>({s:'m',t:'Détail — CORRECTION_ECART',b:
   '<div class="frow fr3">'+fld('Date et heure','14/08/2026 09:12:04',{ro:1})+fld('Utilisateur','Fara Rasoa',{ro:1})
   +fld('Poste','POS-02 · 192.168.1.42',{ro:1})+'</div>'
   +'<div class="frow fr2">'+fld('Entité','ECART_CAISSE',{ro:1})+fld('Référence','SES-2026-000411',{ro:1})+'</div>'
   +'<div class="ch" style="margin-top:8px"><h3>Comparaison avant / après</h3></div>'
   +'<div class="tw"><table><thead><tr><th>Champ</th><th>Valeur avant</th><th>Valeur après</th></tr></thead><tbody>'
   +[['MontantCompteCaissier','1 082 000','1 082 000',0],['MontantCompteControleur','—','1 084 500',1],
     ['MotifEcartId','—','Erreur de rendu de monnaie',1],['Commentaire','—','Recomptage effectué en présence du caissier',1],
     ['ValeurAvantCorrection','—','−4 500',1]]
    .map(r=>'<tr'+(r[3]?' style="background:var(--warn-soft)"':'')+'><td class="mono">'+r[0]+'</td>'
     +'<td class="mono" style="color:var(--ink-3)">'+r[1]+'</td><td class="mono"><b>'+r[2]+'</b></td></tr>').join('')
   +'</tbody></table></div>'
   +'<div class="note note-d" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
   +'<div>Cette entrée ne peut être ni modifiée ni supprimée (TRE-07, ADM-10).</div></div>',
   f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}),

 'purge-audit':()=>({s:'s',t:"Purger le journal d'audit",b:
   '<div class="note note-d"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
   +'<div><b>Action irréversible réservée à l\'administrateur.</b></div></div>'
   +fld('Purger les entrées antérieures au','14/08/2023',{req:1,hint:'La rétention minimale de trois ans est vérifiée en base'})
   +'<div style="margin-top:12px">'+fld('Saisissez PURGER pour confirmer','',{req:1,ph:'PURGER'})+'</div>'
   +'<p style="color:var(--ink-2);font-size:12.5px;margin-bottom:0">1 284 entrées seraient supprimées. '
   +'La purge est elle-même inscrite au journal (ADM-10).</p>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-d" onclick="if(!valider(\'purge-audit\'))return;closeModal();toast(\'Purge exécutée\',\'1 284 entrées supprimées · opération tracée\',\'ok\')">Purger</button></div>'}),

 'extourne':()=>({s:'s',t:'Extourner la pièce',b:
   '<p style="margin-top:0">La pièce <b class="mono">CA-2026-08-0388</b> est clôturée : elle ne peut être ni modifiée ni supprimée.</p>'
   +'<p style="color:var(--ink-2);font-size:13px">Une <b>pièce d\'extourne</b> inverse sera générée et liée à l\'originale.</p>'
   +'<div class="frow fr2">'+fld('Date d\'extourne',DATE_SYS.fr,{req:1})+fld('Journal','OD',{sel:['OD','CA'],req:1})+'</div>'
   +fld('Motif','',{ta:1,req:1}),
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'extourne\'))return;closeModal();toast(\'Extourne générée\',\'OD-2026-08-0013 · liée à CA-2026-08-0388\',\'ok\')">Extourner</button></div>'}),

 'relance':()=>({s:'m',t:'Éditer les relances',b:
   '<div class="frow fr2">'+fld('Niveau de relance','',{sel:['Niveau 1 — rappel courtois','Niveau 2 — relance ferme','Niveau 3 — mise en demeure'],req:1})
   +fld('Canal','',{sel:['Courriel','Courrier imprimé','Les deux']})+'</div>'
   +'<div class="tw" style="margin:12px 0"><table><thead><tr><th style="width:34px"><input type="checkbox" checked aria-label="Tous les clients" onchange="toutCocher(this)"></th>'
   +'<th>Client</th><th class="r">Montant dû</th><th class="r">Jours de retard</th><th>Dernière relance</th></tr></thead><tbody>'
   +[['EPICERIE MAHAMASINA',3300000,58,'Niveau 1 · 20/07'],['BOUTIQUE TANA CENTRE',840000,12,'—']]
    .map(r=>'<tr><td><input type="checkbox" checked aria-label="'+r[0]+'"></td><td><b>'+r[0]+'</b></td>'
     +'<td class="n">'+F(r[1])+'</td><td class="n" style="color:var(--danger);font-weight:700">'+r[2]+'</td>'
     +'<td class="mini">'+r[3]+'</td></tr>').join('')
   +'</tbody></table><div class="tfoot"><span>2 clients · <b>4 140 000 Ar</b></span></div></div>'
   +fld('Modèle de lettre','',{sel:['Relance niveau 2 — standard','Relance niveau 2 — grands comptes']}),
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="if(!valider(\'relance\'))return;closeModal();toast(\'2 relances générées\',\'Journal des relances mis à jour · dossiers marqués Relancé\',\'ok\')">Générer et envoyer</button></div>'}),

 'actions-doc':(n)=>({s:'s',t:'Actions — '+(n||''),b:
   ['Consulter le document','Dupliquer','Voir les pièces liées','Ajouter une pièce jointe','Envoyer par courriel',
    'Imprimer un duplicata','Archiver','Annuler le document']
   .map(a=>'<button class="lsti" onclick="closeModal();'
     +(a==='Annuler le document'?'modal(\'annuler-doc\')':a==='Envoyer par courriel'?'modal(\'envoyer\')'
       :a==='Consulter le document'?'go(\'/document/'+(n||'')+'\')':'toast(\''+a+'\')')
     +'" style="border:0;border-bottom:1px solid var(--line)">'+a+'</button>').join(''),
   f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}),

 'annuler-doc':()=>({s:'s',t:'Annuler le document',b:
   '<div class="note note-w"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
   +'<div>L\'annulation contre-passe les mouvements de stock et les règlements. Elle est inscrite au journal d\'audit.</div></div>'
   +fld('Motif','',{sel:['Erreur de saisie','Annulation par le client','Erreur de prix'],req:1})
   +'<div style="margin-top:12px">'+fld('Commentaire','',{ta:1,req:1})+'</div>'
   +'<div class="note note-d" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
   +'<div><b>AMB-07</b> — l\'annulation est refusée si une pièce aval existe. Ici, BLV-2026-000318 a déjà été facturé : '
   +'la correction doit passer par une facture de retour.</div></div>',
   f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp">'
     +'<button class="b b-d" disabled title="Une pièce aval existe">Annuler le document</button></div>'}),

 'cloture-session':()=>({s:'s',t:'Clôturer la session',b:
   '<div class="note note-d"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
   +'<div><b>Verrouillage définitif.</b> Après clôture, aucune modification ne sera plus possible sur '
   +'<b class="mono">SES-2026-000409</b>, <b>y compris pour l\'administrateur</b> (TRE-08, RG-19).</div></div>'
   +'<div class="tw"><table><tbody>'
   +[['Écart constaté','−18 000 Ar'],['Motif','Erreur de comptage'],['Contrôleur','Fara Rasoa'],['Contrôlée le','13/08/2026 08:40']]
    .map(r=>'<tr><td style="color:var(--ink-2)">'+r[0]+'</td><td><b class="mono">'+r[1]+'</b></td></tr>').join('')
   +'</tbody></table></div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-d" onclick="closeModal();toast(\'Session clôturée\',\'SES-2026-000409 · verrouillée définitivement\',\'ok\')">Clôturer définitivement</button></div>'}),

 'profil':()=>({s:'s',t:'Mon profil',b:
   '<div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">'
   +'<span class="av" style="width:52px;height:52px;font-size:18px">'+ROLES[S.role].i+'</span>'
   +'<div><div style="font-weight:650;font-size:15px">'+esc(ROLES[S.role].u)+'</div>'
   +'<div style="color:var(--ink-2);font-size:12.5px">'+esc(ROLES[S.role].n)+' · '+DB.societe+'</div></div></div>'
   +['Modifier mes informations','Préférences d\'affichage','Changer mon mot de passe','Mes raccourcis','Mes sessions actives','Se déconnecter']
   .map(a=>'<button class="lsti" onclick="closeModal();toast(\''+a+'\')" style="border:0;border-bottom:1px solid var(--line)'
     +(a==='Se déconnecter'?';color:var(--danger)':'')+'">'+a+'</button>').join(''),
   f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}),

 'profil-new':()=>({s:'s',t:'Nouveau profil',b:
   fld('Code','',{req:1,ph:'Ex. CHEF_RAYON'})+'<div style="margin-top:12px">'+fld('Libellé','',{req:1})+'</div>'
   +'<div style="margin-top:12px">'+fld('Description','',{ta:1})+'</div>'
   +'<div style="margin-top:12px">'+fld('Copier les permissions de','',{sel:['— Aucun —'].concat(Object.keys(ROLES).map(k=>ROLES[k].n))})+'</div>',
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp">'
     +'<button class="b b-p" onclick="creerProfilModale()">Créer</button></div>'})
};
