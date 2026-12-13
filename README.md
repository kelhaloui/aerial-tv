# Aerial TV

[Open Aerial TV](https://kelhaloui.github.io/aerial-tv/) · [Upload public playlists](https://github.com/kelhaloui/aerial-tv/upload/main/playlists)

## Add public M3U playlists

1. Sign in to GitHub on your computer. [Choose one or more .m3u or .m3u8 files](https://github.com/kelhaloui/aerial-tv/upload/main/playlists) and click **Commit changes** on the main branch. Put files directly in the playlists folder.
2. Allow a few minutes for publishing. Open [Aerial](https://kelhaloui.github.io/aerial-tv/) in the TV browser or select **Refresh** if it is already open.
3. Choose a filename and press OK. Select a channel and press OK to watch. Use **Playlists** to switch lists. Your computer can be off.

No playlist password, encryption or TV sign-in is needed for public lists. This repository and its history are public. Only upload files you can share with everyone. Keep subscription links, tokens and passwords out of the repository.

## Other ways to watch

Select **More options** for the playback test, a saved list, a file on your device, pasted text or an HTTPS link. These options work locally on the device you use. Saving an unencrypted list stores its links in the browser. Other users of this device and pages on the same web origin may be able to read them. Choose **Watch without saving** for sensitive lists.

Use lists of public HTTPS streams up to 10 MiB and 50,000 channels. Playback depends on the TV’s codecs and web browser. The provider must allow browser requests, including cross-origin requests where needed. There is no server-side proxy, transcoding or DRM bypass. For a single HLS media manifest, use **Enter a link** with its original HTTPS address.

An [optional protection page](https://kelhaloui.github.io/aerial-tv/protect.html) processes files locally. Protected playlists require Web Crypto in the TV browser. They use AES-256-GCM with a fresh random salt and IV and PBKDF2-SHA256 with 600,000 iterations. GitHub hosts the player and any files you commit. When you play, the device contacts the streaming provider directly.

## Components

Playback uses hls.js and mpegts.js. Licence notices for these libraries, es6-promise and events are included alongside the player.
