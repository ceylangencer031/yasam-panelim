export interface ScannedAppItem {
  name: string;
  id: string;
  installedVersion: string;
  availableVersion?: string;
  status: "up_to_date" | "update_available";
}

export interface ScannedHardwareVersions {
  bios?: string;
  biosDate?: string;
  amdChipset?: string;
  samsungMagician?: string;
  msiCenter?: string;
  lgOnScreen?: string;
  asusDisplayWidget?: string;
  steelseriesGG?: string;
  razerSynapse?: string;
}

export interface PcScanReport {
  scannedAt: string;
  nvidiaVersion: string;
  windowsVersion: string;
  biosVersion: string;
  hardware?: ScannedHardwareVersions;
  apps: ScannedAppItem[];
}

/**
 * İki sürüm metnini (ör. "2.0.70.0" vs "2.0.76.0") sayısal olarak karşılaştırır.
 * Sonuç >= 0 ise kurulu sürüm güncel (veya daha yeni), < 0 ise güncelleme gereklidir.
 */
export function compareVersions(installedRaw: string, latestRaw: string): number {
  const clean = (s: string) =>
    (s.match(/\d+(?:\.\d+)*/)?.[0] ?? "")
      .split(".")
      .map((n) => Number(n));
  const a = clean(installedRaw);
  const b = clean(latestRaw);
  if (a.length === 0 || b.length === 0) return -1;
  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

export function buildPowerShellScanOneLiner(): string {
  return [
    `$OutputEncoding=[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false);`,
    `$nv=(nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>$null | Select-Object -First 1);`,
    `$os=Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion';`,
    `$win="$($os.DisplayVersion) (Yapı $($os.CurrentBuild).$($os.UBR))";`,
    `$bObj=Get-CimInstance Win32_BIOS;`,
    `$bios="$($bObj.SMBIOSBIOSVersion)".Trim();`,
    `$bDate=if($bObj.ReleaseDate){$bObj.ReleaseDate.ToString('dd.MM.yyyy')}else{''};`,
    `$keys=@('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*');`,
    `$regApps=Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object {$_.DisplayName -and $_.DisplayVersion};`,
    `function FindVer($pat){$m=($regApps | Where-Object {$_.DisplayName -match $pat} | Select-Object -First 1); if($m){return "$($m.DisplayVersion)".Trim()}; return ''};`,
    `$msiVer=(Get-AppxPackage -Name '*MSICenter*' -ErrorAction SilentlyContinue | Select-Object -First 1).Version; if(-not $msiVer){$msiVer=FindVer 'MSI Center'};`,
    `$hw=@{bios=$bios;biosDate=$bDate;amdChipset=(FindVer 'AMD.*Chipset');samsungMagician=(FindVer 'Samsung Magician');msiCenter="$msiVer".Trim();lgOnScreen=(FindVer 'OnScreen Control');asusDisplayWidget=(FindVer 'DisplayWidget');steelseriesGG=(FindVer 'SteelSeries GG');razerSynapse=(FindVer 'Razer Synapse')};`,
    `$up=@();`,
    `if(Get-Command winget -ErrorAction SilentlyContinue){`,
    `$raw=winget upgrade --accept-source-agreements 2>$null | Out-String;`,
    `$lines=$raw -split "\`r?\`n";`,
    `$sep=($lines | Select-String -Pattern '^-{5,}' | Select-Object -First 1).LineNumber;`,
    `if($sep){foreach($l in $lines[$sep..($lines.Length-1)]){`,
    `if($l -match '^\s*$' -or $l -match 'upgrades available' -or $l -match 'yükseltme'){continue};`,
    `$parts=($l.Trim() -split '\s{2,}');`,
    `if($parts.Count -ge 4){$up+=@{name=$parts[0];id=$parts[1];installedVersion=$parts[2];availableVersion=$parts[3];status='update_available'}}`,
    `}}};`,
    `$inst=@();`,
    `$upNames=($up | ForEach-Object {$_.name.ToLower()});`,
    `$regApps | Where-Object {$_.DisplayName -notmatch 'Update for|Hotfix|Redistributable|Runtime'} | Sort-Object DisplayName -Unique | Select-Object -First 60 | ForEach-Object {`,
    `$n=$_.DisplayName.Trim(); $v=$_.DisplayVersion.Trim();`,
    `$hasUp=$false; foreach($un in $upNames){if($n.ToLower().Contains($un) -or $un.Contains($n.ToLower())){$hasUp=$true;break}};`,
    `if(-not $hasUp){$inst+=@{name=$n;id='';installedVersion=$v;status='up_to_date'}}`,
    `};`,
    `$res=@{scannedAt=(Get-Date).ToString('o');nvidiaVersion="$nv".Trim();windowsVersion=$win;biosVersion=$bios;hardware=$hw;apps=@($up+$inst)} | ConvertTo-Json -Depth 4 -Compress;`,
    `$res | Set-Clipboard; Write-Output $res`,
  ].join(" ");
}

export function buildWindowsBatContent(): string {
  const ps = buildPowerShellScanOneLiner().replace(/"/g, '\\"');
  return [
    "@echo off",
    "chcp 65001 >nul",
    "title Yonetim - Otomatik PC BIOS, Chipset ve Yazilim Tarayici",
    "echo ============================================================",
    "echo   Yonetim - BIOS, Chipset, Donanim ve Yazilim Kontrolu...",
    "echo   (Sadece okuma yapar, hicbir dosya degistirmez)",
    "echo ============================================================",
    "echo.",
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "${ps}" >nul`,
    "echo.",
    "echo [TAMAMLANDI] BIOS, Chipset, Donanim ve tum yazilimlar panoya kopyalandi!",
    "echo Simdi Yonetim -> Bilgisayarim sayfasina donup",
    "echo '2. Panodan Otomatik Al ve Kontrol Et' butonuna tiklayin.",
    "echo.",
    "pause",
  ].join("\r\n");
}

export function parseScanInput(rawInput: string): PcScanReport | null {
  const raw = rawInput.trim();
  if (!raw) return null;

  const jsonStart = raw.indexOf("{");
  const jsonEnd = raw.lastIndexOf("}");
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    try {
      const parsed = JSON.parse(
        raw.slice(jsonStart, jsonEnd + 1)
      ) as Partial<PcScanReport>;
      if (
        parsed &&
        (parsed.nvidiaVersion !== undefined ||
          parsed.windowsVersion !== undefined ||
          parsed.hardware !== undefined ||
          Array.isArray(parsed.apps))
      ) {
        const apps: ScannedAppItem[] = Array.isArray(parsed.apps)
          ? parsed.apps
              .filter((a) => a && typeof a.name === "string" && a.name.trim())
              .map((a) => ({
                name: a.name.trim(),
                id: typeof a.id === "string" ? a.id.trim() : "",
                installedVersion: String(a.installedVersion ?? "").trim(),
                availableVersion: a.availableVersion
                  ? String(a.availableVersion).trim()
                  : undefined,
                status:
                  a.status === "update_available"
                    ? "update_available"
                    : "up_to_date",
              }))
          : [];
        return {
          scannedAt: parsed.scannedAt || new Date().toISOString(),
          nvidiaVersion: String(parsed.nvidiaVersion ?? "").trim(),
          windowsVersion: String(parsed.windowsVersion ?? "").trim(),
          biosVersion: String(parsed.biosVersion ?? "").trim(),
          hardware: parsed.hardware,
          apps,
        };
      }
    } catch {
      // fallback
    }
  }

  const nvMatch = raw.match(/NVIDIA\s*=\s*([^\r\n]+)/i);
  const winMatch = raw.match(/WIN\s*=\s*([^\r\n]+)/i);
  const biosMatch = raw.match(/BIOS\s*=\s*([^\r\n]+)/i);

  const nvidiaVersion = nvMatch?.[1]?.trim() ?? "";
  const windowsVersion = winMatch?.[1]?.trim() ?? "";
  const biosVersion = biosMatch?.[1]?.trim() ?? "";

  if (!nvidiaVersion && !windowsVersion && !biosVersion) return null;

  return {
    scannedAt: new Date().toISOString(),
    nvidiaVersion,
    windowsVersion,
    biosVersion,
    hardware: biosVersion ? { bios: biosVersion } : undefined,
    apps: [],
  };
}
