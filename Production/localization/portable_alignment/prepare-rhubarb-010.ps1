param(
    [string]$Archive = '../Video Craft/tools/reuse-batch-009/Rhubarb-Lip-Sync-1.14.0-Windows.zip',
    [string]$Destination = 'tools/audio-batch-010'
)
$ErrorActionPreference = 'Stop'
$package = 'Rhubarb-Lip-Sync-1.14.0-Windows'
$expectedHash = '62fa416a8d5e382a3828ee4bef358ce520d0b4cabdeaea75a7ac266d098d1fe3'
if ((Get-Item -LiteralPath $Archive).Length -ne 87374842 -or
    (Get-FileHash -LiteralPath $Archive -Algorithm SHA256).Hash -ne $expectedHash) {
    throw 'Unexpected Rhubarb archive size or SHA-256.'
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Archive).Path)
try {
    $names = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($entry in $zip.Entries) {
        $name = $entry.FullName
        $kind = ($entry.ExternalAttributes -shr 16) -band 0xF000
        $unsafe = $name.TrimEnd('/') -split '/' | Where-Object {
            $_ -notmatch '^[A-Za-z0-9_. -]+$' -or
            $_ -match '[ .]$|^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\.|$)'
        }
        if (!$name.StartsWith("$package/", [StringComparison]::Ordinal) -or
            !$names.Add($name.TrimEnd('/')) -or $kind -notin @(0x4000, 0x8000) -or $unsafe) {
            throw 'Unsafe ZIP entry.'
        }
    }
    if ($names.Count -ne 59) { throw 'Unexpected ZIP inventory.' }
    $root = New-Item -ItemType Directory -Path (Join-Path $Destination $package)
    foreach ($entry in $zip.Entries) {
        $relative = $entry.FullName.Substring($package.Length + 1)
        if ($entry.Name -and $relative -match '^(rhubarb\.exe|LICENSE\.md|README\.adoc|res/sphinx/.+)$') {
            $output = Join-Path $root.FullName $relative
            [IO.Directory]::CreateDirectory((Split-Path -Parent $output)) | Out-Null
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $output, $false)
        }
    }
    Get-FileHash -LiteralPath (Join-Path $root.FullName 'rhubarb.exe') -Algorithm SHA256
} finally {
    $zip.Dispose()
}
