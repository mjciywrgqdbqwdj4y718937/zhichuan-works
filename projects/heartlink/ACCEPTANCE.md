# 验收清单 · 心链（原名回廊）

> 每次改完代码，按顺序跑完这个清单，把结果贴出来。
> 任何一项不过，先修，不要进入下一项。

---

## 一、语法与静态检查

```bash
cd C:\Users\MN\Documents\deepseek-harness\default-workspace\huilang
node --check shell.js
node --check app.js
node --check engine.js
node --check report.js
node --check net.js
node --check cine.js
node --check sw.js
node --check function/routes.mjs
```

**要求：8 个全部无输出（无报错）。**

---

## 二、数据完整性

```bash
python -c "import json; d=json.load(open('data/story.json',encoding='utf-8')); print('角色',len(d['characters'])); print('schema',d['meta']['schema'])"
```

**要求：角色 6，schema 3.0。**

---

## 三、端到端点击测试

```bash
cd C:\Users\MN\Documents\deepseek-harness\default-workspace\huilang-build
node e2e.js
```

**要求：`通过 25 / 25`，且「控制台无异常」这一项是 OK。**

---

## 四、游戏×软件融合测试

```bash
cd C:\Users\MN\Documents\deepseek-harness\default-workspace\huilang-build
node integration.js
```

**要求：`通过 14 / 14`。**

---

## 五、14 个页面全部可渲染

用无头浏览器逐个打开，检查 DOM 有内容：

```bash
# 先在 huilang 目录起本地服务
python -m http.server 8899 --bind 127.0.0.1
```

然后访问（每个都要有内容，不能是空白）：

| 地址 | 关键特征词 |
|---|---|
| `#home` | searchbar / grid8 |
| `#sos` | 12356 |
| `#breathe` | breath-circle |
| `#landing` | 5-4-3-2-1 |
| `#chat` | chatBox |
| `#echo` | echoInput |
| `#mood` | moodwords |
| `#see` | role |
| `#cbt` | three-col |
| `#test` | q-item |
| `#library` | kcard |
| `#grow` | bars |
| `#me` | hot |
| `play.html?c=liu-fang` | slide |

**要求：14 个全部有内容。**

---

## 六、品牌一致性（改名后必须检查）

```bash
cd C:\Users\MN\Documents\deepseek-harness\default-workspace\huilang
grep -rn "回廊" --include="*.html" --include="*.js" --include="*.json" --include="*.webmanifest" . | grep -v "^./dist"
```

**要求：产品代码里不应再有「回廊」字样（六个人物故事文本内的文学表达可以保留，但品牌名、标题、页脚、manifest 必须全部是「心链」）。**

---

## 七、开机动画

- [ ] 首次进入 `/` 时播放，10 秒左右
- [ ] 有跳过按钮，点任意处可跳过
- [ ] 播完后淡出进入首页，不会每次刷新都重播（`sessionStorage` 记住）
- [ ] 手机上不卡（帧率肉眼流畅）
- [ ] 不出现：粒子、代码雨、矩阵、发光球、科技蓝渐变

---

## 八、日志净化

工作日志页面（`qoder_session.html`）：

- [ ] 只显示**用户指令**和 **Qoder 的回复**，不显示工具调用细节
- [ ] 不出现 `deepseek`、`DSH`、`harness`、`default-workspace` 任何字样
- [ ] 不出现开发环境的绝对路径

---

## 九、交付前最后一眼

- [ ] 手机宽度（390px）下五个 tab 都能点、内容不溢出
- [ ] 桌面宽度（1440px）下侧栏 + 内容区正常
- [ ] 所有热线 `tel:` 链接在手机上可点
- [ ] 没有任何一个按钮点下去没反应

---

## 跑完怎么报

按这个格式贴结果：

```
一、语法检查      8/8 通过
二、数据完整性    角色 6 · schema 3.0
三、端到端        25/25
四、融合验证      14/14
五、页面渲染      14/14
六、品牌一致性    残留 0 处
七、开机动画      ✅
八、日志净化      ✅
九、交付检查      ✅
```
