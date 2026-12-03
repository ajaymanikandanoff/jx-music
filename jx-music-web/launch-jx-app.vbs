Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)

' Check if JX Music server is already listening on 4310
Function IsServerUp()
  On Error Resume Next
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  http.setTimeouts 400, 400, 400, 400
  http.open "GET", "http://127.0.0.1:4310/api/health", False
  http.send
  If Err.Number = 0 And http.status = 200 Then
    IsServerUp = True
  Else
    IsServerUp = False
  End If
  On Error GoTo 0
End Function

If Not IsServerUp() Then
  shell.CurrentDirectory = appDir
  shell.Run "cmd /c node """ & appDir & "\server\index.js""", 0, False
  Dim i
  For i = 1 To 25
    WScript.Sleep 200
    If IsServerUp() Then Exit For
  Next
End If

' Launch in standalone app window (Chrome first, then Microsoft Edge)
Dim chrome1, chrome2, edge1, edge2, browserCmd
chrome1 = shell.ExpandEnvironmentStrings("%ProgramFiles%\Google\Chrome\Application\chrome.exe")
chrome2 = shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe")
edge1 = shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe")
edge2 = shell.ExpandEnvironmentStrings("%ProgramFiles%\Microsoft\Edge\Application\msedge.exe")

If fso.FileExists(chrome1) Then
  browserCmd = """" & chrome1 & """ --app=http://127.0.0.1:4310"
ElseIf fso.FileExists(chrome2) Then
  browserCmd = """" & chrome2 & """ --app=http://127.0.0.1:4310"
ElseIf fso.FileExists(edge1) Then
  browserCmd = """" & edge1 & """ --app=http://127.0.0.1:4310"
ElseIf fso.FileExists(edge2) Then
  browserCmd = """" & edge2 & """ --app=http://127.0.0.1:4310"
Else
  browserCmd = "http://127.0.0.1:4310"
End If

shell.Run browserCmd, 1, False
