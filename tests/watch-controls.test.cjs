const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

const readApp = file => readFileSync(path.join(__dirname, '..', file), 'utf8');

function openPlayer(t, options = {}) {
  const dom = new JSDOM(readApp('index.html'), {
    url: 'https://example.test/aerial-tv/', runScripts: 'outside-only', pretendToBeVisual: true
  });
  t.after(() => dom.window.close());
  const w = dom.window;
  const d = w.document;
  Object.defineProperty(w.navigator, 'userAgent', {value: options.agent || 'Hisense SmartTV (VIDAA)'});
  const played = [];
  let stops = 0, toggles = 0, fullscreenRequests = 0, setState;
  d.documentElement.requestFullscreen = () => { fullscreenRequests++; };
  w.createPlayer = (_, notify) => {
    setState = notify;
    return {
      play(src) { played.push(src); notify('playing'); },
      stop() { stops++; notify('idle'); },
      toggle() { toggles++; }
    };
  };
  let now = 1000, seq = 0;
  const timers = new Map();
  w.Date.now = () => now;
  w.setTimeout = (fn, delay) => {
    timers.set(++seq, {at: now + delay, fn});
    return seq;
  };
  w.clearTimeout = id => timers.delete(id);
  function advance(ms) {
    const until = now + ms;
    while (true) {
      const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > until) break;
      timers.delete(next[0]);
      now = next[1].at;
      next[1].fn();
    }
    now = until;
  }
  w.eval(readApp('common.js'));
  w.eval(readApp('guide.js'));
  const count = options.count || 14;
  const channels = Array.from({length: count}, (_, index) => ({
    id: 'ch' + (index + 1), name: 'Station ' + (index + 1),
    country: index % 2 === 0 ? 'Morocco' : 'Algeria',
    src: 'https://example.test/' + (index + 1), type: 'hls'
  }));
  if (options.favourites) {
    const saved = Object.fromEntries(options.favourites.map(n => ['ch' + n, true]));
    w.localStorage.setItem('aerial-favourites', JSON.stringify(saved));
  }
  w.Guide.open(channels, false, true);
  const get = id => d.getElementById(id);
  if (options.group) {
    const group = [...get('groups').children].find(row => row.title === options.group);
    group.click();
  }
  function send(type, key, code = 0, repeat = false) {
    const event = new w.KeyboardEvent(type, {key, keyCode: code, which: code, repeat, bubbles: true, cancelable: true});
    (d.activeElement || d).dispatchEvent(event);
    return event;
  }
  function tap(key, code = 0) {
    const event = send('keydown', key, code);
    send('keyup', key, code);
    return event;
  }
  tap('Enter', 13);
  return {
    get, tap, send, advance, played, setState, d,
    current: () => get('hudName').textContent,
    full: () => get('screen').classList.contains('full'),
    listOpen: () => !get('watchList').hidden,
    counts: () => ({stops, toggles, fullscreenRequests})
  };
}

test('VIDAA colour and channel keys switch in both directions and leave the arrow pad available', t => {
  const p = openPlayer(t);
  const initial = p.counts();
  assert.equal(initial.fullscreenRequests, 0);
  assert.equal(p.current(), 'Station 1');
  for (const [key, code, expected] of [
    ['Unidentified', 404, 2], ['ChannelUp', 229, 3], ['Unidentified', 427, 4],
    ['ColorF0Red', 0, 3], ['ChannelDown', 229, 2], ['Unidentified', 428, 1],
    ['Unidentified', 403, 14], ['ColorF1Green', 0, 1]
  ]) {
    assert.ok(p.tap(key, code).defaultPrevented);
    assert.equal(p.current(), 'Station ' + expected);
    assert.ok(p.full());
  }
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    assert.equal(p.tap(key).defaultPrevented, false);
  }
  assert.equal(p.current(), 'Station 1');
  assert.deepEqual(p.counts(), initial);
});

test('a held channel button changes once, consecutive taps work and a failed stream can be left', t => {
  const p = openPlayer(t);
  p.send('keydown', 'ChannelUp');
  p.send('keydown', 'ChannelUp', 427, true);
  p.send('keydown', 'ChannelUp');
  assert.equal(p.current(), 'Station 2');
  p.send('keyup', 'ChannelUp');
  p.tap('ChannelUp');
  p.tap('ChannelUp');
  assert.equal(p.current(), 'Station 4');
  p.setState('error', 'Try again');
  p.tap('ColorF0Red');
  assert.equal(p.current(), 'Station 3');
  p.setState('loading');
  p.tap('ColorF1Green');
  assert.equal(p.current(), 'Station 4');
  assert.ok(p.full());
});

test('0 opens the chooser over playback, pages and cancel never restart the stream', t => {
  const p = openPlayer(t);
  const initial = p.counts();
  p.tap('0');
  p.advance(1500);
  assert.ok(p.listOpen());
  assert.equal(p.get('watchListRows').children.length, 6);
  assert.equal(p.d.activeElement.getAttribute('aria-current'), 'true');
  p.tap('9');
  assert.equal(p.get('watchListPage').textContent, '7–12 / 14');
  p.tap('ColorF1Green');
  assert.equal(p.get('watchListPage').textContent, '13–14 / 14');
  p.tap('6');
  assert.ok(p.listOpen());
  assert.ok(p.get('watchListNext').disabled);
  p.tap('7');
  p.tap('ColorF0Red');
  assert.ok(p.get('watchListPrev').disabled);
  p.tap('Back', 461);
  assert.ok(!p.listOpen() && p.full());
  p.tap('0'); p.tap('Enter', 13);
  p.tap('0');
  assert.ok(!p.listOpen() && p.full());
  assert.equal(p.played.length, 1);
  assert.deepEqual(p.counts(), initial);
});

