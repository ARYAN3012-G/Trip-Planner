# Daily teacher-data run, started by the "TripPilot teacher data" scheduled task.
# Continues the train split; once that is complete, does the test split, then builds the datasets.
# Each run stops by itself when the day's free AI quota is used up (exit code 2).
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
$py = "..\api\.venv\Scripts\python.exe"
$log = "data\generate.log"

function Write-Log($msg) { Add-Content -Path $log -Value "`n=== $(Get-Date -Format 'yyyy-MM-dd HH:mm') $msg ===" -Encoding utf8 }

Write-Log "daily run: train split"
& $py generate.py --split train --workers 2 --pause 3 *>> $log
if ($LASTEXITCODE -ne 0) { Write-Log "stopped (quota), will continue tomorrow"; exit $LASTEXITCODE }

Write-Log "train split complete: test split"
& $py generate.py --split test --workers 2 --pause 3 *>> $log
if ($LASTEXITCODE -ne 0) { Write-Log "stopped (quota), will continue tomorrow"; exit $LASTEXITCODE }

Write-Log "all teacher data done: building datasets"
& $py build_datasets.py *>> $log
New-Item -ItemType File -Force -Path "data\DONE" | Out-Null
Write-Log "finished"
