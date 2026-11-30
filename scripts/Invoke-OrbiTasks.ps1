[CmdletBinding()]
param([string]$PlanPath, [switch]$ValidateOnly)

$script:OrbiRepoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\', '/')

function Assert-OrbiPlainPath {
    param([string]$Path)
    # Resolve-Path alone does not resolve junction targets. Reject reparse traversal.
    $cursor = $Path
    while ($cursor -and $cursor.Length -ge $script:OrbiRepoRoot.Length) {
        if (Test-Path -LiteralPath $cursor) {
            $item = Get-Item -LiteralPath $cursor -Force -ErrorAction Stop
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                throw 'Symlink/junction traversal is unsupported.'
            }
        }
        if ($cursor -eq $script:OrbiRepoRoot) { break }
        $cursor = Split-Path -Parent $cursor
    }
}

function Read-OrbiTaskPlan {
    param([Parameter(Mandatory)][string]$Path)
    $plan = Get-Content -LiteralPath $Path -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    if ($plan.model -isnot [string] -or $plan.model -cnotmatch '\A[A-Za-z0-9][A-Za-z0-9._:-]{0,99}\z') {
        throw 'Plan requires an explicit model identifier (letters, numbers, dot, underscore, colon, hyphen).'
    }
    if ($plan.tasks -isnot [array] -or $plan.tasks.Count -lt 1 -or $plan.tasks.Count -gt 100) {
        throw 'Plan tasks must be an array containing 1 to 100 tasks.'
    }
    $ids = @{}
    $tasks = foreach ($task in $plan.tasks) {
        if ($task.id -isnot [string] -or $task.id -cnotmatch '\A[A-Za-z0-9][A-Za-z0-9_-]{0,63}\z' -or $ids.ContainsKey($task.id)) {
            throw 'Task ids must be unique (case-insensitive), 1-64 letters/numbers/underscores/hyphens.'
        }
        $ids[$task.id] = $true
        if ($task.sandbox -isnot [string] -or $task.sandbox -cnotin @('read-only', 'workspace-write')) {
            throw 'Unsupported task sandbox.'
        }
        if ($task.brief -isnot [string] -or [string]::IsNullOrWhiteSpace($task.brief) -or [IO.Path]::IsPathRooted($task.brief)) {
            throw 'Task brief must be a repository-relative file path.'
        }
        $briefPath = [IO.Path]::GetFullPath((Join-Path $script:OrbiRepoRoot $task.brief))
        if (-not $briefPath.StartsWith($script:OrbiRepoRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
            throw 'Task brief escapes the repository.'
        }
        Assert-OrbiPlainPath $briefPath
        if (-not (Test-Path -LiteralPath $briefPath -PathType Leaf)) { throw 'Task brief file does not exist.' }
        $brief = [IO.File]::ReadAllText($briefPath, [Text.Encoding]::UTF8)
        if ([string]::IsNullOrWhiteSpace($brief)) { throw 'Task brief must not be empty.' }
        [pscustomobject]@{ id = $task.id; sandbox = $task.sandbox; brief = $task.brief; prompt = $brief }
    }
    return [pscustomobject]@{ model = $plan.model; tasks = @($tasks) }
}

function Assert-OrbiCmdPath {
    param([Parameter(Mandatory)][string]$Path)
    # A .cmd shim reparses its arguments through CMD, even with an argument array.
    if ($Path -match '[&|<>^%!()"\r\n]') {
        throw 'CMD metacharacters in runner or executable paths are unsupported.'
    }
}

function Invoke-OrbiCodex {
    param($Prompt, $Model, $Sandbox, $FinalPath, $StdoutPath, $StderrPath)
    $command = Get-Command codex.cmd -CommandType Application -ErrorAction Stop
    foreach ($path in @($script:OrbiRepoRoot, $command.Source, $FinalPath, $StdoutPath, $StderrPath)) {
        Assert-OrbiCmdPath $path
    }
    $arguments = @('exec', '--ephemeral', '--json', '--sandbox', $Sandbox,
        '--output-last-message', $FinalPath, '-C', $script:OrbiRepoRoot, '-m', $Model, '-')
    # cmd shim avoids the installation's codex.ps1. Arguments and stdin are separate.
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $ErrorActionPreference = 'Continue' # Native stderr must not terminate before exit is recorded.
    $previousEncoding = [Console]::OutputEncoding
    try {
        [Console]::OutputEncoding = $OutputEncoding
        $Prompt | & $command.Source @arguments 2> $StderrPath | Out-File -LiteralPath $StdoutPath -Encoding UTF8
        return $LASTEXITCODE
    } finally { [Console]::OutputEncoding = $previousEncoding }
}

function Save-OrbiRunStatus {
    param($Manifest, [string]$Directory)
    [IO.File]::WriteAllText((Join-Path $Directory 'status.json'),
        ($Manifest | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
}

function Invoke-OrbiTaskPlan {
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$PlanPath, [switch]$ValidateOnly)
    $ErrorActionPreference = 'Stop'
    $plan = Read-OrbiTaskPlan $PlanPath
    if ($ValidateOnly) {
        return [pscustomobject]@{ Status = 'validated'; Model = $plan.model; TaskCount = $plan.tasks.Count }
    }
    $runDirectory = Join-Path $script:OrbiRepoRoot ('.local/agent-runs/' +
        [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ') + '-' + [guid]::NewGuid().ToString('N'))
    Assert-OrbiPlainPath $runDirectory
    [void](New-Item -ItemType Directory -Path $runDirectory -Force)
    $manifest = [ordered]@{
        status = 'running'; model = $plan.model; startedAt = [DateTime]::UtcNow.ToString('o'); completedAt = $null
        tasks = @($plan.tasks | ForEach-Object {
            [ordered]@{ id = $_.id; sandbox = $_.sandbox; status = 'pending'; exitCode = $null; failure = $null }
        })
    }
    Save-OrbiRunStatus $manifest $runDirectory
    for ($index = 0; $index -lt $plan.tasks.Count; $index++) {
        $task = $plan.tasks[$index]
        $status = $manifest.tasks[$index]
        $prefix = Join-Path $runDirectory ('{0:D3}-{1}' -f ($index + 1), $task.id)
        $finalPath = $prefix + '.final.txt'
        $status.status = 'running'
        Save-OrbiRunStatus $manifest $runDirectory
        $prompt = @"
You are a bounded Orbi worker in a fresh, ephemeral CLI process.
Read AGENTS.override.md, AGENTS.md, docs/harness/workflow.md, docs/harness/review.md,
docs/AGENT_WORKFLOW.md and the task's relevant approved requirements/plans before work.
Obey project rules and the brief's file ownership. Preserve existing user changes.
Do not delegate or start additional agents. Do not mutate Git, branches, or worktrees.
Do not push, write remote resources, deploy, change global settings, or alter Harness-managed files.
Only the following task brief is supplied; no previous task conversation or logs are supplied.
Return a concise summary (normally <=15 lines): changed files, decisions, actual checks and limitations.

TASK BRIEF:
$($task.prompt)
"@
        try {
            $status.exitCode = Invoke-OrbiCodex -Prompt $prompt -Model $plan.model -Sandbox $task.sandbox `
                -FinalPath $finalPath -StdoutPath ($prefix + '.stdout.jsonl') -StderrPath ($prefix + '.stderr.log')
            if ($status.exitCode -ne 0) { $status.failure = 'nonzero-exit'; throw 'CLI returned a nonzero exit.' }
            if (-not (Test-Path -LiteralPath $finalPath -PathType Leaf) -or
                [string]::IsNullOrWhiteSpace([IO.File]::ReadAllText($finalPath))) {
                $status.failure = 'missing-final-message'; throw 'CLI did not produce a final message.'
            }
            $status.status = 'completed'
        } catch {
            $status.status = 'failed'
            if (-not $status.failure) { $status.failure = 'process-error' }
            $manifest.status = 'failed'
            foreach ($remaining in $manifest.tasks) {
                if ($remaining.status -eq 'pending') { $remaining.status = 'skipped' }
            }
            $manifest.completedAt = [DateTime]::UtcNow.ToString('o')
            Save-OrbiRunStatus $manifest $runDirectory
            throw "Task '$($task.id)' failed ($($status.failure)). Artifacts: $runDirectory"
        }
        Save-OrbiRunStatus $manifest $runDirectory
    }
    $manifest.status = 'completed'
    $manifest.completedAt = [DateTime]::UtcNow.ToString('o')
    Save-OrbiRunStatus $manifest $runDirectory
    return [pscustomobject]@{ Status = 'completed'; RunDirectory = $runDirectory; TaskCount = $plan.tasks.Count }
}

if ($MyInvocation.InvocationName -ne '.') {
    if ([string]::IsNullOrWhiteSpace($PlanPath)) { throw 'Usage: Invoke-OrbiTasks.ps1 -PlanPath <plan.json> [-ValidateOnly]' }
    Invoke-OrbiTaskPlan -PlanPath $PlanPath -ValidateOnly:$ValidateOnly
}
