export type CastleGroup = 'keep' | 'reconstructed' | 'historic' | 'ruins' | 'royal';
export type CastleRelationKind = 'build' | 'lord' | 'residence' | 'shortStay' | 'visit' | 'royal' | 'predecessor';

export interface CastleSource { label: string; url: string }
export interface CastlePhoto {
  src: string;
  alt: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  note?: string;
}
export interface CastlePortrait {
  src: string;
  alt: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  identitySourceUrl: string;
  kind: string;
  note?: string;
}
export interface CastleFigureSubject {
  name: string;
  portrait?: CastlePortrait;
  note?: string;
  identitySourceUrl?: string;
}
export interface CastleFigure {
  name: string;
  role: string;
  kind: CastleRelationKind;
  relationship: string;
  subjects?: readonly CastleFigureSubject[];
}
export interface CastleRecord {
  id: string;
  name: string;
  reading: string;
  prefecture: string;
  city: string;
  coordinates: readonly [number, number];
  group: CastleGroup;
  type: string;
  status: string;
  introduction: string;
  history: readonly string[];
  figures: readonly CastleFigure[];
  photo: CastlePhoto;
  sources: readonly CastleSource[];
}

const cc0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
const ccBy25 = 'https://creativecommons.org/licenses/by/2.5/';
const ccBy4 = 'https://creativecommons.org/licenses/by/4.0/';
const ccBySa4 = 'https://creativecommons.org/licenses/by-sa/4.0/';

