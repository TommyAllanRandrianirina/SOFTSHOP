/* ext-achats-da-plus.js — Échéances fournisseurs + Historique cycle de vie
   Complète ext-achats-da.js (chargé après lui, avant app.js) */

/* ── Inject historique sur données demo ───────────────────────────────────── */
(function(){
  var today='11/11/2026';
  var hist={
    'DA-2026-000034':[
      {dt:'12/08/2026 09:14',u:'L. Andry',   ev:'Création',    note:'Pièce créée en brouillon'},
      {dt:'12/08/2026 11:32',u:'L. Andry',   ev:'Modification',note:'Frais de port ajustés'}
    ],
    'DA-2026-000035':[
      {dt:'18/08/2026 08:05',u:'T. Rabe',    ev:'Création',    note:'Pièce créée en brouillon'},
      {dt:'18/08/2026 14:21',u:'T. Rabe',    ev:'Validation',  note:'Validée par le responsable achats'},
      {dt:'20/08/2026 10:00',u:'Système',    ev:'Transformation',note:'Transformée en BC-2026-000089'}
    ],
    'DA-2026-000036':[
      {dt:'22/08/2026 10:30',u:'M. Vola',    ev:'Création',    note:'Pièce créée en brouillon'}
    ],
    'DA-2026-000037':[
      {dt:'01/09/2026 08:00',u:'L. Andry',   ev:'Création',    note:'Pièce créée en brouillon'},
      {dt:'01/09/2026 15:45',u:'L. Andry',   ev:'Validation',  note:'Approuvée — urgence stock'},
      {dt:'05/09/2026 09:12',u:'Système',    ev:'Transformation',note:'BRC-2026-000112 créé (réception partielle)'},
      {dt:'10/09/2026 11:00',u:'Superviseur',ev:'Note',         note:'Reliquat en attente livraison complète'}
    ],
    'DA-2026-000038':[
      {dt:'05/09/2026 07:55',u:'H. Solo',    ev:'Création',    note:'Pièce créée en brouillon'}
    ],
    'DA-2026-000039':[
      {dt:'10/09/2026 09:00',u:'T. Rabe',    ev:'Création',    note:'Pièce créée en brouillon'},
      {dt:'10/09/2026 16:30',u:'T. Rabe',    ev:'Validation',  note:'Validée'},
      {dt:'15/09/2026 10:00',u:'Système',    ev:'Transformation',note:'FA-2026-000076 générée'},
      {dt:'20/09/2026 14:00',u:'Comptable',  ev:'Clôture',     note:'Pièce clôturée après règlement total'}
    ]
  };
  /* Échéances demo (par DA numéro) */
  var ech={
    'DA-2026-000034':[
      {lib:'Échéance 1/1',dt:'12/09/2026',mt:408000,st:'echu'}
    ],
    'DA-2026-000035':[
      {lib:'Comptant',dt:'18/08/2026',mt:636000,st:'regle'}
    ],
    'DA-2026-000036':[
      {lib:'Échéance 1/1',dt:'22/09/2026',mt:102000,st:'avenir'}
    ],
    'DA-2026-000037':[
      {lib:'Échéance 1/2',dt:'01/10/2026',mt:744000,st:'echu'},
      {lib:'Échéance 2/2',dt:'01/11/2026',mt:769000,st:'echu'}
    ],
    'DA-2026-000038':[
      {lib:'Échéance 1/1',dt:'05/10/2026',mt:234000,st:'echu'}
    ],
    'DA-2026-000039':[
      {lib:'Soldé',dt:'20/09/2026',mt:812000,st:'regle'}
    ]
  };
  /* CDP par défaut par fournisseur (clé = code tiers) */
  var tiersCDP={
    'FRN-000012':{label:'30 jours fin de mois', modele:'30j'},
    'FRN-000007':{label:'Comptant',             modele:'comptant'},
    'FRN-000003':{label:'30 / 60 / 90 jours',  modele:'30-60-90'},
    'FRN-000019':{label:'60 jours',             modele:'60j'},
    'FRN-000021':{label:'Comptant',             modele:'comptant'},
    'FRN-000045':{label:'30 jours',             modele:'30j'}
  };
  if(!window.DB)window.DB={};
  DB.daHist=hist; DB.daEch=ech; DB.tiersCDP=tiersCDP;
})();

