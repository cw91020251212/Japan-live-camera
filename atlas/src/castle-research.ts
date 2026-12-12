import type {CastleFigureSubject, CastleSource} from './castle-data';

type HistoryAddition = CastleSource & {text:string};
type PortraitSubjects = Readonly<Record<string,readonly CastleFigureSubject[]>>;

const pdm='https://creativecommons.org/publicdomain/mark/1.0/deed.en';
const pdjapan='https://creativecommons.org/publicdomain/mark/1.0/';

export const CASTLE_HISTORY_SUPPLEMENTS:Readonly<Record<string,readonly HistoryAddition[]>>={
  himeji:[
    {text:'姬路城堡壘現存最早的同時代記錄，見於 1561 年稱名寺文書。',label:'日本觀光廳：姬路城城主史',url:'https://www.mlit.go.jp/tagengo-db/en/R1-00686.html'},
    {text:'姬路城核心天守建築群在二戰中未受損，戰後持續保存至今。',label:'日本文化廳：姬路城歷史說明',url:'https://online.bunka.go.jp/suisensyo/himeji/MAINTEXT/main3.html'},
  ],
  matsumoto:[
    {text:'1633 年松平直政入主後，增建月見櫓、辰巳附櫓並整修城內設施。',label:'日本觀光廳：松本城建築',url:'https://www.mlit.go.jp/tagengo-db/en/R4-00232.html'},
  ],
  inuyama:[
    {text:'明治廢城後，犬山城於 1895 年交還成瀨家，並由成瀨家負責修復濃尾地震造成的損壞。',label:'日本觀光廳：犬山城天守',url:'https://www.mlit.go.jp/tagengo-db/en/R1-00927.html'},
  ],
  hikone:[
    {text:'彦根城天守據稱由大津城移建，天秤櫓則由長濱城移建。',label:'彦根城官方：城郭介紹',url:'https://hikonecastle.com/about.html'},
    {text:'明治初年彦根城一度面臨拆除；1878 年明治天皇巡幸時下令保存。',label:'彦根城官方：城郭介紹',url:'https://hikonecastle.com/about.html'},
  ],
  matsue:[
    {text:'1907 年皇太子嘉仁親王山陰道行啟期間，興雲閣曾作為御旅館使用四日。',label:'松江市《史跡松江城概要》',url:'https://www.city.matsue.lg.jp/material/files/group/34/05_gaiyou.pdf'},
  ],
  nijo:[
    {text:'二之丸庭園列為特別名勝；二之丸御殿的六棟建築為國寶。',label:'元離宮二條城：概要',url:'https://nijo-jocastle.city.kyoto.lg.jp/introduction/highlights/overview/'},
    {text:'1915 年大正天皇即位大典後的宴會在二條城舉行，當時城址作為天皇別邸使用。',label:'元離宮二條城：歷史',url:'https://nijo-jocastle.city.kyoto.lg.jp/introduction/highlights/history/'},
  ],
  edo:[
    {text:'1638 年建成的寬永天守高約 60 公尺，1657 年明曆大火後未再重建。',label:'宮內廳：皇居東御苑歷史建築',url:'https://www.kunaicho.go.jp/visit/higashigyoen/structures-gardens/index.html'},
    {text:'富士見櫓於 1659 年重建，是江戶城現存的三重屋頂櫓。',label:'宮內廳：皇居東御苑歷史建築',url:'https://www.kunaicho.go.jp/visit/higashigyoen/structures-gardens/index.html'},
  ],
  osaka:[
    {text:'今日地面上的石垣與護城河屬德川幕府重築時期；豐臣期石垣埋於地下，可在豐臣石垣館參觀。',label:'大阪城天守閣：豐臣石垣館',url:'https://www.osakacastle.net/toyotomi_stone_wall/'},
    {text:'現天守於 1931 年由市民捐款復興，從落成起便兼作博物館。',label:'大阪城天守閣官方網站',url:'https://www.osakacastle.net/'},
  ],
  nagoya:[
    {text:'本丸御殿原有障壁畫與天花板畫在空襲前撤出保存，其中 1,047 幅被指定為重要文化財。',label:'名古屋城本丸御殿官方導覽',url:'https://www.nagoyajo.city.nagoya.jp/downloads/guide_en.pdf'},
    {text:'本丸御殿按 1634 年改建後的形貌復原，工程自 2009 年展開，2018 年完成。',label:'名古屋城本丸御殿官方導覽',url:'https://www.nagoyajo.city.nagoya.jp/downloads/guide_en.pdf'},
  ],
  kumamoto:[
    {text:'西南戰爭時熊本城經歷逾 50 日圍城；天守與本丸御殿在開戰前火災中焚毀，起火原因未有定論。',label:'熊本城官方：熊本城的歷史',url:'https://castle.kumamoto-guide.jp/history/'},
  ],
  kanazawa:[
    {text:'金澤御堂於 1546 年作為本願寺末寺創建，周邊逐漸形成寺內町，成為北陸門徒信仰中心。',label:'金澤城公園：金澤城歷史',url:'https://shiro-niwa.pref.ishikawa.lg.jp/kanazawa-castle/about/history.php'},
    {text:'1632 年開鑿辰巳用水，把犀川上游水源引入城內；這條水道現列為國指定史跡。',label:'金澤城公園：金澤城歷史',url:'https://shiro-niwa.pref.ishikawa.lg.jp/kanazawa-castle/about/history.php'},
  ],
  hiroshima:[
    {text:'甲午戰爭期間，大本營遷入廣島城內，臨時帝國議會也曾在廣島召開。',label:'廣島市：廣島城面板展',url:'https://www.city.hiroshima.lg.jp/tourism-culture/history/1003068/1027532/1021401.html'},
  ],
  azuchi:[
    {text:'滋賀縣自 2023 年度起推動為期 20 年的安土城大規模調查，陸續發現城址及建築遺跡。',label:'滋賀縣：安土城築城 450 年調查',url:'https://www.pref.shiga.lg.jp/sa00/29045.html'},
  ],
  shuri:[
    {text:'琉球國王的肖像「御後繪」原繪於首里城北側圓覺寺；寺院後來遭火災，畫像遂改以掛軸保存。',label:'首里城公園：御後繪原來在哪裡？',url:'https://oki-park.jp/shurijo/en/about/3798/3838'},
  ],
  hirosaki:[
    {text:'弘前城由三重濠、土壘環繞六個郭構成，城郭面積約 50 公頃。',label:'弘前市觀光資訊：弘前城',url:'https://www.hirosaki-kanko.or.jp/details.html?id=CNT00403281549012844'},
    {text:'城內現存天守、三座櫓與五座城門均列為日本重要文化財。',label:'弘前市觀光資訊：弘前城',url:'https://www.hirosaki-kanko.or.jp/details.html?id=CNT00403281549012844'},
  ],
  kochi:[
    {text:'高知城本丸完整保留江戶時代的天守、御殿與其他建築，可一併觀察城主生活空間。',label:'高知城官方：城史與建築',url:'https://kochipark.jp/kochijyo/'},
  ],
};

