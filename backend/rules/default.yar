/*
 * Minimal starter rules for /upload triage.
 * Matched only when yara-python is installed in the project venv.
 */

rule MZ_Executable
{
    meta:
        description = "Windows PE executable"
        mitre = "T1204.002"
    condition:
        uint16(0) == 0x5A4D and filesize < 50MB
}

rule UPX_Packed
{
    meta:
        description = "UPX-packed binary"
        mitre = "T1027.002"
    strings:
        $upx = "UPX!"
    condition:
        $upx
}

rule PowerShell_Encoded
{
    meta:
        description = "PowerShell encoded command"
        mitre = "T1059.001"
    strings:
        $a = "-EncodedCommand" nocase
        $b = "FromBase64String" nocase
    condition:
        any of them
}

rule Suspicious_URL
{
    meta:
        description = "Embedded URL"
    strings:
        $url = /https?:\/\// nocase
    condition:
        $url
}
