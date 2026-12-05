#Requires -Version 5.1
[CmdletBinding(DefaultParameterSetName = 'File')]
param(
    [Parameter(ParameterSetName = 'File')]
    [string] $Path = (Join-Path $PSScriptRoot 'nba-schedule.json'),

    [Parameter(Mandatory = $true, ParameterSetName = 'Preview')]
    [switch] $PublicPreview,

    [string] $TimeZoneId = [TimeZoneInfo]::Local.Id
)

$ErrorActionPreference = 'Stop'
$zone = [TimeZoneInfo]::FindSystemTimeZoneById($TimeZoneId)
if ($PublicPreview) {
    $response = Invoke-WebRequest -Uri 'https://parlay-api.com/v1/try/basketball_nba/odds' `
        -UseBasicParsing -TimeoutSec 15 -MaximumRedirection 0 -ErrorAction Stop
    if ($response.StatusCode -ne 200) { throw "NBA preview returned HTTP $($response.StatusCode)." }
    $json = $response.Content
} else {
    $json = Get-Content -LiteralPath $Path -Raw -Encoding UTF8
}

$convert = @{}
if ((Get-Command ConvertFrom-Json).Parameters.ContainsKey('DateKind')) {
    $convert.DateKind = 'String'
}
$board = ConvertFrom-Json -InputObject $json @convert
if ($board -isnot [pscustomobject] -or $board.sport_key -cne 'basketball_nba' -or
    $board.events -isnot [array] -or
    ($board.events_returned -isnot [int] -and $board.events_returned -isnot [long]) -or
    $board.events_returned -ne $board.events.Length) {
    throw 'Expected an NBA preview object with an events array and a matching events_returned count.'
}

function Read-Start($value) {
    if ($value -is [datetime]) {
        if ($value.Kind -ne [DateTimeKind]::Unspecified) { return [DateTimeOffset]$value }
        return
    }
    if ($value -isnot [string] -or $value -cnotmatch '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,7})?(Z|[+-]\d{2}:\d{2})$') { return }
    $parsed = [DateTimeOffset]::MinValue
    if ([DateTimeOffset]::TryParse($value, [cultureinfo]::InvariantCulture,
            [Globalization.DateTimeStyles]::None, [ref]$parsed)) { return $parsed }
}

$ids = @{}
$rows = foreach ($event in $board.events) {
    foreach ($field in @('id', 'away_team', 'home_team')) {
        if ($event.$field -isnot [string] -or [string]::IsNullOrWhiteSpace($event.$field)) {
            throw "A game is missing its $field."
        }
    }
    if ($event.sport_key -cne 'basketball_nba' -or $ids.ContainsKey($event.id) -or
        $event.home_team -eq $event.away_team) {
        throw 'A game has a conflicting sport, repeated event ID, or identical team names.'
    }
    $ids[$event.id] = $true
    $start = Read-Start $event.commence_time
    $startUtc = $null
    $startLocal = $null
    if ($null -ne $start) {
        $startUtc = $start.UtcDateTime.ToString("yyyy-MM-dd HH:mm 'UTC'", [cultureinfo]::InvariantCulture)
        $startLocal = [TimeZoneInfo]::ConvertTime($start, $zone).ToString('yyyy-MM-dd HH:mm zzz', [cultureinfo]::InvariantCulture)
    }
    [pscustomobject]@{
        EventId = $event.id
        Away = $event.away_team
        Home = $event.home_team
        ScheduledUtc = $startUtc
        ScheduledLocal = $startLocal
        TimeZone = $zone.Id
    }
}
if ($board.events.Length -eq 0) { Write-Verbose 'The preview contained zero events.' }
$rows | Where-Object { $null -ne $_ }
