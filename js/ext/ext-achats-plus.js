/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ACHATS COMPLÉMENTAIRES
   Écrans réels pour :
     · /achats/retours      — Bons de retour fournisseurs
     · /achats/reglements   — Règlements fournisseurs
   Override des stubs patrons.js.
   ══════════════════════════════════════════════════════════════════ */
(()=>{
'use strict';
const W=window, X=W._X||(W._X={}), DB=W.DB||(W.DB={});

/* ── Helpers ── */
const F=n=>W.F?W.F(n):(+n||0).toLocaleString('fr-FR');
const FQ=n=>W.FQ?W.FQ(n):(+n||0).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>W.esc?W.esc(s):String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const go=r=>W.go&&W.go(r);
const can=p=>W.can?W.can(p):true;
const xkpi=(l,v,u,s)=>W.xkpi?W.xkpi(l,v,u,s):'<div class="kpi"><div class="kpi-l">'+l+'</div><div class="kpi-v">'+v+(u?' <span class="kpi-u">'+u+'</span>':'')+'</div>'+(s?'<div class="kpi-s">'+s+'</div>':'')+'</div>';
const xtable=(cols,rows,foot)=>W.xtable?W.xtable(cols,rows,foot):'<table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(foot?'<div>'+foot+'</div>':'');
const xcard=(t,b,c)=>W.xcard?W.xcard(t,b,c):'<div class="card '+(c||'')+'"><h3>'+t+'</h3>'+b+'</div>';
const xgrid=b=>W.xgrid?W.xgrid(b):'<div class="grid">'+b+'</div>';
const xbtn=(l,a,s)=>W.xbtn?W.xbtn(l,a,s):'<button class="b b-'+(s||'p')+'" onclick="'+a+'">'+l+'</button>';
const xsel=(opts,val,onch,w)=>W.xsel?W.xsel(opts,val,onch,w):'<select style="width:'+(w||'auto')+'" onchange="'+onch+'">'+opts.map(o=>'<option value="'+o+'"'+(o===val?' selected':'')+'>'+o+'</option>').join('')+'</select>';
const modal=id=>W.modal&&W.modal(id);
const toast=(m,t)=>W.toast?W.toast(m,t):console.log(m);
const xnote=(m,t)=>W.xnote?W.xnote(m,t):'<div class="note note-'+(t||'i')+'">'+m+'</div>';
const xscr=W.xscr||(()=>{});
const xt=k=>{ if(!X.tab)X.tab={}; return X.tab[k]||0; };

/* ── Données fournisseurs ── */
const FOURNISSEURS=()=>(DB.tiers||[]).filter(t=>t.t==='F');

/* ══════════════════════════════════════════════════════════════════
   DONNÉES DE DÉMONSTRATION
   ══════════════════════════════════════════════════════════════════ */

/* ── Bons de retour fournisseurs ── */
if(!DB.retoursFrn){
  DB.retoursFrn=[
    {n:'BRF-2026-0011',d:'08/10/2026',frn:'FRN-000001',fnm:'Distrib. Mada SARL',site:'Sainte-Marie',motif:'Produit endommagé',items:3,ht:185000,ttc:222000,etat:'Validé',recu:true,avoir:'AVF-2026-0007'},
    {n:'BRF-2026-0012',d:'15/10/2026',frn:'FRN-000003',fnm:'Papeterie Centrale',site:'Sainte-Marie',motif:'Erreur de livraison',items:2,ht:94000,ttc:112800,etat:'Validé',recu:true,avoir:null},
    {n:'BRF-2026-0013',d:'21/10/2026',frn:'FRN-000002',fnm:'Tropical Import',site:'Antananarivo',motif:'Non conforme à la commande',items:5,ht:430000,ttc:516000,etat:'En attente',recu:false,avoir:null},
    {n:'BRF-2026-0014',d:'28/10/2026',frn:'FRN-000005',fnm:'Fournitures Pro',site:'Sainte-Marie',motif:'Périmé à réception',items:1,ht:62000,ttc:74400,etat:'Validé',recu:true,avoir:'AVF-2026-0009'},
    {n:'BRF-2026-0015',d:'03/11/2026',frn:'FRN-000001',fnm:'Distrib. Mada SARL',site:'Sainte-Marie',motif:'Produit endommagé',items:2,ht:118000,ttc:141600,etat:'Brouillon',recu:false,avoir:null},
    {n:'BRF-2026-0016',d:'05/11/2026',frn:'FRN-000004',fnm:'Agro Matières',site:'Antananarivo',motif:'Surplus de livraison',items:4,ht:276000,ttc:331200,etat:'En attente',recu:false,avoir:null},
    {n:'BRF-2026-0017',d:'08/11/2026',frn:'FRN-000002',fnm:'Tropical Import',site:'Sainte-Marie',motif:'Erreur de référence',items:3,ht:157000,ttc:188400,etat:'Validé',recu:true,avoir:'AVF-2026-0010'},
  ];
}

/* ── Règlements fournisseurs ── */
if(!DB.reglFrn){
  DB.reglFrn=[
    {n:'RF-2026-0041',d:'02/10/2026',frn:'FRN-000001',fnm:'Distrib. Mada SARL',site:'Sainte-Marie',mode:'Virement bancaire',ref:'VB-2026-1041',factures:['FAF-2026-0088','FAF-2026-0089'],m:1240000,etat:'Comptabilisé',rapproche:true},
    {n:'RF-2026-0042',d:'08/10/2026',frn:'FRN-000003',fnm:'Papeterie Centrale',site:'Sainte-Marie',mode:'Chèque',ref:'CHQ-00412',factures:['FAF-2026-0091'],m:580000,etat:'Comptabilisé',rapproche:true},
    {n:'RF-2026-0043',d:'14/10/2026',frn:'FRN-000002',fnm:'Tropical Import',site:'Antananarivo',mode:'Virement bancaire',ref:'VB-2026-1055',factures:['FAF-2026-0092','FAF-2026-0094'],m:2180000,etat:'Comptabilisé',rapproche:false},
    {n:'RF-2026-0044',d:'20/10/2026',frn:'FRN-000005',fnm:'Fournitures Pro',site:'Sainte-Marie',mode:'Mobile Money',ref:'MM-20261020-004',factures:['FAF-2026-0096'],m:347000,etat:'En attente',rapproche:false},
    {n:'RF-2026-0045',d:'28/10/2026',frn:'FRN-000001',fnm:'Distrib. Mada SARL',site:'Sainte-Marie',mode:'Virement bancaire',ref:'VB-2026-1072',factures:['FAF-2026-0097','FAF-2026-0098','FAF-2026-0099'],m:3410000,etat:'Comptabilisé',rapproche:true},
    {n:'RF-2026-0046',d:'03/11/2026',frn:'FRN-000004',fnm:'Agro Matières',site:'Antananarivo',mode:'Espèces',ref:'ESP-2026-1103',factures:['FAF-2026-0101'],m:415000,etat:'Brouillon',rapproche:false},
    {n:'RF-2026-0047',d:'06/11/2026',frn:'FRN-000002',fnm:'Tropical Import',site:'Sainte-Marie',mode:'Virement bancaire',ref:'VB-2026-1081',factures:['FAF-2026-0102'],m:960000,etat:'En attente',rapproche:false},
    {n:'RF-2026-0048',d:'09/11/2026',frn:'FRN-000003',fnm:'Papeterie Centrale',site:'Antananarivo',mode:'Chèque',ref:'CHQ-00428',factures:['FAF-2026-0103','FAF-2026-0104'],m:1105000,etat:'Brouillon',rapproche:false},
  ];
}

/* ══════════════════════════════════════════════════════════════════
   MODULE BONS DE RETOUR FOURNISSEURS
   ══════════════════════════════════════════════════════════════════ */
const BR={q:'',etat:'',site:''};
X.br=BR;
const BR_ETATS=['','Brouillon','En attente','Validé'];
const BR_SITES=['','Sainte-Marie','Antananarivo'];

const filtreBR=()=>{
  let L=DB.retoursFrn||[];
  if(BR.q){ const q=BR.q.toLowerCase(); L=L.filter(r=>r.n.toLowerCase().includes(q)||r.fnm.toLowerCase().includes(q)||r.motif.toLowerCase().includes(q)); }
  if(BR.etat) L=L.filter(r=>r.etat===BR.etat);
  if(BR.site) L=L.filter(r=>r.site===BR.site);
  return L;
};

const badgeBR=e=>{
  const col=e==='Validé'?'var(--ok)':e==='En attente'?'var(--warn)':e==='Brouillon'?'var(--ink-3)':'var(--accent)';
  return '<span class="badge" style="background:'+col+';color:#fff;padding:2px 8px;border-radius:10px;font-size:11px">'+esc(e)+'</span>';
};

W.brSet=(k,v)=>{BR[k]=v;W.render&&W.render();};
W.brNouv=()=>{ BR_FORM={mode:'new',data:{n:'',frn:'',fnm:'',motif:'Produit endommagé',site:'Sainte-Marie',items:1,ht:0,ttc:0,etat:'Brouillon',recu:false,avoir:null}}; modal('br-form'); };
W.brEdit=n=>{ const r=(DB.retoursFrn||[]).find(x=>x.n===n); if(!r)return; BR_FORM={mode:'edit',data:{...r}}; modal('br-form'); };
W.brValid=n=>{
  const r=(DB.retoursFrn||[]).find(x=>x.n===n); if(!r)return;
  r.etat='Validé'; r.recu=true;
  toast('Bon de retour '+n+' validé.','ok');
  W.render&&W.render();
};
W.brDel=n=>{
  const idx=(DB.retoursFrn||[]).findIndex(x=>x.n===n); if(idx<0)return;
  if(!confirm('Supprimer le bon de retour '+n+' ?'))return;
  DB.retoursFrn.splice(idx,1);
  toast('Bon de retour '+n+' supprimé.','ok');
  W.render&&W.render();
};
W.brSave=()=>{
  const sel=document.getElementById('br_frn');
  const f=BR_FORM.data;
  if(sel){ f.frn=sel.value; f.fnm=sel.options[sel.selectedIndex]&&sel.options[sel.selectedIndex].text||f.frn; }
  const motSel=document.getElementById('br_motif'); if(motSel) f.motif=motSel.value;
  const siteSel=document.getElementById('br_site'); if(siteSel) f.site=siteSel.value;
  const itEl=document.getElementById('br_items'); if(itEl) f.items=+itEl.value||1;
  const htEl=document.getElementById('br_ht'); if(htEl) f.ht=+htEl.value||0;
  const ttcEl=document.getElementById('br_ttc'); if(ttcEl) f.ttc=+ttcEl.value||0;
  if(!f.frn){ toast('Sélectionnez un fournisseur.','ko'); return; }
  if(!f.motif){ toast('Précisez le motif de retour.','ko'); return; }
  if(BR_FORM.mode==='new'){
    const max=(DB.retoursFrn||[]).reduce((m,r)=>{ const p=parseInt(r.n.split('-')[2]||0); return p>m?p:m; },0);
    f.n='BRF-2026-'+String(max+1).padStart(4,'0');
    f.d=new Date().toLocaleDateString('fr-FR');
    DB.retoursFrn.push({...f});
    toast('Bon de retour '+f.n+' créé.','ok');
  } else {
    const idx=(DB.retoursFrn||[]).findIndex(x=>x.n===f.n); if(idx>=0) DB.retoursFrn[idx]={...f};
    toast('Bon de retour '+f.n+' mis à jour.','ok');
  }
  W.closeModal&&W.closeModal('br-form');
  W.render&&W.render();
};

let BR_FORM={mode:'new',data:{}};

xscr('/achats/retours','Bons de retour',['Achats','Bons de retour'],'DOCUMENTS_ACHAT_GESTION',()=>{
  const L=filtreBR();
  const total=L.reduce((s,r)=>s+r.ttc,0);
  const valides=L.filter(r=>r.etat==='Validé');
  const attente=L.filter(r=>r.etat==='En attente');
  const avoirs=L.filter(r=>r.avoir);

  const kpi=xkpi('Total retours (période)',F(total),'Ar',L.length+' bon(s)')
    +xkpi('Validés',F(valides.reduce((s,r)=>s+r.ttc,0)),'Ar',valides.length+' bon(s)')
    +xkpi('En attente de validation',F(attente.reduce((s,r)=>s+r.ttc,0)),'Ar',attente.length+' bon(s)')
    +xkpi('Avoirs reçus',avoirs.length,'','sur '+L.filter(r=>r.etat==='Validé').length+' validés');

  const bar='<div class="filters">'
    +'<div class="f"><label>Recherche</label><input type="search" value="'+esc(BR.q)+'" placeholder="N° bon, fournisseur, motif…" oninput="brSet(\'q\',this.value)"></div>'
    +'<div class="f"><label>État</label>'+xsel(BR_ETATS,BR.etat,"brSet('etat',this.value)",'160px')+'</div>'
    +'<div class="f"><label>Site</label>'+xsel(BR_SITES,BR.site,"brSet('site',this.value)",'160px')+'</div>'
    +'</div>';

  const rows=L.map(r=>[
    '<span class="mono">'+r.n+'</span>',
    r.d,
    '<b>'+esc(r.fnm)+'</b><br><span class="mini mono">'+r.frn+'</span>',
    esc(r.site),
    esc(r.motif),
    r.items,
    F(r.ht),
    F(r.ttc),
    badgeBR(r.etat),
    r.avoir?'<span class="mono" style="color:var(--ok)">'+r.avoir+'</span>':'<span style="color:var(--ink-3)">—</span>',
    '<div style="display:flex;gap:4px">'
      +(r.etat==='En attente'?xbtn('Valider',"brValid('"+r.n+"')",'ok'):'')
      +(r.etat!=='Validé'?xbtn('Modifier',"brEdit('"+r.n+"')",'s'):'')
      +(r.etat==='Brouillon'?xbtn('Suppr.',"brDel('"+r.n+"')",'d'):'')
    +'</div>'
  ]);

  const tbl=L.length?xtable(
    ['N° Bon','Date','Fournisseur','Site','Motif','>Articles','>Total HT','>Total TTC','État','Avoir','>Actions'],
    rows,
    '<span>'+L.length+' bon(s) · Total TTC : <b>'+F(total)+' Ar</b></span>'
  ):xnote('Aucun bon de retour ne correspond aux filtres sélectionnés.','i');

  /* Modal */
  const F_LIST=FOURNISSEURS();
  const frnOpts=F_LIST.map(f=>'<option value="'+f.c+'"'+(BR_FORM.data.frn===f.c?' selected':'')+'>'+esc(f.n)+'</option>').join('');
  const motifs=['Produit endommagé','Erreur de livraison','Non conforme à la commande','Périmé à réception','Surplus de livraison','Erreur de référence','Autre'];
  const motifOpts=motifs.map(m=>'<option'+(BR_FORM.data.motif===m?' selected':'')+'>'+m+'</option>').join('');
  const siteOpts=['Sainte-Marie','Antananarivo'].map(s=>'<option'+(BR_FORM.data.site===s?' selected':'')+'>'+s+'</option>').join('');

  const frm='<div class="form-grid">'
    +'<div class="f"><label>Fournisseur *</label><select id="br_frn"><option value="">— Sélectionner —</option>'+frnOpts+'</select></div>'
    +'<div class="f"><label>Motif *</label><select id="br_motif">'+motifOpts+'</select></div>'
    +'<div class="f"><label>Site</label><select id="br_site">'+siteOpts+'</select></div>'
    +'<div class="f"><label>Nb articles</label><input type="number" id="br_items" min="1" value="'+(BR_FORM.data.items||1)+'"></div>'
    +'<div class="f"><label>Total HT (Ar)</label><input type="number" id="br_ht" value="'+(BR_FORM.data.ht||0)+'" oninput="document.getElementById(\'br_ttc\').value=Math.round(this.value*1.2)"></div>'
    +'<div class="f"><label>Total TTC (Ar)</label><input type="number" id="br_ttc" value="'+(BR_FORM.data.ttc||0)+'"></div>'
    +'</div>';

  const modalHtml='<div id="br-form" class="modal" style="display:none" role="dialog">'
    +'<div class="modal-box" style="max-width:580px">'
    +'<div class="modal-hd"><b>'+(BR_FORM.mode==='new'?'Nouveau bon de retour':'Modifier le bon de retour')+'</b>'
    +'<button class="close" onclick="closeModal(\'br-form\')">✕</button></div>'
    +'<div class="modal-bd">'+frm+'</div>'
    +'<div class="modal-ft">'
    +xbtn('Annuler',"closeModal('br-form')",'s')
    +xbtn('Enregistrer','brSave()','p')
    +'</div></div></div>';

  return xgrid(kpi)+bar+xcard('Liste des bons de retour fournisseurs',tbl,'c12')+modalHtml;
},{
  sub:'Retours de marchandises aux fournisseurs et suivi des avoirs',
  acts:()=>can('DOCUMENTS_ACHAT_GESTION')?xbtn('Nouveau retour','brNouv()','p'):''
});

/* ══════════════════════════════════════════════════════════════════
   MODULE RÈGLEMENTS FOURNISSEURS
   ══════════════════════════════════════════════════════════════════ */
const RF={q:'',mode:'',etat:'',site:''};
X.rf=RF;
const RF_MODES=['','Virement bancaire','Chèque','Mobile Money','Espèces'];
const RF_ETATS=['','Brouillon','En attente','Comptabilisé'];
const RF_SITES=['','Sainte-Marie','Antananarivo'];

const filtreRF=()=>{
  let L=DB.reglFrn||[];
  if(RF.q){ const q=RF.q.toLowerCase(); L=L.filter(r=>r.n.toLowerCase().includes(q)||r.fnm.toLowerCase().includes(q)||r.ref.toLowerCase().includes(q)); }
  if(RF.mode) L=L.filter(r=>r.mode===RF.mode);
  if(RF.etat) L=L.filter(r=>r.etat===RF.etat);
  if(RF.site) L=L.filter(r=>r.site===RF.site);
  return L;
};

const badgeRF=e=>{
  const col=e==='Comptabilisé'?'var(--ok)':e==='En attente'?'var(--warn)':e==='Brouillon'?'var(--ink-3)':'var(--accent)';
  return '<span class="badge" style="background:'+col+';color:#fff;padding:2px 8px;border-radius:10px;font-size:11px">'+esc(e)+'</span>';
};
const badgeRapr=r=>'<span style="color:'+(r?'var(--ok)':'var(--ink-3)')+'">'+( r?'✓ Rapproché':'— Non rapproché')+'</span>';
const modeIcon=m=>({'Virement bancaire':'🏦','Chèque':'📄','Mobile Money':'📱','Espèces':'💵'}[m]||'💳');

W.rfSet=(k,v)=>{RF[k]=v;W.render&&W.render();};
W.rfNouv=()=>{
  RF_FORM={mode:'new',data:{n:'',frn:'',fnm:'',site:'Sainte-Marie',mode:'Virement bancaire',ref:'',factures:'',m:0,etat:'Brouillon',rapproche:false}};
  modal('rf-form');
};
W.rfEdit=n=>{ const r=(DB.reglFrn||[]).find(x=>x.n===n); if(!r)return; RF_FORM={mode:'edit',data:{...r,factures:(r.factures||[]).join(', ')}}; modal('rf-form'); };
W.rfCompta=n=>{
  const r=(DB.reglFrn||[]).find(x=>x.n===n); if(!r)return;
  r.etat='Comptabilisé';
  toast('Règlement '+n+' comptabilisé.','ok');
  W.render&&W.render();
};
W.rfRapr=n=>{
  const r=(DB.reglFrn||[]).find(x=>x.n===n); if(!r)return;
  r.rapproche=!r.rapproche;
  toast(r.rapproche?'Règlement '+n+' rapproché.':'Rapprochement annulé.','ok');
  W.render&&W.render();
};
W.rfSave=()=>{
  const frnSel=document.getElementById('rf_frn');
  const f=RF_FORM.data;
  if(frnSel){ f.frn=frnSel.value; const opt=frnSel.options[frnSel.selectedIndex]; f.fnm=opt&&opt.text||f.frn; }
  const siteSel=document.getElementById('rf_site'); if(siteSel) f.site=siteSel.value;
  const modSel=document.getElementById('rf_mode'); if(modSel) f.mode=modSel.value;
  const refEl=document.getElementById('rf_ref'); if(refEl) f.ref=refEl.value;
  const facsEl=document.getElementById('rf_facs'); if(facsEl) f.factures=facsEl.value;
  const mEl=document.getElementById('rf_m'); if(mEl) f.m=+mEl.value||0;
  const etatSel=document.getElementById('rf_etat'); if(etatSel) f.etat=etatSel.value;
  if(!f.frn){ toast('Sélectionnez un fournisseur.','ko'); return; }
  if(!f.ref.trim()){ toast('Précisez la référence du règlement.','ko'); return; }
  if(!(+f.m>0)){ toast('Le montant doit être supérieur à zéro.','ko'); return; }
  const facs=String(f.factures||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(RF_FORM.mode==='new'){
    const max=(DB.reglFrn||[]).reduce((m,r)=>{ const p=parseInt(r.n.split('-')[2]||0); return p>m?p:m; },0);
    f.n='RF-2026-'+String(max+1).padStart(4,'0');
    f.d=new Date().toLocaleDateString('fr-FR');
    DB.reglFrn.push({...f,factures:facs,m:+f.m});
    toast('Règlement '+f.n+' enregistré.','ok');
  } else {
    const idx=(DB.reglFrn||[]).findIndex(x=>x.n===f.n);
    if(idx>=0) DB.reglFrn[idx]={...DB.reglFrn[idx],...f,factures:facs,m:+f.m};
    toast('Règlement '+f.n+' mis à jour.','ok');
  }
  W.closeModal&&W.closeModal('rf-form');
  W.render&&W.render();
};

let RF_FORM={mode:'new',data:{}};

xscr('/achats/reglements','Règlements fournisseurs',['Achats','Règlements fournisseurs'],'DOCUMENTS_ACHAT_GESTION',()=>{
  const L=filtreRF();
  const total=L.reduce((s,r)=>s+r.m,0);
  const compta=L.filter(r=>r.etat==='Comptabilisé');
  const rapr=L.filter(r=>r.rapproche);
  const parMode={};
  L.forEach(r=>{ parMode[r.mode]=(parMode[r.mode]||0)+r.m; });
  const topMode=Object.entries(parMode).sort((a,b)=>b[1]-a[1]);

  const kpi=xkpi('Total réglé (période)',F(total),'Ar',L.length+' règlement(s)')
    +xkpi('Comptabilisés',F(compta.reduce((s,r)=>s+r.m,0)),'Ar',compta.length+'/'+L.length)
    +xkpi('Rapprochés',rapr.length,'règlement(s)',F(rapr.reduce((s,r)=>s+r.m,0))+' Ar')
    +(topMode.length?xkpi('Mode principal',topMode[0][0],'',F(topMode[0][1])+' Ar'):xkpi('Modes','—','',''));

  const bar='<div class="filters">'
    +'<div class="f"><label>Recherche</label><input type="search" value="'+esc(RF.q)+'" placeholder="N° règlement, fournisseur, référence…" oninput="rfSet(\'q\',this.value)"></div>'
    +'<div class="f"><label>Mode</label>'+xsel(RF_MODES,RF.mode,"rfSet('mode',this.value)",'180px')+'</div>'
    +'<div class="f"><label>État</label>'+xsel(RF_ETATS,RF.etat,"rfSet('etat',this.value)",'160px')+'</div>'
    +'<div class="f"><label>Site</label>'+xsel(RF_SITES,RF.site,"rfSet('site',this.value)",'160px')+'</div>'
    +'</div>';

  const rows=L.map(r=>[
    '<span class="mono">'+r.n+'</span>',
    r.d,
    '<b>'+esc(r.fnm)+'</b><br><span class="mini mono">'+r.frn+'</span>',
    esc(r.site),
    modeIcon(r.mode)+' '+esc(r.mode),
    '<span class="mono">'+esc(r.ref)+'</span>',
    '<span class="mini mono" style="color:var(--ink-2)">'+(r.factures||[]).join(', ')+'</span>',
    '<b>'+F(r.m)+'</b>',
    badgeRF(r.etat),
    badgeRapr(r.rapproche),
    '<div style="display:flex;gap:4px">'
      +(r.etat!=='Comptabilisé'?xbtn('Compta.',"rfCompta('"+r.n+"')",'ok'):'')
      +xbtn(r.rapproche?'Annuler rapr.':'Rapprocher',"rfRapr('"+r.n+"')",'s')
      +(r.etat==='Brouillon'?xbtn('Modifier',"rfEdit('"+r.n+"')",'s'):'')
    +'</div>'
  ]);

  const tbl=L.length?xtable(
    ['N° Règlement','Date','Fournisseur','Site','Mode','Référence','Factures réglées','>Montant','État','Rapprochement','>Actions'],
    rows,
    '<span>'+L.length+' règlement(s) · Total : <b>'+F(total)+' Ar</b></span>'
  ):xnote('Aucun règlement ne correspond aux filtres sélectionnés.','i');

  const totalGlob=Object.values(parMode).reduce((s,v)=>s+v,0)||1;
  const graphe=topMode.length?'<div style="display:flex;flex-direction:column;gap:10px;padding:8px 0">'
    +topMode.map(([m,v])=>'<div style="display:flex;align-items:center;gap:10px"><div style="width:140px;font-size:13px">'+modeIcon(m)+' '+esc(m)+'</div>'
      +'<div style="flex:1;background:var(--line-2);border-radius:4px;height:18px;overflow:hidden"><div style="width:'+Math.round(v/totalGlob*100)+'%;background:var(--accent);height:100%;border-radius:4px"></div></div>'
      +'<div style="width:120px;text-align:right;font-size:13px"><b>'+F(v)+'</b> Ar</div></div>').join('')
    +'</div>':xnote('Aucune donnée.','i');

  /* Modal */
  const F_LIST=FOURNISSEURS();
  const frnOpts=F_LIST.map(f=>'<option value="'+f.c+'"'+(RF_FORM.data.frn===f.c?' selected':'')+'>'+esc(f.n)+'</option>').join('');
  const modeOpts=['Virement bancaire','Chèque','Mobile Money','Espèces'].map(m=>'<option'+(RF_FORM.data.mode===m?' selected':'')+'>'+m+'</option>').join('');
  const siteOpts=['Sainte-Marie','Antananarivo'].map(s=>'<option'+(RF_FORM.data.site===s?' selected':'')+'>'+s+'</option>').join('');
  const etatOpts=['Brouillon','En attente','Comptabilisé'].map(e=>'<option'+(RF_FORM.data.etat===e?' selected':'')+'>'+e+'</option>').join('');

  const frm='<div class="form-grid">'
    +'<div class="f"><label>Fournisseur *</label><select id="rf_frn"><option value="">— Sélectionner —</option>'+frnOpts+'</select></div>'
    +'<div class="f"><label>Site</label><select id="rf_site">'+siteOpts+'</select></div>'
    +'<div class="f"><label>Mode de règlement</label><select id="rf_mode">'+modeOpts+'</select></div>'
    +'<div class="f"><label>Référence *</label><input type="text" id="rf_ref" placeholder="N° virement, chèque, reçu…" value="'+esc(RF_FORM.data.ref||'')+'"></div>'
    +'<div class="f"><label>Factures réglées</label><input type="text" id="rf_facs" placeholder="FAF-2026-0001, FAF-2026-0002…" value="'+esc(Array.isArray(RF_FORM.data.factures)?RF_FORM.data.factures.join(', '):(RF_FORM.data.factures||''))+'"></div>'
    +'<div class="f"><label>Montant (Ar) *</label><input type="number" id="rf_m" min="1" value="'+(RF_FORM.data.m||'')+'"></div>'
    +'<div class="f"><label>État</label><select id="rf_etat">'+etatOpts+'</select></div>'
    +'</div>';

  const modalHtml='<div id="rf-form" class="modal" style="display:none" role="dialog">'
    +'<div class="modal-box" style="max-width:580px">'
    +'<div class="modal-hd"><b>'+(RF_FORM.mode==='new'?'Nouveau règlement fournisseur':'Modifier le règlement')+'</b>'
    +'<button class="close" onclick="closeModal(\'rf-form\')">✕</button></div>'
    +'<div class="modal-bd">'+frm+'</div>'
    +'<div class="modal-ft">'
    +xbtn('Annuler',"closeModal('rf-form')",'s')
    +xbtn('Enregistrer','rfSave()','p')
    +'</div></div></div>';

  return xgrid(kpi)+bar
    +'<div style="display:grid;grid-template-columns:1fr 320px;gap:14px;margin-bottom:14px">'
    +xcard('Répartition par mode de paiement',graphe,'')
    +xcard('Résumé',
      '<div style="display:flex;flex-direction:column;gap:8px;padding:4px 0">'
      +(topMode.map(([m,v])=>'<div style="display:flex;justify-content:space-between;font-size:13px"><span>'+modeIcon(m)+' '+esc(m)+'</span><b>'+F(v)+' Ar</b></div>').join(''))
      +'<hr style="border:none;border-top:1px solid var(--line-2);margin:4px 0">'
      +'<div style="display:flex;justify-content:space-between;font-size:14px"><span><b>Total</b></span><b>'+F(total)+' Ar</b></div>'
      +'</div>','')
    +'</div>'
    +xcard('Liste des règlements fournisseurs',tbl,'c12')+modalHtml;
},{
  sub:'Enregistrement et suivi des paiements effectués auprès des fournisseurs',
  acts:()=>can('DOCUMENTS_ACHAT_GESTION')?xbtn('Nouveau règlement','rfNouv()','p'):''
});

})();
