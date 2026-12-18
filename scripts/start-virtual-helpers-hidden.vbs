Set sh = CreateObject("WScript.Shell")
sh.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""C:\VirtualHelpers\scripts\virtual-helpers-watchdog.ps1""", 0, False
