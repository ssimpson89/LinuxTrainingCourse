#!/bin/bash
# Lab kit 07: undo everything seed.sh did and return the host to the DEFAULT policy.
# Safe to run more than once, and safe to run whether or not you fixed the faults.
#   sudo bash reset.sh
set -uo pipefail
STATE=/var/lib/crypto-faults
LAB=/etc/pki/faultlab
SERVICES=$(cat "$STATE/services" 2>/dev/null || echo 1)

[ "$(id -u)" -eq 0 ] || { echo "Run as root: sudo bash $0"; exit 1; }

# Policy: regenerates every back-end file, which also removes any hand edit.
update-crypto-policies --set DEFAULT > /dev/null

if [ "$SERVICES" = 1 ]; then
  # sshd drop-ins from round 1, whatever they were renamed to.
  grep -l 'SEC-0417' /etc/ssh/sshd_config.d/*.conf 2>/dev/null | xargs -r rm -f
  # httpd pieces from round 2.
  rm -f /etc/httpd/conf.d/zz-faultlab.conf
  rm -f /etc/systemd/system/httpd.service.d/90-debug.conf
  rmdir /etc/systemd/system/httpd.service.d 2>/dev/null || true
  [ -e /var/log/httpd/tls-keys.log ] && shred -u /var/log/httpd/tls-keys.log
  rm -rf "$LAB"
  systemctl daemon-reload
  systemctl try-restart sshd
  if [ -f "$STATE/installed-httpd" ]; then
    systemctl disable --now httpd > /dev/null 2>&1 || true
    echo "httpd, mod_ssl and openssl were installed by the kit; remove them with dnf if you like."
  else
    systemctl try-restart httpd
  fi
fi

rm -rf "$STATE"
update-crypto-policies --show
update-crypto-policies --check
echo "Any .pmod files you wrote in /etc/crypto-policies/policies/modules/ are left in place."