/* ── Helpers date ─────────────────────────────────────────────────────────── */
function daParseDate(s){if(!s)return null;var p=s.split('/');return new Date(p[2]+'-'+p[1]+'-'+p[0]);}
function daDiffJ(s){var d=daParseDate(s);if(!d)return null;var n=new Date('2026-11-11');return Math.round((d-n)/86400000);}
function daFmtEcheance(s){
  var j=daDiffJ(s);if(j===null)return '';
  if(j>0) return '<span style="color:var(--ok)">Dans '+j+' j</span>';
  if(j===0) return '<span style="color:var(--warn)">Aujourd\'hui</span>';
  return '<span style="color:var(--danger)">Échu de '+Math.abs(j)+' j</span>';
}

/* ── CARD ÉCHÉANCES DE PAIEMENT ─────────────────────────────────────────── */
window.DA_ECH = window.DA_ECH || {};  /* état d'édition local {num:[{dt,mt,pct,mode,st}]} */

var MODES_REGLT = ['Virement','Chèque','Espèces','Prélèvement','Carte','Effet','LCR'];

/* ── Résoudre CDP texte → code modèle ───────────────────────────────────── */
function daCdpToModele(cdp){
  if(!cdp) return null;
  var c=cdp.toLowerCase().replace(/\s+/g,' ');
  if(c.indexOf('comptant')>=0)              return 'comptant';
  if(c.indexOf('50')>=0&&c.indexOf('30')>=0)return '50-30j';
  if(c.indexOf('30')>=0&&c.indexOf('60')>=0&&c.indexOf('90')>=0) return '30-60-90';
  if(c.indexOf('90')>=0)                    return '90j';
  if(c.indexOf('60')>=0)                    return '60j';
  if(c.indexOf('30')>=0)                    return '30j';
  if(c.indexOf('15')>=0)                    return '15j';
  return null;
}

/* ── Appliquer un modèle d'échéancier ────────────────────────────────────── */
function daModeleEch(modele, num, silent){
  var d=DA.cur; if(!d) return;
  var ttc=d.ttc||0;
  var base=daParseDate(d.d)||new Date('2026-11-11');
  function addJ(dt,j){var r=new Date(dt);r.setDate(r.getDate()+j);return r;}
  function fmt(dt){return String(dt.getDate()).padStart(2,'0')+'/'+String(dt.getMonth()+1).padStart(2,'0')+'/'+dt.getFullYear();}
  var rows=[];
  if(modele==='comptant'){
    rows=[{dt:fmt(base),mt:ttc,pct:100,mode:'Virement',st:'Prévue'}];
  } else if(modele==='15j'){
    rows=[{dt:fmt(addJ(base,15)),mt:ttc,pct:100,mode:'Virement',st:'Prévue'}];
  } else if(modele==='30j'){
    rows=[{dt:fmt(addJ(base,30)),mt:ttc,pct:100,mode:'Virement',st:'Prévue'}];
  } else if(modele==='60j'){
    rows=[{dt:fmt(addJ(base,60)),mt:ttc,pct:100,mode:'Virement',st:'Prévue'}];
  } else if(modele==='90j'){
    rows=[{dt:fmt(addJ(base,90)),mt:ttc,pct:100,mode:'Virement',st:'Prévue'}];
  } else if(modele==='30-60-90'){
    var p=Math.round(ttc/3);
    rows=[
      {dt:fmt(addJ(base,30)),mt:p,       pct:33.3,mode:'Virement',st:'Prévue'},
      {dt:fmt(addJ(base,60)),mt:p,       pct:33.3,mode:'Virement',st:'Prévue'},
      {dt:fmt(addJ(base,90)),mt:ttc-2*p, pct:33.4,mode:'Virement',st:'Prévue'}
    ];
  } else if(modele==='50-30j'){
    var half=Math.round(ttc/2);
    rows=[
      {dt:fmt(base),            mt:half,     pct:50,  mode:'Virement',st:'Prévue'},
      {dt:fmt(addJ(base,30)),   mt:ttc-half, pct:50,  mode:'Virement',st:'Prévue'}
    ];
  }
  if(!rows.length) return;
  if(!DB.daEch)DB.daEch={};
  DB.daEch[num]=rows.map(function(r,i){return{lib:'Échéance '+(i+1)+'/'+rows.length,dt:r.dt,mt:r.mt,pct:r.pct,mode:r.mode,st:r.st};});
  DA_ECH[num]=JSON.parse(JSON.stringify(DB.daEch[num]));
  if(!silent){
    toast('Modèle appliqué','Échéancier recalculé — vérifiez et enregistrez','ok');
    if(window.S&&S.route==='/achats/demandes-achat')render();
  }
}

