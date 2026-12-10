
(function(){
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const toastEl = $('#toast');
  let toastTimer;
  function notify(msg){ if(!toastEl) return; toastEl.textContent=msg; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>toastEl.classList.remove('show'),2600); }
  const screenScroll={};
  const navHistory=[];
  let currentScreen='home';
  function motionOff(){ try{ return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('reduce-motion'); }catch(e){ return false; } }
  function closeSheetEl(panel){
    if(!panel || !panel.classList.contains('show')) return;
    if(motionOff()){ panel.classList.remove('show'); panel.setAttribute('aria-hidden','true'); return; }
    var sheet=panel.querySelector('.dj-modal-sheet')||panel.querySelector('.plus-panel');
    var back=panel.querySelector('.dj-modal-backdrop')||panel.querySelector('.plus-backdrop');
    if(sheet) sheet.classList.add('dt-sheet-close');
    if(back) back.classList.add('dt-fade-close');
    setTimeout(function(){
      panel.classList.remove('show'); panel.setAttribute('aria-hidden','true');
      if(sheet) sheet.classList.remove('dt-sheet-close');
      if(back) back.classList.remove('dt-fade-close');
    }, 290);
  }
  function showSkeletons(box, n){
    if(!box) return;
    var h='';
    for(var i=0;i<(n||4);i++){ h+='<div class="skeleton skeleton-row"><span class="skeleton skeleton-ico"></span><span class="skeleton skeleton-lines"></span></div>'; }
    box.innerHTML=h;
  }
  function go(screen, opts){
    opts=opts||{};
    const c=$('#content');
    if(c && currentScreen) screenScroll[currentScreen]=c.scrollTop;
    if(!opts.fromHistory && screen!==currentScreen){ navHistory.push({screen:currentScreen, scroll:(c?c.scrollTop:0)}); if(navHistory.length>40) navHistory.shift(); }
    currentScreen=screen;
    $$('.screen').forEach(el=>el.classList.toggle('active', el.id==='screen-'+screen));
    $$('.nav-item').forEach(el=>el.classList.toggle('active', el.dataset.screen===screen));
    const pb=$('#navPlusBtn'); if(pb) pb.classList.toggle('active', ['extensions','communities','channels','premium','logs','settings'].indexOf(screen)!==-1);
    if(c) c.scrollTop=(opts.fromHistory&&opts.scroll!=null)?opts.scroll:(screenScroll[screen]||0);
    if(screen==='groups'){ showSkeletons($('#groupsList'),5); requestGroups(); } if(screen==='modules'){ showSkeletons($('#moduleList'),6); requestModules(); } if(screen==='logs') send('bot:logs:get'); if(screen==='home'){ refreshStats(); send('events:get');; } if(screen==='communities'){ showSkeletons($('#communitiesList'),4); send('communities:get'); } if(screen==='channels'){ showSkeletons($('#channelsList'),4); send('channels:get'); } if(screen==='automations') send('automations:get'); if(screen==='extensions') send('extensions:get'); if(screen==='settings'){ send('storage:info'); send('rights:get'); send('premium:get'); }
  }
  function getAppPlugin(){ const cap=window.Capacitor; if(!cap) return null; const P=cap.Plugins||{}; if(P.App) return P.App; if(typeof cap.registerPlugin==='function'){ try{return cap.registerPlugin('App');}catch(e){} } return null; }
  window.DJNavBack = function(){
    const prot=$('#protectionsPanel'); if(prot && prot.classList.contains('show')){ closeSheetEl(prot); currentProtectionJid=null; return true; }
    const plus=$('#plusSheet'); if(plus && plus.classList.contains('show')){ closeSheetEl(plus); return true; }
    const det=$('#settings-detail'); if(det && !det.hidden){ const bk=$('#settings-back'); if(bk){ bk.click(); return true; } }
    const sb=$('#dtSidebar'); if(sb && sb.classList.contains('is-open')){ sb.classList.remove('is-open'); const ov=$('#dtShellOverlay'); if(ov) ov.classList.remove('is-visible'); document.body.classList.remove('dt-drawer-open'); return true; }
    if(navHistory.length){ const prev=navHistory.pop(); go(prev.screen, {fromHistory:true, scroll:prev.scroll}); return true; }
    if(currentScreen!=='home'){ go('home'); return true; }
    return false;
  };
  $$('.nav-item').forEach(b=>b.addEventListener('click',()=>go(b.dataset.screen)));
  $$('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));

  // Theme
  function applyTheme(t){
    const pref = t || 'auto';
    const light = pref==='light' || (pref==='auto' && !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches));
    document.body.classList.toggle('light', light);
    document.documentElement.classList.toggle('light', light);
    try{localStorage.setItem('theme',pref);}catch(e){}
    try{ const Svc=getBotService(); if(Svc && Svc.setBarTheme) Svc.setBarTheme({ light: light }); }catch(e){}
    const ic = document.getElementById('themeIcon');
    if(ic) ic.innerHTML = (window.DJIconPaths && window.DJIconPaths[light ? 'moon' : (pref === 'auto' ? 'contrast' : 'sun')]) || (light
      ? '<path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/>'
      : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4 1.4M17.7 6.3l1.4-1.4"/>');
  }
  try{ const mq=window.matchMedia('(prefers-color-scheme: light)'); const onSysChange=()=>{ try{ if(localStorage.getItem('theme')==='auto') applyTheme('auto'); }catch(e){} }; if(mq.addEventListener) mq.addEventListener('change', onSysChange); else if(mq.addListener) mq.addListener(onSysChange); }catch(e){}
  $('#themeBtn').addEventListener('click',()=>{
    const prefs=['dark','light','auto'];
    let cur='auto'; try{ cur=localStorage.getItem('theme')||'auto'; }catch(e){}
    const next=prefs[(prefs.indexOf(cur)+1)%prefs.length];
    applyTheme(next);
    notify(next==='auto' ? 'Thème automatique (selon Android).' : 'Thème mis à jour.');
  });
  try{ applyTheme(localStorage.getItem('theme')||'auto'); }catch(e){}
  const _bn=$('#btnNotifCenter'); if(_bn) _bn.addEventListener('click',()=>{ go('settings'); setTimeout(function(){ try{ if(window.DJSettings&&window.DJSettings.open) window.DJSettings.open('notifications'); }catch(e){} },80); });

  // Clock
  function tickClock(){ const el=$('#clock'); if(!el) return; const d=new Date(); el.textContent = String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
  tickClock(); setInterval(tickClock, 15000);

  // Bridge
  function getNodeJS(){ if(window.CapacitorNodeJS) return window.CapacitorNodeJS; const cap=window.Capacitor; if(!cap) return null; const P=cap.Plugins||{}; if(P.NodeJS) return P.NodeJS; if(P.CapacitorNodeJS) return P.CapacitorNodeJS; if(typeof cap.registerPlugin==='function'){ try{return cap.registerPlugin('CapacitorNodeJS');}catch(e){} } return null; }
  function getBotService(){ const cap=window.Capacitor; if(!cap) return null; const P=cap.Plugins||{}; if(P.BotService) return P.BotService; if(typeof cap.registerPlugin==='function'){ try{return cap.registerPlugin('BotService');}catch(e){} } return null; }
  function on(name, fn){ const N=getNodeJS(); if(!N) return; try{ N.addListener(name,(e)=>{ const a=(e&&e.args&&e.args[0]!==undefined)?e.args[0]:e; try{fn(a||{});}catch(x){console.error(x);} }); }catch(e){ console.warn('listener',name,e); } }
  function send(name,payload){ const N=getNodeJS(); if(!N) return Promise.resolve(); try{ return Promise.resolve(N.send({eventName:name,args:[payload||{}]})).catch(e=>console.warn('send',name,e)); }catch(e){ return Promise.resolve(); } }

  // State
  let currentStatus = { state:'init', number:null, connection:null };
  let groupsCache = [];
  let groupsFilter = 'all';
  let currentProtectionJid = null;
  const LABELS = {
    idle:['Inactif','warn'], starting:['Démarrage…','warn'], waiting_socket:['Préparation…','warn'], needs_pairing:['Connexion requise','warn'],
    awaiting_link:['En attente de liaison','warn'], connecting:['Connexion…','warn'], connected:['Connecté','ok'], disconnected:['Déconnecté','warn'],
    logged_out:['Compte déconnecté','err'], crashed:['Erreur','err'], stopped:['Arrêté','err']
  };

  function setPill(el, text, kind){ if(!el) return; el.className='pill '+(kind||''); el.innerHTML='<i class="dot"></i> '+escapeHtml(text); }
  function pulsePill(el, state){
    if(!el) return;
    el.classList.remove('pulse-amber','pulse-green');
    if(state==='connected') el.classList.add('pulse-green');
    else if(state==='connecting' || state==='awaiting_link') el.classList.add('pulse-amber');
  }
  function escapeHtml(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function renderCodeBoxes(code){
    const el=$('#code'); if(!el) return;
    const s=String(code||'').replace(/[\s-]+/g,'').toUpperCase();
    el.innerHTML='';
    for(let i=0;i<8;i++){ const b=document.createElement('div'); b.className='code-box'; b.textContent=s.charAt(i)||'–'; el.appendChild(b); }
  }
  let clientUptimeMs = 0;
  function fmtUptime(ms){
    if(!ms || ms<0) ms = 0;
    const s = Math.floor(ms/1000);
    const h = Math.floor(s/3600);
    const m = Math.floor((s%3600)/60);
    const sec = s % 60;
    return h + ' h ' + String(m).padStart(2,'0') + ' min ' + String(sec).padStart(2,'0') + ' s';
  }

  setInterval(() => {
    clientUptimeMs += 1000;
    const el = $('#uptime');
    if (el) el.textContent = fmtUptime(clientUptimeMs);
  }, 1000);

  function renderStatus(st){
    currentStatus = Object.assign({}, currentStatus, st||{});
    if(st && st.uptimeMs != null) clientUptimeMs = st.uptimeMs;
    const state = st.state || st.status || 'needs_pairing';
    const l = LABELS[state] || [state,'warn'];
    setPill($('#botPill'), l[0], l[1]);
    setPill($('#pairStatusPill'), l[0], l[1]);
    pulsePill($('#botPill'), state);
    pulsePill($('#pairStatusPill'), state);
    var _pb=document.querySelector('.power-btn'), _pw=$('#powerWrap');
    if(_pb) _pb.classList.toggle('is-on', state==='connected');
    if(_pw) _pw.classList.toggle('is-connecting', state==='starting'||state==='waiting_socket'||state==='connecting'||state==='awaiting_link');
    $('#botStatus').textContent = l[0];
    $('#botDescription').textContent = st.message || (state==='connected' ? 'WhatsApp est connecté. Le bot répond dans vos groupes autorisés.' : 'Voici l’état de votre assistant.');
    $('#st-num') && ($('#st-num').textContent = st.number ? '+'+st.number : '—');
    if(st.number) $('#pairMsg').textContent = 'Compte : +'+st.number+' • État : '+l[0];
    if(state==='connected'){ $('#code-box').hidden=true; }
    try{ if(window.DJSettings) window.DJSettings.update({ whatsappNumber: st.number?'+'+st.number:'Non lié', whatsappStatus: l[0] }); }catch(e){}
    if(state==='connected' && !window.__ownProfileAsked){ window.__ownProfileAsked=true; send('profile:own:get'); }
    if(st.uptimeMs!=null) { clientUptimeMs = st.uptimeMs; $('#uptime').textContent = fmtUptime(clientUptimeMs); }
  }

  function renderStats(st){
    if(!st) return;
    try{ window.__djStats = Object.assign({}, window.__djStats||{}, st); }catch(e){}
    if(st.uptimeMs != null) clientUptimeMs = st.uptimeMs;
    $('#statCommands').textContent = (st.commandsTotal!=null)?String(st.commandsTotal):'—';
    $('#statSessions').textContent = (st.sessions!=null)?String(st.sessions):'—';
    const g = st.groups || {};
    $('#statGroupsOk').textContent = (g.authorized!=null)?String(g.authorized):'—';
    $('#statGroupsNo').textContent = (g.ignored!=null)?String(g.ignored):'—';
    if(st.uptimeMs!=null) { clientUptimeMs = st.uptimeMs; $('#uptime').textContent = fmtUptime(clientUptimeMs); }
    $('#runtimeMeta').textContent = 'Assistant sur votre téléphone';
    const _av=$('#appVersion'); if(_av) _av.textContent = 'DJOUSSE TECH MD';
    const _sa=$('#statAutomations'); if(_sa) _sa.textContent=(st.automationsActive!=null)?String(st.automationsActive):'—';
    const _mp=$('#botModePill'); if(_mp&&st.botMode){ const _self=st.botMode==='self'; _mp.classList.toggle('active', !_self); const _mt=$('#btnBotModeToggle'); if(_mt) _mt.classList.toggle('active', _self); }
    try{ document.querySelectorAll('[data-engine-status]').forEach(el=>{ el.textContent=st.status||'—'; }); document.querySelectorAll('[data-engine-node]').forEach(el=>{ el.textContent=st.nodeVersion||'—'; }); document.querySelectorAll('[data-engine-sessions]').forEach(el=>{ el.textContent=(st.sessions!=null)?String(st.sessions):'—'; }); document.querySelectorAll('[data-engine-commands]').forEach(el=>{ el.textContent=(st.commandsTotal!=null)?String(st.commandsTotal):'—'; }); }catch(e){}
    if(st.status) renderStatus({state: st.status, number: st.number, connection: st.connection, uptimeMs: st.uptimeMs});
  }

  function refreshStats(){ send('bot:stats:get'); send('bot:status:get'); send('sessions:list'); }
  const _btnRefreshStatus=$('#btnRefreshStatus'); if(_btnRefreshStatus) _btnRefreshStatus.addEventListener('click', ()=>{ refreshStats(); notify('Actualisation demandée.'); });

  // Sessions
  function renderSessions(list){
    const box = $('#sessionsList'); box.innerHTML='';
    if(!list || !list.length){ box.innerHTML='<div class="empty">Aucun appareil connecté.</div>'; return; }
    list.forEach(s=>{
      const row=document.createElement('div'); row.className='module';
      const label=(LABELS[s.status]&&LABELS[s.status][0])||s.status||'inconnu';
      row.innerHTML='<span class="module-ico">'+(window.DJIcon?window.DJIcon('smartphone',20):'')+'</span><span class="module-info"><b>+'+escapeHtml(s.number||s.key||'')+'</b><small>'+escapeHtml(label)+'</small></span>';
      const btn=document.createElement('button'); btn.className='danger-btn'; btn.textContent='Déconnecter'; btn.style.padding='8px 10px';
      btn.onclick=()=>{ if(!confirm('Déconnecter le compte +'+(s.number||s.key)+' ?')) return; btn.disabled=true; send('session:remove',{number:s.number||s.key}); };
      row.appendChild(btn); box.appendChild(row);
    });
  }
  function renderSettingsSessions(list){
    const box=$('#settingsSessionsList'); if(!box) return;
    box.innerHTML='';
    if(!list||!list.length){ box.innerHTML='<div class="empty">Aucun appareil connecté sur ce téléphone.</div>'; return; }
    list.forEach(s=>{
      const label=(LABELS[s.status]&&LABELS[s.status][0])||s.status||'inconnu';
      const row=moduleRow('smartphone', '+'+(s.number||s.key||''), 'État : '+label);
      const btn=document.createElement('button'); btn.className='danger-btn'; btn.style.padding='8px 10px'; btn.textContent='Déconnecter';
      btn.onclick=()=>{ if(!confirm('Déconnecter ce compte ? Vous devrez refaire une connexion pour que le bot l’utilise à nouveau.')) return; send('session:remove',{number:s.number||s.key}); };
      row.appendChild(btn); box.appendChild(row);
    });
  }
  $('#btn-refresh-sessions').addEventListener('click', ()=>send('sessions:list'));

  // Pairing
  $('#btn-pair').addEventListener('click', ()=>{
    const dial=$('#country-code').value||'237'; let raw=($('#phone-number').value||'').trim();
    let num = raw.replace(/\D/g,''); if(raw.startsWith('+')) num=raw.replace(/\D/g,''); else if(raw.startsWith('00')) num=raw.replace(/\D/g,'').slice(2); else num=dial+num.replace(/^0+/,'');
    if(num.length<8||num.length>15){ $('#pairMsg').textContent='Ce numéro semble incomplet. Vérifiez-le et réessayez.'; return; }
    $('#btn-pair').disabled=true; $('#code-box').hidden=false; renderCodeBoxes('');
    $('#pairMsg').textContent='Génération du code pour +'+num+'…';
    send('pair:request',{number:num}); send('bot:status:get');
    setTimeout(()=>{ $('#btn-pair').disabled=false; }, 8000);
  });
  $('#copyCode').addEventListener('click', async ()=>{
    const t=$('#code').textContent||''; try{ await navigator.clipboard.writeText(t); notify('Code copié.'); }catch(e){ notify('Copie impossible.'); }
  });

  // Groups (Phase 20)
  function renderGroups(list){
    groupsCache = Array.isArray(list)?list:[];
    const q=($('#groupSearch').value||'').toLowerCase().trim();
    const filtered = groupsCache.filter(g=>{ if(groupsFilter==='allowed'&&!g.enabled) return false; if(groupsFilter==='ignored'&&g.enabled) return false; return !q || (g.subject||'').toLowerCase().includes(q) || (g.jid||'').toLowerCase().includes(q); });
    const total=groupsCache.length, allowed=groupsCache.filter(g=>g.enabled).length;
    $('#groupsTotal').textContent='Total: '+total;
    $('#groupsAllowed').textContent='Autorisés: '+allowed;
    $('#groupsIgnored').textContent='Ignorés: '+(total-allowed);
    $('#statGroupsOk').textContent=String(allowed); $('#statGroupsNo').textContent=String(total-allowed);
    const box=$('#groupsList'); box.innerHTML='';
    if(!filtered.length){ box.innerHTML='<div class="empty">Aucun groupe trouvé. Synchronisez après connexion WhatsApp.</div>'; return; }
    filtered.forEach(g=>{
      const row=document.createElement('div'); row.className='group-row';
      const ico=document.createElement('div'); ico.className='group-ico';
      const letter=(g.subject||'G').trim().charAt(0).toUpperCase()||'G';
      if(g.pictureUrl){
        const img=document.createElement('img'); img.src=g.pictureUrl; img.alt=''; img.loading='lazy';
        img.onerror=()=>{ img.remove(); ico.textContent=letter; };
        ico.appendChild(img);
      } else ico.textContent=letter;
      const info=document.createElement('div'); info.className='group-info';
      const b=document.createElement('b'); b.textContent=g.subject||'Groupe sans nom';
      const s=document.createElement('small'); s.textContent=(g.participantCount||0)+' participants • '+(g.enabled?'Autorisé':'Ignoré par défaut');
      info.appendChild(b); info.appendChild(s);
      const actions=document.createElement('div'); actions.style.display='flex'; actions.style.gap='8px'; actions.style.alignItems='center';
      const protBtn=document.createElement('button'); protBtn.className='secondary-btn'; protBtn.style.padding='6px 8px'; protBtn.style.fontSize='10px'; protBtn.textContent='Protections';
      protBtn.onclick=()=>openProtections(g);
      const tog=document.createElement('button'); tog.className='toggle'+(g.enabled?' on':''); tog.setAttribute('aria-label','Autoriser le groupe'); tog.setAttribute('aria-pressed', g.enabled?'true':'false');
      tog.onclick=()=>{ tog.disabled=true; send('groups:set',{jid:g.jid, enabled:!g.enabled}); };
      actions.appendChild(protBtn); actions.appendChild(tog);
      row.appendChild(ico); row.appendChild(info); row.appendChild(actions); box.appendChild(row);
    });
  }
  function requestGroups(){ send('groups:get'); }
  $('#btnSyncGroups').addEventListener('click', ()=>{ notify('Synchronisation des groupes…'); send('groups:sync'); });
  $('#groupSearch').addEventListener('input', ()=>renderGroups(groupsCache));
  $$('[data-group-filter]').forEach(b=>b.addEventListener('click', ()=>{ groupsFilter=b.dataset.groupFilter; $$('[data-group-filter]').forEach(x=>x.classList.toggle('active', x===b)); renderGroups(groupsCache); }));

  // Protections per group
  function openProtections(g){
    currentProtectionJid = g.jid;
    $('#protectionsPanel').classList.add('show'); $('#protectionsPanel').setAttribute('aria-hidden','false');
    $('#protectionsTitle').textContent = 'Protections — ' + (g.subject||'Groupe');
    $('#protectionsHint').textContent = g.enabled ? 'Groupe autorisé : les protections actives peuvent agir.' : 'Groupe ignoré : autorisez-le dans Mes Groupes pour que ces protections agissent.';
    $('#protectionsList').innerHTML = '<div class="empty">Chargement des protections…</div>';
    try{renderProtectionCommands();}catch(e){}
    send('protections:get', { jid: g.jid });
    send('groups:detail', { jid: g.jid });
  }
  $('#btnCloseProtections').addEventListener('click', ()=>{ closeSheetEl($('#protectionsPanel')); currentProtectionJid=null; });
  $('#protectionsBackdrop').addEventListener('click', ()=>{ closeSheetEl($('#protectionsPanel')); currentProtectionJid=null; });
  function renderProtections(jid, list){
    if(currentProtectionJid && jid !== currentProtectionJid) return;
    const box=$('#protectionsList'); box.innerHTML='';
    if(!Array.isArray(list) || !list.length){ box.innerHTML='<div class="empty">Aucune protection disponible.</div>'; return; }
    list.forEach(p=>{
      const row=document.createElement('div'); row.className='module';
      row.innerHTML='<span class="module-ico" style="display:grid;place-items:center;color:var(--cyan)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></span><span class="module-info"><b>'+escapeHtml(p.label||p.key)+'</b><small>'+escapeHtml(p.desc||'')+'</small></span>';
      const tog=document.createElement('button'); tog.className='toggle'+(p.enabled?' on':''); tog.setAttribute('aria-pressed', p.enabled?'true':'false');
      tog.onclick=()=>{ tog.disabled=true; send('protections:set', { jid, key:p.key, enabled: !p.enabled }); };
      row.appendChild(tog); box.appendChild(row);
    });
  }

  // Owner settings (reglés dans l'ecran Automatisations)
  on('owner:settings:set:result', (p)=>{ if(!p||!p.ok){ notify('Réglage non appliqué, réessayez.'); send('owner:settings:get'); } else { notify('Réglage mis à jour.'); } });

  const PROTECTION_COMMANDS_UI = [
    {name:'addword', desc:'Ajoute un mot à la liste interdite', arg:'Mot à ajouter', placeholder:'ex: spam'},
    {name:'antibadword', desc:'Active/désactive l\'anti-mot interdit', arg:'Option', placeholder:'on / off'},
    {name:'antibot', desc:'Active/désactive l\'anti-bot', arg:'Option', placeholder:'on / off'},
    {name:'anticontact', desc:'Active/désactive l\'anti-contact', arg:'Option', placeholder:'on / off'},
    {name:'antidelete', desc:'Active/désactive l\'anti-delete', arg:'Option', placeholder:'on / off'},
    {name:'antidocument', desc:'Active/désactive l\'anti-document', arg:'Option', placeholder:'on / off'},
    {name:'antiflood', desc:'Active/désactive l\'anti-flood', arg:'Option', placeholder:'on / off'},
    {name:'antiforward', desc:'Active/désactive l\'anti-transfert', arg:'Option', placeholder:'on / off'},
    {name:'antilink', desc:'Active/désactive l\'anti-lien', arg:'Option', placeholder:'on / off'},
    {name:'antilive', desc:'Active/désactive l\'anti-live', arg:'Option', placeholder:'on / off'},
    {name:'antimedia', desc:'Active/désactive l\'anti-média', arg:'Option', placeholder:'on / off'},
    {name:'antipoll', desc:'Active/désactive l\'anti-sondage', arg:'Option', placeholder:'on / off'},
    {name:'antispam', desc:'Active/désactive l\'anti-spam', arg:'Option', placeholder:'on / off'},
    {name:'antistatus', desc:'Active/désactive l\'anti-statut', arg:'Option', placeholder:'on / off'},
    {name:'antisticker', desc:'Active/désactive l\'anti-sticker', arg:'Option', placeholder:'on / off'},
    {name:'antitag', desc:'Active/désactive l\'anti-tag', arg:'Option', placeholder:'on / off'},
    {name:'antivirtex', desc:'Active/désactive l\'anti-virtex', arg:'Option', placeholder:'on / off'},
    {name:'antivoice', desc:'Active/désactive l\'anti-vocal', arg:'Option', placeholder:'on / off'},
    {name:'blacklist', desc:'Gère la blacklist', arg:'Action/numéro', placeholder:'add 237... / remove 237... / list'},
    {name:'numero', desc:'Action sur numéro (selon commande)', arg:'Argument', placeholder:'numéro / option'},
    {name:'protection', desc:'Affiche/configure les protections', arg:'Option', placeholder:'status / on / off'},
    {name:'removeword', desc:'Retire un mot interdit', arg:'Mot', placeholder:'ex: spam'},
    {name:'resetwarn', desc:'Réinitialise les avertissements', arg:'Cible', placeholder:'@user / numéro'},
    {name:'scamcheck', desc:'Vérifie un numéro/texte suspect', arg:'Entrée', placeholder:'numéro ou texte'},
    {name:'warn', desc:'Avertit un membre', arg:'Cible/raison', placeholder:'@user raison'},
    {name:'warnings', desc:'Affiche les avertissements', arg:'Cible', placeholder:'@user / numéro (optionnel)'},
    {name:'warnlimit', desc:'Définit la limite d\'avertissements', arg:'Nombre', placeholder:'ex: 3'},
    {name:'whitelist', desc:'Gère la whitelist', arg:'Action/numéro', placeholder:'add 237... / remove 237... / list'}
  ];

  function renderProtectionCommands(){
    const box = $('#protectionCommandsList'); if(!box) return;
    box.innerHTML='';
    PROTECTION_COMMANDS_UI.forEach(c=>{
      const row=document.createElement('div'); row.className='module'; row.style.flexDirection='column'; row.style.alignItems='stretch';
      const top=document.createElement('div'); top.style.display='flex'; top.style.alignItems='center'; top.style.gap='10px';
      top.innerHTML='<span class="module-ico" style="display:grid;place-items:center;color:var(--cyan)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z"/></svg></span><div class="module-info" style="flex:1"><div class="module-name"></div><div class="module-desc"></div></div>';
      top.querySelector('.module-name').textContent = '.'+c.name;
      top.querySelector('.module-desc').textContent = c.desc;
      const run=document.createElement('button'); run.className='secondary-btn'; run.style.padding='6px 10px'; run.style.fontSize='10px'; run.textContent='Exécuter';
      top.appendChild(run);
      const inputWrap=document.createElement('div'); inputWrap.style.marginTop='8px';
      const inp=document.createElement('input'); inp.className='search'; inp.style.width='100%'; inp.placeholder=c.placeholder||''; inp.autocomplete='off';
      inputWrap.appendChild(inp);
      run.onclick=()=>{
        if(!currentProtectionJid){ notify('Ouvre un groupe d\'abord.'); return; }
        run.disabled=true;
        send('command:exec', { jid: currentProtectionJid, command: c.name, args: (inp.value||'').trim() });
        setTimeout(()=>{ run.disabled=false; }, 1200);
      };
      row.appendChild(top); row.appendChild(inputWrap); box.appendChild(row);
    });
  }
  on('command:exec:result', (p)=>{ if(!p) return; if(p.command) pushCmdHistory('.'+String(p.command).replace(/^\./,'')); if(p.ok) notify('Commande envoyée.'); else notify('Commande impossible pour le moment. Réessayez.'); });

  // Modules / commands
  let modulesFilter='all';
  function getCmdFavorites(){ try{ const v=JSON.parse(localStorage.getItem('dj_favorites')||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } }
  function toggleCmdFavorite(key){ try{ let v=getCmdFavorites(); const i=v.indexOf(key); if(i===-1) v.push(key); else v.splice(i,1); localStorage.setItem('dj_favorites', JSON.stringify(v)); }catch(e){} }
  function getCmdHistory(){ try{ const v=JSON.parse(localStorage.getItem('dj_cmd_history')||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } }
  function pushCmdHistory(cmd){ try{ const h=getCmdHistory().filter(x=>x.cmd!==cmd); h.unshift({cmd:cmd, ts:Date.now()}); localStorage.setItem('dj_cmd_history', JSON.stringify(h.slice(0,20))); renderCmdHistory(); }catch(e){} }
  function renderCmdHistory(){
    const box=$('#cmdHistoryList'); if(!box) return;
    const h=getCmdHistory();
    box.innerHTML='';
    if(!h.length){ box.innerHTML='<div class="empty">Aucune exécution récente enregistrée sur cet appareil.</div>'; return; }
    h.slice(0,8).forEach(item=>{
      const row=moduleRow('clock', item.cmd, new Date(item.ts||Date.now()).toLocaleString());
      const use=smallBtn('Réutiliser'); use.onclick=()=>{ const inp=$('#manualCmdInput'); if(inp) inp.value=item.cmd; notify('Commande placée dans le terminal.'); };
      row.appendChild(use); box.appendChild(row);
    });
  }
  function renderModules(list){
    const q=($('#moduleSearch').value||'').toLowerCase().trim();
    const src = Array.isArray(list)&&list.length?list:(window.DJS_CATALOG||[]).map(c=>({name:c.name,category:c.cat,description:c.desc,statusText:c.statusText}));
    const favs=getCmdFavorites();
    const filtered = src.filter(m=>{
      const nm=((m.name||m.id||'')+'').replace(/^\./,'').toLowerCase();
      if(modulesFilter==='fav' && favs.indexOf(nm)===-1) return false;
      return !q || nm.includes(q) || (m.description||'').toLowerCase().includes(q) || (m.category||'').toLowerCase().includes(q);
    });
    const box=$('#moduleList'); box.innerHTML='';
    if(!filtered.length){ box.innerHTML='<div class="empty">'+(modulesFilter==='fav'?'Aucune commande favorite pour le moment. Touchez l’étoile d’une commande pour l’ajouter.':'Aucune commande trouvée.')+'</div>'; return; }
    filtered.slice(0,300).forEach(m=>{
      const rawName=((m.name||m.id||'commande')+'');
      const key=rawName.replace(/^\./,'').toLowerCase();
      const row=document.createElement('div'); row.className='module';
      row.innerHTML='<span class="module-ico">'+(window.DJIcon?window.DJIcon('terminal',20):'')+'</span><span class="module-info"><b>'+escapeHtml(rawName)+'</b><small>'+escapeHtml(m.description||'')+' '+(m.category?'<span style="color:var(--cyan)">• '+escapeHtml(m.category)+'</span>':'')+'</small></span>';
      const star=document.createElement('button'); star.className='icon-btn cmd-fav'+(favs.indexOf(key)!==-1?' is-fav':''); star.setAttribute('aria-label','Basculer en favori'); star.innerHTML=window.DJIcon?window.DJIcon('star',18):'★';
      star.onclick=()=>{ toggleCmdFavorite(key); renderModules(window.__modulesCache||[]); };
      const btn=document.createElement('button'); btn.className='secondary-btn'; btn.style.padding='6px 10px'; btn.textContent='Copier';
      btn.onclick=()=>{ const t=rawName.startsWith('.')?rawName:'.'+rawName; navigator.clipboard && navigator.clipboard.writeText(t).then(()=>notify('Commande copiée.')); };
      row.appendChild(star); row.appendChild(btn); box.appendChild(row);
    });
  }
  function requestModules(){ send('modules:get'); }
  $('#moduleSearch').addEventListener('input', ()=>renderModules(window.__modulesCache||[]));
  $$('[data-modules-filter]').forEach(b=>b.addEventListener('click', ()=>{ modulesFilter=b.dataset.modulesFilter; $$('[data-modules-filter]').forEach(x=>x.classList.toggle('active', x===b)); renderModules(window.__modulesCache||[]); }));
  const _btnManual=$('#btnManualCmd'); if(_btnManual) _btnManual.addEventListener('click', ()=>{
    const inp=$('#manualCmdInput'); const raw=((inp&&inp.value)||'').trim(); if(!raw){ notify('Tapez une commande, par exemple : menu'); return; }
    const clean=raw.replace(/^[.!#/]+/,'');
    const sp=clean.indexOf(' '); const name=(sp===-1?clean:clean.slice(0,sp)).toLowerCase(); const args=sp===-1?'':clean.slice(sp+1).trim();
    if(!name){ notify('Commande invalide.'); return; }
    send('command:exec', { command:name, args:args });
    notify('Exécution de .'+name+'…');
    _btnManual.disabled=true; inp.disabled=true; setTimeout(()=>{ _btnManual.disabled=false; inp.disabled=false; }, 1800);
  });
  renderCmdHistory();
  document.addEventListener('focusin', (e)=>{ const t=e.target; if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT')){ setTimeout(()=>{ try{ t.scrollIntoView({block:'center', behavior:'smooth'}); }catch(err){} }, 380); } });

  // Logs
  function logFriendly(msg){
    const s=String(msg);
    if(/pair|qr/i.test(s)) return 'Demande de connexion à WhatsApp';
    if(/logged out|logout/i.test(s)) return 'Compte déconnecté de WhatsApp';
    if(/connected|connection open|ready/i.test(s)) return 'Connexion rétablie';
    if(/connection closed|connection lost|disconnect/i.test(s)) return 'Connexion perdue';
    if(/message|msg/i.test(s)) return 'Nouveau message reçu';
    if(/command/i.test(s)) return 'Commande traitée';
    if(/group/i.test(s)) return 'Groupes synchronisés';
    if(/start|boot/i.test(s)) return 'Bot démarré';
    if(/stop|shutdown/i.test(s)) return 'Bot arrêté';
    if(/error|err|fail|crash/i.test(s)) return 'Un souci est survenu';
    if(/warn|attention/i.test(s)) return 'Point d’attention';
    return 'Le bot a travaillé';
  }
  function parseLogLine(line){
    const s=String(line); const m=s.match(/^\[(.*?)\]\s*(.*)$/);
    return { time:m?m[1]:'', msg:m?m[2]:s };
  }
  function renderLogs(lines){
    const q=($('#logSearch').value||'').toLowerCase().trim();
    const box=$('#logList'); const raw=$('#logRawList');
    if(box) box.innerHTML='';
    if(raw) raw.innerHTML='';
    const arr = Array.isArray(lines)?lines:[];
    const filtered = arr.filter(l=>!q || String(l).toLowerCase().includes(q)).slice(-200);
    if(!filtered.length){ if(box) box.innerHTML='<div class="empty">Rien pour le moment.</div>'; return; }
    filtered.forEach(line=>{
      const { time, msg } = parseLogLine(line);
      const friendly = logFriendly(msg);
      if(box){
        const row=document.createElement('div'); row.className='log';
        row.innerHTML='<span class="log-time">'+escapeHtml(time)+'</span><span class="log-message">'+escapeHtml(friendly)+'</span>';
        box.appendChild(row);
      }
      if(raw){
        let lvl='INFO', cls='info'; if(/error|err|echec|fail|crash/i.test(msg)){lvl='ERR';cls='err';} else if(/warn|attention/i.test(msg)){lvl='WARN';cls='warn';}
        const row=document.createElement('div'); row.className='log';
        row.innerHTML='<span class="log-time">'+escapeHtml(time)+'</span><span class="log-level '+cls+'">'+lvl+'</span><span class="log-message">'+escapeHtml(msg)+'</span>';
        raw.appendChild(row);
      }
    });
    if(box) box.scrollTop = box.scrollHeight;
    if(raw) raw.scrollTop = raw.scrollHeight;
  }
  $('#btnRefreshLogs').addEventListener('click', ()=>send('bot:logs:get'));
  $('#logSearch').addEventListener('input', ()=>renderLogs(window.__logsCache||[]));

  // Settings
  // Settings
  const _btnResetSessions=$('#btn-reset-sessions'); if(_btnResetSessions) _btnResetSessions.addEventListener('click', ()=>{ if(confirm('Déconnecter tous les appareils de ce téléphone ?')) send('session:reset'); });

  // Premium / Billing (paiements RÉELS désactivés pour le moment)
  const PAYMENTS_ENABLED = false;
  function renderPremium(status){
    const plan = (status && status.plan) ? status.plan : 'FREE';
    setPill($('#premiumPill'), plan, 'ok');
    const msg = $('#premiumStatusText');
    if(msg) msg.textContent = 'Formule actuelle : ' + plan + '. Les abonnements arrivent bientôt.';
  }
  async function syncPremiumFromBilling(notifyUser){
    if(!PAYMENTS_ENABLED){ if(notifyUser) notify('Les abonnements arrivent bientôt.'); return; }
  }
  $('#btn-buy-monthly').addEventListener('click', ()=>notify('Les abonnements arrivent bientôt.'));
  $('#btn-buy-yearly').addEventListener('click', ()=>notify('Les abonnements arrivent bientôt.'));
  $('#btn-restore-purchases').addEventListener('click', ()=>notify('Les abonnements arrivent bientôt.'));
  on('premium:status', (p)=>{ renderPremium(p||{plan:'FREE'}); });

  // Node events
  on('node:ready', ()=>{ notify('Le bot est prêt.'); refreshStats(); requestGroups(); requestModules(); send('bot:logs:get');; });
  on('bot:status', (p)=>{ renderStatus(p||{}); });
  on('bot:stats', (p)=>{ renderStats(p||{}); });
  on('bot:sessions', (p)=>{ renderSessions((p&&p.sessions)||[]); try{ renderSettingsSessions((p&&p.sessions)||[]); }catch(e){} if(p&&p.total!=null) $('#statSessions').textContent=String(p.total); });
  on('session:removed', ()=>{ notify('Appareil déconnecté.'); send('sessions:list'); send('bot:status:get'); });
  on('session:reset:done', ()=>{ notify('Tous les appareils ont été déconnectés.'); refreshStats(); requestGroups(); });
  on('bot:log', (p)=>{ if(!p||!p.line) return; window.__logsCache=window.__logsCache||[]; window.__logsCache.push(p.line); if(window.__logsCache.length>400) window.__logsCache=window.__logsCache.slice(-400); if($('#screen-logs').classList.contains('active')) renderLogs(window.__logsCache); });
  on('bot:logs', (p)=>{ window.__logsCache=(p&&p.lines)||[]; renderLogs(window.__logsCache); });
  on('pair:code', (p)=>{ $('#btn-pair').disabled=false; $('#code-box').hidden=false; renderCodeBoxes(p.code||''); $('#pairMsg').textContent='Code de connexion pour +'+(p.number||'')+'. Saisissez-le dans WhatsApp.'; notify('Code de connexion reçu.'); });
  on('pair:error', (p)=>{ $('#btn-pair').disabled=false; $('#pairMsg').textContent='Connexion impossible pour le moment. Réessayez dans quelques minutes.'; notify('Connexion impossible pour le moment.'); });
  on('groups:list', (p)=>{ if(p && p.error) notify(p.error); renderGroups((p&&p.groups)||[]); if(p&&p.summary){ $('#statGroupsOk').textContent=String(p.summary.authorized||0); $('#statGroupsNo').textContent=String(p.summary.ignored||0);} });
  on('groups:set:result', (p)=>{ 
    if(p&&p.ok){ 
      notify(p.enabled?'Groupe autorisé.':'Groupe ignoré.'); 
      if(currentProtectionJid && p.jid===currentProtectionJid){ $('#protectionsHint').textContent = p.enabled ? 'Groupe autorisé : les protections actives peuvent agir.' : 'Groupe ignoré : autorisez-le dans Mes Groupes pour que ces protections agissent.'; }
    } else { notify('Action impossible pour le moment. Réessayez.'); requestGroups(); } 
  });
  on('protections:list', (p)=>{ if(p&&p.error) notify(p.error); renderProtections(p.jid, (p&&p.protections)||[]); });
  on('protections:set:result', (p)=>{ if(!p||!p.ok){ notify('Réglage non appliqué, réessayez.'); if(currentProtectionJid) send('protections:get',{jid:currentProtectionJid}); } else { notify('Protection mise à jour.'); } });
  on('modules:list', (p)=>{ window.__modulesCache=(p&&p.modules)||[]; renderModules(window.__modulesCache); if(p&&p.total!=null) $('#statCommands').textContent=String(p.total); });

  // ---- Integration Lot 5 terminee : controle bot, evenements, communautes, chaines, automatisations, extensions ----
  function fmtBytes(n){ n=Number(n||0); if(!n) return '0 o'; const u=['o','Ko','Mo','Go']; let i=0; while(n>=1024&&i<u.length-1){ n/=1024; i++; } return n.toFixed(i===0?0:1)+' '+u[i]; }
  function friendlyError(e){ const m=String(e||''); if(/connection closed|not connected/i.test(m)) return 'WhatsApp n’est pas connecté. Touchez « Démarrer » sur l’écran d’accueil, attendez la connexion, puis réessayez.'; if(/ECONNREFUSED|ETIMEDOUT|ENOTFOUND|network|fetch failed/i.test(m)) return 'Connexion impossible pour le moment. Vérifiez votre réseau et réessayez.'; return 'Action impossible pour le moment. Réessayez.'; }
  function moduleRow(icon, title, sub, imgUrl){
    const row=document.createElement('div'); row.className='module';
    const ico=document.createElement('span'); ico.className='module-ico';
    if(imgUrl){
      const img=document.createElement('img'); img.src=imgUrl; img.alt=''; img.loading='lazy';
      img.onerror=function(){ img.remove(); ico.innerHTML=window.DJIcon?window.DJIcon(icon,20):''; };
      ico.appendChild(img);
    } else ico.innerHTML=window.DJIcon?window.DJIcon(icon,20):'';
    const info=document.createElement('span'); info.className='module-info';
    const b=document.createElement('b'); b.textContent=title||''; b.title=title||'';
    const sm=document.createElement('small'); sm.textContent=sub||'';
    info.appendChild(b); info.appendChild(sm);
    row.appendChild(ico); row.appendChild(info);
    return row;
  }
  function smallBtn(label){ const b=document.createElement('button'); b.className='secondary-btn'; b.style.padding='6px 8px'; b.style.fontSize='10px'; b.textContent=label; return b; }

  // Evenements recents (accueil)
  let eventsCache=[];
  function renderEvents(){
    const box=$('#eventsList'); if(!box) return;
    box.innerHTML='';
    if(!eventsCache.length){ box.innerHTML='<div class="empty">Aucun événement reçu pour le moment.</div>'; return; }
    eventsCache.slice(0,12).forEach(ev=>{
      const d=ev.ts?new Date(ev.ts):null;
      const when=d?String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'):'';
      const ic=ev.level==='err'?'ban':(ev.level==='ok'?'circle-check':(ev.level==='warn'?'bell':'info'));
      box.appendChild(moduleRow(ic, ev.title||ev.type||'Événement', ((ev.detail||'')+(when?' • '+when:''))));
    });
  }
  on('bot:event', (p)=>{ if(!p) return; eventsCache.unshift(p); if(eventsCache.length>60) eventsCache.length=60; renderEvents(); });
  on('events:list', (p)=>{ eventsCache=(p&&p.events)||[]; renderEvents(); });
  const _btnEvents=$('#btnRefreshEvents'); if(_btnEvents) _btnEvents.addEventListener('click', ()=>send('events:get'));

  // Controle du bot (accueil)
  const _bStart=$('#btnBotStart'); if(_bStart) _bStart.onclick=()=>{
    _bStart.disabled=true; setTimeout(()=>{ _bStart.disabled=false; },3000);
    if(window.__botServiceRunning){
      if(confirm('Arrêter le bot ? Vos données restent sur ce téléphone.')){ send('bot:stop'); notify('Arrêt du bot…'); }
      return;
    }
    send('bot:start'); notify('Démarrage du bot demandé…');
  };
  const _mPill=$('#botModePill'); if(_mPill) _mPill.onclick=()=>{ const cur=(window.__djStats&&window.__djStats.botMode)||'public'; if(cur==='self') send('bot:mode:set',{mode:'public'}); };
  const _bStop=$('#btnBotStop'); if(_bStop) _bStop.onclick=()=>{ if(confirm('Arrêter le bot ? Vos données restent sur ce téléphone.')){ send('bot:stop'); notify('Arrêt du bot…'); } };
  const _bRestart=$('#btnBotRestart'); if(_bRestart) _bRestart.onclick=()=>{ _bRestart.disabled=true; send('bot:restart'); notify('Redémarrage du bot demandé…'); setTimeout(()=>{ _bRestart.disabled=false; },4000); };
  const _bMode=$('#btnBotModeToggle'); if(_bMode) _bMode.onclick=()=>{
    const cur=(window.__djStats&&window.__djStats.botMode)||'public';
    send('bot:mode:set', { mode: cur==='self'?'public':'self' });
  };
  on('bot:control:result', (p)=>{ if(!p) return; notify(p.ok?'Action effectuée.':'Action impossible pour le moment. Réessayez.'); refreshStats(); });
  on('bot:mode:result', (p)=>{ if(!p||!p.ok){ notify('Réglage non appliqué, réessayez.'); return; } notify('Mode du bot : '+(p.mode==='self'?'Personnel':'Public')); refreshStats(); send('automations:get'); });
  on('bot:language:result', (p)=>{ if(p&&p.ok){ try{localStorage.setItem('dj_bot_lang', p.lang);}catch(e){} notify('Langue enregistrée. Le bot répondra dans la langue choisie.'); } else notify('Réglage non appliqué, réessayez.'); });
  on('bot:engineReady', (p)=>{ if(p&&p.commandsTotal!=null) $('#statCommands').textContent=String(p.commandsTotal); refreshStats(); });
  on('bot:fatal', (p)=>{ notify('Le bot a rencontré un problème. Touchez Redémarrer.'); const d=$('#botDescription'); if(d) d.textContent='Le bot a rencontré un problème. Touchez Redémarrer sur l’écran d’accueil.'; });
  on('update:progress', (p)=>{ if(window.DJUpdates) window.DJUpdates.onProgress(p||{}); });
  on('update:download:result', (p)=>{ if(window.DJUpdates) window.DJUpdates.onDownloadResult(p||{}); });

  // Communautes
  function fmtCount(n){ n=Number(n)||0; try{ return n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g,' '); }catch(e){ return String(n); } }
  function channelRoleLabel(role){ const r=String(role||'').toUpperCase(); return ({SUBSCRIBER:'Suivi',GUEST:'Non suivi',ADMIN:'Admin',OWNER:'Propriétaire'})[r] || (r ? r.charAt(0)+r.slice(1).toLowerCase() : 'Statut inconnu'); }
  function renderCommunities(p){
    const box=$('#communitiesList'); if(!box) return;
    const st=$('#communitiesState'); if(st) st.textContent=(p&&p.connected)?'Connecté à WhatsApp':'WhatsApp non connecté';
    box.innerHTML='';
    if(p&&p.error){ box.innerHTML='<div class="empty">'+escapeHtml(friendlyError(p.error))+'</div>'; return; }
    const list=(p&&p.communities)||[];
    if(!list.length){ box.innerHTML='<div class="empty">'+((p&&p.offline)?'WhatsApp n’est pas connecté. Touchez « Démarrer » sur l’écran d’accueil, attendez la connexion, puis revenez ici.':'Aucune communauté reçue pour le moment. Si votre compte en possède, touchez Actualiser.')+'</div>'; return; }
    list.forEach(c=>{
      const groups=(c.linkedGroups||[]).map(g=>g.subject).filter(Boolean);
      const sub=[(c.participantCount||0)+' participants', groups.length+' groupe(s) lié(s)'].join(' · ');
      const row=moduleRow('globe', c.subject||'Communauté', sub, c.pictureUrl);
      if(groups.length){
        const info=row.querySelector('.module-info');
        const sm=document.createElement('small'); sm.className='community-groups'; sm.textContent=groups.join(', ');
        if(info) info.appendChild(sm);
      }
      box.appendChild(row);
    });
  }
  on('communities:list', (p)=>renderCommunities(p||{}));
  const _bComm=$('#btnRefreshCommunities'); if(_bComm) _bComm.onclick=()=>{ notify('Actualisation de vos communautés…'); send('communities:get'); };

  // Chaines WhatsApp
  function renderChannels(p){
    const box=$('#channelsList'); if(!box) return;
    const st=$('#channelsState');
    if(st) st.textContent = !p ? 'Chargement…' : ((p.connected?'Connecté':'WhatsApp non connecté') + (p.autoCapture?' · détection automatique':''));
    box.innerHTML='';
    const list=(p&&p.channels)||[];
    if(!list.length){
      box.innerHTML='<div class="empty">Aucune chaîne pour le moment. Les chaînes que vous suivez apparaîtront ici dès que le bot les verra, ou ajoutez-en une par lien ci-dessus.</div>';
      return;
    }
    list.forEach(c=>{
      const card=document.createElement('div'); card.className='channel-row';
      const ava=document.createElement('div'); ava.className='channel-ava';
      if(typeof c.pictureUrl==='string' && c.pictureUrl){
        const img=document.createElement('img'); img.src=c.pictureUrl; img.alt=''; img.loading='lazy';
        img.onerror=()=>{ img.remove(); ava.innerHTML=window.DJIcon?window.DJIcon('megaphone',20):''; };
        ava.appendChild(img);
      } else ava.innerHTML=window.DJIcon?window.DJIcon('megaphone',20):'';
      const info=document.createElement('div'); info.className='channel-info';
      const name=document.createElement('b'); name.textContent=c.name||'Chaîne'; name.title=c.name||'';
      const meta=document.createElement('small'); meta.className='channel-meta';
      meta.textContent=[c.subscribers?fmtCount(c.subscribers)+' abonnés':null, channelRoleLabel(c.role), c.muted?'Muet':null].filter(Boolean).join(' · ');
      info.appendChild(name); info.appendChild(meta);
      if(c.description){ const desc=document.createElement('small'); desc.className='channel-desc'; desc.textContent=c.description; desc.title=c.description; info.appendChild(desc); }
      const acts=document.createElement('div'); acts.className='channel-actions';
      [['Suivre','follow'],['Ne plus suivre','unfollow'],[c.muted?'Son':'Muet', c.muted?'unmute':'mute'],['Retirer','removeLocal']].forEach(function(pair){
        const b=document.createElement('button'); b.type='button'; b.className='chip-btn'; b.textContent=pair[0];
        b.onclick=()=>{ b.disabled=true; send('channels:action', { jid:c.jid, action:pair[1] }); setTimeout(()=>{ b.disabled=false; },1500); };
        acts.appendChild(b);
      });
      info.appendChild(acts);
      card.appendChild(ava); card.appendChild(info); box.appendChild(card);
    });
  }
  on('channels:list', (p)=>renderChannels(p||{}));
  on('own:profile', (p)=>{ if(!p || !p.ok) return;
    try{ if(p.name && !localStorage.getItem('dj_profile_name')) localStorage.setItem('dj_profile_name', String(p.name).slice(0,40)); }catch(e){}
    try{ if(p.pictureUrl && localStorage.getItem('dj_profile_photo_custom')!=='1' && window.DJProfile) window.DJProfile.setPhoto(p.pictureUrl); }catch(e){}
  });


  // Automatisations
  function renderAutomations(p){
    const box=$('#automationsList'); if(!box) return;
    const st=$('#automationsState'); if(st) st.textContent='Connecté';
    if(!p||p.error){ box.innerHTML='<div class="empty">Automatisations indisponibles : '+escapeHtml((p&&p.error)||'réponse vide')+'</div>'; return; }
    const pill=$('#automationsModePill'); if(pill){ pill.innerHTML='<i class="dot"></i> Mode '+(p.mode==='self'?'Privé':'Public'); pill.className='pill '+(p.mode==='self'?'warn':'ok'); }
    box.innerHTML='';
    const head=document.createElement('div'); head.className='page-intro';
    head.textContent=(p.groupWelcomeCount||0)+' groupe(s) avec message de bienvenue • '+(p.groupGoodbyeCount||0)+' avec message de départ • '+(p.totalGroups||0)+' groupe(s) suivi(s). Les protections par groupe se règlent dans Mes Groupes, via le bouton Protections.';
    box.appendChild(head);
    (p.settings||[]).forEach(item=>{
      const row=moduleRow('zap', item.label||item.key, item.desc||'');
      const tog=document.createElement('button'); tog.className='toggle'+(item.enabled?' on':''); tog.setAttribute('aria-pressed', item.enabled?'true':'false');
      tog.onclick=()=>{ tog.disabled=true; send('owner:settings:set', { key:item.key, enabled:!item.enabled }); };
      row.appendChild(tog); box.appendChild(row);
    });
    const rRow=moduleRow('sparkles','Réaction aux statuts WhatsApp','Emoji utilisé par l’auto-réaction (laisser vide = aléatoire)');
    const rInp=document.createElement('input'); rInp.className='search'; rInp.style.width='110px'; rInp.placeholder=(p.statusReaction&&p.statusReaction!=='random')?p.statusReaction:'random';
    const rBtn=smallBtn('Appliquer'); rBtn.onclick=()=>{ send('automations:set', { type:'status_reaction', value:(rInp.value||'').trim()||'random' }); };
    rRow.appendChild(rInp); rRow.appendChild(rBtn); box.appendChild(rRow);
    (p.nightSchedules||[]).forEach(ns=>{
      const row=moduleRow('moon', ns.subject||'Groupe', ns.start+' → '+ns.end+' ('+(ns.tz||'Africa/Douala')+')');
      const tog=document.createElement('button'); tog.className='toggle'+(ns.enabled?' on':''); tog.setAttribute('aria-pressed', ns.enabled?'true':'false');
      tog.onclick=()=>{ tog.disabled=true; send('automations:set', { type:'modenuit_toggle', jid:ns.jid, enabled:!ns.enabled }); };
      row.appendChild(tog); box.appendChild(row);
    });
    function customRow(title, desc) {
      const row = moduleRow('settings', title, desc);
      const acts = document.createElement('div'); acts.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center';
      row.appendChild(acts); box.appendChild(row);
      return acts;
    }
    function txtInput(ph, val, w) { const i = document.createElement('input'); i.className = 'search'; i.placeholder = ph || ''; if (val) i.value = val; if (w) i.style.width = w; return i; }
    const pfActs = customRow('Préfixe des commandes', 'Symbole actuel : ' + (p.prefix || '.'));
    const pfInp = txtInput('Préfixe (ex. .)', p.prefix || '.', '90px');
    const pfBtn = smallBtn('Sauver'); pfBtn.onclick = () => send('owner:setprefix', { value: pfInp.value.trim() });
    pfActs.appendChild(pfInp); pfActs.appendChild(pfBtn);
    const bioActs = customRow('Bio du bot', 'Texte affiché sous le nom du bot');
    const bioInp = txtInput('Votre bio', '', '220px');
    const bioBtn = smallBtn('Sauver'); bioBtn.onclick = () => send('owner:setbio', { value: bioInp.value.trim() });
    bioActs.appendChild(bioInp); bioActs.appendChild(bioBtn);
    const stActs = customRow('Publier un statut', 'Publie un statut texte immédiatement');
    const stInp = txtInput('Texte du statut', '', '260px');
    const stBtn = smallBtn('Publier'); stBtn.onclick = () => send('owner:setstatus', { value: stInp.value.trim() });
    stActs.appendChild(stInp); stActs.appendChild(stBtn);
    const ppActs = customRow('Photo de profil du bot', 'Image choisie sur cet appareil, ou reprise de votre photo actuelle');
    const ppFile = document.createElement('input'); ppFile.type = 'file'; ppFile.accept = 'image/*'; ppFile.style.display = 'none';
    const ppBtn = smallBtn('Choisir une image…'); ppBtn.onclick = () => ppFile.click();
    ppFile.addEventListener('change', () => {
      const f = ppFile.files && ppFile.files[0]; if (!f) return;
      if (f.size > 8 * 1024 * 1024) { notify('Image trop lourde (8 Mo max).'); return; }
      const rd = new FileReader();
      rd.onload = () => send('owner:setpp', { dataBase64: String(rd.result || '') });
      rd.readAsDataURL(f);
    });
    const fullBtn = smallBtn('Photo complète actuelle'); fullBtn.onclick = () => send('owner:fullpp', {});
    ppActs.appendChild(ppBtn); ppActs.appendChild(ppFile); ppActs.appendChild(fullBtn);
    const mdActs = customRow('Mode du bot', 'Actuel : ' + (p.mode === 'self' ? 'Privé' : 'Public'));
    const mdPub = smallBtn('Public'); mdPub.onclick = () => send('owner:mode', { mode: 'public' });
    const mdPriv = smallBtn('Privé'); mdPriv.onclick = () => send('owner:mode', { mode: 'self' });
    mdActs.appendChild(mdPub); mdActs.appendChild(mdPriv);
    const blActs = customRow('Bloquer / débloquer', 'Numéro ou JID (@lid accepté)');
    const blInp = txtInput('Numéro (ex. 2376…)', '', '170px');
    const blBtn = smallBtn('Bloquer'); blBtn.onclick = () => send('owner:block', { jid: blInp.value.trim(), action: 'block' });
    const unBtn = smallBtn('Débloquer'); unBtn.onclick = () => send('owner:block', { jid: blInp.value.trim(), action: 'unblock' });
    blActs.appendChild(blInp); blActs.appendChild(blBtn); blActs.appendChild(unBtn);
    const jnActs = customRow('Rejoindre un groupe', 'Lien d\'invitation WhatsApp');
    const jnInp = txtInput('https://chat.whatsapp.com/…', '', '280px');
    const jnBtn = smallBtn('Rejoindre'); jnBtn.onclick = () => send('owner:join', { link: jnInp.value.trim() });
    jnActs.appendChild(jnInp); jnActs.appendChild(jnBtn);
    const bcActs = customRow('Diffusion à tous les groupes', 'Envoie le message à tous les groupes du bot (2 s d\'intervalle)');
    const bcInp = txtInput('Votre annonce', '', '320px');
    const bcBtn = smallBtn('Envoyer'); bcBtn.onclick = () => { bcBtn.disabled = true; send('owner:broadcast', { text: bcInp.value.trim() }); };
    bcActs.appendChild(bcInp); bcActs.appendChild(bcBtn);
    if(!(p.settings||[]).length && !(p.nightSchedules||[]).length){ const e=document.createElement('div'); e.className='empty'; e.textContent='Aucune automatisation pour le moment.'; box.appendChild(e); }
  }
  on('automations:list', (p)=>renderAutomations(p||{}));
  on('automations:set:result', (p)=>{ if(p&&p.ok) notify('Automatisation mise à jour.'); else notify('Échec automatisation : '+((p&&p.error)||'inconnu')); });
  on('owner:custom:result', (p)=>{ if(p&&p.ok){ notify('Action appliquée.'); send('automations:get'); } else notify('Échec : '+((p&&p.error)||'inconnu')); });
  const _bAuto=$('#btnRefreshAutomations'); if(_bAuto) _bAuto.onclick=()=>send('automations:get');

  // Extensions et outils
  function renderExtensions(p){
    const box=$('#extensionsList'); if(!box) return;
    const st=$('#extensionsState'); if(st) st.textContent='Connecté';
    const cats=$('#extensionsCategories'); if(cats){ cats.innerHTML=''; ((p&&p.categories)||[]).forEach(c=>{ const s=document.createElement('span'); s.className='meta-pill'; s.textContent=c.name+' • '+c.count; cats.appendChild(s); }); }
    box.innerHTML='';
    const list=(p&&p.extensions)||[];
    if(!list.length){ box.innerHTML='<div class="empty">Aucun module détecté pour le moment.</div>'; return; }
    list.forEach(x=>{
      const row=moduleRow('puzzle', x.name||x.id, (x.category||'')+' • '+(x.description||''));
      const pill=document.createElement('span'); pill.className='meta-pill'; pill.textContent=x.statusText||x.status||'—'; row.appendChild(pill); box.appendChild(row);
    });
  }
  on('extensions:list', (p)=>renderExtensions(p||{}));
  const _bExt=$('#btnRefreshExtensions'); if(_bExt) _bExt.onclick=()=>send('extensions:get');

  // Detail groupe (participants, admins, profils, reglages WhatsApp)
  function renderGroupDetail(p){
    const box=$('#groupDetailInfo'); if(!box||!p) return;
    if(currentProtectionJid && p.jid && p.jid!==currentProtectionJid) return;
    box.innerHTML='';
    if(!p.ok){ box.innerHTML='<div class="empty">Détails indisponibles : '+escapeHtml(friendlyError(p.error||'réponse vide'))+'</div>'; return; }
    const labels={ maximal:'Protection maximale', standard:'Standard', minimal:'Minimal', custom:'Personnalisé' };
    const cur=(typeof p.profile==='string'?p.profile:((p.profile&&(p.profile.profile||p.profile.name))||'custom'));
    const head=document.createElement('div'); head.className='page-intro';
    head.textContent=p.subject+' • '+(p.participantCount||0)+' participants • '+(p.adminCount||0)+' administrateurs • Bot '+(p.botIsAdmin?'administrateur':'non administrateur')+(p.live?' • données WhatsApp en direct':' • données en cache local');
    box.appendChild(head);
    const row=moduleRow('users','Profil de protection','Actif : '+(labels[cur]||cur));
    const acts=document.createElement('div'); acts.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
    [['Maximale','maximal'],['Standard','standard'],['Minimal','minimal']].forEach(function(pair){
      const b=smallBtn(pair[0]); b.onclick=()=>{ send('groups:profile:apply', { jid:p.jid, profile:pair[1] }); }; acts.appendChild(b);
    });
    row.appendChild(acts); box.appendChild(row);
    const rRow=moduleRow('settings','Réactions du bot','Actions par réaction (session uniquement) — touchez pour activer/couper');
    const rActs=document.createElement('div'); rActs.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
    (p.reactions||[]).forEach(function(r){
      const b=smallBtn((r.emoji||'')+' '+r.label+' '+(r.enabled?'ON':'OFF'));
      b.onclick=()=>{ send('reactions:set', { jid:p.jid, action:r.action, enabled:!r.enabled }); };
      rActs.appendChild(b);
    });
    if(!(p.reactions||[]).length){ const e=document.createElement('span'); e.textContent='Aucune réaction configurée'; rActs.appendChild(e); }
    rRow.appendChild(rActs); box.appendChild(rRow);
    function editRow(title, desc) {
      const row = moduleRow('settings', title, desc);
      const acts = document.createElement('div'); acts.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center';
      row.appendChild(acts); box.appendChild(row);
      return acts;
    }
    function txtInp(ph, w) { const i = document.createElement('input'); i.className = 'search'; i.placeholder = ph; if (w) i.style.width = w; return i; }
    const wActs = editRow('Mots interdits', 'Liste appliquée par l\'anti-mot');
    const wInp = txtInp('Mot à ajouter', '130px');
    const wAdd = smallBtn('Ajouter'); wAdd.onclick = () => { const v = wInp.value.trim(); if (v) send('groupwords:add', { jid: p.jid, word: v }); };
    wActs.appendChild(wInp); wActs.appendChild(wAdd);
    (p.words || []).forEach(function (w) {
      const chip = document.createElement('span'); chip.className = 'meta-pill'; chip.textContent = w + ' ';
      const x = document.createElement('button'); x.textContent = '✕';
      x.onclick = () => send('groupwords:remove', { jid: p.jid, word: w });
      chip.appendChild(x); wActs.appendChild(chip);
    });
    const bActs = editRow('Blacklist', 'Ajouter expulse le membre s\'il est présent (bot admin requis)');
    const bInp = txtInp('Numéro ou JID', '170px');
    const bAdd = smallBtn('Ajouter'); bAdd.onclick = () => { const v = bInp.value.trim(); if (v) send('groupblacklist:add', { jid: p.jid, target: v }); };
    bActs.appendChild(bInp); bActs.appendChild(bAdd);
    (p.blacklist || []).forEach(function (u) {
      const chip = document.createElement('span'); chip.className = 'meta-pill'; chip.textContent = u + ' ';
      const x = document.createElement('button'); x.textContent = '✕';
      x.onclick = () => send('groupblacklist:remove', { jid: p.jid, target: u });
      chip.appendChild(x); bActs.appendChild(chip);
    });
    const aActs = editRow('Avertissements', 'Limite avant expulsion : ' + (p.warnlimit || 3));
    const aInp = txtInp('Limite (1-99)', '90px'); aInp.value = String(p.warnlimit || 3);
    const aSet = smallBtn('Définir la limite'); aSet.onclick = () => send('warnlimit:set', { jid: p.jid, limit: parseInt(aInp.value, 10) });
    aActs.appendChild(aInp); aActs.appendChild(aSet);
    (p.warns || []).forEach(function (wn) {
      const chip = document.createElement('span'); chip.className = 'meta-pill'; chip.textContent = wn.user + ' : ' + wn.count + ' ';
      const plus = document.createElement('button'); plus.textContent = '+1';
      plus.onclick = () => send('groupwarns:add', { jid: p.jid, user: wn.user });
      const rst = document.createElement('button'); rst.textContent = 'Reset';
      rst.onclick = () => send('groupwarns:reset', { jid: p.jid, user: wn.user });
      chip.appendChild(plus); chip.appendChild(document.createTextNode(' ')); chip.appendChild(rst);
      aActs.appendChild(chip);
    });
    if(p.connected && p.botIsAdmin){
      const sRow=moduleRow('settings','Réglages WhatsApp du groupe','Annonce et verrouillage (permission administrateur requise)');
      const sActs=document.createElement('div'); sActs.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
      [['Lecture seule','announcement'],['Ouvert à tous','not_announcement'],['Verrouillé','locked'],['Déverrouillé','unlocked']].forEach(function(pair){
        const b=smallBtn(pair[0]); b.onclick=()=>{ send('groups:setting:set', { jid:p.jid, setting:pair[1] }); }; sActs.appendChild(b);
      });
      sRow.appendChild(sActs); box.appendChild(sRow);
    }
    (p.events||[]).slice(0,5).forEach(ev=>{ box.appendChild(moduleRow('info', ev.title||'Événement', ev.detail||'')); });
  }
  on('groups:detail:data', (p)=>renderGroupDetail(p||{}));
  on('groups:profile:result', (p)=>{ if(p&&p.ok){ notify('Profil de protection appliqué.'); if(currentProtectionJid) send('groups:detail', { jid:currentProtectionJid }); } else notify('Échec du profil : '+((p&&p.error)||'inconnu')); });
  on('groups:setting:result', (p)=>{ if(p&&p.ok){ notify('Réglage du groupe appliqué.'); if(currentProtectionJid) send('groups:detail', { jid:currentProtectionJid }); } else notify('Échec du réglage : '+((p&&p.error)||'inconnu')); });
  on('reactions:set:result', (p)=>{ if(p&&p.ok){ notify('Réaction mise à jour.'); if(currentProtectionJid) send('groups:detail', { jid:currentProtectionJid }); } else notify('Échec du réglage réaction : '+((p&&p.error)||'inconnu')); });
  on('groupedit:result', (p)=>{ if(p&&p.ok){ notify('Liste mise à jour.'); if(currentProtectionJid) send('groups:detail', { jid:currentProtectionJid }); } else notify('Échec : '+((p&&p.error)||'inconnu')); });

  // Droits, stockage, QR
  on('rights:status', (p)=>{
    window.__rightsStatus=p||{};
    const plan=(p&&p.plan)||'FREE';
    ['settings-rights-plan','settings-plan'].forEach(id=>{ const el=document.getElementById(id); if(el) el.textContent=plan; });
    const payTxt=(p&&p.paymentsActivated)?'Activés':'Non activés';
    const pay1=document.getElementById('settings-rights-payments'); if(pay1) pay1.textContent=payTxt;
    const pay2=document.getElementById('settings-plan-payments'); if(pay2) pay2.textContent=payTxt;
  });
  on('storage:info:data', (p)=>{ window.__djStorage=p||{};
    const tot=document.getElementById('settings-storage-total'); if(tot&&p) tot.textContent=fmtBytes(p.totalBytes);
    try{ const bk=(p.sections||[]).find(s=>s.key==='backups'); const bb=document.getElementById('settings-backup-bytes'); if(bb) bb.textContent=bk?fmtBytes(bk.bytes)+' ('+bk.files+' fichier(s))':'0 o'; const sb=document.getElementById('settings-sec-backup'); if(sb&&bk) sb.textContent='Sauvegardes chiffrées présentes ('+bk.files+' fichier(s))'; }catch(e){}
    const box=document.getElementById('storageSections'); if(box&&p){ box.innerHTML=''; (p.sections||[]).forEach(s=>{ box.appendChild(moduleRow(s.protected?'lock':'trash', s.label, fmtBytes(s.bytes)+' • '+s.files+' fichier(s)'+(s.protected?' • protégé (jamais supprimé par le vidage du cache)':''))); }); }
  });
  on('storage:clearCache:result', (p)=>{ if(p&&p.ok){ notify('Fichiers temporaires supprimés. Vos connexions et vos données sont conservées.'); send('storage:info'); } else notify('Nettoyage impossible pour le moment. Réessayez.'); });
  on('pair:qr', (p)=>{
    const box=$('#qrBox'); const txt=$('#qrText'); const cv=$('#qrCanvas'); const msg=$('#pairMsg');
    if(box) box.hidden=false;
    let drawn=false;
    try{
      if(cv && p && p.qr && window.DJQR && window.DJQR.draw){ window.DJQR.draw(cv, String(p.qr), {scale:4}); cv.hidden=false; drawn=true; }
    }catch(e){ if(cv) cv.hidden=true; }
    if(txt&&p&&p.qr) txt.textContent=String(p.qr).slice(0,4000);
    if(msg) msg.textContent=drawn?'Vous pouvez scanner ce code avec WhatsApp, ou utiliser le code à 8 caractères ci-dessus.':'Scannez ce code avec WhatsApp, ou utilisez le code à 8 caractères ci-dessus.';
    notify('Code de connexion reçu.');
  });

  // Boot
  async function boot(){
    const N=getNodeJS();
    if(!N){ setPill($('#botPill'),'Aperçu','warn'); $('#botStatus').textContent='Aperçu'; $('#botDescription').textContent='Aperçu de l’app. Le bot fonctionne sur votre téléphone une fois l’app installée.'; renderModules([]); return; }
    setPill($('#botPill'),'Initialisation','warn');
    /* Bouton Retour Android : intercepte nativement dans MainActivity.onBackPressed,
       qui appelle window.DJNavBack (historique de l'interface). Pas de listener App ici
       pour eviter un double traitement. */
    const Svc=getBotService(); try{ if(Svc){ await Svc.requestNotifications(); await Svc.start(); } }catch(e){}
    try{ if(Svc && Svc.addListener){ Svc.addListener('serviceStateChanged', (d)=>{ window.__botServiceRunning=!!(d&&d.running); const el=document.getElementById('settings-service-status'); if(el) el.textContent=d&&d.running?'En cours d’exécution':'Arrêté'; const el2=document.getElementById('settings-op-service'); if(el2) el2.textContent=d&&d.running?'En cours d’exécution':'Arrêté'; }); } }catch(e){}
    try{ await N.start(); }catch(e){ console.warn('NodeJS start', e); }
    try{ await N.whenReady(); }catch(e){ console.warn('NodeJS ready', e); }
    send('bot:hello'); send('bot:status:get'); send('bot:stats:get'); send('sessions:list'); send('groups:get'); send('modules:get'); send('bot:logs:get'); send('premium:get'); send('events:get'); send('automations:get'); send('extensions:get'); syncPremiumFromBilling(false);
    try{ const _lg=localStorage.getItem('dj_bot_lang'); if(_lg) send('bot:language:set', { lang: _lg }); }catch(e){}
    setInterval(()=>{ if(!document.hidden){ send('bot:stats:get'); send('bot:status:get'); } }, 15000);
    // Surveillance : si le moteur ne repond plus (ex. juste apres une mise a jour
    // de l'APK), on le relance automatiquement, sauf arret demande par l'utilisateur.
    let lastEngineEvent = Date.now();
    on('bot:status', ()=>{ lastEngineEvent = Date.now(); });
    on('bot:sessions', ()=>{ lastEngineEvent = Date.now(); });
    async function ensureEngineAlive(){
      if(document.hidden || window.__engineStoppedByUser) return;
      if(Date.now() - lastEngineEvent < 30000) return;
      lastEngineEvent = Date.now();
      try{ await N.start(); }catch(e){}
      try{ const S2=getBotService(); if(S2 && S2.start) await S2.start(); }catch(e){}
    }
    async function healthPing(){
      try{
        const S=getBotService();
        if(S && S.healthPing) await S.healthPing();
      }catch(e){}
    }
    setInterval(ensureEngineAlive, 15000);
    setInterval(healthPing, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', ()=>{ if(!document.hidden){ ensureEngineAlive(); healthPing(); } });
    healthPing();
  }

  // Countries
  (function(){
    const sel = document.getElementById('country-code');
    const list = window.DJS_COUNTRIES;
    if(!sel || !Array.isArray(list)) return;
    sel.innerHTML = '';
    list.forEach(c => {
      const o = document.createElement('option');
      o.value = String(c.dial||'');
      o.textContent = (c.name||c.iso) + ' (+' + c.dial + ')';
      if(String(c.iso||'').toUpperCase()==='CM' || String(c.dial)==='237') o.selected = true;
      sel.appendChild(o);
    });
  })();

  function loadCommandsCatalog(){
    return new Promise(function(resolve){
      if(Array.isArray(window.DJS_CATALOG) && window.DJS_CATALOG.length){
        resolve(window.DJS_CATALOG);
        return;
      }
      var s=document.createElement('script');
      s.src='js/commands-catalog.js';
      s.async=true;
      s.onload=function(){ resolve(window.DJS_CATALOG||[]); };
      s.onerror=function(){ resolve([]); };
      document.head.appendChild(s);
    });
  }

  document.addEventListener('DOMContentLoaded', ()=>{
    boot();
    loadCommandsCatalog().then(function(list){ renderModules(list||[]); });
  });

  // API partagee avec le module Parametres (script separe, meme page)
  window.DJApp = { send: send, notify: notify, refreshStats: refreshStats, go: go, applyTheme: applyTheme, getBotService: getBotService, getNodeJS: getNodeJS, on: on, getStatus: function(){ return currentStatus; }, getEvents: function(){ return eventsCache; } };
})();