const p=(name:string,src:string,sourceUrl:string,identitySourceUrl:string,author:string,license:string,licenseUrl:string,kind='繪畫肖像',note?:string):CastleFigureSubject=>({name,portrait:{src,alt:`${name}的${kind}`,author,license,licenseUrl,sourceUrl,identitySourceUrl,kind,note}});
const noImage=(name:string,note:string,identitySourceUrl:string):CastleFigureSubject=>({name,note,identitySourceUrl});

export const CASTLE_FIGURE_SUBJECTS:Readonly<Record<string,PortraitSubjects>>={
  himeji:{
    '池田輝政':[p('池田輝政','https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Terumasa_Ikeda.jpg/330px-Terumasa_Ikeda.jpg','https://commons.wikimedia.org/wiki/File:Terumasa_Ikeda.jpg','https://www.tobunken.go.jp/materials/nenki/811776.html','原作作者不詳；文件頁記為鳥取縣立美術館藏品的忠實攝影複製','公有領域（Commons 文件頁標示 PD-Art）',pdm,'繪畫肖像','林原美術館另藏池田輝政畫像；此圖未證明與該館藏為同一件作品。')],
    '千姬與本多忠刻':[
      p('千姬（天樹院）','https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/Portrait_of_Senhime.jpg/500px-Portrait_of_Senhime.jpg','https://commons.wikimedia.org/wiki/File:Portrait_of_Senhime.jpg','https://www.city.joso.lg.jp/kurashi_gyousei/kurashi/gakkou_kyouiku/isan/cityregi_bunka/kaiga/snhmsgte.html','不詳；弘經寺傳藏《千姬姿絵》','公有領域（Commons 文件頁按日本著作權法標示已屆期）',pdm,'繪畫肖像'),
      p('本多忠刻','https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Honnda_Tadatoki.jpg/500px-Honnda_Tadatoki.jpg','https://commons.wikimedia.org/wiki/File:Honnda_Tadatoki.jpg','https://www.mlit.go.jp/tagengo-db/en/R1-00688.html','不詳；文件頁來源列《新訂姬路城史》中卷及私人收藏','公有領域（Commons 文件頁標示 PD-Art）',pdm),
    ],
    '豐臣秀吉':[p('豐臣秀吉','https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/Toyotomi_Hideyoshi.jpg/500px-Toyotomi_Hideyoshi.jpg','https://commons.wikimedia.org/wiki/File:Toyotomi_Hideyoshi.jpg','https://www.mlit.go.jp/tagengo-db/en/R1-00686.html','狩野光信','公有領域（Commons 文件頁標示古畫已屆公有領域）',pdm)],
  },
  matsumoto:{
    '小笠原貞慶':[noImage('小笠原貞慶','沒有找到同時核實為本人且授權明確的肖像；搜尋到的小笠原貞宗像是另一人。','https://www.matsumoto-castle.jp/eng/about/history')],
    '石川數正・康長':[
      p('石川數正（屏風中的後世描繪）','https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Ishikawa_Kazumasa_in_Nagashino.jpg/500px-Ishikawa_Kazumasa_in_Nagashino.jpg','https://commons.wikimedia.org/wiki/File:Ishikawa_Kazumasa_in_Nagashino.jpg','https://www.matsumoto-castle.jp/eng/about/history','原畫作者不詳；長篠合戰圖屏風的忠實攝影複製','公有領域（Commons 文件頁標示 PD-Art）',pdm,'屏風人物描繪（非生前肖像）','此為約 1673–1680 年《長篠合戰圖屏風》中的人物描繪，不是石川數正生前肖像。'),
      noImage('石川康長','沒有找到可核實為康長本人且授權明確的肖像；不以數正的圖像替代。','https://www.matsumoto-castle.jp/eng/about/history'),
    ],
    '松平直政':[noImage('松平直政','有資料提到月照寺藏其畫像，但未核實具體圖像的身份與可重用授權。','https://www.mlit.go.jp/tagengo-db/en/R4-00232.html')],
  },
  inuyama:{
    '成瀨正成':[p('成瀨正成','https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Naruse_Masanari.jpg/500px-Naruse_Masanari.jpg','https://commons.wikimedia.org/wiki/File:Naruse_Masanari.jpg','https://inuyamajo.jp/learn/history/index.html','原作者不詳；白林寺藏古畫的攝影複製','公有領域（Commons 文件頁標示古畫攝影複製為公有領域）',pdm,'古畫肖像','Commons 文件頁註明部分司法管轄區的重用規則可能不同。')],
    '織田信康':[noImage('織田信康','未找到可核實的織田信康肖像；搜尋到的松平信康是另一人。','https://www.mlit.go.jp/tagengo-db/en/R1-00927.html')],
  },
  hikone:{
    '井伊直継・直孝':[noImage('井伊直継','未核實到符合要求的本人肖像。','https://hikone-castle-museum.jp/history/'),noImage('井伊直孝','未核實到符合要求的本人肖像。','https://hikone-castle-museum.jp/history/')],
    '井伊家歷代藩主':[noImage('井伊家歷代藩主','家族統稱，不以某一位藩主代替；若要展示個人肖像，需先指定人物。','https://hikone-castle-museum.jp/history/')],
    '德川家康':[p('德川家康','https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Tokugawa_Ieyasu2.JPG/500px-Tokugawa_Ieyasu2.JPG','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG','狩野探幽（Kanō Tan’yū）；大阪城天守閣藏','公有領域（Commons 文件頁標示日本著作權已屆期）','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG#Licensing')],
  },
  matsue:{
    '堀尾吉晴・忠晴':[
      p('堀尾吉晴','https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Horio_Yoshiharu.jpg/500px-Horio_Yoshiharu.jpg','https://commons.wikimedia.org/wiki/File:Horio_Yoshiharu.jpg','https://commons.wikimedia.org/wiki/File:Horio_Yoshiharu.jpg','原作作者不詳；圖像題贊者春龍玄濟，春光院藏','公有領域（Commons 文件頁標示古畫忠實攝影複製為公有領域）',pdm,'繪畫肖像'),
      p('堀尾忠晴','https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Horio_Tadaharu.jpg/500px-Horio_Tadaharu.jpg','https://commons.wikimedia.org/wiki/File:Horio_Tadaharu.jpg','https://commons.wikimedia.org/wiki/File:Horio_Tadaharu.jpg','原作作者不詳；春光院藏','公有領域（Commons 文件頁標示古畫忠實攝影複製為公有領域）',pdm,'繪畫肖像'),
    ],
    '松平直政及松平家歷代藩主':[noImage('松平直政','找到同名圖像，但文件頁缺少可靠來源及明確的公有領域依據。','https://www.city.matsue.lg.jp/material/files/group/34/05_gaiyou.pdf'),noImage('松平家歷代藩主','家族統稱，不以某一位藩主代替。','https://www.city.matsue.lg.jp/material/files/group/34/05_gaiyou.pdf')],
    '皇太子嘉仁親王（後大正天皇）':[p('嘉仁親王（後大正天皇）','https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Emperor_Taisho_of_Japan.jpg/500px-Emperor_Taisho_of_Japan.jpg','https://commons.wikimedia.org/wiki/File:Emperor_Taisho_of_Japan.jpg','https://commons.wikimedia.org/wiki/File:Emperor_Taisho_of_Japan.jpg','宮內省；1900 年皇太子婚禮照片','公有領域（文件頁標示日本舊照片著作權屆滿）','https://commons.wikimedia.org/wiki/Template:PD-Japan-oldphoto/en','歷史照片')],
  },
  nijo:{
    '德川家康':[p('德川家康','https://commons.wikimedia.org/wiki/Special:FilePath/Tokugawa_Ieyasu_3_cropped.jpg?width=500','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu_3_cropped.jpg','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu_3_cropped.jpg','傳狩野探幽；大阪城天守閣藏','公有領域（Commons 文件頁標示日本著作權屆期及公有領域標記）',pdm)],
    '德川慶喜':[p('德川慶喜','https://commons.wikimedia.org/wiki/Special:FilePath/1867_Osaka_Yoshinobu_Tokugawa.jpg?width=480','https://commons.wikimedia.org/wiki/File:1867_Osaka_Yoshinobu_Tokugawa.jpg','https://nijo-jocastle.city.kyoto.lg.jp/introduction/highlights/history/','Frederick Sutton；照片攝於 1867 年','公有領域（攝影者於 1900 年逝世；Commons 文件頁列公有領域）','https://commons.wikimedia.org/wiki/File:1867_Osaka_Yoshinobu_Tokugawa.jpg','歷史照片')],
    '後水尾天皇':[p('後水尾天皇','https://commons.wikimedia.org/wiki/Special:FilePath/Emperor_Go-Mizunoo3.jpg?width=480','https://commons.wikimedia.org/wiki/File:Emperor_Go-Mizunoo3.jpg','https://shoryobu.kunaicho.go.jp/Toshoryo/Detail/1000670380000','尾形光琳；宮內廳書陵部藏','公有領域（Commons 文件頁標示公有領域）','https://commons.wikimedia.org/wiki/File:Emperor_Go-Mizunoo3.jpg','繪畫肖像','宮內廳書陵部資料確認人物為後水尾天皇。')],
  },
  edo:{
    '德川家康':[p('德川家康','https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Tokugawa_Ieyasu2.JPG/500px-Tokugawa_Ieyasu2.JPG','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG','狩野探幽；大阪城天守閣藏','公有領域（Commons 文件頁標示日本著作權已屆期）','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG#Licensing')],
    '德川秀忠・家光':[
      p('德川秀忠','https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Hidetada.jpg/500px-Hidetada.jpg','https://commons.wikimedia.org/wiki/File:Hidetada.jpg','https://www.edohakuarchives.jp/detail-1653.html','狩野派畫師不詳','公有領域（Commons 文件頁標示古畫已屆期）',pdm),
      p('德川家光','https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Iemitsu_Tokugawa.jpg/500px-Iemitsu_Tokugawa.jpg','https://commons.wikimedia.org/wiki/File:Iemitsu_Tokugawa.jpg','https://commons.wikimedia.org/wiki/File:Iemitsu_Tokugawa.jpg','東京帝國大學編輯；圖像出自 1911 年刊物','公有領域（Commons 文件頁標示日本舊照片著作權屆期）',pdm,'歷史圖像（刊物中的肖像畫複製）'),
    ],
  },
  osaka:{
    '豐臣秀吉':[p('豐臣秀吉','https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/Toyotomi_Hideyoshi.jpg/500px-Toyotomi_Hideyoshi.jpg','https://commons.wikimedia.org/wiki/File:Toyotomi_Hideyoshi.jpg','https://saikyojiguide.jp/en/contents/content27/','狩野光信','公有領域（Commons 文件頁標示古畫忠實攝影複製為公有領域）',pdm,'歷史繪畫肖像')],
    '豐臣秀賴與淀殿':[
      p('豐臣秀賴','https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Toyotomi_Hideyori.jpg/500px-Toyotomi_Hideyori.jpg','https://commons.wikimedia.org/wiki/File:Toyotomi_Hideyori.jpg','https://commons.wikimedia.org/wiki/File:Toyotomi_Hideyori.jpg','傳花野光明；東京藝術大學藏','公有領域（Commons 文件頁標示日本著作權屆滿）','https://commons.wikimedia.org/wiki/File:Toyotomi_Hideyori.jpg#Licensing','歷史繪畫肖像'),
      noImage('淀殿','奈良縣立美術館所藏傳淀殿像的館方說明指出，被描繪者身份不能確定，因此不採用。','https://jmapps.ne.jp/narakenbi/det.html?data_id=289'),
    ],
  },
  nagoya:{
    '德川家康':[p('德川家康','https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Tokugawa_Ieyasu_3_cropped.jpg/500px-Tokugawa_Ieyasu_3_cropped.jpg','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu_3_cropped.jpg','https://www.tokugawa-art-museum.jp/exhibitions/家康から義直へ/','傳狩野探幽；大阪城天守閣藏','公有領域（Commons 文件頁標示日本著作權屆期）',pdm)],
    '德川義直':[p('德川義直','https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Tokugawa_Yoshinao.jpg/330px-Tokugawa_Yoshinao.jpg','https://commons.wikimedia.org/wiki/File:Tokugawa_Yoshinao.jpg','https://www.tokugawa-art-museum.jp/about-us/','作者不詳；德川美術館藏品','公有領域（Commons 文件頁標示古畫忠實攝影複製及公有領域標記）',pdm)],
    '德川家光':[noImage('德川家光','候選圖像的文件頁指出來源與出版日期尚待補充，未採用。','https://www.nagoyajo.city.nagoya.jp/en/history/')],
  },
  kumamoto:{
    '加藤清正':[p('加藤清正','https://commons.wikimedia.org/wiki/Special:FilePath/Kat%C5%8D_Kiyomasa.jpg?width=400','https://commons.wikimedia.org/wiki/File:Kat%C5%8D_Kiyomasa.jpg','https://castle.kumamoto-guide.jp/history/','作者不詳；京都勧持院藏品的攝影複製','公有領域（Commons 文件頁標示 PD-Art）',pdm,'繪畫肖像','Commons 文件頁提醒部分司法管轄區的再利用規則可能不同。')],
    '細川忠利':[p('細川忠利','https://commons.wikimedia.org/wiki/Special:FilePath/Hosokawa_Tadatoshi.jpg?width=400','https://commons.wikimedia.org/wiki/File:Hosokawa_Tadatoshi.jpg','http://eiseibunko.com/exhibition.html','矢野吉重；永青文庫藏','公有領域（Commons 文件頁標示公有領域）',pdm,'絹本著色肖像','永青文庫資料與 Commons 文件頁所列成畫年代不同；人物身份一致。')],
  },
  kanazawa:{
    '前田利家':[p('前田利家','https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/Maeda_Toshiie.jpg/250px-Maeda_Toshiie.jpg','https://commons.wikimedia.org/wiki/File:Maeda_Toshiie.jpg','https://shiro-niwa.pref.ishikawa.lg.jp/kanazawa-castle/explore/person.php','作者不詳；文件頁稱私人收藏來源','公有領域（Commons 文件頁標示 PD-Art）','https://commons.wikimedia.org/wiki/File:Maeda_Toshiie.jpg','繪畫肖像','文件頁列作者不詳及私人收藏來源，作品脈絡有限；不同司法管轄區可能適用不同重用規則。')],
    '前田利常':[p('前田利常','https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Maeda_Toshitsune.png/500px-Maeda_Toshitsune.png','https://commons.wikimedia.org/wiki/File:Maeda_Toshitsune.png','https://www.city.komatsu.lg.jp/material/files/group/13/maedatoshitsunegazou.pdf','作者不詳；那谷寺藏','公有領域（Commons 文件頁標示 PD-Art）','https://commons.wikimedia.org/wiki/File:Maeda_Toshitsune.png','繪畫肖像','小松市文化財說明核對人物及那谷寺藏品資訊；文件頁另提示各地重用規則可能不同。')],
    '前田家歷代藩主':[noImage('前田家歷代藩主','家族統稱，不以某一位藩主代替。','https://shiro-niwa.pref.ishikawa.lg.jp/kanazawa-castle/explore/person.php')],
  },
  hiroshima:{
    '毛利輝元':[p('毛利輝元','https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Mori_Terumoto.jpg/500px-Mori_Terumoto.jpg','https://commons.wikimedia.org/wiki/File:Mori_Terumoto.jpg','https://www.city.hiroshima.lg.jp/www/koho/shimintoshiseir030720/shimintoshisei/special/spe02.html','作者不詳；毛利博物館藏《毛利輝元像》','公有領域（Commons 文件頁標示日本著作權期限屆滿）','https://commons.wikimedia.org/wiki/File:Mori_Terumoto.jpg','歷史人物肖像畫')],
    '淺野家歷代藩主':[noImage('淺野家歷代藩主','家族統稱，未指定某一位藩主；不以單一人物代表。','https://hiroshimacastle.jp/history/lord-of-castle')],
    '明治天皇與昭憲皇太后':[noImage('明治天皇','本次未找到同時核實身份與明確授權的肖像。','https://www.city.hiroshima.lg.jp/tourism-culture/history/1003068/1027532/1021401.html'),noImage('昭憲皇太后','本次未找到同時核實身份與明確授權的肖像。','https://www.city.hiroshima.lg.jp/tourism-culture/history/1003068/1027532/1021401.html')],
  },
  azuchi:{
    '織田信長':[p('織田信長','https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Odanobunaga.jpg/500px-Odanobunaga.jpg','https://commons.wikimedia.org/wiki/File:Odanobunaga.jpg','https://www.biwako-visitors.jp/spot/detail/831/','狩野宗秀；長興寺藏掛軸局部，作於 1583 年','公有領域（Commons 文件頁標示古畫的忠實攝影複製為公有領域）','https://commons.wikimedia.org/wiki/File:Odanobunaga.jpg#Licensing','掛軸局部繪畫肖像')],
    '德川家康':[p('德川家康','https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Tokugawa_Ieyasu2.JPG/500px-Tokugawa_Ieyasu2.JPG','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG','狩野探幽；大阪城天守閣藏','公有領域（Commons 文件頁標示日本著作權已屆期）','https://commons.wikimedia.org/wiki/File:Tokugawa_Ieyasu2.JPG#Licensing')],
  },
  shuri:{
    '琉球國王與王族':[noImage('琉球國王與王族','王族統稱，條目未指定某一位人物；不以個別國王肖像代替。首里城官方資料介紹了國王肖像「御後繪」的歷史。','https://oki-park.jp/shurijo/en/about/3798/3838')],
  },
  hirosaki:{
    '津輕為信':[p('津輕為信','https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Tugaru_Tamenobu.jpg/500px-Tugaru_Tamenobu.jpg','https://commons.wikimedia.org/wiki/File:Tugaru_Tamenobu.jpg','https://www.city.hirosaki.aomori.jp/gaiyou/bunkazai/shi/shi13.html','作者不詳；革秀寺藏畫像的數位複製','公有領域（Commons 文件頁標示 PD-Art / Public Domain Mark）',pdm,'繪畫肖像','官方來源核對人物身份。Commons 文件頁標示 PD-Art，但未列出具體期限計算依據。')],
    '津輕信枚':[p('津輕信枚','https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Tsugaru_Nobuhira.jpg/500px-Tsugaru_Nobuhira.jpg','https://commons.wikimedia.org/wiki/File:Tsugaru_Nobuhira.jpg','https://www.city.hirosaki.aomori.jp/gaiyou/bunkazai/shi/tamenobu-nobuhira-nobuyoshi.html','作者不詳；來源列東京大學史料編纂所','公有領域（Commons 文件頁標示 PD-Art / Public Domain Mark）',pdm,'繪畫肖像','官方來源核對人物身份。Commons 文件頁標示 PD-Art，但未列出具體期限計算依據。')],
    '津輕寧親':[noImage('津輕寧親','雖有寧親候選圖，但無法把該文件與弘前市確認的具體館藏作品可靠對應。','https://www.city.hirosaki.aomori.jp/gaiyou/bunkazai/shi/2025-1217-1149-141.html')],
  },
  kochi:{
    '山內一豐':[p('山內一豐','https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Yamauchi_Katsutoyo_portrait.jpg/500px-Yamauchi_Katsutoyo_portrait.jpg','https://commons.wikimedia.org/wiki/File:Yamauchi_Katsutoyo_portrait.jpg','https://www.kochi-johaku.jp/column/4386/','原畫作者不詳；Commons 文件頁稱圖像源自高知縣立文學館傳單','公有領域（Commons 文件頁標示為 Public domain）','https://commons.wikimedia.org/wiki/File:Yamauchi_Katsutoyo_portrait.jpg','繪畫肖像')],
    '長宗我部元親':[p('長宗我部元親','https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Chosokabe_Motochika.jpg/500px-Chosokabe_Motochika.jpg','https://commons.wikimedia.org/wiki/File:Chosokabe_Motochika.jpg','https://kunishitei.bunka.go.jp/heritage/detail/201/2354','歌川芳幾；1867 年版畫，原藏東京都立圖書館','公有領域（日本著作權期滿；Commons 文件頁標示）','https://commons.wikimedia.org/wiki/Template:PD-Japan','浮世繪版畫','此為後世版畫式人物描繪，並非其生前寫實照片。')],
  },
};
