# 修复 Steam++（Watt Toolkit）把 github.com 指到 127.0.0.1 导致浏览器打不开 GitHub 的问题。
# 需要以管理员身份运行；只改 hosts 里的 github 相关行，不动 Steam 其他加速项。
# 注意：Steam++ 若开着 GitHub 加速，可能再次写回 hosts；建议先在 Steam++ 里关闭 "GitHub" 加速，或退出加速器再运行本脚本。
$ErrorActionPreference = 'Stop'
$hosts = 'C:\Windows\System32\drivers\etc\hosts'
$backup = Join-Path $env:USERPROFILE ("hosts.backup-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".bak")
Copy-Item -LiteralPath $hosts -Destination $backup -Force
$lines = Get-Content -LiteralPath $hosts -Encoding UTF8
$kept = @()
$removed = 0
foreach ($line in $lines) {
  if ($line -match '^\s*127\.0\.0\.1\s+.*(github|ghcr|githubusercontent|githubassets)' -or
      $line -match '^\s*::1\s+.*(github|ghcr|githubusercontent|githubassets)') {
    $removed++
    continue
  }
  $kept += $line
}
Set-Content -LiteralPath $hosts -Value $kept -Encoding ASCII
ipconfig /flushdns | Out-Null
Write-Host "已备份 hosts -> $backup"
Write-Host "已移除 GitHub 相关 hosts 条目: $removed 条"
Write-Host "现在 github.com 解析:"
try { Resolve-DnsName github.com -ErrorAction Stop | Where-Object { $_.Type -eq 'A' } | Select-Object -First 3 Name,IPAddress | Format-Table -AutoSize } catch { Write-Host "解析失败: $($_.Exception.Message)" }
Write-Host "请重新打开浏览器访问 https://github.com ；若仍被指回 127.0.0.1，请先在 Steam++ 关闭 GitHub 加速/退出加速器再运行。"
