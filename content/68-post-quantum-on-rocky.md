---
title: "Post-quantum on Rocky: verify it, find the gaps, migrate calmly"
description: Rocky 10.1 and later add a post-quantum lock next to the classical one for key exchange, by default, and skip it without a word when the peer cannot use it. Prove which lock each connection got, find the gaps, use NO-PQ, FUTURE and FIPS safely, and plan the move to post-quantum signatures.
---

# 68 · Post-quantum on Rocky: verify it, find the gaps, migrate calmly

<ul class="module-meta">
  <li>⏱ ~3 hours</li>
  <li>6 labs + 1 optional</li>
  <li>Builds on: 64 · TLS under the hood, 65 · SSH under the hood, 66 · The algorithm catalog, 67 · The quantum threat and the new maths</li>
  <li>Environment: Tier C (Tier D optional)</li>
  <li>Verified: Rocky 10.3 policy files and TLS handshakes, 2026-12-06</li>
</ul>

You already have post-quantum crypto. If your Rocky machine runs 10.1 or later on the DEFAULT policy, it offered a post-quantum key exchange to every TLS and SSH peer this morning. Some peers took it. Some did not, and nothing told you which. Prove it.

This module is the operator's half of the quantum turn. You will check, on both ends, which lock each connection really got. You will find the places Rocky's post-quantum does not reach yet. And you will learn the switches (`NO-PQ`, `FUTURE`, `TEST-PQ`, `FIPS`) well enough to fix one gap without weakening everything else.

<div class="series-strip crypto-strip" data-here="4 5" data-pq="2:holds 3:holds 4:hybrid 5:pending" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Exchange and Sign (boxes 4 and 5 of 6). Quantum: Exchange hybrid on, Sign in progress; Hash and MAC and Cipher hold. Before: the quantum threat (module 67). After: every other place crypto lives on Rocky (module 69).*

<div class="quiz" data-title="Retrieval: module 64" data-answer="2" markdown>

Why does a Rocky 10.3 client send two key shares in one ClientHello?

- One share is for the server, the other for a middlebox
- A hybrid share for servers that know it and a classical share for servers that do not, so nobody needs an extra round trip
- TLS 1.3 always requires two shares

Right. The `*` marks in the `Groups` line pick one share from each list. A new server picks the hybrid, an old one picks X25519, and both answer at once.

</div>

<div class="quiz" data-title="Retrieval: module 65" data-answer="3" markdown>

Which part of an SSH connection on Rocky 10.3 is post-quantum by default?

- The host key
- The user key in `~/.ssh/id_ed25519`
- The key exchange, `mlkem768x25519-sha256`

Right. Only the exchange moved. Host keys and user keys are still ECDSA, Ed25519 or RSA, because OpenSSH 9.9p1 has no post-quantum key type.

</div>

<div class="quiz" data-title="Retrieval: module 67" data-answer="1" markdown>

Why did key exchange go post-quantum before signatures?

- Traffic recorded today can be decrypted once a large quantum computer exists; a handshake signature only matters while the connection is live
- Signatures are already quantum-safe
- Key exchange is cheaper to change because it has no keys

Right. That is harvest now, decrypt later. Long-lived signing keys are the exception, and they are the slow half of this module.

</div>

!!! abstract "What you'll learn"
    - Say in one sentence what post-quantum means on Rocky 10.1 and later, and what changed in 10.0, 10.1, 10.2 and 10.3.
    - Prove which key exchange a TLS or SSH connection used, at four levels: policy, back-end file, program, wire.
    - Explain silent fallback, and why `FUTURE` turns it into a refusal.
    - Find the gaps: Java and Go, IPsec, SSH keys, certificates and package signatures.
    - Use `NO-PQ` as a dated escape hatch, or a TLS-only subpolicy, instead of switching post-quantum off everywhere.
    - Read the FIPS policy's group order and say what FIPS mode does and does not prove about ML-KEM.
    - Write a calm migration plan with checks you can repeat at every minor release.

## The big picture

### Post-quantum on Rocky in one sentence

> Post-quantum on Rocky is a second lock added next to the old one for key exchange, on by default since 10.1 and silently skipped when the peer cannot speak it, so the skill is proving which lock each connection got on both ends and fixing gaps without weakening the whole policy.

Three ideas carry that sentence. **A second lock**: the hybrid runs classical X25519 (or a NIST curve) and ML-KEM together, so an attacker must break both. **Silently skipped**: when the other side does not know the hybrid, both sides fall back to the classical lock with no error and no log line. **Both ends**: your side's settings prove only what you offered; the peer decides what was used.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m68-second-lock.svg"
</div>
<figcaption>The same door in four situations. Each step changes one thing.</figcaption>
</figure>

<div class="step" data-title="Rocky 10.0" markdown>

One lock, X25519. A recorder who keeps this session could open it on the day a large quantum computer exists. [[pq:hndl]] [[state:classical]]

</div>

<div class="step" data-title="10.1 and later" markdown>

A second lock, ML-KEM, hangs on the same chain. Both secrets feed one session key, so the session holds as long as either lock holds. This is `X25519MLKEM768` in TLS and `mlkem768x25519-sha256` in SSH. [[promise:agreement]] [[state:hybrid]]

</div>

<div class="step" data-title="An old peer" markdown>

The peer's door has only the old lock. Your client still has both keys, uses the old one, and nothing warns you. The connection works and is classical.

</div>

<div class="step" data-title="A FUTURE client" markdown>

The `FUTURE` policy brings only the two-lock key set. An old door cannot take it, so the connection is refused. Silent fallback becomes a loud failure.

</div>

</div>

*In words: Rocky 10.0 used one classical lock; 10.1 and later add an ML-KEM lock on the same chain; an old peer silently gets only the classical lock; a FUTURE client refuses the old peer instead.*

### The few things that solve most problems

| Question | Command | Look for |
|---|---|---|
| Is post-quantum in my policy? | `grep -e MLKEM -e MLDSA -e KEM-ECDH /etc/crypto-policies/state/CURRENT.pol` | `group` starting `MLKEM768-X25519`, `key_exchange` starting `KEM-ECDH` |
| What will TLS offer? | `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` | `*?X25519MLKEM768` first [[state:hybrid]] |
| What did TLS get? | `curl -sv https://HOST/ -o /dev/null` | The `SSL connection` line names `X25519MLKEM768` in its third field |
| What will SSH offer, and get? | `ssh -G HOST`, `sudo sshd -T`, `ssh -v HOST` | `mlkem768x25519-sha256` |
| One peer breaks on the big hello | `DEFAULT:NO-PQ` on that client only, or a TLS-only subpolicy | A removal ticket with a date |

Pick the row by what you are asking. "Is it allowed?" is the first two rows. "Did it happen?" is the third and fourth, and only those prove anything about a real connection. The last row is the only fix most people ever need, and it has a better, narrower version later in this module.

### Words you'll see

| Term | Plain meaning |
|---|---|
| **Hybrid** | A classical key agreement and ML-KEM run together and mixed into one key. Breaking it needs both broken. |
| **Key share** | The public value a TLS 1.3 client sends in its first message for one group, so the server can answer at once. |
| **Silent fallback** | Both sides agree on a classical group because one side lacks the hybrid. No error, no log line. |
| **NO-PQ** | A subpolicy that removes every ML-KEM group, every ML-DSA and SLH-DSA signature and the hybrid key exchange. |
| **TEST-PQ** | An experimental subpolicy that adds pure ML-KEM, more hybrids and composite signatures. Not for production. |
| **FUTURE lockout** | Since Rocky 10.2, `FUTURE` allows only hybrids, so it cannot talk to classical-only peers at all. |
| **NIST hybrid** | A hybrid on a NIST curve: `SecP256r1MLKEM768` (TLS) or `mlkem768nistp256-sha256` (SSH). The FIPS policy puts these first. |
| **v6 key** | The new OpenPGP key format. Rocky's post-quantum package key uses it. GnuPG 2.4 cannot read it. |
| **sq** | The Sequoia OpenPGP command-line tool. It reads v6 keys. RPM on Rocky 10 also uses Sequoia inside. |

## The core skill: prove which lock a connection got

[[promise:agreement]] [[state:hybrid]]

Every check you will ever run on post-quantum fits in one funnel. Each level can only narrow the one above it. A setting at an upper level is a promise; only the bottom level is a fact.

<div class="funnel" data-focus="4" role="group" aria-label="SSH: policy, file, program, connection" markdown>

1. **Policy:** what the rulebook says. `update-crypto-policies --show`
2. **Back-end file:** what the rulebook compiled for SSH. `grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/opensshserver.config`
3. **Program:** what this ssh or sshd will really offer, drop-ins included. `ssh -G HOST | grep '^kexalgorithms '` and `sudo sshd -T | grep '^kexalgorithms '`
4. **Used:** what this connection negotiated. `ssh -v HOST true 2>&1 | grep 'kex: algorithm'`

</div>

<div class="funnel" data-focus="4" role="group" aria-label="TLS: policy, file, program, connection" markdown>

1. **Policy:** the same rulebook. `update-crypto-policies --show`
2. **Back-end file:** what OpenSSL may offer. `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config`
3. **Program:** what this program will offer. Check its own config for group settings (`--curves`, `ssl_ecdh_curve`, a private `OPENSSL_CONF`)
4. **Used:** what this connection negotiated. `curl -sv https://HOST/ -o /dev/null 2>&1 | grep 'SSL connection'` or `openssl s_client -connect HOST:443 </dev/null 2>/dev/null | grep -i 'group'`

</div>

*Each funnel goes from the rulebook down to one connection. A level can only remove options from the level above it, and only level 4 tells you what really happened.*

The SSH names read like this:

<div class="decode" role="group" aria-label="mlkem768x25519-sha256 decoded">
<span data-slot="kex" data-note="ML-KEM-768, the post-quantum half">mlkem768</span><span data-slot="kex" data-note="X25519, the classical half">x25519</span>-<span data-slot="hash" data-note="hash that combines the two secrets">sha256</span>
</div>

*Read as: SSH key exchange with ML-KEM-768 and X25519 together, their secrets combined with SHA-256. The TLS name for the same pair is `X25519MLKEM768`.*

Here is level 4 for TLS, captured on Rocky 10.3 with the system `curl` against a local test server. The third field of the line is the key exchange group.