/* ── Auto-appliquer CDP fournisseur si aucune échéance connue ────────────── */
function daAutoEch(num){
  var d=DA.cur; if(!d) return;
  if(DA_ECH[num]&&DA_ECH[num].length) return;              /* déjà initialisé */
  var src_=(DB.daEch&&DB.daEch[num]);
  if(src_&&src_.length){
    DA_ECH[num]=JSON.parse(JSON.stringify(src_));
    return;
  }
  /* Résoudre CDP : d'abord tiers, sinon champ CDP de la DA */
  var modele=null;
  var tc=d.tc;
  if(tc&&DB.tiersCDP&&DB.tiersCDP[tc]) modele=DB.tiersCDP[tc].modele;
  if(!modele) modele=daCdpToModele(d.cdp);
  if(modele) daModeleEch(modele,num,true);
  else DA_ECH[num]=[];
}

/* ── Recalculer les % depuis les montants ────────────────────────────────── */
function daEchRecalcPct(echs, ttc){
  echs.forEach(function(e){
    e.pct = ttc>0 ? Math.round((e.mt/ttc)*1000)/10 : 0;
  });
}

/* ── Recalculer les montants depuis les % ────────────────────────────────── */
function daEchRecalcMt(echs, ttc){
  /* Recalcule les montants; la dernière ligne absorbe l'arrondi */
  var sum=0;
  for(var i=0;i<echs.length-1;i++){
    echs[i].mt=Math.round((echs[i].pct/100)*ttc);
    sum+=echs[i].mt;
  }
  if(echs.length) echs[echs.length-1].mt=ttc-sum;
}

