# 日本百名山山小屋资料功能：研究与开发交接文件

## 当前决定

山小屋资料功能暂时不加入网站，也不修改现有百名山页面。本文件用于交给另一位 AI 或开发者继续研究和实现。

目标不是为每座山强行找一间山屋，而是建立「山峰—登山路线—山小屋」的关系。一个山峰可能对应多条路线和多间山屋，也可能只有避难小屋、帐篷场或附近住宿。

预约、营业期、价格和设施会随年度和天气改变。网站正式显示时必须保存资料年份和最后核对日期，并把官方预约页面放在最显眼的位置。

## 项目目前已有的百名山资料

当前仓库已经有完整的 100 座日本百名山资料，位置是 `src/mountain-data.ts`。每座山目前有以下字段：

| 字段 | 用途 |
| --- | --- |
| `id` | 稳定内部编号，例如 `m001` 至 `m100` |
| `name` | 网站显示名称 |
| `sourceName` | 原始或资料来源使用的名称 |
| `region` | 北海道、东北、关东、北陆等区域 |
| `prefecture` | 所在都道府县 |
| `heightMeters` | 山峰海拔高度 |
| `latitude`、`longitude` | 山峰坐标 |
| `videoId`、`videoTitle` | 已验证的相关 YouTube 影片，可选 |
| `additionalVideos` | 额外影片资料，可选 |

现有 `id` 由 001 至 100 使用，网站地图和山峰目录已经使用这些编号。山峰目录应继续按编号排列，山屋资料通过 `mountainId` 关联，不要把山屋资料复制进 100 条山峰资料中。

当前山峰资料文件顶部说明：百名山名单沿用 YAMAP 的 Fukada Kyūya selection；海拔和山顶坐标标注为日本国土地理院资料（2026-03-31）。正式接手时应继续保留这两个来源说明，并在新增山屋资料中使用独立来源字段。

当前每座山也有照片资料，位置是 `src/mountain-photos.json`。照片字段包括本地图片路径、说明、作者、来源 URL、授权和处理方式。这些照片只能作为山峰页面视觉资料，不能当作山屋资料来源。

当前项目没有发现以下山屋资料：

- 山屋名称与所属路线
- 山屋海拔和坐标
- 预约状态、预约入口和预约电话
- 营业季节、住宿价格和取消规定
- 床位、餐饮、饮水、厕所、充电和手机讯号
- 山屋评价或登山者体验摘要
- 山屋资料最后核对日期

因此，下一位 AI 需要从外部来源建立新的数据文件，不能假设这些资料已经存在。

## 建议的数据文件

建议新增：

```text
data/mountain-huts.json
```

不要直接把山屋资料写入 `src/mountain-data.ts`。这样可以保持山峰基础资料稳定，也方便每年更新山屋营业资料。

建议的 TypeScript 结构如下：

```ts
type MountainHut = {
  id: string;
  mountainId: string;
  nameJa: string;
  nameZh?: string;
  operator?: string;
  routeIds?: string[];
  elevationMeters?: number;
  latitude?: number;
  longitude?: number;
  accessSummary?: string;
  accommodation: {
    available: boolean;
    type: '山小屋' | '避難小屋' | '營地' | '附近住宿' | '不明';
    capacity?: number;
    reservation: 'required' | 'recommended' | 'first_come' | 'not_available' | 'unknown';
    reservationUrl?: string;
    reservationMethod?: string;
    phone?: string;
    priceText?: string;
    priceAsOf?: string;
    cancellationText?: string;
  };
  season?: {
    openingText?: string;
    openingStart?: string;
    openingEnd?: string;
    year: number;
  };
  facilities: {
    dinner?: boolean | 'unknown';
    breakfast?: boolean | 'unknown';
    lunchOrBento?: boolean | 'unknown';
    water?: boolean | 'unknown';
    toilet?: boolean | 'unknown';
    shower?: boolean | 'unknown';
    charging?: boolean | 'unknown';
    mobileSignal?: string;
    tentSite?: boolean | 'unknown';
    supplies?: boolean | 'unknown';
  };
  reviewSummary?: {
    strengths?: string[];
    cautions?: string[];
    basis?: string;
  };
  sources: Array<{
    kind: 'official' | 'government' | 'park' | 'association' | 'guide' | 'user_review';
    title: string;
    url: string;
    accessedOn: string;
    year?: number;
  }>;
  lastVerified: string;
  status: 'verified' | 'partial' | 'seasonal' | 'no_hut_found' | 'needs_review';
  notes?: string;
};
```

