$ErrorActionPreference = "Stop"

function Find-ScyllaExecutable {
    $uninstallRoots = @(
        "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*"
    )
    $entries = Get-ItemProperty -Path $uninstallRoots -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName -like "*SCYLLA*" }
    foreach ($entry in $entries) {
        if ($entry.DisplayIcon) {
            $iconPath = ($entry.DisplayIcon -replace ",\d+$", "").Trim('"')
            if (Test-Path $iconPath -PathType Leaf) { return Get-Item $iconPath }
        }
        if ($entry.InstallLocation) {
            foreach ($name in @("scylla.exe", "SCYLLA.exe")) {
                $candidate = Join-Path $entry.InstallLocation $name
                if (Test-Path $candidate -PathType Leaf) { return Get-Item $candidate }
            }
        }
    }
    $candidates = @(
        (Join-Path $env:ProgramFiles "SCYLLA/scylla.exe"),
        (Join-Path $env:LOCALAPPDATA "Programs/SCYLLA/scylla.exe"),
        (Join-Path $env:LOCALAPPDATA "SCYLLA/scylla.exe"),
        (Join-Path $env:ProgramFiles "SCYLLA/SCYLLA.exe"),
        (Join-Path $env:LOCALAPPDATA "Programs/SCYLLA/SCYLLA.exe")
    )
    foreach ($candidate in $candidates) {
        if (Test-Path $candidate -PathType Leaf) { return Get-Item $candidate }
    }
    throw "SCYLLA.exe was not found. Installed app registry entries: $($entries.Count)."
}

function Test-InstalledApp {
    param([System.IO.FileInfo]$Executable)
    $process = Start-Process -FilePath $Executable.FullName -PassThru
    Start-Sleep -Seconds 5
    $process.Refresh()
    if ($process.HasExited) { throw "SCYLLA exited during the Windows launch smoke test." }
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
if (-not (Test-Path $db)) { throw "The app did not create its local SQLite database on first launch. Expected: $db" }

$msiUninstall = Start-Process -FilePath "msiexec.exe" -ArgumentList ('/x "{0}" /qn /norestart' -f $msi.FullName) -Wait -PassThru
if ($msiUninstall.ExitCode -notin @(0, 3010)) { throw "MSI uninstall failed with exit code $($msiUninstall.ExitCode)." }
if (-not (Test-Path $db)) { throw "MSI uninstall removed the user's local project database." }

$nsisInstall = Start-Process -FilePath $nsis.FullName -ArgumentList "/S" -Wait -PassThru
if ($nsisInstall.ExitCode -ne 0) { throw "NSIS installation failed with exit code $($nsisInstall.ExitCode)." }
$app = Find-ScyllaExecutable
Test-InstalledApp -Executable $app
$uninstaller = Join-Path $app.DirectoryName "uninstall.exe"
if (-not (Test-Path $uninstaller)) { throw "NSIS uninstaller was not installed beside the application." }
$nsisUninstall = Start-Process -FilePath $uninstaller -ArgumentList "/S" -Wait -PassThru
if ($nsisUninstall.ExitCode -ne 0) { throw "NSIS uninstall failed with exit code $($nsisUninstall.ExitCode)." }
if (-not (Test-Path $db)) { throw "NSIS uninstall removed the user's local project database." }
Write-Host "MSI and NSIS install/launch/uninstall smoke tests passed. Local database was preserved."
