---
title: "Rocky's crypto stack: libraries, providers, one rulebook, one trust list, one FIPS switch"
description: Every program on Rocky gets its crypto from a library, and one crypto policy tells most of those libraries what they may use. Trace a setting from the rulebook to a running process, see what the policy cannot reach, swap OpenSSL providers, compile the trust store, and tell FIPS policy, FIPS mode and FIPS validation apart.
---

# 63 · Rocky's crypto stack: libraries, providers, one rulebook, one trust list, one FIPS switch

<ul class="module-meta">
  <li>⏱ ~3 hours</li>
  <li>5 labs</li>
  <li>Builds on: 62 · Strangers agree on a secret, 05 · Software: RPM and DNF, 07 · systemd and Services, 33 · TLS, Certificates and Crypto Policies</li>
  <li>Environment: Tier A (Tier D optional)</li>
  <li>Verified: Rocky 10.3 policy files, library captures and TLS handshakes, 2026-12-06</li>
</ul>

You changed one setting. Why did curl, sshd and Kerberos change, but not your vendored Go binary? And why did the web server that has been up since Tuesday keep doing exactly what it did before?

We tried it on Rocky 10.3. We switched the policy to `DEFAULT:NO-PQ`, which turns the post-quantum algorithms off. A program started afterwards sent a 512-byte TLS hello with one classical key share. A program that was already running kept sending a 1,534-byte hello with a post-quantum hybrid share. Same machine, same minute. This module explains both answers, and gives you the habit that catches them: prove the effective setting, never trust a file.

<div class="series-strip crypto-strip" data-here="rail" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: the rail, the rulebook every box obeys. Before: Exchange and Sign (module 62). After: TLS under the hood (module 64).*

