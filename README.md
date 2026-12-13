# Aerial TV

[Open the player](https://kelhaloui.github.io/aerial-tv/) · [Protect a playlist](https://kelhaloui.github.io/aerial-tv/protect.html) · [Upload an encrypted file](https://github.com/kelhaloui/aerial-tv/upload/main/playlists)

A standalone browser player for smart TVs. Open the player in your TV browser, bookmark it or add it to the home screen, and choose **Test playback**. Use the remote’s arrows and OK to select a channel. Back returns to the guide. Aerial includes two sample video formats and no live TV subscriptions.

## Bring a playlist from a computer

1. Open **Protect a playlist** on the computer. Choose a .m3u or .m3u8 channel list, enter and confirm a long unique password of at least 12 characters, then select **Encrypt playlist**. Aerial cannot recover your password.
2. Download the .aerial file. For multiple lists, choose a different neutral name for each. Filenames are public.
3. Sign in to GitHub as a repository contributor. Use the upload link above to add **only** the .aerial file in the playlists folder. Choose **Commit changes** on main. Wait a few minutes for GitHub Pages to update.
4. On the TV, open **GitHub playlists**. Refresh if needed. Select the filename, enter the password, then select **Unlock and watch**. Choose a channel and press OK. The decrypted list is kept for this session. The computer can be off.

**This repository is public.** Everyone can download files and view earlier commits. Never upload passwords, access tokens or subscription links. The player also recognises plain .m3u and .m3u8 lists deliberately shared with the public. Only use content you have permission to play and share.

## Other ways to watch

Open a playlist file if the TV browser allows it, paste playlist text, or enter an HTTPS address. These options work locally on the device you use. Saving an unencrypted list stores its channel links in this browser. Other users of this device and pages on the same web origin may be able to read them. Use **Watch without saving** for sensitive lists. Under **Playlists**, remove a saved list to clear it and favourites.

Use lists of public HTTPS streams up to 10 MiB and 50,000 channels. Playback depends on the TV’s codecs and web browser. The provider must allow browser requests, including cross-origin requests where needed. There is no server-side proxy, transcoding or DRM bypass. For a single HLS media manifest, use **Enter a link** with its original HTTPS address.

The protection page processes files locally. Protected playlists require Web Crypto in the TV browser. They use AES-256-GCM with a fresh random salt and IV and PBKDF2-SHA256 with 600,000 iterations. GitHub hosts the player and any files you commit. When you play, the device contacts the streaming provider directly.

## Components

Playback uses hls.js and mpegts.js. Licence notices for these libraries, es6-promise and events are included alongside the player.
