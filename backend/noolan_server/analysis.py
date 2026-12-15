"""Static file analysis: upload triage, PCAP detection and text decoding."""
from __future__ import annotations

import base64
import binascii
import codecs
import hashlib
import math
import mimetypes
import re
import subprocess
import tempfile
import urllib.parse
from collections import Counter, defaultdict
from pathlib import Path

from .config import settings

PRINTABLE_RE = re.compile(rb"[\x20-\x7e]{4,}")
URL_RE = re.compile(r"https?://[^\s\"'<>)\]},]+", re.I)
IPV4_RE = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
HASH_RES = {
    "md5": re.compile(r"\b[a-fA-F0-9]{32}\b"),
    "sha1": re.compile(r"\b[a-fA-F0-9]{40}\b"),
    "sha256": re.compile(r"\b[a-fA-F0-9]{64}\b"),
}

MAX_UPLOAD = 64 * 1024 * 1024


def _safe_name(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(name).name)
    return cleaned[:120] or "upload.bin"


def store_upload(name: str, data: bytes) -> Path:
    """Persist an uploaded file in ``work/_attachments`` for the sandbox tools."""
    directory = settings.sandbox / "_attachments"
    directory.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(data).hexdigest()[:12]
    path = directory / f"{digest}_{_safe_name(name)}"
    path.write_bytes(data)
    return path


def _detect_type(path: Path, data: bytes) -> tuple[str, str]:
    try:
        file_type = subprocess.run(
            ["file", "-b", str(path)], capture_output=True, text=True, timeout=10
        ).stdout.strip()
        mime_type = subprocess.run(
            ["file", "-b", "--mime-type", str(path)],
            capture_output=True,
            text=True,
            timeout=10,
        ).stdout.strip()
        if file_type:
            return file_type[:200], mime_type or "application/octet-stream"
    except (OSError, subprocess.SubprocessError):
        pass
    mime_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    if data.startswith(b"\x7fELF"):
        return "ELF binary", "application/x-elf"
    if data.startswith(b"MZ"):
        return "PE executable", "application/x-dosexec"
    if data.startswith(b"\x89PNG"):
        return "PNG image", "image/png"
    if data.startswith(b"%PDF"):
        return "PDF document", "application/pdf"
    return "data", mime_type


def _valid_ip(candidate: str) -> bool:
    return all(0 <= int(part) <= 255 for part in candidate.split("."))


def extract_iocs(data: bytes) -> dict[str, list[str]]:
    text = b"\n".join(PRINTABLE_RE.findall(data)).decode("latin-1", "ignore")
    urls = sorted(set(URL_RE.findall(text)))[:40]
    ips = sorted({ip for ip in IPV4_RE.findall(text) if _valid_ip(ip)} - {"0.0.0.0"})[:40]
    emails = sorted(set(EMAIL_RE.findall(text)))[:20]
    hashes: dict[str, list[str]] = {}
    for kind, pattern in HASH_RES.items():
        found = sorted(set(pattern.findall(text)))[:20]
        if found:
            hashes[kind] = found
    iocs: dict[str, list[str]] = {}
    if urls:
        iocs["urls"] = urls
    if ips:
        iocs["ipv4"] = ips
    if emails:
        iocs["emails"] = emails
    for kind, found in hashes.items():
        iocs[kind] = found
    return iocs


def _yara_matches(path: Path) -> list[str]:
    try:
        import yara  # type: ignore[import-not-found]
    except ImportError:
        return []
    rules_dir = Path(__file__).resolve().parents[1] / "rules"
    rules = sorted(rules_dir.glob("*.yar"))
    if not rules:
        return []
    try:
        compiled = yara.compile(filepaths={rule.stem: str(rule) for rule in rules})
        return [match.rule for match in compiled.match(str(path))]
    except Exception:  # noqa: BLE001 - never fail an upload because of rules
        return []


def analyze_upload(name: str, data: bytes) -> dict:
    if len(data) > MAX_UPLOAD:
        raise ValueError(f"file too large (max {MAX_UPLOAD // (1024 * 1024)} MB)")
    path = store_upload(name, data)
    file_type, mime_type = _detect_type(path, data)
    iocs = extract_iocs(data)
    yara = _yara_matches(path)
    indicator_count = sum(len(values) for values in iocs.values())
    if yara:
        verdict = f"Suspicious: YARA matched {', '.join(yara)}."
    elif indicator_count:
        verdict = (
            f"Suspicious: {indicator_count} embedded indicator(s) found. "
            "Treat the file as untrusted."
        )
    else:
        verdict = "No known indicators detected in static strings."
    return {
        "analysis": {
            "file_type": file_type,
            "mime_type": mime_type,
            "size_bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
        },
        "iocs": iocs,
        "yara": {"matches": yara},
        "security_verdict": verdict,
    }


# --------------------------------------------------------------------- pcap
def _entropy(label: str) -> float:
    if not label:
        return 0.0
    counts = Counter(label)
    length = len(label)
    return -sum((n / length) * math.log2(n / length) for n in counts.values())


def _looks_dga(domain: str) -> bool:
    label = domain.split(".")[0]
    if len(label) < 16:
        return False
    digits = sum(ch.isdigit() for ch in label)
    return _entropy(label) > 3.5 and digits >= 2


