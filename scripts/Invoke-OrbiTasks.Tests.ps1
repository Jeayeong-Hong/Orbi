$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/Invoke-OrbiTasks.ps1"
$fixture = Join-Path $script:OrbiRepoRoot ('.local/runner-tests-' + [guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $fixture -Force)
$relative = $fixture.Substring($script:OrbiRepoRoot.Length + 1)
$brief = Join-Path $fixture 'brief.txt'
$korean = [string][char]0xD55C + [char]0xAE00
[IO.File]::WriteAllText($brief, "Bounded test task. Korean: $korean.", [Text.UTF8Encoding]::new($false))
$planPath = Join-Path $fixture 'plan.json'
$script:passed = 0
function Assert-True($Condition, $Message) {
    if (-not $Condition) { throw $Message }
}
function Write-Plan($Plan) {
    [IO.File]::WriteAllText($planPath, ($Plan | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
}
function New-Plan {
    return @{ model = 'explicit-test-model'; tasks = @(
        @{ id = 'first'; brief = "$relative/brief.txt"; sandbox = 'read-only' },
        @{ id = 'second'; brief = "$relative/brief.txt"; sandbox = 'workspace-write' }
    ) }
}
function Test-Case($Name, [scriptblock]$Body) {
    & $Body
    $script:passed++
    Write-Host "PASS $Name"
}
function Assert-Rejected($Plan) {
    Write-Plan $Plan
    $rejected = $false
    try { $null = Read-OrbiTaskPlan $planPath } catch { $rejected = $true }
    Assert-True $rejected 'Expected plan rejection.'
}

Test-Case 'valid plan and validation without a process' {
    Write-Plan (New-Plan)
    $result = Invoke-OrbiTaskPlan -PlanPath $planPath -ValidateOnly
    Assert-True ($result.Status -eq 'validated' -and $result.TaskCount -eq 2) 'Validation result differs.'
}
Test-Case 'requires explicit model and tasks' {
    $p = New-Plan; $p.Remove('model'); Assert-Rejected $p
    $p = New-Plan; $p.model = ' '; Assert-Rejected $p
    $p = New-Plan; $p.model = 'model & injected'; Assert-Rejected $p
    $p = New-Plan; $p.model = "model`n"; Assert-Rejected $p
    $p = New-Plan; $p.tasks = @(); Assert-Rejected $p
    $p = New-Plan; $p.tasks = $p.tasks[0]; Assert-Rejected $p
    $p = New-Plan; $p.tasks = @(1..101 | ForEach-Object { $p.tasks[0] }); Assert-Rejected $p
}
Test-Case 'rejects duplicate or unsafe ids and unsupported sandbox' {
    $p = New-Plan; $p.tasks[1].id = 'FIRST'; Assert-Rejected $p
    $p = New-Plan; $p.tasks[0].id = '../escape'; Assert-Rejected $p
    $p = New-Plan; $p.tasks[0].sandbox = 'danger-full-access'; Assert-Rejected $p
    $p = New-Plan; $p.tasks[0].sandbox = @('read-only'); Assert-Rejected $p
}
Test-Case 'rejects absolute, missing and escaping briefs' {
    $p = New-Plan; $p.tasks[0].brief = $brief; Assert-Rejected $p
    $p = New-Plan; $p.tasks[0].brief = '../outside.txt'; Assert-Rejected $p
    $p = New-Plan; $p.tasks[0].brief = "$relative/missing.txt"; Assert-Rejected $p
    $p = New-Plan; $p.tasks[0].brief = $relative; Assert-Rejected $p
}
Test-Case 'rejects CMD metacharacter paths before invoking the shim' {
    Assert-OrbiCmdPath $script:OrbiRepoRoot
    Assert-OrbiCmdPath 'C:\safe directory\codex.cmd'
    foreach ($character in @('&', '|', '<', '>', '^', '%', '!', '(', ')', '"', "`r", "`n")) {
        $rejected = $false
        try { Assert-OrbiCmdPath ("C:\unsafe${character}directory\codex.cmd") } catch { $rejected = $true }
        Assert-True $rejected 'A CMD metacharacter path was accepted.'
    }
}

# The seam replaces only native process execution; production plan/status code runs unchanged.
$script:calls = @()
$script:fakeExit = 0
$script:omitFinal = $false
function Invoke-OrbiCodex {
    param($Prompt, $Model, $Sandbox, $FinalPath, $StdoutPath, $StderrPath)
    $script:calls += @{ Prompt = $Prompt; Model = $Model; Sandbox = $Sandbox; FinalPath = $FinalPath }
    [IO.File]::WriteAllText($StdoutPath, '{"type":"test"}')
    [IO.File]::WriteAllText($StderrPath, '')
    if (-not $script:omitFinal) { [IO.File]::WriteAllText($FinalPath, 'Bounded summary.') }
    return $script:fakeExit
}
Test-Case 'sequential tasks preserve model and sandbox with distinct artifacts' {
    Write-Plan (New-Plan)
    $result = Invoke-OrbiTaskPlan $planPath
    Assert-True ($result.Status -eq 'completed' -and $script:calls.Count -eq 2) 'Both tasks should complete.'
    Assert-True ($script:calls[0].Model -eq 'explicit-test-model') 'Model was changed.'
    Assert-True ($script:calls[1].Sandbox -eq 'workspace-write') 'Sandbox was changed.'
    Assert-True ($script:calls[0].FinalPath -ne $script:calls[1].FinalPath) 'Artifacts overlap.'
    Assert-True ($script:calls[0].Prompt.Contains($korean)) 'Brief encoding was lost.'
    Assert-True (-not $script:calls[1].Prompt.Contains('Bounded summary.')) 'Previous output entered next context.'
    $status = Get-Content -Raw -Encoding UTF8 (Join-Path $result.RunDirectory 'status.json') | ConvertFrom-Json
    Assert-True ($status.tasks[1].status -eq 'completed') 'Manifest was not saved.'
    $script:lastRun = $result.RunDirectory
}
Test-Case 'each run has a unique artifact directory' {
    $result = Invoke-OrbiTaskPlan $planPath
    Assert-True ($result.RunDirectory -ne $script:lastRun) 'Run directories overlap.'
}
Test-Case 'nonzero exit stops before the next task and saves failure' {
    $script:calls = @(); $script:fakeExit = 7
    $failed = $false
    try { $null = Invoke-OrbiTaskPlan $planPath } catch { $failed = $true }
    Assert-True ($failed -and $script:calls.Count -eq 1) 'Failed task did not stop the plan.'
    $run = Split-Path $script:calls[0].FinalPath
    $status = Get-Content -Raw -Encoding UTF8 (Join-Path $run 'status.json') | ConvertFrom-Json
    Assert-True ($status.status -eq 'failed' -and $status.tasks[0].exitCode -eq 7) 'Exit failure was not recorded.'
    Assert-True ($status.tasks[1].status -eq 'skipped') 'Later task was not skipped.'
}
Test-Case 'missing final answer stops before the next task' {
    $script:calls = @(); $script:fakeExit = 0; $script:omitFinal = $true
    $failed = $false
    try { $null = Invoke-OrbiTaskPlan $planPath } catch { $failed = $true }
    Assert-True ($failed -and $script:calls.Count -eq 1) 'Missing final answer was accepted.'
}
Write-Host "$script:passed tests passed. Ignored fixtures: $fixture"
