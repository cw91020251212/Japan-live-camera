# 逐段粵語朗讀

縣情簡介、景點介紹、地方條目正文、補充資料、北海道分區簡介及交通段落，都可以點正文朗讀。段落旁的按鈕也支援鍵盤。點別段會停止原本的聲音；收起正在朗讀的欄目、離開頁面或播放日語名稱，同樣會停止。

朗讀先選裝置上可辨認的本機粵語聲線，不會因為只有普通話聲線就改讀普通話。裝置沒有合適聲線，或聲音服務報錯時，便播放隨網站發佈的 MP3。沒有點播就不會預載音檔，並且不使用麥克風或外站語音服務。

備用音檔由 [eSpeak NG](https://github.com/espeak-ng/espeak-ng) 的 `yue` 聲線離線合成，是書面中文的粵語讀音，音色較機械。日文名稱中的漢字通常按粵音讀，假名由 [PyKakasi](https://pypi.org/project/pykakasi/) 轉為羅馬字作近似讀音；如需聽地名的日語讀音，請用原有日語發音按鈕。兩個工具均採用 GPL-3.0-or-later；網站只分發生成的音檔，不會下載語音引擎或字典到讀者的裝置。

## 內容改動後重建

在 `atlas/` 內執行以下指令。開發機需要 Node.js 22、Python 3、`espeak-ng`（含 `yue`）、FFmpeg、FFprobe，以及 `pykakasi==2.3.0`；網站讀者不需要安裝。

```sh
npm ci
npx tsx scripts/index-cantonese-paragraphs.ts /tmp/atlas-paragraphs.json
python3 scripts/generate-cantonese-audio.py --input /tmp/atlas-paragraphs.json --workers 4 --report /tmp/atlas-audio-build.json
python3 scripts/generate-cantonese-audio.py --input /tmp/atlas-paragraphs.json --verify-only --report /tmp/atlas-audio-check.json
npx tsx scripts/index-cantonese-paragraphs.ts --check
npx vitest run tests/cantonese-audio-data.test.ts tests/cantonese-player.test.ts tests/cantonese-ui.test.ts
```

索引根據文章全文產生識別碼，同一段文字只需一個 MP3。資料放在 `data/cantonese-paragraphs.json`；音檔放在 `public/audio/yue/<縣代碼>/<識別碼>.mp3`。文字有改動而未重建時，播放器不會誤播舊錄音。驗證程序會完整解碼每個檔案，量度時長、音量和靜音，並記錄 SHA-256。提交前也要移除不再使用的舊音檔，保留 `public/audio/ja/` 原有日語錄音。
