# 域名选型笔记（2026-12）

> 为「止川」作品集 / 接商单用。价格是 2026-12 第三方比价与活动口径，下单前以官网结算页为准。

## 现在已具备

- **免费 HTTPS 主入口**：<https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/>（GitHub Pages，自动 HTTPS，**免 ICP 备案**）
- **阿里云镜像**：<http://101.37.64.151:8090/>（杭州 ECS，IP 端口；未备案域名不要直接挂 80/443）

## 免费 / 学生福利

| 方案 | 价格 | 适合 | 坑 |
|---|---|---|---|
| GitHub 学生包 → Namecheap `.me` | 首年免费 + 1 年 SSL；续约约 $23/年 | 学生首选，`zhichuan.me` 最像个人品牌 | 需学生认证；仅限在读 |
| GitHub 学生包 → Name.com `.studio/.live/.app/.dev/.software` | 首年免费 1 个 | `.studio` 适合作品集 | 续费先查（`.studio/.design` 常见 $40+） |
| GitHub 学生包 → `.TECH` | 首年免费；续约约 $60–79/年 | 只顶一年 | 续费贵，不做长期 |
| Cloudflare Pages `xxx.pages.dev` / GitHub Pages `username.github.io` | 0 元，自动 HTTPS | 过渡/临时 | 不是自有域名，不做永久门面；大陆速度实测 |
| is-a.dev / eu.org / us.kg / DuckDNS / nip.io | 0 元 | 个人实验/临时 | **条款不允许/不适合接商单**；不要用 |

## 首年便宜 / 长期

| 方案 | 价格（口径） | 判断 |
|---|---|---|
| Spaceship `.com` | 首年约 $9.68，续约约 $10.88 | 非学生首年性价比首选；可改 NS |
| Cloudflare Registrar `.com` | 约 $10.4–11.2/年（成本价，无续费跳价） | 长期最稳；必须用 CF DNS |
| 阿里云 `.com` | 活动约 ¥35 首年 / ¥95 续 | 支付宝/国内生态；实名；大陆托管需 ICP |
| Porkbun `.design/.studio/.dev` | `.design` 约 $9.8–10.8 首 / $46.86 续；`.studio` 约 $11.84 / $41.71；`.dev` 约 $8.75 / $12.87 | 设计向看 `.design`；先算 3 年账 |
| `.xyz/.top/.icu/.cyou` | 首年 ¥1–21；续费高（`.xyz` 约 ¥118，`.icu/.cyou` 约 ¥125） | 只测试；别做长期主域 |

## 推荐

1. **学生**：先领 GitHub Student Pack → Namecheap `.me`（免费 1 年 + SSL）或 Name.com `.studio`（免费 1 年，先查续费）。
2. **非学生/马上要**：GitHub Pages 的 `mjci...github.io/zhichuan-works/` 先顶着；想正式：Spaceship `.com`（首年 ~$9.68）或 Cloudflare `.com`（~$10–11/年）。
3. **接商单长期**：`.com`；设计向再考虑 `.studio/.design`；`.top/.xyz/.icu/.tech` 不做长期品牌。
4. **免备案**：域名 CNAME 到 GitHub Pages / Cloudflare Pages（海外）即可；未备案域名不要挂阿里云大陆 80/443。阿里云镜像继续用 IP:8090。

## 参考

- GitHub Student Pack: <https://education.github.com/pack>
- Name.com 学生包说明: <https://www.name.com/support/articles/360036364834-signing-up-for-github-student-developer-pack>
- is-a.dev Terms: <https://is-a.dev/terms>
- Cloudflare Registrar: <https://www.cloudflare.com/zh-cn/learning/dns/what-is-cloudflare-registrar/>
- 阿里云 ESA ¥1 域名活动: <https://help.aliyun.com/zh/edge-security-acceleration/esa/product-overview/esa-domain-registration-promotion>
- 阿里云域名: <https://wanwang.aliyun.com/domain/>

