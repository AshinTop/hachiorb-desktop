# Runs only for response and stop. Never log or forward the raw hook payload.
param([string]$Event, $info)
$client = $null
try {
    $link = Join-Path $env:APPDATA 'hachiorb-desktop\cursor.link'
    $name = [IO.File]::ReadAllText($link)
    $id = [string]$info.conversation_id + '/' + [string]$info.generation_id
    if($name -match '^hachiorb-[0-9a-f-]{36}$' -and $id -ne '/') {
        $item = @{id=$id;event=$Event}
        if($Event -eq 'afterAgentResponse' -and $info.text -is [string]){
            $item.text=$info.text.Substring(0,[Math]::Min(65536,$info.text.Length))
        }else{ $item.status=$info.status }
        $bytes = [Text.Encoding]::UTF8.GetBytes(($item | ConvertTo-Json -Compress))
        $client = [IO.Pipes.NamedPipeClientStream]::new('.', $name, [IO.Pipes.PipeDirection]::Out)
        $client.Connect(350)
        $client.Write($bytes,0,$bytes.Length)
    }
} catch {} finally { if($client){$client.Dispose()} }
