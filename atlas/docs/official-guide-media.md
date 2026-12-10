# Publisher-offered official mascot players

The Gifu story “ミナモ：住在清流水面的妖精” contains the publisher-offered YouTube player for “ミナモダンス”, published by 岐阜県広報. The exact iframe source is `https://www.youtube.com/embed/KMuzvseGBBE?feature=oembed`. The caption is “ミナモ與舞者示範「ミナモダンス」｜岐阜縣廣報”. A persistent, accessible official-watch link uses the same video ID.

`src/official-guide-media.ts` owns the frozen media allowlist and all consumer URLs. Its article match requires the allowlisted county, exact story title and category `mascot`. The safety check matches every listed field, including publisher, video title, watch URL and iframe URL. Repeated mounting in an article is idempotent. Unlisted articles receive no media from this component.

The responsive semantic `div` contains a native, lazy iframe, caption and publisher credit. It uses `strict-origin-when-cross-origin`, permits fullscreen and retains the publisher’s player controls. It has no autoplay permission, autoplay parameter, click interceptor, overlay or application-controlled playback API. The player and its fallback now sit inside a closed native disclosure labelled `補充：官方影片（非照片）`. Readers can open it after reading the story. Videos are not placed in `figure` elements or counted as article photographs. The preview checks below describe the earlier expanded presentation; the current navigation and static-image plan is in [mascot-static-embeds.md](mascot-static-embeds.md).

## Publisher evidence and rights

