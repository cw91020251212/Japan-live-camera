/** Fixed 100-peak list: YAMAP's Fukada Kyūya selection; height and summit coordinates from Geospatial Information Authority of Japan (2026-03-31). Videos are linked only when a public title or description clearly names one listed mountain. */
export type JapaneseMountain = {
  id: string; name: string; sourceName: string; region: string; prefecture: string;
  heightMeters: number; latitude: number; longitude: number; videoId?: string; videoTitle?: string; additionalVideos?: readonly JapaneseMountainVideo[];
};
export type JapaneseMountainVideo = { videoId: string; videoTitle: string; channelName?: string; channelUrl?: string };
export const JAPAN_100_MOUNTAINS: readonly JapaneseMountain[] = [
  {
    "id": "m001",
    "name": "利尻山",
    "sourceName": "利尻岳",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 1721,
    "latitude": 45.178536,
    "longitude": 141.242036,
    "videoId": "-dYzrb7B43s",
    "videoTitle": "【奇跡の絶景】雨からのスタートに感動の景色！こんな事があるのかと歓喜の利尻山",
    "additionalVideos": [
      {"videoId": "0cKINdSg9vc", "videoTitle": "【北海道たび・利尻山】あなたたちは最後に驚きの事実を知ることに・・・", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m002",
    "name": "羅臼岳",
    "sourceName": "羅臼岳",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 1660,
    "latitude": 44.075917,
    "longitude": 145.122246,
    "videoId": "V9PmmjI0LiA",
    "videoTitle": "【北海道11日間ひとり旅】ヒグマの巣窟にドギマギ突撃！日本百名山87座目！羅臼岳-Day10",
    "additionalVideos": [
      {"videoId": "MSl0ulqRFLA", "videoTitle": "【百名山 羅臼岳~後編~】強風＆霧で山頂を目指す！知床連山の頂で奇跡が…！？", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m003",
    "name": "斜里岳",
    "sourceName": "斜里岳",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 1547,
    "latitude": 43.765743,
    "longitude": 144.717659,
    "videoId": "wckbfbSq75o",
    "videoTitle": "【北海道11日間ひとり旅】最後までやり切りたい！ラスト1座は大の苦手とする渡渉＆沢登りのアドベンチャー！日本百名山88座目！斜里岳-Day11"
  },
  {
    "id": "m004",
    "name": "阿寒岳（雌阿寒岳）",
    "sourceName": "阿寒岳・雌阿寒岳",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 1499,
    "latitude": 43.386318,
    "longitude": 144.008813,
    "videoId": "4zN7DuPc8LQ",
    "videoTitle": "【冬の北海道】こんな景色が見られるなんて！日本じゃないみたいな異世界の絶景！あど名山1座目は雌阿寒岳"
  },
  {
    "id": "m005",
    "name": "大雪山（旭岳）",
    "sourceName": "大雪山・旭岳",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 2291,
    "latitude": 43.663582,
    "longitude": 142.854138,
    "videoId": "2cc9rFZqQ8Q",
    "videoTitle": "【長く険しい道だった】記録的大雪を突破して憧れ続けた景色を遂に見ることができました！北海道大雪山の旭岳",
    "additionalVideos": [
      {"videoId": "MKHv5F_BCh4", "videoTitle": "【北海道2泊3日テント泊山行】道内最高峰の旭岳に登り白雲避難小屋を目指す！〜大雪・トムラウシ縦走①〜", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m006",
    "name": "トムラウシ山",
    "sourceName": "トムラウシ山",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 2141,
    "latitude": 43.527111,
    "longitude": 142.84879,
    "videoId": "uuFwG0HitpI",
    "videoTitle": "【北海道11日間ひとり旅】息をのむ美しさ！お花咲き乱れる日本百名山85座目！トムラウシ山-Day5",
    "additionalVideos": [
      {"videoId": "u_tbrKEaZUA", "videoTitle": "【百名山 in 北海道】２泊３日のテント泊縦走の最終日はトムラウシ山へ！絶景に息を飲むとはこのこと…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m007",
    "name": "十勝岳",
    "sourceName": "十勝岳",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 2077,
    "latitude": 43.417859,
    "longitude": 142.686283
  },
  {
    "id": "m008",
    "name": "幌尻岳",
    "sourceName": "幌尻岳",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 2052,
    "latitude": 42.719435,
    "longitude": 142.682894,
    "videoId": "Z8kzZFBhp7s",
    "videoTitle": "【最難関の百名山】予定変更！覚悟を決めて日帰りチャレンジ！日本百名山99座目！幌尻岳"
  },
  {
    "id": "m009",
    "name": "羊蹄山（後方羊蹄山）",
    "sourceName": "後方羊蹄山",
    "region": "北海道",
    "prefecture": "北海道",
    "heightMeters": 1898,
    "latitude": 42.826659,
    "longitude": 140.811488,
    "videoId": "qY3kNkyry2w",
    "videoTitle": "【リベンジ百名山のハズが】もう帰りたい…メンタルやられてズタボロだった羊蹄山"
  },
  {
    "id": "m010",
    "name": "岩木山",
    "sourceName": "岩木山",
    "region": "東北",
    "prefecture": "青森縣",
    "heightMeters": 1624,
    "latitude": 40.655916,
    "longitude": 140.303075,
    "videoId": "PVsan3tz1Mc",
    "videoTitle": "【日帰り登山】津軽富士！青森遠征2日目岩木山！日本百名山80座目"
  },
  {
    "id": "m011",
    "name": "八甲田山",
    "sourceName": "八甲田山・大岳",
    "region": "東北",
    "prefecture": "青森縣",
    "heightMeters": 1584,
    "latitude": 40.658907,
    "longitude": 140.877249,
    "videoId": "iU8EGaBWBho",
    "videoTitle": "【飴と鞭】豪雪地帯で太刀打ちできず八甲田山を撤退し酸ヶ湯温泉で癒されてきました"
  },
  {
    "id": "m012",
    "name": "八幡平",
    "sourceName": "八幡平・三角点",
    "region": "東北",
    "prefecture": "岩手縣",
    "heightMeters": 1613,
    "latitude": 39.957808,
    "longitude": 140.854094,
    "videoId": "_j84dvAEZY0",
    "videoTitle": "【一か八かの突撃】見たい景色があるんだ！晴れを信じて岩手県の八幡平に行ってきました"
  },
  {
    "id": "m013",
    "name": "岩手山",
    "sourceName": "岩手山・薬師岳、妙高",
    "region": "東北",
    "prefecture": "岩手縣",
    "heightMeters": 2038,
    "latitude": 39.852607,
    "longitude": 141.001018,
    "additionalVideos": [
      {"videoId": "f1uiSQbk4VM", "videoTitle": "【紅葉&登山】10時間の大縦走！岩手山から絶景の山歩きへ！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m014",
    "name": "早池峰",
    "sourceName": "早池峰・早池峰山",
    "region": "東北",
    "prefecture": "岩手縣",
    "heightMeters": 1917,
    "latitude": 39.558445,
    "longitude": 141.488876
  },
  {
    "id": "m015",
    "name": "鳥海山",
    "sourceName": "鳥海山・新山",
    "region": "東北",
    "prefecture": "山形縣",
    "heightMeters": 2236,
    "latitude": 39.099369,
    "longitude": 140.048885,
    "videoId": "0_8gXuFd-Bc",
    "videoTitle": "【この絶景はクセになる】まもなく秋本番を迎える鳥海山に登ってきました",
    "additionalVideos": [
      { "videoId": "3mET8e2FPOU", "videoTitle": "【百名山 鳥海山】山小屋に泊まり1泊2日の登山！稜線歩きと外輪山の迫力に圧倒される✨", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan" }
    ]
  },
  {
    "id": "m016",
    "name": "月山",
    "sourceName": "月山・羽黒山",
    "region": "東北",
    "prefecture": "山形縣",
    "heightMeters": 1984,
    "latitude": 38.549136,
    "longitude": 140.026971,
    "videoId": "pHzjDz0x_Bg",
    "videoTitle": "【3連休の恐ろしさ】800km運転したのに駐車場争奪戦に敗北！だけど諦めなくて良かった日本百名山の月山",
    "additionalVideos": [
      {"videoId": "xy9s03rJ1pY", "videoTitle": "【紅葉真っ盛り!!】霊峰 月山へ！ビギナーでも挑戦できる８合目登山口から登る！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m017",
    "name": "大朝日岳",
    "sourceName": "朝日岳・大朝日",
    "region": "東北",
    "prefecture": "山形縣",
    "heightMeters": 1870,
    "latitude": 38.260533,
    "longitude": 139.922321
  },
  {
    "id": "m018",
    "name": "蔵王山（熊野岳）",
    "sourceName": "蔵王山・熊野岳",
    "region": "東北",
    "prefecture": "山形縣",
    "heightMeters": 1841,
    "latitude": 38.143878,
    "longitude": 140.439741,
    "additionalVideos": [
      {"videoId": "BS6gFy0BWdc", "videoTitle": "【百名山・蔵王】樹氷を見に刈田岳〜熊野岳〜地蔵山を縦走！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m019",
    "name": "飯豊山",
    "sourceName": "飯豊山",
    "region": "東北",
    "prefecture": "福島縣",
    "heightMeters": 2105,
    "latitude": 37.854831,
    "longitude": 139.70711,
    "videoId": "ufpBdRl_HoI",
    "videoTitle": "【1泊2日テント泊】遠いけど行く価値あり！日本百名山の飯豊山！秋の気配を感じてきました",
    "additionalVideos": [
      {"videoId": "56t0VPKbibQ", "videoTitle": "【飯豊山②】2泊3日の縦走!!!紅葉の稜線を歩くも長時間の行動で疲労MAXに…!?飯豊の山はやっぱり深かった…", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m020",
    "name": "吾妻山",
    "sourceName": "吾妻山・西吾妻山",
    "region": "東北",
    "prefecture": "福島縣・山形縣",
    "heightMeters": 2035,
    "latitude": 37.73814,
    "longitude": 140.1408,
    "videoId": "YZARIOXs31M",
    "videoTitle": "【想像を超えていた】こんなに凄いのか！圧巻のスノーモンスターと360度の大展望が広がる日本百名山の西吾妻山"
  },
  {
    "id": "m021",
    "name": "安達太良山",
    "sourceName": "安達太良山・箕ノ輪山",
    "region": "東北",
    "prefecture": "福島縣",
    "heightMeters": 1700,
    "latitude": 37.621123,
    "longitude": 140.287891,
    "videoId": "g-jwdLHOjIY",
    "videoTitle": "【錦秋の大パノラマ】爆裂火口と紅葉を満喫！日本百名山の安達太良山",
    "additionalVideos": [
      {"videoId": "o44_CqZmzkg", "videoTitle": "【雪山登山】安達太良山(1700m）にほんとの空を見に行くもリタイア寸前！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m022",
    "name": "磐梯山",
    "sourceName": "磐梯山・磐梯山",
    "region": "東北",
    "prefecture": "福島縣",
    "heightMeters": 1816,
    "latitude": 37.600975,
    "longitude": 140.072248,
    "videoId": "v_Vx5wgnC3E",
    "videoTitle": "【東北遠征登山】まるで惑星！大迫力の爆裂火口と固有種のバンダイクワガタに会いに♪日本百名山の磐梯山へ"
  },
  {
    "id": "m023",
    "name": "会津駒ヶ岳",
    "sourceName": "会津駒ヶ岳・会津駒ヶ岳",
    "region": "東北",
    "prefecture": "福島縣",
    "heightMeters": 2133,
    "latitude": 37.047574,
    "longitude": 139.353543,
    "videoId": "b_FdjCn44Z0",
    "videoTitle": "【週末百名山攻め登山】草紅葉と池塘の絶景！煌めく紅葉に感動♪日本百名山92座目！会津駒ヶ岳",
    "additionalVideos": [
      {"videoId": "ymQJtFzS_PA", "videoTitle": "【百名山】会津駒ヶ岳を登る！初めての夜行列車✨東武鉄道の尾瀬夜行で楽々アクセス！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m024",
    "name": "那須岳（三本槍岳）",
    "sourceName": "那須岳・三本槍岳",
    "region": "關東",
    "prefecture": "福島縣・栃木縣",
    "heightMeters": 1917,
    "latitude": 37.150142,
    "longitude": 139.961414
  },
  {
    "id": "m025",
    "name": "越後駒ヶ岳",
    "sourceName": "魚沼駒ヶ岳・中ノ岳",
    "region": "中部",
    "prefecture": "新潟縣",
    "heightMeters": 2003,
    "latitude": 37.12362,
    "longitude": 139.075249,
    "videoId": "7x-yqPa25Tc",
    "videoTitle": "【週末百名山攻め登山】秋真っ盛り！滝雲＆紅葉の絶景♪日本百名山91座目！越後駒ヶ岳"
  },
  {
    "id": "m026",
    "name": "平ヶ岳",
    "sourceName": "平ヶ岳",
    "region": "關東",
    "prefecture": "群馬縣・新潟縣",
    "heightMeters": 2141,
    "latitude": 37.002089,
    "longitude": 139.170919,
    "videoId": "7EZJjmmxckQ",
    "videoTitle": "【百名山カウントダウン】距離22km/累積標高1900m/CT12時間！突如現れた絶景に鳥肌が立った日本百名山98座目の平ヶ岳"
  },
  {
    "id": "m027",
    "name": "巻機山",
    "sourceName": "巻機山",
    "region": "關東",
    "prefecture": "群馬縣・新潟縣",
    "heightMeters": 1967,
    "latitude": 36.978551,
    "longitude": 138.964448,
    "videoId": "v7tSemOPUZ8",
    "videoTitle": "【1歩も下らない急登】こんなに大変だったっけ？気持ち良い稜線に出るまでひたすらに登り続ける巻機山"
  },
  {
    "id": "m028",
    "name": "燧ヶ岳",
    "sourceName": "燧ヶ岳",
    "region": "東北",
    "prefecture": "福島縣",
    "heightMeters": 2356,
    "latitude": 36.955102,
    "longitude": 139.285334,
    "videoId": "QiIlCIpYHcw",
    "videoTitle": "【日本縦走133-135日目】尾瀬編《2》東北最高峰の燧ヶ岳！見晴新道を往復して尾瀬小屋に泊まりました",
    "additionalVideos": [
      {"videoId": "ya7uPb055wQ", "videoTitle": "【百名山 燧ヶ岳】１泊２日で尾瀬を縦走⛰御池を出発し見晴へ！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m029",
    "name": "至仏山",
    "sourceName": "至仏山",
    "region": "關東",
    "prefecture": "群馬縣",
    "heightMeters": 2228,
    "latitude": 36.903474,
    "longitude": 139.173248,
    "videoId": "9jd1Ke8bgPQ",
    "videoTitle": "【日本縦走132日目】尾瀬編《1》ここは天国ですか⁉︎お花真っ盛りの至仏山に感動",
    "additionalVideos": [
      {"videoId": "HbjRfbJsRp0", "videoTitle": "【百名山 至仏山】高山植物の最盛期✨歩荷さんに遭遇！！尾瀬で最も古い山に登る！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m030",
    "name": "谷川岳",
    "sourceName": "谷川岳",
    "region": "關東",
    "prefecture": "群馬縣・新潟縣",
    "heightMeters": 1977,
    "latitude": 36.837115,
    "longitude": 138.930157,
    "videoId": "PH6kVF5AWOE",
    "videoTitle": "【日本三大急登】雪山チャレンジ！冬の谷川岳に西黒尾根から登ってきました",
    "additionalVideos": [
      {"videoId": "CJpaVEZC6os", "videoTitle": "【雪山登山】日本三大急登 西黒尾根で谷川岳登頂を目指す!!果たして、山頂にたどり着けるのか…？", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "Wi4L4JvXuYA", "videoTitle": "【谷川岳(1977m)】天神尾根ルートで初心者でも行ける百名山ハイク！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m031",
    "name": "雨飾山",
    "sourceName": "雨飾山",
    "region": "關東",
    "prefecture": "新潟縣・長野縣",
    "heightMeters": 1963,
    "latitude": 36.902021,
    "longitude": 137.96261,
    "additionalVideos": [
      {"videoId": "pUYwpicH1Kw", "videoTitle": "【百名山の雨飾山 -,1963m-】圧巻の紅葉を求めて…！長すぎる急登を上がる…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m032",
    "name": "苗場山",
    "sourceName": "苗場山",
    "region": "關東",
    "prefecture": "新潟縣・長野縣",
    "heightMeters": 2145,
    "latitude": 36.845937,
    "longitude": 138.69032
  },
  {
    "id": "m033",
    "name": "妙高山",
    "sourceName": "妙高山",
    "region": "關東",
    "prefecture": "新潟縣",
    "heightMeters": 2454,
    "latitude": 36.89126,
    "longitude": 138.113457,
    "additionalVideos": [
      {"videoId": "5-X08E8MFrw", "videoTitle": "【火打〜妙高縦走③】急登と鎖・ロープが連発する妙高山！燕温泉を目指して…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m034",
    "name": "火打山",
    "sourceName": "火打山",
    "region": "關東",
    "prefecture": "新潟縣",
    "heightMeters": 2462,
    "latitude": 36.922702,
    "longitude": 138.068122,
    "videoId": "7PnizOnq4ps",
    "videoTitle": "【テント泊登山】晴れを探して新潟まで700km！初秋の日本百名山！火打山",
    "additionalVideos": [
      {"videoId": "M18i_TjixUc", "videoTitle": "【火打〜妙高 縦走②】息を飲むほどのご来光！テント泊でメスティンで米を炊き豚キムチでキメる〜！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m035",
    "name": "高妻山",
    "sourceName": "高妻山",
    "region": "關東",
    "prefecture": "新潟縣・長野縣",
    "heightMeters": 2353,
    "latitude": 36.800046,
    "longitude": 138.051934
  },
  {
    "id": "m036",
    "name": "男体山",
    "sourceName": "男体山",
    "region": "關東",
    "prefecture": "栃木縣",
    "heightMeters": 2486,
    "latitude": 36.764951,
    "longitude": 139.490684,
    "videoId": "q416hiSHEiM",
    "videoTitle": "【GW遠征登山】百名山カウントダウン！やっと行けた！日本百名山94座目の男体山",
    "additionalVideos": [
      { "videoId": "O1BnevEfUWs", "videoTitle": "【百名山の男体山を登る!!】二荒山神社からの急登を登った景色はいかに…？？", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan" }
    ]
  },
  {
    "id": "m037",
    "name": "日光白根山（奥白根山）",
    "sourceName": "奥白根山",
    "region": "關東",
    "prefecture": "群馬縣・栃木縣",
    "heightMeters": 2578,
    "latitude": 36.798602,
    "longitude": 139.375921,
    "additionalVideos": [
      {"videoId": "WdM5pxz7yYw", "videoTitle": "【百名山登山】日光白根山(2578m)の頂きへ！ロープウェイを使って雲の上へ！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m038",
    "name": "皇海山",
    "sourceName": "皇海山",
    "region": "關東",
    "prefecture": "栃木縣・群馬縣",
    "heightMeters": 2144,
    "latitude": 36.689863,
    "longitude": 139.336965,
    "videoId": "AOi6B1XvrB0",
    "videoTitle": "【GW遠征登山】日帰り最難関の百名山⁉︎長く険しいクラシックルートに挑む！日本百名山95座目の皇海山"
  },
  {
    "id": "m039",
    "name": "武尊山",
    "sourceName": "武尊山",
    "region": "關東",
    "prefecture": "群馬縣",
    "heightMeters": 2158,
    "latitude": 36.805189,
    "longitude": 139.132601,
    "additionalVideos": [
      {"videoId": "aG5NvhDb3T0", "videoTitle": "【武尊山 in 群馬】リフトを使ってスタートから森林限界！絶景の稜線歩きを楽しもう〜！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m040",
    "name": "赤城山",
    "sourceName": "赤城山・黒桧山",
    "region": "關東",
    "prefecture": "群馬縣",
    "heightMeters": 1828,
    "latitude": 36.560367,
    "longitude": 139.19327,
    "videoId": "-AGUZM5HVVI",
    "videoTitle": "【初心者オススメ】雪山シーズンインを日本百名山の赤城山でしてきました",
    "additionalVideos": [
      { "videoId": "GaAvbe55VrA", "videoTitle": "百名山の赤城山-1828m-に徳井さんと登る！！ドン曇りからの奇跡の大逆転✨", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan" },
      {"videoId": "7Rxu6QHWpUs", "videoTitle": "【赤城山】雪の黒檜〜駒ヶ岳を縦走してワカサギ釣りもやっちゃいます！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "uzchDv31RVw", "videoTitle": "【赤城山】王道コース黒檜山〜駒ケ岳を縦走！超ハードな登りに…", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m041",
    "name": "草津白根山",
    "sourceName": "草津白根山・本白根山",
    "region": "關東",
    "prefecture": "群馬縣",
    "heightMeters": 2171,
    "latitude": 36.622923,
    "longitude": 138.531722
  },
  {
    "id": "m042",
    "name": "四阿山",
    "sourceName": "四阿山",
    "region": "關東",
    "prefecture": "長野縣・群馬縣",
    "heightMeters": 2354,
    "latitude": 36.541764,
    "longitude": 138.412969
  },
  {
    "id": "m043",
    "name": "浅間山",
    "sourceName": "浅間山",
    "region": "關東",
    "prefecture": "群馬縣・長野縣",
    "heightMeters": 2568,
    "latitude": 36.406526,
    "longitude": 138.522963,
    "videoId": "FJqJWalgvqg",
    "videoTitle": "【冬の名物】ガトーショコラに会いに！日本百名山の浅間山へ"
  },
  {
    "id": "m044",
    "name": "筑波山",
    "sourceName": "筑波山",
    "region": "關東",
    "prefecture": "茨城縣",
    "heightMeters": 877,
    "latitude": 36.225359,
    "longitude": 140.106942,
    "videoId": "Snj6mYG18vw",
    "videoTitle": "【登山】弾丸で筑波山！日本百名山74座目",
    "additionalVideos": [
      {"videoId": "ohffmRjJ87c", "videoTitle": "【山ごはん】筑波山山頂でお湯だけでガパオライス作って食べた！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "pxvw7E8JFyM", "videoTitle": "【筑波山】日本百名山を日帰りハイク！関東の低山を日帰り登山！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "t6O0qY6F-po", "videoTitle": "【コラボ登山】百名山の筑波山をチュートリアル徳井さんと登る！！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m045",
    "name": "白馬岳",
    "sourceName": "白馬岳",
    "region": "中部",
    "prefecture": "富山縣・長野縣",
    "heightMeters": 2932,
    "latitude": 36.75851,
    "longitude": 137.758555
  },
  {
    "id": "m046",
    "name": "五竜岳",
    "sourceName": "五竜岳",
    "region": "中部",
    "prefecture": "富山縣",
    "heightMeters": 2814,
    "latitude": 36.658407,
    "longitude": 137.752691,
    "additionalVideos": [
      {"videoId": "H4RIc3NQBnU", "videoTitle": "【北アルプス縦走】五竜岳から唐松岳へ！一泊二日のテント泊縦走を遠見尾根から…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m047",
    "name": "鹿島槍ヶ岳",
    "sourceName": "鹿島槍岳",
    "region": "中部",
    "prefecture": "富山縣・長野縣",
    "heightMeters": 2889,
    "latitude": 36.624553,
    "longitude": 137.747058,
    "additionalVideos": [
      { "videoId": "J1LIl8P8Si4", "videoTitle": "【鹿島槍ヶ岳・前編】山頂往復16時間⚠️柏原新道で1泊2日！初日は冷池山荘へ…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan" },
      {"videoId": "G9v2JXpqAaU", "videoTitle": "【鹿島槍ヶ岳・後編】南峰を越えて北峰へ…！え？これ登山道なの…？な道が続出⚠️", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m048",
    "name": "剱岳",
    "sourceName": "剣岳",
    "region": "中部",
    "prefecture": "富山縣",
    "heightMeters": 2999,
    "latitude": 36.623248,
    "longitude": 137.616878,
    "videoId": "NGKCDoufQkI",
    "videoTitle": "【試練と憧れ】百名山剱岳の早月尾根日帰りチャレンジ！",
    "additionalVideos": [
      {"videoId": "pY-SAq8GoVQ", "videoTitle": "【剱岳-後編-】残雪期の長次郎谷を登りカニの横ばいを下るバリエーションルートに登ってみた…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m049",
    "name": "立山",
    "sourceName": "立山",
    "region": "中部",
    "prefecture": "富山縣",
    "heightMeters": 3015,
    "latitude": 36.575959,
    "longitude": 137.619808,
    "videoId": "DEIrsoAJf5o",
    "videoTitle": "【テント泊登山】美しすぎる残雪の立山！アルペンルート開通直後の絶景！Day2-雄山編-",
    "additionalVideos": [
      {"videoId": "-2Y4ODzYWx0", "videoTitle": "【残雪期の立山縦走】雄山〜大汝山で北アルプスを一望の稜線歩き！下山後は雪の大谷をバスで通過！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "5VaTlmAGSHc", "videoTitle": "【立山縦走】最高の青空！槍ヶ岳まで見える絶景の縦走ハイク！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m050",
    "name": "薬師岳",
    "sourceName": "薬師岳",
    "region": "中部",
    "prefecture": "富山縣",
    "heightMeters": 2926,
    "latitude": 36.468841,
    "longitude": 137.5448,
    "videoId": "l1H_nSddlII",
    "videoTitle": "【テント泊】立山-薬師岳縦走"
  },
  {
    "id": "m051",
    "name": "黒部五郎岳",
    "sourceName": "黒部五郎岳",
    "region": "中部",
    "prefecture": "富山縣・岐阜縣",
    "heightMeters": 2840,
    "latitude": 36.39255,
    "longitude": 137.539948,
    "additionalVideos": [
      {"videoId": "q6v0o-l0yFI", "videoTitle": "【4泊5日 雲ノ平②】太郎平から黒部五郎岳へ…!! 黒部五郎小舎の快適さに大感動!!", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m052",
    "name": "水晶岳（黒岳）",
    "sourceName": "黒岳・水晶岳",
    "region": "中部",
    "prefecture": "富山縣",
    "heightMeters": 2986,
    "latitude": 36.426363,
    "longitude": 137.602779,
    "videoId": "HNH2zkjCvbM",
    "videoTitle": "【絶景過ぎて進めない】頑張った甲斐あり！最高の天気で夢のような時間だった水晶岳・雲ノ平"
  },
  {
    "id": "m053",
    "name": "鷲羽岳",
    "sourceName": "鷲羽岳",
    "region": "中部",
    "prefecture": "富山縣・長野縣",
    "heightMeters": 2924,
    "latitude": 36.402996,
    "longitude": 137.60525
  },
  {
    "id": "m054",
    "name": "槍ヶ岳",
    "sourceName": "槍ヶ岳",
    "region": "中部",
    "prefecture": "長野縣",
    "heightMeters": 3180,
    "latitude": 36.342024,
    "longitude": 137.647643,
    "videoId": "eXLDoPyAkps",
    "videoTitle": "【槍ヶ岳-大キレット】上高地から東鎌尾根の大展望を歩いて槍ヶ岳へ",
    "additionalVideos": [
      {"videoId": "6WZ-iRQnSUw", "videoTitle": "【槍ヶ岳】東鎌尾根経由で山頂へ！くさり・はしご・絶景！登山の魅力が全て詰まってます！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "6t1DHcHAKtQ", "videoTitle": "【槍ヶ岳 -北鎌尾根-】難関登山ルートに挑戦！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "X9Pzc6HnpLc", "videoTitle": "【北アルプス 表銀座縦走 総集編】燕岳〜大天井岳〜東鎌尾根〜槍ヶ岳を一挙まとめてどうぞ！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m055",
    "name": "奥穂高岳",
    "sourceName": "奥穂高岳",
    "region": "中部",
    "prefecture": "長野縣・岐阜縣",
    "heightMeters": 3190,
    "latitude": 36.289226,
    "longitude": 137.647988
  },
  {
    "id": "m056",
    "name": "常念岳",
    "sourceName": "常念岳",
    "region": "中部",
    "prefecture": "長野縣",
    "heightMeters": 2857,
    "latitude": 36.325524,
    "longitude": 137.727592,
    "videoId": "x1I1RJYqxfc",
    "videoTitle": "【1泊2日テント泊】北アルプス屈指の絶景を見る為に常念岳と蝶ヶ岳に行ってきました",
    "additionalVideos": [
      {"videoId": "l_GbGSCkFHA", "videoTitle": "【北アルプス常念岳】蝶ヶ岳から稜線を縦走！途中で天候が…", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m057",
    "name": "笠ヶ岳",
    "sourceName": "笠ヶ岳",
    "region": "中部",
    "prefecture": "岐阜縣",
    "heightMeters": 2897,
    "latitude": 36.315477,
    "longitude": 137.550401,
    "videoId": "9ujhTdAhJgA",
    "videoTitle": "【再チャレンジ】撃沈だった笠ヶ岳にリベンジ！今度こそ見たい景色を見るんだと意気込んで行ってきました"
  },
  {
    "id": "m058",
    "name": "焼岳",
    "sourceName": "焼岳",
    "region": "中部",
    "prefecture": "長野縣・岐阜縣",
    "heightMeters": 2455,
    "latitude": 36.226864,
    "longitude": 137.587067,
    "videoId": "egCEZ-Ys9eg",
    "videoTitle": "【活火山の大迫力】噴煙を上げる北アルプス唯一の活火山！日本百名山の焼岳"
  },
  {
    "id": "m059",
    "name": "乗鞍岳",
    "sourceName": "乗鞍岳・剣ヶ峰",
    "region": "中部",
    "prefecture": "岐阜縣・長野縣",
    "heightMeters": 3026,
    "latitude": 36.106487,
    "longitude": 137.553634,
    "videoId": "csMeTZ0-2w4",
    "videoTitle": "【日本縦走102-103日目】北アルプス編《2》登らない判断！悪天候で乗鞍岳を諦めました",
    "additionalVideos": [
      {"videoId": "I_N8Do9I018", "videoTitle": "【北アルプス 乗鞍岳】がんばれば日帰りも可能な百名山✨畳平から2時間で山頂へ！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m060",
    "name": "御嶽山",
    "sourceName": "御嶽・剣ヶ峰",
    "region": "中部",
    "prefecture": "長野縣",
    "heightMeters": 3067,
    "latitude": 35.893014,
    "longitude": 137.480439
  },
  {
    "id": "m061",
    "name": "美ヶ原（王ヶ頭）",
    "sourceName": "美ヶ原・茶臼山",
    "region": "中部",
    "prefecture": "長野縣",
    "heightMeters": 2034,
    "latitude": 36.225796,
    "longitude": 138.107445,
    "additionalVideos": [
      {"videoId": "fnsZnV6-G_g", "videoTitle": "【登山×車中泊】日産のNV200バネットをカスタマイズ！美ヶ原でトレッキングして王ヶ頭ホテルでランチ♪", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m062",
    "name": "霧ヶ峰（車山）",
    "sourceName": "霧ヶ峰・車山",
    "region": "中部",
    "prefecture": "長野縣",
    "heightMeters": 1925,
    "latitude": 36.102894,
    "longitude": 138.196669,
    "additionalVideos": [
      {"videoId": "_TpDg_ntn9o", "videoTitle": "【百名山 霧ヶ峰】リフトで最高峰の車山へ！ころぼっくるヒュッテのボルシチで絶景ごはん♪", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m063",
    "name": "蓼科山",
    "sourceName": "蓼科山",
    "region": "中部",
    "prefecture": "長野縣",
    "heightMeters": 2531,
    "latitude": 36.103729,
    "longitude": 138.295071,
    "additionalVideos": [
      {"videoId": "Udto-z5KgF4", "videoTitle": "【八ヶ岳で年越し(前編)】雪山入門の蓼科山のはずが…！山頂で吹雪に遭遇…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m064",
    "name": "八ヶ岳（赤岳）",
    "sourceName": "八ヶ岳・赤岳",
    "region": "中部",
    "prefecture": "長野縣・山梨縣",
    "heightMeters": 2899,
    "latitude": 35.970797,
    "longitude": 138.370067,
    "videoId": "8h30lVPzjcg",
    "videoTitle": "【日本縦走120-121日目】八ヶ岳編《1》やらかした！小屋の予約を間違えてどうなる事かと思いました",
    "additionalVideos": [
      {"videoId": "C_VREOI_L9I", "videoTitle": "【赤岳 2899m】八ヶ岳最高峰の赤岳へ！雲海と日本アルプスの絶景！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "N0IYlrLBGp8", "videoTitle": "【難易度やばすぎ…！】残雪期の赤岳主稜はほぼアイスクライミング？！その後のビールがうまいっ！🍻", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "zR9fH1HEQX0", "videoTitle": "【雪山登山】八ヶ岳最高峰の赤岳(2899m)へ!!文三郎尾根を登り地蔵尾根で下る周回ルートを歩く！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m065",
    "name": "両神山",
    "sourceName": "両神山",
    "region": "關東",
    "prefecture": "埼玉縣",
    "heightMeters": 1723,
    "latitude": 36.0234,
    "longitude": 138.841317,
    "videoId": "L6lsJmAjiYI",
    "videoTitle": "【日帰り登山】黄葉とカモシカ！日本百名山76座目！両神山"
  },
  {
    "id": "m066",
    "name": "雲取山",
    "sourceName": "雲取山",
    "region": "關東",
    "prefecture": "埼玉縣・東京都",
    "heightMeters": 2017,
    "latitude": 35.855508,
    "longitude": 138.943913,
    "videoId": "paAv5FAyI0Y",
    "videoTitle": "【めちゃしんどい】コースタイム12時間！日帰りで三峯神社から雲取山に登って体力トレーニングをしてきました",
    "additionalVideos": [
      {"videoId": "z9Zt_WN0MFw", "videoTitle": "【雲取山 2,017m】15kgのザックを背負ってテント泊！夜は極寒の-8℃！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m067",
    "name": "甲武信ヶ岳",
    "sourceName": "甲武信岳",
    "region": "中部",
    "prefecture": "埼玉縣・山梨縣・長野縣",
    "heightMeters": 2475,
    "latitude": 35.909115,
    "longitude": 138.728908,
    "videoId": "hr88-gbhvig",
    "videoTitle": "【日帰り登山】富士山ドーンで景色抜群！日本百名山75座目！甲武信ヶ岳",
    "additionalVideos": [
      {"videoId": "f6fStfyFpSo", "videoTitle": "【百名山の甲武信ヶ岳】信濃川の源流を探す旅！険しい道のりの先には大パノラマが…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m068",
    "name": "金峰山",
    "sourceName": "金峰山",
    "region": "中部",
    "prefecture": "山梨縣・長野縣",
    "heightMeters": 2599,
    "latitude": 35.871661,
    "longitude": 138.62553,
    "videoId": "48LxGA0WuRA",
    "videoTitle": "【油断大敵】決して楽じゃない金峰山！凍った登山道もツルツルで危なかったです",
    "additionalVideos": [
      {"videoId": "2EFz2QvcKEs", "videoTitle": "【1泊2日 山小屋泊で金峰山】金峰山小屋を貸し切ってみた！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "V6xGFByWXrQ", "videoTitle": "【金峰山-2599m-】なんとか日帰りできる百名山⛰雲の中の稜線歩き！こんな日もあります…😅", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m069",
    "name": "瑞牆山",
    "sourceName": "瑞牆山",
    "region": "中部",
    "prefecture": "山梨縣",
    "heightMeters": 2230,
    "latitude": 35.893455,
    "longitude": 138.592088,
    "videoId": "RZ1ACBd7AM8",
    "videoTitle": "【テント泊登山】秋の楽ちん軽量テント泊！富士見平と瑞牆山",
    "additionalVideos": [
      {"videoId": "dCZxkm_MlYQ", "videoTitle": "【1泊2日テント泊🏕️瑞牆山】初心者でもチャレンジしやすい定番ルート！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "iEkcK-m_u0E", "videoTitle": "【瑞牆山】山頂から富士山・南アルプス・八ヶ岳を一望🌟日帰りで登れる日本百名山！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m070",
    "name": "大菩薩嶺",
    "sourceName": "大菩薩岳",
    "region": "中部",
    "prefecture": "山梨縣",
    "heightMeters": 2057,
    "latitude": 35.748762,
    "longitude": 138.845506,
    "additionalVideos": [
      {"videoId": "MreEc-8oSWw", "videoTitle": "【百名山 日帰りハイク】大菩薩嶺(2057m)で富士山・アルプスを一望…！？", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "vSwbcLS8IVE", "videoTitle": "【大菩薩嶺】徳井さんと山ごはんを作って山頂で食べるの巻！日帰りできる百名山♪", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m071",
    "name": "丹沢山",
    "sourceName": "丹沢山・蛭ヶ岳",
    "region": "關東",
    "prefecture": "神奈川縣",
    "heightMeters": 1567,
    "latitude": 35.474293,
    "longitude": 139.16268,
    "additionalVideos": [
      {"videoId": "OoI9A_0YPAw", "videoTitle": "【丹沢縦走③】丹沢山〜塔ノ岳〜鍋割山を縦走してご褒美に鍋割の名物を食べるの巻！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "r_nnvztcaYc", "videoTitle": "【丹沢縦走①】百名山の丹沢山へ…！表尾根を登ってみたらアップダウンが辛すぎた…！！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m072",
    "name": "富士山",
    "sourceName": "富士山",
    "region": "中部",
    "prefecture": "山梨縣・靜岡縣",
    "heightMeters": 3776,
    "latitude": 35.360738,
    "longitude": 138.727373,
    "videoId": "wlvH7Y_-ETU",
    "videoTitle": "日本百名山完登：以富士山作為最後一座（2023）",
    "additionalVideos": [
      {"videoId": "NoXqYQ2EVMk", "videoTitle": "【冬期の富士山】爆風！急斜面！迫るタイムリミット！かほは富士の頂に立つことができるのか…？", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "P0-rTYn4wjw", "videoTitle": "【富士山③】吉田ルートで日本最高峰の富士山に登る!!ルート解説やポイント紹介📝", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m073",
    "name": "天城山（万三郎岳）",
    "sourceName": "天城山",
    "region": "中部",
    "prefecture": "靜岡縣",
    "heightMeters": 1405,
    "latitude": 34.862844,
    "longitude": 139.001803,
    "videoId": "YywpJViMiUs",
    "videoTitle": "【風吹き荒ぶ天城山】てんくらC予報！風ビュービューで寒かった天城山",
    "additionalVideos": [
      {"videoId": "B3FSwxCxmJ0", "videoTitle": "【日帰り登山 in伊豆】百名山の天城山でシャクナゲのトンネルを堪能🌸バスでアクセスも楽々🚌", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m074",
    "name": "木曽駒ヶ岳",
    "sourceName": "木曽駒ヶ岳",
    "region": "中部",
    "prefecture": "長野縣",
    "heightMeters": 2956,
    "latitude": 35.78955,
    "longitude": 137.804574,
    "videoId": "k73yU9UhXAU",
    "videoTitle": "【日本縦走111日目】中央アルプス編《3》キツかった！だけど最高だった木曽駒ヶ岳-空木岳縦走-後編",
    "additionalVideos": [
      {"videoId": "Rm25vaI-cp4", "videoTitle": "【木曽駒ヶ岳 登山】ロープウエイを使って中央アルプス最高峰を目指す！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "gavSNhY7xoc", "videoTitle": "【中央アルプス 木曽駒ヶ岳】チュートリアルの徳井さんと登ってみた！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m075",
    "name": "空木岳",
    "sourceName": "空木岳",
    "region": "中部",
    "prefecture": "長野縣",
    "heightMeters": 2864,
    "latitude": 35.718979,
    "longitude": 137.817092,
    "additionalVideos": [
      {"videoId": "EF-MRa6K3Dw", "videoTitle": "【中央アルプス縦走】百名山の空木岳にロープウェイ無しで登る！檜尾尾根は想像以上にハードだった…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m076",
    "name": "恵那山",
    "sourceName": "恵那山",
    "region": "中部",
    "prefecture": "長野縣・岐阜縣",
    "heightMeters": 2191,
    "latitude": 35.443044,
    "longitude": 137.597891,
    "videoId": "L4BpV3mNzMg",
    "videoTitle": "【地味な百名山とは言わせない】オススメの時期と登山道見つけた！日本百名山の恵那山",
    "additionalVideos": [
      {"videoId": "EN-weKtaePE", "videoTitle": "【百名山 恵那山】展望バツグンの神坂ルートはアップダウンの連続で心が折れそう！？", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m077",
    "name": "甲斐駒ヶ岳",
    "sourceName": "甲斐駒ヶ岳",
    "region": "中部",
    "prefecture": "山梨縣・長野縣",
    "heightMeters": 2967,
    "latitude": 35.758009,
    "longitude": 138.236688,
    "videoId": "3ZHshczV-YA",
    "videoTitle": "【日本縦走116-117日目】南アルプス編《2》諦めなくて良かった！まさかこんな景色が見られるとは思っていなかった甲斐駒ヶ岳",
    "additionalVideos": [
      { "videoId": "38Ktn3ZwMMU", "videoTitle": "【日本三大急登の黒戸尾根】百名山の甲斐駒ヶ岳を花谷ガイドと一緒に登ってみた！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan" },
      {"videoId": "N3KOFdCV-co", "videoTitle": "【甲斐駒ヶ岳 登頂!!】黒戸尾根を登って山頂へ⛰岩の道を登った後の景色が最高すぎた！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"},
      {"videoId": "dirK6RjXSOc", "videoTitle": "【年越し】黒戸尾根を登る甲斐駒ヶ岳！七丈小屋に泊まり初日の出を目指す！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m078",
    "name": "仙丈ヶ岳",
    "sourceName": "仙丈岳",
    "region": "中部",
    "prefecture": "山梨縣・長野縣",
    "heightMeters": 3033,
    "latitude": 35.720069,
    "longitude": 138.183581,
    "additionalVideos": [
      {"videoId": "bhaJ6PXdDyM", "videoTitle": "【百名山 仙丈ヶ岳】北沢峠から周回する絶景ルートで南アルプスの女王の頂へ…！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m079",
    "name": "鳳凰山（観音岳）",
    "sourceName": "鳳凰山・観音岳",
    "region": "中部",
    "prefecture": "山梨縣",
    "heightMeters": 2841,
    "latitude": 35.70173,
    "longitude": 138.304594,
    "videoId": "U0dE18bSW5U",
    "videoTitle": "【雪山テント泊登山】頑張って良かった！最強寒波の中晴れを探して南アルプス鳳凰山へ-後編",
    "additionalVideos": [
      {"videoId": "18GNvcu59yg", "videoTitle": "【鳳凰三山】１泊２日のテント泊縦走！富士山に白峰三山の絶景がキレイすぎた！！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m080",
    "name": "北岳",
    "sourceName": "北岳",
    "region": "中部",
    "prefecture": "山梨縣",
    "heightMeters": 3193,
    "latitude": 35.674314,
    "longitude": 138.238828,
    "videoId": "JIvjDSE84sk",
    "videoTitle": "【南アルプス】諦めかけたけど逆転満塁ホームラン！日本第２位からの眺めは凄かった！1泊2日テント泊で行く北岳",
    "additionalVideos": [
      {"videoId": "u1T9nDJxdhw", "videoTitle": "【北岳~間ノ岳 縦走】登山女子がソロで南アルプスを縦走したら最高すぎた！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m081",
    "name": "間ノ岳",
    "sourceName": "間ノ岳",
    "region": "中部",
    "prefecture": "山梨縣・靜岡縣",
    "heightMeters": 3190,
    "latitude": 35.646012,
    "longitude": 138.228324,
    "additionalVideos": [
      {"videoId": "u1T9nDJxdhw", "videoTitle": "【北岳~間ノ岳 縦走】登山女子がソロで南アルプスを縦走したら最高すぎた！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m082",
    "name": "塩見岳",
    "sourceName": "塩見岳",
    "region": "中部",
    "prefecture": "長野縣・靜岡縣",
    "heightMeters": 3052,
    "latitude": 35.573139,
    "longitude": 138.183636,
    "videoId": "0CJZ9wZFk8k",
    "videoTitle": "【小屋泊登山】漆黒の鉄兜！日本百名山73座目塩見岳"
  },
  {
    "id": "m083",
    "name": "荒川岳（悪沢岳）",
    "sourceName": "悪沢岳",
    "region": "中部",
    "prefecture": "靜岡縣",
    "heightMeters": 3141,
    "latitude": 35.500735,
    "longitude": 138.182477,
    "videoId": "w0WBWzPtoRA",
    "videoTitle": "【3泊4日南アルプス縦走】百名山カウントダウン！予約争奪戦に勝利！日本百名山96座目の悪沢岳にチャレンジ",
    "additionalVideos": [
      {"videoId": "IvRlnuG9pt4", "videoTitle": "【荒川岳・赤石岳②】百名山の荒川岳へ！南アルプス最大級のお花畑＆◯◯に遭遇！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m084",
    "name": "赤石岳",
    "sourceName": "赤石岳",
    "region": "中部",
    "prefecture": "長野縣・靜岡縣",
    "heightMeters": 3121,
    "latitude": 35.461206,
    "longitude": 138.15736,
    "videoId": "ylq8FgcnHSQ",
    "videoTitle": "【3泊4日南アルプス縦走】心折れるほどの恐ろしくアップダウン！日本百名山97座目の赤石岳",
    "additionalVideos": [
      {"videoId": "40skMHYA1KA", "videoTitle": "【荒川岳・赤石岳③】百名山の赤石岳登頂！富士山を眺める絶景の稜線歩きが最高すぎた！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m085",
    "name": "聖岳",
    "sourceName": "聖岳",
    "region": "中部",
    "prefecture": "長野縣・靜岡縣",
    "heightMeters": 3013,
    "latitude": 35.42254,
    "longitude": 138.139629,
    "videoId": "vnnla0IvY_s",
    "videoTitle": "【3泊4日南アルプス縦走】もう無理！体力の限界！気力で登りきったリベンジ百名山の聖岳"
  },
  {
    "id": "m086",
    "name": "光岳",
    "sourceName": "光岳",
    "region": "中部",
    "prefecture": "靜岡縣・長野縣",
    "heightMeters": 2592,
    "latitude": 35.338176,
    "longitude": 138.083779,
    "videoId": "GUKpzv8xoJ8",
    "videoTitle": "【5泊6日南アルプス縦走】台風直撃を乗り切って遂にカウントダウン！日本百名山90座目！光岳"
  },
  {
    "id": "m087",
    "name": "白山（御前峰）",
    "sourceName": "白山・御前峰",
    "region": "中部",
    "prefecture": "石川縣・岐阜縣",
    "heightMeters": 2702,
    "latitude": 36.155063,
    "longitude": 136.771449,
    "videoId": "LJz96JhKc9c",
    "videoTitle": "【期間限定の景色】雪解けの池と咲き始めたお花たち！今だからこその景色を見に白山へ"
  },
  {
    "id": "m088",
    "name": "荒島岳",
    "sourceName": "荒島岳",
    "region": "中部",
    "prefecture": "福井縣",
    "heightMeters": 1523,
    "latitude": 35.934289,
    "longitude": 136.601273,
    "videoId": "ITwXnDR8im8",
    "videoTitle": "【日帰り登山】白銀の世界！厳冬期に毎年登りたくなる山！日本百名山の荒島岳へ"
  },
  {
    "id": "m089",
    "name": "伊吹山",
    "sourceName": "伊吹山",
    "region": "關西",
    "prefecture": "滋賀縣",
    "heightMeters": 1377,
    "latitude": 35.417836,
    "longitude": 136.406346,
    "videoId": "9oeKP2NJv_M",
    "videoTitle": "【残暑厳しい低山】ドライブウェイでお手軽ハイキング！暑くても山に行きたい時の伊吹山",
    "additionalVideos": [
      {"videoId": "ucMLduKL-yE", "videoTitle": "【百名山】琵琶湖を見下ろす春の伊吹山！想像以上にハードでした！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m090",
    "name": "大台ヶ原（日出ヶ岳）",
    "sourceName": "大台ヶ原山",
    "region": "關西",
    "prefecture": "奈良縣・三重縣",
    "heightMeters": 1695,
    "latitude": 34.185227,
    "longitude": 136.109199,
    "videoId": "CVKTDkNa0_Y",
    "videoTitle": "【日帰り登山】世界有数の降水量の日本百名山！大台ヶ原！ど定番ルートを歩く",
    "additionalVideos": [
      {"videoId": "DKq_Q-9pzoA", "videoTitle": "【関西の百名山・大台ヶ原を登る】大迫力の雲海＆天空の木道の絶景ハイク！！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m091",
    "name": "大峰山（八経ヶ岳）",
    "sourceName": "大峰山・八経ヶ岳",
    "region": "關西",
    "prefecture": "奈良縣",
    "heightMeters": 1915,
    "latitude": 34.173586,
    "longitude": 135.90755,
    "videoId": "ZhzH_MGLt2I",
    "videoTitle": "【登山】天然記念物！オオヤマレンゲに会いに日本百名山の八経ヶ岳へ",
    "additionalVideos": [
      { "videoId": "NH4fIOUqqbY", "videoTitle": "【大峰山・八経ヶ岳】弥山小屋に泊まって１泊２日で百名山を登る！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan" }
    ]
  },
  {
    "id": "m092",
    "name": "大山（剣ヶ峰）",
    "sourceName": "大山・称山",
    "region": "中國・四國",
    "prefecture": "鳥取縣",
    "heightMeters": 1729,
    "latitude": 35.371204,
    "longitude": 133.546356,
    "videoId": "kzVbGyT30d4",
    "videoTitle": "【夕日を見に行こう】こんな大山見た事ない！過去イチで最高の夕日に染まる大山"
  },
  {
    "id": "m093",
    "name": "剣山",
    "sourceName": "剣山",
    "region": "中國・四國",
    "prefecture": "德島縣",
    "heightMeters": 1955,
    "latitude": 33.853576,
    "longitude": 134.094281,
    "videoId": "u8NaTl84024",
    "videoTitle": "【日本縦走62-63日目】四国編《9》報われた！この景色を見るために頑張って歩いてきて良かったと心底思いました。三嶺-剣山縦走"
  },
  {
    "id": "m094",
    "name": "石鎚山（天狗岳）",
    "sourceName": "石鎚山・天狗岳",
    "region": "中國・四國",
    "prefecture": "愛媛縣",
    "heightMeters": 1982,
    "latitude": 33.76777,
    "longitude": 133.115086,
    "videoId": "ZaIw3BZoVCA",
    "videoTitle": "【日本縦走51-52日目】四国編《3》GWにまさかの吹雪！晴れを信じて悪天候の中石鎚山に登りました"
  },
  {
    "id": "m095",
    "name": "九重山（久住山）",
    "sourceName": "九重山・中岳",
    "region": "九州",
    "prefecture": "大分縣",
    "heightMeters": 1791,
    "latitude": 33.085955,
    "longitude": 131.249001,
    "videoId": "FIFzQ5-tc30",
    "videoTitle": "【日本縦走22-24日目】九州編《13》ご褒美があるから頑張れる！くじゅう連山の山々と人の優しさに幸せと有り難さを噛み締めた日"
  },
  {
    "id": "m096",
    "name": "祖母山",
    "sourceName": "祖母山",
    "region": "九州",
    "prefecture": "大分縣・宮崎縣",
    "heightMeters": 1756,
    "latitude": 32.828131,
    "longitude": 131.347045,
    "additionalVideos": [
      {"videoId": "1kd_cYgqUDM", "videoTitle": "【九州②】祖母山-1756m-を日帰り登山！日本の原風景が残る高千穂町の散策も！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m097",
    "name": "阿蘇山（高岳）",
    "sourceName": "阿蘇山・高岳",
    "region": "九州",
    "prefecture": "熊本縣",
    "heightMeters": 1592,
    "latitude": 32.884318,
    "longitude": 131.103918,
    "videoId": "PiWI1qzGpzM",
    "videoTitle": "【日本縦走17-19日目】九州編《11》歓喜！私の判断は間違ってなかった！感動の阿蘇山",
    "additionalVideos": [
      { "videoId": "vbtOyCejmMQ", "videoTitle": "【百名山⛰️阿蘇山】噴煙が上がる活きる火山！最高峰の高岳へ！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan" }
    ]
  },
  {
    "id": "m098",
    "name": "霧島山（韓国岳）",
    "sourceName": "霧島山・韓国岳",
    "region": "九州",
    "prefecture": "宮崎縣・鹿兒島縣",
    "heightMeters": 1700,
    "latitude": 31.93417,
    "longitude": 130.861577,
    "videoId": "I8vQ_9l6YBk",
    "videoTitle": "【日本縦走10日目】九州編《7》ただ山にいるだけで満たされた日！韓国岳",
    "additionalVideos": [
      {"videoId": "ONV7cJ3gCNY", "videoTitle": "【百名山の霧島山】最高峰の韓国岳(1,700m)登山！えびの原高原から大浪池を縦走！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m099",
    "name": "開聞岳",
    "sourceName": "開聞岳",
    "region": "九州",
    "prefecture": "鹿兒島縣",
    "heightMeters": 924,
    "latitude": 31.179926,
    "longitude": 130.528406,
    "videoId": "_bkyqm7ZeDs",
    "videoTitle": "【日本縦走2日目】九州編《2》１座目は開聞岳！海に飛び出した独立峰の山頂は絶景が広がっていた",
    "additionalVideos": [
      {"videoId": "9qItETp-TfA", "videoTitle": "【百名山・開聞岳-924m-】海抜ほぼ０mから海に近すぎる山の頂へ…！桜島を見渡す山頂からの絶景が素晴らしかった！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  },
  {
    "id": "m100",
    "name": "宮之浦岳",
    "sourceName": "宮ノ浦岳",
    "region": "九州",
    "prefecture": "鹿兒島縣",
    "heightMeters": 1936,
    "latitude": 30.335951,
    "longitude": 130.504287,
    "videoId": "xX3puTDYffU",
    "videoTitle": "【低体温の危機】雨・風・寒さに震えながら歩き続けた2泊3日テント泊縦走！宮之浦岳・縄文杉・白谷雲水峡",
    "additionalVideos": [
      {"videoId": "OPU5d6-uXAI", "videoTitle": "【屋久島③】１泊２日のテント泊縦走！ついに宮之浦岳の山頂に到達…！絶景、シャクナゲ、ヤクシカなど見所満載！", "channelName": "かほの登山日記", "channelUrl": "https://www.youtube.com/@kaho_tozan"}
    ]
  }
] as const;
