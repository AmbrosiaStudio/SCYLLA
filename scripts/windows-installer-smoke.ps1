$ErrorActionPreference = "Stop"

function Get-ScyllaRegistryEntries {
    $keys = @(
        "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*"
    )
    foreach ($key in $keys) {
        Get-ItemProperty $key -ErrorAction SilentlyContinue |
            Where-Object { $_.DisplayName -and $_.DisplayName -match "^SCYLLA" }
    }
}

function Find-ScyllaExecutable {
    $entries = @(Get-ScyllaRegistryEntries)
    foreach ($entry in $entries) {
        if ($entry.InstallLocation -and (Test-Path $entry.InstallLocation)) {
            foreach ($name in @("scylla.exe", "SCYLLA.exe")) {
                $candidate = Join-Path $entry.InstallLocation $name
                if (Test-Path $candidate -PathType Leaf) { return Get-Item $candidate }
            }
            $nested = Get-ChildItem -Path $entry.InstallLocation -Filter "scylla.exe" -File -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($nested) { return $nested }
        }
        if ($entry.DisplayIcon) {
            $iconPath = ($entry.DisplayIcon -replace '^"([^"]+)".*$', '$1')
            if (Test-Path $iconPath -PathType Leaf) { return Get-Item $iconPath }
        }
    }

    $roots = @(
        $env:ProgramFiles,
        ${env:ProgramFiles(x86)},
        (Join-Path $env:LOCALAPPDATA "Programs"),
        (Join-Path $env:LOCALAPPDATA "SCYLLA")
    ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique

    foreach ($root in $roots) {
        $match = Get-ChildItem -Path $root -Filter "scylla.exe" -File -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($match) { return $match }
    }

    $registered = $entries | ForEach-Object { $_.InstallLocation } | Where-Object { $_ }
    throw "scylla.exe was not found. Registered install locations: $($registered -join '; ')"
}

function Test-InstalledApp {
    param([System.IO.FileInfo]$Executable)
    Write-Host "Launching installed app: $($Executable.FullName)"
    $process = Start-Process -FilePath $Executable.FullName -PassThru
    Start-Sleep -Seconds 8
    $process.Refresh()
    if ($process.HasExited) { throw "SCYLLA exited during the Windows launch smoke test (code $($process.ExitCode))." }
    Stop-Process -Id $process.Id -Force
}

$bundle = Join-Path $PWD "src-tauri/target/release/bundle"
$msi = Get-ChildItem (Join-Path $bundle "msi") -Filter "*.msi" -File | Select-Object -First 1
$nsis = Get-ChildItem (Join-Path $bundle "nsis") -Filter "*.exe" -File | Select-Object -First 1
if (-not $msi -or -not $nsis) { throw "Both MSI and NSIS installers must be present." }

$msiInstall = Start-Process -FilePath "msiexec.exe" -ArgumentList ('/i "{0}" /qn /norestart' -f $msi.FullName) -Wait -PassThru
if ($msiInstall.ExitCode -notin @(0, 3010)) { throw "MSI installation failed with exit code $($msiInstall.ExitCode)." }
$app = Find-ScyllaExecutable
Test-InstalledApp -Executable $app

$db = Join-Path $env:APPDATA "studio.ambrosia.scylla/scylla.sqlite3"
for ($attempt = 0; $attempt -lt 20 -and -not (Test-Path $db); $attempt++) { Start-Sleep -Seconds 1 }
if (-not (Test-Path $db)) {
    $discovered = Get-ChildItem -Path $env:APPDATA -Filter "scylla.sqlite3" -File -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($discovered) { $db = $discovered.FullName }
}
if (-not (Test-Path $db)) { throw "The app did not create its local SQLite database on first launch under $env:APPDATA. Check app setup and application identifier." }

$msiUninstall = Start-Process -FilePath "msiexec.exe" -ArgumentList ('/x "{0}" /qn /norestart' -f $msi.FullName) -Wait -PassThru
if ($msiUninstall.ExitCode -notin @(0, 3010)) { throw "MSI uninstall failed with exit code $($msiUninstall.ExitCode)." }
if (-not (Test-Path $db)) { throw "MSI uninstall removed the user's local project database." }

$nsisInstall = Start-Process -FilePath $nsis.FullName -ArgumentList "/S" -Wait -PassThru
if ($nsisInstall.ExitCode -ne 0) { throw "NSIS installation failed with exit code $($nsisInstall.ExitCode)." }
$app = Find-ScyllaExecutable
Test-InstalledApp -Executable $app

$uninstaller = Get-ChildItem -Path $app.DirectoryName -Filter "uninstall*.exe" -File -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $uninstaller) { throw "NSIS uninstaller was not found beside $($app.FullName)." }
$nsisUninstall = Start-Process -FilePath $uninstaller.FullName -ArgumentList "/S" -Wait -PassThru
if ($nsisUninstall.ExitCode -ne 0) { throw "NSIS uninstall failed with exit code $($nsisUninstall.ExitCode)." }
if (-not (Test-Path $db)) { throw "NSIS uninstall removed the user's local project database." }

Write-Host "MSI and NSIS install/launch/uninstall smoke tests passed. Local database was preserved."
