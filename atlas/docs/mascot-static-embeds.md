# Mascot stories and reviewed static embeds

The county header links to the actual mascot article through `travelAnchor('guide', title)`. Its `睇吉祥物：［name］` label makes no photograph claim. Travel-target binding opens the chapter, focuses the article and scrolls to it. Navigation does not copy an image.

`src/mascot-static-embeds.ts` displays one native linked image directly after the exact story text. Only exact records checked into `data/mascot-static-embeds.json` are eligible. The initial manifest is `[]`; assembly owns the reviewed records and source evidence. Existing local `ArticlePhoto` figures take priority, including an existing figure whose image has failed. This module does not change ArticlePhoto permissions or accept remote URLs in its local image field.

## Assembly contract

The handoff contract is `/tmp/atlas-mascots-fix/release/mascot-embed-contract.json`. Records require exact `code`, `title`, `category: 'mascot'`, `subjects`, `mode`, `media`, `imageUrl`, `href`, `sourcePage`, `termsUrl`, `publisher`, `credit`, `alt`, `caption`, intrinsic `width` and `height`, exact `publishing` host declarations, and reviewed editorial `evidence`. Unknown keys fail. Mandatory character credit and copyright can be supplied as `characterRightsUrl` with `characterCredit`, and `copyright`.

A record must match one unique canonical mascot story. A named subject must occur in its title. Every declared visible subject must occur in the identity evidence and alt text. This checks the reviewed binding; it does not identify characters from pixels or grant rights. Assembly must verify the actual image and full permission conditions before publication. Evidence quotes remain private editorial metadata; the reader sees the furnished caption, credit and concise source links.

The enabled modes are `flickr` and `banner`. `official-cover` is reserved and rejected. Native YouTube oEmbed thumbnails require official clickable YouTube branding and a compliant metadata refresh/delete policy of at most thirty days. Those requirements are not implemented here. Do not assemble video covers into this manifest. The older seven official videos remain closed, optional disclosures labelled `補充：官方影片（非照片）`; they do not count as static photographs.

## Flickr records

Use the exact photo-specific oEmbed image URL on `https://live.staticflickr.com/`. The decimal photo ID must match the image filename and the real `https://www.flickr.com/photos/OWNER/PHOTO_ID/` backlink. `sourcePage` must equal that real photo page. The author's exact Flickr profile, author name and full furnished credit remain visible. The oEmbed endpoint must identify this exact page and JSON response, not a search, album or generic publisher account. Do not infer character rights from the photo host.

## Official banners

`originalImageUrl` is the exact authority-published original. `mandatoryHref` must equal the visible image link destination. A remote banner uses that original URL directly. A locally preserved banner uses an exact `/mascot-banners/filename.gif`, `.png` or `.jpg` binding with `publishing.imageHost: 'local'` and `localAsset: { path, sha256, unmodified: true }`. The publisher's quoted banner instructions must authorize that use. The data test verifies the checked-in file's SHA-256 against the declared original-byte digest. Do not recompress, convert, redraw, crop or replace the original. Keep original GIF animation.

The banner's government hostname alone is not permission. Exact verified county banners, including Shiga or Miyazaki, are allowed through their reviewed record and original-byte binding. A Shiga banner must preserve the original `https://www.pref.shiga.lg.jp/images/9916/1041884.gif` and its mandated government destination. A city shield or unrelated government image is not a substitute.

## Rendering and failure

The renderer uses DOM elements and text nodes only. It does not inject publisher HTML, scripts or iframes. Exact URL, mode, identity, metadata and host allowlisting prevents caller-supplied variants from widening publication. Duplicate canonical bindings, image URLs or original source pages in the checked-in manifest fail closed. Duplicate caller input is rendered once. Ambiguous rendered mascot titles do not receive static embeds.

The linked image reserves its true width and height. Its native width is the display upper bound. Responsive CSS scales the whole image proportionally without cropping and wraps long credit links. All mandatory credits stay visible beside the image; they are not hidden in a disclosure.

While an image is displayed, the redundant `看官方角色圖片` shortcut is omitted. An image error removes the image/link box and displayed-media marker, replaces the caption with a loading-failure message and retains the original source backlink and full credits. `local-guide.ts` then restores its original official image-page shortcut when it is not already an article citation. Photo-less articles retain their previous fallback. The failed figure stays as provenance and blocks duplicate retry mounting.

## Integration hook and tests

`appendMascotStaticEmbed(entry, code, title, category, onFailure?, input?)` returns whether a reviewed static figure was mounted. It runs inside `renderItem` in `src/local-guide.ts`, after the local ArticlePhoto attempt and before the optional official video disclosure. The mascot branch's line `if (uniqueMascot) appendMascotStaticEmbed(...)` is the integration point for a separate in-story design-review renderer; it should use its own element/class and exact identity guard. This module does not supply editorial reviews.

`tests/mascot-static-embeds.test.ts` uses explicit mocked reviewed records, never real unlicensed sample images. It covers accepted subject bindings, tampering, host and URL variants, category/title errors, local image priority, banner destination/GIF binding, reserved cover rejection, optional-video separation, image failure, photo-less fallback, ambiguous stories and mobile-safe CSS. `tests/mascot-static-embeds-data.test.ts` validates the actual manifest and local byte digests after assembly.
