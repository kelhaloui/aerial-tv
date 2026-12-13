# Aerial TV

[Open Aerial TV](https://kelhaloui.github.io/aerial-tv/) · [Upload public playlists](https://github.com/kelhaloui/aerial-tv/upload/main/playlists)

## Faster navigation

Press **Green** to go down eight channels or **Red** to go up eight. Hold **Up** or **Down** to move faster. For a long list, **Right** enters page mode. Use **Up** or **Down** to jump and **OK** to return to normal browsing. **Yellow** toggles a favourite and **Blue** opens search.

On Home, **Yellow** opens [Arabic highlights](./arabic-highlights.m3u) and [Science & nature](./science-nature.m3u). The Arabic guide includes the first list and Worldwide includes both. Public directory and GitHub playlists skip recognised adult labels. Live programmes and incomplete metadata make this an imperfect filter.

[Read the release notes and full colour key guide](./RELEASE_NOTES.md)

## Choose a country

Open **Worldwide channels** for all languages or **All Arabic channels** for the Arabic collections. Press **Left** from the channel list, move up or down to a country and press **OK**. Morocco and Algeria appear first after All channels and Favourites, followed by other countries alphabetically. The number beside each country counts distinct stream links.

Choose **Countries** at the top of the sidebar to switch to **Genres**. Search can find a country or channel across the whole guide. Use the group arrows or Page Up and Page Down in the sidebar to move faster.

The guide groups channels by the country in IPTV-org’s channel identifier. **Browse IPTV-org → By country** still opens the provider’s regional playlists, which can include channels from other countries. Entries without a recognised country code remain under **Other** and **All channels**.

## Watch IPTV-org

On the TV, open the player and press OK on **All Arabic channels**. The player reads the [Arabic](https://iptv-org.github.io/iptv/languages/ara.m3u), [Standard Arabic](https://iptv-org.github.io/iptv/languages/arb.m3u) and [Egyptian Arabic](https://iptv-org.github.io/iptv/languages/arz.m3u) lists on demand and removes duplicate stream URLs. Choose a channel and press OK to watch.

**Browse IPTV-org** includes **Arab world** for the wider region in all languages, a UK shortcut, countries, languages, categories and a worldwide list. Use Up and Down to browse, Left and Right to jump by initial, or search by name. **Playlists** takes you back to your last selection.

Playlist links come from the [IPTV-org directory](https://github.com/iptv-org/iptv/blob/master/PLAYLISTS.md). The directory labels are bundled with the player. Each playlist is fetched from the project when selected. No playlist upload or TV sign-in is needed. Aerial skips insecure HTTP entries and streams that require custom request headers. Streams may go offline, change or be restricted by location or browser.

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

Playback uses hls.js, mpegts.js and [dash.js](https://github.com/Dash-Industry-Forum/dash.js) 5.3.0 (loaded for MPEG-DASH only). Licence notices for these libraries, es6-promise and events are included alongside the player.
