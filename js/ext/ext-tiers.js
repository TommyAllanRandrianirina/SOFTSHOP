/* ══════════════════════════════════════════════════════════════════
   TIERS — CLIENTS ET FOURNISSEURS LIÉS À SOFTCOMPTA
   • Shop lié à SoftCompta : les clients et fournisseurs sont repris de SoftCompta ;
     ceux créés dans le Shop y sont envoyés (formulaire « Ajouter un tiers » de SoftCompta).
   • Shop autonome : les tiers restent dans le Shop et sont rapprochés (code, NIF, nom)
     à la liaison, sans doublon.
   Les attributs propres au Shop (catégorie tarifaire, langue, plafond, GPS, points)
   restent gérés dans le Shop. Données fictives.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const ok = (t,d) => toast(t,d||'','ok');
const lien = () => !!(X.cmp&&X.cmp.lien);
const norm = s => String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const opt = (o,v) => o.map(x=>{const a=Array.isArray(x);return '<option value="'+esc(a?x[0]:x)+'"'+(String(a?x[0]:x)===String(v)?' selected':'')+'>'+esc(a?x[1]:x)+'</option>';}).join('');
const MODS=['Comptant','15 jours','30 jours','30 jours fin de mois','45 jours'], SITES=['Magasin Analakely','Dépôt Ivato','Siège'];
const allT = () => DB.tiers.concat((X.clPlus||[]).filter(c=>!DB.tiers.some(t=>t.c===c.c)));

/* ── Fiche SoftCompta de chaque tiers (champs du formulaire « Ajouter un tiers ») ── */
const TX = X.tx = {};
const dflt = t => ({type:t.t==='C'?'Client':'Fournisseur',coll:t.t==='C'?'411000':'401000',adresse:'',region:'',pays:'Madagascar',nif:'',stat:'',rcs:'',banque:'',codeBanque:'',agence:'',numCompte:'',cle:'',swift:'',adrBanque:'',paysBanque:'',modalite:'',site:'',actif:true,src:'Shop',sync:'attente',used:!t.cree});
const ex = t => TX[t.c]||(TX[t.c]=dflt(t));
Object.assign(ex(DB.tiers[0]),{nif:'4001234567',stat:'47111 11 2015 0 10234',adresse:'Lot IVA 12 Analakely',region:'Analamanga',modalite:'30 jours'});
Object.assign(ex(DB.tiers[4]),{nif:'3000456789',adresse:'Zone industrielle Dakar',pays:'Sénégal',banque:'BOA Madagascar',codeBanque:'00005',agence:'00012',numCompte:'01234567890',cle:'45',swift:'AFRIMGMGXXX',modalite:'30 jours fin de mois'});
Object.assign(ex(DB.tiers[0]),{forme:'SARL',commercial:'Boutique Tana',email:'contact@boutiquetana.mg',tel2:'020 22 456 78',aux:'CLITANA',grille:'Demi-gros',remise:5,delai:30,mode:'Virement bancaire',contacts:[{nom:'Hanta Rakoto',fonction:'Gérante',tel:'034 12 345 67',email:'hanta@boutiquetana.mg',principal:true},{nom:'Tojo Andry',fonction:'Comptable',tel:'034 12 345 68',email:'',principal:false}],cre:'T. Randria'});
Object.assign(ex(DB.tiers[1]),{forme:'Entreprise individuelle',commercial:'Épicerie Mahamasina',email:'mahamasina@epicerie.mg',aux:'CLIMAHA',grille:'Gros',remise:3,delai:15,mode:'Chèque',contacts:[{nom:'Naina Rasoa',fonction:'Responsable achats',tel:'032 45 678 90',email:'',principal:true}],cre:'T. Randria'});
Object.assign(ex(DB.tiers[2]),{grille:'Détail',remise:0,delai:0,mode:'Espèces'});
Object.assign(ex(DB.tiers[4]),{forme:'SA',commercial:'GMD',email:'commandes@grandsmoulins.sn',web:'www.grandsmoulins.sn',aux:'FRN0021',remise:2,delai:45,mode:'Virement bancaire',contacts:[{nom:'Moussa Diop',fonction:'Responsable export',tel:'+221 77 123 45 67',email:'m.diop@grandsmoulins.sn',principal:true}],cre:'N. Rabe'});
Object.assign(ex(DB.tiers[5]),{forme:'SARL',email:'ventes@huileriesoa.mg',aux:'FRN0045',remise:0,delai:30,mode:'Mobile Money',cre:'N. Rabe'});
const SC = [
  {c:'CLI-000142',n:'BOUTIQUE TANA CENTRE',type:'Client',nif:'4001234567',tel:'034 12 345 67',coll:'411000',adresse:'Lot IVA 12 Analakely',region:'Analamanga',modalite:'30 jours'},
  {c:'CLI-000450',n:'RAKOTO ANDRY',type:'Client',nif:'4009876543',tel:'034 70 123 45',coll:'411000',adresse:'Ambohipo',region:'Analamanga',modalite:'Comptant'},
  {c:'FRN-000021',n:'GRANDS MOULINS DAKAR',type:'Fournisseur',nif:'3000456789',tel:'020 22 333 44',coll:'401000',adresse:'Zone industrielle Dakar',region:'Dakar',modalite:'30 jours fin de mois'},
  {c:'FRN-000060',n:'JIRAMA',type:'Fournisseur',nif:'3001112223',tel:'020 22 200 00',coll:'401000',adresse:'Antananarivo',region:'Analamanga',modalite:'Comptant'},
  {c:'FRN-000061',n:'TELMA MADAGASCAR',type:'Fournisseur',nif:'3004445556',tel:'020 22 300 00',coll:'401000',adresse:'Antananarivo',region:'Analamanga',modalite:'30 jours'}];

