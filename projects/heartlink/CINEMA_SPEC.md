# 给 Qoder 的任务规格 · 游戏引擎电影化 v2

> 目标：把 play.html 从「电子书配图」升级成有镜头语言的作品。
> 约束：不引入任何外部库、不下载任何素材、不破坏现有交互流程。

---

## 一、要新建的文件

### `cine.js`

一个独立的电影化引擎，挂在 `window.HL_CINEMA`，提供：

```js
HL_CINEMA.init(stageEl)        // 初始化，接管镜头运动
HL_CINEMA.shot(scene, time)    // 切镜：淡入 + 推镜重置
HL_CINEMA.type(textEl, str)    // 逐字打字
HL_CINEMA.mood(type)           // 按选择类型改变调色
HL_CINEMA.sfx(name)            // 音效：'cut' | 'type' | 'hover'
HL_CINEMA.ambient(on)          // 环境底噪开关
```

---

## 二、七个效果的精确参数

### 1. 缓慢推镜（Ken Burns）

场景底图 `.base` 每次切镜后启动：
- `transform: scale(1)` → `scale(1.06)`
- 时长 **30s**，`linear`
- 每次切镜重置为 1.0 再开始
- 用 CSS transition 或 requestAnimationFrame 均可

### 2. 转场（黑场 + 模糊）

切镜时：
- 黑幕层从 `opacity:0` → `1`（**280ms**）
- 同时整个画框 `filter: blur(8px)`
- 替换图层
- 黑幕 `1` → `0`（**520ms**），`blur(8px)` → `blur(0)`
- 转场期间屏蔽点击

### 3. 逐字字幕

- 每个字 **38ms**
- 标点后额外停顿 **180ms**
- 打字时末尾有闪烁光标 `▌`（`opacity` 1↔0，周期 900ms）
- 打字中再次触发 `type()` 要立即中断上一段
- 支持 `type(el, str, {instant:true})` 直接全文显示（读屏和测试用）

### 4. 立绘呼吸

- 立绘 `#portrait` 持续循环
- `scale(1.000)` ↔ `scale(1.006)`
- 周期 **4.2s**，`ease-in-out`，无限循环
- 幅度小到几乎察觉不到，但"人从纸片变成活的"

### 5. 曝光层视差

- 监听 `pointermove`（桌面）与 `deviceorientation`（手机，可选）
- 曝光层 `.light` 偏移范围 **±2.5px**
- 用 lerp 跟随（每帧向目标靠近 8%），不要瞬移
- 手指离开后 **600ms** 内缓慢回中

### 6. 选择后调色

按 `choice.type` 给 `#stage` 加 `filter`：

| type | filter |
|---|---|
| `avoid` | `saturate(.88) brightness(.96)` |
| `probe` | `saturate(.95) brightness(1)` |
| `delegate` | `saturate(1) brightness(1.02)` |
| `act` | `contrast(1.06) brightness(1.04)` |

过渡 **900ms**，`ease`。下一幕开始时不自动还原（累积），但整场结束后 reset。

### 7. 声音（Web Audio 实时合成，零素材）

必须**首次用户点击后**才创建 AudioContext（浏览器策略）。

| 音名 | 合成方式 | 参数 |
|---|---|---|
| `ambient` | 白噪声 → BiquadFilter(lowpass 400Hz) | gain **0.018**，循环 |
| `cut` | Oscillator(sine 62Hz) | gain 0.06 → 0.001，**380ms** 指数衰减 |
| `type` | Oscillator(square 820Hz) | gain 0.008，**12ms**，每 3 个字一次 |
| `hover` | Oscillator(sine 1200Hz) | gain 0.01，**40ms** |

音量总开关存在 `localStorage` 的 `hl-sound`（'1' / '0'），默认 **'1'**。

---

## 三、要改的现有文件

### `play.html`

在 `app.js` 之前引入：

```html
<script src="cine.js"></script>
```

### `app.js`

只需要在四处插入调用（用最小改动）：

1. `showShot(scene, time)` 成功后 → `HL_CINEMA.shot(scene, time)`
2. `setLine(text)` 里 → 用 `HL_CINEMA.type(lineEl, text)` 替代直接赋值
3. `choose(choice)` 里 → `HL_CINEMA.mood(choice.type)` + `HL_CINEMA.sfx('cut')`
4. 首次点击画框时 → `HL_CINEMA.ambient(true)`

**不要重构 app.js 的其他部分。** 它现在能跑，别动。

---

## 四、验收标准

跑起来之后应该看到：

1. 场景图在 30 秒内极缓慢放大（不盯着看不出来，但对比截图能看出）
2. 换场景时黑一下、模糊一下、再亮起来
3. 文字一个字一个字出现，末尾有闪的光标
4. 立绘极缓慢地"呼吸"
5. 鼠标在画面上移动时，光的层次有轻微偏移
6. 选了「回避」之后整个画面暗一点点、淡一点点
7. 第一次点击后能听到极轻的环境底噪；换幕有一声闷响

**不能出现**：

- 转场期间可点击导致串幕
- 打字被打断后残留旧文字
- AudioContext 在用户手势之前创建（会报错）
- 任何外部网络请求

---

## 五、代码风格

- 单文件，IIFE，`'use strict'`
- 挂 `window.HL_CINEMA`
- 不污染全局
- 注释用中文
- 不使用可选链之外的新语法（目标 Edge/Chrome 100+）