The verification supplied in `/tmp/atlas-minamo-proof.json`, checked 10 December 2026, records a successful [YouTube oEmbed response](https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DKMuzvseGBBE&format=json) offering this exact iframe. It identifies 岐阜県広報 as author. The [prefecture’s official YouTube account list](https://www.pref.gifu.lg.jp/page/18135.html) identifies the matching channel and its prefectural contact. [YouTube’s embedding instructions](https://support.google.com/youtube/answer/171780) describe use of the offered player.

The [Minamo usage rules](https://www.pref.gifu.lg.jp/uploaded/attachment/476569.pdf) assign character rights to Gifu Prefecture and cover photographs as well as designs. The [costume borrowing guide](https://www.pref.gifu.lg.jp/uploaded/attachment/490332.pdf) regulates event photography; it supplies no general web-republication permission. This implementation uses the offered publisher player, without downloading, extracting or rehosting its thumbnail, screenshot or video. Existing photographer credits and image rights policy are unchanged. Preview screenshots remain private verification evidence outside the repository and public assets.

Original oEmbed and visual evidence are in `/tmp/atlas-minamo-only/`, including `oembed-KMuzvseGBBE.json`, `pref-embed-preview.png` and `pref-embed-verification.json`. That earlier preview depicted Minamo with six dancers. Its playback attempt remained at zero time with video readyState zero.

## Existing camera player policy

The camera route’s actual lower-level policy lives in `src/map-page.ts`. Its YouTube URL helper normalizes camera URLs to a `youtube-nocookie.com` embed with autoplay disabled. The camera drawer’s consent control calls `loadMedia`; only then does it create the iframe. That iframe uses `strict-origin-when-cross-origin`, limited media permissions and a fullscreen option. Its load-status message describes player loading rather than proving playback. `src/youtube-preference.ts` optionally remembers a camera viewing preference; `src/youtube-poster.ts` creates camera thumbnail images.

The official-story renderer does not call those camera helpers. Applying their URL normalization would replace the verified publisher-provided origin and query; applying their poster helper would introduce a separate thumbnail request. The explicit publisher-offered story player is scoped to the allowlisted articles. No camera behavior or sitewide privacy promise was changed, and no contradictory camera consent callout was copied into the story.

## Public HTTPS preview check

A finite Vite preview was reached through a real public HTTPS forwarding origin at `https://8951-ieymbrl0xisb7wuyx8614-fb690575.sg1.manus.computer/places/21`. There was no request interception or synthetic document origin. Chromium used iPhone 13 touch emulation, a 390-pixel CSS viewport and real network iframe navigation. This was browser handset emulation, not a physical iPhone test.

The untouched preview visibly showed Minamo with six dancers, title and prefectural publisher. The iframe measured 352 × 198 CSS pixels; document width equalled viewport width. There was exactly one iframe, in the initially open Minamo story. Its outbound document request carried the actual public HTTPS origin as referrer. A native touch on the permanent fallback opened a new tab while leaving the article URL unchanged. The official watch destination redirected to Google/YouTube’s bot-check page on this sandbox network.

After a native touch on the player’s center play control and a ten-second wait, the player displayed 0:00 / 0:00. Its video element reported currentTime 0, readyState 0, paused true, no finite duration and no media error. No media-resource request was observed. The native control accepted the touch, but full playback was not confirmed.

Fresh machine-readable results and screenshots are in `/tmp/atlas-minamo-public-preview/`; the reproducible browser check is `/tmp/atlas-minamo-public-preview.py`. The screenshots are evidence only. Playback state is reported separately in `verification.json`; visible preview availability is not a full-playback claim. The released official site still needs the parent’s post-release check.

## Checks

`tests/official-guide-media.test.ts` verifies the real Gifu story, exact county/title/category match, initial open chapter, publisher credit, responsive native iframe, fullscreen and referrer policy, permanent accessible fallback, idempotence, rejection of mismatched origins/query/video/title/publisher and allowlist-derived iframe counts in every prefecture guide rendering. It also checks that no photo selectors, thumbnail URLs or click interception enter the component.

The focused component, local-guide UI, inline-photo, guide-photo and YouTube-preference regression suite passed 84 tests. `tsc --noEmit` passed after the safety-validator type fix. No commit, push or deployment was performed.

## Additional untouched previews checked 10 December 2026

The bounded Chromium iPhone 13 batch visited the supplied live publisher pages. It matched their exact iframe attributes and compared visible character previews with the supplied official character articles. No player was tapped. Local PNGs remain private evidence outside the repository. No thumbnail, video or character image was extracted or republished.

The new entries are Fukushima `07` (`4k47rQwfy0Y`), Kanagawa `14` (`vuSk73SlCHc`), Shizuoka `22` (`La8ezR20xpA`), Aichi `23` (`VLvb3PCJ61Y`), Kyoto `26` (publisher playlist `PLnz1AebTMYulUNcckkWBAmuXb3n4j8OyA`) and Kochi `39` (`FF1db42Bkts`). The visible previews showed Kibitan with birthday balloons, Kintaro in front of a building, Fujippi wearing headphones, Hidecchi in a purple ninja costume, Mayumaro with Sufura, and Kuroshiokun with Shamo Bancho. Player attribution matched the official publisher pages and their prefectural notices or contacts.

For Fukushima, Aichi and Kochi, the initial element PNG captured blank or surrounding content despite a loaded player. The same exact iframe URLs were then visited in a real mobile browser with the live HTTPS publisher page as referrer. Those untouched player previews clearly depicted the named mascots. The original iframe source strings are retained, including Fukushima’s unusual query, Shizuoka’s nocookie origin and Kochi’s protocol-relative source. Each new permanent fallback links to that same publisher-offered player. Kyoto’s playlist preview can change; its caption identifies it as a playlist rather than promising a fixed episode.

Nagano `20` remains excluded after the supplied identity and movie pages timed out. Ehime `38` remains excluded because the exact supplied iframe was absent from the live page. Optional Kumamoto `43` remains excluded because the stored publisher article contains no video iframe. Full playback was not attempted or confirmed for any new entry. Character artwork usage restrictions remain unchanged.

Machine-readable proof is in `/tmp/atlas-content-accept/official-player-proof/results.json` and `/tmp/atlas-content-accept/official-player-direct/results.json`. The reviewed inclusion summary is `/tmp/atlas-content-accept/official-players-added.json`. The reusable CLI `/tmp/atlas-content-accept/official-players-live.py` accepts `--base-url https://USER.github.io/REPO --codes 21,07,14,22,23,26,39` for released county pages, or repeated `--url` values for exact county/story pages. It opens native story details where needed, records iframe/referrer/fallback state, and saves private untouched previews for manual review. These additions have publisher-host proof; the released-site check belongs to the final release validation.

The final focused media suite passed 11 tests, including the unchanged Minamo assertions. The CLI help and Python compilation checks passed. The final whole-project compiler run reported two `MockInstance` typing errors in the concurrently edited `tests/map-cluster.test.ts:28`; no media-file error was reported.
