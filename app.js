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
    if(screen==='iptvBrowse'){
      if(!lastChoice||lastChoice.parentNode!==$('iptvChoices'))lastChoice=$('iptvChoices').firstChild;
      page('iptvBrowse',lastChoice);
      if(lastChoice)lastChoice.scrollIntoView({block:'nearest'});
    }
    else if(screen==='extras')page('extras',lastExtra);
    else if(screen==='iptvHub')openHub();
    else if(screen==='repoLists'||screen==='repoUnlock')repoMenu();
    else menu();
  };
  function play(list,demo,byCountry){
    generation++;show(home,false);payload=null;
    Guide.open(list,!!demo,!!byCountry);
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
  var sources=window.AerialSources;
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
          if(fromRepo){
            var channels=parsed.channels.filter(sources.publicChannel);
            if(!channels.length)throw new Error('No supported public channels found in this playlist.');
            play(channels);
          }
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
  function fetchPublic(url,max,done,fail,timeout){
    var prev=downloading,req=downloading=new XMLHttpRequest();
    if(prev)prev.abort();
    function failed(reason){
      if(req!==downloading)return;
      downloading=null;fail(reason);
    }
    try{
      req.open('GET',url,true);req.timeout=timeout||24000;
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
    var addr='https://kelhaloui.github.io/aerial-tv/playlists/'+encodeURIComponent(entry.name)+'?v='+encodeURIComponent(entry.sha||String(Date.now()));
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
  // The static directory holds names and codes only. Load each fresh M3U on demand.
  var feedRoot='https://iptv-org.github.io/iptv/', section='', lastHub=null, lastChoice=null;
  var sectionNames={countries:'Countries',languages:'Languages',categories:'Categories'};
  function openHub(){
    page('iptvHub',lastHub||$('iptvArabWorld'));
  }
  var countryNames=Object.create(null);
  if(window.AerialDirectory)window.AerialDirectory.countries.forEach(function(pair){countryNames[pair[0]]=pair[1];});
  function openFeeds(paths,label,seed){
    var batch=++generation,next=0,seen=Object.create(null),items=[],missing=0;
    var known=Object.create(null),arabicOnly=paths[0]==='languages/ara';
    (seed||[]).forEach(function(c){seen[c.src]=true;items.push(c);});
    if(screen==='iptvHub')lastHub=document.activeElement;
    if(screen==='iptvBrowse')lastChoice=document.activeElement;
    function collect(){
      if(batch!==generation)return;
      if(next===paths.length){
        if(!items.length)return note('No compatible streams could be loaded. Check the connection or select Refresh on Home.');
        if(arabicOnly&&paths.length>1){
          items.sort(function(a,b){return Number(!!b.checked)-Number(!!a.checked)||a.name.localeCompare(b.name);});
          arabicSession=items;
        }
        play(items,false,paths[0].indexOf('countries/')!==0);
        $('mode').textContent=label+(missing?' · Partial list':'');
        return;
      }
      var source=paths[next++],path=source+'.m3u';
      var url=sources.urls[source]||(path.indexOf('./')===0?new URL(path,location.href).href:feedRoot+path);
      note('Opening '+label+'…'+(paths.length>1?' '+next+' / '+paths.length:''),true);
      fetchPublic(url,10*1024*1024,function(data){
        if(batch!==generation)return;
        try{
          sources.read(source,data,url,countryNames,arabicOnly,known).forEach(function(channel){
            if(sources.available(channel)&&!seen[channel.src]){
              seen[channel.src]=true;
              items.push(channel);
            }
          });
        }catch(e){missing++;}
        collect();
      },function(){missing++;collect();},sources.urls[source]?12000:24000);
    }
    // Cache just the public metadata for this session. Continue with live labels if missing.
    if(sources.ready())return collect();
    note('Opening '+label+'…',true);
    fetchPublic('./channel-data.json',1024*1024,function(text){
      if(batch!==generation)return;
      try{sources.metadata(text);}catch(e){missing++;}
      collect();
    },function(){missing++;collect();},6500);
  }
  function directoryButton(pair){
    var b=document.createElement('button'),span=document.createElement('span');
    b.className='choice';span.textContent=pair[1];b.appendChild(span);
    b.onclick=function(){openFeeds([section+'/'+pair[0]],pair[1]);};
    return b;
  }
  function renderDirectory(){
    var query=$('iptvFilter').value.toLowerCase().trim(),target=$('iptvChoices');
    var table=window.AerialDirectory&&window.AerialDirectory[section],frag=document.createDocumentFragment();
    target.textContent='';lastChoice=null;
    if(section==='websites')return renderWebsites(query,target);
    if(!table)return note('The IPTV-org directory could not load. Reopen Aerial and try again.');
    table.forEach(function(pair){
      if(pair[1].toLowerCase().indexOf(query)>=0||pair[0]===query)frag.appendChild(directoryButton(pair));
    });
    target.appendChild(frag);target.scrollTop=0;
    $('lettersHint').textContent=target.firstChild?'Use ← → to jump by letter':'No matches. Try a shorter name.';
  }
  function browse(kind,from){
    lastHub=from;section=kind;
    show($('sitesPrev'),false);show($('sitesNext'),false);
    $('iptvFilter').value='';$('iptvFilter').placeholder='Search '+sectionNames[kind].toLowerCase();
    $('iptvTitle').textContent=sectionNames[kind];
    page('iptvBrowse');
    renderDirectory();
    focus($('iptvChoices').firstChild||$('iptvFilter'));
  }
  var websites=null, webPage=0, webSize=32;
  function renderWebsites(query,target){
    var matches=(websites||[]).filter(function(row){
      return (row[0]+' '+row[1]+' '+row[3]).toLowerCase().indexOf(query)>=0;
    });
    var pages=Math.max(1,Math.ceil(matches.length/webSize));
    webPage=Math.min(webPage,pages-1);
    var start=webPage*webSize, fragment=document.createDocumentFragment();
    matches.slice(start,start+webSize).forEach(function(row){
      var link=document.createElement('a');
      link.className='choice';link.href=row[2];link.rel='noreferrer';
      link.textContent=row[0]+' · '+row[1];fragment.appendChild(link);
    });
    target.appendChild(fragment);target.scrollTop=0;
    show($('sitesPrev'),webPage>0);show($('sitesNext'),webPage+1<pages);
    $('lettersHint').textContent=matches.length?(start+1)+'–'+Math.min(start+webSize,matches.length)+' of '+matches.length+' · OK opens the broadcaster website':'No broadcasters match your search.';
  }
  function turnWebPage(step){
    webPage=Math.max(0,webPage+step);renderDirectory();focus($('iptvChoices').firstChild||$('iptvFilter'));
  }
  $('sitesPrev').onclick=function(){turnWebPage(-1);};
  $('sitesNext').onclick=function(){turnWebPage(1);};
  $('broadcasterSites').onclick=function(){
    lastExtra=this;
    function display(){
      webPage=0;section='websites';$('iptvTitle').textContent='Arabic broadcaster websites';
      $('iptvFilter').value='';$('iptvFilter').placeholder='Channel or country';
      page('iptvBrowse');renderDirectory();focus($('iptvChoices').firstChild||$('iptvFilter'));
    }
    if(websites)return display();
    fetchPublic('./arabic-broadcasters.json?v=7',1024*1024,function(raw){
      try{websites=JSON.parse(raw).filter(function(row){return Array.isArray(row)&&typeof row[2]==='string'&&/^https:\/\//i.test(row[2]);});}
      catch(e){return note('Could not open the broadcaster directory. Try again.');}
      display();
    },function(){note('Could not open the broadcaster directory. Try again.');});
  };
  function exitBrowse(){
    if(section==='websites')return page('extras',$('broadcasterSites'));
    openHub();
  }
  function jumpLetter(direction){
    var choices=$('iptvChoices'),cur=document.activeElement;
    if(!cur||cur.parentNode!==choices)return false;
    if(section==='websites'){turnWebPage(direction);return true;}
    var begin=cur.textContent.charAt(0).toUpperCase(),n=cur;
    do{
      n=direction>0?(n.nextSibling||choices.firstChild):(n.previousSibling||choices.lastChild);
    }while(n!==cur && n.textContent.charAt(0).toUpperCase()===begin);
    if(direction<0)while(n.previousSibling&&n.previousSibling.textContent.charAt(0).toUpperCase()===n.textContent.charAt(0).toUpperCase())n=n.previousSibling;
    n.focus();n.scrollIntoView({block:'nearest'});return true;
  }
  var lastExtra=null;
  function extra(file,button){
    lastExtra=button;
    openFeeds([sources.urls[file]?file:'./'+file],button.getAttribute('data-title'));
  }
  $('openExtras').onclick=function(){page('extras');};
  $('extraArabic').onclick=function(){extra('arabic-highlights',this);};
  $('extraScience').onclick=function(){extra('science-nature',this);};
  $('freeTV').onclick=function(){extra('free',this);};
  $('tdtTV').onclick=function(){extra('tdt',this);};
  $('extrasBack').onclick=function(){repoMenu();focus($('openExtras'));};
  var bundledArabic='./playlists/Arabic-TV.m3a?v=7', arabicSession=null;
  var arabicPaths=['languages/ara','languages/arb','languages/arz','./arabic-highlights','free','tdt'];
  function readBundledArabic(done,fail){
    var url=new URL(bundledArabic,location.href).href;
    fetchPublic(url,2*1024*1024,function(text){
      var list;
      try{
        if(!/^\s*#EXTM3U\b/.test(text))throw new Error('Invalid guide');
        list=AerialList.parse(text,url,countryNames).channels.filter(sources.publicChannel);
        if(!list.length)throw new Error('Empty guide');
      }catch(e){return fail();}
      done(list);
    },fail,7000);
  }
  function showArabic(){
    play(arabicSession,false,true);
    $('mode').textContent='All Arabic channels';
  }
  $('iptvArabic').onclick=function(){
    if(arabicSession)return showArabic();
    note('Opening Arabic channels…',true);
    readBundledArabic(function(list){arabicSession=list;showArabic();},function(){
      openFeeds(arabicPaths,'All Arabic channels');
    });
  };
  $('updateArabic').onclick=function(){
    lastExtra=this;
    function refresh(seed){openFeeds(arabicPaths,'All Arabic channels',seed);}
    if(arabicSession)return refresh(arabicSession);
    readBundledArabic(refresh,function(){refresh([]);});
  };
  $('openIPTV').onclick=function(){lastHub=null;openHub();};
  $('iptvHome').onclick=function(){repoMenu();focus($('openIPTV'));};
  $('iptvBack').onclick=exitBrowse;
  $('iptvFilter').oninput=function(){
    if(downloading){generation++;downloading.abort();downloading=null;}
    webPage=0;note('');renderDirectory();
  };
  $('iptvCountries').onclick=function(){browse('countries',this);};
  $('iptvLanguages').onclick=function(){browse('languages',this);};
  $('iptvCategories').onclick=function(){browse('categories',this);};
  $('iptvUK').onclick=function(){openFeeds(['countries/uk'],'United Kingdom');};
  $('iptvArabWorld').onclick=function(){openFeeds(['regions/arab'],'Arab world');};
  $('worldwideBtn').onclick=$('iptvAll').onclick=function(){openFeeds(['index','./arabic-highlights','./science-nature','free','tdt'],'Worldwide channels');};

  var recentFiles=null,updated=0;
  function repoMenu(force){
    clearLock();
    var choices=$('listChoices'),status=$('repoStatus');
    choices.textContent='';status.textContent='Checking GitHub playlists…';
    show($('uploadHelp'),false);
    page('repoLists');
    function render(entries,offline){
      choices.textContent='';
      entries.forEach(listButton);
      choices.scrollTop=0;
      show($('uploadHelp'),!entries.length);
      if(offline)status.textContent=entries.length?'Showing the last list of files. Select Refresh to try GitHub again.':'Could not reach the GitHub folder. Try Refresh in a moment.';
      else status.textContent=entries.length?'Your GitHub playlists':'GitHub playlists';
      if(force&&choices.firstChild&&document.activeElement===$('iptvArabic'))focus(choices.firstChild);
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
          (AerialList.playlistFilename(item.name)||/^[^\/\\\u0000-\u001f\u007f]+\.aerial$/i.test(item.name));
      }).map(function(item){return {name:item.name,sha:item.sha};});
      updated=Date.now();
      render(recentFiles,false);
    },fallback);
  }
  $('githubBtn').onclick=$('backToLists').onclick=function(){repoMenu();};
  $('repoRefresh').onclick=function(){sources.clearFailures();repoMenu(true);};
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
    try{reader.readAsArrayBuffer(file);}catch(e){reader.onerror();}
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
    if(screen==='repoLists'&&!field){
      var colour=Guide.colourKey(e,true);
      if(colour!==-1){
        e.preventDefault();e.stopImmediatePropagation();
        if(!e.repeat)$(['iptvArabic','worldwideBtn','openExtras','openIPTV'][colour]).click();
        return;
      }
    }
    if(field&&document.activeElement.tagName==='TEXTAREA'&&k===13)return;
    if(field&&(k===8||k===37||k===39))return;
    if((k===27||k===8||k===10009||k===461||e.key==='GoBack')&&screen!=='repoLists'){
      e.preventDefault();
      if(screen==='iptvBrowse')exitBrowse();
      else if(screen==='iptvHub')$('iptvHome').click();
      else if(screen==='extras')$('extrasBack').click();
      else if(screen==='repoUnlock'||screen==='welcome')repoMenu();
      else menu();
      return;
    }
    if(screen==='iptvBrowse'&&(k===37||k===39)&&jumpLetter(k===39?1:-1)){
      e.preventDefault();return;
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
