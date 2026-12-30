/* Keep the controls usable on TV browsers even if an optional decoder cannot load. */
(function (root) {
  'use strict';

  function supports(lib) {
    try { return !!lib && lib.isSupported(); } catch (_) { return false; }
  }

  // Load the much less common MPEG-DASH decoder only for a selected MPD.
  var dashQueue=null;
  function loadDash(callback) {
    if(root.dashjs && root.dashjs.MediaPlayer)return callback(root.dashjs);
    if(dashQueue){dashQueue.push(callback);return;}
    dashQueue=[callback];
    var element=document.createElement('script');
    function complete() {
      element.onload=element.onerror=null;
      var queue=dashQueue;
      dashQueue=null;
      queue.forEach(function(fn){fn(root.dashjs);});
    }
    element.src='./dash.all.min.js';
    element.onload=element.onerror=complete;
    document.head.appendChild(element);
  }

  root.createPlayer = function (video, onState) {
    var channel = null, active = null, state = '', message = '';

    function report(next, text) {
      text = text || '';
      if (next === state && message === text) return;
      state = next;
      message = text;
      onState(next, text);
    }

    function nativeSupport(mime) {
      try { return /^(maybe|probably)$/.test(video.canPlayType(mime)); }
      catch (_) { return false; }
    }

    function release() {
      var run = active;
      if (!run) return;
      // Invalidate asynchronous play promises and library callbacks before teardown.
      active = null;
      clearTimeout(run.timer);
      run.events.forEach(function (pair) { video.removeEventListener(pair[0], pair[1]); });
      if (run.engine) {
        try { run.engine.destroy(); } catch (_) {}
      }
      try { video.pause(); } catch (_) {}
      video.removeAttribute('src');
      try { video.load(); } catch (_) {}
    }

    function failed(run, network) {
      if (active !== run) return;
      var alternate = '';
      if (channel.type === 'hls') {
        if (run.mode === 'native' && supports(root.Hls)) alternate = 'hls';
        // Some TV browsers can open the original URL even when MSE fails or
        // JavaScript requests are restricted by the broadcaster.
        if (run.mode === 'hls') alternate = 'native';
      }
      if (channel.type === 'dash' && run.mode === 'native') alternate = 'dash';
      if (run.mode === 'ts' && nativeSupport('video/mp2t')) alternate = 'native';
      release();
      if (channel.paused) return;
      // Give a stream one automatic fallback or reconnect. Only OK resets the budget.
      if (!channel.retried && (alternate || network)) {
        channel.retried = true;
        start(alternate || run.mode, 'Reconnecting…');
      } else {
        report('error', network ? 'Stream unavailable. Press OK to retry.'
          : 'Cannot play this stream. Press OK to retry or choose another channel.');
      }
    }

    function waiting(run, text) {
      if (active !== run || channel.paused || run.timer !== null) return;
      run.timer = setTimeout(function () { failed(run, true); }, 22000);
      report('loading', text);
    }

    function paused(run) {
      if (active !== run) return;
      run.sequence++;
      channel.paused = true;
      clearTimeout(run.timer);
      run.timer = null;
      // Raw live transport streams can otherwise keep appending data indefinitely.
      if (run.mode === 'ts') {
        run.timer = setTimeout(function () { if (active === run) release(); }, 30000);
      }
      report('paused', 'Press OK to play.');
    }

    function requestPlay(run) {
      if (active !== run || channel.paused || !run.ready) return;
      var sequence = ++run.sequence;
      function rejected(error) {
        if (active !== run || sequence !== run.sequence) return;
        if (error && error.name === 'AbortError') return;
        if (error && error.name === 'NotSupportedError') failed(run, false);
        else paused(run); // Autoplay policy may require another remote key press.
      }
      try {
        var result = video.play();
        if (result && typeof result.then === 'function') result.then(null, rejected);
      } catch (error) { rejected(error); }
    }

    function start(mode, text) {
      var run = {mode: mode, events: [], sequence: 0, timer: null, ready: false};
      active = run;
      channel.mode = mode;
      function listen(name, handler) {
        var listener = function () { if (active === run) handler(); };
        video.addEventListener(name, listener);
        run.events.push([name, listener]);
      }
      function ready() {
        if (active !== run || run.ready) return;
        run.ready = true;
        requestPlay(run);
      }
      function buffer() {
        if (video.readyState < 3 && !video.paused) waiting(run, 'Buffering…');
      }
      listen('waiting', buffer);
      listen('stalled', buffer);
      listen('playing', function () {
        if (!run.ready || video.paused || video.ended) return;
        channel.paused = false;
        clearTimeout(run.timer);
        run.timer = null;
        report('playing');
      });
      listen('pause', function () {
        if (state === 'playing' && video.paused && !video.error && !video.ended) paused(run);
      });
      listen('ended', function () {
        if (!video.ended) return;
        release();
        report('ended', 'Stream ended. Press OK to play again.');
      });
      listen('error', function () {
        if (video.error) failed(run, video.error.code === 2);
      });
      waiting(run, text);
      if (active !== run) return;
      try {
        if (mode === 'dash') {
          loadDash(function(lib){
            if(active!==run)return;
            if(!lib||!lib.MediaPlayer)return failed(run,true);
            try {
              var engine=run.engine=lib.MediaPlayer().create();
              var events=lib.MediaPlayer.events;
              engine.on(events.STREAM_INITIALIZED,ready);
              engine.on(events.ERROR,function(){if(active===run)failed(run,true);});
              engine.initialize(video,channel.url,false);
            }catch(err){failed(run,false);}
          });
        } else if (mode === 'hls') {
          var Hls = root.Hls;
          var hls = run.engine = new Hls({
            enableWorker: false, lowLatencyMode: false, maxBufferLength: 20,
            maxMaxBufferLength: 40, backBufferLength: 15, capLevelToPlayerSize: true
          });
          hls.on(Hls.Events.MANIFEST_PARSED, ready);
          hls.on(Hls.Events.ERROR, function (_, data) {
            if (data.fatal) failed(run, data.type === Hls.ErrorTypes.NETWORK_ERROR);
          });
          hls.loadSource(channel.url);
          if (active === run) hls.attachMedia(video);
        } else if (mode === 'ts') {
          var mpegts = root.mpegts;
          var ts = run.engine = mpegts.createPlayer({
            type: 'mpegts', isLive: true, url: channel.url
          }, {
            enableWorker: false, autoCleanupSourceBuffer: true,
            autoCleanupMaxBackwardDuration: 30, autoCleanupMinBackwardDuration: 10
          });
          ts.on(mpegts.Events.ERROR, function (type) {
            failed(run, type === mpegts.ErrorTypes.NETWORK_ERROR);
          });
          ts.attachMediaElement(video);
          if (active === run) ts.load();
          ready();
        } else {
          video.src = channel.url;
          ready();
        }
      } catch (_) { failed(run, false); }
    }

    function play(url, type) {
      release();
      state = '';
      if (/\.mpd(?:[?#]|$)/i.test(url)) type = 'dash';
      channel = {url: url, type: type, paused: false, retried: false};
      var mode = 'native';
      if (type === 'hls' && !nativeSupport('application/vnd.apple.mpegurl') &&
          !nativeSupport('application/x-mpegURL') && supports(root.Hls)) mode = 'hls';
      if (type === 'ts' && supports(root.mpegts)) mode = 'ts';
      if (type === 'dash') mode=nativeSupport('application/dash+xml')?'native':'dash';
      start(mode, 'Connecting…');
    }

    function stop() {
      release();
      channel = null;
      report('idle');
    }

    function pause() {
      if (!active || channel.paused) return;
      paused(active);
      video.pause();
    }

    function resume() {
      if (!channel) return;
      if (state === 'ended' || state === 'error') return play(channel.url, channel.type);
      if (!channel.paused) return;
      channel.paused = false;
      if (!active) return start(channel.mode, 'Connecting…');
      var run = active;
      clearTimeout(run.timer);
      run.timer = null;
      waiting(run, 'Buffering…');
      requestPlay(run);
    }

    function toggle() {
      if (state === 'playing' || state === 'loading') pause();
      else resume();
    }

    return {play: play, stop: stop, pause: pause, resume: resume, toggle: toggle};
  };
}(window));
