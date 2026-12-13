/* Local channels.aerial encryption. This script has no network or storage access. */
(function (w) {
  'use strict';
  var MAX_TEXT = 10 * 1024 * 1024;
  var MAX_FILE = 14 * 1024 * 1024;
  var ROUNDS = 600000;
  var HEADER = 'Aerial playlist v1 | PBKDF2-SHA256 | 600000 | AES-256-GCM';
  var INVALID = 'Choose a valid channels.aerial file created by Aerial.';
  var UNLOCK = 'Could not unlock the playlist. Check the password and the file.';
  var TOO_LARGE = 'Choose a playlist up to 10 MiB in UTF-8.';
  var UNAVAILABLE = 'Open Aerial over HTTPS in a browser with Web Crypto support.';

  function available() {
    try {
      var s = w.crypto && w.crypto.subtle;
      return !!(w.isSecureContext !== false && s && s.importKey && s.deriveKey &&
        s.encrypt && s.decrypt && w.crypto.getRandomValues && w.Promise &&
        w.Uint8Array && w.btoa && w.atob &&
        ((w.TextEncoder && w.TextDecoder) || (w.escape && w.unescape)));
    } catch (_) { return false; }
  }

  function Problem(message) { this.message = message; }

  // Count Unicode characters, including surrogate pairs, and bound UTF-8 size
  // before allocating any large buffers. Reject malformed input losslessly.
  function measure(text, limit) {
    var size = 0, count = 0, unit, next;
    for (var i = 0; i < text.length; i++) {
      unit = text.charCodeAt(i);
      if (unit >= 0xd800 && unit <= 0xdbff) {
        next = text.charCodeAt(++i);
        if (!(next >= 0xdc00 && next <= 0xdfff)) throw new Problem('Use valid Unicode text.');
        size += 4;
      } else if (unit >= 0xdc00 && unit <= 0xdfff) {
        throw new Problem('Use valid Unicode text.');
      } else {
        size += unit < 128 ? 1 : unit < 2048 ? 2 : 3;
      }
      if (limit && size > limit) throw new Problem(TOO_LARGE);
      count++;
    }
    return count;
  }

  function binary(data) {
    var parts = [];
    for (var i = 0; i < data.length; i += 2048) {
      parts.push(String.fromCharCode.apply(null, data.subarray(i, i + 2048)));
    }
    return parts.join('');
  }

  function utf8(text) {
    if (w.TextEncoder) return new w.TextEncoder().encode(text);
    var raw = w.unescape(encodeURIComponent(text));
    var data = new w.Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    return data;
  }

  function decode(data) {
    if (w.TextDecoder) return new w.TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(data);
    return decodeURIComponent(w.escape(binary(data)));
  }

  // Convert whole base64 blocks at a time to keep temporary buffers small.
  function encode64(data) {
    var parts = [];
    for (var i = 0; i < data.length; i += 12288) {
      parts.push(w.btoa(binary(data.subarray(i, i + 12288))));
    }
    return parts.join('');
  }

  function decode64(value, min, max) {
    if (typeof value !== 'string' || !value.length || value.length % 4 ||
        value.length > 4 * Math.ceil(max / 3) || /[^A-Za-z0-9+/=]/.test(value)) {
      throw new Problem(INVALID);
    }
    var padding = value.slice(-2) === '==' ? 2 : value.slice(-1) === '=' ? 1 : 0;
    var size = value.length / 4 * 3 - padding;
    if (size < min || size > max || value.indexOf('=') !== (padding ? value.length - padding : -1)) {
      throw new Problem(INVALID);
    }
    var data = new w.Uint8Array(size), offset = 0;
    for (var i = 0; i < value.length; i += 16384) {
      var part = value.slice(i, i + 16384);
      var raw = w.atob(part);
      if (i + part.length === value.length && w.btoa(raw) !== part) throw new Problem(INVALID);
      for (var j = 0; j < raw.length; j++) data[offset++] = raw.charCodeAt(j);
    }
    return data;
  }

  function derive(password, salt, usage) {
    var s = w.crypto.subtle;
    var material = utf8(password);
    var imported = s.importKey('raw', material, 'PBKDF2', false, ['deriveKey']);
    // Web Crypto takes a copy at import. Do not retain our mutable password bytes.
    for (var i = 0; i < material.length; i++) material[i] = 0;
    return imported.then(function (key) {
      return s.deriveKey({
        name: 'PBKDF2', salt: salt, hash: 'SHA-256', iterations: ROUNDS
      }, key, {name: 'AES-GCM', length: 256}, false, [usage]);
    });
  }

  function parameters(iv) {
    return {name: 'AES-GCM', iv: iv, tagLength: 128, additionalData: utf8(HEADER)};
  }

  function protect(text, password) {
    if (typeof text !== 'string' || !text.length) throw new Problem('Choose a playlist to encrypt.');
    if (text.length > MAX_TEXT) throw new Problem(TOO_LARGE);
    measure(text, MAX_TEXT);
    var salt = w.crypto.getRandomValues(new w.Uint8Array(16));
    var iv = w.crypto.getRandomValues(new w.Uint8Array(12));
    return derive(password, salt, 'encrypt').then(function (key) {
      return w.crypto.subtle.encrypt(parameters(iv), key, utf8(text));
    }).then(function (ciphertext) {
      return JSON.stringify({
        format: 'aerial', version: 1, kdf: 'PBKDF2-SHA256', iterations: ROUNDS,
        cipher: 'AES-256-GCM', salt: encode64(salt), iv: encode64(iv),
        data: encode64(new w.Uint8Array(ciphertext))
      });
    });
  }

  function unlock(json, password) {
    if (typeof json !== 'string' || !json.length) throw new Problem(INVALID);
    if (json.length > MAX_FILE) throw new Problem('Choose a channels.aerial file up to 14 MiB.');
    // The envelope is a flat, ASCII-only object. Reject nested structures and
    // escaped fields before parsing. The file never selects a work factor.
    json = json.replace(/^\ufeff/, '');
    if (/[^\x09\x0a\x0d\x20-\x7e]|[\[\]\\]/.test(json) ||
        json.indexOf('{') !== json.lastIndexOf('{') || json.indexOf('}') !== json.lastIndexOf('}')) {
      throw new Problem(INVALID);
    }
    var envelope;
    try { envelope = JSON.parse(json); }
    catch (_) { throw new Problem(INVALID); }
    if (!envelope || envelope.format !== 'aerial' || envelope.version !== 1 ||
        envelope.kdf !== 'PBKDF2-SHA256' || envelope.iterations !== ROUNDS ||
        envelope.cipher !== 'AES-256-GCM' || Object.keys(envelope).length !== 8) {
      throw new Problem(INVALID);
    }
    var salt = decode64(envelope.salt, 16, 16);
    var iv = decode64(envelope.iv, 12, 12);
    var data = decode64(envelope.data, 17, MAX_TEXT + 16);
    return derive(password, salt, 'decrypt').then(function (key) {
      return w.crypto.subtle.decrypt(parameters(iv), key, data);
    }).then(function (plain) {
      return decode(new w.Uint8Array(plain));
    });
  }

  function run(operation, input, password, cb) {
    if (!available()) { cb(UNAVAILABLE, null); return; }
    w.Promise.resolve().then(function () {
      if (typeof password !== 'string' || measure(password, 0) < 12) {
        throw new Problem('Use a password with at least 12 characters.');
      }
      return operation(input, password);
    }).then(function (result) {
      cb(null, result);
    }, function (error) {
      var fallback = operation === unlock ? UNLOCK : 'Could not encrypt the playlist. Try another browser.';
      cb(error instanceof Problem ? error.message : fallback, null);
    });
  }

  w.AerialLock = {
    available: available,
    encrypt: function (text, password, cb) { run(protect, text, password, cb); },
    decrypt: function (json, password, cb) { run(unlock, json, password, cb); }
  };
}(window));