/* ── Liaison : reprise de SoftCompta et envoi des tiers du Shop ── */
function reprise(silencieux){
  let rap=0, env=0, imp=0;
  allT().forEach(t=>{ const e=ex(t); if(e.sync==='ok') return;
    const m=SC.find(s=>s.c===t.c||(s.nif&&s.nif===e.nif)||norm(s.n)===norm(t.n));
    if(m){ ['nif','adresse','region','modalite','coll'].forEach(k=>{ if(!e[k]) e[k]=m[k]; }); rap++; } else env++;
    e.src='SoftCompta'; e.sync='ok'; });
  SC.forEach(s=>{ if(allT().some(t=>t.c===s.c||norm(t.n)===norm(s.n))) return;
    DB.tiers.push({c:s.c,n:s.n,t:s.type==='Client'?'C':'F',tel:s.tel,enc:0,pl:null,r30:0,r60:0,r90:0,rp:0});
    TX[s.c]=Object.assign(dflt({c:s.c,t:s.type==='Client'?'C':'F',cree:1}),{nif:s.nif,adresse:s.adresse,region:s.region,modalite:s.modalite,coll:s.coll,src:'SoftCompta',sync:'ok'}); imp++; });
  if(!silencieux||rap+env+imp) ok('Tiers repris de SoftCompta',rap+' rapproché(s) · '+env+' envoyé(s) à SoftCompta · '+imp+' importé(s) · aucun doublon créé');
}
const oLien=W.cmpLien, oSync=W.cmpSync;
if(oLien) W.cmpLien=v=>{ oLien(v); if(v) reprise(); };
if(oSync) W.cmpSync=()=>{ oSync(); reprise(true); };

/* Client créé depuis la caisse ou une vente (création rapide) */
if(typeof W.creerClient==='function'){ const o=W.creerClient;
  W.creerClient=function(){ const n=DB.tiers.length; o.apply(this,arguments);
    if(DB.tiers.length>n){ const t=DB.tiers[DB.tiers.length-1], e=ex(t); e.src=lien()?'SoftCompta':'Shop'; e.sync=lien()?'ok':'attente'; e.used=false;
      if(lien()) ok('Client transmis à SoftCompta',t.c+' · compte collectif '+e.coll); } }; }

/* ── Formulaire « Ajouter / Modifier un tiers » (fiche tiers de l'application réelle + SoftCompta) ── */
const TF = X.txf = {};
/* GRILLES calculé dynamiquement depuis X.grillesDef (défini dans ext-ventes.js) */
function grilleDyn(){ return (X.grillesDef||[]).filter(function(g){ return g.etat!=='INACTIF'&&!g.parDefaut; }).map(function(g){ return g.libelle; }); }
const GRILLES_STATIC = ['Détail','Demi-gros','Gros'];
const GRILLES = new Proxy({},{get:function(o,k){ var d=grilleDyn(); return k==='length'?d.length:typeof k==='string'&&!isNaN(k)?d[+k]:d[k]; },has:function(o,k){ return k in grilleDyn(); }});
const MODES_REG = ['Espèces','Virement bancaire','Chèque','Mobile Money','Carte bancaire (TPE)'];
const AUJ = DATE_SYS.fr;
const jdn = d => { const p=String(d).split('/').map(Number); return Math.round(Date.UTC(p[2],p[1]-1,p[0])/864e5); };
const user = () => (ROLES[S.role]||{}).u||'Utilisateur';
const delaiDe = e => e.delai!=null?e.delai:(parseInt(String(e.modalite||'').replace(/\D/g,''),10)||0);
const modalTxt = n => n<=0?'Comptant':n+' jours';
const reEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const contactVide = p => ({nom:'',fonction:'',tel:'',email:'',principal:!!p});
const prochain = type => { const p=type==='Client'?'CLI-':'FRN-', m=Math.max(0,...allT().concat(SC).filter(t=>t.c.startsWith(p)).map(t=>+t.c.slice(4)||0)); return p+String(m+1).padStart(6,'0'); };
const collectifs = type => { const pf=type==='Client'?'411':'401'; return (X.pc?X.pc.rows:[]).filter(r=>r.niv===4&&r.actif&&r.code.startsWith(pf)); };
X.txRef = {modes:MODES_REG, grilles:grilleDyn, collectifs:collectifs};   /* repris par l'import Excel (ext-docs-import.js) */
/* Compte auxiliaire des tiers : repris par les informations générales des pièces (ext-doc-lieux.js) */
W.auxTiers = c => { const t=c && allT().find(x=>x.c===c); return t ? (ex(t).aux||'') : ''; };
W.auxListe = t => allT().filter(x=>!t || x.t===t).map(x=>[ex(x).aux||'', x.c+' · '+x.n]).filter(x=>x[0]);
W.txOpen=(type,code)=>{ const t=code?allT().find(x=>x.c===code):null, e=t?ex(t):null;
  X.txedit=code||null;
  Object.keys(TF).forEach(k=>delete TF[k]);
  const neuf={forme:'',commercial:'',tel2:'',email:'',web:'',grille:'',catCpt:'',remise:'0',delai:'0',credit:'0',mode:'',commentaire:'',contacts:[],cre:'',maj:''};
  Object.assign(TF, t?Object.assign({},neuf,dflt(t),e,{code:t.c,nom:t.n,tel:t.tel||'',cat:t.cat||'Détail',pl:t.pl==null?'':t.pl,lang:(X.langCl||{})[t.c]||'FR',t:t.t,err:'',
      grille:e.grille!=null?e.grille:(t.cat||''),remise:String(e.remise||0),delai:String(delaiDe(e)),credit:String(t.t==='C'?(t.pl||0):(e.credit||0)),mode:e.mode||'',contacts:(e.contacts||[]).map(c=>Object.assign({},c))})
    :Object.assign(dflt({t:type==='Client'?'C':'F',cree:1}),neuf,{code:prochain(type),nom:'',tel:'',cat:'Détail',pl:'',lang:'FR',t:type==='Client'?'C':'F',err:'',coll:'',used:false}));
  modal('tx-form'); };
