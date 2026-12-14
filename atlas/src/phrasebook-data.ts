export type Phrase = {
  id: string;
  ja: string;
  kana: string;
  romaji: string;
  zh: string;
};

export type Scene = {
  id: string;
  title: string;
  phrases: Phrase[];
};

const phrase = (id: string, ja: string, kana: string, romaji: string, zh: string): Phrase => ({id, ja, kana, romaji, zh});

export const SCENES: Scene[] = [
  {
    id: 'basics', title: '基本禮貌與溝通', phrases: [
      phrase('sumimasen', 'すみません。', 'すみません。', 'sumimasen', '不好意思／打擾一下。'),
      phrase('arigatou', 'ありがとうございます。', 'ありがとうございます。', 'arigatou gozaimasu', '非常感謝。'),
      phrase('onegaishimasu', 'お願いします。', 'おねがいします。', 'onegaishimasu', '麻煩你／拜託了。'),
      phrase('hai', 'はい。', 'はい。', 'hai', '是／好的。'),
      phrase('iie', 'いいえ。', 'いいえ。', 'iie', '不是／不用。'),
      phrase('wakarimashita', 'わかりました。', 'わかりました。', 'wakarimashita', '我明白了。'),
      phrase('mouichido', 'もう一度お願いします。', 'もういちどおねがいします。', 'mou ichido onegaishimasu', '請再說一次。'),
      phrase('yukkuri', 'ゆっくり話してください。', 'ゆっくりはなしてください。', 'yukkuri hanashite kudasai', '請說慢一點。'),
      phrase('nihongo-amari', '日本語があまり話せません。', 'にほんごがあまりはなせません。', 'nihongo ga amari hanasemasen', '我不太會說日語。'),
      phrase('nan-desu-ka', 'これは何ですか。', 'これはなんですか。', 'kore wa nan desu ka', '這是甚麼？'),
    ],
  },
  {
    id: 'airport', title: '機場與入境', phrases: [
      phrase('checkin-counter', 'チェックインカウンターはどこですか。', 'チェックインカウンターはどこですか。', 'chekkuin kauntaa wa doko desu ka', '登機報到櫃位在哪裡？'),
      phrase('boarding-gate', '搭乗口はどこですか。', 'とうじょうぐちはどこですか。', 'toujouguchi wa doko desu ka', '登機閘口在哪裡？'),
      phrase('duty-free-counter', '免税カウンターはどこですか。', 'めんぜいカウンターはどこですか。', 'menzei kauntaa wa doko desu ka', '免稅櫃檯在哪裡？'),
      phrase('directions-to-duty-free-counter', '免税カウンターへはどう行けばいいですか。', 'めんぜいカウンターへはどういけばいいですか。', 'menzei kauntaa e wa dou ikeba ii desu ka', '請問免稅櫃檯怎麼走？'),
      phrase('check-baggage', 'この荷物を預けたいです。', 'このにもつをあずけたいです。', 'kono nimotsu o azuketai desu', '我想托運這件行李。'),
      phrase('transfer', '乗り継ぎがあります。', 'のりつぎがあります。', 'noritsugi ga arimasu', '我需要轉機。'),
      phrase('immigration', '入国審査はどこですか。', 'にゅうこくしんさはどこですか。', 'nyuukoku shinsa wa doko desu ka', '入境審查在哪裡？'),
      phrase('missing-baggage', '荷物が見つかりません。', 'にもつがみつかりません。', 'nimotsu ga mitsukarimasen', '我找不到行李。'),
      phrase('arrival-lobby', '到着ロビーはどこですか。', 'とうちゃくロビーはどこですか。', 'touchaku robii wa doko desu ka', '抵達大堂在哪裡？'),
      phrase('airport-bus', '空港バス乗り場はどこですか。', 'くうこうバスのりばはどこですか。', 'kuukou basu noriba wa doko desu ka', '機場巴士乘車處在哪裡？'),
    ],
  },
  {
    id: 'train', title: '車站與電車', phrases: [
      phrase('ticket-office', '切符売り場はどこですか。', 'きっぷうりばはどこですか。', 'kippu uriba wa doko desu ka', '售票處在哪裡？'),
      phrase('train-shinjuku', 'この電車は新宿に行きますか。', 'このでんしゃはしんじゅくにいきますか。', 'kono densha wa Shinjuku ni ikimasu ka', '這班電車會到新宿嗎？'),
      phrase('platform-number', '何番線ですか。', 'なんばんせんですか。', 'nanbansen desu ka', '是幾號月台？'),
      phrase('need-transfer', '乗り換えは必要ですか。', 'のりかえはひつようですか。', 'norikae wa hitsuyou desu ka', '需要轉車嗎？'),
      phrase('get-off-next', '次の駅で降ります。', 'つぎのえきでおります。', 'tsugi no eki de orimasu', '我在下一站下車。'),
      phrase('stop-at-tokyo', 'この電車は東京駅に止まりますか。', 'このでんしゃはとうきょうえきにとまりますか。', 'kono densha wa Tokyo eki ni tomarimasu ka', '這班電車會停東京站嗎？'),
      phrase('timetable', '時刻表を見せてください。', 'じこくひょうをみせてください。', 'jikokuhyou o misete kudasai', '請給我看時刻表。'),
      phrase('last-train', '終電は何時ですか。', 'しゅうでんはなんじですか。', 'shuuden wa nanji desu ka', '尾班車是幾點？'),
    ],
  },
  {
    id: 'hotel', title: '酒店住宿', phrases: [
      phrase('reservation', '予約しています。', 'よやくしています。', 'yoyaku shite imasu', '我有預約。'),
      phrase('checkin', 'チェックインをお願いします。', 'チェックインをおねがいします。', 'chekkuin o onegaishimasu', '我想辦理入住。'),
      phrase('breakfast-time', '朝食は何時からですか。', 'ちょうしょくはなんじからですか。', 'choushoku wa nanji kara desu ka', '早餐由幾點開始？'),
      phrase('wifi-password', 'Wi-Fiのパスワードを教えてください。', 'ワイファイのパスワードをおしえてください。', 'waifai no pasuwaado o oshiete kudasai', '請告訴我 Wi-Fi 密碼。'),
      phrase('luggage-storage', '荷物を預かってもらえますか。', 'にもつをあずかってもらえますか。', 'nimotsu o azukatte moraemasu ka', '可以替我寄存行李嗎？'),
      phrase('no-towel', '部屋にタオルがありません。', 'へやにタオルがありません。', 'heya ni taoru ga arimasen', '房間裡沒有毛巾。'),
      phrase('checkout-time', 'チェックアウトは何時ですか。', 'チェックアウトはなんじですか。', 'chekkuauto wa nanji desu ka', '退房時間是幾點？'),
      phrase('one-more-night', 'もう一泊できますか。', 'もういっぱくできますか。', 'mou ippaku dekimasu ka', '可以再住一晚嗎？'),
    ],
  },
  {
    id: 'restaurant', title: '餐廳點餐', phrases: [
      phrase('party-two', '二人です。', 'ふたりです。', 'futari desu', '我們有兩位。'),
      phrase('menu', 'メニューをください。', 'メニューをください。', 'menyuu o kudasai', '請給我菜單。'),
      phrase('recommendation', 'おすすめは何ですか。', 'おすすめはなんですか。', 'osusume wa nan desu ka', '有甚麼推薦？'),
      phrase('order-this', 'これをお願いします。', 'これをおねがいします。', 'kore o onegaishimasu', '我要這個。'),
      phrase('water', 'お水をいただけますか。', 'おみずをいただけますか。', 'omizu o itadakemasu ka', '可以給我一杯水嗎？'),
      phrase('no-meat', '肉は食べられません。', 'にくはたべられません。', 'niku wa taberaremasen', '我不能吃肉。'),
      phrase('egg-allergy', '卵アレルギーがあります。', 'たまごアレルギーがあります。', 'tamago arerugii ga arimasu', '我對雞蛋過敏。'),
      phrase('bill', 'お会計をお願いします。', 'おかいけいをおねがいします。', 'okaikei o onegaishimasu', '麻煩結帳。'),
      phrase('no-wasabi', 'わさび抜きでお願いします。', 'わさびぬきでおねがいします。', 'wasabi nuki de onegaishimasu', '麻煩不要加芥末。'),
    ],
  },
  {
    id: 'cafe', title: '咖啡店與茶飲', phrases: [
      phrase('takeout', 'テイクアウトできますか。', 'テイクアウトできますか。', 'teikuauto dekimasu ka', '可以外帶嗎？'),
      phrase('dine-in', '店内でお願いします。', 'てんないでおねがいします。', 'tennai de onegaishimasu', '麻煩安排堂食。'),
      phrase('no-sugar', '砂糖はいりません。', 'さとうはいりません。', 'satou wa irimasen', '不用加糖。'),
      phrase('milk', 'ミルクをつけてください。', 'ミルクをつけてください。', 'miruku o tsukete kudasai', '請附上牛奶。'),
      phrase('one-water', 'お水を一杯ください。', 'おみずをいっぱいください。', 'omizu o ippai kudasai', '請給我一杯水。'),
    ],
  },
  {
    id: 'quantity', title: '數量與量詞', phrases: [
      phrase('count-one-general', '一つ', 'ひとつ', 'hitotsu', '一個（一般物品）'),
      phrase('count-two-general', '二つ', 'ふたつ', 'futatsu', '兩個（一般物品）'),
      phrase('count-three-general', '三つ', 'みっつ', 'mittsu', '三個（一般物品）'),
      phrase('count-one-item', '一個', 'いっこ', 'ikko', '一個（小件物品）'),
      phrase('count-two-item', '二個', 'にこ', 'niko', '兩個（小件物品）'),
      phrase('count-three-item', '三個', 'さんこ', 'sanko', '三個（小件物品）'),
      phrase('count-one-person', '一人', 'ひとり', 'hitori', '一人'),
      phrase('count-two-person', '二人', 'ふたり', 'futari', '兩人'),
      phrase('count-three-person', '三人', 'さんにん', 'sannin', '三人'),
      phrase('count-one-cup', '一杯', 'いっぱい', 'ippai', '一杯（飲品／杯裝或碗裝）'),
      phrase('count-two-cup', '二杯', 'にはい', 'nihai', '兩杯（飲品／杯裝或碗裝）'),
      phrase('count-three-cup', '三杯', 'さんばい', 'sanbai', '三杯（飲品／杯裝或碗裝）'),
      phrase('count-one-bottle', '一本', 'いっぽん', 'ippon', '一樽／一瓶（瓶裝飲品等）'),
      phrase('count-two-bottle', '二本', 'にほん', 'nihon', '兩樽／兩瓶（瓶裝飲品等）'),
      phrase('count-three-bottle', '三本', 'さんぼん', 'sanbon', '三樽／三瓶（瓶裝飲品等）'),
      phrase('count-one-dish', '一皿', 'ひとさら', 'hitosara', '一碟（一份料理）'),
      phrase('count-two-dish', '二皿', 'ふたさら', 'futasara', '兩碟（兩份料理）'),
      phrase('count-three-dish', '三皿', 'さんさら', 'sansara', '三碟（三份料理）'),
      phrase('count-one-flat', '一枚', 'いちまい', 'ichimai', '一張（紙、票券等）'),
      phrase('count-two-flat', '二枚', 'にまい', 'nimai', '兩張（紙、票券等）'),
      phrase('count-three-flat', '三枚', 'さんまい', 'sanmai', '三張（紙、票券等）'),
      phrase('count-one-book', '一冊', 'いっさつ', 'issatsu', '一冊（書／簿冊）'),
      phrase('count-two-book', '二冊', 'にさつ', 'nisatsu', '兩冊（書／簿冊）'),
      phrase('count-three-book', '三冊', 'さんさつ', 'sansatsu', '三冊（書／簿冊）'),
      phrase('count-one-small-animal', '一匹', 'いっぴき', 'ippiki', '一隻（小動物）'),
      phrase('count-two-small-animal', '二匹', 'にひき', 'nihiki', '兩隻（小動物）'),
      phrase('count-three-small-animal', '三匹', 'さんびき', 'sanbiki', '三隻（小動物）'),
    ],
  },
  {
    id: 'shopping', title: '街上購物與便利店', phrases: [
      phrase('price', 'これはいくらですか。', 'これはいくらですか。', 'kore wa ikura desu ka', '這個多少錢？'),
      phrase('buy-this', 'これをください。', 'これをください。', 'kore o kudasai', '請給我這個。'),
      phrase('try-on', '試着してもいいですか。', 'しちゃくしてもいいですか。', 'shichaku shite mo ii desu ka', '可以試穿嗎？'),
      phrase('other-color', 'ほかの色はありますか。', 'ほかのいろはありますか。', 'hoka no iro wa arimasu ka', '有其他顏色嗎？'),
      phrase('tax-free', '免税できますか。', 'めんぜいできますか。', 'menzei dekimasu ka', '可以辦理免稅嗎？'),
      phrase('no-bag', '袋はいりません。', 'ふくろはいりません。', 'fukuro wa irimasen', '不用袋子。'),
      phrase('receipt', 'レシートをください。', 'レシートをください。', 'reshiito o kudasai', '請給我收據。'),
      phrase('small-size', 'もう少し小さいサイズはありますか。', 'もうすこしちいさいサイズはありますか。', 'mou sukoshi chiisai saizu wa arimasu ka', '有小一點的尺寸嗎？'),
    ],
  },
  {
    id: 'directions', title: '問路與找地方', phrases: [
      phrase('where-station', '駅はどこですか。', 'えきはどこですか。', 'eki wa doko desu ka', '車站在哪裡？'),
      phrase('how-many-minutes', '歩いて何分ですか。', 'あるいてなんぷんですか。', 'aruite nanpun desu ka', '走路要幾分鐘？'),
      phrase('nearby-toilet', '近くにトイレはありますか。', 'ちかくにトイレはありますか。', 'chikaku ni toire wa arimasu ka', '附近有洗手間嗎？'),
      phrase('show-map', '地図を見せてください。', 'ちずをみせてください。', 'chizu o misete kudasai', '請給我看地圖。'),
      phrase('near-here', 'ここから近いですか。', 'ここからちかいですか。', 'koko kara chikai desu ka', '離這裡近嗎？'),
      phrase('right-or-left', '右ですか、左ですか。', 'みぎですか、ひだりですか。', 'migi desu ka, hidari desu ka', '是右邊還是左邊？'),
      phrase('where-bus-stop', 'バス停はどこですか。', 'バスていはどこですか。', 'basutei wa doko desu ka', '巴士站在哪裡？'),
    ],
  },
  {
    id: 'sightseeing', title: '景點與門票', phrases: [
      phrase('ticket-buy', '入場券はどこで買えますか。', 'にゅうじょうけんはどこでかえますか。', 'nyuujouken wa doko de kaemasu ka', '入場券在哪裡買？'),
      phrase('need-reservation', '予約が必要ですか。', 'よやくがひつようですか。', 'yoyaku ga hitsuyou desu ka', '需要預約嗎？'),
      phrase('open-until', '何時まで開いていますか。', 'なんじまであいていますか。', 'nanji made aite imasu ka', '開放到幾點？'),
      phrase('closed-day', '休館日はいつですか。', 'きゅうかんびはいつですか。', 'kyuukanbi wa itsu desu ka', '休館日是星期幾？'),
      phrase('take-photo', '写真を撮ってもいいですか。', 'しゃしんをとってもいいですか。', 'shashin o totte mo ii desu ka', '可以拍照嗎？'),
      phrase('guide-map', '案内図をください。', 'あんないずをください。', 'annaizu o kudasai', '請給我導覽圖。'),
      phrase('audio-guide', '音声ガイドはありますか。', 'おんせいガイドはありますか。', 'onsei gaido wa arimasu ka', '有語音導覽嗎？'),
    ],
  },
  {
    id: 'taxi', title: '的士與乘車', phrases: [
      phrase('taxi-here', 'ここまでお願いします。', 'ここまでおねがいします。', 'koko made onegaishimasu', '麻煩到這裡。'),
      phrase('taxi-address', 'この住所までお願いします。', 'このじゅうしょまでおねがいします。', 'kono juusho made onegaishimasu', '麻煩到這個地址。'),
      phrase('taxi-card', 'カードは使えますか。', 'カードはつかえますか。', 'kaado wa tsukaemasu ka', '可以用信用卡嗎？'),
      phrase('taxi-stop', 'ここで降ります。', 'ここでおります。', 'koko de orimasu', '我在這裡下車。'),
      phrase('traffic-jam', '渋滞していますか。', 'じゅうたいしていますか。', 'juutai shite imasu ka', '現在塞車嗎？'),
      phrase('bus-stop-this', 'このバスは駅に行きますか。', 'このバスはえきにいきますか。', 'kono basu wa eki ni ikimasu ka', '這班巴士會到車站嗎？'),
    ],
  },
  {
    id: 'money', title: '付款與換錢', phrases: [
      phrase('credit-card', 'クレジットカードは使えますか。', 'クレジットカードはつかえますか。', 'kurejitto kaado wa tsukaemasu ka', '可以使用信用卡嗎？'),
      phrase('pay-cash', '現金で払います。', 'げんきんではらいます。', 'genkin de haraimasu', '我用現金付款。'),
      phrase('receipt-please', '領収書をください。', 'りょうしゅうしょをください。', 'ryoushuusho o kudasai', '請給我正式收據。'),
      phrase('exchange', '両替所はどこですか。', 'りょうがえじょはどこですか。', 'ryougaesho wa doko desu ka', '外幣兌換處在哪裡？'),
      phrase('atm', 'ATMはどこですか。', 'エーティーエムはどこですか。', 'eetiiemu wa doko desu ka', '自動櫃員機在哪裡？'),
      phrase('prepaid-card-top-up', 'このプリペイドカードにチャージできますか。', 'このぷりぺいどかーどにちゃーじできますか。', 'kono puripeido kaado ni chaaji dekimasu ka', '呢張儲值卡可唔可以增值？'),
    ],
  },
  {
    id: 'doctor', title: '看醫生與身體不適', phrases: [
      phrase('feel-sick', '気分が悪いです。', 'きぶんがわるいです。', 'kibun ga warui desu', '我不舒服。'),
      phrase('headache', '頭が痛いです。', 'あたまがいたいです。', 'atama ga itai desu', '我頭痛。'),
      phrase('stomachache', 'お腹が痛いです。', 'おなかがいたいです。', 'onaka ga itai desu', '我肚子痛。'),
      phrase('sore-throat', '喉が痛いです。', 'のどがいたいです。', 'nodo ga itai desu', '我喉嚨痛。'),
      phrase('eye-pain', '目が痛いです。', 'めがいたいです。', 'me ga itai desu', '我眼睛痛。'),
      phrase('fever', '熱があります。', 'ねつがあります。', 'netsu ga arimasu', '我發燒了。'),
      phrase('point-pain', 'ここが痛いです。', 'ここがいたいです。', 'koko ga itai desu', '這裡痛。（可同時指著不舒服的位置）'),
      phrase('ambulance', '救急車を呼んでください。', 'きゅうきゅうしゃをよんでください。', 'kyuukyuusha o yonde kudasai', '請幫我叫救護車。'),
      phrase('chinese-doctor', '中国語を話せる医師はいますか。', 'ちゅうごくごをはなせるいしはいますか。', 'chuugokugo o hanaseru ishi wa imasu ka', '有會說中文的醫生嗎？'),
      phrase('need-doctor', '医師に診てもらいたいです。', 'いしにみてもらいたいです。', 'ishi ni mite moraitai desu', '我想請醫生診治。'),
    ],
  },
  {
    id: 'pharmacy', title: '藥房買藥', phrases: [
      phrase('where-pharmacy', '薬局はどこですか。', 'やっきょくはどこですか。', 'yakkyoku wa doko desu ka', '藥房在哪裡？'),
      phrase('headache-medicine', '頭痛薬はありますか。', 'ずつうやくはありますか。', 'zutsuu-yaku wa arimasu ka', '有止頭痛的藥嗎？'),
      phrase('same-medicine', 'これと同じ薬はありますか。', 'これとおなじくすりはありますか。', 'kore to onaji kusuri wa arimasu ka', '有跟這個一樣的藥嗎？'),
      phrase('medicine-how-often', 'この薬は一日何回飲みますか。', 'このくすりはいちにちなんかいのみますか。', 'kono kusuri wa ichinichi nankai nomimasu ka', '這藥一天要吃幾次？'),
      phrase('children-medicine', '子ども用の薬はありますか。', 'こどもようのくすりはありますか。', 'kodomoyou no kusuri wa arimasu ka', '有兒童用藥嗎？'),
      phrase('allergy-medicine', '花粉症の薬はありますか。', 'かふんしょうのくすりはありますか。', 'kafunshou no kusuri wa arimasu ka', '有花粉症的藥嗎？'),
    ],
  },
  {
    id: 'lost', title: '遺失物與求助', phrases: [
      phrase('lost-wallet', '財布をなくしました。', 'さいふをなくしました。', 'saifu o nakushimashita', '我的錢包不見了。'),
      phrase('lost-passport', 'パスポートをなくしました。', 'パスポートをなくしました。', 'pasupooto o nakushimashita', '我的護照不見了。'),
      phrase('lost-phone', '携帯電話をなくしました。', 'けいたいでんわをなくしました。', 'keitai denwa o nakushimashita', '我的手機不見了。'),
      phrase('lost-found', '落とし物センターはどこですか。', 'おとしものセンターはどこですか。', 'otoshimono sentaa wa doko desu ka', '失物認領處在哪裡？'),
      phrase('report-lost', '警察に届けたいです。', 'けいさつにとどけたいです。', 'keisatsu ni todoketai desu', '我想向警方報失。'),
      phrase('ask-station-staff', '駅員さんに相談したいです。', 'えきいんさんにそうだんしたいです。', 'ekiin-san ni soudan shitai desu', '我想找站務員幫忙。'),
    ],
  },
  {
    id: 'police', title: '報警與緊急安全', phrases: [
      phrase('help', '助けてください。', 'たすけてください。', 'tasukete kudasai', '請幫幫我。'),
      phrase('call-police', '警察を呼んでください。', 'けいさつをよんでください。', 'keisatsu o yonde kudasai', '請幫我報警。'),
      phrase('accident', '事故がありました。', 'じこがありました。', 'jiko ga arimashita', '發生了事故。'),
      phrase('stolen-wallet', '財布を盗まれました。', 'さいふをぬすまれました。', 'saifu o nusumaremashita', '我的錢包被偷了。'),
      phrase('fire', '火事です。消防車を呼んでください。', 'かじです。しょうぼうしゃをよんでください。', 'kaji desu. shoubousha o yonde kudasai', '發生火災，請叫消防車。'),
      phrase('police-number', '110番してください。', 'ひゃくとおばんしてください。', 'hyakutouban shite kudasai', '請打日本報警電話 110。'),
    ],
  },
  {
    id: 'complaint', title: '反映問題與投訴', phrases: [
      phrase('wrong-order', '注文と違います。', 'ちゅうもんとちがいます。', 'chuumon to chigaimasu', '這跟我點的不一樣。'),
      phrase('wrong-room', '部屋が予約内容と違います。', 'へやがよやくないようとちがいます。', 'heya ga yoyaku naiyou to chigaimasu', '房間跟預約內容不一樣。'),
      phrase('broken', '壊れています。', 'こわれています。', 'kowarete imasu', '這個壞了。'),
      phrase('refund', '返金してもらえますか。', 'へんきんしてもらえますか。', 'henkin shite moraemasu ka', '可以退款嗎？'),
      phrase('manager', '責任者の方をお願いします。', 'せきにんしゃのかたをおねがいします。', 'sekininsha no kata o onegaishimasu', '麻煩請負責人過來。'),
      phrase('dirty', 'これは汚れています。', 'これはよごれています。', 'kore wa yogorete imasu', '這個很髒。'),
    ],
  },
  {
    id: 'understanding', title: '聽不懂與翻譯溝通', phrases: [
      phrase('no-understand', '日本語がわかりません。', 'にほんごがわかりません。', 'nihongo ga wakarimasen', '我聽不懂日語。'),
      phrase('speak-chinese', '中国語を話せる方はいますか。', 'ちゅうごくごをはなせるかたはいますか。', 'chuugokugo o hanaseru kata wa imasu ka', '有會說中文的人嗎？'),
      phrase('translation-app', '翻訳アプリを使ってもいいですか。', 'ほんやくアプリをつかってもいいですか。', 'honyaku apuri o tsukatte mo ii desu ka', '可以使用翻譯程式嗎？'),
      phrase('show-screen', '画面を見せてもいいですか。', 'がめんをみせてもいいですか。', 'gamen o misete mo ii desu ka', '可以給你看手機畫面嗎？'),
      phrase('write-it', '紙に書いてもらえますか。', 'かみにかいてもらえますか。', 'kami ni kaite moraemasu ka', '可以請你寫在紙上嗎？'),
      phrase('point-here', 'ここを指してください。', 'ここをゆびさしてください。', 'koko o yubisashite kudasai', '請指給我看這裡。'),
    ],
  },
];

