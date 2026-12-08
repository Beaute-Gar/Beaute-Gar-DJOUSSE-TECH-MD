(function(){
  var ob=document.getElementById('onboarding');
  var track=document.getElementById('obTrack');
  var dots=[].slice.call(document.querySelectorAll('.ob-dot'));
  var next=document.getElementById('obNext');
  var skip=document.getElementById('obSkip');
  var back=document.getElementById('obBack');
  var accept=document.getElementById('obAccept');
  var termsLink=document.getElementById('obTermsLink');
  if(!ob||!track||!next) return;
  var step=0, total=track.children.length || 6, startX=0, startY=0, dx=0, dragging=false;
  // La piste doit contenir exactement une largeur d'ecran par page.
  track.style.width=(total*100)+'%';
  [].forEach.call(track.children, function(slide){ slide.style.width=(100/total)+'%'; });
  function render(){
    track.style.transition='transform .35s cubic-bezier(.22,.9,.2,1)';
    track.style.transform='translateX(-'+(step*(100/total))+'%)';
    dots.forEach(function(d,i){ d.classList.toggle('active', i===step); });
    if(back) back.style.visibility = step>0 ? 'visible' : 'hidden';
    if(step===total-1){ next.textContent='Commencer'; next.disabled=!accept.checked; skip.style.visibility='hidden'; }
    else { next.textContent='Suivant'; next.disabled=false; skip.style.visibility='visible'; }
  }
  function close(){ ob.classList.remove('show'); try{localStorage.setItem('djs_onboarding_done','1'); var ni=document.getElementById('obNameInput'); if(ni && ni.value.trim()) localStorage.setItem('dj_profile_name', ni.value.trim().slice(0,40)); if(window.DJSettings) window.DJSettings.update({});}catch(e){} }
  next.addEventListener('click', function(){ if(step<total-1){ step++; render(); } else if(accept.checked){ close(); } });
  skip.addEventListener('click', function(){ step=total-1; render(); });
  if(back) back.addEventListener('click', function(){ if(step>0){ step--; render(); } });
  accept.addEventListener('change', render);
  var themeBtns=[].slice.call(document.querySelectorAll('[data-ob-theme]'));
  function markThemeBtns(){ var cur='auto'; try{ cur=localStorage.getItem('theme')||'auto'; }catch(e){} themeBtns.forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-ob-theme')===cur); }); }
  themeBtns.forEach(function(b){ b.addEventListener('click', function(){ var v=b.getAttribute('data-ob-theme'); try{ if(window.DJApp && window.DJApp.applyTheme) window.DJApp.applyTheme(v); }catch(e){} markThemeBtns(); }); });
  markThemeBtns();
  var langBtns=[].slice.call(document.querySelectorAll('[data-ob-lang]'));
  function markLangBtns(){ var cur='fr'; try{ cur=localStorage.getItem('dj_bot_lang') || ((navigator.language||'fr').toLowerCase().indexOf('en')===0?'en':'fr'); }catch(e){} langBtns.forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-ob-lang')===cur); }); }
  langBtns.forEach(function(b){ b.addEventListener('click', function(){ var v=b.getAttribute('data-ob-lang'); try{ localStorage.setItem('dj_bot_lang', v); localStorage.setItem('djt_setting_language', v); }catch(e){} try{ if(window.DJApp&&window.DJApp.send) window.DJApp.send('bot:language:set',{lang:v}); }catch(e){} markLangBtns(); }); });
  markLangBtns();
  var notifBtn=document.getElementById('obNotifBtn');
  if(notifBtn) notifBtn.addEventListener('click', function(){ try{ var Svc=window.DJApp&&window.DJApp.getBotService?window.DJApp.getBotService():null; if(Svc&&Svc.requestNotifications) Svc.requestNotifications(); if(window.DJApp&&window.DJApp.notify) window.DJApp.notify('Autorisations de notification demandées. Vous pourrez aussi les régler plus tard dans Paramètres.'); }catch(e){} });
  var nameInput=document.getElementById('obNameInput');
  if(nameInput){ try{ nameInput.value=localStorage.getItem('dj_profile_name')||''; }catch(e){} }
  var avatarBtn=document.getElementById('obAvatarBtn');
  var avatarInput=document.getElementById('obAvatarInput');
  if(avatarBtn&&avatarInput){
    avatarBtn.addEventListener('click', function(){ avatarInput.click(); });
    avatarInput.addEventListener('change', function(){
      var f=avatarInput.files&&avatarInput.files[0];
      if(!f||!window.DJProfile) return;
      window.DJProfile.readAndResize(f).then(function(data){ try{localStorage.setItem('dj_profile_photo_custom','1');}catch(e){} window.DJProfile.setPhoto(data); }).catch(function(){ try{ alert('Photo invalide. Choisissez une image.'); }catch(e){} });
    });
  }
  if(termsLink) termsLink.addEventListener('click', function(e){ e.preventDefault(); alert('Utilisez DJOUSSE TECH MD de façon responsable. Vous êtes responsable des actions effectuées via votre compte WhatsApp et devez respecter les lois applicables et les règles des plateformes.'); });
  // Swipe
  var body = ob.querySelector('.ob-body');
  body.addEventListener('touchstart', function(e){ if(!e.touches||!e.touches[0]) return; startX=e.touches[0].clientX; startY=e.touches[0].clientY; dx=0; dragging=true; track.style.transition='none'; }, {passive:true});
  body.addEventListener('touchmove', function(e){ if(!dragging||!e.touches||!e.touches[0]) return; var x=e.touches[0].clientX, y=e.touches[0].clientY; dx=x-startX; var dy=y-startY; if(Math.abs(dy)>Math.abs(dx)) return; var base = -step*(100/total); var pct = (dx / body.offsetWidth) * (100/total); track.style.transform='translateX('+(base+pct)+'%)'; }, {passive:true});
  body.addEventListener('touchend', function(){ if(!dragging) return; dragging=false; var threshold = body.offsetWidth * 0.18; if(dx < -threshold && step < total-1) step++; else if(dx > threshold && step > 0) step--; render(); }, {passive:true});
  window.__showOnboardingIfNeeded = function(){ try{ if(localStorage.getItem('djs_onboarding_done')==='1') return; }catch(e){} ob.classList.add('show'); step=0; render(); };
})();
