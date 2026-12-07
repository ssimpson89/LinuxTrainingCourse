Lab kit 07: crypto faults (the capstone drill of the Locks, Keys and Proof series)
Used by: module 69, Capstone B. Copy the three scripts into one directory on the VM.
Status: TESTED PARTLY. In the official Rocky Linux 10.3 container image (rockylinux/rockylinux:10.3),
        2026-12-06, with NO_SERVICES=1: seed.sh 1 and 2, check.sh 1 and 2 (failing before the fix,
        passing after it) and reset.sh all ran as described.
        NOT tested: the sshd drop-in fault, the httpd chain fault, the SSLKEYLOGFILE fault, and the
        openssl commands that build the lab CA. The container has no sshd, no httpd and no openssl
        command, and no package mirrors. Those steps are written from modules 63, 64 and 65.

What it does
  Two rounds of three faults. Two of the six cannot exist on one host at the same time,
  so run round 1, fix it, check it, reset, then round 2.
  seed.sh 1   leaves a test policy in place, hand-edits one generated back-end file,
              and adds an sshd drop-in that looks like it restricts ciphers
  seed.sh 2   leaves the post-quantum off switch on for the whole host, serves a TLS site on
              port 8443 with an incomplete certificate chain, and adds a debugging variable
              to httpd that writes TLS session secrets to disk
  check.sh N  PASS or FAIL per check for round N; it names checks, not faults
  reset.sh    sets DEFAULT, removes everything the kit created, restarts sshd

Prerequisites
  A THROWAWAY Rocky Linux 10.1 or later VM (10.3 recommended), root, console access.
  Round 1 sets the FUTURE policy: sshd then accepts only the ML-KEM hybrid key exchanges and
  RSA keys of 3072 bits or more. Keep a console open, or an existing SSH session.
  Round 2 installs httpd, mod_ssl and openssl with dnf if they are missing (needs the Rocky
  repositories) and starts httpd on ports 443 and 8443, on localhost only as far as the kit
  is concerned. Do not run it on a host that already serves anything on those ports.

Run it
  sudo bash seed.sh 1
  (investigate, write symptom / evidence / reasoning / fix / check for each fault, fix them)
  sudo bash check.sh 1
  sudo bash reset.sh
  sudo bash seed.sh 2
  sudo bash check.sh 2
  sudo bash reset.sh

  In a container or a VM without sshd and httpd:
  sudo NO_SERVICES=1 bash seed.sh 1      (and the same for round 2)
  This seeds only the policy faults; check.sh and reset.sh read the setting from the state file.

Files the kit writes (all removed by reset.sh)
  /var/lib/crypto-faults/                         state: round, policy before, services flag
  /etc/ssh/sshd_config.d/60-ciphers.conf          round 1 (any renamed copy is found by its comment)
  /etc/pki/faultlab/                              round 2: lab root, intermediate and leaf, 30 days
  /etc/httpd/conf.d/zz-faultlab.conf              round 2
  /etc/systemd/system/httpd.service.d/90-debug.conf   round 2
  /var/log/httpd/tls-keys.log                     round 2, if httpd writes it (shredded on reset)
  Your own .pmod files in /etc/crypto-policies/policies/modules/ are left alone.

Clean up
  sudo bash reset.sh
  update-crypto-policies --show     must print DEFAULT
  update-crypto-policies --check    must say the policy matches
  If the kit installed httpd: sudo dnf remove httpd mod_ssl (keep openssl if you use it)
