

## 2026-12-17 历史地图时间轴触控迟滞优化

补充为历史地图年份及「五畿七道」时间轴按钮加入 `touch-action: manipulation`，让移动浏览器立即将触控识别为按钮操作，减少手势判定造成的点击迟滞；事件处理及地图资料逻辑保持不变。

`history-map.test.ts` **12/12 passed**，atlas production build passed。
