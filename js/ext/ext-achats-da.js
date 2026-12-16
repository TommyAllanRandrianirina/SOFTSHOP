/* ext-achats-da.js — Demandes d'achat : liste + fiche style SoftShop */
(function(){
  var daDemo=[
    {n:'DA-2026-000034',ty:'DA',tyl:"Demande d'achat",d:'12/08/2026',ech:'12/09/2026',tc:'FRN-000012',t:'SODIREX IMPORT',site:'Antananarivo',depot:'DEP-ACHAT',acheteur:'L. Andry',ref:'',cdp:'30 jours fin de mois',port:0,notes:'',ht:340000,ttc:408000,e:1,el:'Brouillon',cr:'L. Andry'},
    {n:'DA-2026-000035',ty:'DA',tyl:"Demande d'achat",d:'18/08/2026',ech:'',tc:'FRN-000007',t:'AGRI MADA SARL',site:'Sainte-Marie',depot:'DEP-VENTE',acheteur:'T. Rabe',ref:'REF-AM-2026-44',cdp:'Comptant',port:12000,notes:'Livraison urgente',ht:520000,ttc:624000,e:2,el:'Validé',cr:'T. Rabe'},
    {n:'DA-2026-000036',ty:'DA',tyl:"Demande d'achat",d:'22/08/2026',ech:'',tc:'FRN-000003',t:'PAPETERIE CENTRALE',site:'Antananarivo',depot:'DEP-ACHAT',acheteur:'M. Vola',ref:'',cdp:'',port:0,notes:'',ht:85000,ttc:102000,e:1,el:'Brouillon',cr:'M. Vola'},
    {n:'DA-2026-000037',ty:'DA',tyl:"Demande d'achat",d:'01/09/2026',ech:'01/10/2026',tc:'FRN-000012',t:'SODIREX IMPORT',site:'Antananarivo',depot:'DEP-ACHAT',acheteur:'L. Andry',ref:'SI-2026-089',cdp:'30 jours fin de mois',port:25000,notes:'Vérifier DLC',ht:1240000,ttc:1488000,e:3,el:'Partiel',cr:'L. Andry'},
    {n:'DA-2026-000038',ty:'DA',tyl:"Demande d'achat",d:'05/09/2026',ech:'',tc:'FRN-000019',t:'FARITRA ÉPICES',site:'Sainte-Marie',depot:'DEP-VENTE',acheteur:'H. Solo',ref:'',cdp:'',port:0,notes:'',ht:195000,ttc:234000,e:1,el:'Brouillon',cr:'H. Solo'},
    {n:'DA-2026-000039',ty:'DA',tyl:"Demande d'achat",d:'10/09/2026',ech:'',tc:'FRN-000007',t:'AGRI MADA SARL',site:'Antananarivo',depot:'DEP-ACHAT',acheteur:'T. Rabe',ref:'REF-AM-2026-61',cdp:'15 jours',port:8000,notes:'',ht:670000,ttc:804000,e:4,el:'Clôturé',cr:'T. Rabe'}
  ];
  if(!window.DB)window.DB={};
  if(!DB.achats)DB.achats=[];
  DB.achats=DB.achats.filter(function(d){return d.n!=='DA-2026-000034';});
  DB.achats=daDemo.concat(DB.achats);
})();
var DA={q:'',statut:'',site:'',du:'',au:'',mode:'list',cur:null,enteteSaved:false,open:{entete:true,lignes:true,totaux:false,echeances:true,historique:false},f:{frn:'',frnNm:'',date:'',valide:'',ech:'',site:'',depot:'DEP-ACHAT',acheteur:'',ref:'',cdp:'',port:0,notes:''}};
window.X=window.X||{};X.da=DA;
function DAS(){return DB.achats.filter(function(d){return d.ty==='DA';});}
function SITES_DA(){var s=[];DAS().forEach(function(d){if(d.site&&s.indexOf(d.site)<0)s.push(d.site);});return s.sort();}
function FRNS_DA(){return(DB.tiers||[]).filter(function(t){return t.ty==='F'||t.type==='F'||DB.achats.some(function(a){return a.tc===t.c;});});}
var ETAT_CFG={1:{l:'Brouillon',cls:'bg-w'},2:{l:'Validé',cls:'bg-i'},3:{l:'Partiel',cls:'bg-o'},4:{l:'Clôturé',cls:'bg-n'}};
function badgeDA(e){var c=ETAT_CFG[e]||{l:'—',cls:'bg-n'};return '<span class="bg '+c.cls+'">'+c.l+'</span>';}
function daFiltre(){
  var L=DAS();
  var q=DA.q.toLowerCase();
  if(q)L=L.filter(function(d){return d.n.toLowerCase().indexOf(q)>=0||(d.t||'').toLowerCase().indexOf(q)>=0||(d.ref||'').toLowerCase().indexOf(q)>=0;});
  if(DA.statut)L=L.filter(function(d){return String(d.e)===DA.statut;});
  if(DA.site)L=L.filter(function(d){return d.site===DA.site;});
  if(DA.du){var du=new Date(DA.du.split('/').reverse().join('-'));L=L.filter(function(d){var p=d.d.split('/');return new Date(p[2]+'-'+p[1]+'-'+p[0])>=du;});}
  if(DA.au){var au=new Date(DA.au.split('/').reverse().join('-'));L=L.filter(function(d){var p=d.d.split('/');return new Date(p[2]+'-'+p[1]+'-'+p[0])<=au;});}
  return L;
}
function daReinit(){DA.q='';DA.statut='';DA.site='';DA.du='';DA.au='';if(S&&S.route==='/achats/demandes-achat')render();}
function daSet(k,v){DA[k]=v;if(S&&S.route==='/achats/demandes-achat')render();}
window.daReinit=daReinit;window.daSet=daSet;
/* ── LISTE ── */
function htmlListe(){
  var L=daFiltre();var sites=SITES_DA();var hf=DA.q||DA.statut||DA.site||DA.du||DA.au;
  var fi='<div class="da-filtres">'
    +'<input class="da-search" type="text" placeholder="Recherche..." value="'+esc(DA.q)+'" oninput="daSet(\'q\',this.value)">'
    +'<select class="da-sel" onchange="daSet(\'statut\',this.value)">'
    +'<option value="">Tous les statuts</option>'
    +'<option value="1"'+(DA.statut==='1'?' selected':'')+'>Brouillon</option>'
    +'<option value="2"'+(DA.statut==='2'?' selected':'')+'>Validé</option>'
    +'<option value="3"'+(DA.statut==='3'?' selected':'')+'>Partiel</option>'
    +'<option value="4"'+(DA.statut==='4'?' selected':'')+'>Clôturé</option>'
    +'</select>'
    +'<select class="da-sel" onchange="daSet(\'site\',this.value)">'
    +'<option value="">Tous les sites</option>'
    +sites.map(function(s){return'<option value="'+esc(s)+'"'+(DA.site===s?' selected':'')+'>'+esc(s)+'</option>';}).join('')
    +'</select>'
    +'<label class="da-lbl">Du <input type="date" class="da-date" value="'+esc(DA.du)+'" onchange="daSet(\'du\',this.value.split(\'-\').reverse().join(\'/\'))"></label>'
    +'<label class="da-lbl">Au <input type="date" class="da-date" value="'+esc(DA.au)+'" onchange="daSet(\'au\',this.value.split(\'-\').reverse().join(\'/\'))"></label>'
    +(hf?'<button class="b b-s" onclick="daReinit()">Réinitialiser les filtres</button>':'')
    +'</div>';
  if(L.length===0){
    return fi+'<div class="da-empty">'
      +'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48" style="color:var(--ink-3)"><rect x="8" y="6" width="32" height="36" rx="3"/><path d="M16 16h16M16 22h16M16 28h10"/></svg>'
      +'<h3>Aucun résultat</h3><p>Aucune pièce ne correspond à ces filtres.</p>'
      +(hf?'<button class="b b-s" onclick="daReinit()">Réinitialiser les filtres</button>':'')
      +'</div>';
  }
  var rows=L.map(function(d){
    return '<tr>'
      +'<td class="mono" style="white-space:nowrap"><a onclick="daOuvrirFiche(\''+esc(d.n)+'\')" style="color:var(--accent);cursor:pointer">'+esc(d.n)+'</a></td>'
      +'<td>'+esc(d.d)+'</td><td>'+esc(d.t||'—')+'</td><td>'+esc(d.site||'—')+'</td><td>'+esc(d.ref||'—')+'</td>'
      +'<td class="n">'+F(d.ht)+'</td><td class="n">'+F(d.ttc)+'</td>'
      +'<td>'+badgeDA(d.e)+'</td><td>'+esc(d.cr||'—')+'</td>'
      +'<td class="act">'
      +(d.e===1?'<button class="ra" title="Modifier" onclick="daOuvrirFiche(\''+esc(d.n)+'\')">✎</button>':'')
      +(d.e===1?'<button class="ra" title="Valider" onclick="daValider(\''+esc(d.n)+'\')">✔</button>':'')
      +'</td></tr>';
  }).join('');
  return fi+'<div style="overflow:auto"><table><thead><tr>'
    +'<th>N° Pièce</th><th>Date</th><th>Fournisseur</th><th>Site</th><th>Réf. fourn.</th>'
    +'<th class="r">Total HT</th><th class="r">Total TTC</th><th>Statut</th><th>Créé par</th><th></th>'
    +'</tr></thead><tbody>'+rows+'</tbody></table></div>'
    +'<div class="da-foot mini">'+L.length+' pièce'+(L.length>1?'s':'')+'</div>';
}
window.daOuvrirFiche=function(num){
  var d=DAS().find(function(x){return x.n===num;});if(!d)return;
  DA.cur=d;DA.f={frn:d.tc||'',frnNm:d.t||'',date:d.d||'',valide:d.valide||'',ech:d.ech||'',site:d.site||'',depot:d.depot||'DEP-ACHAT',acheteur:d.acheteur||d.cr||'',ref:d.ref||'',cdp:d.cdp||'',port:d.port||0,notes:d.notes||''};
  DA.enteteSaved=(d.e!==1)||Boolean(d.tc);DA.mode='edit';render();
};
window.daValider=function(num){
  var d=DAS().find(function(x){return x.n===num;});if(!d)return;
  d.e=2;d.el='Validé';toast('Validé','Demande '+num+' validée avec succès','ok');
  if(S&&S.route==='/achats/demandes-achat')render();
};
window.daNouveau=function(){
  DA.cur=null;var t=DATE_SYS.date();
  var dd=String(t.getDate()).padStart(2,'0'),mm=String(t.getMonth()+1).padStart(2,'0'),yyyy=t.getFullYear();
  var sd=(window.S&&S.site)||'Antananarivo';
  var cr=(window.S&&S.user&&S.user.nm)||'';
  DA.f={frn:'',frnNm:'',date:dd+'/'+mm+'/'+yyyy,valide:'',ech:'',site:sd,depot:'DEP-ACHAT',acheteur:cr,ref:'',cdp:'',port:0,notes:''};
  DA.enteteSaved=false;DA.mode='new';render();
};
window.daRetourListe=function(){DA.mode='list';DA.cur=null;render();};
/* ── EN-TÊTE ── */
function htmlEntete(){
  var d=DA.cur,f=DA.f,frns=FRNS_DA(),ro=DA.enteteSaved&&DA.mode==='edit';
  /* Dépôts */
  var DEPOTS=['DEP-ACHAT','DEP-VENTE','DEP-PROD','DEP-TRANSIT'];
  var depOpts=DEPOTS.map(function(dp){return'<option value="'+dp+'"'+(f.depot===dp?' selected':'')+'>'+dp+'</option>';}).join('');
  /* Acheteurs */
  /* Acheteurs actifs du référentiel (Paramétrage › Collaborateurs, type Acheteur) ; une valeur ancienne hors référentiel reste proposée */
  var ACHETEURS=window.collabNoms?collabNoms(['Acheteur']):[];
  if(f.acheteur&&ACHETEURS.indexOf(f.acheteur)<0)ACHETEURS=[f.acheteur].concat(ACHETEURS);
  var achOpts=ACHETEURS.map(function(a){return'<option value="'+esc(a)+'"'+(f.acheteur===a?' selected':'')+'>'+esc(a)+'</option>';}).join('');
  var fo='<option value="">Rechercher un fournisseur...</option>'
    +frns.map(function(t){return'<option value="'+esc(t.c)+'"'+(f.frn===t.c?' selected':'')+'>'+esc(t.nm||t.d||t.c)+'</option>';}).join('');
  return '<div class="card">'
    +'<div class="ch"><h3>En-tête</h3>'
    +'<span class="mini" style="color:var(--ink-2)">Fournisseur, dates et conditions. Les lignes s\'ajoutent une fois l\'en-tête enregistré.</span>'
    +(!DA.enteteSaved?'<button class="b b-p" onclick="daCreerPiece()">Créer la pièce</button>':'')
    +'</div>'
    /* Ligne 1 : N° pièce · Date du document · Date d'échéance */
    +'<div class="frow fr3">'
    +'<div class="f"><label>N° de pièce</label>'
    +'<input value="'+(DA.mode==='new'?'(généré à la création)':esc(d&&d.n||''))+'" readonly style="background:var(--bg);color:var(--ink-3)">'
    +'</div>'
    +'<div class="f"><label>Date du document <span class="req">*</span></label>'
    +'<input type="text" value="'+esc(f.date)+'" placeholder="JJ/MM/AAAA"'+(ro?' readonly':' oninput="daF(\'date\',this.value)"')+'>'
    +'</div>'
    +'<div class="f"><label>Date d\'échéance</label>'
    +'<input type="text" value="'+esc(f.ech)+'" placeholder="JJ/MM/AAAA"'+(ro?' readonly':' oninput="daF(\'ech\',this.value)"')+'>'
    +'</div></div>'
    /* Ligne 2 : Fournisseur · Référence externe */
    +'<div class="frow fr2">'
    +'<div class="f"><label>Fournisseur <span class="req">*</span></label>'
    +(ro?'<input value="'+esc(f.frnNm||f.frn)+'" readonly>':'<select onchange="daF(\'frn\',this.value,this.options[this.selectedIndex].text)">'+fo+'</select>')
    +'</div>'
    +'<div class="f"><label>Référence externe</label>'
    +'<input type="text" value="'+esc(f.ref)+'" placeholder="N° de pièce fournisseur"'+(ro?' readonly':' oninput="daF(\'ref\',this.value)"')+'>'
    +'</div></div>'
    /* Ligne 3 : Site · Dépôt · Acheteur */
    +'<div class="frow fr3">'
    +'<div class="f"><label>Site <span class="req">*</span></label>'
    +'<input value="'+esc(f.site)+'" readonly><span class="hint">Site de la barre de contexte</span>'
    +'</div>'
    +'<div class="f"><label>Dépôt</label>'
    +(ro?'<input value="'+esc(f.depot)+'" readonly>':'<select onchange="daF(\'depot\',this.value)">'+depOpts+'</select>')
    +'</div>'
    +'<div class="f"><label>Acheteur</label>'
    +(ro?'<input value="'+esc(f.acheteur)+'" readonly>':'<select onchange="daF(\'acheteur\',this.value)"><option value="">Sélectionner...</option>'+achOpts+'</select>')
    +'</div></div>'
    /* Ligne 4 : CDP · Frais de port */
    +'<div class="frow fr2">'
    +'<div class="f"><label>Conditions de paiement</label>'
    +'<input type="text" value="'+esc(f.cdp)+'" placeholder="Ex. 30 jours fin de mois"'+(ro?' readonly':' oninput="daF(\'cdp\',this.value)"')+'>'
    +'</div>'
    +'<div class="f"><label>Frais de port</label>'
    +'<input type="number" value="'+esc(f.port)+'" min="0"'+(ro?' readonly':' oninput="daF(\'port\',+this.value)"')+'>'
    +'<span class="hint">Ajoutés au net à payer</span>'
    +'</div></div>'
    /* Ligne 5 : Notes */
    +'<div class="f"><label>Notes</label>'
    +'<textarea rows="2" placeholder="Remarques internes..."'+(ro?' readonly':' oninput="daF(\'notes\',this.value)"')+'>'+esc(f.notes)+'</textarea>'
    +'</div></div>';
}
window.daF=function(k,v,label){DA.f[k]=v;if(k==='frn'&&label){DA.f.frnNm=label.indexOf('Rechercher')>=0?'':label;}};
window.daCreerPiece=function(){
  var f=DA.f;
  if(!f.frn){toast('Champ requis','Veuillez sélectionner un fournisseur','warn');return;}
  if(!f.date){toast('Champ requis','La date de pièce est obligatoire','warn');return;}
  if(VALIDITE.refus(f.date))return;   /* antidatage : Paramétrage › Validité */
  if(DA.mode==='new'){
    var ex=DAS().map(function(d){return parseInt((d.n.split('-')[3])||'0');}).filter(function(n){return!isNaN(n);});
    var nx=(ex.length?Math.max.apply(null,ex):38)+1;
    var num='DA-2026-'+String(nx).padStart(6,'0');
    var nd={n:num,ty:'DA',tyl:"Demande d'achat",d:f.date,valide:f.valide,ech:f.ech,tc:f.frn,t:f.frnNm,
      site:f.site,depot:f.depot,acheteur:f.acheteur,ref:f.ref,cdp:f.cdp,port:+f.port||0,notes:f.notes,ht:0,ttc:0,e:1,el:'Brouillon',
      cr:(window.S&&S.user&&S.user.nm)||'Utilisateur'};
    DB.achats.unshift(nd);DA.cur=nd;DA.mode='edit';DA.enteteSaved=true;
    toast('Pièce créée',num+' enregistrée en brouillon','ok');
  } else {
    Object.assign(DA.cur,{tc:f.frn,t:f.frnNm,d:f.date,valide:f.valide,ech:f.ech,site:f.site,depot:f.depot,acheteur:f.acheteur,ref:f.ref,cdp:f.cdp,port:+f.port||0,notes:f.notes});
    DA.enteteSaved=true;toast('En-tête enregistré','Les lignes sont maintenant disponibles','ok');
  }
  render();
};
/* ── LIGNES ── */
function htmlLignes(){
  var lk=!DA.enteteSaved;
  return '<div class="card">'
    +'<div class="ch"><h3>Lignes</h3>'
    +'<span class="mini" style="color:var(--ink-2)">Le prix d\'achat est proposé automatiquement ; il reste modifiable ligne à ligne.</span>'
    +'</div>'
    +(lk?'<div class="note note-i" style="margin:0 0 16px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg><div>Enregistrez l\'en-tête pour commencer à saisir les lignes.</div></div>'
      :'<div class="note note-i" style="margin:0 0 16px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg><div>Aucune ligne pour l\'instant. Ajoutez vos articles ci-dessous.</div></div>')
    +'<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">'
    +(lk?'<button class="b b-s" disabled>+ Ajouter une ligne</button><button class="b b-p" disabled>Enregistrer les lignes</button>'
      :'<button class="b b-s" onclick="toast(\'Lignes\',\'Fonctionnalité disponible dans la version complète\')">+ Ajouter une ligne</button>'
       +'<button class="b b-p" onclick="toast(\'Lignes sauvegardées\',\'0 ligne enregistrée\',\'ok\')">Enregistrer les lignes</button>')
    +'</div></div>';
}
/* ── TOTAUX ── */
function htmlTotaux(){
  var port=+(DA.f.port)||0;
  return '<div class="card pad0"><div class="ch"><h3>Totaux</h3></div>'
    +'<div style="overflow:auto"><table class="da-totaux">'
    +'<thead><tr><th>BRUT HT</th><th>REMISE</th><th>TOTAL HT</th><th>TVA</th><th>TOTAL TTC</th><th>NET À PAYER</th></tr></thead>'
    +'<tbody><tr><td class="n">0</td><td class="n">-0</td><td class="n">0</td><td class="n">0</td><td class="n">0</td>'
    +'<td class="n da-net">'+F(port)+'</td></tr></tbody>'
    +'</table></div></div>';
}
/* ── FICHE ── */
function htmlFiche(){
  var isN=DA.mode==='new';
  var so=isN?'Pièce en brouillon — renseignez l\'en-tête pour débloquer les lignes'
            :(DA.cur?('Brouillon · '+esc(DA.cur.t||'')+' · '+esc(DA.cur.d)):'');
  /* icons */
  var icoEntete='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M3 11h18M3 16h10"/></svg>';
  var icoLignes='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2"/></svg>';
  var icoTotaux='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>';
  return '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px">'
    +'<div><h1 style="margin:0 0 4px;font-size:20px">Demande d\'achat</h1>'
    +'<p class="mini" style="margin:0;color:var(--ink-2)">'+esc(so)+'</p></div>'
    +'<button class="b b-s" onclick="daRetourListe()">← Retour à la liste</button>'
    +'</div>'
    +(DA.mode==='edit'?daNavPills():'')
    +'<div style="height:12px"></div>'
    +daCardWrap('entete','En-tête',htmlEnteteBody(),icoEntete,true)
    +'<div style="height:10px"></div>'
    +daCardWrap('lignes','Lignes',htmlLignesBody(),icoLignes,true)
    +'<div style="height:10px"></div>'
    +daCardWrap('totaux','Totaux',htmlTotauxBody(),icoTotaux,false);
}
/* ── BODY HELPERS for collapsible cards ── */
function _stripCardHeader(html){
  /* Remove outer <div class="card..."> wrapper */
  var s=html.replace(/^<div class="card[^"]*">/,'');
  /* remove trailing </div> (card close) */
  s=s.replace(/<\/div>\s*$/,'');
  /* remove <div class="ch">...</div> — walk to find balanced closing tag */
  var chStart=s.indexOf('<div class="ch">');
  if(chStart<0)chStart=s.indexOf('<div class="ch" ');
  if(chStart>=0){
    var depth=0,i=chStart,len=s.length;
    while(i<len){
      if(s.substr(i,4)==='<div'){depth++;}
      else if(s.substr(i,6)==='</div>'){depth--;if(depth===0){s=s.slice(0,chStart)+s.slice(i+6);break;}}
      i++;
    }
  }
  return s;
}
function htmlEnteteBody(){return _stripCardHeader(htmlEntete());}
function htmlLignesBody(){return _stripCardHeader(htmlLignes());}
function htmlTotauxBody(){return _stripCardHeader(htmlTotaux());}
/* ── TOGGLE SECTIONS ── */
window.daToggle=function(sec){DA.open[sec]=!DA.open[sec];if(S&&S.route==='/achats/demandes-achat')render();};
function daCardWrap(id,title,content,icon,defaultOpen){
  var open=DA.open.hasOwnProperty(id)?DA.open[id]:defaultOpen!==false;
  var chevron=open
    ?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="16" height="16"><path d="M18 15l-6-6-6 6"/></svg>'
    :'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="16" height="16"><path d="M6 9l6 6 6-6"/></svg>';
  return '<div class="card pad0 da-coll-card" id="da-sec-'+id+'">'
    +'<div class="ch da-coll-ch" onclick="daToggle(\''+id+'\')" style="cursor:pointer;user-select:none;display:flex;align-items:center;justify-content:space-between;padding:12px 16px">'
    +'<div style="display:flex;align-items:center;gap:8px">'
    +(icon?'<span style="color:var(--ink-2)">'+icon+'</span>':'')
    +'<h3 style="margin:0;font-size:14.5px">'+title+'</h3>'
    +'</div>'
    +'<span class="da-chev" style="color:var(--ink-3);transition:transform .2s">'+chevron+'</span>'
    +'</div>'
    +'<div class="da-coll-body" style="display:'+(open?'block':'none')+'">'
    +content
    +'</div>'
    +'</div>';
}
window.daToggleAll=function(open){
  ['entete','lignes','totaux','echeances','historique'].forEach(function(k){DA.open[k]=open;});
  if(S&&S.route==='/achats/demandes-achat')render();
};
function daNavPills(){
  var secs=[
    {id:'entete',   lbl:'En-tête'},
    {id:'lignes',   lbl:'Lignes'},
    {id:'totaux',   lbl:'Totaux'},
    {id:'echeances',lbl:'Échéances'},
    {id:'historique',lbl:'Historique'}
  ];
  return '<div class="da-nav-pills">'
    +secs.map(function(s){
      var act=DA.open[s.id]===true;
      var onclick='onclick="if(!DA.open[\''+s.id+'\']){daToggle(\''+s.id+'\');}event.preventDefault();var el=document.getElementById(\'da-sec-'+s.id+'\');if(el)el.scrollIntoView({behavior:\'smooth\',block:\'start\'});"';
      return '<a class="da-nav-pill'+(act?' da-nav-pill-act':'')+'" href="#da-sec-'+s.id+'" '+onclick+'>'+s.lbl+'</a>';
    }).join('')
    +'<span style="flex:1"></span>'
    +'<button class="b b-s" onclick="daToggleAll(true)" style="font-size:11px;padding:3px 8px">⊞ Tout déplier</button>'
    +'<button class="b b-s" onclick="daToggleAll(false)" style="font-size:11px;padding:3px 8px">⊟ Tout replier</button>'
    +'</div>';
}