字段设计原则：

- 预约状态必须使用受限制的枚举，避免把「建议预约」和「必须预约」混写。
- 价格保留原文 `priceText`，因为不同年龄、餐食和季节可能有不同收费。只有在单位和资料年份清楚时才加入数值字段。
- 不确定资料使用 `unknown` 或 `needs_review`，不要用 `false` 代替未知。
- `mountainId` 是唯一关联键。山屋名称可能变更，内部 `id` 应保持稳定。
- 同一间山屋服务多座山时，可以建立一条山屋记录，再用多个关联关系；不要复制成多份互相容易不一致的资料。

## 资料收集顺序

### 第一优先：经营者官方资料

先找山屋经营者自己的页面、官方预约页面、官方公告和官方电话。重点核对：

- 当年度营业日期
- 预约是否必须
- 预约开始日期
- 房价、餐食和取消规则
- 设施是否季节性关闭
- 道路、登山道或山屋临时关闭公告

官方预约页应直接保存为 `reservationUrl`。如果官方资料只有日文，也保留原文名称和原文链接，网站再提供简短中文说明。

### 第二优先：国家公园、地方政府和登山协会

国家公园、地方政府、山域管理机构和登山协会适合核对：

- 山屋位置和海拔
- 登山路线及所属山域
- 营业季节
- 避难小屋和帐篷场性质
- 火山、雪季、崩塌或入山限制

这些资料可以作为官方经营者页面之外的交叉核对来源。

### 第三优先：可靠登山资料

登山杂志、出版社、路线资料和登山地图可用于补充：

- 山屋之间的步行时间
- 设施实际使用体验
- 路线关系
- 旺季拥挤情况

这类资料要记录出版年份。旧书或旧网页不能直接用来确认当前价格和预约规则。

### 第四优先：登山者评价

Yamap、Yamareco、Google Maps 或其他公开评价只能用于整理体验，不得替代官方预约资料。评价应改写为可核对的主题，例如：

- 景观较好
- 旺季床位拥挤
- 晚餐供应稳定
- 手机信号弱
- 需要现金

不要把不同平台的评价直接平均成一个总分。除非评分来源、日期和样本量清楚，否则网站只显示文字摘要，并标出评价来源和时间。

## 建议的研究流程

### 第一轮：建立山屋候选清单

按百名山编号 001 至 100 处理。每座山先收集：

- 常用登山口
- 主要登山路线
- 路线上的山屋、避难小屋和帐篷场
- 经营者或管理机构
- 官方网站或官方公告
- 资料年份

第一轮目标是建立完整候选清单，不急于填写所有评价字段。

### 第二轮：核对预约和营业资料

每一座山屋至少要核对一次官方页面。需要明确记录：

- 今年是否营业
- 什么时候开放预约
- 预约是否必须
- 预约方式
- 住宿价格和餐食
- 临时关闭公告

找不到官方页面时，状态写为 `needs_review`，并保存目前找到的地方政府、协会或登山资料链接。

### 第三轮：补充设施和路线关系

设施资料按照固定清单填写。没有资料就写 `unknown`。不要根据山屋照片、评论或常识推断有无饮水、充电或淋浴。

### 第四轮：写体验摘要

只有在有公开评价或可靠登山资料支持时，才填写 `reviewSummary`。摘要不应写成宣传文案，也不能把单一游客意见写成事实。

### 第五轮：出发前提示

页面应显示资料最后核对日期，并在预约入口旁边显示：

> 营业日期、收费、预约规则及登山道状况可能改变。出发前请以山屋经营者和当地管理机构的最新公告为准。

## 网站呈现建议

在百名山选择目录按 001 至 100 排列的基础上，每座山增加一个「山小屋与住宿」区块。

### 山峰详情页

先显示摘要：

