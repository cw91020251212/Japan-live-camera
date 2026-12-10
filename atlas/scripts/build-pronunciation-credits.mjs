// Run from the atlas project root after changing sources. No network or speech service required.
import fs from 'node:fs';
const sources=JSON.parse(fs.readFileSync('data/pronunciation-sources.json','utf8'));
const clean=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(u,t)=>`<a href="${clean(u)}">${clean(t)}</a>`;
const count=Object.values(sources).filter(s=>s.kind==='human').length;
const explanation=count===0?'本頁音檔以日語聲線合成，並非真人錄音。':`本頁有 ${count} 段真人錄音，其他音檔為日語合成語音。每段音檔的來源列於下方。`;
const rows=Object.entries(sources).map(([id,s])=>{
 if(!/^(?:pref-\d{2}|term-[a-z0-9-]+)$/.test(id))throw Error(id);
 const attribution=s.kind==='human'?`真人錄音：${clean(s.author)} · ${link(s.sourceUrl,'原檔')} · ${link(s.licenseUrl,s.license)}。本站轉為 MP3。`:`日語合成語音 · ${clean(s.voice)}。`;
 const basis=s.nameSource?` ${link(s.nameSource,'名稱資料')}`:'';
 const reading=s.readingSource?` · ${link(s.readingSource,'讀音資料')}${s.readingBasis==='dictionary-backed-components'?'（字典詞素組合核對）':''}`:'';
 return `<li id="${id}"><span lang="ja">${link(id+'.mp3',s.ja)}</span> <span lang="ja" class="kana">${clean(s.kana)}</span><div>${attribution}${basis}${reading}</div></li>`;
}).join('\n');
const html=`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="dcterms.contributor" content="Wong wai"><title>日語發音與語音出處｜日本在望</title><style>body{font:1.05rem/1.7 system-ui,sans-serif;margin:1.5rem auto;max-width:45rem;padding:0 1rem;color:#243c32;background:#faf9f6}h1{font-size:1.6rem}ul{list-style:none;padding:0}li{padding:.7rem 0;border-bottom:1px solid #d1d6ce}.kana,li div{color:#46584e;font-size:.95em}a{color:#22513b;text-underline-offset:.2em}a:focus-visible{outline:3px solid #276e9c}li div a{display:inline-block;padding:.2rem}footer{border-top:2px solid #344955;margin-top:2rem;padding:.8rem 0;color:#344955}footer p{margin:0;font-size:.875rem;font-weight:400;color:#626b70}</style><link rel="stylesheet" href="credits-corners.css"></head><body class="audio-credit-page"><a href="../../">← 日本在望</a><h1>日語發音與語音出處</h1><p>${explanation} 點日文名稱可以直接聽；喇叭不會使用咪高峰。</p><ul>${rows}</ul><footer aria-label="網站資訊"><p>資料整理：<bdi lang="en" dir="ltr">Wong wai</bdi></p></footer></body></html>\n`;
const dictionaryCredit=`<p>部分詞彙與讀音取自 ${link('https://www.edrdg.org/jmdict/j_jmdict.html','JMdict')} 及 ${link('https://www.edrdg.org/enamdict/enamdict_doc.html','JMnedict')}。字典資料版權屬 James William Breen 及 Electronic Dictionary Research and Development Group；本站將所選詞彙轉為平假名並配對原文章，字典衍生資料依 ${link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')} 提供。${link('https://www.edrdg.org/edrdg/licence.html','字典授權及更新規則')}。</p>`;
fs.writeFileSync('public/audio/ja/credits.html',html.replace('<ul>',dictionaryCredit+'<ul>'));
