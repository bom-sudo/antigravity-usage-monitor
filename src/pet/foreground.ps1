
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class HunterWindows {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int left, top, right, bottom; }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out RECT rect, int size);
}
"@
[void][HunterWindows]::SetThreadDpiAwarenessContext([IntPtr](-4))
while ($true) {
  $hwnd = [HunterWindows]::GetForegroundWindow()
  $processId = [uint32]0
  [void][HunterWindows]::GetWindowThreadProcessId($hwnd,[ref]$processId)
  $rect = New-Object HunterWindows+RECT
  $result = [HunterWindows]::DwmGetWindowAttribute($hwnd,9,[ref]$rect,16)
  if ($result -eq 0 -and -not [HunterWindows]::IsZoomed($hwnd)) {
    [Console]::WriteLine("$processId,$($rect.left),$($rect.top),$($rect.right),$($rect.bottom)")
  } else {
    [Console]::WriteLine("0,0,0,0,0")
  }
  Start-Sleep -Milliseconds 800
}

