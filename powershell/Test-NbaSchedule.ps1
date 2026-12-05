#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
$reader = Join-Path $PSScriptRoot 'Read-NbaSchedule.ps1'
$fixture = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'nba-schedule.json') -Raw
$script:calls = 0
$script:content = $fixture
$script:status = 200
function Invoke-WebRequest {
    param($Uri, [switch]$UseBasicParsing, $TimeoutSec, $MaximumRedirection, $ErrorAction)
    $script:calls++
    if ($Uri -cne 'https://parlay-api.com/v1/try/basketball_nba/odds' -or $MaximumRedirection -ne 0) {
        throw 'Unexpected request'
    }
    if ($script:status -ne 200) { throw "HTTP $script:status" }
    [pscustomobject]@{ StatusCode = 200; Content = $script:content }
}
function Check($ok, $label) {
    if (!$ok) { throw "Failed $label" }
    Write-Output "PASS $label"
}
$rows = @(& $reader -TimeZoneId 'Eastern Standard Time')
Check ($script:calls -eq 0 -and $rows.Count -eq 2) 'offline first run'
Check ($rows[0].EventId -eq 'fictional-comets-owls' -and $rows[0].ScheduledLocal -eq '2026-12-04 19:30 -05:00') 'previous evening in New York'
Check ($rows[1].ScheduledUtc -eq $null -and $rows[1].ScheduledLocal -eq $null) 'missing start remains blank'
$script:content = $fixture.Replace('2026-12-05T00:30:00Z','2026-07-04T20:30:00-04:00')
$rows = @(& $reader -PublicPreview -TimeZoneId 'Eastern Standard Time')
Check ($script:calls -eq 1 -and $rows[0].ScheduledLocal -eq '2026-07-04 20:30 -04:00' -and $rows[0].ScheduledUtc -eq '2026-07-05 00:30 UTC') 'summer offset and single preview request'
foreach ($clock in @('2026-12-05T00:30:00', '2030-02-30T05:00:00Z','unknown')) {
    $script:content = $fixture.Replace('2026-12-05T00:30:00Z',$clock)
    $rows = @(& $reader -PublicPreview -TimeZoneId 'UTC')
    Check ($null -eq $rows[0].ScheduledLocal) "unusable start $clock"
}
$script:content = '{"sport_key":"basketball_nba","events_returned":0,"events":[]}'
$rows = @(& $reader -PublicPreview)
Check ($rows.Count -eq 0) 'successful empty board'
foreach ($bad in @($fixture.Replace('"events_returned": 2','"events_returned": 5'),
                    $fixture.Replace('fictional-falcons-stars','fictional-comets-owls'),
                    $fixture.Replace('"away_team": "Falcons"','"away_team": ""'),
                    $fixture.Replace('basketball_nba','baseball_mlb'), '[]', 'invalid JSON')) {
    $script:content = $bad
    $failed = $false
    $received = @()
    try { & $reader -PublicPreview | ForEach-Object { $received += $_ } } catch { $failed = $true }
    Check ($failed -and $received.Count -eq 0) 'invalid board stopped before returning rows'
}
foreach ($status in @(403,429,503)) {
    $script:status = $status
    $prior = $script:calls
    $failed = $false
    try { $null = & $reader -PublicPreview } catch { $failed = $_.Exception.Message -eq "HTTP $status" }
    Check ($failed -and $script:calls -eq ($prior+1)) "one request for HTTP $status"
}
