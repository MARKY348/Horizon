# Fabrique le paquet MSIX pour le Microsoft Store (non signé : Microsoft le signe à la publication).
$ErrorActionPreference = 'Stop'
$id = Get-Content msix/identite.json -Raw -Encoding utf8 | ConvertFrom-Json
$v = (Get-Content src-tauri/tauri.conf.json -Raw -Encoding utf8 | ConvertFrom-Json).version
$d = 'msix/sortie/contenu'
Remove-Item msix/sortie -Recurse -Force -ErrorAction SilentlyContinue
New-Item "$d/Assets" -ItemType Directory -Force | Out-Null
Copy-Item src-tauri/target/release/horizon.exe "$d/Horizon.exe"
foreach ($i in 'Square44x44Logo', 'Square150x150Logo', 'StoreLogo') { Copy-Item "src-tauri/icons/$i.png" "$d/Assets/" }
$m = (Get-Content msix/AppxManifest.xml -Raw -Encoding utf8).Replace('__NOM__', $id.nom).Replace('__EDITEUR__', $id.editeur).Replace('__AFFICHE__', $id.editeurAffiche).Replace('__TITRE__', $id.nomAffiche).Replace('__VERSION__', "$v.0")
[IO.File]::WriteAllText("$PWD/$d/AppxManifest.xml", $m)
$outil = Get-ChildItem 'C:/Program Files (x86)/Windows Kits/10/bin/*/x64/makeappx.exe' | Sort-Object FullName | Select-Object -Last 1
& $outil.FullName pack /o /d $d /p "msix/sortie/Horizon_V$v.msix"
if ($LASTEXITCODE) { throw 'makeappx a échoué' }
