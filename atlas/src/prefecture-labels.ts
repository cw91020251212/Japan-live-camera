/** Labels belong to the original atlas, in its 680 × 700 world coordinates.
 * Reviewed mainland/island anchors: never the bounds of a multi-island group.
 * Sizes and CJK orientation are geographic, not screen pixels: zoom enlarges
 * names with their land. Small prefectures intentionally use smaller type.
 * Full Traditional Chinese names come from PREFECTURES.zh, including suffixes.
 */
export type PrefectureLabel = { x:number; y:number; font:number; vertical?:boolean; angle?:number };
export const PREFECTURE_LABELS:Readonly<Record<string,PrefectureLabel>> = {
  '01':{x:529.5,y:113.0,font:23.9}, // 北海道
  '02':{x:465.5,y:230.5,font:10.8}, // 青森縣
  '03':{x:483.0,y:274.5,font:12.3}, // 岩手縣
  '04':{x:470.5,y:321.5,font:9.2}, // 宮城縣
  '05':{x:449.5,y:258.5,font:9.1}, // 秋田縣
  '06':{x:439.0,y:318.5,font:8.7}, // 山形縣
  '07':{x:450.0,y:370.5,font:14.9}, // 福島縣
  '08':{x:442.5,y:423.5,font:7.6}, // 茨城縣
  '09':{x:428.0,y:398.5,font:8.9}, // 栃木縣
  '10':{x:398.0,y:406.0,font:8.5}, // 群馬縣
  '11':{x:413.0,y:429.5,font:7.5}, // 埼玉縣
  '12':{x:443.0,y:453.0,font:7.5,vertical:true}, // 千葉縣
  '13':{x:411.5,y:442.5,font:5.4,angle:12}, // 東京都
  '14':{x:412.5,y:454.5,font:5.4}, // 神奈川縣
  '15':{x:406.0,y:360.5,font:11.9,angle:-45}, // 新潟縣
  '16':{x:340.5,y:404.5,font:9.1}, // 富山縣
  '17':{x:320.5,y:414.5,font:6.1,vertical:true}, // 石川縣
  '18':{x:307,y:431,font:5.4,angle:-45}, // 福井縣
  '19':{x:389.0,y:447.0,font:8.0}, // 山梨縣
  '20':{x:363.0,y:432.0,font:14.7,vertical:true}, // 長野縣
  '21':{x:330.5,y:449.0,font:11.5}, // 岐阜縣
  '22':{x:367.0,y:477.0,font:6.7}, // 靜岡縣
  '23':{x:342.0,y:470.5,font:8.3}, // 愛知縣
  '24':{x:310.5,y:492.0,font:8.3,vertical:true}, // 三重縣
  '25':{x:305.0,y:464.0,font:8.7,vertical:true}, // 滋賀縣
  '26':{x:288.0,y:468.0,font:5.1,vertical:true}, // 京都府
  '27':{x:281.5,y:490.5,font:5.4,vertical:true}, // 大阪府
  '28':{x:259.0,y:475.0,font:10.7}, // 兵庫縣
  '29':{x:294.5,y:500.0,font:9.1,vertical:true}, // 奈良縣
  '30':{x:279.5,y:514.5,font:5.7,vertical:true}, // 和歌山縣
  '31':{x:233.5,y:454.0,font:5.5,angle:-10}, // 鳥取縣
  '32':{x:186.5,y:465.0,font:8.8,angle:-45}, // 島根縣
  '33':{x:223.0,y:475.0,font:9.5}, // 岡山縣
  '34':{x:185.5,y:491.5,font:11.8}, // 廣島縣
  '35':{x:139.0,y:506.0,font:8.8}, // 山口縣
  '36':{x:237.5,y:518.0,font:8.1}, // 德島縣
  '37':{x:231,y:505,font:5.1}, // 香川縣
  '38':{x:188.5,y:531.5,font:8.4,angle:-45}, // 愛媛縣
  '39':{x:217.0,y:529.5,font:8.1}, // 高知縣
  '40':{x:118.0,y:532.0,font:6.5}, // 福岡縣
  '41':{x:97.5,y:544.5,font:5.3}, // 佐賀縣
  '42':{x:102.5,y:567,font:5.1,vertical:true}, // 長崎縣
  '43':{x:124.5,y:562.5,font:6.5}, // 熊本縣
  '44':{x:147.0,y:559.0,font:6.6}, // 大分縣
  '45':{x:137.5,y:588.5,font:10.2,vertical:true}, // 宮崎縣
  '46':{x:108.5,y:607.5,font:5.7,vertical:true}, // 鹿兒島縣
  '47':{x:615.8,y:588.95,font:5.1,angle:-55}, // 沖繩縣
};
