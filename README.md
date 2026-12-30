# Aerial TV

[Open Aerial TV 1.3.1](https://kelhaloui.github.io/aerial-tv/?v=1.3.1) · [Upload public playlists](https://github.com/kelhaloui/aerial-tv/upload/main/playlists)

## Changing channels while watching

Press **Green** for the next channel or **Red** for the previous one. You stay in full screen and move through the list you opened, including a country, search results or Favourites. The TV's **CH+** and **CH−** buttons do the same if its browser passes them to the app. You can also use the TV pointer on **Previous**, **Next** or **Channels**.

Press **0** to see six channels over the live picture. Press **OK** after **0** to open the list immediately. Choose a row with **1–6**, change pages with **7** or **9**, or dismiss the list with **0** or **Back**. If you already know the channel's guide number, enter it during playback and press **OK**.

## Browsing the guide

In the guide, press **Green** to go down eight channels or **Red** to go up eight. Hold **Up** or **Down** to move faster. For a long list, **Right** enters page mode. Use **Up** or **Down** to jump and **OK** to return to normal browsing. **Yellow** toggles a favourite and **Blue** opens search.

On Home, **Yellow** opens **Extra playlists**. Choose **Free-TV**, **TDTChannels**, [Arabic highlights](./arabic-highlights.m3u) or [Science & nature](./science-nature.m3u). The green **Worldwide channels** shortcut includes all four sources alongside IPTV-org. The red **All Arabic channels** shortcut includes the Arabic streams.

## How the guides update

Worldwide, provider and on-demand guide updates request listings directly from [IPTV-org](https://github.com/iptv-org/iptv), [Free-TV](https://github.com/Free-TV/IPTV) and [TDTChannels](https://github.com/LaQuay/TDTChannels). Aerial uses Free-TV’s M3U8 and the [official TDTChannels TV table](https://github.com/LaQuay/TDTChannels/blob/master/TELEVISION.md). The TV reads public links, with no channel proxy or private playlist upload. Browser caches can delay updates. If a source is unavailable, **Partial list** indicates that other feeds still loaded.

The additions use direct HTTPS HLS and DASH streams. Aerial excludes marked on-demand groups, links requiring custom browser headers, recognised adult labels and known adult station IDs in the public catalogue. Live programmes and incomplete labels make this an imperfect filter. Distinct feeds for one broadcaster can appear separately.

If a new source fails to play after the player's retries, its stream is hidden on this TV the next time you open the list for up to six hours. Choose **Refresh** on Home to try it again sooner. Aerial only stores an identifier and expiry time for this check. Channel availability varies by device and country.

[Read the release notes and full colour key guide](./RELEASE_NOTES.md)

## Choose a country

Open **Worldwide channels** for all languages or **All Arabic channels** for the Arabic collections. Press **Left** from the channel list, move up or down to a country and press **OK**. Morocco and Algeria appear first after All channels and Favourites, followed by other countries alphabetically. The number beside each country counts distinct stream links.

Choose **Countries** at the top of the sidebar to switch to **Genres**. Search can find a country or channel across the whole guide. Use the group arrows or Page Up and Page Down in the sidebar to move faster.

Country grouping uses the station’s country attribute, IPTV-org identifier or a TDTChannels section and country label. **Browse IPTV-org → By country** still opens the provider’s regional playlists, which can include channels from other countries. Entries without a recognised country code remain under **Other** and **All channels**.

## Watch IPTV-org

On the TV, open the player and press OK on **All Arabic channels**. Aerial opens the [bundled Arabic playlist](./playlists/Arabic-TV.m3a) immediately from the same host. It puts links with a checked stream manifest first. The guide combines the Arabic-language lists, regional Arabic feed metadata, Free-TV, TDTChannels and Aerial highlights. Choose **Extra playlists → Update Arabic listings from the web** to add current entries for this session. Choose **Arabic broadcaster websites** to search by station or country and visit a broadcaster directly. Choose a channel and press OK to watch.

**Browse IPTV-org** includes **Arab world** for the wider region in all languages, a UK shortcut, countries, languages, categories and a worldwide list. Use Up and Down to browse, Left and Right to jump by initial, or search by name. **Playlists** takes you back to your last selection.

Playlist links come from the [IPTV-org directory](https://github.com/iptv-org/iptv/blob/master/PLAYLISTS.md). The directory labels are bundled with the player. Each playlist is fetched from the project when selected. No playlist upload or TV sign-in is needed. Aerial skips insecure HTTP entries and streams that require custom request headers. Streams may go offline, change or be restricted by location or browser.

## Add public M3U playlists

1. Sign in to GitHub on your computer. [Choose one or more .m3a, .m3u or .m3u8 files](https://github.com/kelhaloui/aerial-tv/upload/main/playlists) and click **Commit changes** on the main branch. Put files directly in the playlists folder.
2. Allow a few minutes for publishing. Open [Aerial](https://kelhaloui.github.io/aerial-tv/) in the TV browser or select **Refresh** if it is already open.
3. Choose a filename and press OK. Select a channel and press OK to watch. Use **Playlists** to switch lists. Your computer can be off.

No playlist password, encryption or TV sign-in is needed for public lists. This repository and its history are public. Only upload files you can share with everyone. Keep subscription links, tokens and passwords out of the repository.

## Other ways to watch

Select **More options → Choose a playlist file** to open an M3A, M3U or M3U8 text file. A local channel list needs full HTTPS stream addresses. A hosted list can also use addresses relative to the playlist. **More options** also includes the playback test, a saved list, pasted text or an HTTPS link. These options work locally on the device you use. Saving an unencrypted list stores its links in the browser. Other users of this device and pages on the same web origin may be able to read them. Choose **Watch without saving** for sensitive lists.

Use lists of public HTTPS streams up to 10 MiB and 50,000 channels. Playback depends on the TV’s codecs and web browser. The provider must allow browser requests, including cross-origin requests where needed. There is no server-side proxy, transcoding or DRM bypass. For a single HLS media manifest, use **Enter a link** with its original HTTPS address.

An [optional protection page](https://kelhaloui.github.io/aerial-tv/protect.html) processes files locally. Protected playlists require Web Crypto in the TV browser. They use AES-256-GCM with a fresh random salt and IV and PBKDF2-SHA256 with 600,000 iterations. GitHub hosts the player and any files you commit. When you play, the device contacts the streaming provider directly.

## Maintaining catalogue metadata

The player uses a compact local index of [IPTV-org station and language metadata](https://github.com/iptv-org/api) alongside the live directory labels. With Node.js 22 or newer, run `node build-tags.cjs` to rebuild `channel-data.json` and `node catalogue.test.cjs` for offline checks. Run `node build-arabic.cjs` to regenerate the Arabic playlist and broadcaster website directory from the public sources. It reads stream manifests and checks HLS media playlists. Its check does not fetch video segments. The compact station metadata in `channel-data.json` contains no stream URLs. Playback and guide updates on the TV require no Node installation.

## Components

Playback uses hls.js, mpegts.js and [dash.js](https://github.com/Dash-Industry-Forum/dash.js) 5.3.0 (loaded for MPEG-DASH only). Licence notices for these libraries, es6-promise and events are included alongside the player.

To test the remote controls on a development machine, run `npm ci --prefix tests` and then `npm test --prefix tests`.
