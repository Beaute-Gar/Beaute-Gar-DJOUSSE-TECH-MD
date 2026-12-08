(function(){
  var splash=document.getElementById('djSplash');
  var loading=document.getElementById('djSplashLoading');
  var welcome=document.getElementById('djSplashWelcome');
  var bar=document.getElementById('djSplashBar');
  var percent=document.getElementById('djSplashPercent');
  var enter=document.getElementById('djSplashEnter');
  var site=document.getElementById('djSiteRoot');
  var logoImg=document.getElementById('djSplashLogoImg');
  var avatar=document.getElementById('djSplashAvatar');
  if(!splash||!loading||!welcome||!bar||!percent||!enter) return;
  if(logoImg&&avatar){logoImg.addEventListener('error',function(){logoImg.style.display='none'; avatar.hidden=false;});}
  var progress=0, done=false;
  function showWelcome(){ if(done) return; done=true; loading.style.display='none'; welcome.hidden=false; void welcome.offsetWidth; welcome.classList.add('is-visible'); }
  function finish(){ splash.classList.add('dj-splash-fadeout'); if(site) site.classList.add('is-visible'); document.body.classList.remove('dj-splash-active'); setTimeout(function(){ if(splash&&splash.parentNode) splash.parentNode.removeChild(splash); if(window.__showOnboardingIfNeeded) window.__showOnboardingIfNeeded(); }, 750); try{sessionStorage.setItem('djSplashSeen','1');}catch(e){} }
  var start=Date.now(), duration=4200;
  function tickBar(){ var t=Math.min(1,(Date.now()-start)/duration); bar.style.width=Math.round(t*100)+'%'; if(t<1) requestAnimationFrame(tickBar); }
  requestAnimationFrame(tickBar);
  function tickPercent(){ if(progress>=100){progress=100; percent.textContent='100'; setTimeout(showWelcome,300); return;} var step=Math.floor(Math.random()*12)+4; progress=Math.min(100,progress+step); percent.textContent=String(progress); setTimeout(tickPercent, Math.floor(Math.random()*220)+120); }
  setTimeout(tickPercent,220);
  enter.addEventListener('click', finish);
})();
