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

// A missing home control can stop the whole TV app before the remote is bound.
const fs=require('node:fs');
const home=fs.readFileSync('index.html','utf8');
const ids=new Set([...home.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
for(const entry of ['app.js','guide.js']){
  const source=fs.readFileSync(entry,'utf8');
  for(const m of source.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.has(m[1]),entry+' missing #'+m[1]);
}
for(const name of ['Arabic.m3a','القنوات.M3A','news.m3u','news.M3U8'])assert.equal(AerialList.playlistFilename(name),true);
for(const bad of ['video.m3a.exe','../news.m3a','dir/news.m3u8','dir\\news.m3a','list.mp3'])assert.equal(AerialList.playlistFilename(bad),false);
for(const doc of [home,fs.readFileSync('protect.html','utf8')])assert.match(doc,/accept="[^"]*\.m3a\b/i);
const entryText='#EXTM3U\r\n#EXTINF:-1,الأولى\r\nhttps://example.org/live.m3u8\r\n';
for(const encoded of [Buffer.from('\ufeff'+entryText,'utf8'),Buffer.from('\ufeff'+entryText,'utf16le')]){
  const bytes=encoded.buffer.slice(encoded.byteOffset,encoded.byteOffset+encoded.byteLength);
  assert.equal(AerialList.parse(AerialList.decode(bytes)).channels[0].name,'الأولى');
}
assert.throws(()=>AerialList.parse('ID3\0\0'),/text playlist/);
const media='#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:4,\nsegment.ts';
assert.throws(()=>AerialList.parse(media),/one HLS stream/);
assert.equal(AerialList.parse(media,'https://example.org/stream.m3u8').channels.length,1);
assert.equal(AerialList.parse('#EXTM3U\n#EXTINF:0,News\nstream.m3u8','https://example.org/dir/news.m3a').channels[0].src,'https://example.org/dir/stream.m3u8');
assert.throws(()=>AerialList.parse('#EXTM3U\n#EXTINF:-1 http-referrer="https://example.org/",Unavailable\nhttps://example.org/locked.m3u8'),/No playable/);
const {plainMedia}=require('./build-arabic.cjs');
assert.equal(plainMedia(media),true);
assert.equal(plainMedia('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2000000\nvariant.m3u8'),false);
assert.equal(plainMedia(media+'\n#EXT-X-KEY:METHOD=SAMPLE-AES'),false);
const bundled=AerialList.parse(fs.readFileSync('playlists/Arabic-TV.m3a','utf8'),url,countries).channels;
assert.ok(bundled.length>100);
assert.equal(new Set(bundled.map(c=>c.src)).size,bundled.length);
assert.ok(bundled[0].checked);
assert.ok(bundled.some(c=>c.country==='Morocco'));
assert.ok(bundled.every((c,i)=>!c.checked||i===0||bundled[i-1].checked));
const sites=JSON.parse(fs.readFileSync('arabic-broadcasters.json','utf8'));
assert.ok(sites.some(row=>row[2]==='https://snrtlive.ma/ar/al-aoula'));
assert.ok(sites.every(row=>new URL(row[2]).protocol==='https:'));
console.log('Passed TV controls, file types, Arabic text, relative streams, media manifests and bundled directory checks.');