/* ── Rendu ───────────────────────────────────────────────────────────────── */
function htmlEcheances(){
  var d=DA.cur; if(!d) return '';
  var num=d.n;
  daAutoEch(num);
  var echs=DA_ECH[num]||[];
  var ttc=d.ttc||0;

  /* Totaux */
  var totalEch=0; echs.forEach(function(e){totalEch+=e.mt||0;});
  var delta=totalEch-ttc;
  var equil=Math.abs(delta)<2;
  var over=delta>1; var under=delta<-1;

  /* CDP fournisseur par défaut (affichage info) */
  var cdpInfo='';
  if(d.tc&&DB.tiersCDP&&DB.tiersCDP[d.tc]){
    cdpInfo='<span class="mini" style="color:var(--ink-3);margin-left:8px">· CDP fournisseur : <b>'+esc(DB.tiersCDP[d.tc].label)+'</b></span>';
  }

  /* Chips modèles — surligner celui actif */
  var MODELES=[
    {k:'comptant', l:'Comptant'},
    {k:'30j',      l:'30 jours'},
    {k:'30-60-90', l:'30 / 60 / 90 jours'},
    {k:'50-30j',   l:'Acompte 50 % + solde à 30 jours'}
  ];
  /* Détecter modèle actif depuis CDP */
  var actif=null;
  if(d.tc&&DB.tiersCDP&&DB.tiersCDP[d.tc]) actif=DB.tiersCDP[d.tc].modele;
  if(!actif) actif=daCdpToModele(d.cdp);

  var chips=MODELES.map(function(m){
    var isAct=m.k===actif;
    return '<button class="da-m-chip'+(isAct?' da-m-chip-act':'')+'" onclick="daModeleEch(\''+m.k+'\',\''+esc(num)+'\')">'
      +esc(m.l)+'</button>';
  }).join('');

  var modeles='<div class="da-ech-modeles">'
    +'<span class="mini" style="color:var(--ink-3)">Modèles :</span>'
    +chips
    +'</div>';

  /* Alerte déséquilibre */
  var alerte='';
  if(!equil&&echs.length>0){
    var msg=over
      ?'Excédent de <b>'+F(Math.abs(delta))+' Ar</b> — réduisez un montant ou un %.'
      :'Manque <b>'+F(Math.abs(delta))+' Ar</b> — augmentez un montant ou un %.';
    alerte='<div class="note note-w da-ech-alerte">'
      +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">'
      +'<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>'
      +'<line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
      +'<div>Déséquilibre — '+msg+'</div></div>';
  }

  /* En-tête tableau */
  var thead='<thead><tr>'
    +'<th style="width:28px">#</th>'
    +'<th>DATE D\'ÉCHÉANCE</th>'
    +'<th class="r">MONTANT (AR)</th>'
    +'<th class="r">PART (%)</th>'
    +'<th>MODE DE RÈGLEMENT</th>'
    +'<th>STATUT</th>'
    +'<th style="width:28px"></th>'
    +'</tr></thead>';

  /* Lignes */
  var rows=(echs.length===0)
    ?'<tr><td colspan="7" style="text-align:center;color:var(--ink-3);padding:18px">Aucune échéance — appliquez un modèle ou ajoutez une ligne.</td></tr>'
    :echs.map(function(e,i){
      var stColors={'Prévue':'var(--ink-2)','Réglée':'var(--ok)','En retard':'var(--danger)','Partiel':'var(--warn)'};
      var stCol=stColors[e.st]||'var(--ink-2)';
      var pct=ttc>0?Math.round((e.mt/ttc)*1000)/10:0;
      return '<tr>'
        +'<td class="mini c">'+(i+1)+'</td>'
        +'<td><input class="da-ech-in" type="text" value="'+esc(e.dt||'')+'" placeholder="JJ/MM/AAAA"'
        +' onchange="daEchSet(\''+esc(num)+'\','+i+',\'dt\',this.value)"></td>'
        /* Montant : modifie et recalcule le % */
        +'<td><input class="da-ech-in r" type="number" value="'+Math.round(e.mt||0)+'" min="0"'
        +' onchange="daEchChgMt(\''+esc(num)+'\','+i+',+this.value)"></td>'
        /* Pourcentage : modifie et recalcule le montant */
        +'<td><div class="da-ech-pct-wrap">'
        +'<input class="da-ech-in r" type="number" value="'+pct.toFixed(1)+'" min="0" max="100" step="0.1"'
        +' onchange="daEchChgPct(\''+esc(num)+'\','+i+',+this.value)">'
        +'<span class="da-ech-pct-sym">%</span></div></td>'
        +'<td><select class="da-ech-sel" onchange="daEchSet(\''+esc(num)+'\','+i+',\'mode\',this.value)">'
        +MODES_REGLT.map(function(m){return'<option value="'+m+'"'+(e.mode===m?' selected':'')+'>'+m+'</option>';}).join('')
        +'</select></td>'
        +'<td><span class="da-ech-st" style="color:'+stCol+'">'+esc(e.st||'Prévue')+'</span></td>'
        +'<td><button class="ra da-ech-del" title="Supprimer" onclick="daEchDel(\''+esc(num)+'\','+i+')">×</button></td>'
        +'</tr>';
    }).join('');

  /* Pied */
  var balBadge=equil
    ?'<span class="da-ech-badge ok">Équilibré</span>'
    :(over?'<span class="da-ech-badge warn">+'+F(Math.abs(delta))+' Ar</span>'
           :'<span class="da-ech-badge warn">-'+F(Math.abs(delta))+' Ar</span>');

  var foot='<div class="da-ech-foot">'
    +'<span class="mini">Total échéances <b>'+F(totalEch)+' Ar</b> Total TTC <b>'+F(ttc)+' Ar</b> '+balBadge+'</span>'
    +'<button class="b b-p"'+(equil?'':' title="Déséquilibre — vérifiez les montants"')
    +' onclick="daEnregEch(\''+esc(num)+'\')">Enregistrer l\'échéancier</button>'
    +'</div>';

  return '<div class="card pad0">'
    +'<div class="ch">'
    +'<div><h3>Échéances de paiement</h3>'
    +'<span class="mini" style="color:var(--ink-3)">la somme des échéances doit égaler le total TTC</span>'
    +cdpInfo
    +'</div>'
    +'<button class="b b-s" onclick="daAjoutEch(\''+esc(num)+'\')">+ Ajouter une échéance</button>'
    +'</div>'
    + modeles
    + alerte
    +'<div style="overflow:auto">'
    +'<table class="da-ech-tbl"><thead>'+thead+'</thead><tbody>'+rows+'</tbody></table>'
    +'</div>'
    + foot
    +'</div>';
}

