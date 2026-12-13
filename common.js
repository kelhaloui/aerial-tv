(function(){
  'use strict';
  window.byId = function (id) {return document.getElementById(id);};
  window.show = function (el, yes) { if (yes) el.removeAttribute('hidden'); else el.setAttribute('hidden',''); };
  var icons = {
    upload:'M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 002 2h12a2 2 0 002-2v-4',
    file:'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z M14 2v6h6M8 13h8m-8 4h5',
    link:'M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.75 1.75M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.75-1.75',
    external:'M14 4h6v6M20 4 10 14M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5',
    tv:'M4 4h16a2 2 0 012 2v11a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2zM8 22h8',
    wifi:'M2 8a16 16 0 0120 0M5 12a11 11 0 0114 0m-11 4a6 6 0 018 0m-4 4h.01',
    rotate:'M20 7V3m0 4h-5M20 7a9 9 0 10.4 9',
    play:'M6 4v16l14-8Z',pause:'M8 5v14M16 5v14',
    search:'M18 10a8 8 0 11-16 0 8 8 0 0116 0m-2 6 6 6',
    star:'m12 2 3 6.4 7 .95-5.1 4.95 1.3 7L12 18l-6.2 3.3 1.3-7L2 9.35l7-.95Z',
    full:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
    group:'M3 6h18M3 12h18M3 18h18',
    back:'M20 12H4m7-7-7 7 7 7',
    check:'m4 12 5 5L20 6',
    clear:'M9 5h12v14H9l-7-7zM12 9l6 6m0-6-6 6',
    info:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 11v5m0-9h.01',
    mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
    sound:'M3 9h4l5-5v16l-5-5H3zM16 9a5 5 0 010 6m3-9a9 9 0 010 12',
    monitor:'M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2M12 18v3m-4 0h8'
  };
  window.icon=function(name) {
    return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';
  };
  var slots=document.querySelectorAll('[data-icon]');
  for(var i=0;i<slots.length;i++) slots[i].innerHTML=icon(slots[i].getAttribute('data-icon'))+slots[i].innerHTML;
}());
