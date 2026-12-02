/* DJOUSSE TECH — couche UX. Ne modifie pas app.js : observe le DOM (états réels), ajoute présentation, accueil adaptatif, navigation, activité, réglages. */
(function(){
'use strict';
var $=function(s,r){return(r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var root=document.documentElement,LS={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
var tw=document.createElement('div');tw.className='toasts';tw.setAttribute('aria-live','polite');document.body.appendChild(tw);
function toast(m,t){var e=document.createElement('div');e.className='toast '+(t||'');e.textContent=m;tw.appendChild(e);setTimeout(function(){e.style.opacity=0;setTimeout(function(){e.remove()},250)},2800)}
window.DJUI={toast:toast};

/* ---------- Présentation au premier lancement ---------- */
var onb=$('#onboarding'),tr=$('#onb-track'),dots=$$('.onb-dots i'),nx=$('#onb-next'),ck=$('#onb-accept'),sk=$('#onb-skip');
if(onb&&LS.get('accepted')!=='1')onb.hidden=false;
function cur(){return tr?Math.round(tr.scrollLeft/Math.max(tr.clientWidth,1)):0}
function onbUpd(){if(!tr)return;var i=cur(),last=i>=dots.length-1;dots.forEach(function(d,k){d.classList.toggle('on',k===i)});nx.textContent=last?'Commencer':'Suivant';nx.disabled=last&&!ck.checked;sk.style.visibility=last?'hidden':'visible'}
function onbTo(i){tr.scrollTo({left:i*tr.clientWidth,behavior:'smooth'})}
function onbStart(){
  var a=$('#accept'),b=$('#btn-accept');
  if(a&&b){a.checked=true;a.dispatchEvent(new Event('change'));b.click()}
  onb.classList.add('out');setTimeout(function(){onb.hidden=true},320);
}
if(tr){tr.addEventListener('scroll',onbUpd);ck.addEventListener('change',onbUpd);sk.addEventListener('click',function(){onbTo(dots.length-1)});
  nx.addEventListener('click',function(){var i=cur();if(i>=dots.length-1){if(ck.checked)onbStart()}else onbTo(i+1)});onbUpd()}

/* ---------- Navigation ---------- */
var sheet=$('#more-sheet');function closeSheet(){if(sheet)sheet.hidden=true}
function go(id){
  var v=document.getElementById(id);if(!v)return;
  $$('.tab-view').forEach(function(x){x.hidden=x!==v;x.classList.remove('enter')});
  void v.offsetWidth;v.classList.add('enter');
  $$('.nav-item').forEach(function(n){n.classList.toggle('active',n.dataset.target===id)});
  var m=$('.nav-more');if(m)m.classList.toggle('active',!$('.nav-item.active'));
  window.scrollTo({top:0});
  if(id==='view-features'){LS.set('dj_seen_features','1');home()}
}
document.addEventListener('click',function(e){
  var g=e.target.closest('[data-go]');
  if(g){closeSheet();go(g.dataset.go);if(g.dataset.scroll){var t=document.getElementById(g.dataset.scroll);if(t)setTimeout(function(){t.scrollIntoView({behavior:'smooth',block:'start'})},60)}return}
  var n=e.target.closest('.nav-item[data-target]');if(n)go(n.dataset.target);
});
var mb=$('.nav-more');if(mb)mb.addEventListener('click',function(){if(sheet)sheet.hidden=false});
if(sheet)sheet.addEventListener('click',function(e){if(e.target===sheet)closeSheet()});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){
    if(sheet&&!sheet.hidden){sheet.hidden=true;return}
    var onb=$('#onboarding');if(onb&&!onb.hidden)return; // Ne ferme pas l'onboarding avec Esc
    go('view-dashboard');
  }
});
$$('.faq-title').forEach(function(t){t.setAttribute('role','button');t.tabIndex=0;t.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();t.click()}})});

/* ---------- Activité : uniquement des événements réellement observés ---------- */
var KEY='dj_activity',list=[];try{list=JSON.parse(LS.get(KEY)||'[]')}catch(e){}
var EMPTY='<div class="empty"><svg class="i"><use href="#i-bell"/></svg><div>Aucune activité pour le moment.<br>Vos actions et changements d’état apparaîtront ici.</div></div>';
function fill(box,items){box.textContent='';if(!items.length){box.innerHTML=EMPTY;return}
  items.forEach(function(a){var d=document.createElement('div');d.className='act';var w=document.createElement('div'),tm=document.createElement('time');w.textContent=a.m;tm.textContent=new Date(a.t).toLocaleString('fr-CA',{dateStyle:'short',timeStyle:'short'});w.appendChild(tm);d.appendChild(w);box.appendChild(d)})}
function renderAct(){var b=$('#act-list');if(b)fill(b,list);var h=$('#home-act');if(h)fill(h,list.slice(0,2))}
function add(m){list.unshift({m:m,t:Date.now()});list=list.slice(0,50);LS.set(KEY,JSON.stringify(list));renderAct()}
var clr=$('#btn-clear-act');if(clr)clr.addEventListener('click',function(){list=[];LS.set(KEY,'[]');renderAct();toast('Historique effacé','ok')});
renderAct();

