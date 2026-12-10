The atlas bundles 336 Japanese MP3s. The expansion adds 285 recordings with the same `ja-jp-tutor-3` Tokyo Japanese tutor voice used by the original files. The original 47 prefecture recordings and four vocabulary recordings remain byte-identical.

## Vocabulary and article matching

`data/pronunciation-terms.json` has 890 article-to-vocabulary bindings (630 ordinary lexical bindings, 65 sight bindings and 195 retained named/primary bindings). A word can appear in several articles while sharing one recording and one credit entry. Several words can share an article's exact `code` and `title`. `getTermPronunciations` returns that group; the compatibility function `getTermPronunciation` retains the first entry, including the four original examples.

All 49 existing food articles have vocabulary, covering all 47 prefectures. The main food names use Japanese written forms rather than translated Chinese headings. Food ingredients and ordinary craft, festival and landscape words are attached only when their meanings are explicitly present in the existing article. This is a teaching vocabulary list, not a claim that every proper name in every article has audio.

The deterministic correction script is `scripts/refine-japanese-associations.py`. It uses only original Traditional Chinese title/body text, never source labels or URLs. Single-character glosses require strong multi-character domain contexts. Exceptions exclude 北海道／東海道／鳴海 as sea evidence, 筆直 as a brush, 舞茸／舞鶴 as dancing, 竹莢魚 or town names as bamboo, and negated 天守 claims. `docs/pronunciation-association-audit.json` records every recorded lexical headword's rule, exclusions and all accepted source-linked examples, including zero-match headwords. Run the script from the repository root to rebuild the associations without synthesis.

Sight vocabulary uses exact existing sight names and URLs, with meaning supported in the original description. `articleSource` identifies that article; `source` retains the recording's immutable headword evidence URL. No spoken 錦鯉 file exists, so 莫內之池 receives no invented substitute. No new place-name aliases were added. All 336 MP3s and their source/credit entries are retained; 287 term files currently have bindings, and 2 recorded terms remain unbound. Binding totals are editorial output, not a coverage target.

The four requested Gifu entries are 美濃和紙（みのわし）, 付知峡（つけちきょう）, 郡上おどり（ぐじょうおどり） and 飛騨牛（ひだぎゅう）. ラーメン has a shared recording, alongside separate 喜多方ラーメン, 和歌山ラーメン and 徳島ラーメン recordings.

## Name and reading evidence

`data/pronunciation-sources.json` records the written form, kana, voice and name source for each unique file. New entries also have reading evidence, duration and SHA-256. `docs/pronunciation-evidence.json` retains short supporting extracts or exact dictionary components.

Reading evidence distinguishes published local kana, craft catalog kana, MAFF's cuisine syllabary, dictionary headwords, and written-kana names. Some locally sourced compounds use exact dictionary-backed components. Those entries are labelled `dictionary-backed-components`, including on the public credits page. No unrestricted kanji-to-kana conversion is used. One candidate, 河口湖湖上祭, was left out because the complete reading was not established; its article still has ordinary festival vocabulary.

MAFF's `syllabary.js` supplies cuisine titles and their kana keys. Craft readings were checked against the Japanese Kogei Japan catalog. JMdict supplies ordinary lexical readings; JMnedict is used only for exact proper-name components. Ordinary vocabulary must not be selected from the merged names dictionary: names can have unrelated short surname readings.

The dictionary-derived vocabulary is adapted from JMdict and JMnedict, copyright James William Breen and the Electronic Dictionary Research and Development Group, under CC BY-SA 4.0. The public credits page links the documentation and licence. For a future refresh, download the current dictionaries, compare the selected headwords and readings, and regenerate only any corrected recordings. Keep this selected vocabulary current when publishing a later edition.

## Speech production and MP3 export

Speech was generated with the Manus native speech tool, `voice_name: ja-jp-tutor-3`, `language_code: ja-JP`. Transcripts contain only the verified reading, Japanese punctuation and long-pause tags. The tool is not registered as a callable server in this session's `manus-mcp-cli`, so generation used the native speech tool rather than an alternate voice or browser speech synthesis.

Batches contain complete vocabulary words separated by quiet pauses. Export boundaries are measured pause midpoints, never estimated phoneme boundaries. The exporter rejects an unexpected pause count. A small additional quiet release pad is added without trimming the native endings. Files are mono 24 kHz MP3, encoded with libmp3lame at 96 kbps.

Batch 7 appended two unrequested words after the last requested term. Those words are not bundled. ちゃんぽん was regenerated alone. 堺打刃物, 楮 and 壺屋焼 were also regenerated for a focused recognition check. The measured repair intervals are stored in `docs/pronunciation-audio-repairs.json`.

`docs/pronunciation-audio-batches.json` records the exact synthesis inventory. Generated WAVs are working artifacts at `/tmp/atlas-ja-work`, not website dependencies. To reproduce an export after generating those WAVs:

```bash
python3 scripts/export-japanese-audio.py \
  --manifest docs/pronunciation-audio-batches.json \
  --inventory /tmp/atlas-ja-work/final-audio-inventory.json \
  --work /tmp/atlas-ja-work \
  --output /tmp/atlas-ja-work/reproduced-mp3 \
  --qa /tmp/atlas-ja-work/reproduced-qa.json \
  --repairs docs/pronunciation-audio-repairs.json
node scripts/build-pronunciation-credits.mjs
sha256sum -c docs/pronunciation-original-sha256.txt
```

The exporter requires Python with NumPy, FFmpeg and ffprobe-compatible MP3 support. It refuses to overwrite existing MP3s, so use a fresh output directory. Do not regenerate the original 51 recordings.

## Audio checks

Every bundled MP3 was decoded to PCM and measured for duration, RMS, peak amplitude and leading/trailing quiet. Every new recording passed non-silence and a quiet final 200 ms check. `docs/pronunciation-audio-qa.json` contains the per-file measurements, source cuts and regenerations.

All 20 synthesis batches were transcribed. A second recognition test used decoded bundled MP3s for ramen variants, the four Gifu terms, 富山湾鮨, craft names and mascots. Recognition sometimes substitutes another kanji spelling for a short word, especially 楮 and 堺打刃物. The focused regeneration check transcribed those as 堺打刃物 and コウゾ. Automated recognition is supporting QA, not a native-human accent or pitch-accent review. No native-human listening review is claimed.

The pronunciation data, player, lookup and association suites are the regression checks for this contract. UI and mobile playback verification belong to the separate UI/acceptance work; this data/audio change does not claim to have performed that browser check.

## References

[MAFF cuisine syllabary](https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/syllabary/syllabary.js) provides Japanese cuisine names and reading keys. [Kogei Japan's Japanese catalog](https://kogeijapan.com/locale/ja_JP/list/) publishes craft kana. [JMdict documentation](https://www.edrdg.org/jmdict/j_jmdict.html), [JMnedict documentation](https://www.edrdg.org/enamdict/enamdict_doc.html) and the [EDRDG licence statement](https://www.edrdg.org/edrdg/licence.html) describe the dictionary data used here. The [Japan Patent Office entry for 富山湾鮨](https://www.jpo.go.jp/system/trademark/gaiyo/chidan/shoukai/ichiran/5936606.html) supplies its exact registered reading. The [Gifu tourism entry for 付知峡](https://www.kankou-gifu.jp/spot/detail_5700.html) supplies つけちきょう.