W.txSet=(k,v)=>{ TF[k]=v; TF.err=''; };
W.txCtAdd=()=>{ TF.contacts.push(contactVide(!TF.contacts.length)); TF.err=''; renderOverlay(); };
W.txCtDel=i=>{ const was=TF.contacts[i].principal; TF.contacts.splice(i,1); if(was&&TF.contacts.length) TF.contacts[0].principal=true; TF.err=''; renderOverlay(); };
W.txCtSet=(i,k,v)=>{ TF.contacts[i][k]=v; TF.err=''; };
W.txCtPrim=(i,on)=>{ if(on) TF.contacts.forEach((c,k)=>{ c.principal=k===i; }); else TF.contacts[i].principal=false; if(TF.contacts.length&&!TF.contacts.some(c=>c.principal)) TF.contacts[0].principal=true; renderOverlay(); };
const titre = t => '<h3 style="margin:18px 0 8px;font-size:14px;font-weight:700;color:var(--accent);border-bottom:1px solid var(--line);padding-bottom:4px">'+t+'</h3>';
const bloc = (t,h) => titre(t)+'<div class="frow fr2">'+h+'</div>';
const tf = (k,l,o) => { o=o||{}; return '<div class="f"><label>'+l+(o.req?' <span class="req">*</span>':'')+'</label><input'+(o.mono?' class="mono"':o.num?' class="num"':'')+(o.dis?' disabled':'')+' maxlength="'+(o.max||100)+'" value="'+esc(TF[k]==null?'':TF[k])+'" onchange="txSet(\''+k+'\',this.value)">'+(o.hint?'<span class="hint">'+o.hint+'</span>':'')+'</div>'; };
const ts = (k,l,opts,o) => { o=o||{}; return '<div class="f"><label>'+l+(o.req?' <span class="req">*</span>':'')+'</label><select'+(o.dis?' disabled':'')+' onchange="txSet(\''+k+'\',this.value)">'+opt(opts,TF[k])+'</select>'+(o.hint?'<span class="hint">'+o.hint+'</span>':'')+'</div>'; };
const contactsHtml = () => titre('Contacts')+TF.contacts.map((c,i)=>'<div class="card" style="padding:12px;margin-bottom:8px"><div class="frow fr2">'
  +'<div class="f"><label>Nom complet <span class="req">*</span></label><input maxlength="150" value="'+esc(c.nom)+'" onchange="txCtSet('+i+',\'nom\',this.value)"></div>'
  +'<div class="f"><label>Fonction</label><input maxlength="100" value="'+esc(c.fonction)+'" onchange="txCtSet('+i+',\'fonction\',this.value)"></div>'
  +'<div class="f"><label>Téléphone</label><input maxlength="30" value="'+esc(c.tel)+'" onchange="txCtSet('+i+',\'tel\',this.value)"></div>'
  +'<div class="f"><label>E-mail</label><input maxlength="150" value="'+esc(c.email)+'" onchange="txCtSet('+i+',\'email\',this.value)"></div></div>'
  +'<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px"><label class="perm"><input type="checkbox"'+(c.principal?' checked':'')+' onchange="txCtPrim('+i+',this.checked)"> <span>Contact principal</span></label>'
  +'<button class="b b-s b-sm" onclick="txCtDel('+i+')">Retirer le contact</button></div></div>').join('')
  +'<button class="b b-s" style="width:100%;justify-content:center" onclick="txCtAdd()">＋ Ajouter un contact</button>';