!!! abstract "What you'll learn"
    - Name the crypto libraries on Rocky 10 and say which programs use which one, with `ldd` and `rpm` as proof.
    - Trace a setting from `/etc/crypto-policies/config` to the back-end file a library reads, and to a running process.
    - Explain the restart rule, what `--check` and `--is-applied` really check, and which services `update-crypto-policies` restarts for you.
    - List what sits outside the policy fence (vendored crypto, `OPENSSL_CONF`, hard-coded lists, Java's own post-quantum defaults).
    - Load an OpenSSL provider for one command, and say why naming one provider stops the default one loading.
    - Add a private CA to the system trust store and say which programs see it and when.
    - Tell the FIPS policy, FIPS mode and FIPS validation apart, and check each one.
    - Say which Rocky 10 release changed what in the stack, from 10.0's post-quantum preview to 10.3.

## The big picture

### The crypto stack in one sentence

> **Rocky has several crypto libraries, one rulebook, one list of trusted CAs and one FIPS switch; every program gets its crypto from a library, and the habit that matters is proving the effective setting (supported, allowed, used) instead of trusting a file.**

**Several libraries** means OpenSSL, GnuTLS, NSS and a few more, each with its own config language. **One rulebook** is the system crypto policy: `DEFAULT`, `LEGACY`, `FUTURE` or `FIPS`, plus optional subpolicies. A tool translates it into one file per library. **One list of trusted CAs** is the trust store, compiled into one bundle per consumer. **One FIPS switch** is the `fips=1` boot option. It changes the kernel, the policy and the library at once. **Proving the effective setting** is the habit this module trains. A file shows what should happen. Only the running process shows what did happen.

Every program sits on a stack. Click a layer to see who lives there and one command that shows it.

<div class="layers" data-open="0" data-hint="Click a layer to see who lives there and one command that proves it." markdown>

<div class="layer" data-label="Your program" data-tag="curl, httpd, sshd" markdown>

[[fence:in]] when it uses a system library and its default config.

**What it does:** asks a library to "open a TLS connection" or "hash this". Almost no program does the maths itself. **Proof:** which library the binary links.

```console
$ ldd $(command -v curl) | grep -E 'ssl|crypto|gnutls|nss'
	libssl.so.3 => /lib64/libssl.so.3 (0x00007f11fd99a000)
	libcrypto.so.3 => /lib64/libcrypto.so.3 (0x00007f11fd452000)
	libk5crypto.so.3 => /lib64/libk5crypto.so.3 (0x00007f11fd147000)
```

curl uses OpenSSL, plus Kerberos's own small crypto library for login tickets. Captured on Rocky 10.3, 2026-12-06.

</div>

<div class="layer" data-label="Crypto library" data-tag="OpenSSL, GnuTLS, NSS" markdown>

[[fence:in]]

**What it does:** implements TLS, certificates, hashes and ciphers, and reads its back-end file from the policy at start-up. **Proof:** `rpm -q openssl-libs gnutls nss`. On the 10.3 container we used, `openssl-libs` is 3.5.9 and `gnutls` is 3.8.10.

</div>

<div class="layer" data-label="OpenSSL provider" data-tag="default, legacy, fips, base" markdown>

[[fence:in]]

**What it does:** a plug-in module that holds the actual algorithms. OpenSSL loads `default` unless the config or the FIPS switch says otherwise. **Proof:**

```console
$ ls /usr/lib64/ossl-modules/
fips.so
legacy.so
```

The default provider is built into `libcrypto`, so it has no file here.

</div>

<div class="layer" data-label="Kernel crypto API" data-tag="dm-crypt, IPsec, AF_ALG" markdown>

[[fence:out]]

**What it does:** crypto inside the kernel: LUKS disks, kernel IPsec, WireGuard, module signatures. Programs can reach it through the `AF_ALG` socket family. **Proof:** `sudo cryptsetup luksDump /dev/vdb | grep cipher` names the disk cipher. The policy never touches it (module 61 covers LUKS).

</div>

<div class="layer" data-label="CPU instructions" data-tag="AES-NI, VAES" markdown>

[[fence:out]]

**What it does:** makes AES and carry-less multiply fast in hardware. Speed only, never a policy question. **Proof:** `grep -m1 -o -w -E 'aes|vaes|pclmulqdq' /proc/cpuinfo | sort -u`. Look for `aes`. A VM with a generic CPU model may hide it.

</div>

<div class="layer" data-label="Kernel random generator" data-tag="getrandom()" markdown>

[[fence:out]]

**What it does:** cuts every key, nonce and salt on the box. Module 60 covers it. **Proof:** `cat /proc/sys/kernel/random/entropy_avail` on a seeded system. The number is not a fuel gauge any more.

</div>

</div>

Read the stack from the top: your program calls a library, the library uses a provider, and underneath sit the kernel, the CPU and the random generator. The policy reaches the library and provider layers, which is why the chip says "Follows crypto-policies" only on the top three.

### The few things that solve most problems

| Symptom | Likely cause | Evidence | Fix |
|---|---|---|---|
| Changed the policy, a service did not change [[fence:in]] | The process started before the change | Compare its start time with `stat -c %y /etc/crypto-policies/state/current` | Restart that service |
| A `Ciphers` line in an sshd drop-in is ignored | The file sorts after `40-redhat-crypto-policies.conf` | `sudo sshd -T` | Name it `39-` or lower, or write a subpolicy |
| curl trusts my CA, a Java app does not [[fence:out]] | The app ships its own CA file | Find its truststore option or file | Point it at `/etc/pki/ca-trust/extracted/java/cacerts` |
| An old `.p12` file will not open (RC2) | The legacy provider is not loaded | `openssl pkcs12 -info -in old.p12` fails | `openssl pkcs12 -legacy …`, then re-export |
| "We set FIPS" but the auditor disagrees | Policy is not mode, and mode is not validation | `cat /proc/sys/crypto/fips_enabled` | Install with `fips=1` (the conservative route); buy validated modules if you need a certificate |
| A program still offers post-quantum after `NO-PQ` [[fence:out]] | It ignores the policy (own config or own crypto) | Its handshake, not its config | Configure that program itself |

### Words you'll see

| Term | Plain meaning |
|---|---|
| **Crypto policy** | The rulebook: one system-wide setting such as `DEFAULT` that says which algorithms are allowed. |
| **Subpolicy** | A small add-on to a policy, written after a colon: `DEFAULT:NO-PQ`. Lives in a `.pmod` file. |
| **Back-end file** | The policy translated for one library, in `/etc/crypto-policies/back-ends/`. |
| **Provider** | An OpenSSL plug-in that holds algorithms: `default`, `base`, `legacy`, `fips`. |
| **Engine** | The old OpenSSL plug-in system. Deprecated on Rocky 10; providers replace it. |
| **pkcs11-provider** | The provider that lets OpenSSL use keys on smart cards and HSMs through PKCS#11, the standard token interface. |
| **p11-kit** | Glue that makes one PKCS#11 view of the system, including the trust store. |
| **Trust anchor** | A CA certificate you trust without proof from anyone else. |
| **FIPS mode** | A boot state (`fips=1`) where the crypto libraries refuse non-approved algorithms. |
| **CMVP** | The NIST programme that tests crypto modules and issues validation certificates. |
| **AF_ALG** | A socket family that lets programs use the kernel's crypto code. |
| **kTLS** | Kernel TLS: the kernel encrypts TLS records after the library has done the handshake. |
| **Hybrid key exchange** | Classical and post-quantum key exchange run together, such as `X25519MLKEM768`. Module 62 explains it. |

## The core skill: prove the effective setting

[[fence:in]] [[promise:agreement]]

Every crypto question on a Rocky box has three layers of answer. What can this software do at all? What do policy and config allow? What did this connection actually use? Each layer can only narrow the one above it. The series calls this the **funnel**, and you will meet it in every module from here on.

<div class="funnel" data-focus="3" role="group" aria-label="SSH: supported, allowed, used" markdown>

1. **Supported:** what this ssh binary can do. `ssh -Q kex`
2. **Allowed:** what policy and config permit. `ssh -G localhost | grep '^kexalgorithms '` and `sudo sshd -T | grep '^kexalgorithms '`
3. **Used:** what this connection negotiated. `ssh -v localhost 2>&1 | grep 'kex: algorithm'`

</div>

<div class="funnel" data-focus="3" role="group" aria-label="TLS: supported, allowed, used" markdown>

1. **Supported:** what this OpenSSL can do. `openssl list -kem-algorithms`
2. **Allowed:** what the policy permits. `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config`
3. **Used:** what this connection negotiated. `openssl s_client -connect HOST:443 </dev/null 2>/dev/null | grep -E 'Negotiated TLS1.3 group|Peer Temp Key'`

</div>

*Each level can only narrow the one above it. Only the last command shows what actually happened. For the TLS line, OpenSSL 3.5's source prints `Negotiated TLS1.3 group: X25519MLKEM768` for a hybrid and a line starting `Peer Temp Key: X25519` for a classical group. We read that in the code, and on a Rocky 10.3 VM on 2026-12-07 we captured both: `Negotiated TLS1.3 group: X25519MLKEM768` by default, and `Peer Temp Key: X25519, 253 bits` with `-groups X25519`.*

The funnel's middle level hides two separate questions, and most "nothing changed" tickets live between them. So when the allowed level surprises you, ask four questions in order:

1. **Configured?** `update-crypto-policies --show` names the policy you chose.
2. **Compiled?** `update-crypto-policies --check` says the back-end files still match it.
3. **Read by this process?** The process started after the last policy change.
4. **Used?** The funnel's last level shows it on the wire.

### Practice: which level failed?

Read each case and name the first question that fails. Then open the answer.

**Case A.** `update-crypto-policies --show` prints `DEFAULT:NO-PQ`. `--check` is happy. `systemctl show -p ActiveEnterTimestamp httpd` gives a date two days ago; the policy file changed this morning. A client still negotiates `X25519MLKEM768` with httpd.

??? success "Answer"
    Question 3, read by this process. httpd started before the change, so it still holds the old settings. `sudo systemctl restart httpd`, then repeat the funnel's last command.

**Case B.** Someone edited `/etc/crypto-policies/back-ends/opensslcnf.config` by hand last week. `update-crypto-policies --check` now complains.

??? success "Answer"
    Question 2, compiled. The back-end no longer matches the configured policy, and the next `update-crypto-policies` run will overwrite the edit anyway. Move the change into a subpolicy (module 33 shows how) and run `sudo update-crypto-policies --set DEFAULT:YOURMODULE`.

**Case C.** The policy is `DEFAULT:NO-PQ`, `--check` is happy, the service was restarted ten minutes ago, and it still negotiates `X25519MLKEM768`.

??? success "Answer"
    None of the four: the policy did its job, but this program does not read it. Look for its own TLS settings, an `OPENSSL_CONF` variable in its unit, or crypto built into the binary. The section on the policy fence below shows all three.

### The restart rule, measured

Libraries read their back-end file once, when the process starts. We measured that on Rocky 10.3 with one Python process that made a TLS connection, switched the policy to `DEFAULT:NO-PQ`, then made another connection. A fresh process ran last.

<div class="barchart" data-scale="linear" data-max="1600" data-unit="bytes" data-mark="1460|One TCP segment of payload (typical)" data-title="ClientHello size before and after switching to DEFAULT:NO-PQ" markdown>

| Process | Bytes | Kind |
|---------|------:|------|
| Running process, before the change | 1,534 | hybrid |
| Same process, after the change | 1,534 | hybrid |
| New process, after the change | 512 | classic |
| New process with its own OPENSSL_CONF | 1,536 | hybrid |

</div>

*The running process kept its hybrid key share after the policy changed. Only a new process read the new rulebook and dropped to one 32-byte classical share. The last row is the next section's problem: a process with its own config ignores the rulebook entirely.*

<!-- ev: m63cap cap4.sh (restart.py and hs.py under DEFAULT then DEFAULT:NO-PQ) | observed | rockylinux/rockylinux:10.3 container, x86_64, 2026-12-06 -->
!!! evidence "Observed: a running process kept post-quantum key exchange after NO-PQ was set"
    **Seen on:** Rocky 10.3 official container image, x86_64, python3 3.12.16 over OpenSSL 3.5.9, 2026-12-06.

    The script parses its own ClientHello with Python's `ssl` message callback. One process sent `key_shares [('X25519MLKEM768', 1216), ('X25519', 32)]` both before and after `update-crypto-policies --set DEFAULT:NO-PQ`. A new process then sent `key_shares [('X25519', 32)]`. The chart above shows the sizes.

    **Check it yourself:** run `update-crypto-policies --show` and the funnel's TLS "used" command against a service, change the policy, run it again, then restart the service and run it a third time.

<div class="quiz" data-answer="2" markdown>

You ran `sudo update-crypto-policies --set DEFAULT:NO-PQ` at 09:00. `httpd` has been running since Monday. At 09:05, what key exchange does httpd allow?

- Classical only: the policy applies to the whole system at once
- Whatever it allowed on Monday, until it is restarted
- None: httpd refuses connections until the policy is reloaded

Right. Libraries read the back-end file at process start. The tool even says so: "System-wide crypto policies are applied on application start-up."

</div>

## One rulebook, many translators

[[fence:in]]

Each library speaks its own config language. OpenSSL wants `Groups = …`, OpenSSH wants `KexAlgorithms …`, NSS wants `allow=…`. Writing the same intent thirteen times, by hand, on every server, would go wrong. So Rocky keeps one rulebook and a translator.

```mermaid
flowchart TB
    accTitle: One rulebook, many translators
    accDescr: The configured policy in /etc/crypto-policies/config is read by update-crypto-policies, which writes one back-end file per library into /etc/crypto-policies/back-ends. OpenSSL reads opensslcnf.config through openssl.cnf. sshd reads opensshserver.config through a drop-in. The ssh client reads openssh.config. GnuTLS, NSS, Java, Kerberos, Libreswan, BIND, libssh and Sequoia each read their own file.
    C["/etc/crypto-policies/config<br/>DEFAULT"] --> U["update-crypto-policies"]
    M["Subpolicies (.pmod)"] -.-> U
    U --> B["back-ends/ (13 files)"]
    B --> O["OpenSSL<br/>via openssl.cnf"]
    B --> S["sshd<br/>via 40- drop-in"]
    B --> K["ssh client<br/>via 50- drop-in"]
    B --> G["GnuTLS"]
    B --> N["NSS"]
    B --> J["Java"]
    B --> R["Kerberos"]
    B --> L["Libreswan"]
    B --> D["BIND"]
    B --> Q["libssh, Sequoia, RPM"]
```

Read the diagram top down. You choose a policy name in one file, optionally with subpolicies. `update-crypto-policies` compiles it into one back-end file per library. Each library is wired to read its own file: OpenSSL through an include in `openssl.cnf`, the SSH server and client through drop-in files, the rest by a built-in path.

On a real box the back-end files are symlinks into a prebuilt directory for the four base policies (`bind.config -> /usr/share/crypto-policies/DEFAULT/bind.txt` on 10.3), and real files when you add a subpolicy. This is the wire that connects OpenSSL to its file. Every program that loads the default OpenSSL config follows it:

```console
$ grep -n -A2 'crypto_policy' /etc/pki/tls/openssl.cnf
81:system_default = crypto_policy
82-
83:[ crypto_policy ]
84-
85:.include = /etc/crypto-policies/back-ends/opensslcnf.config
```

Captured on Rocky 10.3, 2026-12-06. The 13 back-ends there are `bind`, `gnutls`, `java`, `krb5`, `libreswan`, `libssh`, `nss`, `openssh`, `opensshserver`, `openssl_fips`, `opensslcnf`, `rpm-sequoia` and `sequoia`.

### One algorithm, many spellings

The translator's job is easy to underestimate. Here is one algorithm, the default post-quantum hybrid [[state:hybrid]], as each file on a Rocky 10.3 box spells it:

| Where you read it | Spelling |
|---|---|
| The policy dump, `/etc/crypto-policies/state/CURRENT.pol` | `MLKEM768-X25519` |
| OpenSSL, `opensslcnf.config` | `X25519MLKEM768` (alias `x25519_mlkem768`) |
| GnuTLS, `gnutls.config` | `GROUP-X25519-MLKEM768` |
| NSS, `nss.config` | `mlkem768x25519` |
| OpenSSH and libssh | `mlkem768x25519-sha256` |
| On the TLS wire | group code `0x11EC` |

When you grep for post-quantum settings, grep for `mlkem` case-insensitively and you catch all of them. The SSH name packs the most into one string:

<div class="decode" role="group" aria-label="mlkem768x25519-sha256 decoded">
<span data-slot="kex" data-note="ML-KEM-768: post-quantum KEM">mlkem768</span><span data-slot="kex" data-note="X25519: classical curve">x25519</span>-<span data-slot="hash" data-note="hash that turns both secrets into keys">sha256</span>
</div>

*Read as: an SSH key exchange that runs ML-KEM-768 and X25519 side by side and hashes both shared secrets together with SHA-256. An attacker must break both halves.*

### What the policy says about post-quantum, library by library

[[promise:agreement]] [[state:hybrid]]

Post-quantum is where the translators differ most. This matrix is read straight from the back-end files of each policy on Rocky 10.3. Tap a row name to see the line it came from.

<div class="matrix" data-pick data-title="Hybrid ML-KEM key exchange by library and policy, Rocky 10.3" markdown>

| Library | LEGACY | DEFAULT | FUTURE | FIPS | DEFAULT:NO-PQ |
|---------|--------|---------|--------|------|---------------|
| OpenSSL TLS | Preferred, key share sent | Preferred, key share sent | Preferred, hybrids only | Preferred, P-256 hybrid first | Off |
| GnuTLS TLS | Preferred, listed first | Preferred, listed first | Preferred, hybrids only | Preferred, listed first | Off |
| NSS TLS | Allowed | Allowed | Allowed, hybrids only | Allowed | Off |
| OpenSSH | Preferred, listed first | Preferred, listed first | Preferred, hybrids only | Preferred, NIST-curve hybrids, no X25519 hybrid | Off |
| libssh | Preferred, listed first | Preferred, listed first | Preferred, hybrids only | Preferred, listed first | Off |
| Libreswan IKEv2 | Off, classical groups | Off, classical groups | n/a, no group named | Off, classical groups | Off |
| Java | n/a, file only disables | n/a, file only disables | n/a, file only disables | n/a, file only disables | n/a, file only disables |

<div class="matrix__src" markdown>

- **OpenSSL TLS**: the `Groups` line of `opensslcnf.config`. A `*` marks the group that gets a key share. FIPS starts with `*?SecP256r1MLKEM768`. Re-check: `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config`
- **GnuTLS TLS**: the `tls-enabled-group` lines of `gnutls.config`; `GROUP-X25519-MLKEM768` is first in every base policy. Re-check: `grep tls-enabled-group /etc/crypto-policies/back-ends/gnutls.config`
- **NSS TLS**: the `allow=` list of `nss.config`, which is a set, not an order. Re-check: `grep -o 'mlkem[a-z0-9]*' /etc/crypto-policies/back-ends/nss.config`
- **OpenSSH**: the `KexAlgorithms` line of `opensshserver.config` and `openssh.config`. FIPS lists only `mlkem768nistp256-sha256` and `mlkem1024nistp384-sha384`. Re-check: `grep ^KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config`
- **libssh**: the `KexAlgorithms` line of `libssh.config`. Under FIPS it still lists `mlkem768x25519-sha256` first. Re-check: `grep ^KexAlgorithms /etc/crypto-policies/back-ends/libssh.config`
- **Libreswan IKEv2**: the `ike=` line of `libreswan.config` names only classical DH groups (`dh19`, `dh14`, `dh31` and others); under FUTURE it names no group at all. Re-check: `grep ike= /etc/crypto-policies/back-ends/libreswan.config`
- **Java**: `java.config` holds only `disabledAlgorithms` lists, and it is byte-for-byte the same under `DEFAULT` and `DEFAULT:NO-PQ`. Re-check: `grep -c -i mlkem /etc/crypto-policies/back-ends/java.config` prints `0`.

</div>

</div>

Read the matrix by rows. OpenSSL, GnuTLS, OpenSSH and libssh prefer a hybrid by default, and NSS allows the hybrids (its file is a set, not an order). FUTURE leaves nothing but hybrids, and `NO-PQ` turns every one of them off. FIPS puts the P-256 hybrid first in OpenSSL and drops the X25519 hybrid from OpenSSH. Two rows stand apart. Libreswan gets no ML-KEM from the policy at all; per-connection ML-KEM for IKEv2 in Rocky 10.3 is reported, and it would live in the connection file, not here. Java's file can only switch things off, so whatever Java offers for post-quantum comes from the JDK itself. The FIPS column was captured with the FIPS policy set, not in FIPS mode.

<!-- ev: crypto-policies 20260811 back-ends for LEGACY, DEFAULT, FUTURE, FIPS, DEFAULT:NO-PQ captured with update-crypto-policies --set | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    These cells come from `crypto-policies` 20260811 in the Rocky 10.3 image. The post-quantum rows changed in 10.1 and again in 10.2; 10.3 kept them. Volatility: medium.

    **Re-check:** `grep -i -c mlkem /etc/crypto-policies/back-ends/*.config`

### What --check, --is-applied and --set really do

`update-crypto-policies` has three verbs you will use, and each one answers a narrower question than its name suggests. We read the tool's own Python source on Rocky 10.3 to be sure.

| Command | What it checks or does | What it does not tell you |
|---|---|---|
| `update-crypto-policies --check` | The back-end files match what the configured policy would generate | Whether any process has read them |
| `update-crypto-policies --is-applied` | The state file is newer than the config file, with the same policy name, and no FIPS overlay is mounted | Whether any process has read them |
| `sudo update-crypto-policies --set P` | Writes the config, regenerates every back-end, then runs `/usr/share/crypto-policies/reload-cmds.sh` | Anything about services the script does not list |

That last script is short, and it explains why SSH "just works" after a policy change while httpd does not:

```console
$ cat /usr/share/crypto-policies/reload-cmds.sh
systemctl try-reload-or-restart bind.service 2>/dev/null || :
systemctl try-restart ipsec.service 2>/dev/null || :
systemctl try-restart sshd.service 2>/dev/null || :
```

So BIND, Libreswan and sshd are restarted for you, if they are running. Everything else keeps its old settings until you restart it. That includes httpd, nginx, Postfix, sssd, every Java service and every long-running script. The tool's own message says so:

```console
$ sudo update-crypto-policies --set DEFAULT:NO-PQ
Setting system policy to DEFAULT:NO-PQ
Note: System-wide crypto policies are applied on application start-up.
It is recommended to restart the system for the change of policies
to fully take place.
```

<!-- ev: m63cap cap2.sh and update-crypto-policies.py is_applied() and --no-reload code read in the 10.3 image | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: --is-applied compares two files, not running processes"
    **Seen on:** `/usr/share/crypto-policies/python/update-crypto-policies.py` in `crypto-policies-scripts` 20260811, Rocky 10.3 container, 2026-12-06. The `is_applied()` function compares the time and contents of `/etc/crypto-policies/state/current` with `/etc/crypto-policies/config`, and also fails if the FIPS overlay is mounted. Nothing in it looks at processes. The `--set` path calls `reload-cmds.sh` unless you pass `--no-reload`.

    **Check it yourself:** `grep -n -A12 'def is_applied' /usr/share/crypto-policies/python/update-crypto-policies.py`

The decision tree below turns all of this into a routine.

<div class="decision" markdown>

<div class="node" data-id="start" markdown>

**You changed the policy and a service did not change. Does `update-crypto-policies --check` say the policy matches?**

<button data-goto="restart">Yes, it matches</button> <button data-goto="edited">No, it complains</button>

</div>

<div class="node" data-id="edited" markdown>

Someone edited a back-end file by hand, or a generation failed. Run `sudo update-crypto-policies --set "$(update-crypto-policies --show)"` to regenerate. Move any local change into a `.pmod` subpolicy. Then start again.

</div>

<div class="node" data-id="restart" markdown>

**Did the service start after the policy changed?** Compare `systemctl show -p ActiveEnterTimestamp SERVICE` with `stat -c %y /etc/crypto-policies/state/current`.

<button data-goto="dorestart">No, it is older</button> <button data-goto="fence">Yes, it is newer</button>

</div>

<div class="node" data-id="dorestart" markdown>

Restart it: `sudo systemctl restart SERVICE`. Then run the funnel's "used" command again. If several services are involved, a reboot is the simplest proof.

</div>

<div class="node" data-id="fence" markdown>

The service read the policy but something overrides it. Check its unit for `OPENSSL_CONF` (`systemctl show -p Environment SERVICE`), its own config for cipher or group lists, and `ldd` on its binary for bundled crypto. The policy fence section below covers each.

</div>

</div>

!!! warning "Never edit the back-end files or the extracted bundles"
    Everything under `/etc/crypto-policies/back-ends/` and `/etc/pki/ca-trust/extracted/` is generated. The next `update-crypto-policies --set` or `update-ca-trust` run silently overwrites your edit. Change the input instead: a subpolicy in `/etc/crypto-policies/policies/modules/` ([module 33](33-tls-and-crypto-policies.md#subpolicies-and-custom-modules)) or a certificate in `/etc/pki/ca-trust/source/anchors/`.

## The policy fence: what the rulebook cannot reach

[[fence:out]]

The policy is a fence around the libraries that read it. A program is inside the fence only if it uses one of those libraries, loads its normal config, and started after the last change. Many real programs miss one of the three.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m63-policy-fence.svg"
</div>
<figcaption markdown>Inside the fence: libraries that read their back-end file. Outside: anything that brings its own crypto or its own config. The gate is the restart rule.</figcaption>
</figure>

The figure shows ten libraries inside one fence fed by the rulebook, one gate labelled "restart to read", and six common ways to stand outside the fence. A process can be built from inside libraries and still be outside, if it skips the normal config or started before the change.

| Library or path | Typical users on Rocky 10 | Follows the policy? |
|---|---|---|
| OpenSSL | httpd, nginx, curl, Python, OpenSSH, sssd, Postfix | [[fence:in]] |
| GnuTLS | Cockpit, chrony's NTS, rsyslog's TLS, GLib networking | [[fence:in]] |
| NSS | Libreswan, 389 Directory Server, Java in FIPS mode | [[fence:in]] |
| libssh | Programs that embed an SSH client or server | [[fence:in]] |
| Sequoia, via rpm-sequoia | RPM package signature checks | [[fence:in]] |
| Kerberos (`krb5`) | Logins to IdM and Active Directory | [[fence:in]] |
| libgcrypt | GnuPG | [[fence:out]] |
| Kernel crypto API | LUKS, kernel IPsec, WireGuard, module signing | [[fence:out]] |
| libsodium (from EPEL) | Programs that choose it | [[fence:out]] |
| Vendored crypto | Upstream Go and Rust binaries, pip wheels with their own OpenSSL | [[fence:out]] |
| A process with `OPENSSL_CONF` | Anything started with that variable set | [[fence:out]] |

Two of those rows are easy to prove on your own box.

<!-- ev: m63cap cap3.sh (hs.py under DEFAULT:NO-PQ with and without OPENSSL_CONF=/dev/null) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: OPENSSL_CONF walks a process out of the fence"
    **Seen on:** Rocky 10.3 container, policy set to `DEFAULT:NO-PQ`, python3 over OpenSSL 3.5.9, 2026-12-06.

    ```text
    NOPQ ClientHello bytes 512 key_shares [('X25519', 32)]
    OWNCONF ClientHello bytes 1536 key_shares [('X25519MLKEM768', 1216), ('X25519', 32)]
    OWNCONF ServerHello bytes 1210 chosen X25519MLKEM768 server share bytes 1120
    ```

    The first process read the policy and sent one classical share. The second ran the same script with `OPENSSL_CONF=/dev/null`, so OpenSSL skipped `/etc/pki/tls/openssl.cnf` and its include. It fell back to OpenSSL 3.5's own built-in defaults, which happen to include the hybrid. It also lost the policy's TLS 1.2 minimum: its lowest allowed version became "whatever the library supports". The policy said no post-quantum; the process never heard it.

    **Check it yourself:** `systemctl show -p Environment SERVICE | grep -o 'OPENSSL_CONF=[^ ]*'` on each TLS service.

The Java row is the quiet one. The policy can only add entries to Java's "disabled" lists. It cannot turn anything on. On Rocky 10.3 `java.config` is identical with and without `NO-PQ`, so `NO-PQ` does not stop a JDK from offering post-quantum groups, and `DEFAULT` does not make an older JDK offer them. Which groups a Java service sends depends on the JDK release; check it with the funnel's "used" command against the service.

??? question "Inside GnuTLS: two hidden libraries"
    GnuTLS 3.8.10 on Rocky 10 does not use the system `nettle` package. On the 10.3 image, `ldd /usr/lib64/libgnutls.so.30` lists p11-kit, libidn2, libunistring, libtasn1 and libffi, but no nettle, hogweed or gmp: those are built into the library. It also carries its own copy of **leancrypto**, which supplies ML-KEM and ML-DSA. You can see its symbols with `grep -a -c leancrypto /usr/lib64/libgnutls.so.30` (15 on the 10.3 image). The practical result: updating `nettle` does not change GnuTLS, and only a `gnutls` update changes GnuTLS's post-quantum code. The package changelog on 10.3 also records that ML-KEM is marked as not FIPS-approved in GnuTLS.

??? question "RPM's crypto: Sequoia on top of OpenSSL"
    RPM checks package signatures with Sequoia, through the `rpm-sequoia` library, and reads its own back-end file, `rpm-sequoia.config`. On the 10.3 image, `rpm -q --whatrequires 'libcrypto.so.3()(64bit)'` lists `rpm-sequoia`: Sequoia does its maths with OpenSSL's `libcrypto`. In 10.3, `rpm-sequoia.config` allows two ML-DSA composites (`mldsa65-ed25519`, `mldsa87-ed448`) and three SLH-DSA variants (`slhdsa128s`, `slhdsa128f`, `slhdsa256s`) for RPM signatures. OpenPGP has no pure ML-DSA, so the policy's plain `MLDSA65` has nothing to map to here. Whether Rocky signs its own packages with a post-quantum key yet is module 47's and module 68's question.

<div class="quiz" data-answer="3" markdown>

The policy is `DEFAULT:NO-PQ` and every service was restarted after the change. Which of these can still offer ML-KEM?

- sshd, because sshd reads `sshd_config`, not the policy
- curl, because curl has its own TLS code
- A service whose unit sets `OPENSSL_CONF=/opt/app/openssl.cnf`
- Nothing; `NO-PQ` removes ML-KEM from the system

Right. A custom `OPENSSL_CONF` replaces `/etc/pki/tls/openssl.cnf`, and with it the include of the policy file. sshd and curl both follow the policy on Rocky. ML-KEM stays in the library either way; the policy only decides who may use it.

</div>

## SSH wiring: where the include sits

[[fence:in]] [[promise:agreement]]

sshd and the ssh client read the policy through drop-in files, and the file names matter, because sshd keeps the **first** value it reads for most keywords. Get the order wrong and your `Ciphers` line is silently ignored.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m63-dropin-order.svg"
</div>
<figcaption markdown>Rocky 10 drop-ins in name order. The crypto include sits in `40-redhat-crypto-policies.conf`; the other defaults sit in `50-redhat.conf`.</figcaption>
</figure>

Drop-ins are read in name order, top to bottom. A crypto keyword in `10-mine.conf` is read before the policy include and wins. The same keyword in `60-mine.conf` comes after it and is ignored, because a value is already set.

On a Rocky 10 server, look at the include yourself. We did not capture these two files: the 10.3 container image has no OpenSSH installed.

```bash
sudo cat /etc/ssh/sshd_config.d/40-redhat-crypto-policies.conf  # (1)!
sudo sshd -T | grep -E '^(ciphers|kexalgorithms|macs) '  # (2)!
```

1. Look for one active line, `Include /etc/crypto-policies/back-ends/opensshserver.config`, and a comment warning that crypto settings after it have no effect.
2. The effective lists after every file has been merged. The first word of `kexalgorithms` should be `mlkem768x25519-sha256` on `DEFAULT`.

!!! version "Rocky 9 vs 10: which drop-in carries the crypto include"
    On **Rocky 10**, the server's crypto include has its own file, `40-redhat-crypto-policies.conf`. Any crypto keyword (`Ciphers`, `MACs`, `KexAlgorithms`, `HostKeyAlgorithms`) must be in a file that sorts **before 40**, for example `39-ciphers.conf`, or in `sshd_config` above its `Include` line. On **Rocky 9**, the include sits inside `50-redhat.conf`, so a `49-` file was early enough. Advice written for Rocky 9 that says "anything below 50" is wrong for crypto keywords on Rocky 10. Non-crypto options such as `PermitRootLogin` work as before; [module 17](17-security-hardening.md#configure-sshd-with-drop-ins) uses `10-hardening.conf`, which is early enough for both.

    Some keywords add up instead of "first wins": `HostKey` and `ListenAddress` collect every value. And the **client** is the other way round: `/etc/ssh/ssh_config.d/50-redhat.conf` includes the policy inside a `Match final all` block, which is read last. So `~/.ssh/config` and `ssh -o …` override the policy on the client side without any naming trick.

A cleaner way than any drop-in is a subpolicy, because it changes the rulebook for every SSH program at once and survives package updates. Module 65 goes deeper into SSH; [module 33](33-tls-and-crypto-policies.md#subpolicies-and-custom-modules) shows the `.pmod` grammar.

<div class="quiz" data-answer="2" markdown>

On Rocky 10.3 you add `/etc/ssh/sshd_config.d/50-local.conf` with `KexAlgorithms curve25519-sha256` and restart sshd. What does `sshd -T | grep ^kexalgorithms` show?

- `kexalgorithms curve25519-sha256`, because 50-local.conf is a local override
- The policy's list, starting with `mlkem768x25519-sha256`, because the 40- include was read first
- An error, because two files set the same keyword

Right. `40-redhat-crypto-policies.conf` sorts first and sets `KexAlgorithms` from the policy, and sshd keeps the first value. Rename your file to `39-local.conf`, or better, write a subpolicy.

</div>

## OpenSSL providers: swappable cartridges

[[fence:in]] [[promise:integrity]]

OpenSSL 3 does not hard-wire its algorithms. It loads them from **providers**, the way a games console loads cartridges. The config file decides which cartridges go in at start-up.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m63-cartridges.svg"
</div>
<figcaption markdown>One cartridge is loaded on a normal Rocky 10.3 box. The other three wait on the shelf.</figcaption>
</figure>

The default cartridge is in the slot. It holds the modern algorithms, including ML-KEM and ML-DSA since Rocky 10.1. Base, legacy and fips sit on the shelf. A command can plug legacy in for one run, but it must name default too, or the default cartridge stays out.

!!! analogy "Think of it like a console with cartridges"
    The console (`libcrypto`) knows how to run a game, but the games live on cartridges. `openssl.cnf` says which cartridge is in at power-on: on Rocky, only `default`. You can plug `legacy` in for one session to play an old game (read an old `.p12` file). FIPS mode adds a stricter cartridge, `fips` (with `base` for file formats), and tells the console to play only from it.

    **Where it breaks:** a real console runs one cartridge at a time. OpenSSL can load several providers at once and picks an implementation for each algorithm by "property queries" such as `fips=yes`.

| Provider | What it holds | Loaded on Rocky 10.3 |
|---|---|---|
| `default` | Every modern algorithm: AES, ChaCha20, SHA-2, SHA-3, X25519, ECDSA, RSA, and since 10.1 ML-KEM, ML-DSA and SLH-DSA | Yes, activated in `openssl.cnf` |
| `base` | Only reads and writes key and certificate formats | In FIPS mode, next to `fips` |
| `legacy` | MD4, MD2, Whirlpool, Blowfish, CAST, single DES, IDEA, RC2, RC4, RC5, SEED, PBKDF1 (Rocky builds OpenSSL without MDC2) | No; the lines are commented out with `##` |
| `fips` | The FIPS-approved subset, with self-tests | In FIPS mode only |

Here is the cartridge list as Rocky 10.3 ships it, and the package each file comes from:

```console
$ grep -n -A2 '^\[provider_sect\]' /etc/pki/tls/openssl.cnf
65:[provider_sect]
66-default = default_sect
67:##legacy = legacy_sect
$ rpm -qf /usr/lib64/ossl-modules/fips.so /usr/lib64/ossl-modules/legacy.so
openssl-fips-provider-3.5.9-1.el10_3.x86_64
openssl-libs-3.5.9-1.el10_3.x86_64
```

The post-quantum algorithms live in the default cartridge. We asked Rocky 10.3's `libcrypto` directly, through Python, which ones it can find with the normal config:

<!-- ev: m63cap prov.py (ctypes OSSL_PROVIDER_available, EVP_KEM_fetch, EVP_SIGNATURE_fetch, hashlib) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: post-quantum algorithms are in the default provider; MD4 is not"
    **Seen on:** Rocky 10.3 container, OpenSSL 3.5.9 through Python `ctypes` and `hashlib`, default config, 2026-12-06.

    ```text
    provider default loaded
    provider base not loaded
    provider legacy not loaded
    provider fips not loaded
    KEM ML-KEM-768 found
    KEM X25519MLKEM768 found
    SIG ML-DSA-65 found
    SIG SLH-DSA-SHA2-128s found
    hashlib md4 FAILS: ValueError unsupported hash type md4
    ```

    After the same script loaded the legacy provider into the process (`OSSL_PROVIDER_load(NULL, "legacy")`), `hashlib md4 works` and the default provider stayed loaded. The library API keeps an already-loaded default; the `openssl` command line behaves differently, as the drill below shows.

    **Check it yourself:** `openssl list -providers` and `openssl list -kem-algorithms` on a Rocky 10.1 or later VM. Look for `ML-KEM-768` in the second list.

### Bring back MD4 for one command

The `openssl` command has a trap. As soon as you name any `-provider`, it stops loading the default provider by itself. So `-provider legacy` alone gives you MD4 and nothing else, and most real jobs then fail for a different reason. Name both. Step 1's output was captured on Rocky 10.3. Step 2's output is a note, not captured output: the 10.3 image we used has no `openssl` command.

<div class="terminal-sim" data-title="Bring back MD4" data-wrong="Not this one. Remember: name a provider and the default no longer loads by itself. Load legacy and default together, or click Hint." markdown>

<div class="task" data-expect="grep -n legacy /etc/pki/tls/openssl.cnf" data-hint="grep for the word legacy, with line numbers, in /etc/pki/tls/openssl.cnf." markdown>

**Step 1.** Find out why MD4 is missing. Search `openssl.cnf` for the legacy provider, with line numbers.

```text
47:# Uncomment the sections that start with ## below to enable the legacy provider.
48:# Loading the legacy provider enables support for the following algorithms:
67:##legacy = legacy_sect
72:##[legacy_sect]
```

</div>

<div class="task" data-expect="openssl dgst -provider legacy -provider default -md4 /etc/hostname" data-match="openssl dgst (-provider legacy -provider default|-provider default -provider legacy) -md4 /etc/hostname" data-hint="openssl dgst, then -provider twice (legacy and default), then -md4 and the file /etc/hostname." markdown>

**Step 2.** Hash `/etc/hostname` with MD4 for this one command, without breaking anything else. Do not edit `openssl.cnf`.

```text
# Note: your VM prints one line, MD4(/etc/hostname)= and 32 hex characters.
# A single -provider legacy also works here, but only because MD4 is all you asked for.
```

</div>

</div>

### Engines are deprecated, and the 10.0 preview plug-in is gone

The old **engine** interface still compiles, but it is deprecated on Rocky 10. Hardware keys on smart cards and HSMs now go through **pkcs11-provider**, using `pkcs11:` URIs. The `oqsprovider` plug-in that carried 10.0's post-quantum preview is obsolete: the `openssl` package obsoletes it, because 10.1's OpenSSL 3.5 has ML-KEM and ML-DSA built in. If an old guide tells you to install `oqsprovider` or add an `[engine_section]`, it predates Rocky 10.1.

<div class="quiz" data-answer="3" markdown>

A colleague says: "OpenSSL 3 removed MD4 and RC2, so we can never open the 2014 `.p12` files again." What is true on Rocky 10.3?

- Right, they are gone; convert the files on an old Rocky 8 box
- Wrong, they still work by default
- They are shipped in `legacy.so` but not loaded; `openssl pkcs12 -legacy` loads them for one command
- They only work after `update-crypto-policies --set LEGACY`

Right. `legacy.so` ships in `openssl-libs` and is not loaded. The policy level does not load providers; `LEGACY` changes which TLS and SSH algorithms are allowed, not which cartridges are in.

</div>

??? question "Two debugging switches worth knowing: kTLS and SSLKEYLOGFILE"
    **kTLS.** Rocky's OpenSSL is built with kernel TLS support: after the handshake, the kernel can encrypt records itself, which helps servers that send files with `sendfile()`. It is off unless the application or its config asks for it (an `Options = KTLS` line in an OpenSSL config section) and the `tls` kernel module is loaded. Check with `lsmod | grep -w tls`.

    **SSLKEYLOGFILE.** From OpenSSL 3.5, `libssl` itself writes TLS session secrets to the file named in `SSLKEYLOGFILE`, for any program, if the variable is in its environment. Wireshark can then decrypt a capture. We confirmed it on 10.3 with a Python client that did not ask for a key log (a plain `SSLContext`, which never sets one): the file appeared anyway, with `CLIENT_HANDSHAKE_TRAFFIC_SECRET`, `SERVER_TRAFFIC_SECRET_0` and three more secret types. Use it for one debug command at a time. Never put it in a unit file or a shell profile: anyone who can read that file and a packet capture can read the traffic. The worked stories below include that mistake.

## The trust store: one list, compiled for everyone

[[promise:authenticity]] [[fence:in]]

Which CAs does this box trust? Every TLS client needs that answer, and every library wants it in a different format. Rocky keeps one source list and **compiles** it, the same idea as the policy.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m63-trust-compiler.svg"
</div>
<figcaption>Sources at the top, one compiler, four outputs, and NSS and GnuTLS reading live on the right.</figcaption>
</figure>

<div class="step" data-title="Sources" markdown>

Two folders feed the store. Package roots come from `ca-certificates` and live under `/usr/share/pki/ca-trust-source/`. Your own CAs go in `/etc/pki/ca-trust/source/anchors/`. A `blocklist/` folder next to it lets you distrust a root.

</div>

<div class="step" data-title="Compile" markdown>

`sudo update-ca-trust` runs p11-kit's `trust extract` over both sources. Nothing changes for any program until you run it. Copying a file into `anchors/` alone does nothing.

</div>

<div class="step" data-title="Outputs" markdown>

It writes one bundle per format under `/etc/pki/ca-trust/extracted/`: `pem/` (plain PEM bundles split by purpose: TLS, email, code signing, plus a hashed directory), `openssl/` (a bundle that also carries trust flags), `java/cacerts` and `edk2/cacerts.bin`.

</div>

<div class="step" data-title="Consumers" markdown>

OpenSSL programs read `/etc/pki/tls/cert.pem`, a symlink to `pem/tls-ca-bundle.pem`. Python reports the same path. Java reads the `java/` file when the JDK is configured for the system store. Firmware tools take the `edk2` file.

</div>

<div class="step" data-title="NSS and GnuTLS read live" markdown>

NSS and GnuTLS do not use a compiled bundle. NSS's built-in root module is replaced by p11-kit's trust module: `alternatives --display libnssckbi.so.x86_64` points at `/usr/lib64/pkcs11/p11-kit-trust.so`. GnuTLS on Rocky is built to take its system trust from p11-kit too. Both see the source folders directly, so a new anchor reaches them even before `update-ca-trust` runs.

</div>

</div>

In words: you add CA files to a source folder, `update-ca-trust` compiles them into a bundle per format, and OpenSSL and Java programs read their own bundle at start-up. NSS and GnuTLS skip the compile step by reading the store live through p11-kit. Always run `update-ca-trust` anyway, so every consumer agrees.

We ran the whole loop on Rocky 10.3 with a self-signed lab certificate, a Python client using the system store (no `cafile`), and a local TLS server:

<!-- ev: m63cap cap5.sh (trustcli.py before and after anchors + update-ca-trust, trust list, alternatives); m63rev gt.sh (GnuTLS system trust count via ctypes before and after copying an anchor, no update-ca-trust) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: copying a CA is not enough; compiling it is"
    **Seen on:** Rocky 10.3 container, `ca-certificates` 2026.2.92, `p11-kit` 0.26.4, python3 over OpenSSL 3.5.9, 2026-12-06.

    ```text
    == before
    handshake FAILED: self-signed certificate
    == copied, not yet compiled
    handshake FAILED: self-signed certificate
    + update-ca-trust
    == after
    handshake OK: TLSv1.3 TLS_AES_256_GCM_SHA384
    ```

    The TLS bundle grew from 118 to 119 certificates, and `trust list --filter=ca-anchors` showed the new entry as `label: localhost`, `trust: anchor`, `category: authority`. After removing the file and running `update-ca-trust` again, the handshake failed again.

    A second run asked GnuTLS for its system trust through `gnutls_certificate_set_x509_system_trust()`. It counted 397 anchors (every purpose, read through p11-kit), and 398 straight after the copy into `anchors/`, before any `update-ca-trust`. The PEM bundle still held 118 at that moment.

    **Check it yourself:** `grep -c 'BEGIN CERTIFICATE' /etc/pki/ca-trust/extracted/pem/tls-ca-bundle.pem` before and after `sudo update-ca-trust`.

<!-- ev: m63cap cap6.sh grep -c on stock tls-ca-bundle.pem | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    The stock TLS bundle in the 10.3 image holds 118 root certificates from `ca-certificates` 2026.2.92. The count changes with every `ca-certificates` update as roots are added and removed. Volatility: medium.

    **Re-check:** `grep -c 'BEGIN CERTIFICATE' /etc/pki/ca-trust/extracted/pem/tls-ca-bundle.pem`

### Story: curl works, the Java app does not

**Symptom.** You added the company CA to `anchors/` and ran `update-ca-trust`. `curl https://intranet.example.lan` works. A Java service on the same box still fails with a `PKIX path building failed` error.

**Evidence.** curl uses OpenSSL and reads `/etc/pki/tls/cert.pem`, which now contains your CA. The Java service's start script passes `-Djavax.net.ssl.trustStore=/opt/app/conf/truststore.jks`, a file the vendor shipped.

**Reasoning.** The trust store is a compiler with known outputs. A program that reads none of those outputs never sees your CA. This is the trust-store version of the policy fence.

**Fix.** Point the app at the compiled Java bundle (`/etc/pki/ca-trust/extracted/java/cacerts`), or import your CA into the vendor's file and add that file to your CA-rotation checklist. **Check:** restart the service and repeat the failing call.

## FIPS: one switch, three different claims

[[promise:integrity]] [[promise:secrecy]]

"FIPS" means three different things, and auditors care about the difference. The **FIPS policy** is a rulebook entry anybody can set. **FIPS mode** is a boot state in which the libraries enforce the rules. **FIPS validation** is a NIST certificate for one exact build of one module. On Rocky 10 one kernel option, `fips=1`, gets you the middle one. The conservative place to set it is the installer.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m63-fips-boot.svg"
</div>
<figcaption>From one boot option to every program, then three claims that are not the same.</figcaption>
</figure>

<div class="step" data-title="fips=1" markdown>

You add `fips=1` to the installer's kernel command line (press ++tab++ or ++e++ at the boot menu; for automated installs, add it to the boot entry that starts the installer). The installer then sets the FIPS policy for you, through a private helper, `/usr/libexec/fips-setup-helper`. The old `fips-mode-setup` tool is gone. You can still add `fips=1` to an installed system by hand (the next box shows how we did it on a test VM), but a system switched after install may not count as a validated configuration for compliance. If FIPS matters to an auditor, install with `fips=1`. Check later with `cat /proc/cmdline`.

</div>

<div class="step" data-title="Kernel flag" markdown>

The kernel boots in FIPS mode and sets `/proc/sys/crypto/fips_enabled` to `1`. Its own crypto API now refuses non-approved algorithms, including through `AF_ALG`. The libraries check this flag when a program starts.

</div>

<div class="step" data-title="Policy overlay" markdown>

Early in boot, `fips-crypto-policy-overlay.service` runs (only if `fips=1` is on the command line). If the configured policy is not `FIPS` or `FIPS:…`, it bind-mounts `/usr/share/crypto-policies/back-ends/FIPS` read-only over `/etc/crypto-policies/back-ends`, and a file containing `FIPS` over `/etc/crypto-policies/config`. A FIPS-mode box cannot run with a non-FIPS rulebook by accident.

</div>

<div class="step" data-title="FIPS provider" markdown>

`libcrypto` reads the kernel flag at start-up. With `1`, it loads the `fips` and `base` providers and sets the default property `fips=yes`, so every algorithm is fetched from the fips provider. Algorithms outside it, such as MD5 for security uses, are refused.

</div>

<div class="step" data-title="Programs" markdown>

Every program that uses the system OpenSSL config now gets approved algorithms only, without any change of its own. Programs outside the fence (vendored crypto, `OPENSSL_CONF`, libsodium) are not covered.

</div>

<div class="step" data-title="Three claims" markdown>

**Policy** (`update-crypto-policies --show` says `FIPS`): a rulebook, nothing more. **Mode** (`fips_enabled` is `1`): the code enforces it. **Validation**: a CMVP certificate for that exact module version, which you look up on NIST's site. Each needs its own check.

</div>

</div>

In words: `fips=1` makes the kernel set a flag; an early unit forces the FIPS rulebook if needed; `libcrypto` sees the flag, loads the fips and base cartridges and fetches only from fips; programs get approved algorithms only. Policy, mode and validation stay three separate claims.

The overlay unit is small enough to read whole. This is the copy in the 10.3 image:

```ini title="/usr/lib/systemd/system/fips-crypto-policy-overlay.service"
[Unit]
Description=Bind-mount FIPS crypto-policy in FIPS mode
ConditionKernelCommandLine=fips=1
DefaultDependencies=no
Requires=local-fs.target
Before=sysinit.target

[Service]
Type=oneshot
ExecStart=/usr/libexec/fips-crypto-policy-overlay

[Install]
WantedBy=sysinit.target
```

`ConditionKernelCommandLine=fips=1` means the unit does nothing on a normal boot. `Before=sysinit.target` means it runs before almost every service, so no service starts with the wrong rulebook. The script it runs exits early if `fips_enabled` is not `1` or the policy is already FIPS.

<!-- ev: m63cap cap1.sh (ls /usr/bin/fips-*, unit file, rpm -qf fips.so) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: no fips-mode-setup, and the FIPS provider is its own package"
    **Seen on:** Rocky 10.3 container, `crypto-policies` 20260811, 2026-12-06.

    `ls /usr/bin/fips-*` finds nothing. `/usr/libexec/fips-setup-helper` exists, starts with the comment "Private interface, subject to change, do not use", and runs `update-crypto-policies --set FIPS` for the contexts `anaconda`, `coreos` and `cloud-init`. `rpm -q --whatprovides fips-provider-so` answers `openssl-fips-provider-3.5.9-1.el10_3`, the package that owns `fips.so`. Its version matches `openssl-libs`.

    **Check it yourself:** `rpm -q --whatprovides fips-provider-so; ls /usr/bin/fips-mode-setup`

<!-- ev: capFIPS.txt (fips_enabled, /proc/cmdline, openssl list -providers, dgst -md5, hashlib.md5, rpm -qf fips.so) | observed | Rocky 10.3 VM booted with fips=1, 2026-12-07 -->
!!! evidence "Observed: a real FIPS boot"
    **Seen on:** a Rocky 10.3 cloud VM, kernel 6.12.0-264.16.1.el10_3, OpenSSL 3.5.9, `openssl-fips-provider-3.5.9-1.el10_3`, observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07.

    We switched an installed test VM, not a fresh install. These four steps, then a reboot:

    ```bash
    sudo update-crypto-policies --set FIPS
    sudo grubby --update-kernel=ALL --args="fips=1 boot=UUID=<uuid of /boot>"
    sudo dracut -f --regenerate-all
    sudo reboot
    ```

    The `boot=` argument names the `/boot` partition, which is separate on Rocky cloud images. A first test VM without it did not come back, and we believe that was the cause. Find the UUID with `findmnt -no UUID /boot`.

    After the reboot, `cat /proc/sys/crypto/fips_enabled` printed `1`, `/proc/cmdline` ended in `fips=1 boot=UUID=…`, and the policy was `FIPS`. `openssl list -providers` showed `base`, `default` and `fips`, all `status: active` (the fips entry's version was `3.5.9-60e1101d8046669e`). `rpm -qf /usr/lib64/ossl-modules/fips.so` named `openssl-fips-provider-3.5.9-1.el10_3`. MD5 was refused everywhere we tried:

    ```text
    $ echo -n hi | openssl dgst -md5
    Error setting digest
    ...inner_evp_generic_fetch:unsupported...Algorithm (MD5 : 96)...
    $ python3 -c 'import hashlib; hashlib.md5(b"x")'
    _hashlib.UnsupportedDigestmodError: [digital envelope routines] unsupported
    ```

    sshd also stopped loading its Ed25519 host key, and Ed25519 user keys stopped working. [Module 65](65-ssh-under-the-hood.md) has the details, and why that can lock you out.

??? question "What we saw before we had a FIPS boot"
    A container cannot boot with `fips=1`. Rocky's `libcrypto` also accepts an environment variable, `OPENSSL_FORCE_FIPS_MODE=1`, that makes one process behave as if the kernel flag were `1`. It is a test hook, not a way to run in FIPS mode: the kernel, the overlay unit and the policy stay untouched. With it set, on the 10.3 image:

    ```text
    provider default loaded
    provider base loaded
    provider fips loaded
    default properties fips=yes: True
    hashlib md4 FAILS: ValueError unsupported hash type md4(in FIPS mode)
    hashlib md5 FAILS: ValueError unsupported hash type md5(in FIPS mode)
    ```

    MD5 is refused with "(in FIPS mode)" in the message. A TLS handshake in that state, with the FIPS policy set as the overlay would set it, offered `SecP256r1MLKEM768` first and chose it: the 1,249-byte hybrid share on the NIST P-256 curve. That matches the FIPS column of the matrix above. With the policy left at `DEFAULT`, the same forced process no longer offered plain `X25519`, but still offered and chose `X25519MLKEM768`. On the real FIPS boot above, a client could still negotiate `X25519MLKEM768` when it asked for it by name, and `openssl list -kem-algorithms` listed that hybrid under `@ fips` ([module 68](68-post-quantum-on-rocky.md) has the captures). Whether ML-KEM inside Rocky's FIPS provider counts as approved is not something a test can show. The unknown box at the end lists it.

<!-- ev: owner rule and blueprint F63-15; no certificate numbers printed | stated | 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    The community Rocky Linux packages you install from the public mirrors are not submitted for FIPS 140-3 validation, so `fips=1` on stock Rocky gives you FIPS **mode** without a **certificate**. Commercial vendors sell validated builds of some modules. Validation lists change every month and a certificate names one exact module version, so this page prints no certificate numbers. Volatility: high.

    **Re-check:** search the module name on the NIST CMVP validated-modules search page (linked under Go deeper), then compare its version with `rpm -q openssl-fips-provider`.

<div class="quiz" data-answer="3" markdown>

On a Rocky 10.3 VM installed without `fips=1`, you run `sudo update-crypto-policies --set FIPS` and reboot. Which statement is true?

- The system is now in FIPS mode
- The system is now FIPS-validated
- The rulebook is FIPS, but `fips_enabled` is `0` and OpenSSL still uses the default provider
- The command fails, because FIPS can only be set at install time

Right. The policy changes which algorithms are allowed. It does not set the kernel flag or swap providers. Only booting with `fips=1` does that.

</div>

<div class="quiz" data-answer="2" markdown>

`cat /proc/sys/crypto/fips_enabled` prints `1` and `openssl list -providers` shows `fips`. The auditor asks for your FIPS 140-3 certificate. What do you have?

- A certificate, because FIPS mode is only possible with validated code
- FIPS mode; a certificate exists only if NIST validated that exact module version
- Nothing, because the policy is not shown

Right. Mode means the code enforces the rules. Validation is a separate, external fact about one build. Look the module up on the CMVP search.

</div>

## Rocky 10.0 to 10.3: what changed in the stack

[[promise:agreement]] [[promise:authenticity]]

The stack moved fast across the four Rocky 10 releases, and almost all of the movement was post-quantum. The strip shows the headline per release; the table gives the detail for this module's pieces.

<div class="series-strip version-strip" data-here="4" role="group" aria-label="Rocky 10 minor releases and post-quantum changes" markdown>

1. 10.0: preview only
2. 10.1: hybrids on by default
3. 10.2: FUTURE is PQ-only
4. 10.3: NO-HMAC-SHA1, IKEv2 ML-KEM opt-in

</div>

*You are here: 10.3 (4 of 4), the release this page was verified on. Check yours with `cat /etc/rocky-release`.*

| Release | OpenSSL | Post-quantum in the stack | Other stack changes |
|---|---|---|---|
| 10.0 | 3.2 | Preview only: the `crypto-policies-pq-preview` package pulled in `oqsprovider`, and you opted in with `DEFAULT:TEST-PQ`. `DEFAULT` was classical. | Engines deprecated; `fips-mode-setup` removed |
| 10.1 | 3.5, a long-term-support release | ML-KEM, ML-DSA and SLH-DSA built into the default provider. `LEGACY`, `DEFAULT` and `FUTURE` enable and prefer hybrid ML-KEM, sending one hybrid and one classical key share. `FIPS` enables hybrid ML-KEM for TLS, with the P-256 hybrid first. `NO-PQ` added. | `fips.so` moves into its own package; `TEST-PQ` moves into the main package; `oqsprovider` obsoleted |
| 10.2 | 3.5 | `FUTURE` allows only hybrid key exchange, for TLS (TLS 1.3 only) and SSH. `FIPS` allows the NIST-curve SSH hybrids. libssh gets ML-KEM hybrids. | |
| 10.3 | 3.5.9 (observed) | Base policies unchanged from 10.2. RPM's post-quantum signature algorithms follow the policy instead of being forced on; Sequoia may use SLH-DSA. | `NO-HMAC-SHA1` added, `NO-SHA1` gone; ML-KEM for IKEv2 in Libreswan reported as per-connection opt-in |

<!-- ev: rpm -q --changelog crypto-policies, openssl-libs, gnutls in the 10.3 image (captures/cp-changelog.txt, ossl-changelog.txt) mapped to minors by date; 10.3 column observed | our reading | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: release boundaries come from package changelog dates"
    **Seen on:** the `crypto-policies` and `openssl-libs` changelogs inside the Rocky 10.3 image, 2026-12-06. The changelog entries are real ("LEGACY/DEFAULT/FUTURE: enable hybrid ML-KEM and pure ML-DSA", "NO-PQ: introduce", "FUTURE: disable non-PQ groups, keep ML-KEM only", "NO-HMAC-SHA1: introduce a new subpolicy", "Move fips.so to a seprate subpackage"). Which minor release first shipped each one is our reading of the dates; the 10.3 row is what we observed. The Libreswan item is reported, not tested: Libreswan is not in the image.

    **Check it yourself:** `rpm -q --changelog crypto-policies | grep -E '^\*|PQ|MLKEM|FUTURE' | head -30`

## Worked stories

### The FIPS surprise

**Symptom.** A compliance scan flags a server the team "made FIPS" last quarter.

**Evidence.**

```bash
cat /proc/sys/crypto/fips_enabled  # (1)!
update-crypto-policies --show  # (2)!
openssl list -providers  # (3)!
grep -o 'fips=1' /proc/cmdline  # (4)!
```

1. Prints `0`.
2. Prints `FIPS`.
3. Lists only `default`.
4. Prints nothing.

**Reasoning.** Someone ran `update-crypto-policies --set FIPS` on an installed system. That set the rulebook, not the mode. The kernel flag is `0`, so OpenSSL never loaded the fips provider. Policy is not mode, and mode is not validation.

**Fix.** Rocky 10 has no tool to switch an installed system into FIPS mode. You can add `fips=1` by hand (see the box above), but a switched system may not count for compliance. The conservative fix is to reinstall with `fips=1` on the installer's kernel command line (for kickstart installs too), or for an image-mode host, add `fips=1` to the kernel arguments in the image and set the FIPS policy in the Containerfile. If the auditor needs a certificate, also buy validated modules from a vendor.

**Check.** After the reinstall, `fips_enabled` is `1`, `/proc/cmdline` contains `fips=1`, and `openssl list -providers` lists `base`, `default` and `fips`, all active.

### The 2014 certificate bundle

**Symptom.** `openssl pkcs12 -in old.p12 -info` fails on a Rocky 10 box with an error that names an unsupported algorithm. The file opened fine on Rocky 7.

**Evidence.** The error ends in `unsupported` and names an RC2 algorithm (old `.p12` files often encrypt the certificates with 40-bit RC2). 3DES, used for the key in the same files, is still in the default provider; RC2 is not. `grep -n legacy /etc/pki/tls/openssl.cnf` shows the provider is commented out.

**Reasoning.** RC2 lives in the legacy provider, which ships in `legacy.so` and is not loaded.

**Fix.** Read it once with the legacy provider, then write a modern copy:

```bash
openssl pkcs12 -legacy -in old.p12 -nodes -out old.pem  # (1)!
openssl pkcs12 -export -in old.pem -out new.p12  # (2)!
shred -u old.pem  # (3)!
```

1. `-legacy` loads the legacy provider for this command only. The output holds the private key unencrypted, so do this in a private directory.
2. OpenSSL 3.5 writes the new file with AES-256 and PBKDF2 by default. It asks for a new export password.
3. Remove the unencrypted copy.

**Check.** `openssl pkcs12 -in new.p12 -info -noout` works without `-legacy`.

### The debug variable that leaked keys

**Symptom.** A security review finds a 40 MB file `/var/tmp/tls-keys.log` on a production web server, growing by the minute.

**Evidence.** `systemctl show -p Environment httpd` shows the variable. Example (illustrative):

```text
Environment=SSLKEYLOGFILE=/var/tmp/tls-keys.log
```

`systemctl cat httpd` shows it comes from a drop-in called `debug.conf`, added during an incident months ago.

**Reasoning.** Rocky's OpenSSL 3.5 writes every session secret to that file for any program that has the variable, as captured in the kTLS and SSLKEYLOGFILE fold above. Anyone with the file and a packet capture can decrypt that traffic, including traffic recorded earlier.

**Fix.** Remove the drop-in, `sudo systemctl daemon-reload`, restart httpd, and `shred -u` the key log. Treat the recorded sessions as exposed: rotate any secrets that crossed them (session cookies, API tokens, passwords sent in forms).

**Check.** `systemctl show -p Environment httpd` no longer mentions `SSLKEYLOGFILE`, and the file does not come back after a few requests.

??? question "Diagnose it: your turn"
    The policy on a Rocky 10.3 box is `DEFAULT:NO-PQ`, set yesterday. Today a scanner reports that port 8443 still negotiates `X25519MLKEM768`. Port 443 (httpd) negotiates `X25519`. The service on 8443 is `/opt/acme/bin/acme-gateway`, started by a unit last week. Which two checks do you run first, and what does each answer tell you?

    ??? success "Answer"
        First, `systemctl show -p ActiveEnterTimestamp acme-gateway` against `stat -c %y /etc/crypto-policies/state/current`. Started last week means it never read the new rulebook: restart it and test again. Second, if it still negotiates the hybrid after a restart, run `ldd /opt/acme/bin/acme-gateway | grep -E 'ssl|crypto'` and `systemctl show -p Environment acme-gateway`. No system `libssl` in the output means vendored crypto (a Go binary, for example); an `OPENSSL_CONF` means its own config. Either way it is outside the fence, and only the program's own settings can turn its post-quantum off.

## Labs

!!! lab "Lab 1: Library detective"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the `curl`, Python and `rpm` steps were captured; `sshd` and `nss` are not in the image
    - **Promise** [[promise:agreement]]

    **Goal:** Say which crypto library each of three programs uses, and prove it.

    1. Ask the binaries:

        ```bash
        ldd $(command -v curl) | grep -E 'ssl|crypto|gnutls|nss'  # (1)!
        ldd /usr/sbin/sshd | grep -E 'ssl|crypto|gnutls|nss'
        ldd /usr/lib64/python3.12/lib-dynload/_ssl.cpython-312-x86_64-linux-gnu.so | grep -E 'ssl|crypto'  # (2)!
        ```

        1. On 10.3, curl shows `libssl.so.3`, `libcrypto.so.3` and Kerberos's `libk5crypto.so.3`.
        2. Python's TLS module is its own shared object. This line proves Python uses the system OpenSSL.

    2. Ask the package database the reverse question, and record versions:

        ```bash
        rpm -q --whatrequires 'libcrypto.so.3()(64bit)' | sort  # (1)!
        rpm -q --whatrequires 'libgnutls.so.30()(64bit)' | sort
        rpm -q crypto-policies openssl-libs openssl-fips-provider gnutls nss openssh
        ```

        1. "Who else breaks if libcrypto breaks?" On the minimal 10.3 image the list already includes `krb5-libs`, `libcurl-minimal`, `pam`, `python3-libs`, `rpm-sequoia` and `tpm2-tss`.

    **Check your work:** curl and Python both name `libssl.so.3` and `libcrypto.so.3`, sshd names `libcrypto.so.3`, and `rpm -q` shows `openssl-libs` 3.5.x on Rocky 10.1 or later.

    ??? success "What just happened?"
        Each binary declares the shared libraries it needs, and `ldd` resolves them. A binary that speaks TLS but shows no crypto library carries its own crypto and is outside the policy fence. `rpm --whatrequires` works the other way round, from library to users.

    **Clean up:** nothing to remove. Keep the output for your dossier.

!!! lab "Lab 2: Follow the wiring"

    - **Tier** A: one Rocky 10 VM, sudo for two SSH commands
    - **Status** Tested partly
    - **Time** about 20 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the policy, back-end and `openssl.cnf` steps were captured; the SSH files were not (no OpenSSH in the image)
    - **Promise** [[promise:agreement]]

    **Goal:** Trace the policy from its config file to the line each library reads, and prove nothing has drifted.

    1. Read the rulebook, check it compiled, and see the translations:

        ```bash
        update-crypto-policies --show; update-crypto-policies --check; update-crypto-policies --is-applied
        ls -l /etc/crypto-policies/back-ends/
        grep -n -A2 'crypto_policy' /etc/pki/tls/openssl.cnf
        grep -i -c mlkem /etc/crypto-policies/back-ends/*.config  # (1)!
        ```

        1. Counts mentions of ML-KEM per back-end. On 10.3 `DEFAULT`, `bind`, `java`, `krb5`, `libreswan` and `openssl_fips` count `0`. The two Sequoia files count `3` even under `NO-PQ`, because there they set ML-KEM to `"never"`. A count is a pointer to the line, not proof: read the line.

    2. Follow the SSH wiring:

        ```bash
        ls /etc/ssh/sshd_config.d/ /etc/ssh/ssh_config.d/
        sudo cat /etc/ssh/sshd_config.d/40-redhat-crypto-policies.conf
        grep -n -E 'Match|Include' /etc/ssh/ssh_config.d/50-redhat.conf  # (1)!
        sudo sshd -T | grep '^kexalgorithms '
        ```

        1. Look for a `Match final all` line above the `Include`: that is why client settings override the policy.

    **Check your work:** step 1 prints `DEFAULT`, "The configured policy matches the generated policy", "The configured policy is applied", 13 symlinks and the `.include` line. Step 2's `sshd -T` line starts with `kexalgorithms mlkem768x25519-sha256`.

    ??? success "What just happened?"
        You walked the whole translation: one policy name, one compiled file per library, and the include that wires each library to its file. `--check` and `--is-applied` proved the files match the config. They did not prove that any running process has read them; only the funnel's last level does that.

    **Clean up:** nothing changed.

!!! lab "Lab 3: Cartridges"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: step 1 was captured. Step 2 was run on a Rocky 10.3 VM on 2026-12-07, except the `-provider legacy -provider default` line, which was not
    - **Promise** [[promise:integrity]]

    **Goal:** See which providers are loaded, watch MD4 fail, and load the legacy provider for one command only.

    **You'll need:** the `openssl` package (`sudo dnf -y install openssl` if `openssl version` is not found).

    1. List the provider files and watch MD4 fail through Python, which uses the same library:

        ```bash
        ls /usr/lib64/ossl-modules/
        grep -n legacy /etc/pki/tls/openssl.cnf
        python3 -c "import hashlib; hashlib.new('md4')" 2>&1 | tail -1  # (1)!
        ```

        1. On 10.3 this prints `ValueError: unsupported hash type md4`. Earlier in the full traceback, `[digital envelope routines] unsupported` is OpenSSL refusing.

    2. Now the command-line tool:

        ```bash
        openssl list -providers  # (1)!
        openssl dgst -md4 /etc/hostname  # (2)!
        openssl dgst -provider legacy -provider default -md4 /etc/hostname
        openssl list -kem-algorithms | grep -i ml-kem  # (3)!
        ```

        1. Look for one provider, `default`, with `status: active`.
        2. Fails. On our VM it printed `Error setting digest`, then an error line containing `inner_evp_generic_fetch:unsupported` and `Algorithm (MD4 : 95)`.
        3. Look for `ML-KEM-512`, `ML-KEM-768` and `ML-KEM-1024`. On Rocky 10.0 without the preview plug-in this prints nothing.

    **Check your work:** only the default provider is listed (`name: OpenSSL Default Provider`, `version: 3.5.9`, `status: active` on our VM), MD4 fails without the options and prints one `MD4(/etc/hostname)=` line with both of them, and the three ML-KEM names are listed. Our VM's full KEM list also showed the four hybrids `X25519MLKEM768`, `X448MLKEM1024`, `SecP256r1MLKEM768` and `SecP384r1MLKEM1024`.

    ??? success "What just happened?"
        MD4 lives in the legacy cartridge, which ships but is not loaded. Naming both providers loads legacy next to default for one command. Naming only legacy would load legacy alone, and anything that needs the default provider would then fail too.

    **Clean up:** nothing changed. Do not uncomment the legacy lines in `openssl.cnf` to "fix" this: that loads old algorithms into every program on the box.

!!! lab "Lab 4: Trust-store compiler"

    - **Tier** A: one Rocky 10 VM, sudo
    - **Status** Tested partly
    - **Time** about 25 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the anchor, `update-ca-trust`, `trust list` and `alternatives` steps were captured with a self-signed lab certificate and a Python client; making the CA and the `curl` test were not
    - **Promise** [[promise:authenticity]]

    **Goal:** Add a private CA, see which outputs change, prove a client trusts it, and remove it again.

    **You'll need:** a lab CA certificate `lab-ca.crt` and a server certificate signed by it, made as in [module 33](33-tls-and-crypto-policies.md#building-your-own-ca-with-openssl).

    1. Count the TLS bundle, add the anchor, compile, and look:

        ```bash
        grep -c 'BEGIN CERTIFICATE' /etc/pki/ca-trust/extracted/pem/tls-ca-bundle.pem  # (1)!
        sudo cp lab-ca.crt /etc/pki/ca-trust/source/anchors/ && sudo update-ca-trust
        grep -c 'BEGIN CERTIFICATE' /etc/pki/ca-trust/extracted/pem/tls-ca-bundle.pem
        trust list --filter=ca-anchors | grep -A3 -i 'label: lab'  # (2)!
        alternatives --display libnssckbi.so.x86_64 | head -2  # (3)!
        ```

        1. 118 on the stock 10.3 image. Your number depends on your `ca-certificates` version.
        2. Change `lab` to the start of your CA's common name. Look for `trust: anchor` and `category: authority`.
        3. Look for `link currently points to /usr/lib64/pkcs11/p11-kit-trust.so`: NSS reads the store through p11-kit.

    2. Start module 33's test server in one terminal (`openssl s_server -accept 4433 -www -cert server.crt -key server.key`), then in another:

        ```bash
        curl -sv https://localhost:4433/ 2>&1 | grep -E 'SSL certificate verify|issuer'
        ```

    **Check your work:** the count goes up by one, `trust list` shows your CA as an anchor, and curl prints `SSL certificate verify ok`.

    ??? success "What just happened?"
        `update-ca-trust` recompiled every output from the sources, so OpenSSL, Python and curl saw your CA through `/etc/pki/tls/cert.pem`, and Java through `java/cacerts`. NSS and GnuTLS programs saw it through p11-kit, even before the compile. Programs that ship their own CA file saw nothing.

    **Clean up:** `sudo rm /etc/pki/ca-trust/source/anchors/lab-ca.crt && sudo update-ca-trust`, then check the count is back where it started.

!!! lab "Lab 5: FIPS reality check"

    - **Tier** A for the read-only part; Tier D (a VM booted with `fips=1`) for the optional part
    - **Status** Tested partly
    - **Time** about 15 minutes, plus a FIPS install if you do the optional part
    - **Hardware** any Rocky 10 VM; a second throwaway VM for Tier D
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the unit file and package steps were captured; on a Rocky 10.3 VM on 2026-12-07, `fips_enabled` printed `0`. Then, observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07, step 1's `fips_enabled` and step 2's `openssl list -providers` were captured; `findmnt` and `--is-applied` were not
    - **Promise** [[promise:integrity]]

    **Goal:** Answer three separate questions about a box: which rulebook, which mode, which module.

    1. Read-only, on any Rocky 10 VM:

        ```bash
        update-crypto-policies --show; cat /proc/sys/crypto/fips_enabled  # (1)!
        grep -o 'fips=1' /proc/cmdline
        rpm -q --whatprovides fips-provider-so  # (2)!
        systemctl cat fips-crypto-policy-overlay.service
        ```

        1. The rulebook, then the mode: `0` or `1`.
        2. On 10.3 the package is `openssl-fips-provider`, version 3.5.9, the same as `openssl-libs`. Write the exact version down; it is what you would look up for validation.

    2. Optional, Tier D, on a VM booted with `fips=1`:

        ```bash
        openssl list -providers  # (1)!
        findmnt /etc/crypto-policies/back-ends  # (2)!
        update-crypto-policies --is-applied
        ```

        1. We saw `base`, `default` and `fips`, each `status: active`.
        2. Prints nothing when the policy is already `FIPS`, as the installer sets it. If someone set another policy later, then after the next boot look for `/usr/share/crypto-policies/back-ends/FIPS` mounted here, and `--is-applied` reporting "NOT applied".

    **Check your work:** you can write three lines: "Policy: …", "Mode: on or off", "Module: openssl-fips-provider version …, validated or not (looked up on the CMVP search on DATE)".

    ??? success "What just happened?"
        You checked three facts that people often merge into one word. On a normal VM the answers are `DEFAULT`, `0` and a FIPS module that is installed but not loaded. On a `fips=1` VM the mode is `1` and the fips provider is loaded; validation is still a separate lookup.

    **Clean up:** nothing changed. Delete the Tier D VM when you are done. Treat it as throwaway rather than trying to switch it back.

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| Policy changed, httpd behaves the same | httpd started before the change; only sshd, ipsec and BIND are restarted for you | Restart the service, then test with the funnel's "used" command |
| A `Ciphers` line in `50-local.conf` does nothing on Rocky 10 | `40-redhat-crypto-policies.conf` is read first and wins | Use `39-` or lower, or a subpolicy; prove it with `sshd -T` |
| A hand edit in `back-ends/` vanished | The files are generated and were regenerated | Write a `.pmod` subpolicy |
| `NO-PQ` is set but a scanner still sees ML-KEM | The service uses its own config, `OPENSSL_CONF` or vendored crypto | Configure the program itself |
| A new CA works for curl but not for one app | The app ships its own CA file | Point it at the compiled bundle or import the CA |
| `update-crypto-policies --set FIPS` "made the box FIPS" | Policy is not mode | Install with `fips=1`; check `fips_enabled` |
| Locked out of SSH after the FIPS reboot | Your only key is Ed25519, which FIPS mode refuses | Before rebooting, add an ECDSA P-256 or RSA key to `authorized_keys` and test it |
| A guide says to install `oqsprovider` | Written for 10.0's preview | Use 10.1 or later, where ML-KEM is built in |

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/63-stack.md` (make the directory if it does not exist). For each command below, paste the command, its output, today's date and one line saying what it means.

    1. `rpm -q crypto-policies openssl-libs openssl-fips-provider gnutls nss openssh`: the exact stack on this box.
    2. `update-crypto-policies --show; update-crypto-policies --check`: the rulebook and whether it compiled cleanly.
    3. `grep -i mlkem /etc/crypto-policies/back-ends/*.config`: the lines where the policy turns ML-KEM on (or, in the Sequoia files, says `"never"`).
    4. `ldd $(command -v curl) /usr/sbin/sshd | grep -E '^/|ssl|crypto|gnutls|nss'`: who uses which library (the lines starting with `/` name each binary).
    5. `cat /proc/sys/crypto/fips_enabled; rpm -q --whatprovides fips-provider-so`: FIPS mode and the module you would look up.
    6. One sentence in your own words: name one program on this box that is outside the policy fence, or say how you checked that none is.

    **A good entry proves:** you can name the rulebook, the libraries it reaches, one thing it does not reach, and the FIPS mode, each with a command.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `update-crypto-policies --show` | Show the configured policy and subpolicies |
| `sudo update-crypto-policies --set DEFAULT:NO-PQ` | Change the policy, regenerate back-ends, restart sshd, ipsec and BIND if they run |
| `update-crypto-policies --check` | Do the back-end files match the configured policy? |
| `systemctl show -p ActiveEnterTimestamp SERVICE` | When a service last started |
| `systemctl show -p Environment SERVICE` | Spot `OPENSSL_CONF` or `SSLKEYLOGFILE` in a unit |
| `sudo sshd -T` | Effective sshd settings after all drop-ins |
| `ldd $(command -v PROGRAM)` | Which crypto library a binary links |
| `openssl list -providers` | Loaded OpenSSL providers |
| `openssl dgst -provider legacy -provider default -md4 FILE` | Use a legacy algorithm for one command |
| `sudo update-ca-trust` | Compile the trust store from its sources |
| `cat /proc/sys/crypto/fips_enabled` | FIPS mode: `1` or `0` |
| `rpm -q --whatprovides fips-provider-so` | The package that holds the FIPS provider |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

When does a running service pick up a new crypto policy?

When it restarts. Libraries read the back-end file at process start. `update-crypto-policies --set` restarts only sshd, ipsec and BIND for you.

</div>

<div class="card" markdown>

What does `update-crypto-policies --is-applied` actually compare?

The state file with the config file (time and contents), plus whether a FIPS overlay is mounted. It never looks at running processes.

</div>

<div class="card" markdown>

On Rocky 10, which sshd drop-in carries the policy include, and what must your crypto override be named?

`40-redhat-crypto-policies.conf`. A crypto override must sort before it, for example `39-ciphers.conf`.

</div>

<div class="card" markdown>

Why does `openssl dgst -provider legacy -md4` sometimes break other things?

Naming any `-provider` stops the default provider loading automatically. Name both: `-provider legacy -provider default`.

</div>

<div class="card" markdown>

Which OpenSSL provider holds ML-KEM and ML-DSA on Rocky 10.1 and later?

The `default` provider, built into `libcrypto`. No plug-in is needed.

</div>

<div class="card" markdown>

What does `update-ca-trust` produce, and which libraries skip it?

Bundles under `/etc/pki/ca-trust/extracted/` (`pem`, `openssl`, `java`, `edk2`). NSS and GnuTLS skip it and read the store live through p11-kit.

</div>

<div class="card" markdown>

Policy, mode, validation: one check each.

Policy: `update-crypto-policies --show`. Mode: `cat /proc/sys/crypto/fips_enabled` (on Rocky 10 only a `fips=1` install sets it). Validation: look up the exact module version on NIST's CMVP search.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - Programs get their crypto from libraries: mostly OpenSSL, plus GnuTLS, NSS, libssh, Sequoia for RPM, Kerberos, libgcrypt and the kernel. `ldd` and `rpm --whatrequires` prove who uses what.
    - One rulebook, many translators: `update-crypto-policies` compiles the policy into 13 back-end files, each in its library's own language. Never edit them; write a subpolicy.
    - The restart rule: processes read the policy at start-up. We measured a running process keep its 1,534-byte hybrid hello after `NO-PQ` while a new one sent 512 bytes. Only sshd, ipsec and BIND are restarted for you.
    - The fence: vendored crypto, `OPENSSL_CONF`, hard-coded lists, libsodium, kernel crypto and Java's own post-quantum defaults ignore the policy. On Rocky 10.3 OpenSSL, GnuTLS, OpenSSH and libssh prefer a hybrid by default and NSS allows one; Libreswan and Java get no ML-KEM from the policy.
    - On Rocky 10, crypto overrides for sshd must sort before `40-redhat-crypto-policies.conf`; the client includes the policy last, so user config wins there.
    - Providers are cartridges: `default` (with ML-KEM and ML-DSA since 10.1), `base`, `legacy` (shipped, not loaded) and `fips` (its own package). Naming one `-provider` drops the default.
    - The trust store is compiled by `update-ca-trust`; NSS and GnuTLS read it live through p11-kit; apps with their own CA file see nothing.
    - FIPS policy is not FIPS mode, and mode is not validation. Mode comes only from booting with `fips=1` (install time is the conservative route), and the community packages carry no certificate.

!!! unknown "What nobody outside the project can tell you"
    - Whether a given third-party binary bundles its own crypto. Only `ldd`, `rpm -q --requires` and the vendor can tell you, and a statically linked binary hides it from `ldd`. Check each one.
    - Whether ML-KEM inside Rocky 10.3's `openssl-fips-provider` 3.5.9 counts as FIPS-approved. Not public for the community build. (A real `fips=1` boot did not refuse `X25519MLKEM768` when a client asked for it, observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07.)
    - Not tested by us: every `openssl`, `ssh` and `sshd` command on this page (the 10.3 container image has none of them), the `curl` test against `s_server`, anything on a `fips=1` VM beyond the box above, kTLS, and Libreswan's per-connection ML-KEM. The policy files, provider checks, trust-store loop, key log and TLS handshakes were captured.

## Go deeper

- [[man:update-crypto-policies(8)]] [[man:crypto-policies(7)]] [[man:update-ca-trust(8)]] [[man:trust(1)]] [[man:openssl-list(1)]] [[man:provider(7)]] [[man:sshd_config(5)]]
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy sources, subpolicies and back-end generators behind every matrix cell on this page.
- [OpenSSL 3.5 provider manual](https://docs.openssl.org/3.5/man7/provider/): what providers are and how OpenSSL picks an implementation.
- [OpenSSL downloads and support dates](https://openssl-library.org/source/): OpenSSL 3.5 is a long-term-support release.
- [p11-kit](https://github.com/p11-glue/p11-kit): the trust module and `trust` tool behind `update-ca-trust` and NSS's live view.
- [pkcs11-provider](https://github.com/latchset/pkcs11-provider): the replacement for OpenSSL engines for smart cards and HSMs.
- [NIST CMVP validated modules search](https://csrc.nist.gov/projects/cryptographic-module-validation-program/validated-modules/search): the only place to check a FIPS validation claim.
- [Rocky Linux documentation](https://docs.rockylinux.org/): release notes for each Rocky 10 minor release.
- Related modules: [33 · TLS, Certificates and Crypto Policies](33-tls-and-crypto-policies.md#crypto-policies-one-switch-for-every-library) for policy levels and the `.pmod` grammar, [33: Opting one application out](33-tls-and-crypto-policies.md#opting-one-application-out), [33: The system trust store](33-tls-and-crypto-policies.md#the-system-trust-store), [17 · Security Hardening](17-security-hardening.md#system-wide-crypto-policies), [07 · systemd and Services](07-systemd-and-services.md#overriding-with-drop-ins) for drop-ins and restarts, and [68 · Post-quantum on Rocky](68-post-quantum-on-rocky.md) for the migration plan.

**Next:** [64 · TLS under the hood](64-tls-under-the-hood.md)
