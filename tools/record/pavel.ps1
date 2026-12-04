# Озвучка голосом Microsoft Pavel (Windows OneCore, ru-RU, без интернета) через WinRT SpeechSynthesizer.
# Запускается из tools/record.mjs при --tts=pavel:
#   powershell -File tools/record/pavel.ps1 -Todo todo.json
# todo.json — [{ "file": "<имя>.wav", "text": "<фраза>" }]; WAV пишется рядом с todo.json как <имя>.raw.wav,
# формат приводит к 24 кГц моно record.mjs (ffmpeg).
param([string]$Todo)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Op($op, [Type]$t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(-1) | Out-Null; $task.Result }
$s = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like '*Pavel*' } | Select-Object -First 1
if (-not $v) { throw 'Microsoft Pavel voice is not installed' }
$s.Voice = $v
$dir = Split-Path -Parent (Resolve-Path $Todo)
$items = Get-Content -Raw -Encoding UTF8 $Todo | ConvertFrom-Json
foreach ($p in $items) {
  $stream = Wait-Op ($s.SynthesizeTextToStreamAsync($p.text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  $size = [int]$stream.Size
  $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
  $null = Wait-Op ($reader.LoadAsync($size)) ([uint32])
  $bytes = New-Object byte[] $size
  $reader.ReadBytes($bytes)
  [IO.File]::WriteAllBytes((Join-Path $dir ($p.file -replace '\.wav$', '.raw.wav')), $bytes)
}
