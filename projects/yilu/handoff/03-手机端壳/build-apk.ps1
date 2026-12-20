$ErrorActionPreference = "Continue"

# ===== 需要修改的配置 =====
$KS_PASS = "YOUR_KEYSTORE_PASSWORD"   # 签名密码（改成你的）
# ==========================
$BUILD = "C:\asdk\build-tools\34.0.0"
$PLATFORM = "C:\asdk\platforms\android-34\android.jar"
$JDK = "C:\Users\MN\Documents\deepseek-harness\default-workspace\build_tools\jdk-17.0.2"
$PROJ = "C:\Users\MN\Documents\deepseek-harness\default-workspace\apk-build"
$OUT = "$PROJ\build"

$env:JAVA_HOME = $JDK
$env:PATH = "$JDK\bin;$BUILD;$env:PATH"

Write-Host "=== clean ==="
Remove-Item $OUT -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$OUT\gen","$OUT\classes","$OUT\dex" | Out-Null

Write-Host "=== 2. aapt2 compile ==="
& "$BUILD\aapt2.exe" compile --dir "$PROJ\res" -o "$OUT\compiled.zip" 2>&1 | Select-Object -Last 3
if (-not (Test-Path "$OUT\compiled.zip")) { Write-Host "FAIL: resource compile"; exit 1 }

Write-Host "=== 3. aapt2 link ==="
& "$BUILD\aapt2.exe" link -o "$OUT\base.apk" -I $PLATFORM --manifest "$PROJ\AndroidManifest.xml" --java "$OUT\gen" --min-sdk-version 24 --target-sdk-version 34 --version-code 1 --version-name "1.0.0" "$OUT\compiled.zip" 2>&1 | Select-Object -Last 5
if (-not (Test-Path "$OUT\base.apk")) { Write-Host "FAIL: link"; exit 1 }

Write-Host "=== 4. javac ==="
$javaFiles = @()
$javaFiles += Get-ChildItem "$PROJ\src" -Recurse -Filter *.java | Select-Object -ExpandProperty FullName
$javaFiles += Get-ChildItem "$OUT\gen" -Recurse -Filter *.java | Select-Object -ExpandProperty FullName
& "$JDK\bin\javac.exe" -source 8 -target 8 -encoding UTF-8 -classpath $PLATFORM -d "$OUT\classes" $javaFiles 2>&1 | Select-Object -First 10
$classCount = (Get-ChildItem "$OUT\classes" -Recurse -Filter *.class -ErrorAction SilentlyContinue | Measure-Object).Count
Write-Host "classes: $classCount"
if ($classCount -eq 0) { Write-Host "FAIL: javac"; exit 1 }

Write-Host "=== 5. d8 ==="
$classFiles = Get-ChildItem "$OUT\classes" -Recurse -Filter *.class | Select-Object -ExpandProperty FullName
& "$BUILD\d8.bat" --lib $PLATFORM --min-api 24 --output "$OUT\dex" @classFiles 2>&1 | Select-Object -Last 5
if (-not (Test-Path "$OUT\dex\classes.dex")) { Write-Host "FAIL: d8"; exit 1 }

Write-Host "=== 6. pack dex ==="
Copy-Item "$OUT\base.apk" "$OUT\unsigned.apk" -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$OUT\unsigned.apk", 'Update')
$entry = $zip.CreateEntry("classes.dex", [System.IO.Compression.CompressionLevel]::Optimal)
$stream = $entry.Open()
$bytes = [System.IO.File]::ReadAllBytes("$OUT\dex\classes.dex")
$stream.Write($bytes, 0, $bytes.Length)
$stream.Close()
$zip.Dispose()

Write-Host "=== 7. zipalign ==="
& "$BUILD\zipalign.exe" -p -f 4 "$OUT\unsigned.apk" "$OUT\aligned.apk" 2>&1 | Select-Object -Last 2

Write-Host "=== 8. sign ==="
& "$BUILD\apksigner.bat" sign --ks "$PROJ\yff.keystore" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" --out "$OUT\yilufanhua.apk" "$OUT\aligned.apk" 2>&1 | Select-Object -Last 5

Write-Host "=== result ==="
if (Test-Path "$OUT\yilufanhua.apk") {
  $f = Get-Item "$OUT\yilufanhua.apk"
  Write-Host ("APK OK: " + [math]::Round($f.Length/1024, 1) + " KB")
} else {
  Write-Host "FAIL: APK not generated"
}