export type DrinkOption = {ja: string; kana: string; romaji: string; zh: string};
export type FoodOption = {ja: string; kana: string; romaji: string; zh: string};

export const DRINKS: DrinkOption[] = [
  {ja: '水', kana: 'みず', romaji: 'mizu', zh: '水'},
  {ja: 'お茶', kana: 'おちゃ', romaji: 'ocha', zh: '茶'},
  {ja: 'コーヒー', kana: 'こーひー', romaji: 'koohii', zh: '咖啡'},
  {ja: '紅茶', kana: 'こうちゃ', romaji: 'koucha', zh: '紅茶'},
  {ja: 'ジュース', kana: 'じゅーす', romaji: 'juusu', zh: '果汁'},
  {ja: 'ビール', kana: 'びーる', romaji: 'biiru', zh: '啤酒'},
];

export const FOODS: FoodOption[] = [
  {ja: 'ラーメン', kana: 'らーめん', romaji: 'raamen', zh: '拉麵'},
  {ja: 'うどん', kana: 'うどん', romaji: 'udon', zh: '烏冬'},
  {ja: '蕎麦', kana: 'そば', romaji: 'soba', zh: '蕎麥麵'},
  {ja: 'チャーシュー', kana: 'ちゃーしゅー', romaji: 'chaashuu', zh: '叉燒'},
  {ja: '寿司', kana: 'すし', romaji: 'sushi', zh: '壽司'},
  {ja: 'カレーライス', kana: 'かれーらいす', romaji: 'karee raisu', zh: '咖喱飯'},
  {ja: '天ぷら', kana: 'てんぷら', romaji: 'tempura', zh: '天婦羅'},
  {ja: '餃子', kana: 'ぎょうざ', romaji: 'gyouza', zh: '餃子'},
  {ja: 'お弁当', kana: 'おべんとう', romaji: 'obentou', zh: '便當'},
];

