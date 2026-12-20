# 给 Qoder 的完整交付说明

你好，这是「祎路繁花」的完整交付包，包含源码 + 凭据。

## 先看什么

1. **QODER_HANDOFF.md** —— 项目全貌、架构、待办、接手建议
2. **SENSITIVE-凭据清单.md** —— 服务器/域名/密钥/令牌全部真实值
3. **05-凭据（私密）/** —— SSH 私钥 + APK 签名文件
4. **04-运维文档/本地演示验证记录-2026-12-21.md** —— 本地演示的测试结果、启动命令、已验证接口与剩余缺口

## 代码在哪

- `01-服务端与前端/` —— 主代码（Node 服务 + 前端 + 控制台）
- `02-电脑端壳/` —— Windows 桌面壳（C# WebView2）
- `03-手机端壳/` —— Android APK 源码

## 怎么跑起来

```bash
cd 01-服务端与前端
cp .env.example .env      # 按 SENSITIVE-凭据清单 填真实值
cp config.example.json data/config.json
node start.mjs
```

## 服务器

按 SENSITIVE-凭据清单 第二节连接，目录在 `/home/temp-deploy/yilufanhua/`。

## 注意

- `index.html` / `companion.html` 是原作者的前端，**不要改动原有逻辑**，只能追加
- 人设文件是占位的，正式人设由项目负责人提供
- 服务器上还有别的站点（app/demo/chat），不要动

有问题随时问。
