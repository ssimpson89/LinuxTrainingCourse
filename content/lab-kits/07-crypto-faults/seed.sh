#!/bin/bash
# Lab kit 07: seed three crypto faults on a THROWAWAY Rocky Linux 10.1 or later VM.
# Used by module 69, Capstone B. Run as root. Do not run on a machine you care about.
#   sudo bash seed.sh 1     round 1: three faults
#   sudo bash seed.sh 2     round 2: three more (run reset.sh between rounds)
# NO_SERVICES=1 seeds only the crypto-policies faults and skips sshd and httpd
# (for a container or a VM without those services).
set -euo pipefail
ROUND=${1:-}
STATE=/var/lib/crypto-faults
LAB=/etc/pki/faultlab
SERVICES=1; [ "${NO_SERVICES:-0}" = 1 ] && SERVICES=0

[ "$(id -u)" -eq 0 ] || { echo "Run as root: sudo bash $0 1|2"; exit 1; }
case "$ROUND" in 1|2) ;; *) echo "Usage: sudo bash $0 1|2"; exit 1 ;; esac
grep -q 'release 10\.' /etc/rocky-release 2>/dev/null || { echo "Rocky Linux 10 only."; exit 1; }
if [ -f "$STATE/round" ]; then
  echo "Round $(cat "$STATE/round") is still seeded. Run reset.sh first."; exit 1
fi
mkdir -p "$STATE"
update-crypto-policies --show > "$STATE/policy-before"
echo "$SERVICES" > "$STATE/services"

if [ "$ROUND" = 1 ]; then
  # Fault: a test policy left in place.
  update-crypto-policies --set FUTURE > /dev/null
  # Fault: a generated back-end file edited by hand (sed -i replaces the symlink with a file).
  sed -i 's/^TLS.MinProtocol = TLSv1.3$/TLS.MinProtocol = TLSv1.2/' \
    /etc/crypto-policies/back-ends/opensslcnf.config
  if [ "$SERVICES" = 1 ]; then
    # Fault: a crypto override in a drop-in that sorts after the policy include.
    cat > /etc/ssh/sshd_config.d/60-ciphers.conf <<'EOF'
# SEC-0417: restrict SSH to AES-256-GCM (audit finding, applied by ops)
Ciphers aes256-gcm@openssh.com
EOF
    chmod 600 /etc/ssh/sshd_config.d/60-ciphers.conf
    sshd -t
    systemctl try-restart sshd
  fi
fi

if [ "$ROUND" = 2 ]; then
  # Fault: the post-quantum off switch left on for the whole host, with no ticket.
  update-crypto-policies --set DEFAULT:NO-PQ > /dev/null
  if [ "$SERVICES" = 1 ]; then
    rpm -q httpd mod_ssl openssl > /dev/null 2>&1 || {
      dnf -y install httpd mod_ssl openssl
      echo yes > "$STATE/installed-httpd"
    }
    # A private root, an intermediate and a leaf for localhost.
    mkdir -p "$LAB"; cd "$LAB"
    openssl req -x509 -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
      -keyout root.key -out root.pem -days 30 -subj "/CN=Faultlab Root CA" \
      -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign"
    openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
      -keyout int.key -out int.csr -subj "/CN=Faultlab Intermediate CA"
    printf 'basicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\n' > int.ext
    openssl x509 -req -in int.csr -CA root.pem -CAkey root.key -CAcreateserial \
      -out int.pem -days 30 -extfile int.ext
    openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
      -keyout leaf.key -out leaf.csr -subj "/CN=localhost"
    printf 'basicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost\n' > leaf.ext
    openssl x509 -req -in leaf.csr -CA int.pem -CAkey int.key -CAcreateserial \
      -out leaf.pem -days 30 -extfile leaf.ext
    chmod 600 ./*.key
    restorecon -R "$LAB" 2>/dev/null || true
    # Fault: the server sends its leaf certificate without the intermediate.
    cat > /etc/httpd/conf.d/zz-faultlab.conf <<'EOF'
Listen 8443 https
<VirtualHost _default_:8443>
    ServerName localhost
    SSLEngine on
    SSLCertificateFile /etc/pki/faultlab/leaf.pem
    SSLCertificateKeyFile /etc/pki/faultlab/leaf.key
</VirtualHost>
EOF
    # Fault: a debugging variable that writes every TLS session secret to disk.
    mkdir -p /etc/systemd/system/httpd.service.d
    cat > /etc/systemd/system/httpd.service.d/90-debug.conf <<'EOF'
[Service]
Environment=SSLKEYLOGFILE=/var/log/httpd/tls-keys.log
EOF
    systemctl daemon-reload
    systemctl enable httpd > /dev/null 2>&1
    systemctl restart httpd
    # A few requests, so the key log has something in it.
    for i in 1 2 3; do
      curl -s -o /dev/null --cacert "$LAB/root.pem" https://localhost/ 2>/dev/null || true
    done
  fi
fi

echo "$ROUND" > "$STATE/round"
echo "Round $ROUND seeded. Find each fault with evidence, fix it, then run: sudo bash check.sh $ROUND"