xmodal('tx-form',()=>{ const ed=!!X.txedit, cli=TF.t==='C', lock=ed&&TF.used, L=collectifs(cli?'Client':'Fournisseur');
  return {s:'l',t:(ed?'Modifier le tiers':'Ajouter un tiers')+' — '+(cli?'Client':'Fournisseur'),b:
    '<div class="note '+(lien()?'note-i':'note-w')+'" style="margin-bottom:10px"><div>'+(lien()
      ?'<b>Shop lié à SoftCompta</b> : ce tiers est enregistré dans SoftCompta (code, raison sociale, compte collectif, coordonnées et informations bancaires). Les informations propres au Shop restent dans le Shop.'
      :'<b>Shop autonome</b> : le tiers est créé dans le Shop. Il sera envoyé à SoftCompta à la liaison (rapprochement par code, NIF ou nom, sans doublon).')+'</div></div>'
    +(lock?'<div class="note note-w" style="margin-bottom:10px"><div>🔒 <b>Tiers déjà utilisé</b> : le code, le sous-type et le compte collectif sont verrouillés.</div></div>':'')
    +bloc('Identité',
      tf('code','Code',{req:1,mono:1,dis:ed,max:20,hint:ed?'Le code n\'est pas modifiable après création.':(lien()?'Numéro attribué selon la numérotation SoftCompta.':'Lettres, chiffres, point, tiret ou barre oblique. Maximum 20 caractères.')})
      +tf('nom','Raison sociale',{req:1,max:200})
      +tf('forme','Forme juridique',{max:50,hint:'Ex. SARL, SA, entreprise individuelle.'})
      +tf('commercial','Nom commercial',{max:200})
      +ts('type','Sous-type',[cli?'Client':'Fournisseur'],{req:1,dis:true}))
    +bloc('Adresse et coordonnées',tf('adresse','Adresse',{max:255})+tf('region','Région')+tf('pays','Pays')+tf('tel','Téléphone',{max:30})+tf('tel2','Téléphone 2',{max:30})+tf('email','E-mail',{max:150})+tf('web','Site web',{max:200}))
    +bloc('Informations légales',tf('nif','NIF',{max:50})+tf('stat','STAT',{max:50})+tf('rcs','RCS',{max:50}))
    +contactsHtml()
    +bloc('Conditions commerciales',
      (cli?ts('grille','Grille tarifaire',[['','Prix de base (aucune grille)']].concat(GRILLES),{hint:'Détermine le prix servi à ce client. Sans grille, c\'est le prix de base.'}):'')
      +(cli?ts('catCpt','Catégorie comptable',[['','Non renseignée']].concat((typeof CAT_COMPTABLES!=='undefined'?CAT_COMPTABLES:[]).filter(c=>c.domaine==='Vente'&&c.actif!==false).map(c=>[c.lib,c.id+' — '+c.lib+' ('+(c.codeTaxe||'sans taxe')+')'])),{hint:'Catégorie comptable de vente : son code taxe s\'applique aux pièces de vente du client.'}):'')
      +tf('remise','Remise permanente (%)',{num:1,max:6})
      +tf('delai','Délai de règlement (jours)',{num:1,max:4})
      +tf('credit','Plafond de crédit',{num:1,max:15})
      +ts('mode','Mode de règlement habituel',[['','Non précisé']].concat(MODES_REG),{hint:'Mode de règlement proposé par défaut sur les pièces de ce tiers.'})
      +'<div class="f"><label>Compte collectif <span class="req">*</span></label><select'+(lock?' disabled':'')+' onchange="txSet(\'coll\',this.value)"><option value="">Sélectionner un compte collectif</option>'
        +L.map(r=>'<option value="'+r.code+'"'+(r.code===TF.coll?' selected':'')+'>'+r.code+' · '+esc(r.lib)+'</option>').join('')+'</select>'+(L.length?'':'<span class="err" style="color:var(--danger);font-size:12px">Aucun compte collectif '+(cli?'411':'401')+' dans le plan comptable.</span>')+'</div>'
      +tf('aux','Compte auxiliaire',{mono:1,max:20,hint:'Texte libre, ex. '+(cli?'CLIDUP':'FRN0042')+' : détail du compte collectif pour ce tiers, repris dans les informations générales des pièces.'}))
    +bloc('Coordonnées bancaires',tf('banque','Banque',{max:150})+tf('codeBanque','Code banque',{max:20})+tf('agence','Code agence',{max:20})+tf('numCompte','Numéro de compte',{max:40})+tf('cle','Clé',{max:3})+tf('swift','SWIFT',{max:11})+tf('adrBanque','Adresse de la banque',{max:255})+tf('paysBanque','Pays de la banque'))
    +bloc('Informations propres au Shop',ts('lang','Langue des documents',['FR','MG','EN']))
    +titre('État et commentaire')
    +'<label class="perm"><input type="checkbox"'+(TF.actif?' checked':'')+' onchange="txSet(\'actif\',this.checked)"> <span>Tiers actif</span></label>'
    +'<div class="f" style="margin-top:10px"><label>Commentaire</label><input maxlength="1000" value="'+esc(TF.commentaire||'')+'" onchange="txSet(\'commentaire\',this.value)"></div>'
    +(ed?'<div class="mini" style="margin-top:10px">Créé par '+esc(TF.cre||'—')+(TF.maj?' · modifié par '+esc(TF.maj):'')+'</div>':'')
    +(TF.err?'<div style="margin-top:10px;color:var(--danger)">'+esc(TF.err)+'</div>':''),
    f:xpied(0,'txSave()','Enregistrer')}; });
