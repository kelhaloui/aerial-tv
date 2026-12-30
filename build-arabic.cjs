// Build the public TV guide. Checks fetch playlist documents only.
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
global.window = global;
require('./iptv.js');
require('./library.js');
require('./sources.js');

const base = 'https://iptv-org.github.io/';
const lists = {
  languages: base+'api/languages.json', sources: base+'api/feeds.json',
  channels: base+'api/channels.json', world: base+'iptv/index.m3u',
  ara: base+'iptv/languages/ara.m3u', arb: base+'iptv/languages/arb.m3u',
  arz: base+'iptv/languages/arz.m3u', free: AerialSources.urls.free, tdt: AerialSources.urls.tdt
};
const countries = Object.fromEntries(AerialDirectory.countries);
const countryCodes = Object.fromEntries(AerialDirectory.countries.map(([code,name])=>[name,code]));
const output = path.join(__dirname,'playlists','Arabic-TV.m3a');
const clean = value => (value || '').replace(/["\r\n]/g,' ').trim();
const origin = 'https://kelhaloui.github.io';

async function input(key, folder) {
  if (folder) return fs.readFile(path.join(folder,key),'utf8');
  const response = await fetch(lists[key],{signal:AbortSignal.timeout(45000)});
  if (!response.ok) throw new Error('Directory unavailable: '+key);
  return response.text();
}
function languageCodes(data) {
  return new Set(JSON.parse(data.languages).filter(l=>/\bArabic\b/i.test(l.name)).map(l=>l.code));
}
function candidates(data, highlights) {
  const arabicCodes = languageCodes(data);
  const feeds = new Map(), primary = new Set(), known = Object.create(null);
  for (const f of JSON.parse(data.sources)) {
    const id = f.channel.toLowerCase(), speaksArabic = f.languages.some(code=>arabicCodes.has(code));
    feeds.set(id+'@'+f.id.toLowerCase(),speaksArabic);
    if (speaksArabic && f.is_main) primary.add(id);
  }
  const stations = new Map(JSON.parse(data.channels).map(s=>[s.id.toLowerCase(),s]));
  const rows = new Map();
  function add(channel) {
    const station = stations.get(channel.station);
    if ((station && (station.is_nsfw || station.closed)) || !AerialSources.publicChannel(channel)) return;
    // Only reusable public playback addresses belong in a committed guide.
    const url = new URL(channel.src);
    if (/[|{}\[\]]/.test(channel.src) || /(?:youtube\.com|youtu\.be)$/i.test(url.hostname) ||
        /(?:^|[?&])(?:user(?:name)?|pass(?:word)?|auth(?:orization)?|token|api[_-]?key|key|sig(?:nature)?|expires?)=/i.test(url.search)) return;
    if (rows.has(channel.src)) return;
    channel.countryCode = countryCodes[channel.country] || (station ? station.country.toLowerCase() : '');
    if (channel.group==='Ungrouped' && station) channel.group=station.categories.join(';') || 'Other';
    rows.set(channel.src,channel);
  }
  for (const code of ['ara','arb','arz']) {
    AerialSources.read('languages/'+code,data[code],lists[code],countries,true,known).forEach(add);
  }
  // Use the exact regional/language feed, as one broadcaster can have several languages.
  for (const c of AerialList.parse(data.world,lists.world,countries).channels) {
    const exact = feeds.get(c.feed);
    if (exact === true || (exact === undefined && primary.has(c.station))) add(c);
  }
  AerialSources.read('./arabic-highlights',highlights,origin+'/aerial-tv/arabic-highlights.m3u',countries,true,known).forEach(add);
  for (const c of AerialSources.read('free',data.free,lists.free,countries,true,known)) {
    if (feeds.get(c.feed)!==false) add(c);
  }
  AerialSources.read('tdt',data.tdt,lists.tdt,countries,true,known).forEach(add);
  return [...rows.values()];
}
function publicURL(value, baseURL) {
  const href = new URL(value,baseURL).href;
  if (!href.startsWith('https://') || AerialList.parse(href).channels[0].src!==href) throw Error('Unsupported target');
  return href;
}
async function documentAt(address, signal) {
  let url = publicURL(address);
  for (let redirects=0; redirects<=4; redirects++) {
    const response = await fetch(url,{redirect:'manual',signal,headers:{Origin:origin}});
    if ([301,302,303,307,308].includes(response.status)) {
      const location=response.headers.get('location');
      await response.body?.cancel();
      if (!location) return null;
      url=publicURL(location,url);
      continue;
    }
    const type=response.headers.get('content-type') || '';
    if (!response.ok || /^(?:video\/|image\/|text\/html|audio\/(?!.*(?:mpegurl|m3u)))/i.test(type)) {
      await response.body?.cancel(); return null;
    }
    const reader=response.body.getReader(), parts=[];
    let size=0;
    try {
      while (true) {
        const {value,done}=await reader.read();
        if (done) break;
        size+=value.length;
        if (size>512*1024 || (!parts.length && value.length>=32 &&
            !/^\s*(?:#EXTM3U|<\?xml|<MPD\b|<!--)/i.test(Buffer.from(value).toString('utf8',0,128)))) return null;
        parts.push(value);
      }
    } finally { await reader.cancel().catch(()=>{}); }
    return {url,text:Buffer.concat(parts).toString('utf8').trimStart()};
  }
  return null;
}
function plainMedia(text) {
  return /^#EXTM3U\b/.test(text) && /^#EXT-X-TARGETDURATION:/m.test(text) &&
    /^#EXTINF:[^\r\n]*[\r\n]+(?:#[^\r\n]*[\r\n]+)*[^#\s]/m.test(text) &&
    !/^#EXT-X-(?:SESSION-)?KEY:.*(?:SAMPLE-AES|KEYFORMAT="(?!identity"))/im.test(text);
}
async function check(channel) {
  if (channel.type!=='hls') return false;
  try {
    const signal=AbortSignal.timeout(14000);
    const master=await documentAt(channel.src,signal);
    if (!master) return false;
    if (/^<[^]*?<MPD\b|^<MPD\b/i.test(master.text))
      return /<Representation\b/i.test(master.text) && /<Segment(?:Template|List|Base)\b/i.test(master.text) && !/<ContentProtection\b/i.test(master.text);
    if (plainMedia(master.text)) return true;
    if (!/^#EXTM3U\b/.test(master.text)) return false;
    const variants=[...master.text.matchAll(/^#EXT-X-STREAM-INF:([^\r\n]*)[\r\n]+([^#\r\n]+)$/gm)];
    variants.sort((a,b)=>Number((a[1].match(/\bBANDWIDTH=(\d+)/)||[])[1]||0)-Number((b[1].match(/\bBANDWIDTH=(\d+)/)||[])[1]||0));
    for (const variant of variants.slice(0,2)) {
      const media=await documentAt(publicURL(variant[2].trim(),master.url),signal);
      if (media && plainMedia(media.text)) return true;
    }
  } catch (_) {}
  return false;
}
function broadcasterDirectory(data) {
  const codes=languageCodes(data);
  const ids=new Set(JSON.parse(data.sources).filter(f=>f.languages.some(l=>codes.has(l))).map(f=>f.channel));
  const snrt={ 'AlAoula.ma':'al-aoula', 'Arryadia.ma':'arryadia', 'Assadissa.ma':'assadissa',
    'AlMaghribia.ma':'almaghribia','Athaqafia.ma':'athaqafia','LaayouneTV.ma':'laayoune','TamazightTV.ma':'tamazight' };
  const entries=[];
  for (const c of JSON.parse(data.channels)) {
    if (!ids.has(c.id) || c.closed || c.is_nsfw || !AerialSources.publicChannel({station:c.id.toLowerCase(),name:c.name,group:c.categories.join(' ')})) continue;
    const website=snrt[c.id]?'https://snrtlive.ma/ar/'+snrt[c.id]:c.website;
    if (!website) continue;
    try {
      const link=publicURL(website);
      entries.push([c.name,countries[c.country.toLowerCase()==='gb'?'uk':c.country.toLowerCase()]||c.country,link,(c.alt_names||[]).join(' ')]);
    } catch (_) {}
  }
  return entries.sort((a,b)=>a[0].localeCompare(b[0],'en')||a[1].localeCompare(b[1],'en'));
}
async function build() {
  const data={};
  await Promise.all(Object.keys(lists).map(async key=>{data[key]=await input(key,process.argv[2]);}));
  AerialSources.metadata(await fs.readFile(path.join(__dirname,'channel-data.json'),'utf8'));
  const rows=candidates(data,await fs.readFile(path.join(__dirname,'arabic-highlights.m3u'),'utf8'));
  if (rows.length<100) throw Error('Incomplete public channel directories');
  console.log('Checking '+rows.length+' public Arabic stream addresses');
  let next=0;
  await Promise.all(Array.from({length:12},async ()=>{
    while (next<rows.length) {const row=rows[next++]; row.checked=await check(row);}
  }));
  const checked=rows.filter(c=>c.checked).length;
  if (!checked) throw Error('No manifest checks succeeded; keeping the published guide');
  rows.sort((a,b)=>Number(b.checked)-Number(a.checked)||a.name.localeCompare(b.name,'en')||a.src.localeCompare(b.src,'en'));
  const date=new Date().toISOString().slice(0,10);
  const lines=['#EXTM3U','# Aerial TV Arabic guide. Manifest check '+date+'.',
    '# Sources: IPTV-org public language lists and feed database, Free-TV, TDTChannels and Aerial highlights.'];
  for (const c of rows) {
    let attributes='tvg-language="Arabic"';
    if (c.feed) attributes+=' tvg-id="'+clean(c.feed)+'"';
    if (c.countryCode) attributes+=' tvg-country="'+clean(c.countryCode)+'"';
    if (c.checked) attributes+=' aerial-check="manifest"';
    lines.push('#EXTINF:-1 '+attributes+' group-title="'+clean(c.group)+'",'+clean(c.name),c.src);
  }
  await fs.writeFile(output,lines.join('\n')+'\n');
  await fs.writeFile(path.join(__dirname,'arabic-broadcasters.json'),JSON.stringify(broadcasterDirectory(data))+'\n');
  console.log(checked+' of '+rows.length+' stream manifests confirmed; '+new Set(rows.map(c=>c.countryCode).filter(Boolean)).size+' countries.');
}
if (require.main===module) build().catch(err=>{console.error(err.message);process.exitCode=1;});
module.exports={plainMedia,candidates,broadcasterDirectory};
