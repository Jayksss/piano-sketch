# Recreate the bundled model pieces from the official pinned HOMR release.
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
$modelOutput=Join-Path $projectRoot 'public/omr/models'
$cacheFolder=Join-Path ([IO.Path]::GetTempPath()) ('piano-sketch-models-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $modelOutput,$cacheFolder | Out-Null
$names=@('segnet_308-3296ccd40960f90ca6ab9c035cca945675d30a0f','encoder_pytorch_model_465-597144cab54c8f6d0f6c9619df5c5312694eadd6','decoder_pytorch_model_465-597144cab54c8f6d0f6c9619df5c5312694eadd6')
foreach($name in $names){
 $archive=Join-Path $cacheFolder ($name+'.zip')
 Invoke-WebRequest ('https://github.com/liebharc/homr/releases/download/onnx_checkpoints/'+$name+'.zip') -OutFile $archive
 $expanded=Join-Path $cacheFolder $name
 Expand-Archive -LiteralPath $archive -DestinationPath $expanded
 $model=Get-ChildItem -LiteralPath $expanded -Recurse -Filter '*.onnx' | Select-Object -First 1
 if(!$model){throw 'No ONNX model found'}
 $stream=[IO.File]::OpenRead($model.FullName)
 try{$i=0;while($stream.Position -lt $stream.Length){$count=[int][Math]::Min(4194304,$stream.Length-$stream.Position);$buffer=[byte[]]::new($count);$read=0;while($read -lt $count){$n=$stream.Read($buffer,$read,$count-$read);if($n -le 0){throw 'Truncated model'};$read+=$n};[IO.File]::WriteAllBytes((Join-Path $modelOutput ($name+'.onnx.part'+$i)),$buffer);$i++}}finally{$stream.Dispose()}
 Write-Output ('Prepared '+$name)
}
