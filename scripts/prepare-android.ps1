$ErrorActionPreference = 'Stop'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$mainActivity = Get-ChildItem './android/app/src/main/java' -Filter 'MainActivity.java' -Recurse | Select-Object -First 1
if (-not $mainActivity) { throw 'لم أجد MainActivity.java داخل مشروع Android.' }

$mainText = [System.IO.File]::ReadAllText($mainActivity.FullName)
$packageMatch = [regex]::Match($mainText, '(?m)^package\s+([A-Za-z0-9_.]+)')
if (-not $packageMatch.Success) { throw 'تعذر تحديد package من MainActivity.' }
$packageName = $packageMatch.Groups[1].Value

$pluginSource = './android-native-template/app/src/main/java/com/shawarmaplus/app/ThermalPrinterPlugin.java'
if (-not (Test-Path $pluginSource)) { throw "ملف إضافة الطابعة غير موجود: $pluginSource" }
$pluginText = [System.IO.File]::ReadAllText((Resolve-Path $pluginSource).Path)
$pluginText = $pluginText -replace '(?m)^package\s+com\.shawarmaplus\.app', "package $packageName"
$targetPlugin = Join-Path $mainActivity.DirectoryName 'ThermalPrinterPlugin.java'
[System.IO.File]::WriteAllText($targetPlugin, $pluginText, $utf8NoBom)

if ($mainText -notmatch 'registerPlugin\s*\(\s*ThermalPrinterPlugin\.class\s*\)') {
    $mainText = $mainText -replace 'public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{', @'
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(ThermalPrinterPlugin.class);
        super.onCreate(savedInstanceState);
    }
'@
}
[System.IO.File]::WriteAllText($mainActivity.FullName, $mainText, $utf8NoBom)

$manifest = './android/app/src/main/AndroidManifest.xml'
$manifestPath = (Resolve-Path $manifest).Path
$manifestText = [System.IO.File]::ReadAllText($manifestPath)
$permissions = @(
    '    <uses-permission android:name="android.permission.INTERNET" />',
    '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />'
)
foreach ($permission in $permissions) {
    $name = [regex]::Match($permission, 'android:name="([^"]+)"').Groups[1].Value
    if ($manifestText -notmatch [regex]::Escape($name)) {
        $manifestText = $manifestText -replace '<manifest([^>]*)>', "<manifest`$1>`r`n$permission"
    }
}
[System.IO.File]::WriteAllText($manifestPath, $manifestText, $utf8NoBom)

Write-Host 'تم تركيب إضافة الطابعة الأصلية بلغة Java وتسجيلها في MainActivity.' -ForegroundColor Green
