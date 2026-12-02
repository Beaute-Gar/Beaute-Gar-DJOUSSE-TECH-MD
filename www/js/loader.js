/* ============================================================
   DJOUSSE TECH MD - Dynamic Server Loader Controller (~2.4s)
   ============================================================ */

(function() {
  'use strict';

  function initDynamicLoader() {
    const percentElement = document.getElementById('percent');
    const progressFill = document.getElementById('progress-fill');
    const loadingScreen = document.getElementById('loading-screen');
    const mainContent = document.getElementById('main-content');

    if (!loadingScreen || !percentElement || !progressFill) return;

    // S'assurer que l'écran de chargement est visible et le contenu masqué au départ
    loadingScreen.style.display = 'flex';
    loadingScreen.classList.remove('loader-hidden');
    if (mainContent) mainContent.style.display = 'none';

    let percent = 0;

    // Durée exacte d'environ 2,4 secondes (2400 ms)
    const intervalTime = 40; // ms par tick
    const totalDuration = 2400; // ~2,4 secondes
    const totalSteps = totalDuration / intervalTime; // 60 steps
    const incrementPerStep = 100 / totalSteps;

    const timer = setInterval(() => {
      percent += incrementPerStep + (Math.random() * 0.5);
      if (percent > 100) percent = 100;

      const displayPercent = Math.floor(percent);
      percentElement.innerText = displayPercent + '%';
      progressFill.style.width = percent + '%';

      if (percent >= 100) {
        clearInterval(timer);
        setTimeout(() => {
          loadingScreen.classList.add('loader-hidden');
          if (mainContent) mainContent.style.display = 'block';
          setTimeout(() => {
            loadingScreen.style.display = 'none';
          }, 800);
        }, 250);
      }
    }, intervalTime);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDynamicLoader);
  } else {
    initDynamicLoader();
  }
})();
