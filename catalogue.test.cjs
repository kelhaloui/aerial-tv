// Offline checks. Run with "node catalogue.test.cjs" from the player folder.
'use strict';
const assert=require('node:assert/strict');
global.window=global;
Object.defineProperty(global,'localStorage',{value:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}}});
require('./iptv.js');
require('./library.js');
require('./sources.js');
const countries=Object.fromEntries(AerialDirectory.countries);
const url='https://example.org/source.m3u';
const known=Object.create(null);
const read=(source,list,arabic=false)=>AerialSources.read(source,list,url,countries,arabic,known);
AerialSources.metadata(JSON.stringify({arabic:['news.qa'],blocked:['unsafe.fr'],genres:{'news.qa':'News'}}));
const ft='#EXTM3U\n'+[
 ['news.qa','QA','Qatar','Sample Arabic','one.m3u8'],
 ['other.gb','GB','United Kingdom','Documentary','two.mpd'],
 ['unsafe.fr','FR','France','Hidden','blocked.m3u8'],
 ['vod.de','DE','VOD Movies','Film','film.m3u8'],
 ['bad.eg','EG','Egypt','Watch page','watch?v=abc'],
 ['dup.qa','QA','Qatar','Duplicate','one.m3u8'],
 ['skip.it','IT','Italy','Adult','skipped.m3u8'],
 ['auth.it','IT','Italy','Restricted','private.m3u8?token=example'],
 ['http.us','US','USA','Insecure','insecure.m3u8']
].map(([id,cc,group,name,path])=>'#EXTINF:-1 tvg-id="'+id+'" tvg-country="'+cc+'" group-title="'+group+'",'+name+'\n'+
  (id==='http.us'?'http://':'https://')+'example.org/'+path).join('\n');
const rows=read('free',ft);
assert.deepEqual(rows.map(c=>c.country),['Qatar','United Kingdom']);
assert.deepEqual(read('free',ft,true).map(c=>c.group),['News']);
const table=[
 '## Int. África',
 '| Medi1 TV Marruecos | [m3u8 # AR](https://example.org/medi1tv-arabic/index.m3u8) - [m3u8 # AR](https://example.org/medi1tv-afrique/index.m3u8) | - | - | - | - |',
 '## Informativos',
 '| Test | [m3u8](https://example.org/path(test)/live.m3u8) | - | - | Test.TV | - |',
 '| Header | [m3u8](https://example.org/skip.m3u8) | - | - | - | UAG,REF |',
 '| Portal | [youtube](https://example.org/watch) | - | - | - | - |'
].join('\n');
assert.deepEqual(read('tdt',table).map(c=>c.country),['Morocco','Morocco','Spain']);
assert.deepEqual(read('tdt',table,true).map(c=>c.name),['Medi1TV Arabic']);
const sample=rows[0],now=Date.now;
AerialSources.result(sample,'error');
assert.equal(AerialSources.available(sample),false);
Date.now=()=>now()+7*3600000;
assert.equal(AerialSources.available(sample),true);
Date.now=now;
AerialSources.result(sample,'error');
AerialSources.result(sample,'playing');
assert.equal(AerialSources.available(sample),true);
console.log('Passed catalogue parsing, language, country, safety and expiry checks.');
