(function (window) {
  'use strict';

  var MAX_SIZE = 10 * 1024 * 1024;
  var MAX_CHANNELS = 50000;
  var HLS = /^[ \t\ufeff]*#EXT-X-(?:STREAM-INF|I-FRAME-STREAM-INF|MEDIA|MEDIA-SEQUENCE|TARGETDURATION|ENDLIST|PLAYLIST-TYPE|KEY|MAP|PART|SERVER-CONTROL|BYTERANGE|DISCONTINUITY|PROGRAM-DATE-TIME)\b/im;
  var OPTIONS = /^#(?:EXTVLCOPT|EXTHTTP|EXTHEADER|KODIPROP|EXTUSERAGENT|EXTREFERRER|EXT-X-USER-AGENT)\b/i;
  var SECURE = 'This TV page needs HTTPS streams. Ask your provider for a playlist with HTTPS channel addresses.';
  var TOO_LARGE = 'The playlist is too large. Choose a file up to 10 MiB.';
  var BAD_FILE = 'Choose a text playlist in M3A, M3U or M3U8 format.';

  function decode(input) {
    if (!input || typeof input.byteLength !== 'number') throw new Error(BAD_FILE);
    if (input.byteLength > MAX_SIZE) throw new Error(TOO_LARGE);
    var bytes = new Uint8Array(input);
    var le = bytes[0] === 255 && bytes[1] === 254;
    var be = bytes[0] === 254 && bytes[1] === 255;
    if (typeof TextDecoder === 'function') {
      try {
        return new TextDecoder(le ? 'utf-16le' : be ? 'utf-16be' : 'utf-8', { fatal: true }).decode(bytes);
      } catch (err) {
        if (le || be) throw new Error(BAD_FILE);
        try { return new TextDecoder('windows-1252').decode(bytes); } catch (unsupported) {}
      }
    }
    // Older browsers lack TextDecoder or omit legacy encodings.
    var parts = [], i, j, codes;
    if (le || be) {
      if (bytes.length % 2) throw new Error(BAD_FILE);
      for (i = 2; i < bytes.length; i += 8192) {
        codes = [];
        for (j = i; j < bytes.length && j < i + 8192; j += 2) {
          codes.push(le ? bytes[j] + 256 * bytes[j + 1] : bytes[j + 1] + 256 * bytes[j]);
        }
        parts.push(String.fromCharCode.apply(null, codes));
      }
      return parts.join('');
    }
    for (i = 0; i < bytes.length; i += 4096) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 4096)));
    }
    var binary = parts.join('');
    try { return decodeURIComponent(escape(binary)).replace(/^\ufeff/, ''); }
    catch (invalidUtf8) {
      var table = '\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f' +
        '\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178';
      return binary.replace(/[\x80-\x9f]/g, function (c) { return table.charAt(c.charCodeAt(0) - 128); });
    }
  }

  // Validate URL host literals after the browser has normalised numeric IPv4
  // spellings and IPv6 compression. A browser cannot check a DNS answer here.
  function publicHost(name) {
    var host = name.toLowerCase().replace(/\.$/, '');
    if (host.charAt(0) === '[') {
      return /^\[[23][0-9a-f]{3}:/.test(host) &&
        !/^\[(?:2001:(?:[0-9a-f]{0,2}|1[0-9a-f]{2}|db8):|2002:|3fff:(?:[0-9a-f]?):)/.test(host);
    }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      var p = host.split('.'), a = +p[0], b = +p[1], c = +p[2];
      return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
        (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
        (a === 203 && b === 0 && c === 113));
    }
    if (host.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host)) return false;
    return !/(^|\.)(?:localhost|localdomain|local|lan|home|corp|internal|intranet|invalid|test|example|onion|arpa|alt|nip\.io|sslip\.io|xip\.io|localtest\.me|lvh\.me|local\.gd|traefik\.me)$/.test(host);
  }

  function address(line, base, segment) {
    if (!line || /[\s\\|\x00-\x1f\x7f]/.test(line)) return null;
    var absolute = /^https?:\/\/[^/?#@]/i.test(line);
    if (!absolute && (!base || /^[a-z][a-z0-9+.-]*:/i.test(line) ||
        (!segment && !/^(?:\/|\.\.?\/)|\.(?:m3a|m3u8?|mpd|mp4|m4v|mov|ts|webm)(?:[?#]|$)/i.test(line)))) return null;
    var url;
    try { url = absolute ? new URL(line) : new URL(line, base); }
    catch (invalid) { return null; }
    if (url.username || url.password || !/^https?:$/.test(url.protocol) || !publicHost(url.hostname)) return null;
    if (url.protocol === 'http:') return { blocked: true };
    // Keep the spelling and parameter order of signed absolute URLs.
    var path = url.pathname;
    var type = /\.(?:mp4|m4v|mov|webm|ogv|mkv|mpeg|mpg|mp3|m4a|ogg|aac|flac|wav)$/i.test(path) ? 'video' :
      /\.(?:ts|m2ts)$/i.test(path) ? 'ts' : 'hls';
    return { src: absolute ? line : url.href, type: type };
  }

  function idFor(src) {
    // Two small, independent rolling hashes give stable IDs without Web Crypto.
    var a = 5381, b = 2166136261, i, c;
    for (i = 0; i < src.length; i++) {
      c = src.charCodeAt(i);
      a = (a * 33) ^ c;
      b ^= c;
      b = (b + (b << 1) + (b << 4) + (b << 7) + (b << 8) + (b << 24)) | 0;
    }
    return 'c' + (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
  }

  function label(value) {
    if (!value || value.length > 4096) return '';
    var s = value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/:\/\/|www\.|[?&][\w.-]+=|(?:^|\s)[\w.-]+:[^\s@]+@|\/(?:live|movie|series)\/|(?:token|user(?:name)?|pass(?:word)?|api[_-]?key|authorization)\s*[:=]/i.test(s)) return '';
    return s.slice(0, 160).replace(/[\ud800-\udbff]$/, '');
  }

  function metadata(line) {
    var name = '', group = '', countryCode = '', country = '', station = '', feed = '', checked = false, headers = false, match, value, key;
    var fields = /(?:^|\s)([\w.-]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^\s,'"]+))|,/g;
    while ((match = fields.exec(line))) {
      if (match[0] === ',') {
        name = label(line.slice(match.index + 1)) || name;
        break;
      }
      key = match[1].toLowerCase();
      value = (match[2] || match[3] || match[4] || '').replace(/\\(["'\\])/g, '$1');
      if (key === 'tvg-name') name = label(value);
      if (key === 'group-title') group = label(value);
      if (key === 'tvg-country' && /^[a-z]{2}$/i.test(value)) country = value.toLowerCase();
      if (key === 'aerial-check' && value === 'manifest') checked = true;
      if (/^http-(?:user-agent|referrer|referer|origin|cookie|header)$/.test(key) && value) headers = true;
      if (key === 'tvg-id') {
        feed = label(value).toLowerCase();
        station = label(value.split('@')[0]).toLowerCase();
        // IPTV-org uses ChannelID.country@Feed. Never infer an origin from the CDN.
        var matchCode = /\.([a-z]{2})(?:@[^@]*)?$/i.exec(value);
        if (matchCode) countryCode = matchCode[1].toLowerCase();
      }
    }
    return { name: name, group: group, countryCode: country || countryCode, station: station, feed: feed, checked: checked, headers: headers };
  }

  function manifest(text, base) {
    var stream = address(base, '');
    if (!stream) throw new Error('This file describes one HLS stream. Enter its original public HTTPS .m3u8 address instead.');
    if (stream.blocked) throw new Error(SECURE);
    var lines = /[^\r\n]+/g, m, line, refs, match, child;
    function check(ref) {
      child = address(ref, stream.src, true);
      if (!child) throw new Error('This stream contains an unsupported address. Choose a public HTTPS stream.');
      if (child.blocked) throw new Error(SECURE);
    }
    // Check segment and rendition references in the supplied manifest.
    while ((m = lines.exec(text))) {
      line = m[0].trim();
      if (!line) continue;
      if (OPTIONS.test(line)) throw new Error('This stream requires unsupported playback options.');
      if (line.charAt(0) !== '#') check(line);
      else if (/^#EXT-X-/i.test(line)) {
        refs = /\bURI\s*=\s*(?:"([^"]*)"|([^,\s]+))/ig;
        while ((match = refs.exec(line))) check(match[1] || match[2]);
      }
    }
    return { channels: [{ id: idFor(stream.src), name: 'Live stream', group: 'Ungrouped', src: stream.src, type: 'hls' }], skipped: 0, blocked: 0 };
  }

  function parse(text, baseUrl, countryNames) {
    if (typeof text !== 'string' || text.indexOf('\0') !== -1) throw new Error(BAD_FILE);
    if (text.length > MAX_SIZE) throw new Error(TOO_LARGE);
    var base = typeof baseUrl === 'string' ? baseUrl.trim() : '';
    if (HLS.test(text)) return manifest(text, base);
    var channels = [], skipped = 0, blocked = 0, seen = Object.create(null);
    var lines = /[^\r\n]+/g, m, line, stream, info = null, group = '', unsupported = false;
    while ((m = lines.exec(text))) {
      line = m[0].trim();
      if (!line) continue;
      if (line.charAt(0) === '#') {
        if (/^#EXTINF\s*:/i.test(line)) {
          if (info) { skipped++; group = ''; unsupported = false; }
          info = line.length > 65536 ? {} : metadata(line.slice(line.indexOf(':') + 1));
        } else if (/^#EXTGRP\s*:/i.test(line)) {
          group = label(line.slice(line.indexOf(':') + 1));
        } else if (OPTIONS.test(line)) unsupported = true;
        continue;
      }
      stream = unsupported || (info && info.headers) ? null : address(line, base);
      if (!stream) skipped++;
      else if (stream.blocked) blocked++;
      else if (seen[stream.src]) skipped++;
      else {
        if (channels.length >= MAX_CHANNELS) throw new Error('This list has more than 50,000 channels. Choose a smaller playlist.');
        seen[stream.src] = true;
        var channel = {
          id: idFor(stream.src),
          name: (info && info.name) || 'Channel ' + (channels.length + 1),
          group: (info && info.group) || group || 'Ungrouped',
          src: stream.src,
          type: stream.type
        };
        if (countryNames && info) {
          var code = info.countryCode === 'gb' ? 'uk' : info.countryCode;
          if (code && countryNames[code]) channel.country = countryNames[code];
          if (info.station) channel.station = info.station;
          if (info.feed) channel.feed = info.feed;
          if (info.checked) channel.checked = true;
        }
        channels.push(channel);
      }
      info = null;
      group = '';
      unsupported = false;
    }
    if (info) skipped++;
    if (!channels.length) throw new Error(blocked ? SECURE : 'No playable channels found. Choose a text playlist with public HTTPS streams and no custom headers.');
    return { channels: channels, skipped: skipped, blocked: blocked };
  }

  function playlistFilename(name) {
    return typeof name === 'string' && /^[^\/\\\u0000-\u001f\u007f]+\.(?:m3a|m3u8?)$/i.test(name);
  }
  window.AerialList = { parse: parse, decode: decode, playlistFilename: playlistFilename };
})(window);
