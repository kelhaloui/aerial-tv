(function(window){
  'use strict';

  var urls={
    free:'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8',
    tdt:'https://raw.githubusercontent.com/LaQuay/TDTChannels/master/TELEVISION.md'
  };
  // Supplemental URLs that failed two release playback checks. A changed URL
  // gets a new ID, so a provider's replacement link is eligible automatically.
  var failedChecks=['cy7hjis-47kz52','c48l5v8-1dsje0k','c1ufhi9n-1vdh4ij','c1bux6f3-1l9os3z'];
  var data=null,arabic=Object.create(null),blocked=Object.create(null);
  function metadata(json){
    var next=JSON.parse(json);
    if(!next.genres||!Array.isArray(next.arabic)||!Array.isArray(next.blocked))throw new Error('Invalid metadata');
    next.arabic.forEach(function(id){arabic[id]=true;});
    next.blocked.forEach(function(id){blocked[id]=true;});
    data=next;
  }
  function publicChannel(c){
    var text=c.group+' '+c.name;
    return !blocked[c.station]&&!/(?:\b(?:adult(?:s|es)?|nsfw|xxx|erotica?|porn(?:o|ography)?|penthouse|playboy|sexy)\b|\b18\s*\+|fashion\s*tv\s*secrets|miami\s*tv|للكبار\s*فقط|إباحي)/i.test(text);
  }

  // TDTChannels publishes the same table on GitHub with browser access.
  // The ".TV" field in this table is an EPG suffix, never a country code.
  var categories={
    'Nacionales':'General','Informativos':'News','Deportivos':'Sports','Infantiles':'Kids',
    'Eventuales':'Events','Streaming':'Entertainment','Autonómicos':'Regional',
    'Deportivos Int.':'Sports','Musicales':'Music','Religiosos':'Religious'
  };
  var suffixes={
    'Andorra':'ad','Francia':'fr','Italia':'it','Alemania':'de','Reino Unido':'uk','Rumanía':'ro',
    'Turquía':'tr','Montenegro':'me','Islandia':'is','Croacia':'hr','Albania':'al','Ucrania':'ua',
    'USA':'us','México':'mx','Colombia':'co','Perú':'pe','Venezuela':'ve','Ecuador':'ec','Cuba':'cu',
    'Honduras':'hn','Nicaragua':'ni','Costa Rica':'cr','Puerto Rico':'pr','Brasil':'br','China':'cn',
    'Catar':'qa','Japón':'jp','Corea del Sur':'kr','Emiratos Árabes Unidos':'ae','India':'in',
    'Irán':'ir','Singapur':'sg','Camboya':'kh','Macau':'mo','Marruecos':'ma','Guinea Ecuatorial':'gq',
    'Australia':'au','Argentina':'ar','Argelia':'dz','Egipto':'eg','Túnez':'tn','Líbano':'lb'
  };
  function tdtCountry(name,section){
    if(!/\bInt\./.test(section))return 'es';
    if(/^Oman TV\b/.test(name))return 'om';
    if(/^(TVE |TV3 CAT|TV Canaria|Islas Canarias|Star TVE)/.test(name))return 'es';
    if(/^Sportitalia/.test(name))return 'it';
    if(/^San Marino RTV/.test(name))return 'sm';
    if(/^India Today/.test(name))return 'in';
    if(/^Ecuador TV/.test(name))return 'ec';
    if(/^México /.test(name))return 'mx';
    if(/^(CNN Internacional|Bloomberg|Classic Arts Showcase|AKC TV|Tastemade)/.test(name))return 'us';
    var words=name.split(' ');
    while(words.length){
      var suffix=words.join(' ');
      if(Object.prototype.hasOwnProperty.call(suffixes,suffix))return suffixes[suffix];
      words.shift();
    }
    return '';
  }
  function fromTable(text,arabicOnly){
    var out=['#EXTM3U'],section='';
    text.split(/\r?\n/).forEach(function(line){
      if(line.indexOf('## ')===0){section=line.slice(3).trim();return;}
      if(line.charAt(0)!=='|'||!section)return;
      var cells=line.split('|');
      if(cells.length<5||/(?:NONAV|UAG|REF)/i.test(cells[6]||''))return;
      var name=cells[1].trim().replace(/["<>]/g,'');
      if(!name||/fashion\s*tv|miami\s*tv/i.test(name))return;
      var code=tdtCountry(name,section),genre=categories[section]||'International';
      if(/^(Al Jazeera |Al Arabiya |Medi1 TV |.*\bNews\b)/i.test(name))genre='News';
      var links=/\[(?:m3u8|mpd)([^\]]*)\]\((https:\/\/[^\s|]+)\)/ig,m;
      while((m=links.exec(cells[2]))){
        var src=m[2],ar=/#\s*AR\b/i.test(m[1]),title=name;
        if(/medi1tv-afrique/i.test(src)){ar=false;title='Medi1TV Afrique';}
        else if(/medi1tv-maghreb/i.test(src))title='Medi1TV Maghreb';
        else if(/medi1tv-arabic/i.test(src))title='Medi1TV Arabic';
        else if(ar)title+=' (Arabic)';
        else if(/#\s*EN\b/i.test(m[1]))title+=' (English)';
        if(arabicOnly&&!ar)continue;
        out.push('#EXTINF:-1 tvg-country="'+code+'" group-title="'+genre+'",'+title,src);
      }
    });
    return out.join('\n');
  }
  function freeEntry(c,arabicOnly,known){
    if(/^VOD\b/i.test(c.group)||/fashion\s*tv|miami\s*tv/i.test(c.name))return false;
    if(arabicOnly&&!(arabic[c.station]||known[c.station]||/\(AR\)$/i.test(c.group)||/\bArabic\b|العربية/i.test(c.name)))return false;
    c.name=c.name.replace(/\s*[Ⓐ-Ⓩ]\s*$/,'');
    var genre=data&&data.genres[c.station];
    if(!genre&&/^(News|Documentaries|Business|Weather|Music)\b/.test(c.group))
      genre=c.group.split(' ')[0].replace('Documentaries','Documentary');
    c.group=genre||'Other';
    return true;
  }
  // A TV's playback result is local to its region and supported codecs.
  // Only store short, expiring IDs for additional public sources, never URLs.
  var failures=null,storageKey='aerial-unavailable-v1';
  function health(){
    if(failures)return failures;
    try{failures=JSON.parse(localStorage.getItem(storageKey)||'{}');}catch(e){}
    if(!failures||typeof failures!=='object'||Array.isArray(failures))failures={};
    var now=Date.now();
    Object.keys(failures).forEach(function(id){
      if(!/^c[a-z0-9]+-[a-z0-9]+$/.test(id)||typeof failures[id]!=='number'||failures[id]<=now)delete failures[id];
    });
    return failures;
  }
  function result(channel,state){
    if(!channel||!channel.provider||(state!=='playing'&&state!=='error'))return;
    var list=health(),id=channel.id;
    if(state==='playing'){
      if(!list[id])return;
      delete list[id];
    }else{
      if(window.navigator&&window.navigator.onLine===false)return;
      list[id]=Date.now()+6*60*60*1000;
      var ids=Object.keys(list);
      if(ids.length>150)delete list[ids[0]];
    }
    try{localStorage.setItem(storageKey,JSON.stringify(list));}catch(e){}
  }
  function clearFailures(){
    failures={};
    try{localStorage.removeItem(storageKey);}catch(e){}
  }
  function available(channel){return !channel.provider||!(health()[channel.id]>Date.now());}
  function read(source,text,url,countries,arabicOnly,known){
    if(source==='tdt')text=fromTable(text,arabicOnly);
    if(!/^\s*#EXTM3U\b/i.test(text))throw new Error('Missing playlist header');
    var items=AerialList.parse(text,url,countries).channels;
    return items.filter(function(c){
      if(!publicChannel(c))return false;
      if(!urls[source]){
        if(c.station&&/^languages\/(ara|arb|arz)$/.test(source))known[c.station]=true;
        return true;
      }
      // Only direct playlist URLs. Exclude video portals, custom relays and VOD.
      if(!/\.(m3u8|mpd)(?:\/|$)/i.test(c.src.split(/[?#]/)[0]))return false;
      if(/[?&](?:auth(?:orization)?|token|username|password|api[_-]?key|key|sig(?:nature)?)=/i.test(c.src))return false;
      if(failedChecks.indexOf(c.id)!==-1)return false;
      if(source==='free'&&!freeEntry(c,arabicOnly,known))return false;
      c.provider=source==='free'?'Free-TV':'TDTChannels';
      return true;
    });
  }
  window.AerialSources={urls:urls,read:read,publicChannel:publicChannel,metadata:metadata,ready:function(){return !!data;},
    result:result,available:available,clearFailures:clearFailures};
}(window));
