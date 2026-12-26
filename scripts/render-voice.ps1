$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
New-Item -ItemType Directory -Force .scratch | Out-Null
$speaker=New-Object System.Speech.Synthesis.SpeechSynthesizer
$speaker.SelectVoice("Microsoft David Desktop")
$speaker.Rate=-1
$clips = [ordered]@{
 close="Everyone, close your eyes."
 meet="Mafia, open your eyes. Find one another."
 kill="Mafia, open your eyes. Agree on one victim and point to them."
 boss="Godfather, raise your thumb."
 sleep="Close your eyes."
 Detective="Detective."
 Doctor="Doctor."
 investigate="Open your eyes. Point to someone to investigate."
 protect="Open your eyes. Point to someone to protect."
 guard="Bodyguard, open your eyes. Point to another player to guard."
 shoot="Vigilante, open your eyes. Use your one shot, or pass."
 wake="Everyone, open your eyes."
 discuss="It's time to discuss."
}
1..50 | ForEach-Object { $clips["$_"]="$_." }
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$target = [IO.Path]::GetFullPath((Join-Path $PWD '.scratch/voice.raw'))
$stream = [System.IO.File]::Create($target)
foreach ($k in $clips.Keys){
 $audio=[System.IO.MemoryStream]::new()
 $speaker.SetOutputToAudioStream($audio,$format)
 $speaker.Speak($clips[$k])
 $speaker.SetOutputToNull()
 $bytes=$audio.ToArray()
 $audio.Dispose()
 $end=$bytes.Length-2
 while ($end -gt 0 -and [Math]::Abs([int][BitConverter]::ToInt16($bytes,$end)) -lt 64){ $end-=2 }
 if ($end -lt 2048){ throw "Bad clip $k" }
 $offset=$stream.Length / 44.1
 $stream.Write([byte[]]::new(4410),0,4410)
 $stream.Write($bytes,0,$end)
 $stream.Write([byte[]]::new(8820),0,8820)
 "$k $([Math]::Round($offset)) $([Math]::Round($stream.Length / 44.1 - $offset))"
}
$stream.Dispose()
$speaker.Dispose()
ffmpeg -hide_banner -loglevel error -f s16le -ar 22050 -ac 1 -i .scratch/voice.raw -af "highpass=f=85,acompressor=threshold=-17dB:ratio=2:attack=12:release=120:makeup=2,alimiter=limit=0.90:latency=1" -c:a libmp3lame -b:a 64k -y .scratch/legacy-narrator.mp3
Get-Item .scratch/legacy-narrator.mp3 | Select-Object Length
