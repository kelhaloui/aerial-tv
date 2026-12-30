(function(){
  'use strict';
  var $ = byId, video=$('video'), phase='library', sample=false;
  var all=[], groups=[], rows=[], selected=0, cursor=0, gpos=0, zone='list', action=0;
  var canGroup=false,byCountry=false;
  var favourites={}, query='', typing=false, letters=0;
  var current=null, full=false, state='idle', player=createPlayer(video,stateChanged);
  var toastTimer, hudTimer, numTimer, digits='', pushed=false;
  var tvViewport=/vidaa|hisense/i.test((window.navigator||{}).userAgent||'');
  var watchPage=0, watchPageSize=6, lastChannelKey='', lastChannelAt=0;
  var heldKey=0, heldCount=0, lastPress=0;
  var groupView=null, channelView=null, previousGroups=-1, previousRows=-1;
  var actions=['watch','fav','sound'];
  var chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('').concat(['Space','Delete','Clear','Done']);
  function two(n){return n<10?'0'+n:String(n);}
  function clock(){var d=new Date();$('clock').textContent=two(d.getHours())+':'+two(d.getMinutes());}
  clock();setInterval(clock,15000);
  function toast(text,ms){
    clearTimeout(toastTimer);$('toast').textContent=text;show($('toast'),true);
    toastTimer=setTimeout(function(){show($('toast'),false);},ms||2400);
  }
  function el(tag,text,cls){
    var item=document.createElement(tag);
    if(text!==null)item.textContent=text;
    if(cls)item.className=cls;
    return item;
  }
  function putIcon(tag,kind){tag.innerHTML=icon(kind);}
  function button(label,cls,click){
    var item=el('button',label,cls);
    item.tabIndex=-1;
    item.onclick=function(e){e.preventDefault();e.stopPropagation();click();};
    return item;
  }
  function colourKey(e,allowLetters){
    // VIDAA key codes, W3C KeyboardEvent keys and names used by TV browsers.
    var k=e.keyCode||e.which;
    if(k>=403&&k<=406)return k-403;
    var value=String(e.key||'');
    if(!value||value==='Unidentified')value=e.code||'';
    var name=value.toLowerCase().replace(/^(colorf[0-3]|key_|vk_)/,'');
    if(allowLetters&&name.length===1)return 'rgyb'.indexOf(name);
    return ['red','green','yellow','blue'].indexOf(name);
  }
  function releaseKey(){heldKey=heldCount=lastPress=0;lastChannelKey='';}
  document.addEventListener('keyup',releaseKey,true);
  window.addEventListener('blur',releaseKey);
  function stride(e,k,size){
    // Some TVs send a stream of keydowns without setting KeyboardEvent.repeat.
    var now=Date.now();
    if(k!==heldKey||(!e.repeat&&(!e.isTrusted||now-lastPress>450)))heldCount=0;
    heldKey=k;lastPress=now;heldCount++;
    if(heldCount>=14&&size>500)return 40;
    if(heldCount>=6&&size>16)return 8;
    return 1;
  }
  function cycle(pos,total){return total?(pos+total)%total:0;}
  function clamp(n,max){return Math.min(Math.max(0,max),Math.max(0,n));}
  // A single extra entry handles browser Back on remotes that send no key event.
  function guardBack(){
    try {
      if(!history.state || !history.state.aerialGuide)history.pushState({aerialGuide:true},'',location.href);
      pushed=true;
    }catch(e){pushed=false;}
  }
  function reset(){
    phase='library';releaseKey();
    groupView=channelView=null;
    clearTimeout(toastTimer);clearTimeout(hudTimer);clearDigits();
    $('term').blur();$('term').value='';typing=false;
    show($('search'),false);show($('toast'),false);
    if(full)closePlayer();else stop();
    show($('guide'),false);
    all=[];groups=[];rows=[];
  }
  function library(fromHistory){
    if(phase!=='guide')return;
    reset();
    if(pushed && !fromHistory){
      try{if(history.state && history.state.aerialGuide)history.back();}catch(e){}
    }
    pushed=false;
    window.openLibrary();
  }
  function openGuide(channels,demo,countries){
    reset();
    sample=!!demo;
    all=channels.map(function(c,n){
      return {id:c.id,name:c.name,checked:!!c.checked,provider:c.provider||'',group:c.group||'Ungrouped',country:c.country||'',src:c.src,type:c.type,number:n+1};
    });
    $('mode').textContent=sample?'Playback test':'Live TV';
    $('countLabel').textContent=sample?'Sample video':all.length.toLocaleString()+(all.length===1?' channel':' channels');
    show($('manage'),true);
    try{favourites=JSON.parse(localStorage.getItem('aerial-favourites')||'{}')||{};}catch(e){favourites={};}
    if(typeof favourites!=='object'||Array.isArray(favourites))favourites={};
    canGroup=!!countries&&all.some(function(c){return !!c.country;});
    byCountry=canGroup;
    show($('railTitle'),!canGroup);
    show($('groupMode'),canGroup);
    $('term').placeholder=canGroup?'Channel or country name':'Type a channel name';
    buildGroups();
    selected=gpos=cursor=action=0;query='';zone='list';
    phase='guide';guardBack();show($('guide'),true);
    filter();render();
  }
  function buildGroups(){
    var map=Object.create(null),list=[];
    groups=[{name:'All channels',icon:'tv',items:all},{name:'Favourites',icon:'star',items:[]}];
    all.forEach(function(c){
      var labels=byCountry?[c.country||'Other']:(canGroup?c.group.split(';'):[c.group]);
      labels.forEach(function(label){
        var name=label.trim();
        if(!name||canGroup&&/^(undefined|ungrouped)$/i.test(name))name='Other';
        if(!map[name]){
          map[name]={name:name,items:[]};
          list.push(map[name]);
        }
        var a=map[name].items;
        if(a[a.length-1]!==c)a.push(c);
      });
      if(favourites[c.id])groups[1].items.push(c);
    });
    function priority(name){
      if(name==='Other')return 4;
      if(byCountry&&name==='Morocco')return 0;
      if(byCountry&&name==='Algeria')return 1;
      return 2;
    }
    if(canGroup)list.sort(function(a,b){return priority(a.name)-priority(b.name)||a.name.localeCompare(b.name);});
    groups=groups.concat(list);
    $('groupLabel').textContent=byCountry?'Countries':'Genres';
    $('groupMode').title=byCountry?'Group by genre':'Group by country';
    $('groupMode').setAttribute('aria-label',byCountry?'Countries, switch to genres':'Genres, switch to countries');
  }
  function switchGroups(){
    if(!canGroup)return;
    byCountry=!byCountry;buildGroups();
    selected=gpos=cursor=action=0;query='';zone='groups';
    filter();render();
  }
  function groupPage(n){
    if(groups.length<=8)return;
    gpos=clamp(gpos+n,groups.length-1);zone='groups';render();
  }
  function description(c){
    if(!canGroup)return c.group;
    var categories=c.group.split(';').join(' · ');
    if(/^(undefined|ungrouped)$/i.test(categories))categories='';
    return [c.country,categories,c.provider,c.checked?'Manifest checked':''].filter(function(s){return !!s;}).join(' · ')||'Other';
  }
  function filter(){
    var needle=query.toLowerCase();
    rows=needle?groups[selected].items.filter(function(c){return c.name.toLowerCase().indexOf(needle)>=0||canGroup&&c.country.toLowerCase().indexOf(needle)>=0;}):groups[selected].items;
    cursor=clamp(cursor,rows.length-1);
    if(!rows.length && zone!=='groups')zone='search';
    if(rows.length<=8&&zone==='pages')zone='list';
  }
  function pickGroup(n){
    gpos=selected=n;cursor=0;query='';zone='list';filter();render();
  }
  function windowStart(at,count,max){return clamp(at-Math.floor(max/2),count-max);}
  function render(){
    if(phase!=='guide')return;
    $('manage').classList.toggle('active',zone==='manage');
    $('groupMode').classList.toggle('active',zone==='groupMode');
    $('searchBtn').className=zone==='search'?'active':'';
    $('searchTitle').textContent=query?'“'+query+'” · '+rows.length:(canGroup?'Search channels or countries':'Search channels');
    // Reuse the visible DOM between page changes on slower TVs.
    var start=windowStart(gpos,groups.length,8);
    show($('groupPager'),groups.length>8);
    $('groupPage').textContent=(start+1)+'–'+Math.min(start+8,groups.length)+' / '+groups.length;
    var holder=$('groups'),i,j;
    if(groupView!==groups||previousGroups!==start){
      groupView=groups;previousGroups=start;holder.textContent='';
      groups.slice(start,start+8).forEach(function(g,i){
        var n=start+i;
        var item=button(null,'item',function(){pickGroup(n);});
        if(g.icon)putIcon(item,g.icon);
        if(g.name.length>14)item.classList.add('longName');
        if(n===1)item.classList.add('endPinned');
        item.title=g.name;
        item.appendChild(el('span',g.name));
        item.appendChild(el('em',g.items.length));
        holder.appendChild(item);
      });
    }
    for(i=0;i<holder.children.length;i++){
      j=i+start;
      holder.children[i].classList.toggle('selected',j===selected);
      holder.children[i].classList.toggle('active',zone==='groups'&&j===gpos);
    }
    start=Math.floor(cursor/8)*8;
    holder=$('channels');
    if(channelView!==rows||previousRows!==start){
      channelView=rows;previousRows=start;holder.textContent='';
      rows.slice(start,start+8).forEach(function(c,i){
        var n=start+i;
        var item=button(null,'item',function(){
          cursor=n;zone='list';render();watch();
        });
        item.appendChild(el('b',('00'+c.number).slice(-Math.max(3,String(c.number).length)),'num'));
        item.appendChild(el('span',c.name));
        if(favourites[c.id]){
          var mark=el('div',null,'star');putIcon(mark,'star');item.appendChild(mark);
        }
        holder.appendChild(item);
      });
    }
    for(i=0;i<holder.children.length&&rows.length;i++){
      holder.children[i].className='item'+(start+i===cursor?(zone==='list'?' active':' selected'):'');
    }
    if(!rows.length){
      holder.textContent='';
      holder.appendChild(el('p',query?'No matches. Change your search or clear it.':'Press Yellow or choose the star on a channel to save it here.','empty'));
    }
    var longList=rows.length>8, fast=zone==='pages';
    show($('prev'),longList);show($('next'),longList);
    show($('fastPage'),longList);show($('progress'),longList);
    $('position').style.width=(rows.length?(cursor+1)*100/rows.length:0)+'%';
    $('fastPage').classList.toggle('active',fast);
    $('fastPage').textContent=fast?'↑ ↓  Page mode':'→ Page mode';
    $('moveHint').lastChild.nodeValue=fast?' Jump 8':' Browse';
    $('okHint').lastChild.nodeValue=fast?' Return':' Select';
    $('counter').textContent=rows.length?(cursor+1)+' / '+rows.length:'';
    var c=rows[cursor];
    $('category').textContent=c?description(c):'';
    $('name').textContent=c?c.name:(query?'No channels found':'No favourites yet');
    $('explain').textContent=!c?'':sample?'Press OK to test picture and sound. Choose Playlists to add your channels.':fast?'Up and Down jump 8 channels. Press OK to return to the list or Right for controls.':longList?'Hold ↑ ↓ to scroll faster. Press Right for page mode.':'Press OK to watch. While watching, Red goes back one channel and Green goes forward.';
    show($('actions'),!!c);
    $('screen').style.cursor=c?'pointer':'default';
    actions.forEach(function(id,n){
      $(id).className=(n===0?'primary':'outline')+(zone==='actions'&&n===action?' active':'');
    });
    var liked=!!(c&&favourites[c.id]);
    $('fav').classList.toggle('liked',liked);
    $('yellowKey').textContent=liked?'Unfavourite':'Favourite';
    if(!$('sound').firstChild)soundIcon();
  }
  function soundIcon(){
    var kind=video.muted?'mute':'sound';
    putIcon($('sound'),kind);putIcon($('hudSound'),kind);
  }
  function sound(){video.muted=!video.muted;soundIcon();if(full)hud();}
  function favourite(){
    var c=full?current:rows[cursor];
    if(!c)return;
    if(favourites[c.id])delete favourites[c.id];
    else favourites[c.id]=true;
    toast(favourites[c.id]?'Added to favourites':'Removed from favourites');
    try{localStorage.setItem('aerial-favourites',JSON.stringify(favourites));}catch(e){}
    groupView=channelView=null;
    groups[1].items=all.filter(function(item){return !!favourites[item.id];});
    filter();render();
    if(full)hud();
  }
  function stateChanged(s,message){
    if(current&&current.provider){
      AerialSources.result(current,s);
      if(s==='error')message='Stream unavailable. Press OK to retry. Home → Refresh restores failed links.';
    }
    state=s;
    $('message').textContent=message||'';
    show($('message'),!!message);
    if(full)hud();
  }
  function hud(){
    if(!full||!current||!$('watchList').hidden)return;
    if($('hudName').textContent!==current.name)$('hudName').textContent=current.name;
    $('hudGroup').textContent='CH '+current.number+'   /   '+description(current);
    var noStep=!rows.length||(rows.length===1&&rows[0]===current);
    $('hudPrevious').disabled=$('hudNext').disabled=noStep;
    $('hudChannels').disabled=!rows.length;
    putIcon($('hudPlay'),state==='playing'||state==='loading'?'pause':'play');
    $('hudFav').classList.toggle('liked',!!favourites[current.id]);
    $('hudFav').textContent=favourites[current.id]?'Unfavourite':'Favourite';
    revealHud();
  }
  function revealHud(){
    if(!full||!current||!$('watchList').hidden)return;
    clearTimeout(hudTimer);
    $('hud').classList.remove('compact');
    show($('hud'),true);$('screen').style.cursor='default';
    if(state==='playing')hudTimer=setTimeout(function(){
      var focus=document.activeElement;
      if($('hud').contains(focus)&&!$('channelControls').contains(focus))return;
      $('hud').classList.add('compact');
    },3400);
  }
  function hideWatchList(){
    show($('watchList'),false);
    $('hudChannels').setAttribute('aria-expanded','false');
  }
  function returnToPicture(){
    hideWatchList();$('screen').focus();hud();
  }
  function chooseWatchChannel(index){
    var channel=rows[index];
    if(!channel)return;
    cursor=index;
    returnToPicture();
    if(channel!==current||state==='error'||state==='ended')watch();
  }
  function drawWatchPage(slot){
    var start=watchPage*watchPageSize, items=rows.slice(start,start+watchPageSize);
    var holder=$('watchListRows'), fragment=document.createDocumentFragment();
    items.forEach(function(c,i){
      var row=button(null,'watchListRow',function(){chooseWatchChannel(start+i);});
      row.tabIndex=0;
      if(c===current)row.setAttribute('aria-current','true');
      row.appendChild(el('b',String(i+1),'numberKey'));
      row.appendChild(el('span',c.name,'watchChannelName'));
      row.appendChild(el('span','CH '+c.number,'watchChannelNumber'));
      fragment.appendChild(row);
    });
    holder.textContent='';holder.appendChild(fragment);
    $('watchListPage').textContent=(start+1)+'–'+(start+items.length)+' / '+rows.length;
    $('watchListPrev').disabled=watchPage===0;
    $('watchListNext').disabled=start+items.length>=rows.length;
    holder.children[clamp(slot,items.length-1)].focus();
  }
  function openWatchList(){
    if(!full||!rows.length)return;
    clearDigits();show($('toast'),false);clearTimeout(hudTimer);
    var at=rows.indexOf(current);
    if(at<0)at=cursor;
    watchPage=Math.floor(at/watchPageSize);
    show($('hud'),false);
    show($('watchList'),true);$('hudChannels').setAttribute('aria-expanded','true');
    drawWatchPage(at%watchPageSize);
  }
  function turnWatchPage(step){
    var next=clamp(watchPage+step,Math.ceil(rows.length/watchPageSize)-1);
    if(next===watchPage)return;
    watchPage=next;drawWatchPage(step>0?0:watchPageSize-1);
  }
  function stop(){
    current=null;player.stop();
    show($('message'),false);show($('hud'),false);show($('poster'),true);
  }
  function closePlayer(){
    if(!full)return;
    full=false;clearTimeout(hudTimer);clearDigits();hideWatchList();stop();
    $('screen').className='';
    try{
      if(document.fullscreenElement && document.exitFullscreen)document.exitFullscreen();
      else if(document.webkitFullscreenElement && document.webkitExitFullscreen)document.webkitExitFullscreen();
    }catch(e){}
    zone=rows.length?'list':'search';render();
  }
  function expand(){
    full=true;
    $('screen').className='full';
    $('screen').focus();
    // The TV viewport already fills the screen. Keep playback and its remote
    // controls in the web page when using the built-in VIDAA browser.
    if(tvViewport)return;
    try{
      var doc=document.documentElement, request=doc.requestFullscreen||doc.webkitRequestFullscreen;
      if(request){
        var p=request.call(doc);
        if(p && p.catch)p.catch(function(){});
      }
    }catch(e){}
  }
  function watch(){
    var c=rows[cursor];
    if(!c)return;
    if(!full)expand();
    current=c;
    show($('poster'),false);
    player.play(c.src,c.type);
    hud();
  }
  function toggle(){player.toggle();hud();}
  function change(step){
    if(!rows.length)return;
    var at=rows.indexOf(current);
    if(at<0){
      // The playing channel may just have been removed from Favourites.
      at=0;
      while(at<rows.length&&rows[at].number<current.number)at++;
      cursor=cycle(at+(step<0?-1:0),rows.length);
    }else cursor=cycle(at+step,rows.length);
    if(rows[cursor]!==current)watch();
    else hud();
  }
  function remoteChange(e,step){
    var now=Date.now(), key=step>0?'next':'previous';
    var held=e.repeat||(lastChannelKey===key&&now-lastChannelAt<450);
    lastChannelKey=key;lastChannelAt=now;
    if(!held)change(step);
  }
  function fullscreenChanged(){
    if(full && !document.fullscreenElement && !document.webkitFullscreenElement)closePlayer();
  }
  document.addEventListener('fullscreenchange',fullscreenChanged);
  document.addEventListener('webkitfullscreenchange',fullscreenChanged);
  window.addEventListener('popstate',function(){
    if(phase!=='guide')return;
    if(full){if($('watchList').hidden)closePlayer();else returnToPicture();guardBack();}
    else if(typing){endSearch(false);guardBack();}
    else library(true);
  });
  function clearDigits(){clearTimeout(numTimer);digits='';}
  function tune(){
    var input=digits,n=Number(input);clearDigits();show($('toast'),false);
    if(full&&input==='0')return openWatchList();
    if(!n||n>all.length)return toast('Channel number unavailable');
    selected=gpos=0;zone='list';query='';cursor=n-1;filter();render();watch();
  }
  function number(key){
    clearTimeout(numTimer);
    digits=(digits+key).slice(-5);
    toast(full&&digits==='0'?'0 · Channel list':('Channel '+digits),1800);
    numTimer=setTimeout(tune,1400);
  }
  function drawLetters(){
    var holder=$('letters');holder.textContent='';
    chars.forEach(function(key,n){
      holder.appendChild(button(key,(n===letters?'active ':'')+(n>=36?'wide':''),function(){
        letters=n;letter(key);
      }));
    });
  }
  function search(){
    clearDigits();show($('toast'),false);typing=true;letters=0;$('term').value=query;
    show($('search'),true);drawLetters();
    // Keep the grid active until the viewer clicks the field or types a character.
  }
  function endSearch(apply){
    $('term').blur();typing=false;show($('search'),false);
    if(apply){
      query=$('term').value.trim();selected=gpos=cursor=0;zone='list';filter();
    }
    render();
  }
  function letter(key){
    var term=$('term');
    if(key==='Done')return endSearch(true);
    if(key==='Clear')term.value='';
    else if(key==='Delete')term.value=term.value.slice(0,-1);
    else term.value=(term.value+(key==='Space'?' ':key)).slice(0,80);
    drawLetters();
  }
  function letterMove(k){
    var width=letters>=36?4:9;
    if(k===37||k===39)letters=letters-(letters%width)+cycle(letters%width+(k===37?-1:1),width);
    if(k===38)letters=letters>=36?27+(letters-36)*2:letters<9?36+Math.min(3,Math.floor(letters/2)):letters-9;
    if(k===40)letters=letters>=36?(letters-36)*2:letters>=27?36+Math.min(3,Math.floor((letters-27)/2)):letters+9;
    drawLetters();
  }
  function page(n){
    cursor=clamp(cursor+n,rows.length-1);
    if(zone!=='pages')zone=rows.length?'list':'search';
    render();
  }
  function jump(n){
    if(zone==='groups'||zone==='groupMode')groupPage(n);
    else page(n);
  }
  function pageMode(){
    zone=zone==='pages'?'list':'pages';render();
  }
  function colour(n){
    if(typing){
      if(n===0)endSearch(false);
      else if(n===1)endSearch(true);
      else letter(n===2?'Delete':'Clear');
      return;
    }
    if(digits){clearDigits();show($('toast'),false);}
    if(n===2)return favourite();
    if(n===3){if(full)closePlayer();return search();}
    if(!full)return jump(n===0?-8:8);
    change(n===0?-1:1);
  }
  function openSaved(){
    if(!groups[1].items.length)return toast('Press Yellow to save a favourite first');
    closePlayer();pickGroup(1);
  }
  function watchListKey(e,k,colour,digit,ok,back){
    if(e.repeat&&k!==9&&k!==38&&k!==40)return;
    if(back||digit==='0')return returnToPicture();
    if(digit>='1'&&digit<='6')return chooseWatchChannel(watchPage*watchPageSize+Number(digit)-1);
    if(digit==='7'||colour===0||k===33||k===37)return turnWatchPage(-1);
    if(digit==='9'||colour===1||k===34||k===39)return turnWatchPage(1);
    if(k===427||k===428){
      returnToPicture();return remoteChange(e,k===427?1:-1);
    }
    var buttons=$('watchList').querySelectorAll('button:not(:disabled)');
    var at=Array.prototype.indexOf.call(buttons,document.activeElement);
    if(ok&&at>=0)return buttons[at].click();
    if(k===9||k===38||k===40){
      var step=k===38||(k===9&&e.shiftKey)?-1:1;
      buttons[cycle(at+step,buttons.length)].focus();
    }
  }
  function navigate(k,back,ok,e){
    if(back){
      if(zone==='pages')zone='list';
      else if(query){query='';cursor=0;zone='list';filter();}
      else if(zone==='actions'||zone==='groups'||zone==='groupMode')zone=rows.length?'list':'search';
      else if(selected)pickGroup(0);
      else return library(false);
    }else if(k===33||k===34||k===427||k===428){
      return jump(k===33||k===427?-8:8);
    }else if(zone==='pages'){
      if(ok||k===37)return pageMode();
      if(k===38||k===40)return page(k===38?-8:8);
      if(k===39){zone='actions';action=0;}
    }else if(zone==='groupMode'){
      if(ok)return switchGroups();
      if(k===40){zone='groups';gpos=0;}
      if(k===38){zone='groups';gpos=groups.length-1;}
      if(k===39)zone='search';
    }else if(zone==='groups'){
      if(k===38||k===40){
        var groupStep=stride(e,k,groups.length)*(k===38?-1:1);
        if(e.repeat||heldCount>1)gpos=clamp(gpos+groupStep,groups.length-1);
        else if(canGroup&&k===38&&gpos===0)zone='groupMode';
        else gpos=cycle(gpos+groupStep,groups.length);
      }
      if(k===39||ok)return pickGroup(gpos);
    }else if(zone==='manage'){
      if(ok)return library(false);
      if(k===37||k===40)zone='search';
    }else if(zone==='search'){
      if(ok)return search();
      if(k===38)zone='manage';
      if(k===37)zone='groups';
      if(k===40 && rows.length){zone='list';cursor=0;}
      if(k===39&&rows.length){zone='actions';action=0;}
    }else if(zone==='list'){
      if(ok)return watch();
      if(k===37){zone='groups';gpos=selected;}
      if(k===39){if(rows.length>8)return pageMode();zone='actions';action=0;}
      if(k===38||k===40){
        var step=stride(e,k,rows.length)*(k===38?-1:1);
        if(e.repeat||heldCount>1)return page(step);
        if(k===38&&!cursor)zone='search';
        else cursor=cycle(cursor+step,rows.length);
      }
    }else if(zone==='actions'){
      if(k===37||k===38){if(action)action--;else zone='list';}
      if(k===39||k===40)action=cycle(action+1,actions.length);
      if(ok)return [watch,favourite,sound][action]();
    }
    render();
  }
  document.addEventListener('keydown',function(e){
    if(phase!=='guide'||e.altKey||e.ctrlKey||e.metaKey)return;
    var names={ArrowUp:38,ArrowDown:40,ArrowLeft:37,ArrowRight:39,ChannelUp:427,ChannelDown:428,PageUp:33,PageDown:34};
    var k=names[e.key]||names[e.code]||e.keyCode||e.which;
    var ok=k===13||e.key==='Enter'||e.key==='Select'||k===23;
    var back=k===8||k===27||k===461||k===10009||e.key==='Back'||e.key==='BrowserBack'||e.key==='GoBack';
    var arrow=k>=37&&k<=40;
    var digit=/^[0-9]$/.test(e.key)?e.key:k>=48&&k<=57?String(k-48):k>=96&&k<=105?String(k-96):'';
    var key=colourKey(e,!typing);
    // Leave the arrow pad to the TV browser's pointer or spatial navigation.
    if(full&&tvViewport&&arrow)return;
    if(full&&!$('watchList').hidden){
      if(!back&&!ok&&!digit&&!arrow&&key===-1&&[9,33,34,427,428].indexOf(k)<0)return;
      e.preventDefault();e.stopImmediatePropagation();
      return watchListKey(e,k,key,digit,ok,back);
    }
    if(key!==-1){
      e.preventDefault();e.stopImmediatePropagation();
      if(full&&key<2){
        if(digits){clearDigits();show($('toast'),false);}
        return remoteChange(e,key===1?1:-1);
      }
      if(!e.repeat||(!typing&&!full&&key<2))colour(key);
      return;
    }
    if(typing){
      if(document.activeElement===$('term')){
        if(ok){e.preventDefault();endSearch(true);}
        else if(k===40){e.preventDefault();$('term').blur();drawLetters();}
        else if(back&&k!==8){e.preventDefault();endSearch(false);}
        return;
      }
      e.preventDefault();e.stopPropagation();
      if(back)endSearch(false);
      else if(ok)letter(chars[letters]);
      else if(arrow)letterMove(k);
      else if(e.key && e.key.length===1){
        var term=$('term');
        term.value=(term.value+e.key).slice(0,80);
        term.focus();
        if(term.setSelectionRange)term.setSelectionRange(term.value.length,term.value.length);
      }
      return;
    }
    if(!ok&&!back&&!arrow&&!digit&&[32,33,34,70,77,83,179,415,19,413,427,428,463].indexOf(k)<0)return;
    // Opening Playlists can enable the library's own key handler mid-event.
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat&&(ok||back||digit))return;
    if(digit)return number(digit);
    if(digits&&ok)return tune();
    if(digits){clearDigits();show($('toast'),false);if(back)return;}
    if(k===70)return favourite();
    if(k===77)return sound();
    if(full){
      if(back||k===37||k===413)closePlayer();
      else if(k===38||k===428||k===33)remoteChange(e,-1);
      else if(k===40||k===427||k===34)remoteChange(e,1);
      else if(k===39)favourite();
      else if(ok&&$('hud').contains(document.activeElement)&&document.activeElement.tagName==='BUTTON')document.activeElement.click();
      else if(ok||k===32||k===179||k===463)toggle();
      else if(k===415)player.resume();
      else if(k===19)player.pause();
      return;
    }
    if(k===83)return search();
    if(k===415||k===32)return watch();
    navigate(k,back,ok,e);
  },true);
  $('screen').onclick=function(){
    if(!full)return watch();
    if(!$('watchList').hidden)return returnToPicture();
    if($('hud').classList.contains('compact'))return hud();
    toggle();
  };
  $('screen').onmousemove=function(e){
    if(!full)return;
    if(tvViewport){
      // Some remotes send OK as Enter while the pointer moves independently of focus.
      var target=e.target;
      while(target&&target!==this&&target.tagName!=='BUTTON')target=target.parentNode;
      if(target&&target.tagName==='BUTTON'&&!target.disabled){
        if(document.activeElement!==target)target.focus();
      }else if($('watchList').hidden&&$('hud').contains(document.activeElement))this.focus();
    }
    revealHud();
  };
  function click(id,action){$(id).onclick=function(e){e.stopPropagation();action();};}
  click('manage',function(){library(false);});
  click('watch',watch);click('fav',favourite);click('sound',sound);
  function bindColours(id){
    var controls=$(id).getElementsByTagName('button');
    for(var i=0;i<4;i++)controls[i].onclick=(function(n){
      return function(e){e.stopPropagation();colour(n);};
    }(i));
  }
  bindColours('guideKeys');bindColours('searchKeys');
  click('hudPrevious',function(){colour(0);});click('hudNext',function(){colour(1);});
  click('hudChannels',openWatchList);
  click('leave',closePlayer);click('hudSaved',openSaved);
  click('hudFav',function(){colour(2);});click('hudSearch',function(){colour(3);});
  $('watchList').onclick=function(e){e.stopPropagation();};
  click('watchListPrev',function(){turnWatchPage(-1);});
  click('watchListNext',function(){turnWatchPage(1);});click('watchListClose',returnToPicture);
  click('fastPage',pageMode);
  click('hudSound',sound);click('hudPlay',toggle);
  click('groupMode',switchGroups);
  click('groupPrev',function(){groupPage(-8);});click('groupNext',function(){groupPage(8);});
  click('searchBtn',search);click('prev',function(){page(-8);});click('next',function(){page(8);});
  function wheel(node,fn){
    node.addEventListener('wheel',function(e){
      if(phase!=='guide'||typing||full)return;
      e.preventDefault();fn(e.deltaY>0?1:-1);
    },{passive:false});
  }
  wheel($('channels'),function(d){page(3*d);});
  wheel($('groups'),function(d){gpos=clamp(gpos+d*3,groups.length-1);zone='groups';render();});
  window.addEventListener('pagehide',function(){if(full)closePlayer();});
  window.Guide={open:openGuide,colourKey:colourKey};
}());
