#!/bin/bash
# Lab kit 07: check that the faults of one round are fixed. Run as root after fixing.
#   sudo bash check.sh 1   |   sudo bash check.sh 2
# Prints PASS or FAIL per check and exits 1 if anything failed. It names the check,
# not the fault, so read the model answers in module 69 only after your own write-up.
set -uo pipefail
ROUND=${1:-}
STATE=/var/lib/crypto-faults
LAB=/etc/pki/faultlab
BE=/etc/crypto-policies/back-ends
SERVICES=$(cat "$STATE/services" 2>/dev/null || echo 1)
RC=0
pass() { echo "PASS  $*"; }
fail() { echo "FAIL  $*"; RC=1; }

[ "$(id -u)" -eq 0 ] || { echo "Run as root: sudo bash $0 1|2"; exit 1; }
case "$ROUND" in 1|2) ;; *) echo "Usage: sudo bash $0 1|2"; exit 1 ;; esac

P=$(update-crypto-policies --show)
case "$P" in
  DEFAULT|DEFAULT:*) pass "base policy is DEFAULT ($P)" ;;
  *) fail "base policy is $P, expected DEFAULT or DEFAULT with a scoped subpolicy" ;;
esac
if update-crypto-policies --check > /dev/null 2>&1; then
  pass "back-end files match the configured policy"
else
  fail "update-crypto-policies --check: a back-end file differs from what the policy generates"
fi

if [ "$ROUND" = 1 ] && [ "$SERVICES" = 1 ]; then
  late=""
  for f in /etc/ssh/sshd_config.d/*.conf; do
    [ -e "$f" ] || continue
    b=$(basename "$f")
    if [[ "$b" > "40-redhat-crypto-policies.conf" ]] && \
       grep -qiE '^[[:space:]]*(Ciphers|MACs|KexAlgorithms|HostKeyAlgorithms|PubkeyAcceptedAlgorithms|CASignatureAlgorithms|GSSAPIKexAlgorithms|RequiredRSASize)[[:space:]]' "$f"; then
      late="$late $b"
    fi
  done
  if [ -z "$late" ]; then pass "no sshd drop-in sets a crypto keyword after the policy include"
  else fail "sshd drop-ins that set crypto keywords but are ignored:$late"; fi
  if sshd -t; then pass "sshd -t accepts the configuration"; else fail "sshd -t reports an error"; fi
fi

if [ "$ROUND" = 2 ]; then
  case "$P" in
    *NO-PQ*) fail "NO-PQ is still set for the whole host" ;;
    *) pass "NO-PQ is not set for the whole host" ;;
  esac
  if grep -qi mlkem "$BE/opensslcnf.config"; then pass "the TLS back-end offers the ML-KEM hybrids"
  else fail "the TLS back-end offers no ML-KEM group"; fi
  if [ "$SERVICES" = 1 ]; then
    out=$(timeout 10 openssl s_client -connect localhost:8443 -servername localhost \
          -CAfile "$LAB/root.pem" < /dev/null 2>/dev/null)
    if grep -q 'Verify return code: 0 (ok)' <<< "$out"; then pass "port 8443 sends a chain that verifies"
    else fail "port 8443 does not send a chain that verifies against the lab root"; fi
    if systemctl show -p Environment httpd | grep -q SSLKEYLOGFILE; then
      fail "httpd still has SSLKEYLOGFILE in its environment"
    else pass "httpd has no SSLKEYLOGFILE"; fi
    if [ -e /var/log/httpd/tls-keys.log ]; then fail "the TLS key log file still exists"
    else pass "no TLS key log file"; fi
  fi
fi

[ "$RC" = 0 ] && echo "Round $ROUND: all checks pass. Run reset.sh before the next round."
exit "$RC"