export const FOOD_AVOID_OPTIONS: FoodOption[] = [
  {ja: '魚', kana: 'さかな', romaji: 'sakana', zh: '魚'},
  {ja: '鶏肉', kana: 'とりにく', romaji: 'toriniku', zh: '雞肉'},
  {ja: '牛肉', kana: 'ぎゅうにく', romaji: 'gyuuniku', zh: '牛肉'},
  {ja: '豚肉', kana: 'ぶたにく', romaji: 'butaniku', zh: '豬肉'},
  {ja: '肉類', kana: 'にくるい', romaji: 'nikurui', zh: '肉類'},
  {ja: '魚介類', kana: 'ぎょかいるい', romaji: 'gyokairui', zh: '海鮮'},
  {ja: '生もの', kana: 'なまもの', romaji: 'namamono', zh: '生食／生的食物'},
  {ja: '加熱していない食べ物', kana: 'かねつしていないたべもの', romaji: 'kanetsu shite inai tabemono', zh: '未經加熱的食物'},
  {ja: '卵', kana: 'たまご', romaji: 'tamago', zh: '雞蛋'},
  {ja: '乳製品', kana: 'にゅうせいひん', romaji: 'nyuuseihin', zh: '乳製品'},
  {ja: '辛い食べ物', kana: 'からいたべもの', romaji: 'karai tabemono', zh: '辣的食物'},
  {ja: 'ナッツ類', kana: 'ナッツるい', romaji: 'nattsu-rui', zh: '堅果類'},
];