<!-- ev: m68cap run.sh, curlfut.sh, nopqcurl.sh (curl 8.12.1 against a Python ssl server on Rocky's OpenSSL, P-256 certificate) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: curl names the negotiated group in one line"
    **Seen on:** the official Rocky 10.3 container image, x86_64, curl 8.12.1 over OpenSSL 3.5.9, localhost, 2026-12-06. The first line is the DEFAULT policy. The second is the same client after `update-crypto-policies --set DEFAULT:NO-PQ`.

    ```text
    * SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ecPublicKey
    * SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / x25519 / id-ecPublicKey
    ```

    **Check it yourself:** `curl -sv https://HOST/ -o /dev/null 2>&1 | grep 'SSL connection'`. The four fields are protocol, cipher suite, group and the certificate's key type.

For SSH the equivalent line comes from `ssh -v`. Our container had no SSH client, so we did not capture it. Look for a line that starts `debug1: kex: algorithm:` and ends with the method name, for example `mlkem768x25519-sha256`.

**Template.** When a question comes in ("is this link post-quantum?"), walk the funnel from the bottom:

1. Run the level 4 command from the client side. Note the group or method.
2. If it is classical, run level 3 on both ends. Did either side remove the hybrid in its own config?
3. If not, run level 2 on both ends. Is the hybrid in each back-end file?
4. If not, level 1: which policy, which subpolicies, and which Rocky release?

### Practice: which level answers it?

1. Your audit asks: "Does this server allow post-quantum SSH, including every drop-in?"

    ??? success "Answer"
        Level 3, on the server: `sudo sshd -T | grep '^kexalgorithms '`. The back-end file (level 2) misses drop-ins that sort before the policy include, and level 4 only shows one client's connection.

2. A developer says "my script's TLS calls are post-quantum because the box is on DEFAULT".

    ??? success "Answer"
        That is level 1, a promise. Ask for level 4 from inside the script's environment: run `curl -sv` to the same endpoint, or log the negotiated group in the program. If the endpoint is classical-only, the answer is classical whatever the policy says.

<div class="terminal-sim" data-title="Am I PQ?" data-prompt="[alex@rocky-lab ~]$ " markdown>

<div class="task" data-expect="update-crypto-policies --show" data-hint="update-crypto-policies has a --show option." markdown>

**Step 1.** Which policy is active?

```text
DEFAULT
```

</div>

<div class="task" data-expect="grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config" data-match="grep (-E )?['&quot;]?\^?Groups['&quot;]? /etc/crypto-policies/back-ends/opensslcnf\.config" data-hint="grep for ^Groups in /etc/crypto-policies/back-ends/opensslcnf.config" markdown>

**Step 2.** What may OpenSSL offer for TLS key exchange?

```text
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024/*?X25519:?secp256r1:?X448:?secp521r1:?secp384r1:?ffdhe2048:?ffdhe3072:?ffdhe4096:?ffdhe6144:?ffdhe8192
```

</div>

<div class="task" data-expect="curl -sv https://localhost:5050/ -o /dev/null 2>&1 | grep 'SSL connection'" data-match="curl -s?v.*https://localhost:5050/?.*grep ['&quot;]?SSL connection['&quot;]?" data-hint="curl -sv https://localhost:5050/ -o /dev/null 2>&1 | grep 'SSL connection'" markdown>

**Step 3.** A test server listens on `https://localhost:5050/`. Prove which group your connection used.

```text
* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ecPublicKey
```

</div>

</div>

Steps 1 and 2 are promises. Step 3 is the fact: this connection used the hybrid. Every output above was captured on Rocky 10.3.

## What each Rocky 10 release did

[[state:hybrid]] [[state:pending]]

Rocky 10 is one major version that updates in place. A 10.1 machine that runs `dnf update` gets the 10.3 rulebook, and its services keep the old lists until they restart. So "which release?" really means "which `crypto-policies` and `openssl` packages?".

<div class="series-strip version-strip" data-here="4" role="group" aria-label="Rocky 10 minor releases and post-quantum changes" markdown>

1. 10.0: preview only
2. 10.1: hybrids on by default
3. 10.2: FUTURE is PQ-only
4. 10.3: NO-HMAC-SHA1, IKEv2 ML-KEM opt-in

</div>

*You are here: 10.3 (4 of 4), where every capture on this page was made. The release that turned hybrids on was 10.1 (2 of 4). Check yours with `cat /etc/rocky-release` and `rpm -q crypto-policies openssl-libs`.*

| Release | TLS and SSH on DEFAULT | FUTURE and FIPS policy | Off switch and RPM |
|---|---|---|---|
| 10.0 | Classical: OpenSSL 3.2 has no ML-KEM; SSH starts `curve25519-sha256` | Classical | Post-quantum only as a preview package plus `DEFAULT:TEST-PQ` |
| 10.1 | OpenSSL 3.5. `X25519MLKEM768` first with one hybrid and one classical share; SSH starts `mlkem768x25519-sha256` | FUTURE: hybrids first, classical allowed. FIPS: hybrids for TLS only | `NO-PQ` added. RPM's post-quantum verification forced on, so `NO-PQ` did not reach RPM |
| 10.2 | Two NIST-curve SSH hybrids added; libssh gets the hybrids | FUTURE: hybrids only, TLS 1.3 only, no GSSAPI key exchange. FIPS: SSH gets the NIST hybrids | Unchanged |
| 10.3 | Unchanged; every OpenSSL group carries `?` | Unchanged | RPM follows the policy, so `NO-PQ` turns RPM's post-quantum off too. `NO-HMAC-SHA1` added. IKEv2 ML-KEM possible by hand in Libreswan, not in any policy |

<!-- ev: captures/cp-changelog.txt (rpm -q changelog option crypto-policies in the 10.3 image): 20250424 "LEGACY/DEFAULT/FUTURE: enable hybrid ML-KEM and pure ML-DSA", "NO-PQ: introduce", "drop crypto-policies-pq-preview subpackage, TEST-PQ goes into main one"; 20250602 "FIPS: enable hybrid ML-KEM (TLS only)"; 20250714 "openssl: send one PQ and one classic key_share"; 20250905 "rpm-sequoia: force enable all PQ algorithms for now"; 20251126/27 FUTURE; 20260216 FIPS NIST hybrids for openssh, libssh; 20260525 "rpm-sequoia: revert force-enabling PQ algorithms", "openssl: prefix every group and sigalg with a ?"; 20260708 NO-HMAC-SHA1; mapped to minors by date; 10.3 row observed in captures/be | inference | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: release boundaries come from the package changelog; the 10.3 row is observed"
    **Seen on:** the `crypto-policies` changelog and the generated files in the official Rocky 10.3 image, 2026-12-06. The entries are real, for example "openssl: send one PQ and one classic key_share; prioritize PQ groups", "FUTURE: disable kex other than KEM-ECDH" and "rpm-sequoia: revert force-enabling PQ algorithms". Which minor release first shipped each entry is our reading of the dates. We did not capture 10.0, 10.1 or 10.2 systems.

    **Check it yourself:** `rpm -q --changelog crypto-policies | grep -E '^\*|PQ|MLKEM|ML-KEM|FUTURE|rpm-sequoia' | head -40`

Each release has one line to look for. These folds tell you which line and which token, so you can check any machine without trusting this table.

??? question "Rocky 10.0: what to look for"
    `rpm -q openssl-libs` shows a 3.2 build. `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` lists only classical groups, with no `MLKEM` anywhere. `grep -c mlkem /etc/crypto-policies/back-ends/opensshserver.config` prints `0`. If someone installed the preview package and set `DEFAULT:TEST-PQ`, the hybrids appear through a plug-in provider; that package was obsoleted later, and [module 63](63-rockys-crypto-stack.md#engines-are-deprecated-and-the-100-preview-plug-in-is-gone) explains what replaced it. The fix for a 10.0 machine is `dnf update`, not a subpolicy.

??? question "Rocky 10.1: what to look for"
    The `Groups` line starts with `*?X25519MLKEM768`, and a second `*` marks `X25519` after the `/`. That pair of stars is the "one hybrid share, one classical share" behaviour. The SSH files start with `mlkem768x25519-sha256` and do not yet contain `mlkem768nistp256-sha256`. `ls /usr/share/crypto-policies/policies/modules/` shows `NO-PQ.pmod` and `TEST-PQ.pmod`. By our reading, the classical groups on 10.1 did not carry `?` yet.

??? question "Rocky 10.2: what to look for"
    On a `FUTURE` machine, `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` shows only the three hybrids, and `grep MinProtocol` on the same file shows `TLSv1.3`. `grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/opensshserver.config` prints three names, the two NIST-curve ones included. `grep -c -i mlkem /etc/crypto-policies/back-ends/libssh.config` prints `1`.

??? question "Rocky 10.3: what to look for"
    Every entry in the `Groups` line starts with `?`. `ls /usr/share/crypto-policies/policies/modules/` contains `NO-HMAC-SHA1.pmod`. On a `NO-PQ` machine, `grep '^mldsa87-ed448' /etc/crypto-policies/back-ends/rpm-sequoia.config` prints `mldsa87-ed448 = "never"`. By our reading of the changelog, RPM on 10.1 and 10.2 accepted post-quantum signatures whatever the policy said.

!!! version "Rocky 9 vs 10"
    Rocky 9's DEFAULT policy offers no post-quantum key exchange in TLS or SSH. A Rocky 10.3 client talking to a Rocky 9 server therefore falls back to `X25519` or `curve25519-sha256`, silently. Later Rocky 9 minor releases are reported to carry an opt-in subpolicy for hybrids; we have not confirmed that. On your Rocky 9 machine, `ls /usr/share/crypto-policies/policies/modules/` tells you what exists before you plan on it.

## Silent fallback: the bilingual greeting

[[promise:agreement]] [[pq:hndl]]

A Rocky client greets in two languages at once: the hybrid and plain X25519. A server that speaks the hybrid answers in it. A server that does not answers in X25519, and the client accepts, because DEFAULT still allows X25519. That is what makes post-quantum by default safe to ship, and what makes it easy to miss.

<div class="ladder" data-title="DEFAULT client, classical-only server" data-left="Client" data-right="Server" data-observer="Recorder keeps" data-reveal markdown>

<div class="msg" data-dir="right" data-label="ClientHello: hybrid + X25519 shares" data-seen="both public key shares" markdown>
1,534 bytes. Two key shares: `X25519MLKEM768` (1,216 bytes) and `X25519` (32 bytes).
</div>

<div class="msg" data-dir="left" data-label="ServerHello: X25519 share" data-seen="the server's classical share" markdown>
122 bytes. The server ignores the hybrid and picks the share it knows.
</div>

<div class="divider" data-label="Keys derived from X25519 only"></div>

<div class="msg" data-dir="left" data-lock data-label="Certificate, CertificateVerify, Finished" data-seen="ciphertext, openable later" markdown>
Encrypted, but only under a classical secret. [[pq:hndl]]
</div>

<div class="msg" data-dir="both" data-label="Both sides: success, no warning" data-seen="nothing more" markdown>
The client's program sees a normal TLS 1.3 connection.
</div>

</div>

<div class="ladder" data-title="FUTURE client, classical-only server" data-left="Client" data-right="Server" data-observer="Recorder keeps" data-reveal markdown>

<div class="msg" data-dir="right" data-label="ClientHello: hybrid share only" data-seen="one public key share" markdown>
1,405 bytes. One key share, `X25519MLKEM768`, and only hybrids listed.
</div>

<div class="msg" data-dir="left" data-fail data-label="Alert: handshake failure" data-seen="a plain alert" markdown>
The server finds no group it shares with the client. Its own log says `no suitable key share`.
</div>

<div class="msg" data-dir="both" data-label="Both sides: connection closed" data-seen="nothing more" markdown>
The client reports `ssl/tls alert handshake failure`.
</div>

</div>

*In words: the DEFAULT client offers a hybrid and a classical share, the old server answers with the classical one, and the connection succeeds without a warning, protected only by X25519. The FUTURE client offers only the hybrid, the old server has nothing to answer with, and the connection fails with a handshake-failure alert.*

We ran every pairing that matters between two processes on one Rocky 10.3 machine. Each side used its own copy of a captured back-end file, so the client and server could follow different policies. DEFAULT and FIPS clients sent two key shares, FUTURE one, NO-PQ one classical share.

| Client policy | Server policy | Server chose | Result |
|---|---|---|---|
| DEFAULT | DEFAULT | `X25519MLKEM768` | TLS 1.3 |
| DEFAULT | DEFAULT:NO-PQ | `X25519` | TLS 1.3, no warning |
| DEFAULT:NO-PQ | DEFAULT | `X25519` | TLS 1.3 |
| FUTURE | DEFAULT:NO-PQ | nothing | Refused: handshake failure |
| DEFAULT:NO-PQ | FUTURE | nothing | Refused: handshake failure |
| FUTURE:NO-PQ | DEFAULT | nothing | Refused before sending: `no suitable groups` |
| DEFAULT | FIPS policy | `X25519MLKEM768` | TLS 1.3 |
| FIPS policy | DEFAULT | `SecP256r1MLKEM768` | TLS 1.3 |
| FUTURE | FIPS policy | `X25519MLKEM768` | TLS 1.3 |
| FIPS policy | FUTURE | `SecP256r1MLKEM768` | TLS 1.3 |

Two rows deserve a second look. A FUTURE server refuses every classical-only client, which includes every Rocky 9 machine on DEFAULT. And `FUTURE:NO-PQ` does not even get as far as sending a ClientHello.

<!-- ev: m68cap run.sh with srv.py, cli.py and per-process OPENSSL_CONF copies of /etc/pki/tls/openssl.cnf whose crypto_policy include points at captures/be/<POLICY>/opensslcnf.config; output out-pairs.txt | observed | rockylinux/rockylinux:10.3 container, python3 3.12.16 over OpenSSL 3.5.9, localhost, P-256 certificate, 2026-12-06 -->
!!! evidence "Observed: ten client and server pairings on Rocky 10.3"
    **Seen on:** the official Rocky 10.3 container image, x86_64, 2026-12-06. Both ends were Python's `ssl` module over Rocky's OpenSSL 3.5.9; the client parsed its own ClientHello and the server's reply with a message callback. FIPS rows were captured with the FIPS policy file, not in FIPS mode. Every successful run used `TLS_AES_256_GCM_SHA384`. The exact error strings were `[SSL: SSLV3_ALERT_HANDSHAKE_FAILURE] ssl/tls alert handshake failure` on the client, `[SSL: NO_SUITABLE_KEY_SHARE] no suitable key share` on the server, and `[SSL: NO_SUITABLE_GROUPS] no suitable groups` for the `FUTURE:NO-PQ` client.

    **Check it yourself:** on a VM, `openssl s_server -accept 4433 -cert c.crt -key k.pem -groups X25519` plays the old server; then run a default `curl -sv` and look at the group field. Lab 5 does the FUTURE half.

<div class="quiz" data-title="Myth check" data-answer="3" markdown>

"If post-quantum key exchange does not work with a peer, Rocky shows an error, so no error means post-quantum." What is right?

- True on DEFAULT
- True, but only for SSH
- False: on DEFAULT the fallback to X25519 is silent; only FUTURE turns it into an error, and only the used-level check shows which one you got

Right. Silence means "it connected", not "it was hybrid". Run level 4 of the funnel.

</div>

## Where post-quantum reaches on Rocky, and where it stops

[[state:hybrid]] [[state:classical]] [[state:pending]]

The rulebook is one file, but not every lock in the house reads it, and not every reader has a post-quantum translation yet. Tap a tile to see its state and one command that shows it.

<div class="layers" data-layout="grid" data-hint="Tap a tile to see its post-quantum state and one command that shows it." markdown>

<div class="layer" data-label="TLS: OpenSSL, GnuTLS, NSS" data-tag="X25519MLKEM768" markdown>

[[state:hybrid]] [[fence:in]]

Hybrids first since 10.1 in all three libraries. curl, httpd, nginx, Python and most daemons use OpenSSL. Check: `grep -c -i mlkem /etc/crypto-policies/back-ends/{opensslcnf,gnutls,nss}.config`. Deep dive: [module 64](64-tls-under-the-hood.md#key-shares-guesses-and-helloretryrequest).

</div>

<div class="layer" data-label="SSH: OpenSSH and libssh" data-tag="mlkem768x25519-sha256" markdown>

[[state:hybrid]] [[fence:in]]

OpenSSH since 10.1, libssh since 10.2. Check: `sudo sshd -T | grep '^kexalgorithms '`. Deep dive: [module 65](65-ssh-under-the-hood.md#post-quantum-ssh-on-rocky-10).

</div>

<div class="layer" data-label="Certificates and TLS signatures" data-tag="ML-DSA allowed" markdown>

[[state:pending]] [[fence:in]]

The policy allows ML-DSA in TLS, and a private ML-DSA certificate works (captured below). No public certificate authority issues them. Check: `grep -o 'mldsa[0-9]*' /etc/crypto-policies/back-ends/opensslcnf.config`.

</div>

<div class="layer" data-label="SSH host and user keys" data-tag="classical" markdown>

[[state:classical]] [[fence:in]]

OpenSSH 9.9p1 has no post-quantum key type. Check: `ls /etc/ssh/ssh_host_*_key.pub`. Why: [module 65](65-ssh-under-the-hood.md#why-the-signatures-have-not-moved).

</div>

<div class="layer" data-label="RPM package signatures" data-tag="RSA only" markdown>

[[state:pending]] [[fence:in]]

Rocky's post-quantum key is published and imported; packages are still signed with RSA only. Check: `rpm -q gpg-pubkey`. Story: [module 47](47-trust-signatures-and-keys.md#two-key-files-with-one-name-and-a-certificate-gnupg-cannot-read).

</div>

<div class="layer" data-label="IPsec: Libreswan" data-tag="opt-in" markdown>

[[state:classical]] [[fence:in]]

No policy generates ML-KEM for IKEv2 on 10.3, not even `TEST-PQ`. Libreswan on 10.3 can add it by hand; we have not tested that syntax. Check: `grep -c -i mlkem /etc/crypto-policies/back-ends/libreswan.config` prints `0`.

</div>

<div class="layer" data-label="Java and Go" data-tag="own defaults" markdown>

[[fence:out]]

Both choose their own TLS groups. The Java back-end file has no group setting at all, and `NO-PQ` leaves it unchanged. Check: level 4 of the funnel against the service.

</div>

<div class="layer" data-label="Disks: LUKS" data-tag="AES-256" markdown>

[[pq:neither]] [[promise:secrecy]]

Symmetric encryption, already strong enough. Network-bound unlocking is another matter: [module 30](30-network-bound-encryption.md). Check: `sudo cryptsetup luksDump /dev/DEVICE | grep -i cipher`.

</div>

<div class="layer" data-label="Boot chain and kernel modules" data-tag="classical" data-center markdown>

[[state:classical]] [[fence:out]]

Secure Boot and module signing use RSA keys outside the policy. See [module 48](48-trust-secure-boot-and-reproducibility.md) and [module 29](29-secure-boot-and-drivers.md).

</div>

</div>

*In words: TLS and SSH key exchange are hybrid by default, Python included; certificates, package signatures and SSH keys are still classical or in progress; IPsec is opt-in only; Java and Go follow their own defaults; disks need no change.*

### Python, Java, Go and per-program settings

[[fence:in]] [[fence:out]]

A program that uses Rocky's OpenSSL follows the policy. A program that brings its own TLS code does not, and a program that sets its own group list beats the policy in both directions.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m68-runtimes-fence.svg"
</div>
<figcaption markdown>Inside the fence, the hybrids come from the policy. Java and Go pick their own; a per-program setting overrides the policy for that program.</figcaption>
</figure>

The figure shows who takes post-quantum settings from the rulebook: OpenSSL users including Python, GnuTLS, NSS, OpenSSH and libssh do; Java and Go do not; and any program given its own group list ignores the rulebook for that list.

- **Python** inherits Rocky's OpenSSL. Every server and most clients on this page were Python, and they switched policy exactly as the table above shows.
- **Java** reads the policy for what to *forbid* (old hashes, small keys) but not for groups. On Rocky 10.3 the generated `java.config` was byte-for-byte the same under `DEFAULT` and `DEFAULT:NO-PQ`, with no group entry at all. Whether your JDK offers a hybrid depends on the JDK version; test it at level 4.
- **Go** has offered `X25519MLKEM768` by default since Go 1.24, according to the Go project, and it does not read the policy. A Go binary is post-quantum or not on its own terms.
- **Per-program settings** win. We set the whole machine to `FUTURE` and then ran `curl --curves X25519` against a classical-only server: it connected with `x25519`. The same override also works the other way, so a stray `--curves` or `ssl_ecdh_curve` line can quietly remove the hybrid from one service on a DEFAULT machine.

<!-- ev: m68cap curlfut.sh (update-crypto-policies set FUTURE; curl default fails rc=35, curl curves option X25519 connects); captures/be/DEFAULT/java.config vs captures/be/DEFAULT_NO-PQ/java.config identical (diff); Go 1.24 release notes via research dossier | observed | rockylinux/rockylinux:10.3 container, curl 8.12.1, 2026-12-06 -->
!!! evidence "Observed: a per-program group list beats FUTURE"
    **Seen on:** the official Rocky 10.3 container image, curl 8.12.1, 2026-12-06, with the system policy set to `FUTURE` and a local server that knew only classical groups. Plain `curl` failed with `curl: (35) TLS connect error: error:0A000410:SSL routines::ssl/tls alert handshake failure`. `curl --curves X25519` connected and printed `SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / x25519 / id-ecPublicKey`. The Go statement comes from the Go project's release notes, not from a Rocky capture.

    **Check it yourself:** `grep -r -E 'curves|ecdh_curve|Groups|OPENSSL_CONF' /etc/httpd /etc/nginx /etc/systemd/system 2>/dev/null` finds most per-program overrides.

## The switches: NO-PQ, a narrower subpolicy, FUTURE and TEST-PQ

[[fence:in]]

Four policy settings touch post-quantum. This matrix shows what each one does to the names that matter, read from the generated files on Rocky 10.3. Pick a row to see its source line.

<!-- ev: captures/be/{DEFAULT,DEFAULT_NO-PQ,FUTURE,FIPS,DEFAULT_TEST-PQ}/{opensslcnf,openssh,opensshserver,rpm-sequoia}.config generated with update-crypto-policies set | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
<div class="matrix" data-pick data-title="Post-quantum switches, Rocky 10.3" markdown>

| Name | DEFAULT | DEFAULT:NO-PQ | FUTURE | FIPS | DEFAULT:TEST-PQ |
|------|---------|---------------|--------|------|-----------------|
| `X25519MLKEM768` | Preferred, key share sent | Off | Preferred, key share sent | Allowed, listed second | Preferred, key share sent |
| `SecP256r1MLKEM768` | Allowed | Off | Allowed | Preferred, key share sent | Allowed |
| `X25519` | Allowed, fallback key share | Preferred, key share sent | Off | Off | Allowed, fallback key share |
| `mlkem768` | Off | Off | Off | Off | Allowed, experimental |
| `mldsa65` | Allowed, ML-DSA listed first | Off | Allowed, ML-DSA listed first | Allowed, ML-DSA listed first | Allowed, plus composites |
| `mlkem768x25519-sha256` | Preferred | Off | Preferred | Off | Preferred |
| `mlkem768nistp256-sha256` | Allowed, second | Off | Allowed, second | Preferred | Allowed, second |
| `curve25519-sha256` | Allowed, after the hybrids | Preferred | Off | Off | Allowed, after the hybrids |
| `mldsa87-ed448` | Allowed | Off | Allowed | Allowed | Allowed |

<div class="matrix__src" markdown>

- **X25519MLKEM768**: the TLS `Groups` line. Re-check: `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config`. The FIPS line read the same observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07.
- **SecP256r1MLKEM768**: the same line. Only FIPS puts it first and sends its key share.
- **X25519**: the second list of the same line, after the `/`. FIPS and FUTURE have no X25519 at all.
- **mlkem768**: pure ML-KEM, with no classical half. Only `TEST-PQ` adds it, with an "experimental" warning.
- **mldsa65**: the `SignatureAlgorithms` line of the same file, which starts `?mldsa44:?mldsa65:?mldsa87`. Re-check: `grep -o 'mldsa[0-9]*' /etc/crypto-policies/back-ends/opensslcnf.config`.
- **mlkem768x25519-sha256**: the SSH `KexAlgorithms` line. Re-check: `grep '^KexAlgorithms' /etc/crypto-policies/back-ends/opensshserver.config`.
- **mlkem768nistp256-sha256**: the same SSH line. FIPS starts with it.
- **curve25519-sha256**: the same SSH line. It is the classical fallback on DEFAULT.
- **mldsa87-ed448**: RPM's OpenPGP back-end, the algorithm of Rocky's post-quantum package key. Re-check: `grep '^mldsa87-ed448' /etc/crypto-policies/back-ends/rpm-sequoia.config` (`"always"` or `"never"`).

</div>

</div>

<!-- ev: captures/be generated files per policy, crypto-policies 20260811 | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Every cell comes from the files generated by crypto-policies 20260811. These lists change with `crypto-policies` updates, usually at a minor release. Volatility: medium.

    **Re-check:** `rpm -q crypto-policies; grep -E '^(Groups|SignatureAlgorithms)' /etc/crypto-policies/back-ends/opensslcnf.config`

### NO-PQ: an escape hatch, not hardening

[[state:classical]]

`NO-PQ` exists for one job: a peer, often a middlebox, that breaks when it sees the bigger hybrid hello. Here is the whole module on Rocky 10.3, blank lines removed:

```console
$ grep -v '^$' /usr/share/crypto-policies/policies/modules/NO-PQ.pmod
# A subpolicy that's meant to disable everything TEST-PQ enables.
# Can also be used with LEGACY/DEFAULT/FUTURE to disable just the PQ algorithms.
# %suppress_experimental_value_warnings=true
group = -*MLKEM*
sign = -*MLDSA* -*SLHDSA*
# %suppress_experimental_value_warnings=false
key_exchange = -KEM-ECDH
$ sudo update-crypto-policies --set DEFAULT:NO-PQ
Setting system policy to DEFAULT:NO-PQ
Note: System-wide crypto policies are applied on application start-up.
It is recommended to restart the system for the change of policies
to fully take place.
```

Three rules: no ML-KEM groups, no ML-DSA or SLH-DSA signatures, no hybrid key exchange. After it, `grep -c -i mlkem` found nothing in the OpenSSL, GnuTLS, NSS, OpenSSH or libssh files. Three things about it catch people out.

1. **It removes post-quantum signatures too.** A NO-PQ client cannot talk to a server with an ML-DSA certificate. We captured that: the server logged `no suitable signature algorithm` and curl failed with exit code 35.
2. **On 10.3 it also reaches RPM.** The RPM back-end switches `mldsa87-ed448` and the SLH-DSA sets to `"never"`. Today that changes nothing, because no package carries a post-quantum signature. On the day Rocky starts signing with its post-quantum key, a NO-PQ machine will refuse to use that signature. We expect RPM to fall back on the classical one, but nobody can test that until such a package exists. On 10.1 and 10.2, by our reading of the changelog, RPM ignored `NO-PQ`, and the `-*SLHDSA*` rule arrived with 10.3.
3. **It applies at start-up.** `update-crypto-policies` restarts sshd for you (module 63 showed the script). Everything else keeps its old lists until you restart it.

So treat `NO-PQ` like a firewall exception: on the one client that needs it, with a ticket, an owner and a review date, and re-checked at every minor upgrade.

### Narrower: drop post-quantum from TLS only

[[state:hybrid]]

If only a TLS middlebox is the problem, there is no reason to lose the SSH hybrid as well. A two-line custom subpolicy scoped to TLS does exactly that. We tested it on Rocky 10.3.

```ini title="/etc/crypto-policies/policies/modules/TLS-NO-PQ.pmod"
# Drop the ML-KEM hybrids from TLS only; SSH keeps them.
# %suppress_experimental_value_warnings=true
group@TLS = -*MLKEM*
# %suppress_experimental_value_warnings=false
```

```console
$ sudo update-crypto-policies --set DEFAULT:TLS-NO-PQ
Setting system policy to DEFAULT:TLS-NO-PQ
…
$ grep -c -i mlkem /etc/crypto-policies/back-ends/{opensslcnf,gnutls,nss,openssh,opensshserver,libssh}.config
/etc/crypto-policies/back-ends/opensslcnf.config:0
/etc/crypto-policies/back-ends/gnutls.config:0
/etc/crypto-policies/back-ends/nss.config:0
/etc/crypto-policies/back-ends/openssh.config:1
/etc/crypto-policies/back-ends/opensshserver.config:1
/etc/crypto-policies/back-ends/libssh.config:1
$ sudo update-crypto-policies --check
The configured policy matches the generated policy
```

The three TLS libraries lost the hybrids; the three SSH files kept them. The two `%suppress_experimental_value_warnings` comments are copied from `NO-PQ.pmod`. Without them, `update-crypto-policies` prints an `ExperimentalValueWarning` listing the `TEST-PQ`-only groups the wildcard matched; the result is the same. [Module 33](33-tls-and-crypto-policies.md#subpolicies-and-custom-modules) has the full `.pmod` grammar.

<!-- ev: m68cap pol.sh and pmod2.sh (cat NO-PQ.pmod; set DEFAULT:NO-PQ; custom TLS-NO-PQ.pmod; grep -c mlkem; check) and pqtls.sh (NO-PQ client vs ML-DSA-65 server: server "no suitable signature algorithm", curl rc=35); captures/be/DEFAULT_NO-PQ/rpm-sequoia.config "never" | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: NO-PQ empties every TLS and SSH file; the TLS-scoped module empties only TLS"
    **Seen on:** the official Rocky 10.3 container image, 2026-12-06. Both commands returned 0. With `DEFAULT:NO-PQ` the only files still mentioning ML-KEM were the two Sequoia files. They name the hybrids in an `ignore_invalid` list and set each one to `"never"`. With `DEFAULT:TLS-NO-PQ` the SSH files kept `mlkem768x25519-sha256`, `mlkem768nistp256-sha256` and `mlkem1024nistp384-sha384` at the front.

    **Check it yourself:** create the module, set it, run the `grep -c` line above, then `sudo update-crypto-policies --set DEFAULT` and delete the file.

### FUTURE: a lockout, not a stricter DEFAULT

[[state:hybrid]]

Since Rocky 10.2, `FUTURE` allows only the three hybrid groups, only TLS 1.3, and only the three hybrid SSH key exchanges. It also writes `GSSAPIKeyExchange no`, so Kerberos-based SSH key exchange stops ([module 26](26-centralized-identity.md)). That is a fine policy for a lab where every peer is Rocky 10.2 or later. It is a lockout anywhere else: every Rocky 9 machine, most appliances and many public sites are classical-only peers.

We captured the failure with curl, the same library `dnf` downloads with:

```console
$ sudo update-crypto-policies --set FUTURE
Setting system policy to FUTURE
…
$ curl -sS --cacert cert.pem https://localhost:5030/ -o /dev/null
curl: (35) TLS connect error: error:0A000410:SSL routines::ssl/tls alert handshake failure
```

The server on port 5030 knew only classical groups. Note what the message does not say: it never mentions post-quantum, ML-KEM or the policy. That is why this failure costs people an afternoon.

FUTURE has a second rule that bites first on a real machine. It requires RSA keys of at least 3072 bits. On a Rocky 10.3 VM on 2026-12-07, Rocky's own mirrors negotiated `X25519MLKEM768` under DEFAULT, so they do speak the hybrid. Their certificate carries a 2048-bit RSA key, though, and under FUTURE `dnf` refused it:

```text
Curl error (60): SSL peer certificate or SSH remote key was not OK for https://mirrors.rockylinux.org/mirrorlist?arch=x86_64&repo=BaseOS-10 [SSL certificate problem: EE certificate key too weak]
```

So FUTURE breaks `dnf` because of key size, not because of missing hybrids. A classical-only peer would fail too, with the handshake error above.

### TEST-PQ, and the one combination never to set

`TEST-PQ` adds pure ML-KEM groups, MLKEM512 hybrids, more hybrids and composite ML-DSA signatures. Its own header says "Not for production use. May disappear with the next update." Setting it on Rocky 10.3 printed twenty `ExperimentalValueWarning` lines. Its SSH lists are the same as DEFAULT's. It is not how you turn post-quantum on: since 10.1, DEFAULT already did that.

`FUTURE:NO-PQ` is the trap. FUTURE allows only hybrids, NO-PQ removes them, and nothing is left. `update-crypto-policies` accepts it and exits with status 0. A TLS client under it fails before it sends anything:

```text
SSLError: [SSL: NO_SUITABLE_GROUPS] no suitable groups (_ssl.c:999)
```

For SSH the generated files lose their `KexAlgorithms` line completely, which hands the decision back to OpenSSH's compiled-in defaults ([module 65](65-ssh-under-the-hood.md#the-off-switch-and-its-trap) explains why that is worse than it sounds). Never set it.

<div class="quiz" data-answer="2" markdown>

A colleague wants the "most quantum-safe" setting for a web server that serves the public, and proposes `FUTURE`. What is the best answer?

- Good idea: FUTURE is DEFAULT with stronger choices
- Not for this server: since 10.2 FUTURE refuses every classical-only client, and many public clients are still classical; DEFAULT already prefers the hybrid
- Use `DEFAULT:TEST-PQ` instead, which is how Rocky enables post-quantum

Right. DEFAULT already gives every capable client the hybrid. FUTURE only adds refusals. TEST-PQ is experimental and was the 10.0 route.

</div>

## FIPS: NIST curves first

[[state:hybrid]] [[promise:agreement]]

FIPS changes the hybrid, not the idea. The FIPS policy prefers the hybrids built on NIST curves, `SecP256r1MLKEM768` in TLS and `mlkem768nistp256-sha256` in SSH, because the classical half then comes from a curve FIPS approves. It still lists `X25519MLKEM768`, second, and it drops plain X25519 and Curve25519 entirely.

```console
$ grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config
Groups = *?SecP256r1MLKEM768:?p256_mlkem768:?X25519MLKEM768:?x25519_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024/*?secp256r1:?secp521r1:?secp384r1:?ffdhe2048:?ffdhe3072:?ffdhe4096:?ffdhe6144:?ffdhe8192
```

That line was captured with the FIPS policy set, and it read the same observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07. The pairing table above shows what it does on the wire: a FIPS-policy client sends a 1,249-byte P-256 hybrid share plus a 65-byte P-256 share, and a DEFAULT server picks the P-256 hybrid. A DEFAULT client talking to a FIPS-policy server still got `X25519MLKEM768`, because the server allows it and the client had already sent that share.

The library side has moved too. On Rocky 10.3 the FIPS provider package carries the same version as the rest of OpenSSL, 3.5.9, and it contains the post-quantum algorithms.

<!-- ev: m68cap fipsprov.py (OSSL_PROVIDER_load "fips", EVP_KEM_do_all_provided and EVP_SIGNATURE_do_all_provided grouped by provider) and rpm -qi openssl-fips-provider | observed | rockylinux/rockylinux:10.3 container, not booted with fips=1, 2026-12-06 -->
!!! evidence "Observed: Rocky 10.3's FIPS provider contains ML-KEM, ML-DSA and SLH-DSA"
    **Seen on:** the official Rocky 10.3 container image, x86_64, `openssl-fips-provider` 3.5.9, 2026-12-06. We loaded the `fips` provider by hand in a container that was not in FIPS mode and listed what it offers. It reported the same seven post-quantum KEMs as the default provider (`ML-KEM-512`, `ML-KEM-768`, `ML-KEM-1024` and four hybrids) and the same fifteen ML-DSA and SLH-DSA signatures.

    **Check it yourself:** on a `fips=1` VM, `openssl list -kem-algorithms` shows each name with its provider. We did that observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07: `ML-KEM-512`, `ML-KEM-768`, `ML-KEM-1024`, `X25519MLKEM768`, `SecP256r1MLKEM768` and `SecP384r1MLKEM1024` were listed under both `@ default` and `@ fips`, with no plain X25519 or X448 KEM under `@ fips`. `openssl genpkey` made ML-KEM-768 and ML-DSA-65 keys. It also made an Ed25519 key, even though OpenSSH refused Ed25519 on the same boot.

What that does not tell you is whether that exact module build holds a FIPS 140-3 certificate that covers ML-KEM. "FIPS" means three things (policy, mode, validation), and [module 63](63-rockys-crypto-stack.md#fips-one-switch-three-different-claims) shows how to check each. A machine can be in FIPS mode and negotiate a hybrid whose ML-KEM half is not covered by any certificate you hold. If your auditors need that distinction written down, write it in your dossier. And if your FIPS team expected `X25519MLKEM768` and files a bug about `SecP256r1MLKEM768`, close it: that is the design, and the connection is still hybrid.

!!! version "The FIPS trap: what changes between policy and mode"
    With only the FIPS *policy* set, we saw the NIST hybrid first and X25519 gone. In real FIPS *mode* the libraries also enforce the provider's rules. Here is what survived, observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07:

    ```text
    s_client, no -groups        Negotiated TLS1.3 group: SecP256r1MLKEM768
    s_client -groups X25519MLKEM768   Negotiated TLS1.3 group: X25519MLKEM768
    s_client -groups P-256      Peer Temp Key: ECDH, prime256v1, 256 bits
    s_client -groups X25519     Call to SSL_CONF_cmd(-groups, X25519) failed
    ssh -v localhost            kex: algorithm: mlkem768nistp256-sha256
    ssh -o KexAlgorithms=mlkem768x25519-sha256   no matching key exchange method found
    ```

    So FIPS mode does not refuse the X25519 hybrid in TLS: asked for by name, against our local P-256 server, it was negotiated. Plain X25519 is refused outright, before any connection. SSH is stricter: sshd offers only the NIST-curve hybrids, so an SSH connection between two FIPS-mode Rocky 10.3 hosts is post-quantum hybrid by default, and `mlkem768x25519-sha256` is refused. FIPS mode also refuses Ed25519 SSH keys, which can lock you out; [module 65](65-ssh-under-the-hood.md) has the details.

<div class="quiz" data-answer="3" markdown>

The FIPS policy file on Rocky 10.3 lists which TLS groups?

- Only `SecP256r1MLKEM768` and `SecP384r1MLKEM1024`
- No hybrids at all, because ML-KEM is not validated
- `SecP256r1MLKEM768` first, then `X25519MLKEM768` and `SecP384r1MLKEM1024`, then classical NIST curves and finite-field groups, with no X25519

Right. The file still lists the X25519 hybrid, second. On our `fips=1` VM a client could still negotiate it when it asked by name.

</div>

## Signatures: the slow half

[[promise:authenticity]] [[state:pending]] [[pq:forgery]]

Key exchange is done by default. Signatures are where the work is, and Rocky is at an interesting point: the machines can already check a post-quantum package signature, and no package carries one.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m68-signing-lag.svg"
</div>
<figcaption markdown>Two keys in one file, both imported, one stamp in use.</figcaption>
</figure>

The figure shows the Rocky 10 key file holding an RSA key and an ML-DSA-87 plus Ed448 key, both imported into the RPM keyring, while each package carries only the RSA signature and the post-quantum stamp is not used yet.

<!-- ev: m68cap keys.sh and pgp.py (armored blocks, packet versions and algorithm IDs of /etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10; rpm -q gpg-pubkey; RSAHEADER:pgpsig) and census.py (OPENPGP tag of every installed package, signature version and algorithm) | observed | rockylinux/rockylinux:10.3 container, rocky-gpg-keys-10.3-1.0, rpm 4.19.1.1, 2026-12-06 -->
!!! evidence "Observed: the post-quantum key is published and imported; every package is RSA-signed"
    **Seen on:** the official Rocky 10.3 container image, x86_64, 2026-12-06. `/etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10` is 18,586 bytes and holds two armored blocks: a version 4 RSA key and a version 6 key with OpenPGP algorithm 31, ML-DSA-87 combined with Ed448. Both carry the user ID "Release Engineering (Rocky Linux 10)". Both are imported in the image's RPM database:

    ```text
    gpg-pubkey-6fedfc85-682ae1a9 Release Engineering (Rocky Linux 10) <releng@rockylinux.org> public key
    gpg-pubkey-2ebba43f-6a7b0932 Release Engineering (Rocky Linux 10) <releng@rockylinux.org> public key
    ```

    We decoded the signature of every installed package: 137 of 137 packages carry exactly one signature, version 4, RSA. The four packages we printed in full (`bash`, `openssl-libs`, `crypto-policies`, `rpm`) all name key ID `5b106c736fedfc85`.

    **Check it yourself:** `rpm -q gpg-pubkey` and `rpm -q --qf '[%{OPENPGP}\n]' bash | grep -c .` (one line per signature). To read the v6 key yourself, use `sq` from the `sequoia-sq` package: GnuPG 2.4 on Rocky 10 rejects the file, as [module 47](47-trust-signatures-and-keys.md#two-key-files-with-one-name-and-a-certificate-gnupg-cannot-read) shows.

<!-- ev: m68cap census.py (OPENPGP tag of all 137 installed packages) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    The signing side can change with any package rebuild, without a new release. Volatility: high.

    **Re-check:** `rpm -qa --qf '%{NAME} [%{OPENPGP},]\n' | awk -F, '{print NF-1}' | sort | uniq -c` counts packages by number of signatures.

### Post-quantum certificates: fine in your lab, absent on the internet

[[promise:authenticity]]

The DEFAULT policy already lists `mldsa44`, `mldsa65` and `mldsa87` first among TLS signature algorithms, so a Rocky 10.3 client accepts an ML-DSA certificate from your own CA. We proved it end to end with a self-signed ML-DSA-65 certificate, like the one from module 67's Lab 3:

```text
* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ml-dsa-65
```

That one connection is post-quantum in both public-key jobs: a hybrid key exchange and an ML-DSA-65 signature. Our message parser saw a 3,309-byte signature in CertificateVerify and a 5,508-byte Certificate message for a single self-signed certificate. A real chain costs more; [module 64](64-tls-under-the-hood.md#what-a-post-quantum-certificate-chain-would-cost) measured it.

<!-- ev: m68cap pqtls.sh (mkpq.py builds a self-signed ML-DSA-65 certificate with libcrypto via ctypes; Python ssl server; sigcli.py parses CertificateVerify scheme 0x0905; curl -v) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, curl 8.12.1, 2026-12-06 -->
!!! evidence "Observed: a fully post-quantum TLS 1.3 handshake on Rocky 10.3"
    **Seen on:** the official Rocky 10.3 container image, 2026-12-06. Server: Python `ssl` with a self-signed ML-DSA-65 certificate for `pq.lab.example` (5,495 bytes DER). Client: system curl on DEFAULT. curl reported `SSL certificate verify ok.` The same client switched to `DEFAULT:NO-PQ` failed, and the server logged `[SSL: NO_SUITABLE_SIGNATURE_ALGORITHM] no suitable signature algorithm`.

    **Check it yourself:** Lab 2.

Use ML-DSA certificates for private PKI experiments only: internal services, a lab CA, mTLS between your own machines. No public certificate authority issues them as of December 2026, and browsers would not accept one. SSH has no post-quantum host or user keys at all in Rocky 10's OpenSSH.

## On the wire: big hellos, middleboxes and warnings

[[promise:agreement]] [[state:hybrid]]

The hybrid costs bytes, not round trips. That is fine for the endpoints and occasionally fatal for the boxes in between.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m68-big-hello.svg"
</div>
<figcaption markdown>A classical hello fits in one TCP segment; a hybrid hello needs two. Some old middleboxes only look at the first.</figcaption>
</figure>

The figure shows a classical ClientHello passing an old middlebox in one segment, and a hybrid ClientHello split over two segments that the same middlebox stalls, so the handshake times out.

<!-- ev: captures/tls/handshakes.txt and m68cap out-pairs.txt (ClientHello and ServerHello body sizes from the message callback) and out-pqtls.txt (Certificate message) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, localhost, 2026-12-06 -->
<div class="barchart" data-scale="log" data-unit="bytes" data-mark="1460|One TCP segment of payload (typical)" data-title="First messages on the wire, Rocky 10.3" markdown>

| Message | Bytes | Kind |
|---------|------:|------|
| ClientHello, DEFAULT:NO-PQ | 512 | classic |
| ServerHello, classical answer | 122 | classic |
| ClientHello, FUTURE | 1,405 | hybrid |
| ClientHello, DEFAULT | 1,534 | hybrid |
| ClientHello, FIPS policy | 1,564 | hybrid |
| ServerHello, X25519MLKEM768 answer | 1,210 | hybrid |
| ServerHello, SecP256r1MLKEM768 answer | 1,243 | hybrid |
| Certificate, one ML-DSA-65 certificate | 5,508 | pq |

</div>

*The DEFAULT ClientHello is three times the classical one and just over one typical TCP segment. The server's answer grows tenfold but still fits in one. A post-quantum certificate is the next jump, about four segments for a single self-signed certificate.*

Most networks never notice. The ones that do have a firewall, load balancer or TLS inspection box that expects the whole ClientHello in the first packet. Those boxes stall or drop the connection, and the symptom is a timeout, not an error. The first worked story below is exactly that.

### Will anyone warn you?

Not your Rocky client. Rocky 10's OpenSSH is 9.9p1, which has no post-quantum warning. Newer OpenSSH clients do warn. According to the OpenSSH project, release 10.1 prints `** WARNING: connection is not using a post-quantum key exchange algorithm.` when the server offers no post-quantum method, and an `ssh_config` option called `WarnWeakCrypto` controls it. Developers on new laptops will see that warning when they reach your Rocky 9 servers, Rocky 10.0 servers that were never updated, and any Rocky 10 server set to `NO-PQ`. By our reading, Rocky servers on the FIPS policy trigger it too: their only SSH hybrids are the two NIST-curve ones, which upstream OpenSSH does not implement, so a new laptop falls back to `ecdh-sha2-nistp256`. That warning is a free inventory: collect the host names.

## Migrating calmly

[[state:hybrid]] [[state:pending]]

There is no emergency on a Rocky 10.1+ machine, and there is real work. The order matters more than the speed.

```mermaid
flowchart TB
    accTitle: A calm post-quantum migration order
    accDescr: Update and verify the default first, then find classical peers and programs outside the policy, then fix middleboxes, then start on signatures, and re-check at every minor release.
    A["Step 1: every Rocky 10 host on 10.1 or later, policy DEFAULT"] --> B["Step 2: verify at level 4 with curl -sv and ssh -v"]
    B --> C["Step 3: list classical peers such as Rocky 9, appliances, partners"]
    C --> D["Step 4: list programs outside the fence such as Java, Go, own group lists"]
    D --> E["Step 5: fix middleboxes, NO-PQ only as a dated exception"]
    E --> F["Step 6: inventory long-lived signing keys, try ML-DSA in a lab CA"]
    F --> G["Step 7: re-check after every minor release"]
```

Read it top to bottom. Steps 1 and 2 cover most traffic in an afternoon. Steps 3 and 4 find where the hybrid cannot reach. Step 5 fixes the rare breakage without giving up post-quantum everywhere. Step 6 is the long road, and step 7 keeps the evidence fresh.

<div class="decision" markdown>

<div class="node" data-id="start" markdown>

**Do I need to do anything about post-quantum today?** Start here: is the machine Rocky 10.1 or later on DEFAULT, LEGACY or FUTURE?

<button data-goto="old">No, older or NO-PQ</button> <button data-goto="fips">It is a FIPS machine</button> <button data-goto="data">Yes</button>

</div>

<div class="node" data-id="old" markdown>

**Update or plan.** A Rocky 10.0 machine needs `dnf update` and a restart of its services. A Rocky 9 machine stays classical: put it on the migration list. A `NO-PQ` machine needs its ticket checked: is the broken peer still there?

</div>

<div class="node" data-id="fips" markdown>

**Expect NIST hybrids.** `SecP256r1MLKEM768` and `mlkem768nistp256-sha256` are correct here. Record in your dossier which hybrids your FIPS machines negotiate (Lab 7), and what your auditors accept about the ML-KEM half.

</div>

<div class="node" data-id="data" markdown>

**Does this machine send data over the network that must stay secret for years?**

<button data-goto="verify">Yes</button> <button data-goto="sign">No, but it signs things or trusts long-lived keys</button> <button data-goto="calm">Neither</button>

</div>

<div class="node" data-id="calm" markdown>

**Nothing urgent.** Keep DEFAULT, keep the machine updated, and re-run Lab 1 after each minor release.

</div>

<div class="node" data-id="verify" markdown>

**Verify both ends at level 4.** Run `curl -sv` and `ssh -v` on the real paths. Any classical result is a peer to fix or a program outside the fence. Odd timeouts after an upgrade: test `-groups X25519`, then use a TLS-only subpolicy as a dated exception.

</div>

<div class="node" data-id="sign" markdown>

**Start the signature inventory.** List keys that are trusted for years: your package signing, firmware, internal root CAs. Try ML-DSA in a lab CA. Watch Rocky's package signatures with `rpm -q --qf '[%{OPENPGP}\n]'`.

</div>

</div>

A checklist you can copy into a ticket:

- [ ] Every Rocky 10 host is on 10.1 or later and reports `DEFAULT` or a documented exception
- [ ] Every long-running TLS and SSH service restarted since the last `crypto-policies` update
- [ ] Level 4 evidence for each critical path: one `curl -sv` or `ssh -v` line, dated
- [ ] List of classical peers (Rocky 9, appliances, partners), each with an owner
- [ ] List of programs with their own group lists or their own TLS code (Java, Go, `--curves`, `ssl_ecdh_curve`)
- [ ] Every `NO-PQ` or `TLS-NO-PQ` host has a ticket with a review date
- [ ] No host on `FUTURE` that must talk to classical peers; no host on `FUTURE:NO-PQ`, ever
- [ ] Inventory of long-lived signing keys and internal CAs, with the year each must be replaced
- [ ] A calendar date to re-run this list after the next minor release

## Worked stories

### One service times out after the upgrade

**Symptom.** After moving the client fleet to Rocky 10.1, connections to one internal web service time out. Rocky 9 clients reach it fine. Nothing is logged on the service itself.

**Evidence.** From an affected client, `openssl s_client -connect svc.example.lan:443 -groups X25519 </dev/null` completes, while the same command without `-groups` hangs until it times out. `curl -sv --curves X25519 https://svc.example.lan/` works; plain `curl -sv https://svc.example.lan/` does not.

**Reasoning.** The only thing `-groups X25519` changes is the size of the first message: one 32-byte share instead of a hybrid share plus a classical one, 512 bytes instead of 1,534 in our captures. The service sits behind an old load balancer, and the bigger ClientHello no longer fits in one TCP segment. Rocky 9 clients never send it.

**Fix.** Upgrade or reconfigure the load balancer; that is the real fix. As a stopgap, set `DEFAULT:TLS-NO-PQ` (or `DEFAULT:NO-PQ`) on the affected clients only, and open a ticket to remove it.

**Check.** After the load balancer fix and a return to `DEFAULT`, `curl -sv https://svc.example.lan/ -o /dev/null 2>&1 | grep 'SSL connection'` shows `X25519MLKEM768`.

### New laptops warn about the bastion

**Symptom.** Developers with new laptops report "connection is not using a post-quantum key exchange algorithm" when they reach the company's Rocky 9 bastion. Connections from Rocky 10 desktops show nothing.

**Evidence.** On a laptop, `ssh -v bastion true 2>&1 | grep 'kex: algorithm'` shows `curve25519-sha256`. On the bastion, `sudo sshd -T | grep '^kexalgorithms '` lists no `mlkem` name.

**Reasoning.** The laptops run OpenSSH 10.1 or later, which warns when the server offers no post-quantum method. Rocky 9's DEFAULT offers none. Rocky 10 desktops run 9.9p1, which never warns, so they were classical too, just quietly.

**Fix.** Rebuild the bastion on Rocky 10.1 or later on DEFAULT. Do not tell developers to silence the warning; it is pointing at a real harvest-now, decrypt-later gap.

**Check.** The warning is gone, and the laptop's `ssh -v` line ends in `mlkem768x25519-sha256`.

### FUTURE for security, then dnf broke

**Symptom.** A hardening ticket set `FUTURE` on a Rocky 10.2 server. The next day `dnf makecache` fails for every mirror, and an integration with a partner API stops.

**Evidence.** `update-crypto-policies --show` prints `FUTURE`. The `dnf` error ends in `[SSL certificate problem: EE certificate key too weak]`, and `curl https://dl.rockylinux.org/` gives `curl: (60) SSL certificate problem: EE certificate key too weak`. The partner API fails differently: `ssl/tls alert handshake failure`.

**Reasoning.** Two FUTURE rules are at work. The mirrors speak the hybrid (under DEFAULT, `openssl s_client` shows `Negotiated TLS1.3 group: X25519MLKEM768`), but their certificate has a 2048-bit RSA key, and FUTURE demands at least 3072 bits. The partner is classical-only, and since 10.2 FUTURE allows only hybrid groups, so the two have no group in common. DEFAULT already preferred the hybrid with every peer that could use it, so FUTURE added refusals and no protection.

**Fix.** `sudo update-crypto-policies --set DEFAULT`, then restart the services. If the ticket wanted something specific, such as no TLS 1.2, write a small custom subpolicy for that one rule.

**Check.** `sudo dnf makecache` succeeds, and `curl -sv` to the partner shows a group.

??? question "Diagnose it: your turn"
    A team set `DEFAULT:NO-PQ` on its build hosts last year for a middlebox problem. This week a build host cannot reach a new internal service. The service team says "it works from everywhere else". From the build host, `curl -sv https://newsvc.lab.example/` fails with exit code 35 and `ssl/tls alert handshake failure`. The service's log says `no suitable signature algorithm`. What is going on, and what do you fix?

    ??? success "Answer"
        The new service uses an ML-DSA certificate from the internal lab CA. `NO-PQ` removes post-quantum *signatures* as well as key exchange, so the build host no longer accepts ML-DSA, and the server has no other certificate to offer. We captured exactly this pairing. Fix: check whether the old middlebox is still there. If not, return the build hosts to `DEFAULT`. If it is, replace `NO-PQ` with the TLS-scoped `group@TLS = -*MLKEM*` module, which removes only the hybrid groups and keeps ML-DSA. Check: `curl -sv` shows `id-ml-dsa-65` in the `SSL connection` line.

## Labs

!!! lab "Lab 1: Am I PQ?"

    - **Tier** A: one Rocky 10 VM, 10.1 or later, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: every command except the `openssh` version was run; the container has no `openssh` package. On a Rocky 10.3 VM on 2026-12-07, `rpm -q` reported `openssh-9.9p1-34.el10_3.rocky.0.1`
    - **Promise** [[promise:agreement]]

    **Goal:** Read levels 1 and 2 of the funnel on your machine and record the release.

    1. The release and the packages:

        ```bash
        cat /etc/rocky-release
        rpm -q crypto-policies openssl-libs openssh
        ```

    2. The policy and its post-quantum lines:

        ```bash
        update-crypto-policies --show
        grep -E 'MLKEM|MLDSA|KEM-ECDH' /etc/crypto-policies/state/CURRENT.pol | cut -c1-80
        ```

    3. What OpenSSL and SSH may offer:

        ```bash
        grep -E '^(Groups|SignatureAlgorithms)' /etc/crypto-policies/back-ends/opensslcnf.config | cut -c1-120
        grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/opensshserver.config
        ```

    **Check your work:** on Rocky 10.3 we saw `DEFAULT`; five `CURRENT.pol` lines starting `group = MLKEM768-X25519`, `key_exchange = KEM-ECDH`, `sign = MLDSA44`, `sign@sequoia` and `sign@rpm`; a `Groups` line starting `*?X25519MLKEM768`; a `SignatureAlgorithms` line starting `?mldsa44:?mldsa65:?mldsa87`; and three `mlkem` names in the SSH file. On 10.0 you see no `MLKEM` at all.

    **Clean up:** nothing to undo.

!!! lab "Lab 2: TLS proof, offline"

    - **Tier** A: one Rocky 10 VM, 10.1 or later
    - **Status** Tested partly
    - **Time** about 20 minutes
    - **Hardware** any Rocky 10 VM with the `openssl` package
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the step 3 `curl` line against a self-signed ML-DSA-65 certificate was captured with a Python server. On a Rocky 10.3 VM on 2026-12-07, steps 1 and 2 (without the `-addext` option) and the step 3 `s_client` line were captured; step 4 is read-along
    - **Promise** [[promise:agreement]] [[promise:authenticity]]

    **Goal:** Watch one connection use a hybrid key exchange and an ML-DSA signature, then force it back to classical.

    1. Make an ML-DSA-65 key and a certificate that names `pq.lab.example` in its subjectAltName. Module 67's Lab 3 made one without that extension, so make a fresh pair here:

        ```bash
        openssl genpkey -algorithm ML-DSA-65 -out mldsa.pem
        openssl req -x509 -new -key mldsa.pem -subj '/CN=pq.lab.example' \
            -addext 'subjectAltName=DNS:pq.lab.example' -days 30 -out pq.crt
        ```

    2. In one terminal, start a test server:

        ```bash
        openssl s_server -accept 4433 -cert pq.crt -key mldsa.pem -www
        ```

    3. In a second terminal, connect with curl and with `s_client`:

        ```bash
        curl -sv --cacert pq.crt --resolve pq.lab.example:4433:127.0.0.1 \
            https://pq.lab.example:4433/ -o /dev/null 2>&1 | grep -E 'SSL connection|verify'
        openssl s_client -connect localhost:4433 -servername pq.lab.example -CAfile pq.crt \
            </dev/null 2>/dev/null | grep -i -E 'group|signature'
        ```

    4. Repeat both with the classical group forced: add `--curves X25519` to curl and `-groups X25519` to `s_client`.

    **Check your work:** step 3's curl line reads `SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ml-dsa-65`, followed by `SSL certificate verify ok.`, exactly as we captured. The `s_client` lines we captured on a 10.3 VM were `Peer signature type: mldsa65` and `Negotiated TLS1.3 group: X25519MLKEM768`, plus `Verify return code: 0 (ok)` with `-CAfile pq.crt`. In step 4 expect the group to become `x25519` in curl's line while the signature stays ML-DSA.

    ??? success "What just happened?"
        Step 3 was post-quantum in both public-key jobs. Step 4 changed only the key exchange, which shows the two jobs are independent: the group protects against recording, the signature against impersonation.

    **Clean up:** stop `s_server` with ++ctrl+c++. Keep `pq.crt` and `mldsa.pem` for Lab 4.

!!! lab "Lab 3: SSH proof"

    - **Tier** A: one Rocky 10 VM with sshd running
    - **Status** Tested
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 VM (openssh 9.9p1), 2026-12-07: the `ssh -G`, `sshd -T` and `ssh -v` lines; the policy file in step 1 was captured in the Rocky 10.3 container, 2026-12-06
    - **Promise** [[promise:agreement]]

    **Goal:** Walk the SSH funnel from the file to one real connection.

    1. Back-end file, then what the client and the server will really offer:

        ```bash
        grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/openssh.config
        ssh -G localhost | grep '^kexalgorithms '
        sudo sshd -T | grep '^kexalgorithms '
        ```

    2. What the connection used:

        ```bash
        ssh -v localhost true 2>&1 | grep 'kex: algorithm'
        ```

    **Check your work:** the three lists in step 1 should all start with `mlkem768x25519-sha256`. Step 2 should print `debug1: kex: algorithm: mlkem768x25519-sha256`, as it did on our VM.

    ??? success "What just happened?"
        Levels 2 and 3 agreed with the policy because nothing overrode it. If `ssh -G` had shown a different first method, a line in `~/.ssh/config` or an early drop-in would be the reason; [module 65](65-ssh-under-the-hood.md#who-decides-the-algorithms) shows how to find it.

    **Clean up:** nothing to undo.

!!! lab "Lab 4: The escape hatch, then the narrow one"

    - **Tier** C: a throwaway VM, policy changes
    - **Status** Tested partly
    - **Time** about 20 minutes
    - **Hardware** any Rocky 10 VM, 10.3 for the RPM step
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the policy commands, the file counts and the curl lines were captured; the step 4 `sshd -T` line is read-along. On a Rocky 10.3 VM on 2026-12-07, we checked the SSH side of `DEFAULT:NO-PQ`: a new `ssh -v` connection used `curve25519-sha256` straight away
    - **Promise** [[promise:agreement]]

    **Goal:** Switch post-quantum off with `NO-PQ`, see what else it switches off, and then do it for TLS only.

    1. Start the server from Lab 2 again, with an EC certificate this time, so signatures are not part of the test:

        ```bash
        openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
            -keyout ec.key -out ec.crt -subj '/CN=localhost' \
            -addext 'subjectAltName=DNS:localhost' -days 7
        openssl s_server -accept 4434 -cert ec.crt -key ec.key -www
        ```

    2. In a second terminal, connect, switch the policy, connect again. No reboot:

        ```bash
        curl -sv --cacert ec.crt https://localhost:4434/ -o /dev/null 2>&1 | grep 'SSL connection'
        sudo update-crypto-policies --set DEFAULT:NO-PQ
        curl -sv --cacert ec.crt https://localhost:4434/ -o /dev/null 2>&1 | grep 'SSL connection'
        grep '^mldsa87-ed448' /etc/crypto-policies/back-ends/rpm-sequoia.config
        ```

    3. Try the ML-DSA server from Lab 2 (restart it on port 4433) with the NO-PQ client:

        ```bash
        curl -sS --cacert pq.crt --resolve pq.lab.example:4433:127.0.0.1 https://pq.lab.example:4433/ -o /dev/null; echo rc=$?
        ```

    4. Now the narrow version. Create the TLS-only module from this page, then:

        ```bash
        sudo update-crypto-policies --set DEFAULT:TLS-NO-PQ
        grep -c -i mlkem /etc/crypto-policies/back-ends/{opensslcnf,openssh,opensshserver}.config
        sudo sshd -T | grep '^kexalgorithms '
        ```

    **Check your work:** step 2's curl lines change from `X25519MLKEM768` to `x25519`, and the RPM line shows `"never"` on 10.3. Step 3 fails with `rc=35`. Step 4 prints the counts `0`, `1` and `1` after the three file names, and `sshd -T` still starts with `mlkem768x25519-sha256`. (`sshd -T` reads the files afresh; the running sshd was also restarted by `update-crypto-policies`.)

    ??? success "What just happened?"
        Each new `curl` read the new policy at start, so no reboot was needed on the client side. SSH behaves the same: on our 10.3 VM, the first `ssh -v` after `--set DEFAULT:NO-PQ` printed `kex: algorithm: curve25519-sha256`, before any reboot or manual sshd restart. `NO-PQ` removed ML-DSA too, which broke the ML-DSA server. The TLS-scoped module removed only what the middlebox problem needed.

    **Clean up:** `sudo update-crypto-policies --set DEFAULT; sudo rm /etc/crypto-policies/policies/modules/TLS-NO-PQ.pmod`, stop `s_server`, `rm -f ec.key ec.crt`.

!!! lab "Lab 5: Break it with FUTURE"

    - **Tier** C: a throwaway VM, 10.2 or later
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** a Rocky 10 VM you can afford to break; internet for step 3
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the policy change and the curl failure against a classical-only local server were captured. Step 3 was tested on a Rocky 10.3 VM on 2026-12-07
    - **Promise** [[promise:agreement]]

    **Goal:** Record what a FUTURE lockout looks like, so you recognise it later.

    1. Start a classical-only server:

        ```bash
        openssl s_server -accept 4435 -cert ec.crt -key ec.key -www -groups X25519
        ```

        (Recreate `ec.crt` and `ec.key` with Lab 4, step 1, if you cleaned up.)

    2. Switch to FUTURE and connect:

        ```bash
        sudo update-crypto-policies --set FUTURE
        curl -sS --cacert ec.crt https://localhost:4435/ -o /dev/null; echo rc=$?
        curl -sS --curves X25519 --cacert ec.crt https://localhost:4435/ -o /dev/null; echo rc=$?
        ```

    3. Try the package mirrors:

        ```bash
        sudo dnf makecache
        ```

    **Check your work:** the first curl fails with `curl: (35) TLS connect error: error:0A000410:SSL routines::ssl/tls alert handshake failure` and `rc=35`. The second connects (`rc=0`): a per-program setting beat the policy. Step 3 fails. On our Rocky 10.3 VM it printed `Curl error (60): ... [SSL certificate problem: EE certificate key too weak]` for `mirrors.rockylinux.org`.

    ??? success "What just happened?"
        FUTURE removed every classical group, so the local classical-only server had nothing in common with the client. The mirror failed for a different reason: it speaks the hybrid, but its certificate key is RSA-2048, and FUTURE requires at least 3072 bits. Neither message mentions the policy, which is the lesson.

    **Clean up:** `sudo update-crypto-policies --set DEFAULT`, stop `s_server`, `rm -f ec.key ec.crt`.

!!! lab "Lab 6: Package-key evidence"

    - **Tier** A: one Rocky 10 VM
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM; internet to install `sequoia-sq`
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the key file, `rpm -q gpg-pubkey` and the signature census were captured; `sq inspect` could not run there, because the package is not in the image. On a Rocky 10.3 cloud VM on 2026-12-07, `sq` 1.4.0 was already installed and step 2 ran (output below); that VM had only `gpg-pubkey-6fedfc85` imported, and `bash` carried one RSA signature
    - **Promise** [[promise:authenticity]]

    **Goal:** Show, with dates, that the post-quantum package key is on your machine and not yet used.

    1. The key file and what RPM imported:

        ```bash
        rpm -qf /etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10
        grep -c 'BEGIN PGP PUBLIC KEY BLOCK' /etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10
        rpm -q gpg-pubkey --qf '%{NAME}-%{VERSION}-%{RELEASE} %{SUMMARY}\n'
        ```

    2. Read both certificates:

        ```bash
        sudo dnf -y install sequoia-sq
        sq inspect /etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10 | grep -E 'Fingerprint|Public-key algo|Creation time'
        ```

        Our VM printed:

        ```text
              Fingerprint: FC226859C0860BF0DDB95B085B106C736FEDFC85
          Public-key algo: RSA
            Creation time: 2025-05-19 07:45:45 UTC
              Fingerprint: E33684D42EBBA43FCB7D2CC3C0F472FC3280EB2F3A6F3850C23212DBECF449E0
          Public-key algo: ML-DSA-87+Ed448
            Creation time: 2026-08-11 11:36:18 UTC
        ```

        Without the `grep`, `sq` also warns `There is another block of armored OpenPGP data` and `This is a non-standard extension to OpenPGP`: two armored blocks in one file is Rocky's choice, not the standard. The `gpg` 2.4.5 on Rocky 10.3 cannot read this file at all (`packet(6) with unknown version 6`), which is why this lab uses `sq`.

    3. Count the signatures on packages:

        ```bash
        rpm -q --qf '[%{OPENPGP}\n]' bash | grep -c .
        rpm -q --qf '%{NAME}: %{RSAHEADER:pgpsig}\n' bash openssl-libs crypto-policies
        ```

    **Check your work:** on Rocky 10.3 we saw the `rocky-gpg-keys` package, `2` blocks, and two `gpg-pubkey` entries, `6fedfc85` and `2ebba43f`. `sq inspect` showed one RSA 4096 certificate and one ML-DSA-87 plus Ed448 certificate. Step 3 printed `1`, and each package line read `RSA/SHA256, …, Key ID 5b106c736fedfc85`. Our cloud VM differed: only `gpg-pubkey-6fedfc85` (`Release Engineering (Rocky Linux 10)`) was imported, so check yours rather than assume two. If `sq` is already present (it was on our cloud VM), skip the install. A `2` in step 3, or a non-RSA line, would mean post-quantum signing has started: date it. As of 2026-12-07 it had not.

    ??? success "What just happened?"
        The verify side is ready: the key is shipped, imported, and allowed by the policy. The sign side has not started. That gap is the module's unknown box.

    **Clean up:** `sudo dnf -y remove sequoia-sq` if you do not want to keep it.

!!! lab "Lab 7 (optional): What FIPS mode keeps"

    - **Tier** D: a Rocky 10.3 VM booted with `fips=1`, plus the Lab 2 server on another VM
    - **Status** Tested partly
    - **Time** about 20 minutes
    - **Hardware** two VMs on one network
    - **Tested on** observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07: step 1 was run. Step 2 was run on the same VM against a local P-256 `s_server` and `ssh localhost`, not against a second VM, so the cross-host part is untested
    - **Promise** [[promise:agreement]]

    **Goal:** Record which hybrids a real FIPS-mode machine negotiates and which it refuses.

    1. Confirm the mode and the policy:

        ```bash
        cat /proc/sys/crypto/fips_enabled
        update-crypto-policies --show
        sudo sshd -T | grep '^kexalgorithms '
        ```

    2. TLS and SSH to the Lab 2 server (on the other VM), once per hybrid:

        ```bash
        for g in SecP256r1MLKEM768 X25519MLKEM768; do
            openssl s_client -connect labserver:4433 -groups "$g" </dev/null 2>&1 | grep -i -E 'group|error|alert'
        done
        for k in mlkem768nistp256-sha256 mlkem768x25519-sha256; do
            ssh -o KexAlgorithms="$k" labserver true && echo "$k ok"
        done
        ```

    **Check your work:** step 1 should show `1` and `FIPS`, and on our VM `sshd -T` started with `mlkem768nistp256-sha256,mlkem1024nistp384-sha384` and had no Curve25519 method. In step 2 we saw both TLS hybrids negotiated, `mlkem768nistp256-sha256 ok`, and `mlkem768x25519-sha256` refused with `no matching key exchange method found`. For step 2, write down for each name whether it was negotiated or refused, with the exact message. That record is the point of the lab.

    **Clean up:** nothing to undo. Keep the output in your dossier with the date and the package versions: it is what the policy file cannot tell you.

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| SSH login refused after enabling FIPS mode | FIPS mode refuses Ed25519 keys | Authorize an ECDSA P-256 or RSA key before the reboot |
| "No error, so it is post-quantum" | Silent fallback to X25519 on DEFAULT | Check level 4: `curl -sv` or `ssh -v` |
| `FUTURE` set "for security", then mirrors and partners fail | Mirrors: `EE certificate key too weak`, because FUTURE needs RSA of 3072 bits or more. Partners: FUTURE allows only hybrids | Go back to DEFAULT; write a custom subpolicy for the specific rule you wanted |
| `DEFAULT:TEST-PQ` set "to enable post-quantum" | 10.0 advice applied to 10.1 or later | DEFAULT already has the hybrids; TEST-PQ is experimental |
| `NO-PQ` set for one middlebox, then ML-DSA services fail | NO-PQ removes signatures too | Use the TLS-scoped `group@TLS = -*MLKEM*` module |
| `NO-PQ` set, Java service still negotiates a hybrid | Java takes groups from the JDK, not the policy | Configure the JDK itself, then check level 4 |
| `FUTURE:NO-PQ` accepted, then TLS fails with `no suitable groups` | Nothing left to negotiate | Never set it; return to DEFAULT |
| "Rocky packages are post-quantum signed" in a report | The key is published, packages are not signed with it | Count signatures (Lab 6) and date the result |

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/68-pq-on-rocky.md`. For each item, paste the command, its output, today's date and one line saying what it means.

    1. `cat /etc/rocky-release; rpm -q crypto-policies openssl-libs openssh; update-crypto-policies --show`: release, packages and policy.
    2. `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config | cut -c1-80` and `grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/opensshserver.config`: what this machine may offer.
    3. One level-4 line per critical path: `curl -sv … | grep 'SSL connection'` and `ssh -v … | grep 'kex: algorithm'`.
    4. Every exception: hosts on `NO-PQ`, `TLS-NO-PQ` or `FUTURE`, each with its reason, owner and review date.
    5. Programs outside the fence: Java and Go services, and any per-program group list you found.
    6. `rpm -q --qf '[%{OPENPGP}\n]' bash | grep -c .`: the number of signatures on a package today.
    7. On FIPS machines: the negotiated group and SSH method from Lab 7.

    **A good entry proves:** which connections are hybrid today with dated evidence from both ends, which are not and why, and when each exception will be reviewed.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `update-crypto-policies --show` | The active policy and subpolicies |
| `grep -e MLKEM -e MLDSA -e KEM-ECDH /etc/crypto-policies/state/CURRENT.pol` | The post-quantum lines of the rulebook |
| `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` | TLS groups; `*` marks the key shares |
| `curl -sv https://HOST/ -o /dev/null` | The group a real TLS connection used: read the `SSL connection` line |
| `ssh -v HOST true` | The method a real SSH connection used: read the `kex: algorithm` line |
| `sudo sshd -T` | What sshd will really offer, drop-ins included: read the `kexalgorithms` line |
| `openssl s_client -connect HOST:443 -groups X25519` | Force a classical group to test a middlebox |
| `sudo update-crypto-policies --set DEFAULT:NO-PQ` | Remove post-quantum everywhere on this host (escape hatch) |
| `group@TLS = -*MLKEM*` in a `.pmod` | Remove the hybrids from TLS only |
| `rpm -q --qf '[%{OPENPGP}\n]' PKG` | Every signature on a package, one per line |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

What are the four levels of the verification funnel?

Policy, back-end file, program (what it will really offer), used (what one connection negotiated). Only the last is proof.

</div>

<div class="card" markdown>

What does a DEFAULT client do when the server knows only X25519?

It uses X25519, with no error and no warning. It had sent an X25519 share next to the hybrid one.

</div>

<div class="card" markdown>

How do you remove post-quantum from TLS only?

A custom module with `group@TLS = -*MLKEM*`, set as `DEFAULT:MODULE`. SSH keeps its hybrids.

</div>

<div class="card" markdown>

Which hybrids does the FIPS policy prefer?

`SecP256r1MLKEM768` in TLS and `mlkem768nistp256-sha256` in SSH. It still lists `X25519MLKEM768`, second, and drops plain X25519.

</div>

<div class="card" markdown>

Are Rocky packages post-quantum signed?

No, on 2026-12-06. The ML-DSA-87 plus Ed448 key is published and imported; every package we checked has one RSA signature.

</div>

<div class="card" markdown>

Which programs ignore the policy's post-quantum settings?

Java and Go (own group lists), and any program given its own group list (`--curves`, `ssl_ecdh_curve`, a private `OPENSSL_CONF`).

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - Rocky 10.1 and later offer a hybrid key exchange by default in TLS and SSH: `X25519MLKEM768` and `mlkem768x25519-sha256`. 10.0 had only a preview; 10.2 made FUTURE hybrid-only; 10.3 made RPM follow the policy.
    - The fallback to classical is silent on DEFAULT. Only level 4 of the funnel (`curl -sv`, `ssh -v`) proves what a connection used.
    - FUTURE is a lockout for classical peers, not a stricter DEFAULT. `FUTURE:NO-PQ` leaves nothing at all.
    - `NO-PQ` is an escape hatch with a ticket and a date. It also removes ML-DSA and, on 10.3, RPM's post-quantum algorithms. A TLS-scoped module is usually enough.
    - FIPS prefers the NIST-curve hybrids. In FIPS mode, TLS still negotiates `X25519MLKEM768` if asked, plain X25519 is refused, and SSH uses `mlkem768nistp256-sha256`. Mode says nothing about a certificate.
    - Java, Go and per-program group lists sit outside the fence. Test them at level 4.
    - Signatures lag: ML-DSA certificates work in a private lab, SSH keys are classical, and Rocky's post-quantum package key is published but unused.

!!! unknown "What nobody outside the project can tell you"
    - **When Rocky starts signing packages with its post-quantum key.** The ML-DSA-87 plus Ed448 key is in the key file and imported by RPM, and the policy allows its algorithm. No date for its first use has been published that we could find. Lab 6 is how you notice the day it happens.
    - **Not tested by us:** most of this page ran in the official Rocky 10.3 container image, which has no `openssl` command, no SSH and no mirrors. A Rocky 10.3 VM on 2026-12-07 later covered the `s_client` lines, the SSH proof, the NO-PQ SSH check and the FUTURE `dnf` failure; everything else stays as tested in the container. A Rocky 10.3 VM booted with `fips=1` on 2026-12-07 covered Lab 7 on one host. We did not run Rocky 10.0, 10.1 or 10.2, test a real middlebox, or configure ML-KEM in Libreswan. Those steps are marked read-along.

## Go deeper

- [[man:update-crypto-policies(8)]] [[man:crypto-policies(7)]] [[man:openssl-s_client(1)]] [[man:openssl-s_server(1)]] [[man:ssh_config(5)]] [[man:sshd_config(5)]] [[man:curl(1)]]
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy sources, including `NO-PQ.pmod`, `TEST-PQ.pmod` and the scope grammar.
- [OpenSSH and post-quantum cryptography](https://www.openssh.com/pq.html): why the project moved key exchange first and what the client warning means.
- [OpenSSL 3.5 release announcement](https://openssl-library.org/post/2025-04-08-openssl-35-final-release/): the release that brought ML-KEM, ML-DSA and SLH-DSA into the library Rocky 10.1 ships.
- [draft-ietf-tls-ecdhe-mlkem](https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/): the hybrid TLS groups, their byte layout and codepoints.
- [NIST post-quantum cryptography project](https://csrc.nist.gov/projects/post-quantum-cryptography) for the standards, and the [Rocky Linux documentation](https://docs.rockylinux.org/) for each Rocky 10 minor release's notes.
- Related modules: [33 · Post-quantum TLS on Rocky 10](33-tls-and-crypto-policies.md#post-quantum-tls-on-rocky-10), [17 · System-wide crypto policies](17-security-hardening.md#system-wide-crypto-policies), [47 · Two key files with one name](47-trust-signatures-and-keys.md#two-key-files-with-one-name-and-a-certificate-gnupg-cannot-read), [48 · Secure Boot and reproducibility](48-trust-secure-boot-and-reproducibility.md), [29 · Secure Boot and drivers](29-secure-boot-and-drivers.md), [26 · Centralized identity](26-centralized-identity.md), [30 · Network-bound encryption](30-network-bound-encryption.md).

**Next:** [69 · House of locks and capstone](69-house-of-locks-and-capstone.md)
