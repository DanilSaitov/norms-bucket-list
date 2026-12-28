# SessionStart hook (local machine only): make sure the portable PostgreSQL is running.
$bin  = "$env:LOCALAPPDATA\Programs\PostgreSQL17\pgsql\bin\pg_ctl.exe"
$data = "$env:LOCALAPPDATA\PostgreSQL17\data"
$log  = "$env:LOCALAPPDATA\PostgreSQL17\postgres.log"

if (-not (Test-Path $bin)) { exit 0 }

& $bin -D $data status *> $null
if ($LASTEXITCODE -ne 0) {
    & $bin -D $data -l $log -o "-p 5432 -c listen_addresses=localhost" start *> $null
    Write-Output "Started local PostgreSQL on port 5432."
} else {
    Write-Output "Local PostgreSQL is running on port 5432."
}