test('numbered chooser rows tune once, and multi-digit channel numbers including leading zeros still work', t => {
  const p = openPlayer(t);
  p.tap('0'); p.tap('Enter', 13);
  p.tap('1');
  assert.equal(p.played.length, 1);
  p.get('hudChannels').click();
  p.tap('9'); p.tap('3');
  assert.equal(p.current(), 'Station 9');
  assert.equal(p.played.length, 2);
  assert.ok(!p.listOpen() && p.full());
  p.tap('0'); p.tap('0'); p.tap('2'); p.tap('Enter', 13);
  assert.equal(p.current(), 'Station 2');
  p.tap('1'); p.tap('3'); p.advance(1500);
  assert.equal(p.current(), 'Station 13');
  p.get('hudChannels').click();
  assert.equal(p.get('watchListPage').textContent, '13–14 / 14');
  p.get('watchListRows').children[1].click();
  assert.equal(p.current(), 'Station 14');
});

test('the pointer buttons remain visible and OK activates a focused button after the HUD fades', t => {
  const p = openPlayer(t);
  p.advance(3500);
  assert.ok(p.get('hud').classList.contains('compact'));
  for (const id of ['hudNext', 'hudPrevious', 'hudChannels']) {
    assert.ok(!p.get(id).closest('[hidden],.secondaryTools'));
  }
  p.get('hudPrevious').click();
  assert.equal(p.current(), 'Station 14');
  p.get('hudNext').focus();
  p.tap('Enter', 13);
  assert.equal(p.current(), 'Station 1');
  assert.equal(p.counts().toggles, 0);
});

test('surfing and the chooser stay in the selected country', t => {
  const p = openPlayer(t, {group: 'Morocco'});
  p.tap('ChannelDown');
  assert.equal(p.current(), 'Station 13');
  p.tap('ChannelUp');
  assert.equal(p.current(), 'Station 1');
  p.get('hudChannels').click();
  p.tap('3');
  assert.equal(p.current(), 'Station 5');
});

test('the VIDAA pointer can hover and use OK even when it sends Enter instead of a mouse click', t => {
  const p = openPlayer(t);
  const moveOver = element => element.dispatchEvent(new p.d.defaultView.MouseEvent('mousemove', {bubbles: true}));
  moveOver(p.get('hudNext'));
  p.tap('Enter', 13);
  assert.equal(p.current(), 'Station 2');
  moveOver(p.get('hudChannels').firstElementChild);
  p.tap('Enter', 13);
  assert.ok(p.listOpen());
  moveOver(p.get('watchListRows').children[4].querySelector('.watchChannelName'));
  p.tap('Enter', 13);
  assert.equal(p.current(), 'Station 5');
  moveOver(p.get('hudNext'));
  moveOver(p.get('video'));
  p.tap('Enter', 13);
  assert.equal(p.counts().toggles, 1);
  assert.equal(p.current(), 'Station 5');
});

test('channel shortcuts cycle through matching search results', t => {
  const p = openPlayer(t);
  p.tap('ColorF3Blue');
  const field = p.get('term');
  field.focus(); field.value = 'Station 1';
  p.tap('Enter', 13);
  p.tap('Enter', 13);
  p.tap('ChannelUp');
  assert.equal(p.current(), 'Station 10');
  p.get('hudChannels').click();
  assert.equal(p.get('watchListRows').children.length, 6);
  p.tap('6');
  assert.equal(p.current(), 'Station 14');
  p.tap('ChannelUp');
  assert.equal(p.current(), 'Station 1');
});

test('removing the last playing favourite still wraps correctly in either direction', t => {
  const p = openPlayer(t, {group: 'Favourites', favourites: [2, 5, 11]});
  p.tap('ChannelDown');
  assert.equal(p.current(), 'Station 11');
  p.tap('ColorF2Yellow');
  p.tap('ChannelUp');
  assert.equal(p.current(), 'Station 2');
  p.tap('ColorF2Yellow');
  p.tap('ChannelDown');
  assert.equal(p.current(), 'Station 5');
  assert.ok(p.get('hudNext').disabled && p.get('hudPrevious').disabled);
  const prior = p.played.length;
  p.tap('ColorF1Green');
  assert.equal(p.played.length, prior);
});

test('desktop playback keeps its existing fullscreen and arrow shortcuts', t => {
  const p = openPlayer(t, {agent: 'Desktop browser'});
  assert.equal(p.counts().fullscreenRequests, 1);
  assert.ok(p.tap('ArrowDown').defaultPrevented);
  assert.equal(p.current(), 'Station 2');
  p.tap('ArrowUp');
  assert.equal(p.current(), 'Station 1');
  p.tap('ArrowLeft');
  assert.equal(p.full(), false);
});
