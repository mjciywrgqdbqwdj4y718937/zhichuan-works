# 生成 APK 签名密钥（keystore）

> 交付包里不包含真实 keystore（已脱敏移除）。
> 首次构建 APK 前需要生成自己的签名密钥。

## 前置

- 安装 JDK 17（Temurin 或 OpenJDK 均可）
- 确保 `keytool` 可用（JDK 的 bin 目录）

## 生成

```powershell
# 1. 设置变量（改成你的）
$JDK = "C:\path\to\jdk-17"
$KS_PASS = "your-strong-password"

# 2. 生成 keystore（有效期 10000 天）
& "$JDK\bin\keytool.exe" -genkeypair `
  -keystore yff.keystore `
  -alias yff `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000 `
  -storepass $KS_PASS `
  -keypass $KS_PASS `
  -dname "CN=YiluFanhua, OU=App, O=YFF, L=Chengdu, ST=Sichuan, C=CN"
```

## 验证

```powershell
& "$JDK\bin\keytool.exe" -list -keystore yff.keystore -storepass $KS_PASS
```

## 重要提醒

1. **keystore 必须妥善保存**：丢失后无法更新已发布的应用（Android 要求同一签名）
2. **密码不要提交到仓库**：用环境变量或本地配置
3. **不要泄露给他人**：谁有 keystore + 密码，谁就能发布"你的"更新

## 构建 APK

```powershell
# 修改 build-apk.ps1 顶部的 $KS_PASS
powershell -File build-apk.ps1
```