export const FOOD_REPLACEMENT_OPTIONS: FoodOption[] = [
  {ja: '鶏肉', kana: 'とりにく', romaji: 'toriniku', zh: '雞肉'},
  {ja: '豚肉', kana: 'ぶたにく', romaji: 'butaniku', zh: '豬肉'},
  {ja: '牛肉', kana: 'ぎゅうにく', romaji: 'gyuuniku', zh: '牛肉'},
  {ja: '野菜', kana: 'やさい', romaji: 'yasai', zh: '蔬菜'},
  {ja: 'パン', kana: 'ぱん', romaji: 'pan', zh: '麵包'},
  {ja: '麺類', kana: 'めんるい', romaji: 'menrui', zh: '麵條'},
  {ja: 'ご飯', kana: 'ごはん', romaji: 'gohan', zh: '米飯'},
  {ja: '豆腐', kana: 'とうふ', romaji: 'toufu', zh: '豆腐'},
  {ja: 'きのこ', kana: 'きのこ', romaji: 'kinoko', zh: '菇類'},
  {ja: '豆類', kana: 'まめるい', romaji: 'mamerui', zh: '豆類'},
  {ja: '魚', kana: 'さかな', romaji: 'sakana', zh: '魚'},
  {ja: '魚介類', kana: 'ぎょかいるい', romaji: 'gyokairui', zh: '海鮮'},
];