/* ── Actions éditeur ─────────────────────────────────────────────────────── */
window.daEchSet=function(num,idx,key,val){
  if(!DA_ECH[num])return;
  DA_ECH[num][idx][key]=val;
  /* Pas de re-render pour les champs texte (focus perdu sinon) */
};
window.daEchChgMt=function(num,idx,val){
  if(!DA_ECH[num])return;
  DA_ECH[num][idx].mt=val;
  var ttc=(DA.cur&&DA.cur.ttc)||0;
  DA_ECH[num][idx].pct=ttc>0?Math.round((val/ttc)*1000)/10:0;
  if(window.S&&S.route==='/achats/demandes-achat')render();
};
window.daEchChgPct=function(num,idx,pct){
  if(!DA_ECH[num])return;
  var ttc=(DA.cur&&DA.cur.ttc)||0;
  DA_ECH[num][idx].pct=pct;
  DA_ECH[num][idx].mt=Math.round((pct/100)*ttc);
  if(window.S&&S.route==='/achats/demandes-achat')render();
};
window.daEchDel=function(num,idx){
  if(!DA_ECH[num])return;
  DA_ECH[num].splice(idx,1);
  if(window.S&&S.route==='/achats/demandes-achat')render();
};
window.daAjoutEch=function(num){
  if(!DA_ECH[num])DA_ECH[num]=[];
  var d=DA.cur;
  DA_ECH[num].push({lib:'',dt:d&&d.d||'',mt:0,pct:0,mode:'Virement',st:'Prévue'});
  if(window.S&&S.route==='/achats/demandes-achat')render();
};
window.daEnregEch=function(num){
  var echs=DA_ECH[num]||[];
  var ttc=(DA.cur&&DA.cur.ttc)||0;
  var total=0; echs.forEach(function(e){total+=e.mt||0;});
  var delta=Math.abs(total-ttc);
  if(delta>1){
    toast('Déséquilibre','Le total des échéances ('+F(total)+' Ar) doit égaler le TTC ('+F(ttc)+' Ar)','warn');
    return;
  }
  /* classement automatique par date croissante (JJ/MM/AAAA) ; dates vides ou invalides en dernier */
  var cle=function(s){ var m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); return m?m[3]+m[2]+m[1]:'99999999'; };
  var avant=echs.map(function(e){return cle(e.dt);}).join();
  echs.sort(function(a,b){ var x=cle(a.dt), y=cle(b.dt); return x<y?-1:x>y?1:0; });
  var reclasse=avant!==echs.map(function(e){return cle(e.dt);}).join();
  if(!DB.daEch)DB.daEch={};
  DB.daEch[num]=JSON.parse(JSON.stringify(echs));
  DB.daEch[num].forEach(function(e,i){e.lib='Échéance '+(i+1)+'/'+DB.daEch[num].length;});
  toast('Échéancier enregistré',DB.daEch[num].length+' échéance(s) sauvegardée(s)'+(reclasse?' · classées par date croissante':''),'ok');
  if(window.S&&S.route==='/achats/demandes-achat')render();
};
window.daRegleEch=function(num,idx){
  if(!DA_ECH[num])return;
  DA_ECH[num][idx].st='Réglée';
  if(DB.daEch&&DB.daEch[num]&&DB.daEch[num][idx])DB.daEch[num][idx].st='Réglée';
  toast('Réglé','Échéance marquée comme réglée','ok');
  if(window.S&&S.route==='/achats/demandes-achat')render();
};

