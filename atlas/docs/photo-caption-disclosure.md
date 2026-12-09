# 照片圖說與出處

地方照片卡及使用同一 renderer 的內文照片，預設只顯示一段描述性圖說與原生折疊的「攝影出處」。展開後提供指定攝影署名、原作名稱與來源、授權連結和原始變更記錄。CC BY-SA 照片另明列本站照片沿用原授權，依相同條款分享。

`src/extra-photos.ts` 的資料正規化與肖像授權限制維持不變。完整攝影者名稱、原作檔名及 `attributionNote` 不應為了縮短圖說而改寫。WebP 等製作資訊保留在使用者主動展開的出處中，不放進預設圖說。

`photo-credits.html` 是公開出處目錄。一般說明使用「縮圖」，不再重複格式處理或防衛式說明；原有各照片作者、原作、授權及相同條款分享資訊保留。都道府縣照片在原生折疊目錄中按需載入，索引或 `#credit-prefectures` 連結會展開目錄。

回歸檢查：`npx vitest run tests/photo-credit-editorial.test.ts tests/extra-photos.test.ts tests/portrait-photo-validation.test.ts`。測試涵蓋預設摘要、展開後的完整出處、香川前田美優照片的攝影及原裁圖署名、CC BY-SA 條款及中央目錄。jsdom 的預設閱讀文字檢查依照原生 details 只露出 summary 的語義，不假設其具有瀏覽器排版引擎。