W.txSave=()=>{ const f=TF, ed=!!X.txedit, cli=f.t==='C';
  const bad=m=>{ f.err=m; renderOverlay(); };
  const code=String(f.code).trim();
  if(!code||code.length>20) return bad('Le code est obligatoire (max. 20 caractères).');
  if(!/^[A-Za-z0-9./-]+$/.test(code)) return bad('Le code ne peut contenir que des lettres, chiffres, point, tiret ou barre oblique.');
  if(!String(f.nom).trim()) return bad('La raison sociale est obligatoire.');
  if(String(f.nom).trim().length>200) return bad('La raison sociale ne peut dépasser 200 caractères.');
  if(f.email&&!reEmail.test(String(f.email).trim())) return bad('L\'adresse e-mail du tiers est invalide.');
  if(!f.coll) return bad('Le compte collectif est obligatoire.');
  const rem=parseFloat(String(f.remise).replace(',','.')||'0'), del=parseInt(String(f.delai||'0'),10), cre=xnum(String(f.credit||'0'));
  if(isNaN(rem)||rem<0||rem>100) return bad('La remise permanente doit être comprise entre 0 et 100 %.');
  if(isNaN(del)||del<0||del>3650) return bad('Le délai de règlement doit être compris entre 0 et 3650 jours.');
  if(isNaN(cre)||cre<0) return bad('Le plafond de crédit doit être un nombre positif ou nul.');
  const ct=(f.contacts||[]).filter(c=>[c.nom,c.fonction,c.tel,c.email].some(v=>String(v||'').trim()));
  for(let i=0;i<ct.length;i++){ if(!String(ct[i].nom).trim()) return bad('Contact '+(i+1)+' : le nom complet est obligatoire.'); if(ct[i].email&&!reEmail.test(String(ct[i].email).trim())) return bad('Contact '+(i+1)+' : l\'adresse e-mail est invalide.'); }
  if(ct.length&&!ct.some(c=>c.principal)) ct[0].principal=true;
  const T=allT(), me=ed?X.txedit:null;
  if(!ed&&T.some(t=>t.c.toLowerCase()===code.toLowerCase())) return bad('Ce code est déjà utilisé.');
  const dup=T.find(t=>t.c!==me&&(norm(t.n)===norm(f.nom)||(f.nif&&ex(t).nif===String(f.nif).trim())||(f.tel&&t.tel&&t.tel.replace(/\s/g,'')===String(f.tel).replace(/\s/g,''))));
  if(dup) return bad('Doublon possible (TIE-06) : '+dup.c+' · '+dup.n+' porte déjà le même nom, NIF ou téléphone.');
  /* compte auxiliaire : texte libre en majuscules sans espaces, propre à un seul tiers */
  f.aux=String(f.aux||'').toUpperCase().replace(/\s/g,'');
  const dupAux=f.aux && T.find(t=>t.c!==me && ex(t).aux===f.aux);
  if(dupAux) return bad('Compte auxiliaire déjà utilisé par '+dupAux.c+' · '+dupAux.n+'.');
  const flds=['aux','adresse','region','pays','nif','stat','rcs','banque','codeBanque','agence','numCompte','cle','swift','adrBanque','paysBanque','site','coll','actif','forme','commercial','tel2','email','web','mode','commentaire'];
  let t;
  if(ed){ t=T.find(x=>x.c===me); t.n=f.nom.trim(); t.tel=String(f.tel).trim(); }
  else { t={c:code.toUpperCase(),n:f.nom.trim(),t:f.t,tel:String(f.tel).trim(),enc:0,pl:null,r30:0,r60:0,r90:0,rp:0,cree:1}; DB.tiers.push(t); }
  if(cli){ t.cat=f.grille||'Détail'; t.pl=cre>0?cre:null; }
  (X.langCl=X.langCl||{})[t.c]=f.lang;
  const e=ex(t); flds.forEach(k=>e[k]=f[k]);
  e.grille=cli?f.grille:''; e.catCpt=cli?(f.catCpt||''):''; e.remise=rem; e.delai=del; e.modalite=modalTxt(del); e.credit=cre; e.contacts=ct;
  if(!ed){ e.src=lien()?'SoftCompta':'Shop'; e.sync=lien()?'ok':'attente'; e.used=false; e.cre=user(); }
  else { e.maj=user(); if(lien()&&e.sync!=='ok'){ e.sync='ok'; e.src='SoftCompta'; } }
  closeModal(); render();
  ok(ed?'Tiers modifié':(cli?'Client créé':'Fournisseur créé'),t.c+' · '+(lien()?'envoyé à SoftCompta (compte collectif '+e.coll+')':'enregistré dans le Shop · à envoyer à SoftCompta à la liaison')); };

/* ── Suppression d'un tiers ── */
const docsDe = t => (t.t==='C'?DB.docs:DB.achats).filter(d=>d.tc===t.c);
W.txSupprimer=code=>{ const t=allT().find(x=>x.c===code); if(!t) return;
  if(String(code).toUpperCase()==='COMPTOIR') return toast('Suppression impossible','Le client comptoir est un client système.','err');
  if(docsDe(t).length||(t.enc||0)>0||(ex(t).used&&!t.cree)) return toast('Suppression impossible','Ce tiers est utilisé (pièces ou encours). Désactivez-le plutôt : décochez « Tiers actif ».','err');
  modal('tx-del',code); };
