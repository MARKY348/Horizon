# Analyse un paquet avec Microsoft Defender, réglé comme sur un ordinateur ordinaire,
# y compris la vérification faite par les navigateurs à la fin d'un téléchargement.
param([Parameter(Mandatory)][string[]]$Fichiers, [string]$Adresse = 'https://raw.githubusercontent.com/MARKY348/Horizon/main/Horizon.msix')
$mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe"
foreach ($p in (Get-MpPreference).ExclusionPath) { Remove-MpPreference -ExclusionPath $p }
Set-MpPreference -DisableRealtimeMonitoring $false -DisableIOAVProtection $false -DisableBehaviorMonitoring $false -DisableBlockAtFirstSeen $false -MAPSReporting Advanced -SubmitSamplesConsent SendSafeSamples -CloudBlockLevel High -PUAProtection Enabled -DisableArchiveScanning $false
& $mp -SignatureUpdate | Select-String 'AntiVirus|finished'
Start-Sleep 5
Get-MpComputerStatus | Format-List RealTimeProtectionEnabled,IoavProtectionEnabled,AntivirusSignatureVersion | Out-String | Write-Host

Add-Type @'
using System; using System.Runtime.InteropServices;
[ComImport, Guid("73db1241-1e85-4581-8e4f-a81e1d0f8c57"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAttachmentExecute {
  void SetClientTitle([MarshalAs(UnmanagedType.LPWStr)] string t);
  void SetClientGuid(ref Guid g);
  void SetLocalPath([MarshalAs(UnmanagedType.LPWStr)] string p);
  void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string n);
  void SetSource([MarshalAs(UnmanagedType.LPWStr)] string s);
  void SetReferrer([MarshalAs(UnmanagedType.LPWStr)] string r);
  [PreserveSig] int CheckPolicy();
  [PreserveSig] int Prompt(IntPtr h, int p, out int a);
  [PreserveSig] int Save();
}
public static class Telechargement {
  public static string Verifier(string chemin, string source) {
    var o = (IAttachmentExecute)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("4125dd96-e03a-4103-8f70-e0597d803b9c")));
    var g = new Guid("a5e0f1c2-4b77-4a3e-9d55-1f3f0c6b7a10");
    o.SetClientGuid(ref g); o.SetLocalPath(chemin); o.SetSource(source);
    return "0x" + o.Save().ToString("X8");
  }
}
'@
$d = Join-Path $env:TEMP "analyse-$(Get-Random)"; New-Item -ItemType Directory $d | Out-Null
$alerte = $false
# Témoin : le fichier d'essai standard EICAR doit être bloqué, sinon l'analyse ne prouve rien
$t = "$d\temoin.com"
[IO.File]::WriteAllText($t, ('X5O!P%@AP[4\PZX54(P^)7CC)7}$' + 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'))
$r = [Telechargement]::Verifier($t, $Adresse); "Témoin EICAR : $r, présent : $(Test-Path $t)"
$temoin = $r -ne '0x00000000' -or -not (Test-Path $t)
foreach ($f in $Fichiers | Get-Item) {
  $c = "$d\$($f.Name)"; Copy-Item $f $c
  Expand-Archive $f "$d\x-$($f.BaseName)"
  foreach ($g in @($c) + (Get-ChildItem "$d\x-$($f.BaseName)" -Recurse -Filter *.exe).FullName) {
    $r = [Telechargement]::Verifier($g, $Adresse); Start-Sleep 12
    $reste = Test-Path -LiteralPath $g
    "$([IO.Path]::GetFileName($g)) : téléchargement $r, présent : $reste"
    if ($r -ne '0x00000000' -or -not $reste) { $alerte = $true } else {
      & $mp -Scan -ScanType 3 -File $g -DisableRemediation | Select-Object -Last 1
      if ($LASTEXITCODE -ne 0) { $alerte = $true }
    }
  }
}
Get-MpThreat | Format-List ThreatName,SeverityID,Resources | Out-String | Write-Host
if (-not $temoin) { throw "Le témoin n'a pas été bloqué : analyse non concluante." }
if ($alerte) { throw "Defender signale au moins un fichier." }
"Aucune alerte."
exit 0
