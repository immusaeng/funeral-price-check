# 매주 월요일 10:00 에 GenRank 답변을 누적하고 화면을 다시 만든다. 해제: Unregister-ScheduledTask GenRank-Collect
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless `"$node`" run-weekly.mjs" -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At 10:00
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 20)
Register-ScheduledTask -TaskName 'GenRank-Collect' -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Get-ScheduledTaskInfo 'GenRank-Collect' | Select-Object TaskName, NextRunTime
