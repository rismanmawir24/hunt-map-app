Option Explicit

Dim shell
Set shell = CreateObject("WScript.Shell")

' Elevate if not already elevated (relaunch self with 'runas')
If WScript.Arguments.Count = 0 Then
  CreateObject("Shell.Application").ShellExecute "wscript.exe", _
    """" & WScript.ScriptFullName & """ elevated", "", "runas", 1
  WScript.Quit
End If

' Get current directory of this script
Dim currentDir
currentDir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)

' Build command to run the ensure script
Dim command
command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -Command " _
  & """cd '" & currentDir & "'; .\\ensure-auto-start-all.ps1"""

' Run the command (normal window, do not wait)
shell.Run command, 1, False

Set shell = Nothing