- 山屋数量
- 是否有必须预约的山屋
- 最早和最晚营业月份
- 是否有避难小屋
- 资料最后核对日期

### 山屋卡片

每间山屋显示：

- 日文名称和中文名称
- 海拔
- 所在路线
- 预约状态
- 营业期
- 住宿价格原文
- 设施图标
- 官方预约按钮
- 地图定位按钮
- 资料来源和最后核对日期

### 地图

地图标记应区分：

- 有人经营的山小屋
- 避难小屋
- 帐篷场
- 附近普通住宿

地图只显示已确认坐标的山屋。没有坐标的记录先显示在列表中，不要把估计位置画到地图上。

### 预约按钮

预约按钮只链接官方页面或官方指定预约平台。没有官方预约链接时显示电话或「请查看官方公告」，不要生成假的预约链接。

## 测试方案

### 数据结构测试

新增 `tests/mountain-huts.test.ts`，至少检查：

- 所有 `mountainId` 都存在于 `JAPAN_100_MOUNTAINS`。
- 每个山屋 `id` 唯一。
- 预约状态只使用允许的枚举值。
- `status` 和 `lastVerified` 必须存在。
- 官方或管理机构来源 URL 使用 HTTPS。
- 预约状态为 `required` 或 `recommended` 时，必须有 `reservationMethod` 或来源说明。
- `elevationMeters`、纬度和经度若存在，必须在合理范围内。
- 没有确认坐标的山屋不会被地图 marker 渲染。

### 内容完整性测试

建立固定测试样本，覆盖：

- 至少一座有多个山屋的山
- 至少一座只有避难小屋的山
- 至少一座只有帐篷场的山
- 至少一座没有找到常设山屋的山
- 至少一座必须预约的热门山屋
- 至少一座资料只有日文官方页面的山屋

### UI 互动测试

使用现有 jsdom/Vitest 模式检查：

- 山峰详情可以展开和收起山屋区域。
- 山屋卡片显示预约状态和最后核对日期。
- 点击官方预约按钮使用正确 URL。
- 没有预约 URL 时不会生成空链接。
- 山屋资料为空、部分资料或 `needs_review` 时，页面仍然可读。
- 地图 marker 与列表资料使用同一个 `hut.id`。
- 切换百名山后，上一座山的山屋不会残留。
- 手机宽度下山屋列表不遮挡地图控制按钮。

### 构建和 Pages 测试

实施代码后必须运行：

```bash
npm test -- --run tests/mountain-huts.test.ts
npm run build
npm run build:pages
npm run test:pages
npm run verify:pages
git diff --check
```

如果修改了地图控件，还要运行现有的地图布局、picker、山峰选择和全屏测试。不能只测试新增山屋组件。

部署后要用 cache-busting URL 检查：

- 百名山页面能载入山屋资料
- 官方预约 URL 没有被错误改写
- 山屋地图 marker 与列表数量一致
- 深链接和 GitHub Pages nested base 正常
- 公开页面的资料年份和最后核对日期正确

## 交接时应交付的文件

下一位 AI 完成第一阶段后，至少应提交：

```text
data/mountain-huts.json
tests/mountain-huts.test.ts
docs/mountain-hut-sources.json
docs/mountain-hut-research-notes.md
```

`docs/mountain-hut-sources.json` 应保存每一笔资料的来源、资料类型、访问日期和资料年份。研究笔记应记录资料冲突、没有官方页面的山屋、暂停营业的山屋和需要下一年度重新核对的项目。

网站代码应在资料结构完成并通过数据测试后再改，不要先做界面再临时猜资料格式。

## 第一阶段建议范围

正式覆盖全部百名山前，建议先完成一组样板：白马岳、富士山、槍岳、穗高岳、立山、剱岳、北岳、常念岳、木曾駒岳和谷川岳。

这组样板涵盖多路线、多山屋、热门预约、夏季营业、避难小屋和帐篷场等情况。样板资料通过测试后，再按 001 至 100 扩展。

当前项目已经具备 100 座山的稳定编号、名称、区域、都道府县、海拔和坐标。当前没有山屋数据库，也没有山屋官方来源清单。下一步应先建立资料清单和来源记录，再进入网站开发。