/* ── CARD HISTORIQUE CYCLE DE VIE ─────────────────────────────────────────── */
function htmlHistorique(){
  var d=DA.cur; if(!d) return '';
  var H=(DB.daHist&&DB.daHist[d.n])||[];
  /* Icônes par événement */
  var ICONS={
    'Création':       '<svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path d="M10 2a8 8 0 100 16A8 8 0 0010 2zm1 5H9v3H6v2h3v3h2v-3h3v-2h-3V7z"/></svg>',
    'Modification':   '<svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zm-2.207 2.207L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/></svg>',
    'Validation':     '<svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"/></svg>',
    'Transformation': '<svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path d="M8 5a1 1 0 100 2h5.586l-1.293 1.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L13.586 5H8z"/><path d="M12 15a1 1 0 100-2H6.414l1.293-1.293a1 1 0 10-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L6.414 15H12z"/></svg>',
    'Clôture':        '<svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"/></svg>',
    'Note':           '<svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path fill-rule="evenodd" d="M18 13V5a2 2 0 00-2-2H4a2 2 0 00-2 2v8a2 2 0 002 2h3l3 3 3-3h3a2 2 0 002-2zM5 7a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1zm1 3a1 1 0 100 2h3a1 1 0 100-2H6z"/></svg>'
  };
  var COLS={
    'Création':       '#3b82f6',
    'Modification':   '#f59e0b',
    'Validation':     '#10b981',
    'Transformation': '#8b5cf6',
    'Clôture':        '#6b7280',
    'Note':           '#64748b'
  };

  if(H.length===0){
    return '<div class="card">'
      +'<div class="ch"><h3>Historique — cycle de vie</h3></div>'
      +'<p class="mini" style="color:var(--ink-3);padding:12px 0">Aucun événement enregistré.</p>'
      +'</div>';
  }

  /* Timeline */
  var items=H.slice().reverse().map(function(h,i,arr){
    var ic=ICONS[h.ev]||ICONS['Note'];
    var col=COLS[h.ev]||COLS['Note'];
    var isLast=i===arr.length-1;
    return '<div class="da-tl-item">'
      +'<div class="da-tl-side">'
      +'<div class="da-tl-dot" style="background:'+col+';border-color:'+col+'20">'+ic+'</div>'
      +(!isLast?'<div class="da-tl-line"></div>':'')
      +'</div>'
      +'<div class="da-tl-body">'
      +'<div class="da-tl-top">'
      +'<span class="da-tl-ev" style="color:'+col+'">'+esc(h.ev)+'</span>'
      +'<span class="da-tl-dt mini">'+esc(h.dt)+'</span>'
      +'</div>'
      +'<div class="da-tl-user mini">par <b>'+esc(h.u)+'</b></div>'
      +(h.note?'<div class="da-tl-note">'+esc(h.note)+'</div>':'')
      +'</div>'
      +'</div>';
  }).join('');

  /* Bouton ajouter une note */
  var btnNote='<div style="margin-top:12px">'
    +'<button class="b b-s" onclick="daAjoutNote(\''+esc(d.n)+'\')">+ Ajouter une note</button>'
    +'</div>';

  return '<div class="card">'
    +'<div class="ch"><h3>Historique — cycle de vie</h3>'
    +'<span class="mini" style="color:var(--ink-2)">'+H.length+' événement'+(H.length>1?'s'  :'')+'</span>'
    +'</div>'
    +'<div class="da-timeline">'+items+'</div>'
    + btnNote
    +'</div>';
}

