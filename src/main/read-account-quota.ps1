$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$automation = [Windows.Automation.AutomationElement]
$scope = [Windows.Automation.TreeScope]::Descendants
$textOnly = [Windows.Automation.PropertyCondition]::new($automation::ControlTypeProperty, [Windows.Automation.ControlType]::Text)
$candidates = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0 -and ($_.ProcessName -match 'Antigravity' -or $_.MainWindowTitle -match 'Antigravity')
}
foreach ($proc in $candidates) {
    $window = $automation::FromHandle($proc.MainWindowHandle)
    $heading = [Windows.Automation.PropertyCondition]::new($automation::NameProperty, 'Models & Usage')
    if (!$window.FindFirst($scope, $heading)) { continue }
    $items = @()
    $family = ''
    $period = ''
    $duration = $null
    foreach ($element in $window.FindAll($scope, $textOnly)) {
        $name = $element.Current.Name
        switch -Regex ($name) {
            '^(Gemini\s+Models|Claude\s+and\s+GPT\s+models)$' { $family = $name; $period = ''; continue }
            '^(Weekly|Five[- ]Hour)\s+Limit\s+Remaining$' { $period = $Matches[1]; $duration = $null; continue }
            'refresh(?:es)? in (.+)' {
                $seconds = 0
                foreach ($unit in [regex]::Matches($Matches[1], '(\d+)\s*(day|hour|minute|second)s?')) {
                    $seconds += [int]$unit.Groups[1].Value * @{day=86400;hour=3600;minute=60;second=1}[$unit.Groups[2].Value.ToLower()]
                }
                if ($seconds -gt 0) { $duration = $seconds }
                continue
            }
            '^(\d+(?:\.\d+)?)%$' {
                if ($family -and $period) {
                    $items += @{ family=$family; period=$period; remainingPercent=[double]$Matches[1]; resetInSeconds=$duration }
                    $period = ''
                }
            }
        }
    }
    if ($items.Count) { ConvertTo-Json -InputObject @($items) -Compress; exit 0 }
}
