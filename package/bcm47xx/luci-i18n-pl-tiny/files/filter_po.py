#!/usr/bin/env python3
"""Filter feeds/luci base.po to only strings present in installed WRT54GL LuCI modules."""
import glob
import json
import os
import re
import sys

topdir, po_in, po_out = sys.argv[1], sys.argv[2], sys.argv[3]

PRUNED_FILES = {
    "dhcp.js", "dns.js", "switch-vlan.js", "connections.js", "routesj.js",
    "nftables.js", "iptables.js", "mounts.js",
    "repokeys.js", "plugins.js", "crontab.js", "heartbeat.js",
    "40_dhcp.js", "50_dsl.js", "dnsrecordhandlers.js",
}

used = set()

menu_globs = [
    f"{topdir}/feeds/luci/modules/luci-base/root/usr/share/luci/menu.d/*.json",
    f"{topdir}/feeds/luci/modules/luci-mod-status/root/usr/share/luci/menu.d/*.json",
    f"{topdir}/feeds/luci/modules/luci-mod-network/root/usr/share/luci/menu.d/*.json",
    f"{topdir}/feeds/luci/modules/luci-mod-system/root/usr/share/luci/menu.d/*.json",
    f"{topdir}/package/bcm47xx/luci-app-wrt54gl/root/usr/share/luci/menu.d/*.json",
]
for pat in menu_globs:
    for mf in glob.glob(pat):
        try:
            d = json.load(open(mf, encoding="utf-8"))
        except Exception:
            continue
        for v in d.values():
            if isinstance(v, dict):
                if "title" in v:
                    used.add(v["title"])
                if "description" in v:
                    used.add(v["description"])

src_globs = [
    f"{topdir}/feeds/luci/modules/luci-base/htdocs/luci-static/resources/**/*.js",
    f"{topdir}/feeds/luci/modules/luci-base/ucode/**/*",
    f"{topdir}/feeds/luci/modules/luci-mod-status/htdocs/luci-static/resources/**/*.js",
    f"{topdir}/feeds/luci/modules/luci-mod-network/htdocs/luci-static/resources/**/*.js",
    f"{topdir}/feeds/luci/modules/luci-mod-system/htdocs/luci-static/resources/**/*.js",
    f"{topdir}/package/bcm47xx/luci-theme-argon-tiny/htdocs/**/*.js",
    f"{topdir}/package/bcm47xx/luci-theme-argon-tiny/ucode/**/*",
]

str_re = re.compile(r"""(?:[^a-zA-Z0-9_$]|^)(?:N?_)\s*\(\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")""")
for pat in src_globs:
    for fp in glob.glob(pat, recursive=True):
        if not os.path.isfile(fp) or os.path.basename(fp) in PRUNED_FILES:
            continue
        txt = open(fp, encoding="utf-8", errors="ignore").read()
        for m in str_re.finditer(txt):
            s = m.group(1) if m.group(1) is not None else m.group(2)
            s = s.replace("\\'", "'").replace('\\"', '"').replace("\\n", "\n").replace("\\\\", "\\")
            used.add(s)

# Also add common LuCI core/dynamic labels (weekdays, months, login/logout)
po_txt = open(po_in, encoding="utf-8").read()
blocks = re.split(r"\n\n+", po_txt)


def unquote(lines, key):
    out, in_k = [], False
    for l in lines:
        if l.startswith(key + " "):
            in_k = True
            s = l[len(key) + 1:].strip()
            if s.startswith('"') and s.endswith('"'):
                out.append(s[1:-1])
        elif in_k and l.startswith('"') and l.endswith('"'):
            out.append(l[1:-1])
        elif not l.startswith("#"):
            in_k = False
    return "".join(out).replace("\\n", "\n").replace('\\"', '"').replace("\\\\", "\\")


# Skip strings belonging solely to uninstalled protocols/subsystems on IPv4 Dumb AP
ABSENT_RE = re.compile(
    r"\b(IPv6|DHCPv6|SLAAC|6in4|6to4|6rd|DS-Lite|MAP-E|MAP-T|PPPoE|PPP|L2TP|PPTP|"
    r"WireGuard|OpenVPN|IPsec|NCM|QMI|MBIM|UMTS|GPRS|EV-DO|LTE|3G|4G|5G|modem|"
    r"RADIUS|EAP|PEAP|TTLS|802\.1X|802\.11s|Mesh|IBSS|OCB|VRF|VXLAN|GRE|Bonding|"
    r"LACP|nftables|iptables|conntrack|TFTP|DNSSEC|Fstab|opkg|DSL|ATM|PTM)\b",
    re.I,
)

kept = [blocks[0]]
for b in blocks[1:]:
    lines = b.splitlines()
    mid = unquote(lines, "msgid")
    mid_pl = unquote(lines, "msgid_plural")
    if not mid:
        continue
    if ABSENT_RE.search(mid):
        continue
    if mid in used or (mid_pl and mid_pl in used):
        kept.append(b)

with open(po_out, "w", encoding="utf-8") as f:
    f.write("\n\n".join(kept) + "\n")
print(f"luci-i18n-pl-tiny: kept {len(kept) - 1} Polish entries out of {len(blocks) - 1}")
