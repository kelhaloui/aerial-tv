// Rebuild Aerial's public catalogue metadata with Node 20+. No media requests.
// Run "node build-tags.cjs" from the repository root. The optional offline
// mode uses the same public files from a local test fixture directory.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sources = [
  ['https://iptv-org.github.io/api/channels.json','current-channels.json'],
  ['https://iptv-org.github.io/api/feeds.json','compare-feeds.json'],
  ['https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8','compare-free-tv.m3u']
];
async function download([url,file]){
  if (process.argv[2] === '--offline') return fs.readFileSync(path.join(process.argv[3],file),'utf8');
  const response = await fetch(url, {signal:AbortSignal.timeout(45000),redirect:'error'});
  if (!response.ok) throw new Error('Cannot read '+url);
  const text = await response.text();
  if (text.length > 50*1024*1024) throw new Error('Unexpected response size');
  return text;
}
async function main(){
  const [channels,feeds,playlist] = await Promise.all(sources.map(download));
  const ids = new Set([...playlist.matchAll(/\btvg-id="([^"@]+)/gi)].map(m=>m[1].toLowerCase()));
  const genres = Object.create(null), arabic = new Set(), blocked = new Set();
  for (const channel of JSON.parse(channels)){
    const id = channel.id.toLowerCase();
    if (channel.is_nsfw || (channel.categories||[]).includes('xxx')) blocked.add(id);
    if (!ids.has(id)) continue;
    const categories = (channel.categories||[]).filter(x=>/^[a-z]{1,32}$/.test(x));
    if (categories.length) genres[id] = categories.map(x=>x[0].toUpperCase()+x.slice(1)).join(';');
  }
  for (const feed of JSON.parse(feeds)){
    const id=feed.channel.toLowerCase();
    if (feed.is_main && ids.has(id) && (feed.languages||[]).some(lang=>['ara','arb','arz'].includes(lang))) arabic.add(id);
  }
  const sorted = values=>[...values].sort();
  if (ids.size<400 || Object.keys(genres).length<200 || arabic.size<10 || !blocked.size)
    throw new Error('Incomplete catalogue metadata, keeping previous data');
  const data = {arabic:sorted(arabic), blocked:sorted(blocked),
    genres:Object.fromEntries(Object.keys(genres).sort().map(id=>[id,genres[id]]))};
  fs.writeFileSync(path.join(__dirname,'channel-data.json'),JSON.stringify(data,null,1)+'\n');
  console.log('Channel IDs with metadata',Object.keys(genres).length,'Arabic',arabic.size,'blocked',blocked.size);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