def analyze_pcap(name: str, data: bytes) -> dict:
    path = store_upload(name, data)
    fields = [
        "frame.number",
        "frame.time_epoch",
        "ip.src",
        "ip.dst",
        "tcp.dstport",
        "udp.dstport",
        "dns.qry.name",
        "http.request.full_uri",
        "http.host",
        "tls.handshake.extensions_server_name",
        "_ws.col.Protocol",
    ]
    command = ["tshark", "-r", str(path), "-T", "fields", "-E", "occurrence=f"]
    for field in fields:
        command += ["-e", field]
    try:
        proc = subprocess.run(command, capture_output=True, text=True, timeout=180)
    except FileNotFoundError as exc:
        raise ValueError("tshark is required for PCAP analysis") from exc
    if proc.returncode != 0 and not proc.stdout.strip():
        raise ValueError(f"tshark could not read the capture: {proc.stderr.strip()[:300]}")

    protocols: Counter[str] = Counter()
    dns_queries: set[str] = set()
    http_hosts: set[str] = set()
    tls_hosts: set[str] = set()
    src_ports: dict[str, set[int]] = defaultdict(set)
    suspicious_ports: set[int] = set()
    icmp_count = 0
    times: list[float] = []
    packets = 0

    for line in proc.stdout.splitlines():
        packets += 1
        cols = (line.split("\t") + [""] * len(fields))[: len(fields)]
        (
            _frame,
            timestamp,
            src,
            _dst,
            tcp_dport,
            udp_dport,
            dns,
            http_uri,
            http_host,
            tls_sni,
            protocol,
        ) = cols
        protocol = protocol or "Unknown"
        protocols[protocol] += 1
        try:
            times.append(float(timestamp))
        except ValueError:
            pass
        if dns:
            dns_queries.add(dns.rstrip("."))
        if http_host:
            http_hosts.add(http_host)
        elif http_uri:
            try:
                http_hosts.add(urllib.parse.urlsplit(http_uri).hostname or http_uri)
            except ValueError:
                pass
        if tls_sni:
            tls_hosts.add(tls_sni)
        port = tcp_dport or udp_dport
        if src and port:
            try:
                port_int = int(port)
                src_ports[src].add(port_int)
                if port_int in {21, 23, 445, 3389, 4444, 1337, 31337, 6667}:
                    suspicious_ports.add(port_int)
            except ValueError:
                pass
        if protocol.upper().startswith("ICMP"):
            icmp_count += 1

    alerts: list[dict] = []
    for src, ports in src_ports.items():
        if len(ports) >= 20:
            alerts.append({
                "type": "Port scan",
                "severity": "high",
                "mitre_id": "T1046",
                "description": f"{src} probed {len(ports)} distinct destination ports",
            })
    if http_hosts:
        sample = ", ".join(sorted(http_hosts)[:3])
        alerts.append({
            "type": "Cleartext HTTP traffic",
            "severity": "low",
            "mitre_id": "T1071.001",
            "description": f"{len(http_hosts)} host(s) over plaintext HTTP: {sample}",
        })
    if suspicious_ports:
        alerts.append({
            "type": "Suspicious service port",
            "severity": "medium",
            "mitre_id": "T1021",
            "description": "Traffic to " + ", ".join(str(p) for p in sorted(suspicious_ports)),
        })
    dga = [domain for domain in sorted(dns_queries) if _looks_dga(domain)][:3]
    for domain in dga:
        alerts.append({
            "type": "Possible DGA domain",
            "severity": "medium",
            "mitre_id": "T1568.002",
            "description": f"High-entropy DNS query: {domain}",
        })
    if icmp_count >= 50:
        alerts.append({
            "type": "ICMP flood",
            "severity": "medium",
            "mitre_id": "T1498",
            "description": f"{icmp_count} ICMP packets observed",
        })

    duration = round(max(times) - min(times), 3) if len(times) >= 2 else None
    return {
        "analysis": {
            "total_packets": packets,
            "duration_seconds": duration,
            "protocols": dict(protocols.most_common(12)),
            "dns_queries": sorted(dns_queries)[:50],
            "http_hosts": sorted(http_hosts)[:50],
            "tls_hosts": sorted(tls_hosts)[:50],
        },
        "detection": {
            "packets_analyzed": packets,
            "total_alerts": len(alerts),
            "alerts": alerts,
        },
    }


# --------------------------------------------------------------------- decode
def decode_text(text: str, encoding: str) -> str:
    if encoding == "base64":
        cleaned = re.sub(r"\s+", "", text)
        cleaned += "=" * (-len(cleaned) % 4)
        try:
            raw = base64.b64decode(cleaned, validate=False)
        except (binascii.Error, ValueError) as exc:
            raise ValueError(f"invalid base64: {exc}") from exc
        return raw.decode("utf-8", "replace")
    if encoding == "hex":
        cleaned = re.sub(r"(0x|[\s:])", "", text)
        try:
            raw = bytes.fromhex(cleaned)
        except ValueError as exc:
            raise ValueError(f"invalid hex: {exc}") from exc
        return raw.decode("utf-8", "replace")
    if encoding == "rot13":
        return codecs.decode(text, "rot_13")
    if encoding == "url":
        return urllib.parse.unquote_plus(text)
    raise ValueError(f"unsupported encoding: {encoding}")
