$ErrorActionPreference = "Stop"
function Find-ScyllaExecutable {
    $roots = @($env:ProgramFiles, "$env:LOCALAPPDATA\Programs") | Where-Object { $_ -and (Test-Path $_) }
    foreach ($root in $roots) {
        $match = Get-ChildItem -Path $root -Filter "SCYLLA.exe" -File -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($match) { return $match }
    }
    throw "SCYLLA.exe was not found after installation."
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
if (-not (Test-Path $db)) { throw "The app did not create its local SQLite database on first launch." }
$msiUninstall = Start-Process -FilePath "msiexec.exe" -ArgumentList ('/x "{0}" /qn /norestart' -f $msi.FullName) -Wait -PassThru
if ($msiUninstall.ExitCode -notin @(0, 3010)) { throw "MSI uninstall failed with exit code $($msiUninstall.ExitCode)." }
if (-not (Test-Path $db)) { throw "Uninstall removed the user's local project database." }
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