window.daAjoutNote=function(num){
  /* Mini modal inline */
  var txt=prompt('Note à ajouter à '+num+' :');
  if(!txt||!txt.trim())return;
  if(!DB.daHist)DB.daHist={};
  if(!DB.daHist[num])DB.daHist[num]=[];
  var now=new Date('2026-11-11T12:00:00');
  var dd=String(now.getDate()).padStart(2,'0'),mm=String(now.getMonth()+1).padStart(2,'0');
  var hh=String(now.getHours()).padStart(2,'0'),mi=String(now.getMinutes()).padStart(2,'0');
  var cr=(window.S&&S.user&&S.user.nm)||'Utilisateur';
  DB.daHist[num].push({dt:dd+'/'+mm+'/'+now.getFullYear()+' '+hh+':'+mi,u:cr,ev:'Note',note:txt.trim()});
  toast('Note ajoutée','Événement enregistré dans l\'historique','ok');
  if(S&&S.route==='/achats/demandes-achat')render();
};

/* ── CSS NOUVELLES SECTIONS ──────────────────────────────────────────────── */
(function(){
  if(document.getElementById('da-plus-style'))return;
  var s=document.createElement('style');s.id='da-plus-style';
  s.textContent=
    /* Modèles chips */
    '.da-ech-modeles{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:10px 20px;border-bottom:1px solid var(--line)}'
    +'.da-m-chip{background:var(--bg);border:1.5px solid var(--line-2);border-radius:20px;padding:4px 14px;font-size:12.5px;cursor:pointer;color:var(--ink);transition:background .15s,border-color .15s}'
    +'.da-m-chip:hover{background:var(--accent);border-color:var(--accent);color:#fff}'
    +'.da-m-chip-act{background:var(--accent)!important;border-color:var(--accent)!important;color:#fff!important}'
    /* % wrapper */
    +'.da-ech-pct-wrap{position:relative;display:flex;align-items:center}'
    +'.da-ech-pct-sym{position:absolute;right:9px;font-size:12px;color:var(--ink-3);pointer-events:none}'
    +'.da-ech-alerte{margin:0!important}'
    /* Table échéances */
    +'.da-ech-tbl{width:100%;border-collapse:collapse}'
    +'.da-ech-tbl thead tr{background:var(--bg);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}'
    +'.da-ech-tbl thead th{padding:8px 14px;font-size:11px;font-weight:600;letter-spacing:.06em;color:var(--ink-3);text-transform:uppercase}'
    +'.da-ech-tbl tbody tr{border-bottom:1px solid var(--line)}'
    +'.da-ech-tbl tbody td{padding:7px 14px;vertical-align:middle}'
    +'.da-ech-tbl tbody tr:hover{background:var(--bg)}'
    +'.da-ech-in{border:1.5px solid var(--line-2);border-radius:6px;padding:5px 9px;font-size:13px;background:var(--bg-card);color:var(--ink);width:100%;box-sizing:border-box;min-width:100px}'
    +'.da-ech-in.r{text-align:right;min-width:90px}'
    +'.da-ech-in:focus{outline:none;border-color:var(--accent)}'
    +'.da-ech-sel{border:1.5px solid var(--line-2);border-radius:6px;padding:5px 9px;font-size:13px;background:var(--bg-card);color:var(--ink);width:100%}'
    +'.da-ech-sel:focus{outline:none;border-color:var(--accent)}'
    +'.da-ech-del{background:none;border:none;color:var(--ink-3);cursor:pointer;font-size:16px;padding:2px 6px;border-radius:4px}'
    +'.da-ech-del:hover{color:var(--danger);background:var(--danger)14}'
    +'.da-ech-st{font-size:12.5px;font-weight:500}'
    /* Pied échéancier */
    +'.da-ech-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 20px;border-top:1px solid var(--line);flex-wrap:wrap}'
    +'.da-ech-badge{display:inline-block;padding:2px 10px;border-radius:12px;font-size:12px;font-weight:600}'
    +'.da-ech-badge.ok{background:#e8f5e9;color:var(--ok);border:1px solid var(--ok)40}'
    +'.da-ech-badge.warn{background:#fff3e0;color:var(--warn);border:1px solid var(--warn)40}'
    /* KPI row */
    '.da-krow{display:flex;gap:1px;background:var(--line);border:1px solid var(--line);border-radius:8px;overflow:hidden;margin:0 0 16px}'
    +'.da-kpi{flex:1;background:var(--bg-card);padding:12px 14px;text-align:center}'
    +'.da-kv{display:block;font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}'
    +'.da-kl{display:block;font-size:11px;color:var(--ink-3);margin-top:2px;text-transform:uppercase;letter-spacing:.04em}'
    /* Timeline */
    +'.da-timeline{padding:4px 0}'
    +'.da-tl-item{display:flex;gap:12px;position:relative}'
    +'.da-tl-side{display:flex;flex-direction:column;align-items:center;width:32px;flex-shrink:0}'
    +'.da-tl-dot{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;border:3px solid;flex-shrink:0}'
    +'.da-tl-line{width:2px;flex:1;min-height:12px;background:var(--line);margin:3px 0}'
    +'.da-tl-body{flex:1;padding-bottom:16px}'
    +'.da-tl-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-height:32px}'
    +'.da-tl-ev{font-weight:600;font-size:13.5px}'
    +'.da-tl-dt{color:var(--ink-3)}'
    +'.da-tl-user{color:var(--ink-2);margin-top:2px}'
    +'.da-tl-note{margin-top:4px;font-size:13px;color:var(--ink);background:var(--bg);border-left:3px solid var(--line-2);padding:5px 10px;border-radius:0 4px 4px 0}';
  document.head.appendChild(s);
})();

