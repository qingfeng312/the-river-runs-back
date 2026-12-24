'use strict';
(() => {
  const choice = new URLSearchParams(location.search).get('lang');
  const lang = ['zh','en'].includes(choice) ? choice :
    (/^en(?:-|$)/i.test(navigator.language) ? 'en' : 'zh');
  const entry = location.protocol === 'file:' ? '/index.html' : '/';
  location.replace(lang + entry + location.hash);
})();