export const CASTLES: readonly CastleRecord[] = [
  {
    id: 'himeji', name: '姬路城', reading: 'ひめじじょう', prefecture: '兵庫縣', city: '姬路市', coordinates: [34.8394, 134.6939], group: 'keep', type: '國寶・現存天守',
    status: '天守與多座櫓、門、土牆留存；1993 年列入世界文化遺產。',
    introduction: '白鷺般的天守群是日本城郭建築代表。現存天守主要在池田輝政時期大規模整備，並非豐臣秀吉所建天守的原貌。',
    history: ['傳赤松貞範於 1346 年築城；1580 年黑田孝高將城獻給豐臣秀吉。', '秀吉曾築三重天守；池田輝政於 1601–1609 年大改築，本多忠政後續擴建。'],
    figures: [
      {name: '池田輝政', role: '姬路藩主・大改築者', kind: 'build', relationship: '1601 年入城後大改築城郭；城主與工程關係有史料記載。'},
      {name: '千姬與本多忠刻', role: '將軍之女與姬路藩主本多忠政之子', kind: 'residence', relationship: '兩人 1616 年成婚，1617 年隨本多家移至姬路；城內為夫妻興建居所，千姬其後在姬路度過約十年。'},
      {name: '豐臣秀吉', role: '城主・築城者', kind: 'build', relationship: '曾領有姬路並興建三重天守；不可與今日留存的天守混為一談。'},
    ],
    photo: {src: '/photos/castles/himeji.jpg', alt: '姬路城白色天守與城郭石垣', author: 'Nikos Kitsakis', license: 'CC BY-SA 4.0', licenseUrl: ccBySa4, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Himeji_castle_in_may_2015.jpg'},
    sources: [
      {label: '姬路市・城的歷史', url: 'https://www.city.himeji.lg.jp/castle/0000007750.html'},
      {label: '兵庫縣立歷史博物館・年表', url: 'https://rekihaku.pref.hyogo.lg.jp/castle/himeji-chronology/'},
      {label: '文化廳・姬路城', url: 'https://online.bunka.go.jp/suisensyo/himeji/MAINTEXT/main3-j.html'},
      {label: '日本觀光廳・姬路的本多家', url: 'https://www.mlit.go.jp/tagengo-db/R1-00688.html'},
    ],
  },
  {
    id: 'matsumoto', name: '松本城', reading: 'まつもとじょう', prefecture: '長野縣', city: '松本市', coordinates: [36.238849, 137.968859], group: 'keep', type: '國寶・現存天守',
    status: '五棟天守建築留存並列為國寶；黑色外牆與北阿爾卑斯山景相映。',
    introduction: '由戰國時代的深志城發展而來，是平城型城郭。現存天守群由大天守、乾小天守及渡櫓等組成。',
    history: ['1582 年小笠原貞慶收復城池並改名松本城。', '石川數正、康長父子興建現存天守；松平直政時期增建月見櫓等建物。'],
    figures: [
      {name: '小笠原貞慶', role: '領主', kind: 'lord', relationship: '收復深志城並改名松本城；來源確認其領主角色，未據此推定個人居住。'},
      {name: '石川數正・康長', role: '城主・天守營建者', kind: 'build', relationship: '父子任領主期間建造現存天守群；築城紀錄不等同個人實住證明。'},
      {name: '松平直政', role: '領主・增建者', kind: 'build', relationship: '增建月見櫓等部分建築。'},
    ],
    photo: {src: '/photos/castles/matsumoto.jpg', alt: '松本城黑色大天守與小天守', author: 'Syced', license: 'CC0 1.0', licenseUrl: cc0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Matsumoto_castle,_stitched.jpg'},
    sources: [
      {label: '松本市・松本城', url: 'https://www.city.matsumoto.nagano.jp/soshiki/134/3771.html'},
      {label: '松本城官方年表', url: 'https://www.matsumoto-castle.jp/about/history/chronological'},
      {label: '松本地區觀光資訊・位置', url: 'https://discover-matsumoto-area.com/spot/4'},
    ],
  },
  {
    id: 'inuyama', name: '犬山城', reading: 'いぬやまじょう', prefecture: '愛知縣', city: '犬山市', coordinates: [35.388332, 136.93924], group: 'keep', type: '國寶・現存天守',
    status: '現存天守為國寶，城跡列為國史跡；木曾川沿岸的高地視野是特色。',
    introduction: '犬山城天守是日本現存古天守之一。成瀨家自江戶時代初期起長期擔任城主。',
    history: ['城的起源常追溯至 1537 年織田信康築城；天守各部分的建造年代有不同研究說法。', '1617 年成瀨正成受領犬山城，成瀨家世代任城主。'],
    figures: [
      {name: '成瀨正成', role: '城主・成瀨家初代犬山城主', kind: 'lord', relationship: '1617 年起受領犬山城，成瀨家以此為領地中心；城主身分本身不證明個人曾在城內居住。'},
      {name: '織田信康', role: '傳說中的築城者', kind: 'build', relationship: '犬山市資料將其列為 1537 年築城者；「傳」的年代說法保留原有不確定性。'},
    ],
    photo: {src: '/photos/castles/inuyama.jpg', alt: '櫻花季中的犬山城國寶天守', author: 'Suicasmo', license: 'CC BY-SA 4.0', licenseUrl: ccBySa4, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Inuyama_Castle_Keep_Tower_20170409.jpg'},
    sources: [
      {label: '犬山市・犬山城年表', url: 'https://www.city.inuyama.aichi.jp/kurashi/bunka/1001052/1003738/1012507.html'},
      {label: '犬山城白帝文庫', url: 'https://www.inuyamajohb.org/inuyama-castle'},
      {label: '犬山城文化遺產資料', url: 'https://herica.net/detail/card/41/'},
    ],
  },
  {
    id: 'hikone', name: '彥根城', reading: 'ひこねじょう', prefecture: '滋賀縣', city: '彥根市', coordinates: [35.276389, 136.251667], group: 'keep', type: '國寶・現存天守',
    status: '國寶天守與多座櫓留存；井伊家以彥根城為歷代藩政中心與居城。',
    introduction: '城址位於琵琶湖東岸金龜山。建城與天守完工跨越數任井伊家當主，城內多處建築保留江戶時代形貌。',
    history: ['井伊直継於 1604 年開工，直孝接續建城，城郭約於 1622 年完成。', '井伊直政在築城前已去世；德川家康曾視察築城，是到訪視察，不是彥根城居城。'],
    figures: [
      {name: '井伊直継・直孝', role: '井伊家當主・築城者', kind: 'build', relationship: '直継開工，直孝續建並完成城郭。'},
      {name: '井伊家歷代藩主', role: '彥根藩主', kind: 'residence', relationship: '彥根城是井伊家歷代的居城與藩政中心。'},
      {name: '德川家康', role: '江戶幕府將軍', kind: 'visit', relationship: '曾視察築城；這是到訪，不代表以彥根為居城。'},
    ],
    photo: {src: '/photos/castles/hikone.jpg', alt: '樹木間可見的彥根城天守', author: '先従隗始', license: 'CC0 1.0', licenseUrl: cc0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Hikone_Castle_20221113_02.jpg'},
    sources: [
      {label: '彥根市・彥根城沿革', url: 'https://www.city.hikone.lg.jp/kakuka/kanko_bunka/8/2_2/4588.html'},
      {label: '彥根城世界遺產推進協議會', url: 'https://www.hikonejo-worldheritage.jp/about-hikonejo'},
      {label: '文化廳・彥根城', url: 'https://online.bunka.go.jp/heritages/detail/174632'},
    ],
  },
  {
    id: 'matsue', name: '松江城', reading: 'まつえじょう', prefecture: '島根縣', city: '松江市', coordinates: [35.476202, 133.049723], group: 'keep', type: '國寶・現存天守',
    status: '現存天守於 2015 年指定為國寶；堀尾家、京極家及松平家先後領有。',
    introduction: '松江城是山陰地區代表性平山城。其黑板牆天守、堀與水城景觀保存至今。',
    history: ['堀尾吉晴後見年幼的孫子忠晴，自 1607 年起興建松江城，1611 年完成。', '松平直政入封後，松平家治城約 230 年。1907 年皇太子曾短期住在城內興雲閣，並非住在天守。'],
    figures: [
      {name: '堀尾吉晴・忠晴', role: '築城者・初代城主', kind: 'build', relationship: '吉晴是忠晴的祖父及後見人；吉晴主持築城，城池於 1611 年完成。'},
      {name: '松平直政及松平家歷代藩主', role: '領主・藩主家', kind: 'lord', relationship: '松平家長期以松江為藩政中心；來源確認領主沿革，不把城主身分自動等同個人實住。'},
      {name: '皇太子嘉仁親王（後大正天皇）', role: '皇太子', kind: 'shortStay', relationship: '1907 年短期住在城內的興雲閣；不是居住於天守，也不是幕府將軍。'},
    ],
    photo: {src: '/photos/castles/matsue.jpg', alt: '松江城現存黑色天守', author: '663highland', license: 'CC BY 2.5', licenseUrl: ccBy25, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Matsue_castle01bs4592.jpg'},
    sources: [
      {label: '松江城官方・歷史', url: 'https://www.matsue-castle.jp/highlight/history'},
      {label: '島根縣・松江城', url: 'https://www.pref.shimane.lg.jp/life/bunka/bunkazai/shiseki/shisekidesu/matsuejyou.html'},
      {label: '島根大學博物館・興雲閣資料', url: 'https://museum-database.shimane-u.ac.jp/marugoto/78'},
    ],
  },
  {
    id: 'nijo', name: '二條城', reading: 'にじょうじょう', prefecture: '京都府', city: '京都市', coordinates: [35.0141333, 135.7485333], group: 'historic', type: '古城建築群・天守已失',
    status: '二之丸御殿等建築留存；原天守於 1750 年焚毀，未有重建。',
    introduction: '德川幕府在京都的城郭與將軍上洛宿館。這裡常被誤稱為家康的長期居城；史料支持的是將軍到京都時的住宿與政治儀典用途。',
    history: ['德川家康於 1602 年下令築城，1603 年主要建築完成；後續又由德川家光整備。', '後水尾天皇曾行幸；1867 年德川慶喜在二之丸御殿宣示大政奉還。'],
    figures: [
      {name: '德川家康', role: '江戶幕府將軍・築城者', kind: 'shortStay', relationship: '下令築城並在 1603 年入城；二條城供將軍上洛時短期停留，不是家康的長期居城。'},
      {name: '德川慶喜', role: '江戶幕府第十五代將軍', kind: 'visit', relationship: '1867 年在二之丸御殿宣示大政奉還。'},
      {name: '後水尾天皇', role: '天皇', kind: 'visit', relationship: '曾到二條城行幸；屬到訪儀典。'},
    ],
    photo: {src: '/photos/castles/nijo.jpg', alt: '夜色中的二條城東南隅櫓與城牆', author: 'Alexkom000', license: 'CC BY 4.0', licenseUrl: ccBy4, sourceUrl: 'https://commons.wikimedia.org/wiki/File:2024-10-30_Nijo_Castle,_Southeast_Corner_Watchtower_at_night.jpg'},
    sources: [
      {label: '二條城官方・概要', url: 'https://nijo-jocastle.city.kyoto.lg.jp/introduction/highlights/overview/'},
      {label: '京都市・都市史年表', url: 'https://www2.city.kyoto.lg.jp/html/somu/rekishi/fm/nenpyou/htmlsheet/toshi21.html'},
      {label: 'UNESCO・二條城位置', url: 'https://whc.unesco.org/en/list/688/maps/'},
    ],
  },
  {
    id: 'edo', name: '江戶城', reading: 'えどじょう', prefecture: '東京都', city: '千代田區', coordinates: [35.688464, 139.754587], group: 'ruins', type: '城跡・天守台',
    status: '江戶城跡列為特別史跡；寬永天守於 1657 年燒毀，未再重建。',
    introduction: '今日本丸、天守台與皇居東御苑周邊可見城跡遺構。城址規模遠大於今日天守台位置，地圖點標在東御苑天守台。',
    history: ['傳太田道灌於 1457 年築城；1590 年德川家康入主並以江戶城為居城。', '德川幕府時代歷經多次擴建；1657 年明曆大火後天守未重建，政治中心仍設於江戶城。'],
    figures: [
      {name: '德川家康', role: '江戶幕府初代將軍', kind: 'residence', relationship: '以江戶城為居城，並將其定為幕府政治中心。'},
      {name: '德川秀忠・家光', role: '江戶幕府第二、三代將軍', kind: 'build', relationship: '主持城郭擴建與天守營建；現存天守台不是今日仍有天守的建築。'},
    ],
    photo: {src: '/photos/castles/edo.jpg', alt: '江戶城遺址石垣與護城河', author: 'Balon Greyjoy', license: 'CC0 1.0', licenseUrl: cc0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:20181124_Edo_Castle_Ruins-2.jpg'},
    sources: [
      {label: '文化廳・江戶城跡', url: 'https://kunishitei.bunka.go.jp/heritage/detail/401/723'},
      {label: '宮內廳・皇居東御苑建物與庭園', url: 'https://www.kunaicho.go.jp/visit/higashigyoen/structures-gardens/index.html'},
      {label: '東京都・千代田區文化財', url: 'https://www.syougai.metro.tokyo.lg.jp/bunkazai/week/chiyoda/'},
    ],
  },
  {
    id: 'osaka', name: '大阪城', reading: 'おおさかじょう', prefecture: '大阪府', city: '大阪市', coordinates: [34.686731560485, 135.52583830204], group: 'reconstructed', type: '復興天守・城址',
    status: '今日天守是 1931 年落成的鋼筋混凝土復興建築，不是豐臣時代原物。',
    introduction: '大阪城歷經豐臣、德川兩個不同城郭階段。外觀熟悉的天守是近代復興建築，城下與石垣則保留多時期痕跡。',
    history: ['豐臣秀吉於 1583 年開始築城；豐臣秀賴與淀殿以此為居館。', '德川幕府於 17 世紀重建城郭；天守 1665 年雷擊焚毀，1931 年新天守復興。'],
    figures: [
      {name: '豐臣秀吉', role: '築城者・城主', kind: 'build', relationship: '築城大阪城，但後來常住京都聚樂第與伏見城；不可將築城者直接說成長期居住於大阪城。'},
      {name: '豐臣秀賴與淀殿', role: '豐臣家・城中居住者', kind: 'residence', relationship: '豐臣家末期以大阪城為居館，1615 年大坂夏之陣後結束。'},
    ],
    photo: {src: '/photos/castles/osaka.jpg', alt: '仰望大阪城復興天守', author: 'Syced', license: 'CC0 1.0', licenseUrl: cc0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Osaka_castle_10.jpg'},
    sources: [
      {label: '大阪城天守閣・官方網站', url: 'https://www.osakacastle.net/'},
      {label: '大阪市中央區・大阪城沿革', url: 'https://www.city.osaka.lg.jp/chuo/page/0000636470.html'},
      {label: '文化廳・大阪城跡', url: 'https://online.bunka.go.jp/heritages/detail/191232'},
    ],
  },
  {
    id: 'nagoya', name: '名古屋城', reading: 'なごやじょう', prefecture: '愛知縣', city: '名古屋市', coordinates: [35.185525, 136.899043], group: 'reconstructed', type: '重建天守・復原本丸御殿',
    status: '原天守在 1945 年空襲中燒失，1959 年以鋼筋混凝土重建；本丸御殿於 2018 年完成木造復原。',
    introduction: '德川家康為西日本諸大名牽制而命建名古屋城。現時本丸御殿提供重現近世御殿建築的參觀經驗。',
    history: ['家康於 1610 年命令築城，天守與本丸御殿在 1612–1615 年間陸續完成。', '德川義直以本丸御殿為居所，1620 年遷往二之丸；1634 年德川家光在上洛途中短期住在上洛殿。'],
    figures: [
      {name: '德川家康', role: '幕府將軍・築城下令者', kind: 'build', relationship: '命令築造名古屋城，沒有據此稱他曾在城內居住。'},
      {name: '德川義直', role: '尾張藩初代藩主', kind: 'residence', relationship: '曾以本丸御殿為居所，後遷居二之丸。'},
      {name: '德川家光', role: '幕府第三代將軍', kind: 'shortStay', relationship: '1634 年上洛途中短期住宿上洛殿；不是名古屋城居城。'},
    ],
    photo: {src: '/photos/castles/nagoya.jpg', alt: '名古屋城綠瓦天守近景', author: 'Syced', license: 'CC0 1.0', licenseUrl: cc0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Nagoya_castle_(53895).jpg'},
    sources: [
      {label: '名古屋城官方・概要', url: 'https://www.nagoyajo.city.nagoya.jp/learn/outline/nagoyajo/'},
      {label: '名古屋城繁體中文年表', url: 'https://www.nagoyajo.city.nagoya.jp/tw/history/'},
      {label: '名古屋城官方・本丸御殿', url: 'https://www.nagoyajo.city.nagoya.jp/guide/honmarugoten/'},
    ],
  },
  {
    id: 'kumamoto', name: '熊本城', reading: 'くまもとじょう', prefecture: '熊本縣', city: '熊本市', coordinates: [32.805936, 130.705778], group: 'reconstructed', type: '重建天守・現存櫓與城跡',
    status: '天守於 1877 年燒失，1960 年復興；2016 年地震受損後，天守修復於 2021 年完成，其他工事仍分區進行。',
    introduction: '加藤清正築造的熊本城，以高聳石垣、曲線「武者返」與多座櫓聞名。現存及復原建築須分清年代。',
    history: ['加藤清正約於 1599 年開始興建新城，1607 年完成。', '細川忠利於 1632 年入封；宮本武藏晚年住在今千葉城町一帶，此資料不能證明他住在熊本城內。'],
    figures: [
      {name: '加藤清正', role: '築城者・初代城主', kind: 'build', relationship: '主持築城並領有熊本城；現有資料確認築城與領主關係，未據此推定個人實住。'},
      {name: '細川忠利', role: '熊本藩藩主', kind: 'lord', relationship: '1632 年入封；領主沿革有官方記載，未把藩主身分直接寫作本人居住證據。'},
    ],
    photo: {src: '/photos/castles/kumamoto.jpg', alt: '熊本城石垣與天守', author: '663highland', license: 'CC BY 2.5', licenseUrl: ccBy25, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kumamoto_Castle_02n3200.jpg'},
    sources: [
      {label: '熊本城官方・歷史', url: 'https://castle.kumamoto-guide.jp/history/'},
      {label: '熊本城官方・介紹', url: 'https://castle.kumamoto-guide.jp/about/'},
      {label: '熊本市・熊本城復舊資料', url: 'https://www.city.kumamoto.jp/kiji00319443/5_19443_138023_up_QGYVNCOB.pdf'},
    ],
  },
  {
    id: 'kanazawa', name: '金澤城', reading: 'かなざわじょう', prefecture: '石川縣', city: '金澤市', coordinates: [36.56563, 136.65957], group: 'historic', type: '歷史城郭・多座復原建物',
    status: '前田家歷代居城；1602 年天守焚毀，未重建。石川門、三十間長屋等歷史建築留存。',
    introduction: '金澤城與兼六園相鄰，是加賀藩的政治中心。今日可見歷史建築、石垣及近代復原的橋爪門、菱櫓等。',
    history: ['前田利家於 1583 年入城，前田家其後長期以金澤為居城。', '1602 年天守遭雷擊焚毀，未再興建；利家常因服務豐臣政權離城，不宜寫成全年常住。'],
    figures: [
      {name: '前田利家', role: '加賀藩主・城主', kind: 'lord', relationship: '1583 年入城；常因豐臣政權事務離城。城主身分不代表全年住在城內。'},
      {name: '前田利常', role: '加賀藩第三代藩主', kind: 'build', relationship: '金澤大火後整備城郭，將二之丸作為主要政務區。'},
      {name: '前田家歷代藩主', role: '加賀藩主家', kind: 'residence', relationship: '金澤城為前田家藩政中心與歷代居城；個人停留狀況按各自史料區分。'},
    ],
    photo: {src: '/photos/castles/kanazawa.jpg', alt: '金澤城石川門與白色城牆', author: '先従隗始', license: 'CC0 1.0', licenseUrl: cc0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kanazawa_Castle_20200820_05.jpg'},
    sources: [
      {label: '石川縣城與庭園・金澤城沿革', url: 'https://shiro-niwa.pref.ishikawa.lg.jp/kanazawa-castle/about/history.php'},
      {label: '金澤市・金澤城文化財', url: 'https://www4.city.kanazawa.lg.jp/soshikikarasagasu/bunkazaihogoka/gyomuannai/3/1/1/siteibunkazai/5/5817.html'},
      {label: '石川縣城與庭園・人物資料', url: 'https://shiro-niwa.pref.ishikawa.lg.jp/kanazawa-castle/explore/person.php'},
    ],
  },
  {
    id: 'hiroshima', name: '廣島城', reading: 'ひろしまじょう', prefecture: '廣島縣', city: '廣島市', coordinates: [34.40275, 132.45903], group: 'reconstructed', type: '復興天守・城跡',
    status: '原天守於 1945 年原爆中倒塌，1958 年以鋼筋混凝土復興；天守內部自 2026 年 3 月 22 日起閉館，外觀仍可觀賞。',
    introduction: '廣島城由毛利輝元築造，後成為福島家、淺野家的藩政中心。明治時期曾設置軍事設施與大本營。',
    history: ['毛利輝元於 1589 年築城，1591 年入城；關原之戰後領主更替。', '淺野家自 1619 年起以廣島城為居城約 250 年；1894 年明治天皇與皇后短期停留城內大本營。'],
    figures: [
      {name: '毛利輝元', role: '築城者・城主', kind: 'build', relationship: '主持築城並於 1591 年入城。'},
      {name: '淺野家歷代藩主', role: '廣島藩主家', kind: 'residence', relationship: '自 1619 年起以廣島城為居城約 250 年。'},
      {name: '明治天皇與昭憲皇太后', role: '天皇與皇后', kind: 'shortStay', relationship: '1894 年戰時短期停留城內大本營／御座所，不是大名或幕府將軍居城。'},
    ],
    photo: {src: '/photos/castles/hiroshima.jpg', alt: '從西側眺望廣島城復興天守', author: 'DXR', license: 'CC BY-SA 4.0', licenseUrl: ccBySa4, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Hiroshima_Castle,_West_view_20190417_1.jpg'},
    sources: [
      {label: '廣島市・廣島城沿革', url: 'https://www.city.hiroshima.lg.jp/tourism-culture/history/1003068/1027532/1021401.html'},
      {label: '廣島市・天守閉館公告', url: 'https://www.city.hiroshima.lg.jp/tourism-culture/history/1026883/1026891/1044406.html'},
      {label: '廣島城官方・城內地圖', url: 'https://hiroshimacastle.jp/castle/castle-map/'},
    ],
  },
  {
    id: 'azuchi', name: '安土城跡', reading: 'あづちじょうあと', prefecture: '滋賀縣', city: '近江八幡市', coordinates: [35.1558183, 136.1395424], group: 'ruins', type: '特別史跡・城跡',
    status: '現為城跡，無原天守；可見石垣、天主台與曲輪遺構。',
    introduction: '織田信長的新式城郭與政治中心。安土城天主是日本城郭史的重要里程碑，但不是今日仍立於原址的天守。',
    history: ['信長於 1576 年開築，1579 年天主完成後遷入。', '1582 年本能寺之變後，城內建築遭火災焚毀；其後廢城。'],
    figures: [
      {name: '織田信長', role: '築城者・居城者', kind: 'residence', relationship: '天主完成後遷入安土城居住，這是有史料支持的居城關係。'},
      {name: '德川家康', role: '戰國大名・後來的幕府將軍', kind: 'visit', relationship: '曾到訪安土；到訪不代表曾以安土為居城。'},
    ],
    photo: {src: '/photos/castles/azuchi.jpg', alt: '安土城跡天主台與石列遺構', author: 'Akonnchiroll', license: 'CC BY-SA 4.0', licenseUrl: ccBySa4, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Azuchi_Castle_Ruins.jpg'},
    sources: [
      {label: '滋賀縣・安土城跡', url: 'https://www.pref.shiga.lg.jp/sd00/2591.html'},
      {label: '文化廳・安土城跡', url: 'https://kunishitei.bunka.go.jp/heritage/detail/401/1562'},
      {label: '近江八幡觀光物產協會', url: 'https://www.omi8.com/spot/detail_1217.html'},
    ],
  },
  {
    id: 'shuri', name: '首里城', reading: 'しゅりじょう', prefecture: '沖繩縣', city: '那霸市', coordinates: [26.2171, 127.7194], group: 'royal', type: '琉球王城・復原工程中',
    status: '正殿於 2026 年 11 月 23 日起重新開放參觀；內部參觀需預約，北殿、南殿等周邊建築復原仍持續。',
    introduction: '首里城是琉球王國的王宮與行政、外交、祭祀中心，屬琉球王城，不是日本大名或幕府將軍的居城。',
    history: ['首里城自琉球王國時期作為王城；2000 年列入世界文化遺產。', '2019 年火災燒毀正殿等建物；正殿復原工程已完成並於 2026 年重新開放。'],
    figures: [
      {name: '琉球國王與王族', role: '王城使用者', kind: 'royal', relationship: '首里城作為王宮及王府中心，是琉球王國的王城；不應標作大名或幕府將軍居城。'},
    ],
    photo: {src: '/photos/castles/shuri.jpg', alt: '火災前首里城正殿與朱紅色建築群', author: '663highland', license: 'CC BY 2.5', licenseUrl: ccBy25, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Naha_Shuri_Castle50s3s4500.jpg', note: '火災前歷史影像；最新正殿狀態見首里城公園官方公告。'},
    sources: [
      {label: '首里城公園・現況與開放資訊', url: 'https://oki-park.jp/shurijo/highlights'},
      {label: '首里城公園・首里城介紹', url: 'https://oki-park.jp/shurijo/about/'},
      {label: '內閣府・沖繩歷史文化', url: 'https://www8.cao.go.jp/okinawa/5/52.html'},
      {label: '文化廳・首里城', url: 'https://online.bunka.go.jp/special_content/component/63'},
    ],
  },
  {
    id: 'hirosaki', name: '弘前城', reading: 'ひろさきじょう', prefecture: '青森縣', city: '弘前市', coordinates: [40.60694, 140.46444], group: 'keep', type: '現存天守・重要文化財',
    status: '現存天守因石垣修理正進行曳戻工程，預計 2027 年 3 月返回原天守台，秋季前後固定；天守內部長期休館，工程期間可從外部觀賞。',
    introduction: '弘前城是津輕氏的藩政中心與居城。今日留存天守實為 1810 年建成的三重三階櫓，並非 1611 年初建時的天守。',
    history: ['津輕為信規劃築城，二代藩主津輕信枚接續，弘前城於 1611 年完成。', '現存天守由九代藩主津輕寧親於 1810 年以櫓名義建造；2026 年仍因石垣工程曳回原位。'],
    figures: [
      {name: '津輕為信', role: '津輕氏領主・初代藩主', kind: 'build', relationship: '築城計畫者；在工程動工前去世，並非 1611 年完成築城時的在城者。'},
      {name: '津輕信枚', role: '弘前藩二代藩主', kind: 'build', relationship: '承接築城並於 1611 年完成；築城者身分不單獨證明個人實住。'},
      {name: '津輕寧親', role: '弘前藩九代藩主', kind: 'build', relationship: '1810 年造營今日留存天守；藩主及營建者身分不等同個人居住證據。'},
    ],
    photo: {src: '/photos/tohoku.webp', alt: '春櫻盛開時的弘前城天守與護城河', author: 'Angaurits', license: 'CC0 1.0', licenseUrl: cc0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Hirosaki_castle.jpg', note: '原作拍攝於 2011 年；呈現石垣修理前景象，並非天守目前的曳戻位置。'},
    sources: [
      {label: '弘前市・築城與石垣修理歷史', url: 'https://www.city.hirosaki.aomori.jp/ishigaki/rekishi.html'},
      {label: '弘前市・現存天守文化財資料', url: 'https://www.city.hirosaki.aomori.jp/gaiyou/bunkazai/kuni/kuni9.html'},
      {label: '弘前市・2026 年曳戻工程進度', url: 'https://city.hirosaki.aomori.jp/ishigaki/CastleTowerReturn2026November25.html'},
      {label: '弘前市・天守返回預定', url: 'https://www.city.hirosaki.aomori.jp/ishigaki/HirosakiCastleReturnSchedule.html'},
    ],
  },
  {
    id: 'kochi', name: '高知城', reading: 'こうちじょう', prefecture: '高知縣', city: '高知市', coordinates: [33.5607925, 133.5314891], group: 'keep', type: '現存天守・重要文化財',
    status: '現存天守與本丸御殿等多座建築為重要文化財；高知市稱本丸御殿完整留存者全國僅此一城。',
    introduction: '位於高知市中心大高坂山的平山城。現存天守不是 1601 年新築時的原物，而是 1727 年大火後的江戶時代重建。',
    history: ['山內一豐 1601 年開工築城，1603 年由浦戶城移入新城，1611 年城郭大致完成。', '1727 年大火燒毀天守等建築；高知城官方記載現存天守於 1749 年完成，文化廳資料卡標記 1747 年，兩種年份在此並列。'],
    figures: [
      {name: '山內一豐', role: '土佐初代藩主・築城主持者', kind: 'residence', relationship: '1601 年築城，1603 年由浦戶移入新城；官方資料直接記載實際入城居住。'},
      {name: '長宗我部元親', role: '戰國大名・前身城郭領主', kind: 'predecessor', relationship: '1588 年曾在大高坂山築前身城郭，約 1591 年移至浦戶；與山內時代完成的高知城應分開描述。'},
    ],
    photo: {src: '/photos/castles/kochi.jpg', alt: '高知城天守與石垣、松樹', author: '663highland', license: 'CC BY 2.5', licenseUrl: ccBy25, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kochi_Castle08s3872.jpg'},
    sources: [
      {label: '高知城官方・沿革', url: 'https://kochipark.jp/kochijyo/history/'},
      {label: '高知市・重要文化財建造物高知城', url: 'https://www.city.kochi.kochi.jp/soshiki/90/cas-state-1100500.html'},
      {label: '文化廳・高知城天守文化財資料', url: 'https://online.bunka.go.jp/heritages/detail/187566'},
    ],
  },
];

export const CASTLE_GROUP_LABELS: Readonly<Record<CastleGroup, string>> = {
  keep: '現存天守', reconstructed: '重建／復原建築', historic: '歷史城郭建築', ruins: '城跡・遺構', royal: '王城',
};

export const CASTLE_RELATION_LABELS: Readonly<Record<CastleRelationKind, string>> = {
  build: '築城／營建', lord: '城主／領主', residence: '居城／實際居住', shortStay: '短期住宿', visit: '到訪／視察', royal: '王城／王家居所', predecessor: '前身城郭',
};