## 实测可用性（2026-12-21，DNS + RDAP 初筛）

| 域名 | 初筛结果 | 判断 |
|---|---|---|
| `zhichuan.studio` | NXDOMAIN；Identity Digital RDAP 404 | **很可能可注册；学生包可免费 1 年；设计向最推荐** |
| `zhichuan.me` | NXDOMAIN | **很可能可注册；学生包 Namecheap 免费 1 年** |
| `zhichuan.design` / `zhichuan.dev` / `zhichuan.top` / `zhichuan.xyz` / `zhichuan.site` / `zhichuan.online` / `zhichuan.art` | NXDOMAIN | 初筛像空着；下单前以注册商查询为准 |
| `zhichuan.com` | 已有 A 记录（120.53.232.91） | **已被注册，不要等** |

推荐顺序：**学生 → `zhichuan.studio`（Name.com 免费 1 年）或 `zhichuan.me`（Namecheap 免费 1 年）**；非学生 → **`zhichuan.dev`**（Porkbun 约 $8.75 首年 / $12.87 续，长期续费友好）或 `zhichuan.studio`（约 $11.84 首年 / $41.71 续）；`.com` 的 `zhichuan.com` 已被占。

> 我只做了可用性初筛，**没有注册/付款**；域名注册需要你的支付方式或学生认证。买好/领好后 CNAME 到 `mjciywrgqdbqwdj4y718937.github.io` 即可免备案 + 自动 HTTPS；我负责接。

## “香港免备案”与“国内可用”的真相（2026-12-21 实测/查价）

- **没有“免备案域名”这种后缀**；`.hk` 只是香港后缀，解析到大陆服务器照样要 ICP。免备案 = **主机/空间在香港或海外**。
- **本机实测**（你当前网络）：
  - GitHub Pages `https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/`：**200，约 0.51s**（免备案；线路/地区有波动，不保证每个客户都快）
  - 阿里云杭州镜像 `http://101.37.64.151:8090/`：**200，约 0.09s**（国内最快，但 IP 端口 / 要域名则需 ICP）
- **香港免备案（国内可用，较稳）**：
  - 阿里云香港轻量 2核1G / 40G / 30M峰值 / 1TB流量：促销约 **¥24/月、¥288/年**（续费约 ¥459/年；以购买页为准）；大陆访问延迟约 20–45ms；免备案。
  - 腾讯云香港轻量：配置相近，价格以官网为准；香港虚拟主机常见 **约 ¥168/年起**（线路/服务商差异大，选大厂/CN2/CMI 线路）。
  - 域名随便配：`zhichuan.studio` / `zhichuan.me` / `zhichuan.dev` / `.com` 等；CNAME/A 指到香港主机，**不用 ICP**。
  - 首年总成本参考：**香港主机 ¥168–288 + 域名 $9–12 ≈ ¥250–400/年**；比大陆备案多了主机钱，但省了 1–2 周备案。
- **国内最稳（大陆备案）**：继续用现有阿里云杭州 ECS + 买一个可备案域名（`.com/.cn/.top` 等；`.studio/.me/.dev` 是否可备案以阿里云备案页为准）→ 免费 ICP 备案 1–2 周 → 80/443 + HTTPS；速度最快、长期最稳；**当前 IP:8090 可先顶着**。
- **免费 + 免备案 + 国内可用**：当前 GitHub Pages 已经满足（实测 0.51s）；不保证所有地区/运营商，客户反馈慢再上香港主机或备案，二者选一即可。

**建议**：先用 **免费 GitHub Pages**（已上线）→ 域名买 `zhichuan.studio`（学生免费 / 非学生约 $11.84）CNAME 到 Pages，**免备案**；如果客户说慢/不稳定，再上 **阿里云香港轻量 ¥24/月** 做镜像或主站；不急着 ICP。要最稳国内访问再走备案。

