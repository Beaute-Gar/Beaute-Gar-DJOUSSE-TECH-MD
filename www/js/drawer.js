(function(){
  var sidebar=document.getElementById('dtSidebar');
  var overlay=document.getElementById('dtShellOverlay');
  var openBtn=document.getElementById('dtMenuToggle');
  var closeBtn=document.getElementById('dtSideClose');
  function close(){ if(sidebar) sidebar.classList.remove('is-open'); if(overlay) overlay.classList.remove('is-visible'); document.body.classList.remove('dt-drawer-open'); }
  function open(){ if(sidebar) sidebar.classList.add('is-open'); if(overlay) overlay.classList.add('is-visible'); document.body.classList.add('dt-drawer-open'); }
  if(openBtn) openBtn.addEventListener('click',open);
  if(closeBtn) closeBtn.addEventListener('click',close);
  if(overlay) overlay.addEventListener('click',close);
  if(sidebar) sidebar.addEventListener('click',function(e){ if(e.target.closest('button[data-screen]')) close(); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') close(); });
})();