W.txSupprimerOk=code=>{ const i=DB.tiers.findIndex(x=>x.c===code); if(i>=0) DB.tiers.splice(i,1); const j=(X.clPlus||[]).findIndex(x=>x.c===code); if(j>=0) X.clPlus.splice(j,1); delete TX[code]; closeModal(); render(); ok('Tiers supprimé',code); };
xmodal('tx-del',code=>{ const t=allT().find(x=>x.c===code)||{n:code}; return {s:'s',t:'Supprimer le tiers',b:'<p>Supprimer <b>'+esc(t.n)+'</b> ('+esc(code)+') ? Cette action est définitive.</p>',f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp"><button class="b b-p" onclick="txSupprimerOk(\''+code+'\')">Supprimer</button></div>'}; });

/* ── Écrans Clients et Fournisseurs ── */
const srcBadge = e => e.sync==='ok'?xb('SoftCompta','o'):xb('Shop · en attente','w');
const etatBadge = e => e.actif===false?xb('Inactif','n'):xb('Actif','o');
const bandeau = nom => '<div class="card c12" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;border-left:4px solid '+(lien()?'var(--accent)':'var(--warn,#BC9C22)')+'"><div style="flex:1;min-width:260px"><b>'+(lien()?'Shop lié à SoftCompta':'Shop autonome')+'</b><div class="mini" style="margin-top:2px">'
  +(lien()?'Les '+nom+' sont repris de SoftCompta ; ceux créés ici y sont envoyés avec leur compte collectif. Les informations propres au Shop (grille tarifaire, langue, plafond, GPS, points) restent dans le Shop.'
   :'Les '+nom+' créés restent dans le Shop. À la liaison avec SoftCompta, ils sont rapprochés par code, NIF ou nom puis envoyés, sans doublon.')+'</div></div>'
  +'<select onchange="cmpLien(this.value===\'1\')"><option value="0"'+(lien()?'':' selected')+'>Shop autonome</option><option value="1"'+(lien()?' selected':'')+'>Lié à SoftCompta</option></select></div>';
const lienCarte = g => 'https://www.openstreetmap.org/?mlat='+g.lat+'&mlon='+g.lon+'#map=16/'+g.lat+'/'+g.lon;
const TL = X.txl = {q:'',etat:'Tous'};
W.txl=(k,v)=>{ TL[k]=v; render(); };
const filtre = L => { const q=norm(TL.q); return L.filter(t=>{ const e=ex(t); return (TL.etat==='Tous'||(TL.etat==='Actifs')===(e.actif!==false))&&(!q||norm([t.c,t.n,e.commercial,t.tel,e.email,e.nif].join(' ')).indexOf(q)>=0); }); };
W.TL_q=el=>{ TL.q=el.value; if(typeof renderGardeFocus==='function') renderGardeFocus(el); else render(); };
const barreTiers = () => '<div class="filters"><div class="f"><label>Recherche</label><input class="fsearch" placeholder="Code, raison sociale, téléphone, e-mail, NIF…" value="'+esc(TL.q)+'" oninput="TL_q(this)" style="width:300px"></div>'
  +'<div class="f"><label>État</label>'+xsel(['Tous','Actifs','Inactifs'],TL.etat,"txl('etat',this.value)",'140px')+'</div></div>';
const nomCell = (t,e) => '<b>'+esc(t.n)+'</b>'+(e.commercial?'<br><span class="mini">'+esc(e.commercial)+'</span>':'');
const actions = (t,gps) => '<div style="display:flex;gap:6px;flex-wrap:wrap;white-space:nowrap"><button class="b b-s b-sm" onclick="txApercu(\''+t.c+'\')">Aperçu</button><button class="b b-s b-sm" onclick="txOpen(\''+(t.t==='C'?'Client':'Fournisseur')+'\',\''+t.c+'\')">Modifier</button>'
  +(gps?'<button class="b b-s b-sm" onclick="modal(\'lieux-client\',\''+t.c+'\')">Lieux et GPS</button>':'')+'<button class="b b-s b-sm" onclick="txSupprimer(\''+t.c+'\')">Supprimer</button></div>';

xscr('/tiers/clients','Clients',['Tiers','Clients'],'TIERS_CONSULTATION',()=>{
  const A=CLIENTS(), L=filtre(A), att=A.filter(c=>ex(c).sync!=='ok').length;
  return bandeau('clients')+barreTiers()+xcard('Clients',xtable(['Code','Raison sociale','Téléphone','E-mail','Pays','Compte collectif','Grille tarifaire','>Remise','>Délai (j)','>Plafond','>Encours','>Points fidélité','Lieux de livraison','État','Origine',''],L.map(c=>{ const g=(X.gps||{})[c.n], e=ex(c);
    return ['<span class="mono">'+c.c+'</span>',nomCell(c,e),c.tel||'—',esc(e.email||'—'),esc(e.pays||'—'),'<span class="mono">'+e.coll+'</span>',esc(e.grille!=null&&e.grille!==''?e.grille:(e.grille===''?'Prix de base':(c.cat||'Prix de base'))),(e.remise||0)+' %',delaiDe(e),c.pl?F(c.pl):'—',F(c.enc||0),F(((X.pts||{})[c.c]||{solde:0}).solde),
      (typeof lieuxTxt==='function'?lieuxTxt(c):'')+(g?' <a href="'+lienCarte(g)+'" target="_blank" rel="noopener" style="color:var(--accent)">Carte ↗</a>':''),etatBadge(e),srcBadge(e),actions(c,true)]; }),
    '<span>'+L.length+' client(s) affiché(s) sur '+A.length+' · '+(att?att+' en attente d\'envoi vers SoftCompta':'tous synchronisés avec SoftCompta')+'</span>'),'c12');
},{sub:'Clients du Shop, repris de SoftCompta lorsque le Shop est lié',acts:()=>xbtn('Nouveau client',"txOpen('Client')",'p')});

xscr('/tiers/fournisseurs','Fournisseurs',['Tiers','Fournisseurs'],'TIERS_CONSULTATION',()=>{
  const A=allT().filter(t=>t.t==='F'), L=filtre(A), att=A.filter(c=>ex(c).sync!=='ok').length;
  return bandeau('fournisseurs')+barreTiers()+xcard('Fournisseurs',xtable(['Code','Raison sociale','Téléphone','E-mail','Pays','Compte collectif','NIF','>Remise','>Délai (j)','Mode de règlement','>Encours','État','Origine',''],L.map(c=>{ const e=ex(c);
    return ['<span class="mono">'+c.c+'</span>',nomCell(c,e),c.tel||'—',esc(e.email||'—'),esc(e.pays||'—'),'<span class="mono">'+e.coll+'</span>',e.nif||'—',(e.remise||0)+' %',delaiDe(e),esc(e.mode||'Non précisé'),F(c.enc||0),etatBadge(e),srcBadge(e),actions(c,false)]; }),
    '<span>'+L.length+' fournisseur(s) affiché(s) sur '+A.length+' · '+(att?att+' en attente d\'envoi vers SoftCompta':'tous synchronisés avec SoftCompta')+'</span>'),'c12');
},{sub:'Fournisseurs du Shop, repris de SoftCompta lorsque le Shop est lié',acts:()=>xbtn('Nouveau fournisseur',"txOpen('Fournisseur')",'p')});

/* ── Aperçu (fiche 360°) d'un tiers ── */
const TO = X.txo = {c:'',from:'2026-01-01',to:DATE_SYS.iso,typ:'Tous'};
const iso = d => d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
W.txApercu=code=>{ TO.c=code; TO.typ='Tous'; X.tab=X.tab||{}; X.tab.txo=0; go('/tiers/apercu'); };
W.txoSet=(k,v)=>{ TO[k]=v; render(); };
const estFact = d => d.ty==='FV'||d.ty==='FA';
xscr('/tiers/apercu','Aperçu du tiers',['Tiers','Aperçu'],'TIERS_CONSULTATION',()=>{
  const t=allT().find(x=>x.c===TO.c); if(!t) return xnote('Tiers introuvable. Revenez à la liste des clients ou des fournisseurs.','w');
  const e=ex(t), cli=t.t==='C', lo=jdn(iso(TO.from)), hi=jdn(iso(TO.to)), tous=docsDe(t), per=tous.filter(d=>{ const j=jdn(d.d); return j>=lo&&j<=hi; });
  const F0=tous.filter(estFact), Fp=per.filter(estFact), cumHT=F0.reduce((s,d)=>s+d.ht,0), cumTTC=F0.reduce((s,d)=>s+d.ttc,0), perHT=Fp.reduce((s,d)=>s+d.ht,0), perTTC=Fp.reduce((s,d)=>s+d.ttc,0);
  const dates=F0.map(d=>jdn(d.d)).sort((a,b)=>a-b), nonPaye=F0.filter(d=>d.rr>0), echu=nonPaye.filter(d=>d.ec&&jdn(d.ec)<jdn(AUJ)).reduce((s,d)=>s+d.rr,0);
  const fd = j => { const D=new Date(j*864e5); return ('0'+D.getUTCDate()).slice(-2)+'/'+('0'+(D.getUTCMonth()+1)).slice(-2)+'/'+D.getUTCFullYear(); };
  const types=['Tous'].concat([...new Set(per.map(d=>d.tyl))]), docs=per.filter(d=>TO.typ==='Tous'||d.tyl===TO.typ);
  const regl=F0.filter(d=>d.ttc-d.rr>0&&jdn(d.d)>=lo&&jdn(d.d)<=hi).map(d=>({n:'RG-'+d.n.replace(/^[A-Z]+-/,''),d:d.d,mode:e.mode||(cli?'Espèces':'Virement bancaire'),ref:d.n,m:d.ttc-d.rr}));
  const prod={}; Fp.forEach(d=>lignesDemo(d).forEach(l=>{ const p=prod[l.a]||(prod[l.a]={a:l.a,d:l.d,q:0,ht:0,n:0,last:d.d}); p.q+=l.q; p.ht+=l.ht; p.n++; if(jdn(d.d)>jdn(p.last)) p.last=d.d; }));
  const PR=Object.values(prod).sort((a,b)=>b.ht-a.ht);
  let h0=0; for(const c of t.c) h0=(h0*31+c.charCodeAt(0))%9973;
  const tickets=cli?[0,1,2,3].map(i=>({n:'TK-2026-'+(1000+(h0+i*37)%900),d:fd(jdn(DATE_SYS.simFr)-i*6-h0%4),caisse:'Caisse '+(1+(h0+i)%2),mode:['Espèces','Carte','Mobile Money'][(h0+i)%3],m:(20+(h0+i*13)%80)*1000,rendu:i%2?0:(h0%5)*100})).filter(x=>jdn(x.d)>=lo&&jdn(x.d)<=hi):[];
  const labels=cli?['Documents ('+docs.length+')','Règlements ('+regl.length+')','Produits achetés ('+PR.length+')','Tickets ('+tickets.length+')']:['Documents ('+docs.length+')','Règlements ('+regl.length+')','Produits achetés ('+PR.length+')'];
  const tab=Math.min(xt('txo'),labels.length-1);
  const mois={}; Fp.forEach(d=>{ const k=d.d.slice(6,10)+'-'+d.d.slice(3,5); mois[k]=(mois[k]||0)+d.ht; }); const MK=Object.keys(mois).sort(), mx=Math.max.apply(null,MK.map(k=>mois[k]).concat([1]));
  const nomMois=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
  const entete='<div class="card c12" style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start;justify-content:space-between"><div style="min-width:260px"><div class="mini mono">'+t.c+' · '+(cli?'Client':'Fournisseur')+'</div><div style="font-size:20px;font-weight:700;margin:2px 0">'+esc(t.n)+' '+etatBadge(e)+' '+srcBadge(e)+'</div>'
    +'<div class="mini">'+esc(e.commercial?e.commercial+' · ':'')+esc(t.tel||'—')+(e.email?' · '+esc(e.email):'')+(e.adresse?' · '+esc(e.adresse):'')+'</div>'
    +(e.contacts&&e.contacts.length?'<div class="mini" style="margin-top:4px">Contact principal : '+esc((e.contacts.find(c=>c.principal)||e.contacts[0]).nom)+'</div>':'')+'</div>'
    +'<div style="display:flex;gap:22px;flex-wrap:wrap">'+[cli?['Grille tarifaire',e.grille||'Prix de base']:null,['Remise permanente',(e.remise||0)+' %'],['Délai de règlement',delaiDe(e)+' jour(s)'],['Mode de règlement',e.mode||'Non précisé']].filter(Boolean).map(x=>'<div><div class="mini">'+x[0]+'</div><b>'+esc(x[1])+'</b></div>').join('')+'</div>'
    +'<div style="display:flex;gap:8px"><button class="b b-s" onclick="txOpen(\''+(cli?'Client':'Fournisseur')+'\',\''+t.c+'\')">Ouvrir la fiche</button><button class="b b-s" onclick="go(\''+(cli?'/tiers/clients':'/tiers/fournisseurs')+'\')">Retour à la liste</button></div></div>';
  const kpi=cli?xkpi('Chiffre d\'affaires cumulé HT',F(cumHT),'Ar',F(cumTTC)+' Ar TTC')+xkpi('Chiffre d\'affaires de la période HT',F(perHT),'Ar',F(perTTC)+' Ar TTC')+xkpi('Panier moyen',F(F0.length?cumHT/F0.length:0),'Ar',F0.length+' facture(s)')
      +xkpi('Premier / dernier achat',dates.length?fd(dates[0])+' · '+fd(dates[dates.length-1]):'Aucun achat','','')
      +xkpi('Encours',F(t.enc||0),'Ar',nonPaye.length+' facture(s) impayée(s)')+xkpi('Échu',F(echu),'Ar','')+xkpi('Plafond de crédit',t.pl?F(t.pl):'Sans plafond','Ar','')+xkpi('Crédit disponible',t.pl?F(Math.max(0,t.pl-(t.enc||0))):'—','Ar','')
    :xkpi('Achats cumulés HT',F(cumHT),'Ar',F(cumTTC)+' Ar TTC')+xkpi('Achats de la période HT',F(perHT),'Ar',F(perTTC)+' Ar TTC')+xkpi('Encours dû',F(t.enc||0),'Ar',nonPaye.length+' facture(s) à régler')+xkpi('Dernier achat',dates.length?fd(dates[dates.length-1]):'Aucun achat','','');
  const periode='<div class="filters"><div class="f"><label>Du</label><input type="date" value="'+TO.from+'" onchange="txoSet(\'from\',this.value)"></div><div class="f"><label>Au</label><input type="date" value="'+TO.to+'" onchange="txoSet(\'to\',this.value)"></div></div>';
  const graphe=MK.length?'<div style="display:flex;align-items:flex-end;gap:14px;height:150px;padding:8px 4px">'+MK.map(k=>'<div style="flex:1;text-align:center"><div title="'+F(mois[k])+' Ar" style="height:'+Math.max(4,Math.round(mois[k]/mx*110))+'px;background:var(--accent);border-radius:4px 4px 0 0"></div><div class="mini" style="margin-top:4px">'+nomMois[+k.slice(5)-1]+'</div><div class="mini">'+F(mois[k])+'</div></div>').join('')+'</div>':xnote('Aucune facture sur la période.','i');
  const T0=[
    '<div class="filters"><div class="f"><label>Type de document</label>'+xsel(types,TO.typ,"txoSet('typ',this.value)",'200px')+'</div></div>'+(docs.length?xtable(['N°','Type','Date','Échéance','Statut','>Total HT','>Net à payer','>Reste à régler'],docs.map(d=>['<span class="mono">'+d.n+'</span>',esc(d.tyl),d.d,d.ec||'—',esc(d.el),F(d.ht),F(d.ttc),d.rr>0?'<b style="color:var(--danger)">'+F(d.rr)+'</b>':F(0)]),'<span>'+docs.length+' document(s)</span>'):xnote('Aucun document sur la période.','i')),
    regl.length?xtable(['N°','Date','Mode','Référence','>Montant'],regl.map(r=>['<span class="mono">'+r.n+'</span>',r.d,esc(r.mode),'<span class="mono">'+r.ref+'</span>',F(r.m)]),'<span>'+regl.length+' règlement(s) · '+F(regl.reduce((s,r)=>s+r.m,0))+' Ar</span>'):xnote('Aucun règlement sur la période.','i'),
    PR.length?xtable(['Référence','Désignation','>Quantité','>Total HT','Dernier achat','>Documents'],PR.map(p=>['<span class="mono">'+p.a+'</span>','<b>'+esc(p.d)+'</b>',FQ(p.q),F(p.ht),p.last,p.n]),'<span>Cumul des lignes des factures de la période (détail de démonstration)</span>'):xnote('Aucun produit acheté sur la période.','i'),
    tickets.length?xtable(['N°','Date','Caisse','Mode','>Montant','>Rendu'],tickets.map(k=>['<span class="mono">'+k.n+'</span>',k.d,k.caisse,esc(k.mode),F(k.m),F(k.rendu)]),'<span>Tickets de démonstration</span>'):xnote('Aucun ticket sur la période.','i')][tab];
  return entete+'<div style="height:12px"></div>'+periode+xgrid(kpi+xcard('Évolution mensuelle ('+(cli?'chiffre d\'affaires HT':'achats HT')+')',graphe,'c12'))+'<div style="height:14px"></div>'+xtabs('txo',labels)+T0;
},{sub:'Fiche 360° : indicateurs, documents, règlements, produits et tickets du tiers',acts:()=>xbtn('Retour',"go('"+((allT().find(x=>x.c===TO.c)||{}).t==='F'?'/tiers/fournisseurs':'/tiers/clients')+"')",'s')});
})();
