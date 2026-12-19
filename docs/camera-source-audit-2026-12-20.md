# 日本 Live Camera 来源审查（2026-12-20）

## 结论

上高地河童桥并不是现在版本漏掉了，而是旧版本的目录快照和研究资料不同步。当前 Atlas 已保留这条直播，并且只保留一条：YouTube `Iv2VUE_UhRQ`，官方运营者是五千尺酒店上高地，坐标为 `36.246906, 137.629889`。官方页面是 <https://www.gosenjaku.co.jp/live-camera/>。

这次已经真正接入第二个大型来源，不再只做原因分析。来源是 <https://livecam-japan.com/> 页面实际加载的公开 `cameras.js`，文件头明确写有 1,202 个 YouTube Live Camera。数据结构包括都道府县、城市、名称、频道、YouTube ID，以及部分镜头的经纬度。

## 接入规则

刷新脚本 `scripts/refresh-livecam-japan.ts` 会读取该公开文件，只留下有坐标且在日本范围内的记录。当前快照有 535 条符合坐标条件的记录；与 Atlas 原有目录按 YouTube ID 去重后，实际新增 468 条。无坐标的 667 条没有硬塞进地图，因为没有可靠定位依据。

新增记录保存在 `data/livecam-japan-cameras.json`，正式目录建置会同时合并原有 CSV、原有 curated cameras 和这份第二来源。YouTube `watch`、`live`、`embed`、`youtu.be` 会按视频 ID 去重，因此同一直播不会出现两次。GitHub Actions 的定期刷新流程也已先下载第二来源，再生成根站和 Atlas 两份 catalog。

## 生成结果

重新生成后，`public/catalog.json` 和 `atlas/public/catalog.json` 都有 1,134 条镜头，其中 468 条来自 LiveCam Japan；两份文件数量一致。河童桥匹配到 1 条，`hidden: false`。所有新增第二来源记录均未被链接检查隐藏。整份目录有 57 条因链接检查而隐藏，这些不是第二来源新增项。

## 为什么以前会漏

旧流程主要依赖 `opendata-livecamera-jp` CSV。该 CSV 当时约 829 条原始列，经过状态、坐标、都道府县和链接筛选后，Atlas 只有约 666 条。LiveCam Japan 的公开目录约 1,202 条，因此单一 CSV 不可能覆盖同样范围。河童桥的问题还叠加了旧目录快照和场景研究资料不同步；研究文件有河童桥，不代表正式 catalog 已有它。

## 证据和限制

LiveCam Japan 自己说明其视频是 YouTube 频道所有者发布的直播，部分位置是根据地名估算，不等于每个镜头都有官方精确安装坐标。因此本次只把它作为公开候选发现来源，并保留来源标记；没有坐标的记录不进入地图。河童桥则另外用五千尺酒店官方页面和官方 YouTube 直播核实。

验证结果：根目录 `npm test` 为 45/45 通过；`npm run refresh:livecam-japan` 成功解析 535 条；`npm run catalog` 成功生成两份目录；`npm run build` 成功。Atlas 独立测试中仍有上一轮界面基线的 11 个失败，其中两个是新增镜头令旧的硬编码数量断言失效，已确认不是目录生成错误；其余失败与本次第二来源数据无关，不能在本报告中冒充已修好。
