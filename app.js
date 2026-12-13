(function(){
  'use strict';
  var $=byId, screen='welcome', home=$('home'), payload=null, saved=null;
  var downloading=null, generation=0, dbKey='aerial-tv-v1';
  function note(message,wait){
    $('feedback').className=wait?'wait':'';
    $('feedback').textContent=message||'';
    show($('feedback'),!!message);
  }
  function focus(el){
    if(!el)return;
    try{el.focus({preventScroll:true});}catch(e){el.focus();}
  }
  function controls(){
    var list=$(screen).querySelectorAll('button,input,textarea,a[href]'), visible=[];
    for(var i=0;i<list.length;i++)if(list[i].offsetWidth && !list[i].disabled)visible.push(list[i]);
    return visible;
  }
  function page(name,first){
    generation++;
    if(downloading){downloading.abort();downloading=null;}
    show($(screen),false);screen=name;show(home,true);show($(screen),true);
    home.scrollTop=0;note('');focus(first||controls()[0]);
  }
  function count(list){
    return list.channels.length.toLocaleString()+(list.channels.length===1?' channel':' channels');
  }
  function menu(){
    clearLock();
    $('headline').textContent=saved?'Your playlist':'More options';
    $('blurb').textContent=saved?count(saved)+' saved in this browser. Play your channels or add a new list.':'Choose a GitHub playlist, enter a link or open a file. Your TV plays HTTPS streams directly.';
    show($('resumeList'),!!saved);show($('removeList'),!!saved);
    $('playlistLink').value='';$('lines').value='';$('picker').value='';payload=null;
    page('welcome');
  }
  window.openLibrary=function(){
    if(screen==='repoLists'||screen==='repoUnlock')repoMenu();
    else menu();
  };
  function play(list,demo){
    generation++;show(home,false);payload=null;
    Guide.open(list,!!demo);
  }
  function save(){
    if(!payload)return;
    try{
      // A single atomic localStorage update preserves the previous list if the TV is full.
      localStorage.setItem(dbKey,JSON.stringify(payload));
      saved=payload;
    }catch(e){return note('This TV could not save the list. Try a smaller file or choose Watch without saving.');}
    play(payload.channels);
  }
  function preview(list){
    payload=list;$('lines').value='';$('picker').value='';
    $('playlistLink').value='';
    $('summaryTitle').textContent=count(list)+' ready';
    var skipped=list.skipped+list.blocked, copy=skipped?skipped+' unsupported or duplicate entries skipped. ':'';
    if(list.blocked)copy+=list.blocked+' use insecure HTTP links. ';
    copy+=saved?'Saving will replace the playlist on this device.':'Save the playlist here to reopen it next time.';
    $('summaryText').textContent=copy;
    page('saveList');
  }
  function validateURL(link){
    var clean=link.trim();
    if(!clean || /[\r\n]/.test(clean)||clean.length>8192)throw new Error('Enter a valid HTTPS link.');
    return AerialList.parse(clean).channels[0];
  }
  function loadLink(raw,single,fromRepo){
    var c;
    try{c=validateURL(raw);}catch(e){return note(e.message);}
    if(single||c.type==='ts'||c.type==='video'){
      c.name='Live stream';preview({channels:[c],blocked:0,skipped:0});return;
    }
    if(downloading)downloading.abort();
    var req=downloading=new XMLHttpRequest(), total=10*1024*1024;
    note('Opening your playlist…',true);
    function denied(){
      if(req!==downloading)return;
      downloading=null;
      note(fromRepo?'This playlist is not available yet. If you just uploaded it, wait a few minutes and select Refresh.':'The provider did not allow this browser to read the list. Open the file here, or choose Play a single stream for an HLS link.');
    }
    try{
      req.open('GET',c.src,true);req.timeout=20000;req.responseType='arraybuffer';
      req.onprogress=function(e){
        if(e.loaded>total){req.abort();downloading=null;note('Choose a playlist up to 10 MiB.');}
      };
      req.onload=function(){
        if(req!==downloading)return;
        if(req.status<200||req.status>=300)return denied();
        downloading=null;
        try{
          var text=AerialList.decode(req.response);
          if(/^\s*(?:<|\{|\[)/.test(text))throw new Error('This link returned a page instead of a playlist. Check the address.');
          var parsed=AerialList.parse(text,req.responseURL||c.src);
          if(fromRepo)play(parsed.channels);
          else preview(parsed);
        }catch(e){note(e.message);}
      };
      req.onerror=req.ontimeout=denied;req.send();
    }catch(e){denied();}
  }
  // Only names are taken from the directory response. Never follow returned download URLs.
  var repoAPI='https://api.github.com/repos/kelhaloui/aerial-tv/contents/playlists?ref=main';
  var lockedData=null, unlocking=false;
  function clearLock(){
    lockedData=null;unlocking=false;
    $('lockPass').value='';$('unlockList').disabled=false;
  }
  function fetchPublic(url,max,done,fail){
    var prev=downloading,req=downloading=new XMLHttpRequest();
    if(prev)prev.abort();
    function failed(reason){
      if(req!==downloading)return;
      downloading=null;fail(reason);
    }
    try{
      req.open('GET',url,true);req.timeout=24000;
      req.onprogress=function(e){
        if(e.loaded>max&&req===downloading){failed('size');req.abort();}
      };
      req.onload=function(){
        if(req!==downloading)return;
        if(req.status<200||req.status>=300)return failed('fetch');
        if(req.responseText.length>max)return failed('size');
        downloading=null;done(req.responseText);
      };
      req.onerror=req.ontimeout=function(){failed('fetch');};
      req.send();
    }catch(e){failed('fetch');}
  }
  function pickRepoFile(entry){
    var addr='./playlists/'+encodeURIComponent(entry.name)+'?v='+encodeURIComponent(entry.sha||String(Date.now()));
    if(!/\.aerial$/i.test(entry.name))return loadLink(new URL(addr,location.href).href,false,true);
    if(!window.AerialLock||!AerialLock.available())return note('This browser cannot unlock encrypted files. Try Enter a link or open the original file directly on the TV.');
    note('Opening encrypted playlist…',true);
    fetchPublic(addr,14*1024*1024,function(data){
      if(!/^\s*\{/.test(data))return note('The file is not ready. Wait a few minutes and refresh.');
      lockedData=data;$('lockName').textContent=entry.name;
      page('repoUnlock');
    },function(reason){
      note(reason==='size'?'Choose an encrypted playlist up to 14 MiB.':'The file is not available yet. Allow a few minutes for GitHub Pages, then refresh.');
    });
  }
  function listButton(entry){
    var b=document.createElement('button'),label=document.createElement('span');
    b.className='choice';b.innerHTML=icon('file');label.textContent=entry.name;
    b.appendChild(label);b.onclick=function(){pickRepoFile(entry);};
    $('listChoices').appendChild(b);
  }
  var recentFiles=null,updated=0;
  function repoMenu(force){
    clearLock();
    var choices=$('listChoices'),status=$('repoStatus');
    choices.textContent='';status.textContent='Looking for playlists…';
    show($('uploadHelp'),false);
    page('repoLists');
    function render(entries,offline){
      choices.textContent='';
      entries.forEach(listButton);
      choices.scrollTop=0;
      show($('uploadHelp'),!entries.length);
      if(offline)status.textContent=entries.length?'Showing the last list of files. Select Refresh to try GitHub again.':'Could not reach the GitHub folder. Try Refresh in a moment.';
      else status.textContent=entries.length?'Choose a playlist, then select a channel to watch.':'Upload public M3U or M3U8 files from your computer. They’ll appear here after GitHub publishes them.';
      if(choices.firstChild && document.activeElement===$('repoRefresh'))focus(choices.firstChild);
    }
    // Keep switching between lists quick. Refresh always requests the current directory.
    if(!force && recentFiles && Date.now()-updated<45000)return render(recentFiles,false);
    function fallback(){render(recentFiles||[],true);}
    fetchPublic(repoAPI,3*1024*1024,function(raw){
      var entries;
      try{entries=JSON.parse(raw);}catch(e){return fallback();}
      if(!Array.isArray(entries))return fallback();
      recentFiles=entries.filter(function(item){
        return item&&item.type==='file'&&typeof item.name==='string'&&
          /^[^\/\\\u0000-\u001f\u007f]+\.(?:aerial|m3u8?)$/i.test(item.name);
      }).map(function(item){return {name:item.name,sha:item.sha};});
      updated=Date.now();
      render(recentFiles,false);
    },fallback);
  }
  $('githubBtn').onclick=$('backToLists').onclick=function(){repoMenu();};
  $('repoRefresh').onclick=function(){repoMenu(true);};
  $('moreOptions').onclick=menu;
  $('unlockList').onclick=function(){
    if(unlocking||!lockedData)return;
    var epoch=generation,pass=$('lockPass').value;
    if(!pass)return note('Enter the password you used to protect this playlist.');
    unlocking=true;$('lockPass').value='';this.disabled=true;
    note('Unlocking on this device…',true);
    AerialLock.decrypt(lockedData,pass,function(error,plain){
      if(epoch!==generation)return;
      unlocking=false;$('unlockList').disabled=false;
      if(error){focus($('lockPass'));return note(error);}
      var list;
      try{list=AerialList.parse(plain);}catch(e){return note(e.message);}
      clearLock();play(list.channels);
    });
  };
  $('picker').onchange=function(){
    var file=this.files[0], epoch=generation;
    if(!file)return;
    if(file.size>10485760)return note('Choose a file up to 10 MiB.');
    note('Reading playlist…',true);
    if(typeof FileReader==='undefined')return note('This browser cannot open files. Enter a link or paste the list.');
    var reader=new FileReader();
    reader.onerror=function(){if(epoch===generation)note('Cannot open this file. Choose a different playlist.');};
    reader.onload=function(){
      if(epoch!==generation)return;
      try{preview(AerialList.parse(AerialList.decode(reader.result)));}catch(e){note(e.message);}
    };
    reader.readAsArrayBuffer(file);
  };
  $('pasteBtn').onclick=function(){page('paste');};
  $('readLines').onclick=function(){try{preview(AerialList.parse($('lines').value));}catch(e){note(e.message);}};
  $('choose').onclick=function(){
    $('picker').value='';
    note('If your TV has no file picker, choose Enter a link or Paste M3U text instead.',true);
    $('picker').click();
  };
  $('resumeList').onclick=function(){if(saved)play(saved.channels);};
  $('test').onclick=function(){
    play([{id:'aerial-hls',name:'Sunset • HLS',group:'Playback tests',src:'./test.m3u8',type:'hls'},
      {id:'aerial-mp4',name:'Sunset • MP4',group:'Playback tests',src:'./test.mp4',type:'video'}],true);
  };

  $('enterUrl').onclick=function(){page('inputLink');};
  $('addUrl').onclick=function(){loadLink($('playlistLink').value,false);};
  $('addStream').onclick=function(){loadLink($('playlistLink').value,true);};

  $('removeList').onclick=function(){page('removeConfirm');};
  $('confirmRemoval').onclick=function(){
    try{localStorage.removeItem(dbKey);localStorage.removeItem('aerial-favourites');saved=null;menu();}
    catch(e){note('The browser could not remove saved data. Check your browser storage settings.');}
  };
  $('storeList').onclick=save;
  $('onceList').onclick=function(){if(payload)play(payload.channels);};
  var back=document.querySelectorAll('.homeBtn');
  for(var i=0;i<back.length;i++)back[i].onclick=menu;
  document.addEventListener('keydown',function(e){
    if(e.defaultPrevented || home.hidden || !$('guide').hidden || e.altKey || e.ctrlKey || e.metaKey)return;
    var k=e.keyCode||e.which, field=document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    if(field&&document.activeElement.tagName==='TEXTAREA'&&k===13)return;
    if(field&&(k===8||k===37||k===39))return;
    if((k===27||k===8||k===10009||k===461||e.key==='GoBack')&&screen!=='repoLists'){
      e.preventDefault();if(screen==='repoUnlock'||screen==='welcome')repoMenu();else menu();return;
    }
    var items=controls(),pos=items.indexOf(document.activeElement);
    if(k>=37&&k<=40){
      e.preventDefault();
      var next=items[(pos+(k===37||k===38?-1:1)+items.length)%items.length];
      if(next){next.focus();if(next.scrollIntoView)next.scrollIntoView({block:'nearest'});}
    }else if(k===13||k===23||e.key==='Select'){
      if(field){
        if(k===13){e.preventDefault();focus(items[(pos+1)%items.length]);}
      }else{
        e.preventDefault();
        if(!e.repeat&&items[pos])items[pos].click();
      }
    }
  },true);
  
  try{
    var cache=JSON.parse(localStorage.getItem(dbKey));
    if(cache && Array.isArray(cache.channels) && cache.channels.length &&
      cache.channels.every(function(c){return c && /^https:\/\//i.test(c.src)&&typeof c.name==='string';})) saved=cache;
  }catch(e){}
  repoMenu();
}());
