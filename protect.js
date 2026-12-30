(function (w, d) {
  'use strict';
  function id(key) { return d.getElementById(key); }
  var file = id('playlist'), choose = id('chooseFile'), encrypt = id('encrypt');
  var password = id('password'), confirmation = id('confirmation'), reveal = id('reveal');
  var feedback = id('feedback'), download = id('download'), filename = id('filename');
  var source = '', blobUrl = '', revision = 0, busy = false;

  function message(text, error) {
    feedback.textContent = text || '';
    feedback.className = error ? 'error' : '';
    feedback.hidden = !text;
  }

  function conceal() {
    password.value = confirmation.value = '';
    reveal.checked = false;
    password.type = confirmation.type = 'password';
  }

  function discard() {
    if (blobUrl) w.URL.revokeObjectURL(blobUrl);
    blobUrl = '';
    download.removeAttribute('href');
  }

  function working(value) {
    busy = value;
    choose.disabled = password.disabled = confirmation.disabled = reveal.disabled = busy;
    encrypt.disabled = busy || !source;
    id('actionLabel').textContent = busy ? 'Encrypting…' : 'Encrypt playlist';
  }

  function clearFile() {
    revision++;
    source = '';
    file.value = '';
    choose.className = 'pick';
    id('fileLabel').textContent = 'Choose a playlist';
    id('fileInfo').textContent = 'M3A, M3U or M3U8 · Up to 10 MiB · HTTPS channels';
    id('change').hidden = true;
    working(false);
  }

  function reset() {
    discard();
    clearFile();
    conceal();
    filename.value = 'channels';
    id('result').hidden = true;
    id('editor').hidden = false;
    message('');
  }

  function read(selected) {
    if (busy || !selected || id('editor').hidden) return;
    clearFile();
    if (!w.AerialList.playlistFilename(selected.name)) return message('Choose a file ending in .m3a, .m3u or .m3u8.', true);
    if (!selected.size || selected.size > 10 * 1024 * 1024) {
      return message('Choose a non-empty playlist up to 10 MiB.', true);
    }
    var current = revision, reader = new w.FileReader();
    message('Checking channels…');
    reader.onerror = function () {
      if (current === revision) message('Could not read this file. Choose it again.', true);
    };
    reader.onload = function () {
      if (current !== revision) return;
      var text, parsed;
      try {
        text = w.AerialList.decode(reader.result);
        parsed = w.AerialList.parse(text);
      } catch (err) {
        message(err.message || 'Could not read this playlist.', true);
        return;
      }
      source = text;
      var count = parsed.channels.length;
      var summary = count.toLocaleString() + (count === 1 ? ' HTTPS channel' : ' HTTPS channels');
      if (parsed.blocked) summary += ' · ' + parsed.blocked + ' HTTP blocked';
      if (parsed.skipped) summary += ' · ' + parsed.skipped + ' skipped';
      id('fileLabel').textContent = selected.name;
      id('fileInfo').textContent = summary;
      id('summary').textContent = summary;
      id('change').hidden = false;
      choose.className = 'pick selected';
      working(false);
      message('');
      password.focus();
    };
    try { reader.readAsArrayBuffer(selected); }
    catch (_) { reader.onerror(); }
  }

  function updateDownload() {
    if (!blobUrl) return;
    var name = filename.value;
    if (!/^[a-zA-Z0-9_-]{1,48}$/.test(name)) {
      download.removeAttribute('href');
      filename.setAttribute('aria-invalid', 'true');
      message('Use 1–48 letters, digits, hyphens or underscores for the filename.', true);
      return;
    }
    filename.removeAttribute('aria-invalid');
    download.download = name + '.aerial';
    download.href = blobUrl;
    message('');
  }

  function protect() {
    if (busy || !source) return;
    if (password.value.length < 12) {
      message('Use a password with at least 12 characters.', true);
      password.focus();
      return;
    }
    if (password.value !== confirmation.value) {
      message('The passwords differ. Enter the same password in both boxes.', true);
      confirmation.focus();
      return;
    }
    var current = revision;
    working(true);
    message('Creating your encrypted copy on this device…');
    w.AerialLock.encrypt(source, password.value, function (error, json) {
      if (current !== revision) return;
      working(false);
      if (error) { message(error, true); return; }
      try {
        blobUrl = w.URL.createObjectURL(new w.Blob([json], {type: 'application/octet-stream'}));
      } catch (_) {
        message('Could not create the download. Try another browser.', true);
        return;
      }
      clearFile();
      conceal();
      updateDownload();
      id('editor').hidden = true;
      id('result').hidden = false;
      id('ready').focus();
    });
  }

  reset();
  if (!w.AerialList || !w.AerialLock || !w.AerialLock.available() ||
      !w.FileReader || !w.Blob || !w.URL || !w.URL.createObjectURL) {
    id('editor').hidden = true;
    message('Open this page over HTTPS in a current browser on your phone or computer to encrypt a playlist.', true);
    return;
  }
  choose.onclick = function () { file.click(); };
  file.onchange = function () { read(file.files[0]); };
  d.addEventListener('dragover', function (event) {
    event.preventDefault();
    if (!busy) choose.classList.add('over');
  });
  d.addEventListener('dragleave', function (event) {
    if (!event.relatedTarget) choose.classList.remove('over');
  });
  d.addEventListener('drop', function (event) {
    event.preventDefault();
    choose.classList.remove('over');
    if (busy || id('editor').hidden) return;
    if (!event.dataTransfer || event.dataTransfer.files.length !== 1) {
      message('Drop one playlist at a time.', true);
      return;
    }
    read(event.dataTransfer.files[0]);
  });
  reveal.onchange = function () {
    password.type = confirmation.type = reveal.checked ? 'text' : 'password';
  };
  encrypt.onclick = protect;
  confirmation.onkeydown = function (event) {
    if (event.key === 'Enter' || event.keyCode === 13) { event.preventDefault(); protect(); }
  };
  filename.oninput = updateDownload;
  id('reset').onclick = function () { reset(); choose.focus(); };
  w.addEventListener('pagehide', reset);
}(window, document));