/* ── BODY helpers for Echeances + Historique ── */
function htmlEchBody(){
  /* Returns htmlEcheances content without outer .card wrapper + .ch header */
  return _stripCardHeader(htmlEcheances());
}
function htmlHistBody(){
  /* Returns htmlHistorique content without outer .card wrapper + .ch header */
  return _stripCardHeader(htmlHistorique());
}
/* ── Patch htmlFiche pour injecter les 2 nouvelles sections ──────────────── */
var _daHfOrig=window.htmlFiche||null;
(function(){
  /* On remplace htmlFiche défini dans ext-achats-da.js */
  if(typeof htmlFiche==='undefined')return;
  var _orig=htmlFiche;
  window.htmlFiche=function(){
    var base=_orig();
    /* Ajoute les 2 cards après Totaux seulement en mode edit (pièce existante) */
    if(DA.mode==='edit'&&DA.cur){
      var icoEch='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>';
      var icoHist='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
      base+='<div style="height:10px"></div>'+daCardWrap('echeances','Échéances',htmlEchBody(),icoEch,true);
      base+='<div style="height:10px"></div>'+daCardWrap('historique','Historique',htmlHistBody(),icoHist,false);
    }
    return base;
  };
  /* Rendre la fonction accessible globalement */
  window._daHfPatched=true;
})();
