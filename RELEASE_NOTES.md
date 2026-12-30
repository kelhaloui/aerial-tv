# Aerial TV 1.3.1

[Open Aerial TV 1.3.1](https://kelhaloui.github.io/aerial-tv/?v=1.3.1)

The TV homepage opens this release with **Yellow** or **3**. The player shows **v1.3.1** on its opening screen. While watching, **Green** changes to the next channel, **Red** goes to the previous one, and **0** opens the channel list over the picture.

# Aerial TV 1.3.0

[Open Aerial TV 1.3.0](https://kelhaloui.github.io/aerial-tv/?v=1.3.0)

- During playback, Green and CH+ move forward, and Red and CH− move back. Previous, Next and Channels stay visible for the TV pointer. On Hisense VIDAA, the arrow pad remains available to move the pointer while watching.
- Press **0**, then **OK**, to browse six channels at a time over the live picture. Choose with **1–6**, page with **7** or **9**, and close with **0** or **Back**. Typing a channel's guide number still tunes directly.
- The channel controls follow the active country, search or favourites list. The current stream keeps playing while you browse. You can switch away from a channel while it is buffering or after it fails.
- Automated tests cover VIDAA colour and channel key codes, held keys, number entry, filtered lists and pointer controls. Live browser playback was checked with the Makkah, Madinah and Bahrain broadcasts.

# Aerial TV 1.2.0

[Open Aerial TV](https://kelhaloui.github.io/aerial-tv/?v=7) · [Arabic-TV.m3a](./playlists/Arabic-TV.m3a)

- **More options → Choose a playlist file** accepts M3A, M3U and M3U8 text playlists. GitHub playlist discovery and the optional playlist protection page accept the same extensions.
- **Red → All Arabic channels** opens the guide directly from the Aerial host. The 30 December 2026 guide includes 359 distinct stream links across 39 countries. Of these, 278 returned readable streaming manifests and appear first. Several links can serve the same station. Availability depends on the broadcaster, location and TV browser.
- **Extra playlists → Arabic broadcaster websites** lists 654 stations with a website, including Moroccan SNRT live players. Search by channel or country. **Update Arabic listings from the web** adds the current public lists to the guide for this session.
- The player can retry HLS with the TV’s built-in player if its JavaScript decoder fails. A release check decoded moving pictures from the Makkah, Madinah and Bahrain Qur’an broadcasts.

# Aerial TV v1.1.0

[Open the updated player](https://kelhaloui.github.io/aerial-tv/?v=6) · [Previous release](https://github.com/kelhaloui/aerial-tv/releases/tag/v1.0.0)

## Two more live TV directories

- Press **Yellow** on Home for **Free-TV** or **TDTChannels**. Both can be opened independently.
- Press **Green** for **Worldwide channels**. It now combines IPTV-org, both additional directories, Arabic highlights and Science & nature.
- Press **Red** for **All Arabic channels**. Aerial checks language metadata, Arabic playlist IDs and language labels. **Morocco** and **Algeria** stay at the top of the country list.
- Inside a guide, **Red** and **Green** page up and down, **Yellow** changes favourites and **Blue** opens search. With the arrow pad, press **Right**, page with **Up** or **Down** and press **OK** to resume browsing one row at a time.

## How the catalogue works

Aerial checks [Free-TV’s M3U8](https://github.com/Free-TV/IPTV) and [TDTChannels’ public TV directory](https://github.com/LaQuay/TDTChannels/blob/master/TELEVISION.md) whenever the corresponding guide opens. A compact [IPTV-org](https://github.com/iptv-org/api) metadata file helps classify channels by genre and language. The TV plays the streams directly. No computer needs to stay on.

Aerial skips duplicate URLs, unencrypted links, video portal pages, labelled on-demand groups, incompatible request headers and recognised adult entries. This cannot classify every live programme. Different stream links for the same station can remain available. **Partial list** means one or more sources could not load.

If a new stream fails to play, press **OK** to retry. After a playback error, reopening the guide hides that link on this device for up to six hours. Choose **Refresh** on Home to bring it back sooner. A successful retry also restores it.

## Release checks

The test catalogue grew from 8,777 to **9,928 worldwide links** and from 309 to **351 Arabic links**. The totals count distinct stream URLs. Availability changes as providers update their lists. Only a sample was tested for moving video.

Playback checks included Medi1TV Arabic, Medi1TV Maghreb, Oman TV, Falestinona, Al Hadath and RTVE 24h in desktop Edge. Four additional URLs failed twice and were excluded. Some providers impose geographical or browser limits. Playback on the physical Hisense TV remains unverified.

Tests also covered country and genre navigation, colour buttons, search, favourites, duplicate removal, adult-labelled entries, failure recovery and a missing directory. Open the updated player link on the TV to pick up the release.