/* ── CSS ── */
(function(){
  if(document.getElementById('da-style'))return;
  var s=document.createElement('style');s.id='da-style';
  s.textContent='.da-filtres{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:18px}'
    +'.da-search{padding:6px 10px;border:1px solid var(--line);border-radius:6px;font-size:13.5px;background:var(--bg-card);color:var(--ink);min-width:200px}'
    +'.da-sel{padding:6px 10px;border:1px solid var(--line);border-radius:6px;font-size:13.5px;background:var(--bg-card);color:var(--ink)}'
    +'.da-date{padding:5px 8px;border:1px solid var(--line);border-radius:6px;font-size:13px;background:var(--bg-card);color:var(--ink)}'
    +'.da-lbl{font-size:13px;color:var(--ink-2);display:flex;align-items:center;gap:5px}'
    +'.da-empty{text-align:center;padding:60px 20px;color:var(--ink-2)}'
    +'.da-empty h3{margin:12px 0 6px;color:var(--ink)}.da-empty p{margin:0 0 16px;font-size:14px}'
    +'.da-foot{padding:8px 4px;color:var(--ink-3);text-align:right}'
    +'.da-totaux{width:100%;border-collapse:collapse}'
    +'.da-totaux thead tr{background:#1e3a5f;color:#fff}'
    +'.da-totaux thead th{padding:10px 14px;text-align:right;font-size:12px;letter-spacing:.04em;font-weight:600;white-space:nowrap}'
    +'.da-totaux tbody td{padding:10px 14px;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}'
    +'.da-net{font-weight:700;color:var(--accent)}'
    +'@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .da-totaux thead tr{background:#2a4a7f}}'
    +':root[data-theme="dark"] .da-totaux thead tr{background:#2a4a7f}';

    /* ── Collapsible cards ── */
    +'.da-coll-card{margin-bottom:0}'
    +'.da-coll-ch{border-bottom:1px solid var(--line);padding:10px 16px !important;min-height:44px}'
    +'.da-coll-ch:hover{background:var(--bg-hover, rgba(0,0,0,.03))}'
    +'.da-coll-ch h3{font-size:14px;font-weight:600}'
    +'.da-coll-body{padding:0}'
    +'.da-coll-body>*{padding:0}'
    /* ── Nav pills ── */
    +'.da-nav-pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;align-items:center}'
    +'.da-nav-pill{padding:4px 12px;border-radius:20px;font-size:12.5px;border:1px solid var(--line);color:var(--ink-2);text-decoration:none;background:var(--bg-card);transition:all .15s}'
    +'.da-nav-pill:hover{background:rgba(37,99,235,.07);color:#2563eb;border-color:#93c5fd}'
    +'.da-nav-pill-act{background:rgba(37,99,235,.1);border-color:#93c5fd;color:#2563eb;font-weight:500}'
  document.head.appendChild(s);
})();
/* ── SCREEN ── */
xscr('/achats/demandes-achat',"Demandes d'achat",['Achats',"Demandes d'achat"],'DOCUMENTS_ACHAT_GESTION',
  function(){
    if(DA.mode==='new'||DA.mode==='edit')return htmlFiche();
    return '<div class="pg-hd"><div>'
      +'<h1>Achats <span class="bg bg-i" style="font-size:14px;vertical-align:middle;padding:2px 8px;margin-left:6px">'+DAS().length+'</span></h1>'
      +'<p class="mini" style="color:var(--ink-2);margin:4px 0 0">Demandes, commandes, réceptions, factures et retours fournisseurs</p>'
      +'</div><button class="b b-p" onclick="daNouveau()">+ Nouveau Demande d\'achat</button></div>'
      +htmlListe();
  },
  {
    sub:function(){return DA.mode==='list'?DAS().length+' pièce'+(DAS().length>1?'s':''):'Nouvelle pièce';},
    acts:function(){return DA.mode==='list'?'':'<button class="b b-s" onclick="daRetourListe()">← Liste</button>';}
  }
);