/* ---------- Accueil adaptatif (états réels d'app.js) ---------- */
var ERR={'Session fermée':['WhatsApp a fermé cette session. Liez de nouveau votre numéro.','Relier mon numéro'],'Erreur':['Le moteur a rencontré une erreur. Le journal est dans « Confiance ».','Ouvrir la liaison'],'Arrêté':['Le service est arrêté. Relancez-le depuis « Liaison ».','Ouvrir la liaison']};
var CTA={1:['Commencer la liaison','view-pair',''],2:['Autoriser la batterie','view-pair','s-setup'],3:['Découvrir les fonctions','view-features','']};
function set(s,v){var e=$(s);if(e&&e.textContent!==String(v))e.textContent=v}
function home(){
  var bd=$('#badge'),num=($('#st-num')||{}).textContent||'—',st=($('#st-text')||{}).textContent||'—',bat=(($('#bat-state')||{}).textContent||'').trim();
  var isErr=!!(bd&&bd.classList.contains('err')),isOk=!!(bd&&bd.classList.contains('ok'));
  var done={1:isOk||num!=='—',2:bat==='Autorisé'||bat==='n/a',3:LS.get('dj_seen_features')==='1'};
  var n=(done[1]?1:0)+(done[2]?1:0)+(done[3]?1:0),mode=isErr?'err':(n===3?'ok':'setup');
  var v=$('#view-dashboard');if(v)v.dataset.mode=mode;
  var next=!done[1]?1:!done[2]?2:3;
  $$('.step').forEach(function(s){var k=+s.dataset.step;s.classList.toggle('done',!!done[k]);s.classList.toggle('next',k===next&&!done[k])});
  set('#setup-count',n+' sur 3');var bar=$('#setup-bar');if(bar)bar.style.width=Math.round(n/3*100)+'%';
  var c=$('#home-cta');if(c){c.textContent=CTA[next][0];c.dataset.go=CTA[next][1];if(CTA[next][2])c.dataset.scroll=CTA[next][2];else delete c.dataset.scroll}
  var d=$('#hero-dot');if(d)d.dataset.s=isErr?'err':isOk?'ok':'warn';var hs=$('#home-status');if(hs)hs.dataset.s=isErr?'err':isOk?'ok':'warn';
  set('#hero-state',st);set('#hero-num',num!=='—'?'Numéro actif : '+num:'Aucun numéro lié pour le moment');set('#set-num',num);
  var e=ERR[st],er=$('#home-err');if(er)er.textContent=isErr&&e?e[0]:'';var fx=$('#home-fix');if(fx&&e)fx.textContent=e[1];
  var hb=$('#home-bat');if(hb)hb.hidden=!(bat==='Restreint'&&mode!=='setup');
}
var last='',lastMsg='';
function sync(){
  home();
  var bd=$('#badge'),b=bd?bd.textContent.trim():'';if(b&&b!==last){if(last)add('État du service : '+b);last=b}
  var m=($('#pair-msg')||{}).textContent.trim();if(m&&m!==lastMsg){lastMsg=m;add('Liaison : '+m)}
}
['st-text','st-num','badge','bat-state','pair-msg'].forEach(function(id){var e=document.getElementById(id);if(e)new MutationObserver(sync).observe(e,{childList:true,subtree:true,characterData:true,attributes:true})});
sync();

/* Bouton de liaison : chargement tant qu'app.js le désactive */
var bp=$('#btn-pair');if(bp)new MutationObserver(function(){bp.classList.toggle('is-loading',bp.disabled)}).observe(bp,{attributes:true,attributeFilter:['disabled']});
var cp=$('#btn-copy');if(cp)cp.addEventListener('click',function(){if(!navigator.clipboard)toast('Copie impossible : sélectionnez le code manuellement','err')});
var L={'btn-service-toggle':'Démarrage du service demandé','btn-sessions-refresh':'Liste des sessions actualisée','btn-bat':'Exemption de batterie demandée','btn-auto':'Réglages de démarrage automatique ouverts'};
Object.keys(L).forEach(function(id){var b=document.getElementById(id);if(b)b.addEventListener('click',function(){add(L[id])})});

/* ---------- Réglages ---------- */
function theme(t){var m=$('meta[name=theme-color]');if(m)m.content=t==='light'?'#f4f6fb':'#080c16';$$('[data-theme-set]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.themeSet===t)})}
$$('[data-theme-set]').forEach(function(b){b.addEventListener('click',function(){root.dataset.theme=b.dataset.themeSet;LS.set('theme',b.dataset.themeSet);var t=$('#btn-theme');if(t)t.textContent=b.dataset.themeSet==='dark'?'☀️':'🌙'})});
new MutationObserver(function(){theme(root.dataset.theme)}).observe(root,{attributes:true,attributeFilter:['data-theme']});
document.addEventListener('DOMContentLoaded',function(){theme(root.dataset.theme||'dark');home()});theme(LS.get('theme')||root.dataset.theme||'dark');
var mo=$('#set-motion');if(mo){mo.checked=LS.get('dj_motion')==='reduced';var ap=function(){if(mo.checked)root.dataset.motion='reduced';else delete root.dataset.motion};ap();mo.addEventListener('change',function(){LS.set('dj_motion',mo.checked?'reduced':'full');ap()})}
$$('[data-proxy]').forEach(function(b){b.addEventListener('click',function(){var t=document.getElementById(b.dataset.proxy);if(t)t.click()})});
})();
