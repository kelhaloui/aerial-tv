# Aerial TV v1.0.0

[Open Aerial TV](https://kelhaloui.github.io/aerial-tv/?v=5) · [GitHub repository](https://github.com/kelhaloui/aerial-tv)

## Move faster through long lists

- **Green** moves down eight rows. **Red** moves up eight. The same buttons work in the country and genre sidebar.
- With just the arrow pad, press **Right** on a list of more than eight channels. Use **Up** and **Down** to jump by eight. Press **OK** or **Left** to return to single rows, then **OK** to watch. A second **Right** opens the playback controls.
- Hold **Down** or **Up** to increase the step size when the TV sends repeated keys. On lists over 500 entries, a sustained hold can move 40 rows per repeat. Release and tap to fine-tune.
- **CH− / Page Down** and **CH+ / Page Up** move a page in the guide. During playback, channel keys still change one channel at a time. Enter a channel number and press **OK** to tune directly.

The guide shows your position, reuses the eight visible rows between page changes and fixes the country pager getting stuck on its first page.

## Colour buttons

| Screen | 🔴 Red | 🟢 Green | 🟡 Yellow | 🔵 Blue |
| --- | --- | --- | --- | --- |
| Home | All Arabic channels | Worldwide channels | Extra playlists | Browse IPTV-org |
| Guide | Page up | Page down | Add or remove favourite | Search |
| Watching | Channel list | Open favourites | Add or remove favourite | Search |
| Search | Cancel | Done | Delete a character | Clear text |

Use the on-screen controls if your TV browser reserves a remote key. On a computer, R, G, Y and B work on Home, in the guide and during playback. Search leaves those letters available for typing.

## Two additional public M3U playlists

The streams play directly from the providers. Select **Extra playlists** on Home for the short lists.

- [Arabic highlights](https://kelhaloui.github.io/aerial-tv/arabic-highlights.m3u) includes [AL24 News](https://github.com/iptv-org/iptv/issues/18653) with adaptive quality, [Quran TV from Makkah and Sunnah TV from Madinah](https://www.mp3quran.net/api/v3/live-tv), and alternative links for [Qatar TV and Qatar TV 2](https://github.com/Free-TV/IPTV/blob/master/lists/qatar.md). These links also appear in **All Arabic channels**.
- [Science & nature](https://kelhaloui.github.io/aerial-tv/science-nature.m3u) includes [NASA+](https://plus.nasa.gov/) and the [Axial Seamount underwater camera](https://oceanobservatories.org/streaming-underwater-video/). The camera normally lights up for 14 minutes every three hours.

**Worldwide channels** includes both lists. Aerial removes duplicate URLs. Different feeds of the same broadcaster can appear separately. Public directory and GitHub playlists skip entries with recognised adult labels. Labels can be incomplete, and live news can include distressing scenes.

## Playback and navigation checks

- All seven additional streams showed moving video in the desktop Edge test. Providers may change links, restrict devices or limit access by region.
- Simulated remote input covered all four colours, long presses, page boundaries, search, favourites, direct tuning and fullscreen playback. Country and genre tests included Morocco and Algeria. Local HLS, DASH and MP4 playback passed.
- The physical Hisense remote and VIDAA browser were unavailable for testing. Colour buttons depend on which key events the browser passes to the page.

Open the link above in the TV browser and bookmark it. If you still see the previous layout, reload the page. Your computer can stay off.