export type FoodCookOption = {
  id: 'any' | 'raw' | 'cooked' | 'well-done';
  zh: string;
  ja: string;
  kana: string;
  romaji: string;
  actionJa: string;
  actionKana: string;
  actionRomaji: string;
  actionZh: string;
};

export const FOOD_COOK_OPTIONS: FoodCookOption[] = [
  {id: 'any', zh: '不指定熟度', ja: '不限', kana: 'ふつう', romaji: 'futsuu', actionJa: '', actionKana: '', actionRomaji: '', actionZh: ''},
  {id: 'raw', zh: '生（生食）', ja: '生', kana: 'なま', romaji: 'nama', actionJa: '生で出していただけますか。', actionKana: 'なまでだしていただけますか。', actionRomaji: 'nama de dashite itadakemasu ka', actionZh: '以生食方式上桌'},
  {id: 'cooked', zh: '熟（請煮熟）', ja: '火を通す', kana: 'ひをとおす', romaji: 'hi o toosu', actionJa: '火を通していただけますか。', actionKana: 'ひをとおしていただけますか。', actionRomaji: 'hi o tooshite itadakemasu ka', actionZh: '加熱煮熟'},
  {id: 'well-done', zh: '充分煮熟', ja: 'しっかり火を通す', kana: 'しっかりひをとおす', romaji: 'shikkari hi o toosu', actionJa: 'しっかり火を通していただけますか。', actionKana: 'しっかりひをとおしていただけますか。', actionRomaji: 'shikkari hi o tooshite itadakemasu ka', actionZh: '充分煮熟'},
];

export const DRINK_COUNTS = [
  {kanji: '一杯', kana: 'いっぱい', romaji: 'ippai', zh: '一杯'},
  {kanji: '二杯', kana: 'にはい', romaji: 'nihai', zh: '兩杯'},
  {kanji: '三杯', kana: 'さんばい', romaji: 'sanbai', zh: '三杯'},
] as const;

export const SERVING_COUNTS = [
  {kanji: '一人前', kana: 'いちにんまえ', romaji: 'ichininmae', zh: '一份'},
  {kanji: '二人前', kana: 'ににんまえ', romaji: 'nininmae', zh: '兩份'},
  {kanji: '三人前', kana: 'さんにんまえ', romaji: 'sanninmae', zh: '三份'},
] as const;
