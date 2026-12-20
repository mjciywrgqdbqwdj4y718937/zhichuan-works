# zhichuan.studio 领取与接入（学生包 0 元路线）

> 目标：GitHub Student Pack → Name.com 首年免费 `.studio` → CNAME/A 到 GitHub Pages → 自动 HTTPS → 免备案。
> 域名注册/学生认证必须账号本人完成；DNS、Pages 自定义域、HTTPS、作品集/Profile 更新由我接。

## 0. 已打开页面

- GitHub Student Developer Pack（专用 GitHub 窗口，已登录止川）：<https://education.github.com/pack>
- Name.com 搜索 `zhichuan.studio`（普通 Edge）：<https://www.name.com/domain/search/zhichuan.studio>
- 当前作品集：<https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/>

## 1. 你来做：学生认证（0 元）

1. 在 **GitHub Student Developer Pack** 窗口点 **Join GitHub Education / Get student benefits**，用 `@mjci...`（止川）登录。
2. 按页面提交学生证明：学校邮箱、学生证/在读证明、学信网等，以 GitHub 要求为准；提交后等审核（可能几分钟到几天）。
3. 审核通过后，在 Pack 页面找到 **Name.com** 权益 → 领取/Claim → 登录或注册 Name.com。
4. 搜 **`zhichuan.studio`**，确认 **首年免费**（学生权益）；只选域名本身，不加付费 add-on；如果要求绑卡验证，按页面走，注意别勾自动续费/付费项。**不要买错成其他后缀**。
5. 下单成功后，把「域名已到手」告诉我即可；**不用把 Name.com 密码发我**。

> 如果 GitHub Education 认证卡住/不通过，告诉我卡在哪，我们改走 Porkbun 直接买 `zhichuan.studio`（约 $11.84 首年）或 `.dev`（约 $8.75）。

## 2. 你来做：Name.com DNS（或截图我教你点）

在 Name.com → 域名 → Manage → DNS，添加/修改：

| 类型 | Host | 值 | 说明 |
|---|---|---|---|
| A | `@` | `185.199.108.153` | GitHub Pages |
| A | `@` | `185.199.109.153` | GitHub Pages |
| A | `@` | `185.199.110.153` | GitHub Pages |
| A | `@` | `185.199.111.153` | GitHub Pages |
| CNAME | `www` | `mjciywrgqdbqwdj4y718937.github.io` | 可选，www 跳转 |

删除原有的 parking / 默认 A / 冲突 CNAME。生效通常几分钟到几小时。

## 3. 我来做（域名一到手）

1. GitHub Pages API 设置 custom domain：`zhichuan.studio`；开启 **Enforce HTTPS**（Let's Encrypt 自动证书）。
2. 校验 `https://zhichuan.studio/` 200 / 字体 / 图片 / WebGL；`www` 跳转。
3. 更新：联系区「本站」→ `https://zhichuan.studio/`；Profile README / `zhichuan-works` homepage / README / DOMAIN-NOTES；阿里云镜像保留。
4. 如果 GitHub Pages 证书一直 pending（DNS 未生效），先等 DNS；必要时用 `dig`/`Resolve-DnsName` 查 A 记录。
5. 可选：Cloudflare / 阿里云香港镜像不需要；`.studio` 解析到 GitHub Pages 即免备案。

## 4. 备选（认证不通过时）

- Porkbun 直接买：`https://porkbun.com/checkout/search?q=zhichuan.studio`（约 $11.84 首年 / 续约约 $41.71）；或 `zhichuan.dev`（约 $8.75 首年 / 续约约 $12.87，长期最省）。
- 任何情况下都不建议用 `is-a.dev / eu.org / us.kg / DuckDNS / nip.io` 接商单；`.top/.xyz/.icu` 只做测试。
