---
title: "The algorithm catalog: five jobs, four policies, every name decoded"
description: Every connection fills five slots, and a Rocky crypto policy is the list of allowed answers per slot. Learn to decode any algorithm name, read the policy in force from real files, see exactly what is post-quantum on Rocky 10.0 to 10.3, and change the policy only when you must.
---

# 66 · The algorithm catalog: five jobs, four policies, every name decoded

<ul class="module-meta">
  <li>⏱ ~2.5 hours</li>
  <li>5 labs</li>
  <li>Builds on: 63 · Rocky's crypto stack, 64 · TLS under the hood, 65 · SSH under the hood</li>
  <li>Environment: Tier C</li>
  <li>Verified: Rocky 10.3 policy files and TLS handshakes, 2026-12-06</li>
</ul>

A security scanner sends you a report with forty algorithm names in it. Your manager wants to know which ones are weak, which ones are post-quantum, and whether "switching to FUTURE" would make the report go away. Here is the wall you are up against, the SSH server rules that Rocky 10.3 generates for the DEFAULT policy:

```text title="/etc/crypto-policies/back-ends/opensshserver.config (DEFAULT, Rocky 10.3, four of its lines)"
Ciphers aes256-gcm@openssh.com,chacha20-poly1305@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr
MACs hmac-sha2-256-etm@openssh.com,hmac-sha1-etm@openssh.com,umac-128-etm@openssh.com,hmac-sha2-512-etm@openssh.com,hmac-sha2-256,hmac-sha1,umac-128@openssh.com,hmac-sha2-512
KexAlgorithms mlkem768x25519-sha256,mlkem768nistp256-sha256,mlkem1024nistp384-sha384,curve25519-sha256,curve25519-sha256@libssh.org,ecdh-sha2-nistp256,ecdh-sha2-nistp384,ecdh-sha2-nistp521,diffie-hellman-group-exchange-sha256,diffie-hellman-group14-sha256,diffie-hellman-group16-sha512,diffie-hellman-group18-sha512
RequiredRSASize 2048
```

`sudo sshd -T` prints these same lists back to you. By the end of this module you can read every word in that wall, say which job each name does, say which policy allows it and why, and point to the exact line that proves it.

<div class="series-strip crypto-strip" data-here="2 3 4 5 rail" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Hash and MAC, Cipher, Exchange and Sign (boxes 2 to 5 of 6), seen as five slots on one policy rail. Quantum: Exchange is hybrid by default, Sign is still classical in practice. Before: SSH under the hood (module 65). After: the quantum threat and the new maths (module 67).*

!!! abstract "What you'll learn"
    - Sort any algorithm name into one of five slots: key exchange, signature, bulk cipher, MAC or AEAD, and hash.
    - Decode real names such as `TLS_AES_256_GCM_SHA384`, `X25519MLKEM768`, `mlkem768x25519-sha256`, `hmac-sha2-256-etm@openssh.com`, `rsa-sha2-512` and `aes256-cts-hmac-sha384-192`.
    - Answer "is it allowed here, and why?" from `CURRENT.pol` and the generated back-end files, never from memory.
    - Describe LEGACY, DEFAULT, FUTURE and FIPS on Rocky 10.3 accurately, including what each one does with post-quantum key exchange.
    - Say what changed in the catalog in Rocky 10.0, 10.1, 10.2 and 10.3.
    - Explain why each retired algorithm went, and why HMAC-SHA1 is still allowed.
    - Pick the right subpolicy (`NO-PQ`, `AD-SUPPORT`, `AD-SUPPORT-LEGACY`, `NO-HMAC-SHA1`) and spot the combinations that break things.

## The big picture

### The catalog in one sentence

> **Every connection fills five slots (key exchange, signature, bulk cipher, MAC or AEAD, and hash), and a policy is just the list of allowed answers per slot plus minimum sizes and protocol versions, so read the policy in force from `CURRENT.pol` and the back-end files, never from memory or the man page.**

A **slot** is one job inside a secure connection. TLS and SSH both have the same five slots, they just spell the names differently. A **policy** is Rocky's rulebook: for each slot it lists the answers a library may pick, in order of preference. It also sets floors, such as "RSA keys of at least 2048 bits" and "TLS 1.2 or newer".

Step through the picture. Each step lights one slot and says what Rocky 10.3 puts there by default.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m66-five-slots.svg"
</div>
<figcaption>Five slots in one connection, with the policy as the rail underneath.</figcaption>
</figure>

<div class="step" data-title="Key exchange" markdown>

[[promise:agreement]] [[state:hybrid]]

**Job:** two machines that have never met make a shared secret over a public wire. **On Rocky 10.1 and later** the first answer in every base policy is a post-quantum **hybrid**: ML-KEM and a classical curve run together, so an attacker must break both. TLS calls this slot the **group** (`X25519MLKEM768`), SSH calls it **kex** (`mlkem768x25519-sha256`), and the policy file calls it `group` and `key_exchange`.

</div>

<div class="step" data-title="Signature" markdown>

[[promise:authenticity]] [[state:pending]]

**Job:** proves who answered, by signing the handshake. Typical answers are ECDSA, Ed25519 and RSA-PSS. The post-quantum signature ML-DSA is already *allowed* in Rocky's TLS lists, but certificates and SSH host keys are still classical in practice. TLS calls this slot **signature algorithms** (sigalgs), SSH calls it **host key algorithms**.

</div>

<div class="step" data-title="Bulk cipher" markdown>

[[promise:secrecy]]

**Job:** encrypts every byte of your data with the shared key. Typical answers are AES-GCM and ChaCha20-Poly1305. A quantum computer only weakens these a little (module 67), so AES-256 holds. No post-quantum change is needed here.

</div>

<div class="step" data-title="MAC or AEAD" markdown>

[[promise:integrity]]

**Job:** detects tampering. With an **AEAD** cipher such as AES-GCM the tag is built in, so the list just says `AEAD`. SSH ciphers without a built-in tag (AES-CTR) need an HMAC name such as `hmac-sha2-256-etm@openssh.com`.

</div>

<div class="step" data-title="Hash" markdown>

[[promise:integrity]]

**Job:** the fingerprint function used inside the other slots: inside signatures, inside HMAC, and in the key schedule that turns one secret into many keys. Typical answers are SHA-256 and SHA-384.

</div>

<div class="step" data-title="The rail" markdown>

**Job of the policy:** list the allowed answers for each slot, in order, and set the floors (key sizes, protocol versions). `update-crypto-policies --show` names the policy; `/etc/crypto-policies/state/CURRENT.pol` spells out every rule. Each library reads its own translation of it when it starts.

</div>

</div>

In words: one connection has five slots, from key exchange at the top to hash at the bottom, and the policy runs underneath them all as the list of allowed answers. Only the top two slots are public-key jobs, and only those two need post-quantum replacements.

### The few things that solve most problems

Most real policy work is one of six moves. The right column is the tempting move that makes things worse.

| Need | Do | Not |
|---|---|---|
| A peer or middlebox breaks on the large post-quantum ClientHello [[promise:agreement]] | `DEFAULT:NO-PQ` on the affected clients only, with a ticket and an end date | `LEGACY`: it keeps the hybrids *and* adds weak extras |
| AD Kerberos needs `aes256-cts-hmac-sha1-96` on a FIPS or FUTURE host | add `:AD-SUPPORT` to the base policy | `LEGACY` |
| An AD domain that was never migrated still needs RC4 | `DEFAULT:AD-SUPPORT-LEGACY`, temporarily | `AD-SUPPORT`: it adds no RC4 |
| A scanner flags `hmac-sha1` | `DEFAULT:NO-HMAC-SHA1` on Rocky 10.3 (on an AD-joined host, `DEFAULT:NO-HMAC-SHA1:AD-SUPPORT`) | `DEFAULT:NO-SHA1`: not shipped on 10.3 |
| FIPS is required | install the host with `fips=1`, and give admins ECDSA or RSA SSH keys first | `update-crypto-policies --set FIPS` alone |
| One application needs something unusual | that application's own setting, or a scoped `.pmod` file | hand-editing files in `back-ends/` |

The quick flow: first prove what is in force (the core skill below). If a peer fails, find the slot that has no common answer. Only then change the policy, with the smallest subpolicy that fixes that one slot. The decision tree near the end of the module walks this flow with you.

### Words you'll see

| Term | Plain meaning |
|---|---|
| **Slot** | One job in a connection: key exchange, signature, bulk cipher, MAC or AEAD, hash |
| **Suite** (cipher suite) | A TLS name that bundles several slots, such as `TLS_AES_256_GCM_SHA384` |
| **Group** | TLS's word for a key-exchange method, such as `X25519` or `X25519MLKEM768` |
| **Hybrid** | A key exchange that runs a classical method and ML-KEM together and mixes both secrets |
| **Sigalg** | A TLS signature algorithm name, such as `rsa_pss_rsae_sha256` or `mldsa65` |
| **Enctype** | Kerberos's name for a cipher plus its integrity check, such as `aes256-cts-hmac-sha384-192` |
| **`.pol` file** | A base policy: DEFAULT, LEGACY, FUTURE, FIPS (and EMPTY) |
| **`.pmod` file** | A **subpolicy**: a small change added after a colon, as in `DEFAULT:NO-PQ` |
| **CURRENT.pol** | `/etc/crypto-policies/state/CURRENT.pol`: the policy in force, every rule written out |
| **Back-end file** | The policy translated for one library, in `/etc/crypto-policies/back-ends/` |
| **SECLEVEL** | OpenSSL's security level: 2 means roughly 112-bit keys and up, 3 means 128-bit |
| **min_rsa_size, min_dh_size** | The smallest RSA key and Diffie-Hellman group a policy accepts, in bits |
| **EMS** | Extended Master Secret, a TLS 1.2 fix that ties the keys to the whole handshake |
| **KEM-ECDH** | The policy's name for hybrid key exchange (a KEM plus elliptic-curve Diffie-Hellman) |
| **Tuple** | One group of entries in the OpenSSL `Groups` line; Rocky uses two, split by `/` |

## The core skill: read the policy in force

[[fence:in]]

The catalog changes with every `crypto-policies` update. Lists you memorised for Rocky 10.1 are already wrong for 10.3. So the skill is not knowing lists. It is reading them from the right file in under a minute.

```mermaid
flowchart TB
    accTitle: Where the policy in force lives
    accDescr: The policy name in the config file is expanded into CURRENT.pol, which is translated into one back-end file per library. Each library reads its own file when it starts, and only a handshake shows what was really used.
    A["/etc/crypto-policies/config: the name, e.g. DEFAULT"] --> B["state/CURRENT.pol: every rule written out"]
    B --> C["back-ends/*.config: one translation per library"]
    C --> D["Each library reads its file when it starts"]
    D --> E["A handshake shows what was really used"]
```

In words: the name you set is expanded into `CURRENT.pol`, then translated into one file per library. A library reads its file only at start-up, so a running service keeps its old lists until you restart it. Only a real handshake proves what was used.

Here is the top of `CURRENT.pol` on a fresh Rocky 10.3 system. The first block is the baseline for every library.

```console
$ update-crypto-policies --show
DEFAULT
$ head -13 /etc/crypto-policies/state/CURRENT.pol
# Policy DEFAULT dump
#
# Do not parse the contents of this file with automated tools,
# it is provided for review convenience only.
#
# Baseline values for all scopes:
cipher = AES-256-GCM AES-256-CCM CHACHA20-POLY1305 AES-256-CTR AES-256-CBC AES-128-GCM AES-128-CCM AES-128-CTR AES-128-CBC
group = MLKEM768-X25519 P256-MLKEM768 P384-MLKEM1024 MLKEM1024-X448 X25519 SECP256R1 X448 SECP521R1 SECP384R1 FFDHE-2048 FFDHE-3072 FFDHE-4096 FFDHE-6144 FFDHE-8192
hash = SHA2-256 SHA2-384 SHA2-512 SHA3-256 SHA3-384 SHA3-512 SHA2-224 SHA3-224 SHAKE-256
key_exchange = KEM-ECDH ECDHE DHE DHE-RSA PSK DHE-PSK ECDHE-PSK RSA-PSK ECDHE-GSS DHE-GSS
mac = AEAD HMAC-SHA2-256 HMAC-SHA1 UMAC-128 HMAC-SHA2-384 HMAC-SHA2-512
protocol =
sign = MLDSA44 MLDSA65 MLDSA87 ECDSA-SHA3-256 ECDSA-SHA2-256 ECDSA-SHA2-256-FIDO … RSA-SHA3-224
```

Below the baseline, the file lists **scope-specific** lines such as `protocol@openssl = TLS1.3 TLS1.2 DTLS1.2` and `mac@krb5 = …`. A scope is one library or protocol. When a scoped line exists, it wins for that library. The header warns you not to parse it with scripts: it is for humans. For scripts, read the back-end files.

<!-- ev: m66cap a.sh (update-crypto-policies --show; head of /etc/crypto-policies/state/CURRENT.pol; --check; --is-applied) | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: CURRENT.pol on a fresh Rocky 10.3 system"
    **Seen on:** the official Rocky 10.3 container image, x86_64, 2026-12-06. The file had 48 lines. `update-crypto-policies --check` printed "The configured policy matches the generated policy" and `--is-applied` printed "The configured policy is applied". The `sign` line above is trimmed with `…`.

    **Check it yourself:** `update-crypto-policies --show; less /etc/crypto-policies/state/CURRENT.pol`

### A template for "is it allowed here?"

Use the same four questions every time.

1. **Which slot is it?** Decode the name (next section).
2. **What does the baseline say?** Find the slot's line in `CURRENT.pol` (`cipher`, `group`, `sign`, `mac`, `hash`, `key_exchange`, `protocol`).
3. **Is there a scoped line for this library?** For example `cipher@SSH` or `mac@krb5`. A scoped line overrides the baseline.
4. **What did the translation produce?** `grep` the library's back-end file. This is what the library really reads.

The funnel from module 63 adds the last step: what the connection actually used.

<div class="funnel" data-focus="2" role="group" aria-label="TLS: supported, allowed, used" markdown>

1. **Supported:** what this OpenSSL can do. `openssl list -kem-algorithms`
2. **Allowed:** what the policy permits. `grep -E '^(Groups|Ciphersuites|TLS.MinProtocol)' /etc/crypto-policies/back-ends/opensslcnf.config`
3. **Used:** what one connection negotiated. `openssl s_client -connect HOST:443 </dev/null 2>/dev/null | grep -E 'Negotiated TLS1.3 group|Peer Temp Key'`

</div>

*This module lives on the middle level, the rulebook. The `openssl` lines come from modules 63 and 64; the Rocky 10.3 image we tested has no `openssl` command, so we did not capture their output. The back-end lines on this page were captured.*

### Practice: allowed or not, and why?

Each question gives you a real line from a Rocky 10.3 file. Answer before you open the box.

1. On a DEFAULT host, a client offers only the TLS 1.2 suite `AES256-GCM-SHA384`, which uses **RSA key transport** (the client encrypts the secret to the server's RSA key). The `CipherString` line contains `-kRSA`. Allowed?

    ??? success "Answer"
        No. `kRSA` means "key exchange: RSA", and the minus removes it. The same line on LEGACY has `kRSA` without a minus, so LEGACY would allow it. In `CURRENT.pol`, DEFAULT's `key_exchange` line has no plain `RSA` entry, only `RSA-PSK`.

2. On a DEFAULT host, an SSH client offers `hmac-sha1` for integrity. The DEFAULT `mac` line is `AEAD HMAC-SHA2-256 HMAC-SHA1 UMAC-128 HMAC-SHA2-384 HMAC-SHA2-512`. Allowed?

    ??? success "Answer"
        Yes, but not preferred: it sits after the SHA-2 MACs, as the `MACs` line in the hook shows. The graveyard section explains why SHA-1 is still fine inside HMAC.

3. On a FUTURE host, a TLS client offers only `X25519` and `secp256r1`. FUTURE's line is `Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024`. Allowed?

    ??? success "Answer"
        No. FUTURE lists only the three hybrids, and the client offers none of them. The handshake fails because the two sides have no group in common. The worked stories below show the exact error we captured.

## Every name decoded

[[promise:agreement]] [[promise:authenticity]] [[promise:secrecy]] [[promise:integrity]]

Algorithm names look random, but they are built from parts, and each part fills a slot or sets a parameter. Ask "which job does this part do?" and read left to right. Here are six real names from Rocky 10.3's generated files, one per kind of list you will meet.

<div class="decode" role="group" aria-label="TLS_AES_256_GCM_SHA384 decoded">
<span data-slot="proto">TLS</span>_<span data-slot="cipher" data-note="AES, 256-bit key">AES_256</span>_<span data-slot="mode" data-note="GCM: AEAD, cipher and tag in one">GCM</span>_<span data-slot="hash" data-note="hash for the key schedule and transcript">SHA384</span>
</div>

*Read as: a TLS 1.3 suite. It fills three slots (cipher, AEAD tag, hash) and leaves key exchange and signature out of the name: those are negotiated separately. First in the `Ciphersuites` line of all four policies.*

<div class="decode" role="group" aria-label="X25519MLKEM768 decoded">
<span data-slot="kex" data-note="X25519: classical curve exchange">X25519</span><span data-slot="kex" data-note="ML-KEM-768: post-quantum KEM">MLKEM768</span>
</div>

*Read as: a TLS group that runs X25519 and ML-KEM-768 together. First in the `Groups` line of LEGACY, DEFAULT and FUTURE; second on FIPS.* [[state:hybrid]]

<div class="decode" role="group" aria-label="mlkem768x25519-sha256 decoded">
<span data-slot="kex" data-note="ML-KEM-768: post-quantum KEM">mlkem768</span><span data-slot="kex" data-note="X25519: classical curve exchange">x25519</span>-<span data-slot="hash" data-note="SHA-256 joins the two secrets">sha256</span>
</div>

*Read as: the same hybrid idea in SSH, with SHA-256 combining the two secrets into one. First in `KexAlgorithms` on LEGACY, DEFAULT and FUTURE; absent on FIPS.* [[state:hybrid]]

<div class="decode" role="group" aria-label="hmac-sha2-256-etm@openssh.com decoded">
<span data-slot="mac" data-note="HMAC: a keyed tag">hmac</span>-<span data-slot="hash" data-note="SHA-256 inside the HMAC">sha2-256</span>-<span data-slot="param" data-note="encrypt-then-MAC: tag covers the ciphertext">etm</span>@<span data-slot="param" data-note="named by OpenSSH, not a standard">openssh.com</span>
</div>

*Read as: an SSH integrity check, HMAC over SHA-256, computed over the encrypted bytes. The `@openssh.com` suffix means OpenSSH named it. Used only with ciphers that have no built-in tag, such as `aes256-ctr`.*

<div class="decode" role="group" aria-label="rsa-sha2-512 decoded">
<span data-slot="sig" data-note="RSA signature">rsa</span>-<span data-slot="hash" data-note="SHA-512 of the signed data">sha2-512</span>
</div>

*Read as: an SSH signature made with an RSA key over a SHA-512 hash. The old `ssh-rsa` name meant the same key with SHA-1; it is gone from every Rocky 10 policy, but your RSA key still works with this name.*

<div class="decode" role="group" aria-label="aes256-cts-hmac-sha384-192 decoded">
<span data-slot="cipher" data-note="AES, 256-bit key">aes256</span>-<span data-slot="mode" data-note="CTS: CBC with ciphertext stealing">cts</span>-<span data-slot="mac" data-note="HMAC with SHA-384">hmac-sha384</span>-<span data-slot="param" data-note="tag cut to 192 bits">192</span>
</div>

*Read as: a Kerberos enctype. AES-256 in a CBC variant, with an HMAC-SHA-384 tag cut to 192 bits. It is the only enctype FUTURE allows. Kerberos tickets use only symmetric crypto, so this slot has no quantum break (module 67).*

<div class="quiz" data-title="Which slot?" data-answer="3" markdown>

A scanner lists `ecdh-sha2-nistp256` on your SSH server. Which slot does it fill?

- Signature: `ecdh` and `ecdsa` are the same thing
- Bulk cipher: `nistp256` is a cipher key size
- Key exchange: ECDH on the P-256 curve, with SHA-256 for the key derivation
- MAC: `sha2` makes it an integrity check

Right. **ECDH** is Diffie-Hellman on an elliptic curve, a key exchange. **ECDSA** is a signature that uses the same curves. The `sha2` part names the hash used inside the exchange, not a separate MAC.

</div>

??? question "Trivia: why is it X25519MLKEM768 but MLKEM768-X25519?"
    In the TLS group `X25519MLKEM768`, the ML-KEM part comes **first** on the wire, despite the name. The two NIST-curve hybrids, `SecP256r1MLKEM768` and `SecP384r1MLKEM1024`, put the curve first, as their names say. This order is set by the IETF draft draft-ietf-tls-ecdhe-mlkem; the name of the first one is history, not logic.

    crypto-policies names the same hybrid `MLKEM768-X25519` to match the wire order. Its changelog on Rocky 10.3 even records the step: "alias X25519-MLKEM768 to MLKEM768-X25519". SSH's `mlkem768x25519-sha256` also puts ML-KEM first.

### Same algorithm, different spelling per library

[[fence:in]] [[state:hybrid]]

One rulebook entry becomes a different word in each library's file. When a scanner, a log and a policy disagree on a name, check this table before you assume they mean different things. Every cell below was copied from Rocky 10.3's generated DEFAULT files.

| Policy file (`.pol`) | OpenSSL | GnuTLS | NSS | OpenSSH and libssh |
|---|---|---|---|---|
| `MLKEM768-X25519` | `X25519MLKEM768` (also `x25519_mlkem768`) | `GROUP-X25519-MLKEM768` | `mlkem768x25519` | `mlkem768x25519-sha256` |
| `P256-MLKEM768` | `SecP256r1MLKEM768` (also `p256_mlkem768`) | `GROUP-SECP256R1-MLKEM768` | `secp256r1mlkem768` | `mlkem768nistp256-sha256` |
| `P384-MLKEM1024` | `SecP384r1MLKEM1024` (also `p384_mlkem1024`) | `GROUP-SECP384R1-MLKEM1024` | `secp384r1mlkem1024` | `mlkem1024nistp384-sha384` |
| `MLKEM1024-X448` | not generated | not generated | not generated | not generated |
| `X25519` | `X25519` | `GROUP-X25519` | `CURVE25519` | `curve25519-sha256` |
| `SECP256R1` | `secp256r1` | `GROUP-SECP256R1` | `SECP256R1` | `ecdh-sha2-nistp256` |

The fourth hybrid in the policy, `MLKEM1024-X448`, reaches only the Sequoia files that RPM and OpenPGP tools read (as `mlkem1024-x448`). No TLS or SSH library on Rocky 10.3 gets it. So "the policy lists four hybrids" and "OpenSSL offers three" are both true.

<!-- ev: captures/be/DEFAULT/{opensslcnf,gnutls,nss,opensshserver,libssh,sequoia}.config generated by update-crypto-policies --set DEFAULT | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: one hybrid, five spellings"
    **Seen on:** the DEFAULT back-end files of the official Rocky 10.3 container image, 2026-12-06. `grep -il mlkem /etc/crypto-policies/back-ends/*` matched gnutls, libssh, nss, openssh, opensshserver, opensslcnf, rpm-sequoia and sequoia. It did not match bind, java, krb5, libreswan or openssl_fips.

    **Check it yourself:** `grep -io 'mlkem[a-z0-9_-]*' /etc/crypto-policies/back-ends/*.config | sort -u`

<div class="terminal-sim" data-title="Decode the rulebook" data-prompt="[alex@rocky-lab ~]$ " markdown>

<div class="task" data-expect="update-crypto-policies --show" data-hint="The update-crypto-policies command has an option that only shows the current policy." markdown>

**Step 1.** Name the policy in force.

```text
DEFAULT
```

</div>

<div class="task" data-expect="grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config||grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config||grep Groups /etc/crypto-policies/back-ends/opensslcnf.config" data-hint="grep for lines starting with Groups in /etc/crypto-policies/back-ends/opensslcnf.config." markdown>

**Step 2.** Show OpenSSL's key-exchange groups. Which entry in each tuple sends a key share?

```text
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024/*?X25519:?secp256r1:?X448:?secp521r1:?secp384r1:?ffdhe2048:?ffdhe3072:?ffdhe4096:?ffdhe6144:?ffdhe8192
```

</div>

<div class="task" data-expect="grep ^MACs /etc/crypto-policies/back-ends/opensshserver.config||grep '^MACs' /etc/crypto-policies/back-ends/opensshserver.config||grep MACs /etc/crypto-policies/back-ends/opensshserver.config" data-hint="grep for lines starting with MACs in the SSH server back-end file, opensshserver.config." markdown>

**Step 3.** Show the SSH server's integrity checks. Find the two SHA-1 entries.

```text
MACs hmac-sha2-256-etm@openssh.com,hmac-sha1-etm@openssh.com,umac-128-etm@openssh.com,hmac-sha2-512-etm@openssh.com,hmac-sha2-256,hmac-sha1,umac-128@openssh.com,hmac-sha2-512
```

</div>

<div class="task" data-expect="cat /etc/crypto-policies/back-ends/krb5.config||grep permitted_enctypes /etc/crypto-policies/back-ends/krb5.config" data-hint="Print the Kerberos back-end file, krb5.config, with cat." markdown>

**Step 4.** Show the Kerberos enctypes. Which two use SHA-1?

```text
[libdefaults]
permitted_enctypes = aes256-cts-hmac-sha384-192 aes128-cts-hmac-sha256-128 aes256-cts-hmac-sha1-96 aes128-cts-hmac-sha1-96
```

</div>

<div class="task" data-expect="update-crypto-policies --check" data-hint="One option of update-crypto-policies compares the files on disk with a fresh generation." markdown>

**Step 5.** Prove nobody hand-edited the back-end files.

```text
The configured policy matches the generated policy
```

</div>

</div>

Every output in this terminal was captured on Rocky 10.3, DEFAULT policy, on 2026-12-06.

## The four policies side by side

[[fence:in]]

Rocky 10 ships four base policies: LEGACY, DEFAULT, FUTURE and FIPS (plus EMPTY, which allows nothing and exists for testing). People picture them as one dial from weak to strong. That is only half right.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m66-four-policies.svg"
</div>
<figcaption markdown>LEGACY, DEFAULT and FUTURE sit on one ruler. FIPS is a different list, not a further point. All four have hybrid key exchange on.</figcaption>
</figure>

LEGACY, DEFAULT and FUTURE really are one ruler: each one is stricter than the one before. FIPS is not "more secure than FUTURE". It allows only algorithms on the US government's approved list, which removes some strong ones (ChaCha20-Poly1305, Ed25519, plain X25519) and keeps DEFAULT's 2048-bit floors. On Rocky 10.3, all four put a post-quantum hybrid first.

- **LEGACY** is DEFAULT plus a few old extras for old peers: RSA key transport in TLS 1.2, CBC ciphers and SHA-1 key exchange in SSH, SHA-1 hashing, and DES, RC2 and RC4 for old PKCS#12 and S/MIME files. On Rocky 10 it still requires TLS 1.2 and 2048-bit keys, and it still refuses SHA-1 signatures except in DNSSEC.
- **DEFAULT** is the shipped choice. TLS 1.2 and 1.3, hybrids first, AES and ChaCha20, no RSA key transport, SHA-1 only inside HMAC.
- **FUTURE** on Rocky 10.2 and later means TLS 1.3 only, hybrid key exchange only, 256-bit AEAD ciphers only in TLS, 3072-bit RSA and DH floors, no SHA-1 at all and no DTLS. Many peers cannot talk to it.
- **FIPS** means approved algorithms only, and its hybrid order prefers the NIST curve P-256. Setting it does not make a host FIPS-compliant: that needs a `fips=1` boot, ideally from install time. In real FIPS mode, Ed25519 SSH keys stop working and `openssl` refuses X25519 as a TLS group (observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07).

<div class="quiz" data-title="Myth check" data-answer="2" markdown>

A colleague says: "LEGACY turns on TLS 1.0 and SHA-1 signatures, so never use it." On Rocky 10.3, which part is right?

- All of it: LEGACY means TLS 1.0 and SHA-1 signatures
- Only "never use it casually": LEGACY still requires TLS 1.2 and refuses SHA-1 signatures except in DNSSEC
- None of it: LEGACY is identical to DEFAULT on Rocky 10

Right. That belief comes from Rocky 9, where LEGACY really was much looser. On Rocky 10, LEGACY's real extras are RSA key transport, SSH CBC ciphers, SHA-1 in SSH key exchange and old PKCS#12 ciphers. Those are still good reasons not to use it casually.

</div>

### The matrix

Each cell starts with one state word: **Preferred** (first choice), **Allowed**, **Deprioritised** (listed, but behind another), **Opt-in** (only with a subpolicy) or **Off**. Tap a row name for the line it comes from and a command to re-check it. On a phone, pick one column at a time.

<div class="matrix" data-pick data-title="The four base policies, Rocky 10.3 (crypto-policies 20260811)" markdown>

| Entry | LEGACY | DEFAULT | FUTURE | FIPS |
|---|---|---|---|---|
| TLS 1.3 | Allowed | Allowed | Allowed, the only version | Allowed |
| TLS 1.2 | Allowed | Allowed | Off | Allowed |
| DTLS 1.2 | Allowed | Allowed | Off | Allowed |
| `X25519MLKEM768` | Preferred, key share sent | Preferred, key share sent | Preferred, key share sent | Deprioritised, listed second |
| `SecP256r1MLKEM768` | Allowed | Allowed | Allowed | Preferred, key share sent |
| `X25519` | Allowed, fallback key share | Allowed, fallback key share | Off | Off |
| `secp256r1` | Allowed | Allowed | Off | Allowed, fallback key share |
| RSA key transport | Allowed, TLS 1.2 only | Off | Off | Off |
| `TLS_CHACHA20_POLY1305_SHA256` | Allowed | Allowed | Allowed | Off |
| AES-CBC in TLS 1.2 | Allowed | Allowed | Off | Off |
| CBC ciphers in SSH | Allowed | Off | Off | Off |
| ML-DSA signatures in TLS | Allowed, listed first | Allowed, listed first | Allowed, listed first | Allowed, listed first |
| Ed25519 signatures | Allowed | Allowed | Allowed | Off |
| SHA-1 signatures | Off, except DNSSEC | Off | Off | Off |
| HMAC-SHA1 | Allowed | Allowed | Off | Off |
| Minimum RSA and DH size | Allowed, 2048 bits and up | Allowed, 2048 bits and up | Allowed, 3072 bits and up | Allowed, 2048 bits and up |

<div class="matrix__src" markdown>

- **TLS 1.3**: `protocol@TLS` in each `.pol`; `TLS.MinProtocol` and `TLS.MaxProtocol` in `opensslcnf.config`. FUTURE has `TLS.MinProtocol = TLSv1.3`. Re-check: `grep -E '^TLS\.(Min|Max)Protocol' /etc/crypto-policies/back-ends/opensslcnf.config`
- **TLS 1.2**: the same two lines. Every other policy has `TLS.MinProtocol = TLSv1.2`. TLS 1.0 and 1.1 are off in every Rocky 10 policy.
- **DTLS 1.2**: `DTLS.MinProtocol` and `DTLS.MaxProtocol`. FUTURE writes `# Disable all DTLS` above an impossible range (minimum 1.2, maximum 1.1). Re-check: `grep -B1 '^DTLS' /etc/crypto-policies/back-ends/opensslcnf.config`
- **X25519MLKEM768**: the `Groups` line. `*` marks the entry that sends a key share in each tuple. The FIPS line read the same observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07. Re-check: `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config`
- **SecP256r1MLKEM768**: the same line. FIPS.pol says `group@openssl = +P256-MLKEM768  # deprioritize X25519-MLKEM768`.
- **X25519**: the first entry of the second tuple in the same line. FUTURE has no second tuple; FIPS starts it at `secp256r1`.
- **secp256r1**: the same line. FUTURE lists hybrids only.
- **RSA key transport**: `kRSA` in the `CipherString` line (`-kRSA` removes it). Re-check: `grep -o 'kRSA\|-kRSA' /etc/crypto-policies/back-ends/opensslcnf.config`
- **TLS_CHACHA20_POLY1305_SHA256**: the `Ciphersuites` line. FIPS lists `TLS_AES_256_GCM_SHA384:TLS_AES_128_GCM_SHA256:TLS_AES_128_CCM_SHA256`. Re-check: `grep '^Ciphersuites' /etc/crypto-policies/back-ends/opensslcnf.config`
- **AES-CBC in TLS 1.2**: `cipher@TLS` in each `.pol`; FUTURE and FIPS add `-CBC` to the `CipherString` line.
- **CBC ciphers in SSH**: the `Ciphers` line of `opensshserver.config`. Only LEGACY adds `aes256-cbc` and `aes128-cbc`. Re-check: `grep '^Ciphers' /etc/crypto-policies/back-ends/opensshserver.config`
- **ML-DSA signatures in TLS**: the `SignatureAlgorithms` line starts `?mldsa44:?mldsa65:?mldsa87` in all four. Re-check: `grep -o '^SignatureAlgorithms = [^:]*:[^:]*:[^:]*' /etc/crypto-policies/back-ends/opensslcnf.config`
- **Ed25519 signatures**: `EDDSA-ED25519` in each `sign` line; absent from FIPS.pol.
- **SHA-1 signatures**: no `*-SHA1` entry in any `sign` line. LEGACY.pol has `sign@DNSSec = RSA-SHA1+ ECDSA-SHA1+`. Re-check: `grep -n SHA1 /etc/crypto-policies/state/CURRENT.pol`
- **HMAC-SHA1**: the `mac` line of each `.pol`. In SSH it appears as `hmac-sha1` and `hmac-sha1-etm@openssh.com`.
- **Minimum RSA and DH size**: `min_rsa_size` and `min_dh_size` in each `.pol`; `RequiredRSASize` in the SSH files; `@SECLEVEL=2` (FUTURE `3`) in `CipherString`. Re-check: `grep -E '^min_' /etc/crypto-policies/state/CURRENT.pol`

</div>

</div>

<!-- ev: captures/be/{LEGACY,DEFAULT,FUTURE,FIPS}/{opensslcnf,opensshserver}.config and captures/pol/*.pol; m66cap f.sh (CURRENT.pol min_ lines per policy) | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Every cell comes from the policy sources and generated files of crypto-policies 20260811. These lists change with `crypto-policies` updates, usually at each minor release, and a running service keeps its old lists until it restarts. Volatility: medium.

    **Re-check:** `rpm -q crypto-policies; grep -E '^(Groups|Ciphersuites|TLS.MinProtocol|SignatureAlgorithms)' /etc/crypto-policies/back-ends/opensslcnf.config`

### Floors and counts

The policies differ less in their floors than people expect. Only FUTURE raises the RSA and Diffie-Hellman minimums, and nobody raises the elliptic-curve one.

<div class="barchart" data-scale="linear" data-max="4096" data-unit="bits" data-title="Smallest key each policy accepts, Rocky 10.3" markdown>

| Policy and key type | Bits | Kind |
|---|---:|---|
| LEGACY, RSA and DH | 2,048 | classic |
| DEFAULT, RSA and DH | 2,048 | classic |
| FIPS, RSA and DH | 2,048 | classic |
| FUTURE, RSA and DH | 3,072 | classic |
| All four, elliptic curves | 256 | classic |

</div>

*LEGACY, DEFAULT and FIPS share the same 2048-bit floor; FUTURE alone raises it to 3072. Every policy requires curves of at least 256 bits (`min_ec_size = 256` in `CURRENT.pol`).*

A second way to see the difference is to count what OpenSSL will offer. We asked Python's `ssl` module, which uses Rocky's OpenSSL and its policy, how many TLS cipher suites each policy leaves.

| Policy | Suites offered | TLS 1.3 suites | What the count tells you |
|---|---:|---|---|
| LEGACY | 61 | 4 | DEFAULT's 53 plus 8 RSA key-transport suites such as `AES256-GCM-SHA384` |
| DEFAULT | 53 | 4 | ECDHE, DHE and PSK suites for TLS 1.2, plus all four TLS 1.3 suites |
| FIPS | 21 | 3 | No ChaCha20, no CBC, no SHA-1 MACs |
| FUTURE | 9 | 2 | Two TLS 1.3 suites; the 7 TLS 1.2 PSK suites left in the list can never be used, because TLS 1.3 is the minimum |

<!-- ev: m66cap c.sh (python3 ssl.SSLContext(PROTOCOL_TLS_CLIENT).get_ciphers() under each policy, kea field counted) | observed | rockylinux/rockylinux:10.3 container, Python 3.12.16, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: suite counts per policy, through Python's ssl module"
    **Seen on:** the official Rocky 10.3 container image, Python 3.12 over OpenSSL 3.5.9, 2026-12-06. LEGACY's extra 8 suites all had key exchange `kx-rsa`. On a VM, `openssl ciphers -v PROFILE=SYSTEM | wc -l` reads the same OpenSSL list; we expect the same counts but could not run the `openssl` command in the image.

    **Check it yourself:** `python3 -c "import ssl; print(len(ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT).get_ciphers()))"`

## Post-quantum across the catalog

[[promise:agreement]] [[state:hybrid]] [[promise:authenticity]] [[state:pending]]

This is the part of the catalog that moved most in Rocky 10. The short version: post-quantum changes only the two public-key slots. Key exchange is done; signatures are allowed but not yet in use.

| Slot | What Rocky 10.3 does | Quantum status |
|---|---|---|
| Key exchange | Hybrids first in all four base policies, in TLS and SSH | [[state:hybrid]] |
| Signature | ML-DSA allowed in TLS lists (OpenSSL, GnuTLS, NSS); RPM and OpenPGP tools may verify composite ML-DSA and SLH-DSA; certificates and SSH keys still classical | [[state:pending]] |
| Bulk cipher | AES-256 and ChaCha20 already strong enough | [[promise:secrecy]] no change needed |
| MAC or AEAD | Symmetric, already strong enough | [[promise:integrity]] no change needed |
| Hash | SHA-256 and SHA-384 already strong enough | [[promise:integrity]] no change needed |

Module 67 explains why the bottom three are safe: a quantum computer only weakens symmetric crypto, it does not break it.

### How the Groups line becomes two key shares

The most important line for post-quantum TLS is OpenSSL's `Groups` line. It has its own tiny grammar.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m66-groups-line.svg"
</div>
<figcaption markdown>The `/` splits the line into two trays. The starred first entry of each tray sends a key share; the others are only named.</figcaption>
</figure>

Read it like this. `/` splits the list into two **tuples** (trays). `*` marks the entry that gets a **key share**: a ready-made public value sent in the very first message, so the server can answer at once. `?` means "skip this name if the library does not know it". Everything else is only listed, so a server can still choose it, at the cost of one extra round trip. So a Rocky client sends one hybrid share and one classical share in one ClientHello. A new server picks the hybrid; an old server picks X25519; nobody waits.

That design is why post-quantum by default did not break the internet. It does cost bytes. We captured real TLS 1.3 handshakes between Python's `ssl` client and server, both on Rocky's OpenSSL, once per policy:

<div class="barchart" data-scale="linear" data-unit="bytes" data-mark="1460|One TCP segment of payload (typical)" data-title="ClientHello size per policy, Rocky 10.3" markdown>

| Policy | Bytes | Kind |
|---|---:|---|
| DEFAULT:NO-PQ (X25519 share only) | 512 | classic |
| FUTURE (hybrid share only) | 1,405 | hybrid |
| DEFAULT (hybrid + X25519 shares) | 1,534 | hybrid |
| LEGACY (hybrid + X25519 shares) | 1,550 | hybrid |
| FIPS policy (P-256 hybrid + P-256 shares) | 1,564 | hybrid |

</div>

*Turning post-quantum off shrinks the ClientHello from 1,534 to 512 bytes. DEFAULT, LEGACY and FIPS send two key shares and no longer fit in one typical TCP segment of payload, which is exactly what trips some old middleboxes. FUTURE sends only the hybrid share, so its 1,405 bytes still fit.*

| Policy | Key shares the client sent (bytes) | Group the server chose | Server's share |
|---|---|---|---|
| DEFAULT | `X25519MLKEM768` (1,216) + `X25519` (32) | `X25519MLKEM768` | 1,120 bytes |
| DEFAULT:NO-PQ | `X25519` (32) | `X25519` | 32 bytes |
| FUTURE | `X25519MLKEM768` (1,216) | `X25519MLKEM768` | 1,120 bytes |
| FIPS policy | `SecP256r1MLKEM768` (1,249) + `secp256r1` (65) | `SecP256r1MLKEM768` | 1,153 bytes |
| LEGACY | `X25519MLKEM768` (1,216) + `X25519` (32) | `X25519MLKEM768` | 1,120 bytes |

The sizes add up: 1,216 is the 1,184-byte ML-KEM-768 public key plus the 32-byte X25519 value, and 1,120 is the 1,088-byte ML-KEM ciphertext plus 32. LEGACY's ClientHello is 16 bytes bigger than DEFAULT's because it also lists the RSA key-transport suites. Every run negotiated TLS 1.3 with `TLS_AES_256_GCM_SHA384`.

<!-- ev: captures/tls/handshakes.txt via captures/tls/hs.py (Python ssl._msg_callback, key_share and supported_groups parsed from the raw ClientHello and ServerHello) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, localhost, P-256 certificate, 2026-12-06 -->
!!! evidence "Observed: real handshakes, one per policy"
    **Seen on:** the official Rocky 10.3 container image, localhost, a P-256 test certificate, the client's default context, 2026-12-06. The FIPS row was captured with the FIPS policy set, not in FIPS mode. In real FIPS mode (observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07), `openssl s_client` with no options also negotiated `SecP256r1MLKEM768`. Sizes are the handshake message bodies, not whole TCP packets.

    **Check it yourself:** on a VM, `openssl s_client -connect localhost:4433 </dev/null 2>/dev/null | grep 'Negotiated TLS1.3 group'` against a local `openssl s_server`, once per policy. The group name should match the "chose" column.

### Where the hybrids reach, and where they do not

The policy is one rulebook, but not every library has a post-quantum translation yet. We searched every generated file on Rocky 10.3 for ML-KEM.

| Back-end file | Library or tool | ML-KEM in the DEFAULT file? |
|---|---|---|
| `opensslcnf.config` | OpenSSL (most TLS on Rocky) | Yes: three hybrids |
| `gnutls.config` | GnuTLS (for example Cockpit) | Yes: three hybrids |
| `nss.config` | NSS (for example Firefox) | Yes: three hybrids |
| `openssh.config`, `opensshserver.config` | OpenSSH client and server | Yes: three hybrids |
| `libssh.config` | libssh | Yes: three hybrids |
| `sequoia.config`, `rpm-sequoia.config` | OpenPGP tools and RPM | Yes: `mlkem768-x25519` and `mlkem1024-x448` |
| `libreswan.config` | IPsec (IKEv2) | No, not even with `TEST-PQ` |
| `java.config` | Java | No group entries at all |
| `krb5.config` | Kerberos | No: symmetric enctypes only |
| `bind.config` | DNSSEC in BIND | No: signatures only |

The IPsec row matters for VPNs. The policy does not generate ML-KEM for Libreswan on 10.3, so IKEv2 key exchange stays classical unless you configure it by hand; module 68 covers that opt-in. Java reads its own defaults for groups, which is outside the policy fence from module 63.

<div class="quiz" data-title="Myth check" data-answer="3" markdown>

"Post-quantum on Rocky means the TLS key exchange is pure ML-KEM now." True?

- True: ML-KEM replaced X25519 everywhere in 10.1
- True, but only on FUTURE
- False: the enabled groups are hybrids; pure ML-KEM groups exist only in the experimental `TEST-PQ` subpolicy

Right. Every base policy, FUTURE included, uses hybrids such as `X25519MLKEM768`, so the connection is at least as strong as the classical half. Pure `MLKEM768` appears only with `TEST-PQ`, which prints "experimental and might go away" warnings when you set it.

</div>

### The post-quantum switches

Two subpolicies exist for post-quantum, and one combination is a trap. Two other modules, `OSPP` and `ECDHE-ONLY`, also remove hybrids as a side effect (see the subpolicy section).

- **`NO-PQ`** removes every ML-KEM group, every ML-DSA and SLH-DSA signature, and the `KEM-ECDH` key exchange. Use it on a client that must talk to a device that chokes on the larger ClientHello. Its whole file is three rule lines.
- **`TEST-PQ`** adds experimental algorithms (pure ML-KEM, more hybrids, composite ML-DSA signatures). Its own header says "Not for production use. May disappear with the next update." Setting it printed twenty warnings on 10.3, one per experimental value, such as ``ExperimentalValueWarning: `group` value `MLKEM1024` is experimental and might go away in the future``.

- **`FUTURE:NO-PQ`** is the trap. FUTURE allows only hybrids; NO-PQ removes them. The result has no key exchange left. `update-crypto-policies` accepted it without a single warning and exited 0. The OpenSSL file then reads `Groups = ` with nothing after it, and both SSH files lose their `KexAlgorithms` line. Never set it.

<!-- ev: m66cap b.sh (update-crypto-policies --set FUTURE:NO-PQ rc=0, no warning; --set DEFAULT:TEST-PQ warnings); captures/be/FUTURE_NO-PQ/opensslcnf.config "Groups = " | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: FUTURE:NO-PQ is accepted silently and leaves no groups"
    **Seen on:** the official Rocky 10.3 container image, 2026-12-06. `--set FUTURE:NO-PQ` printed only the usual "Setting system policy" note and returned 0. We did not test what a service does with an empty group list; module 68 covers that.

    **Check it yourself:** on a throwaway VM only, `sudo update-crypto-policies --set FUTURE:NO-PQ; grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config; sudo update-crypto-policies --set DEFAULT`

### What changed in each Rocky 10 release

This catalog was captured on 10.3. Check which release and rulebook you have with `cat /etc/rocky-release` and `rpm -q crypto-policies`.

| Release | What changed in the catalog |
|---|---|
| 10.0 | Classical groups and signatures in every policy. Post-quantum only as a preview: a separate `crypto-policies-pq-preview` package that carried `TEST-PQ`. DSA already gone. |
| 10.1 | OpenSSL 3.5 brings native ML-KEM and ML-DSA. LEGACY, DEFAULT and FUTURE put the ML-KEM hybrids first and allow pure ML-DSA signatures. `TEST-PQ` moves into the main package. FIPS gets hybrids for TLS only. OpenSSL sends one post-quantum and one classical key share. `NO-PQ` appears. `AD-SUPPORT-LEGACY` returns. RPM's OpenPGP back-end allows composite ML-DSA. |
| 10.2 | FUTURE keeps only the hybrid groups, so it becomes TLS 1.3 only and drops other key exchange. SSH gains the two NIST-curve hybrids, and FIPS allows them for SSH. libssh gets the hybrids. |
| 10.3 | Every OpenSSL group and signature entry carries `?`. `NO-HMAC-SHA1` is new. A short-lived `NO-SHA1` module was dropped before release. SLH-DSA is allowed for the OpenPGP back-ends. |

<!-- ev: captures/cp-changelog.txt (the crypto-policies rpm changelog in the 10.3 image): 20250424 "LEGACY/DEFAULT/FUTURE: enable hybrid ML-KEM and pure ML-DSA", "NO-PQ: introduce"; 20250602 "FIPS: enable hybrid ML-KEM (TLS only) and pure ML-DSA", "AD-SUPPORT-LEGACY: resurrect"; 20250714 "openssl: send one PQ and one classic key_share"; 20250905 "rpm-sequoia: enable MLDSA65-ED25519 and MLDSA87-ED448"; 20251126/20251127 FUTURE changes; 20260216 FIPS NIST hybrids for openssh, libssh; 20260525 "prefix every group and sigalg with a ?"; 20260708 "NO-SHA1: drop", "NO-HMAC-SHA1: introduce"; 20260731 "sequoia: add support for SLH-DSA"; mapped to minors by date | inference | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: release boundaries come from package changelog dates"
    **Seen on:** the `crypto-policies` changelog inside the Rocky 10.3 image, 2026-12-06. The entries are real, for example "FUTURE: disable non-PQ groups, keep ML-KEM only", "NO-SHA1: drop this subpolicy since it's not doing much" and "NO-HMAC-SHA1: introduce a new subpolicy". Which minor release first shipped each one is our reading of the dates. The 10.3 row is what we observed; we did not capture 10.0, 10.1 or 10.2 systems.

    **Check it yourself:** `rpm -q --changelog crypto-policies | grep -E '^\*|PQ|ML-|FUTURE|SHA1' | head -30`

Because Rocky 10 updates in place, a 10.1 server that runs `dnf update` gets the 10.3 rulebook. Its running services keep the old lists until they restart.

!!! version "Rocky 10.2 vs 10.3: the same policies, two small spelling changes"
    If you compare a 10.2 and a 10.3 host, the policies mean the same thing for TLS and SSH, but two details differ. On 10.3 every OpenSSL group and signature carries `?` (skip if unknown); on 10.2, by our reading of the upstream branch, the classical groups in the second tuple had no `?`. And `DEFAULT:NO-HMAC-SHA1` exists only on 10.3. On 10.2, use the scoped `.pmod` from Lab 5 instead. We did not capture a 10.2 system: run `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` on yours.

## The retirement graveyard

[[promise:secrecy]] [[promise:integrity]] [[promise:authenticity]]

Every name that is missing from Rocky 10's lists was removed for a reason. Knowing the reason tells you whether turning it back on is a small risk or a big one.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m66-graveyard.svg"
</div>
<figcaption markdown>Seven retired for being broken or too weak, one retired for lack of use.</figcaption>
</figure>

Seven headstones carry a crack: RC4, 3DES, CBC in TLS, RSA key transport, SHA-1 signatures, small Diffie-Hellman groups and DSA all have practical attacks or are too weak. Camellia has a dashed outline: nobody broke it, but it was too rarely used to be worth the extra code.

??? question "Why each one was retired, one line each"
    | Retired | Slot | Why |
    |---|---|---|
    | RC4 | Cipher | Biased keystream; prohibited in TLS by RFC 7465 (2015) |
    | 3DES | Cipher | 64-bit block; the Sweet32 attack (2016) recovers data from long sessions |
    | CBC in TLS | Cipher | MAC-then-encrypt padding oracles: BEAST, Lucky13, POODLE |
    | CBC in SSH | Cipher | Plaintext recovery attacks; DEFAULT.pol cites OpenSSH dropping it from its defaults years ago |
    | RSA key transport | Key exchange | No forward secrecy, and its padding keeps producing oracle attacks (Bleichenbacher 1998, ROBOT 2017); TLS 1.3 removed it |
    | SHA-1 signatures | Signature | Real collisions: SHAttered (2017) and a chosen-prefix collision (2020) |
    | Small DH groups | Key exchange | Logjam (2015) broke 512-bit groups and showed 1024-bit groups are within reach of a well-funded attacker; the floor is now 2048 |
    | DSA | Signature | Limited to 1024-bit keys in SSH; removed from every Rocky 10 policy, and from upstream OpenSSH 10.0 |
    | TLS 1.0 and 1.1 | Protocol | Deprecated by RFC 8996 (2021) |
    | Camellia, ARIA, SEED | Cipher | Not broken; rarely used, so disabled to shrink the attack surface |

    The DEFAULT `CipherString` line shows several of these as explicit removals: `-3DES:!DES:!RC4:!RC2:!IDEA:-SEED:!eNULL:!aNULL:!MD5:-SHA384:-CAMELLIA:-ARIA:-AESCCM8`. A `!` removes a name for good; a `-` removes it but lets a later entry add it back.

<div class="quiz" data-title="Allowed or not?" data-answer="2" markdown>

A host runs LEGACY. Its `CURRENT.pol` has `SHA1` in the `hash` line, but no `SHA1` entry in the `sign` line except `sign@DNSSec`. A TLS server presents a certificate chain signed with SHA-1. Does the TLS client accept it?

- Yes: SHA-1 is in the hash list, so LEGACY allows it everywhere
- No: SHA-1 signatures are off for TLS in every Rocky 10 policy; LEGACY allows them only for DNSSEC
- Only if the certificate uses a 1024-bit key

Right. A hash being allowed is not the same as a signature using that hash being allowed. TLS reads the signature slot (`SignatureAlgorithms`, which has no SHA-1 entry) and security level 2 refuses SHA-1 signatures too.

</div>

### Where the bones are still buried

Some retired names survive in narrow corners, on purpose. Knowing them stops you from "fixing" something that is not broken.

- **HMAC-SHA1** is allowed in LEGACY and DEFAULT. A collision in SHA-1 does not help anyone forge an HMAC tag without the key, so the attack that killed SHA-1 signatures does not apply. The DEFAULT policy says so in its header: "SHA1 is allowed in HMAC where collision resistance does not matter." Scanners flag it anyway, which is why `NO-HMAC-SHA1` exists.
- **3DES and RC2** survive in DEFAULT only for old file formats, never for TLS or SSH. Both may be used to *import* old PKCS#12 key bundles (`cipher@pkcs12-import = 3DES-CBC+ RC2-CBC+`). 3DES is also on DEFAULT's S/MIME list (`cipher@smime`), for mail to old clients; RC2 only for reading old S/MIME mail.
- **SHA-1 signatures** are allowed in LEGACY only for DNSSEC validation (`sign@DNSSec = RSA-SHA1+ ECDSA-SHA1+`), because some DNS zones are still signed that way.
- **RC4 and MD5** come back for Kerberos only with `AD-SUPPORT-LEGACY`, for Active Directory domains that were never migrated to AES.

??? question "LEGACY sets a SHA-1 switch in OpenSSL, so why does TLS still refuse SHA-1?"
    LEGACY's OpenSSL file ends with an extra section that DEFAULT does not have:

    ```ini
    [evp_properties]
    rh-allow-sha1-signatures = yes
    ```

    This is a Rocky OpenSSL build switch. It is set because SHA-1 is in LEGACY's general `hash` list, and it lets OpenSSL's low-level signature code accept SHA-1. But TLS asks for more: SHA-1 is not in LEGACY's `SignatureAlgorithms` line, and security level 2 (`@SECLEVEL=2`) refuses SHA-1 signatures in TLS. So the outcome is: LEGACY does not bring back SHA-1 certificates in TLS. The switch matters only to programs that verify signatures directly through OpenSSL's API.

## Kerberos enctypes per policy

[[promise:secrecy]] [[promise:integrity]] [[state:classical]]

Kerberos (module 26) has its own short list. Its names are **enctypes**: a cipher and an integrity check in one name, such as `aes256-cts-hmac-sha384-192`. Kerberos tickets use only symmetric keys, so post-quantum does not change this list. The Active Directory subpolicies are the reason it changes at all.

<div class="matrix" data-pick data-title="Kerberos permitted_enctypes, Rocky 10.3" markdown>

| Enctype | LEGACY | DEFAULT | FUTURE | FIPS |
|---|---|---|---|---|
| `aes256-cts-hmac-sha384-192` | Preferred | Preferred | Preferred, the only one | Preferred |
| `aes128-cts-hmac-sha256-128` | Allowed | Allowed | Opt-in, with AD-SUPPORT-LEGACY | Allowed |
| `aes256-cts-hmac-sha1-96` | Allowed | Allowed | Opt-in, with AD-SUPPORT | Opt-in, with AD-SUPPORT |
| `aes128-cts-hmac-sha1-96` | Allowed | Allowed | Opt-in, with AD-SUPPORT-LEGACY | Opt-in, with AD-SUPPORT |
| `arcfour-hmac-md5` | Opt-in, with AD-SUPPORT-LEGACY | Opt-in, with AD-SUPPORT-LEGACY | Opt-in, with AD-SUPPORT-LEGACY | Opt-in, with AD-SUPPORT-LEGACY |

<div class="matrix__src" markdown>

- **aes256-cts-hmac-sha384-192**: the `permitted_enctypes` line of `krb5.config`, first entry under every policy. Re-check: `cat /etc/crypto-policies/back-ends/krb5.config`
- **aes128-cts-hmac-sha256-128**: the same line. FUTURE drops every AES-128 type; `FUTURE:AD-SUPPORT-LEGACY` brings this one back along with the SHA-1 types and RC4.
- **aes256-cts-hmac-sha1-96**: the same line. `FUTURE:AD-SUPPORT` and `FIPS:AD-SUPPORT` add it. The FIPS column was captured with the FIPS policy set, not in FIPS mode.
- **aes128-cts-hmac-sha1-96**: `FIPS:AD-SUPPORT` adds it too, because FIPS already allows AES-128 for Kerberos. `FUTURE:AD-SUPPORT` does not; only `FUTURE:AD-SUPPORT-LEGACY` does.
- **arcfour-hmac-md5**: RC4 with MD5. Added by `AD-SUPPORT-LEGACY` on every base policy we tried, FIPS included. A host really booted with `fips=1` should still be unable to use RC4; we did not test that.

</div>

</div>

<!-- ev: m66cap b.sh and h.sh (krb5.config under DEFAULT, DEFAULT:AD-SUPPORT, DEFAULT:AD-SUPPORT-LEGACY, LEGACY, LEGACY:AD-SUPPORT, LEGACY:AD-SUPPORT-LEGACY, FUTURE, FUTURE:AD-SUPPORT, FUTURE:AD-SUPPORT-LEGACY, FIPS, FIPS:AD-SUPPORT, FIPS:AD-SUPPORT-LEGACY) | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Captured from `krb5.config` under twelve policy combinations. FUTURE also writes `pkinit_dh_min_bits=4096`. These lists change rarely, but the AD subpolicies have changed meaning before. Volatility: low.

    **Re-check:** `cat /etc/crypto-policies/back-ends/krb5.config`

`DEFAULT:AD-SUPPORT` changes nothing on DEFAULT, because DEFAULT already allows both SHA-1 enctypes. It matters only on FIPS and FUTURE, and after `NO-HMAC-SHA1`, which strips those two enctypes from DEFAULT as well (see the subpolicy section). Do not copy AD advice from other distributions: their subpolicies with the same names may add different things.

## Subpolicies: the small switches

[[fence:in]]

A **subpolicy** is a `.pmod` file that edits a base policy. You add it after a colon: `DEFAULT:NO-PQ`, or several at once, `FIPS:AD-SUPPORT:NO-ENFORCE-EMS`. Rocky 10.3 ships eight, in `/usr/share/crypto-policies/policies/modules/` (Lab 1 lists them). The base policies sit one level up: DEFAULT, EMPTY, FIPS, FUTURE and LEGACY.

| Subpolicy | What its file does | When to use it |
|---|---|---|
| `NO-PQ` | `group = -*MLKEM*`, removes ML-DSA and SLH-DSA and `KEM-ECDH` | A peer breaks on hybrid key exchange; time-limited |
| `TEST-PQ` | Adds experimental pure and hybrid ML-KEM groups and composite signatures | Lab experiments only |
| `NO-HMAC-SHA1` | `mac = -HMAC-SHA1`, in every library, Kerberos and IPsec included | A scanner or audit demands it (Rocky 10.3); add `:AD-SUPPORT` after it on AD hosts |
| `AD-SUPPORT` | Adds AES with HMAC-SHA1 for Kerberos | AD domains, on FIPS or FUTURE |
| `AD-SUPPORT-LEGACY` | Adds AES-SHA1, RC4 and MD5 for Kerberos | Unmigrated AD, until accounts are rekeyed |
| `ECDHE-ONLY` | `key_exchange = ECDHE ECDHE-PSK`; removes FFDHE groups, and SSH loses its ML-KEM hybrids | Rarely; an example module |
| `NO-ENFORCE-EMS` | Relaxes FIPS's Extended Master Secret rule for TLS 1.2 | Old TLS 1.2 peers on a FIPS host; its file warns it "violates FIPS requirements" |
| `OSPP` | A strict Common Criteria profile on top of FIPS; removes the hybrids and AES-128 and raises floors to 3072 | Only when an OSPP audit requires it |

Three sharp edges. First, two modules remove post-quantum key exchange. `FIPS:OSPP` is classical in TLS and SSH. `DEFAULT:ECDHE-ONLY` keeps the TLS hybrids but leaves SSH with classical `curve25519` and `ecdh-sha2` kex only, because SSH reads the `key_exchange` line. Second, order matters: `DEFAULT:NO-HMAC-SHA1` also removes the two `-sha1-96` Kerberos enctypes that Active Directory needs. `DEFAULT:NO-HMAC-SHA1:AD-SUPPORT` puts them back; `DEFAULT:AD-SUPPORT:NO-HMAC-SHA1` does not, because the module listed last wins. Third, a module name that does not exist is refused with a clear message, which is how you find out that `NO-SHA1` is not on Rocky 10.3:

```console
$ sudo update-crypto-policies --set DEFAULT:NO-SHA1
Unknown policy `NO-SHA1`: file `NO-SHA1.pmod` not found in (., policies/modules, /etc/crypto-policies/policies/modules, /usr/share/crypto-policies/policies/modules)
```

The policy stayed as it was, and the command exited 1. Your own modules go in `/etc/crypto-policies/policies/modules/`, which the search path above includes. Module 33 has the full grammar.

<!-- ev: m66cap a.sh (ls of policies and modules) and b.sh (--set DEFAULT:NO-SHA1 rc=1, message; --show unchanged) | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: eight shipped subpolicies, and no NO-SHA1"
    **Seen on:** the official Rocky 10.3 container image, 2026-12-06. The package changelog explains the gap: "NO-SHA1: drop this subpolicy since it's not doing much", in the same release that introduced `NO-HMAC-SHA1`.

    **Check it yourself:** `ls /usr/share/crypto-policies/policies/modules/`

<!-- ev: m66rev hmac.sh and ecdhe.sh (krb5.config and MACs under DEFAULT:NO-HMAC-SHA1, DEFAULT:NO-HMAC-SHA1:AD-SUPPORT, DEFAULT:AD-SUPPORT:NO-HMAC-SHA1; Groups and KexAlgorithms under DEFAULT:ECDHE-ONLY and FIPS:OSPP) | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: module order and two quiet post-quantum losses"
    **Seen on:** the official Rocky 10.3 container image, 2026-12-06. Under `DEFAULT:NO-HMAC-SHA1` and `DEFAULT:AD-SUPPORT:NO-HMAC-SHA1`, `krb5.config` listed only `aes256-cts-hmac-sha384-192 aes128-cts-hmac-sha256-128`. Under `DEFAULT:NO-HMAC-SHA1:AD-SUPPORT` it listed all four AES enctypes, and SSH still had no `hmac-sha1`. Under `DEFAULT:ECDHE-ONLY` the OpenSSL `Groups` line kept the hybrid tuple, but `KexAlgorithms` started at `curve25519-sha256`. Under `FIPS:OSPP`, `Groups` started at `secp521r1`.

    **Check it yourself:** on a throwaway VM, `sudo update-crypto-policies --set DEFAULT:NO-HMAC-SHA1; cat /etc/crypto-policies/back-ends/krb5.config`, then repeat with `DEFAULT:NO-HMAC-SHA1:AD-SUPPORT`, and finish with `sudo update-crypto-policies --set DEFAULT`.

<div class="quiz" data-title="Myth check" data-answer="1" markdown>

"FIPS is the most secure policy, so set it everywhere." What is wrong with that?

- FIPS means "approved", not "strongest": it removes ChaCha20 and Ed25519, keeps 2048-bit floors, and setting it is not FIPS compliance
- Nothing: FIPS is strictly stronger than FUTURE
- FIPS turns off post-quantum key exchange

Right. FUTURE has higher floors than FIPS. FIPS keeps hybrids (it prefers `SecP256r1MLKEM768`). And `--set FIPS` itself prints a warning on Rocky 10.3: "Using 'update-crypto-policies --set FIPS' is not sufficient for FIPS compliance. The kernel must be started with `fips=1` for FIPS compliance."

</div>

## Trust the files, not the prose

[[fence:in]]

The policy files carry comments that describe them, and the man pages describe them again. Both drift. The rules are what count.

!!! pitfall "The man page lies a little"
    Compare the header comment of FUTURE.pol with the rule a few lines below it, and with the file OpenSSL actually reads. All three were captured on Rocky 10.3.

    ```text title="FUTURE.pol, five lines of the header comment"
    # Curves: ML-KEM hybrids only
    # Key exchange: *KEM-ECDH* only
    # DH params size: >= 3072
    # RSA params size: >= 3072
    # TLS protocols: TLS >= 1.2, DTLS >= 1.2
    ```

    ```text title="FUTURE.pol rule, then opensslcnf.config under FUTURE"
    protocol@TLS = TLS1.3

    TLS.MinProtocol = TLSv1.3
    TLS.MaxProtocol = TLSv1.3
    # Disable all DTLS
    DTLS.MinProtocol = DTLSv1.2
    DTLS.MaxProtocol = DTLSv1.1
    ```

    The first block still promises TLS 1.2 and DTLS 1.2. The second block, the rule and the generated file, allows TLS 1.3 only and no DTLS: a minimum of 1.2 with a maximum of 1.1 is an impossible range.

The comment was written before FUTURE became TLS 1.3 only, and nobody updated it. The rule and the generated file are what libraries obey. LEGACY.pol has the same kind of drift: its header says "Signature algorithms: with SHA-1 hash or better", yet its `sign` list has no SHA-1 entry at all.

The `crypto-policies(7)` man page has larger drift of the same kind. Our research found its 10.3-era text describing DEFAULT's curves as "ML-KEM hybrids only" and FUTURE's as "all prime >= 255 bits", the reverse of the real files. We could not open the man page in the container image, so treat that as our reading of the source; the habit is the same either way. When prose and rules disagree, `CURRENT.pol` and the back-end files win.

<!-- ev: captures/pol/FUTURE.pol and LEGACY.pol header comments vs rules; captures/be/FUTURE/opensslcnf.config; man page text from the research dossier (upstream crypto-policies tree at the 10.3 commit), not opened on the image | inference | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: the policy headers and the man page lag the rules"
    **Seen on:** FUTURE.pol, LEGACY.pol and the generated FUTURE files in the official Rocky 10.3 container image, 2026-12-06. The man page claims come from our reading of the upstream source tree at the commit Rocky 10.3 ships; the image has no man pages installed.

    **Check it yourself:** `head -20 /usr/share/crypto-policies/policies/FUTURE.pol; grep -E '^TLS' /etc/crypto-policies/back-ends/opensslcnf.config` after `sudo update-crypto-policies --set FUTURE` on a throwaway VM. Then `man 7 crypto-policies` and compare.

!!! version "Rocky 9 vs 10: the catalog you remember may be Rocky 9's"
    Most catalog myths come from Rocky 9, where several things were looser. On Rocky 9, DEFAULT still allowed RSA key transport in TLS, LEGACY allowed TLS 1.0, TLS 1.1 and SHA-1 signatures, and a `SHA1` subpolicy existed to bring SHA-1 signatures back. Rocky 9 does not turn hybrid key exchange on by default. Key-size floors differ too. This box is our reading; we did not capture a Rocky 9 system. Compare on yours with `grep -E '^(min_|protocol|sign@)' /usr/share/crypto-policies/policies/LEGACY.pol`.

## Worked stories

### A client cannot connect after the server was set to FUTURE

[[promise:agreement]] [[state:hybrid]]

**Symptom.** An admin set a web server to FUTURE "for post-quantum safety". An older client on another host, one that offers no ML-KEM group, now fails every connection. Rocky's own clients still connect fine.

**Evidence.** First, what is in force on the server:

```console
$ update-crypto-policies --show
FUTURE
$ grep -E '^(TLS.MinProtocol|Groups)' /etc/crypto-policies/back-ends/opensslcnf.config
TLS.MinProtocol = TLSv1.3
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024
```

We reproduced the failure with Python's `ssl` module on both ends. The server ran under FUTURE. The client used a copy of the `DEFAULT:NO-PQ` file, so it offered only classical groups. These are the two error lines:

```text
server: SSLError(1, '[SSL: NO_SUITABLE_KEY_SHARE] no suitable key share (_ssl.c:999)')
client: SSLError(1, '[SSL: SSLV3_ALERT_HANDSHAKE_FAILURE] ssl/tls alert handshake failure (_ssl.c:999)')
```

A client that speaks only TLS 1.2 fails earlier, with a different pair:

```text
server: SSLError(1, '[SSL: UNSUPPORTED_PROTOCOL] unsupported protocol (_ssl.c:999)')
client: SSLError(1, '[SSL: TLSV1_ALERT_PROTOCOL_VERSION] tlsv1 alert protocol version (_ssl.c:999)')
```

**Reasoning.** The key-exchange slot has no common answer. FUTURE offers only hybrids; the client offers only classical groups. The client only sees a generic "handshake failure" alert, which is why the server-side message matters.

**Fix.** Put that server back on DEFAULT, which still prefers the hybrid but keeps a classical fallback. If you need FUTURE's rules for one service only, give that service its own TLS settings instead of changing the whole machine.

**Check.** With the server on DEFAULT, the same classical client connected over TLS 1.3, and the TLS 1.2-only client connected with `ECDHE-ECDSA-AES256-GCM-SHA384`. A Rocky client still gets the hybrid: `openssl s_client -connect HOST:443 </dev/null 2>/dev/null | grep 'Negotiated TLS1.3 group'` should name `X25519MLKEM768`.

<!-- ev: m66cap d.sh and e.sh (srv.py under FUTURE; cli.py with OPENSSL_CONF pointing at a copy of the DEFAULT:NO-PQ opensslcnf back-end; tls12 = maximum_version TLSv1_2; then the server on DEFAULT) | observed | rockylinux/rockylinux:10.3 container, Python 3.12 over OpenSSL 3.5.9, localhost, 2026-12-06 -->
!!! evidence "Observed: FUTURE refuses a classical-only client and a TLS 1.2-only client"
    **Seen on:** the official Rocky 10.3 container image, both ends on localhost, 2026-12-06. The "older client" is simulated: Rocky's own OpenSSL with a classical-only group list. A real Java or appliance client will print its own words, but the cause is the same.

    **Check it yourself:** on a VM set to FUTURE, `openssl s_client -connect localhost:443 -groups X25519 </dev/null` should fail, and the same command with `-groups X25519MLKEM768` should succeed.

### Kerberos fails on an AD-joined FIPS host

[[promise:integrity]] [[state:classical]]

**Symptom.** A new host installed in FIPS mode joins Active Directory (a scenario; we did not test `kinit` in FIPS mode). `kinit` fails with an error such as "KDC has no support for encryption type".

**Evidence.**

```console
$ update-crypto-policies --show
FIPS
$ cat /etc/crypto-policies/back-ends/krb5.config
[libdefaults]
permitted_enctypes = aes256-cts-hmac-sha384-192 aes128-cts-hmac-sha256-128
```

We captured both outputs on Rocky 10.3 with the FIPS policy set, not in FIPS mode.

**Reasoning.** The FIPS policy allows only the two SHA-2 enctypes. Active Directory's strongest enctype is `aes256-cts-hmac-sha1-96`, so the two sides have no common answer in this slot.

**Fix.** `sudo update-crypto-policies --set FIPS:AD-SUPPORT`, then reboot so every service reads it. It adds the two AES enctypes with HMAC-SHA1. We captured the result with the FIPS policy set: `permitted_enctypes = aes256-cts-hmac-sha384-192 aes128-cts-hmac-sha256-128 aes256-cts-hmac-sha1-96 aes128-cts-hmac-sha1-96`.

**Check.** `kinit user@AD.EXAMPLE.COM` succeeds and `klist -e` shows `aes256-cts-hmac-sha1-96` on the ticket. The policy file output above was captured on Rocky 10.3; the `kinit` and `klist` steps need a real AD domain, so we did not run them.

### The scanner flags hmac-sha1 on a 10.3 box

[[promise:integrity]]

**Symptom.** A compliance scan of an SSH server reports "weak MAC: hmac-sha1".

**Evidence.** `grep ^MACs /etc/crypto-policies/back-ends/opensshserver.config` shows `hmac-sha1-etm@openssh.com` and `hmac-sha1` in the DEFAULT list (see the hook).

**Reasoning.** HMAC-SHA1 is not broken: HMAC does not depend on the collision resistance that SHA-1 lost. But "it is fine" costs more meetings than removing it, and nothing modern needs it.

**Fix.** On Rocky 10.3, `sudo update-crypto-policies --set DEFAULT:NO-HMAC-SHA1`, then `sudo systemctl restart sshd`. Know the blast radius: this module removes HMAC-SHA1 from every library. That includes TLS, IPsec and the two Kerberos enctypes that Active Directory needs. On an AD-joined host use `DEFAULT:NO-HMAC-SHA1:AD-SUPPORT`, in that order. To touch only SSH, use the scoped module from Lab 5.

**Check.** `sudo sshd -T | grep ^macs` lists no `sha1`. We captured the policy side on 10.3: the `MACs` line loses exactly its two `sha1` entries, GnuTLS and NSS lose HMAC-SHA1 too, and `krb5.config` keeps only the two SHA-2 enctypes.

??? question "Diagnose it: your turn"
    A Rocky 10.3 host runs `DEFAULT:NO-PQ`. The ticket that justified it is a year old and says "old load balancer drops large ClientHellos". `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` starts with `*?X25519:`. What do you check, and what do you do?

    ??? success "Answer"
        The Groups line proves the host is classical-only: there is no hybrid tuple. Check whether the load balancer still exists and has been upgraded. If so, test one client with `sudo update-crypto-policies --set DEFAULT` and a restart, then look for `Negotiated TLS1.3 group: X25519MLKEM768` through the balancer. If it works, roll DEFAULT out and close the ticket. Every day on `NO-PQ` is traffic that a future quantum computer could decrypt (module 67).

## Should I change the policy?

Most policy changes are made for the wrong reason. Walk the tree before you type `--set`.

<div class="decision" markdown>

<div class="node" data-id="start" markdown>

**Why do you want to change the policy?**

<button data-goto="peer">A peer fails to connect</button> <button data-goto="scan">A scanner or audit report</button> <button data-goto="comp">A compliance rule (FIPS, OSPP)</button> <button data-goto="more">"More security" in general</button>

</div>

<div class="node" data-id="peer" markdown>

**Is the failing peer using Kerberos with Active Directory?**

<button data-goto="ad">Yes</button> <button data-goto="tls">No, it is TLS or SSH</button>

</div>

<div class="node" data-id="ad" markdown>

**Kerberos with AD.** If the domain still issues RC4 tickets, use `DEFAULT:AD-SUPPORT-LEGACY` until the accounts are rekeyed, and record an end date. If the host is FIPS or FUTURE, add `:AD-SUPPORT`. On plain DEFAULT you need neither: check `klist -e` first.

</div>

<div class="node" data-id="tls" markdown>

**Does the peer offer any hybrid group or kex, and TLS 1.2 or newer?** Prove it with the funnel's "used" command, not a guess.

<button data-goto="nopq">It fails only since hybrids came in</button> <button data-goto="old">It needs something older (TLS 1.0, ssh-rsa, 1024-bit)</button>

</div>

<div class="node" data-id="nopq" markdown>

**Large-ClientHello trouble.** Set `DEFAULT:NO-PQ` on the clients that reach that peer, not fleet-wide, with a ticket and a date to remove it. Ask the peer's owner to upgrade. Never combine `NO-PQ` with FUTURE.

</div>

<div class="node" data-id="old" markdown>

**The peer needs something Rocky 10 removed everywhere.** LEGACY will not help: it still requires TLS 1.2, 2048-bit keys and no SHA-1 signatures. Upgrade or isolate the peer, or put a proxy in front of it. Do not hand-edit back-end files.

</div>

<div class="node" data-id="scan" markdown>

**Scanner reports.** For `hmac-sha1`, use `DEFAULT:NO-HMAC-SHA1` on 10.3 (add `:AD-SUPPORT` after it on AD-joined hosts), or a scoped `.pmod` on 10.2. For "no post-quantum key exchange", check whether the scanned service has restarted since the update and whether it uses the policy at all (module 63's fence). Everything else on DEFAULT is a finding to explain, not a policy to change.

</div>

<div class="node" data-id="comp" markdown>

**Compliance.** FIPS means a `fips=1` installation, not `--set FIPS`. OSPP is `FIPS:OSPP`, which removes post-quantum key exchange, so write that trade-off down. Neither is "more secure" in general.

</div>

<div class="node" data-id="more" markdown>

**Stay on DEFAULT.** It already prefers hybrid key exchange, uses AEAD ciphers, and refuses RSA key transport and SHA-1 signatures. FUTURE breaks many peers (TLS 1.3 and hybrids only), and its gain is mostly the 3072-bit floor. If you want FUTURE, test every peer on a throwaway host first (Lab 2).

</div>

</div>

## Labs

!!! lab "Lab 1: Read the rulebook"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: every step was captured there; not run on a VM
    - **Promise** [[promise:agreement]]

    **Goal:** Read the policy in force, and record which subpolicies your minor release ships.

    1. Name the policy and read the expanded rules:

        ```bash
        update-crypto-policies --show  # (1)!
        less /etc/crypto-policies/state/CURRENT.pol  # (2)!
        ```

        1. On a fresh 10.3 system this prints `DEFAULT`.
        2. Find the `group`, `sign`, `cipher` and `mac` lines. Then scroll to the scoped lines below "Scope-specific properties".

    2. List what your release ships:

        ```bash
        ls /usr/share/crypto-policies/policies/ /usr/share/crypto-policies/policies/modules/
        ```

        Write down whether `NO-HMAC-SHA1.pmod` is there (10.3) or not (10.2 and earlier).

    3. Read the TLS and SSH translations:

        ```bash
        grep -E '^(Groups|Ciphersuites|TLS.MinProtocol|SignatureAlgorithms)' /etc/crypto-policies/back-ends/opensslcnf.config  # (1)!
        grep -E '^(Ciphers|MACs|KexAlgorithms)' /etc/crypto-policies/back-ends/opensshserver.config  # (2)!
        ```

        1. Find the `/` in `Groups` and the two `*` entries. `SignatureAlgorithms` should start with `?mldsa44`.
        2. `KexAlgorithms` should start with `mlkem768x25519-sha256`.

    **Check your work:** you can name, for this host, the group that sends the first key share, the first SSH key exchange, and whether HMAC-SHA1 is allowed in SSH.

    **Clean up:** nothing changed.

!!! lab "Lab 2: Policy diff"

    - **Tier** C: a throwaway VM you can break, with console access
    - **Status** Tested partly
    - **Time** about 30 minutes
    - **Hardware** a Rocky 10 VM with `openssh-server` and `openssl` installed
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the policy switches and the back-end lines were captured; `sshd`, the `openssl` command and `dnf` network access were not available there. On a Rocky 10.3 VM on 2026-12-07, step 2 (`dnf makecache` under FUTURE) and the DEFAULT `sshd -T` line of step 3 were captured; the LEGACY and FUTURE `sshd -T` lines were not
    - **Promise** [[promise:agreement]]

    **Goal:** Watch the same three lists change as you move from LEGACY to FUTURE and back.

    1. For LEGACY and then FUTURE, switch, restart sshd and record:

        ```bash
        for p in LEGACY FUTURE; do
          sudo update-crypto-policies --set "$p"  # (1)!
          sudo systemctl restart sshd
          echo "== $p"
          sudo sshd -T | grep '^kexalgorithms '  # (2)!
          openssl ciphers -v PROFILE=SYSTEM | wc -l  # (3)!
        done
        ```

        1. Each switch prints "Setting system policy to …" and a note that a reboot applies it fully.
        2. Under FUTURE, look for only the three `mlkem` names.
        3. Through Python we counted 61 suites on LEGACY and 9 on FUTURE (Rocky 10.3). Write down your counts.

    2. You are now on FUTURE. Test the package mirrors: `sudo dnf makecache`. Write down whether it works. On a Rocky 10.3 VM on 2026-12-07 it failed with `[SSL certificate problem: EE certificate key too weak]`. Rocky's mirrors do speak the hybrid, but their certificate has a 2048-bit RSA key, and FUTURE requires at least 3072 bits.

    3. Return with `sudo update-crypto-policies --set DEFAULT` and `sudo systemctl restart sshd`. Record the same two lines (hybrids first, then classical; on our VM `sshd -T` printed `kexalgorithms mlkem768x25519-sha256,mlkem768nistp256-sha256,mlkem1024nistp384-sha384,curve25519-sha256,…`; we counted 53 suites through Python), then run `update-crypto-policies --is-applied`.

    **Check your work:** the last command prints "The configured policy is applied", and your notes show three different `kexalgorithms` lines.

    **Clean up:** `sudo update-crypto-policies --set DEFAULT` and `sudo reboot`, so every service reads the default again.

!!! lab "Lab 3: The Kerberos view"

    - **Tier** C: a throwaway VM
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM, sudo
    - **Tested on** Rocky 10.3 official container, 2026-12-06: every file shown was captured there
    - **Promise** [[promise:integrity]]

    **Goal:** See what the AD subpolicies really add to Kerberos.

    1. Record the default list, then the two AD variants:

        ```bash
        for p in DEFAULT DEFAULT:AD-SUPPORT DEFAULT:AD-SUPPORT-LEGACY FIPS FIPS:AD-SUPPORT; do
          sudo update-crypto-policies --set "$p" >/dev/null 2>&1  # (1)!
          echo "== $p"; cat /etc/crypto-policies/back-ends/krb5.config
        done
        ```

        1. The FIPS rows print a warning that `--set FIPS` is not FIPS compliance. That is expected: you are only reading files.

    **Check your work:** `DEFAULT:AD-SUPPORT` is identical to DEFAULT, because DEFAULT already has the SHA-1 enctypes; `DEFAULT:AD-SUPPORT-LEGACY` adds `arcfour-hmac-md5`; `FIPS:AD-SUPPORT` adds both `-sha1-96` enctypes to FIPS's two.

    **Clean up:** `sudo update-crypto-policies --set DEFAULT`

!!! lab "Lab 4: The hand-edit trap"

    - **Tier** C: a throwaway VM
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM, sudo
    - **Tested on** Rocky 10.3 official container, 2026-12-06: every step and message was captured there
    - **Promise** [[promise:agreement]]

    **Goal:** See why you never edit `back-ends/` by hand, and how `--check` catches it.

    1. Use a policy with a subpolicy, so the back-end files are real files, then "tweak" one:

        ```bash
        sudo update-crypto-policies --set DEFAULT:NO-HMAC-SHA1
        echo '# my tweak' | sudo tee -a /etc/crypto-policies/back-ends/opensshserver.config  # (1)!
        update-crypto-policies --check  # (2)!
        ```

        1. This is the mistake: editing generated output.
        2. Prints "The configured policy does NOT match the generated policy" and exits 1. `--is-applied` would still say "applied": it checks the name, not the content.

    2. Regenerate and check again:

        ```bash
        sudo update-crypto-policies --set DEFAULT:NO-HMAC-SHA1
        update-crypto-policies --check  # (1)!
        ```

        1. Prints "The configured policy matches the generated policy". Your tweak is gone, exactly as it would be after the next package update.

    **Check your work:** `tail -1 /etc/crypto-policies/back-ends/opensshserver.config` prints `RequiredRSASize 2048`, not your comment.

    ??? success "What just happened?"
        `--set` rewrites every back-end file from the rules, so anything you typed into them disappears at the next `--set` or package update. That is the good case. The bad case is the pitfall below: on a plain shipped policy the back-end files are symlinks, and the same edit lands in a package file that `--set` does not repair.

    **Clean up:** `sudo update-crypto-policies --set DEFAULT`

!!! lab "Lab 5: HMAC-SHA1 out of SSH only"

    - **Tier** C: a throwaway VM with console access
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** a Rocky 10 VM with `openssh-server`
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the module and every back-end line were captured; `sshd -T` was not available there
    - **Promise** [[promise:integrity]]

    **Goal:** Remove HMAC-SHA1 from SSH while leaving TLS alone, the way that also works on Rocky 10.2.

    1. Write a scoped subpolicy (module 33 has the grammar):

        ```bash
        sudo tee /etc/crypto-policies/policies/modules/SSH-NO-HMAC-SHA1.pmod <<'EOF'
        # drop HMAC-SHA1 from SSH only
        mac@SSH = -HMAC-SHA1
        EOF
        sudo update-crypto-policies --set DEFAULT:SSH-NO-HMAC-SHA1  # (1)!
        ```

        1. `@SSH` scopes the rule to OpenSSH and libssh. On 10.3 the shipped `NO-HMAC-SHA1` does the same for every library.

    2. Compare SSH with TLS:

        ```bash
        grep ^MACs /etc/crypto-policies/back-ends/opensshserver.config  # (1)!
        grep -c 'tls-enabled-mac = SHA1' /etc/crypto-policies/back-ends/gnutls.config  # (2)!
        sudo systemctl restart sshd; sudo sshd -T | grep '^macs '  # (3)!
        ```

        1. We captured: `MACs hmac-sha2-256-etm@openssh.com,umac-128-etm@openssh.com,hmac-sha2-512-etm@openssh.com,hmac-sha2-256,umac-128@openssh.com,hmac-sha2-512`.
        2. Prints `1`: GnuTLS still allows HMAC-SHA1 for TLS. With the shipped `DEFAULT:NO-HMAC-SHA1` it prints `0`.
        3. The server's effective list should match the first line, lowercased.

    **Check your work:** no `sha1` in the SSH lines, and GnuTLS still counts `1`. `grep permitted /etc/crypto-policies/back-ends/krb5.config` still lists both `-sha1-96` enctypes, so AD Kerberos is untouched. `update-crypto-policies --check` says the policy matches.

    **Clean up:** `sudo update-crypto-policies --set DEFAULT; sudo rm /etc/crypto-policies/policies/modules/SSH-NO-HMAC-SHA1.pmod; sudo systemctl restart sshd`

## Common pitfalls

!!! pitfall "Editing a back-end file on a shipped policy changes a package file"
    On a plain shipped policy such as DEFAULT, every file in `/etc/crypto-policies/back-ends/` is a **symlink** into `/usr/share/crypto-policies/DEFAULT/`. Append a line to `opensslcnf.config` and you have edited the package's own file. We tried it on Rocky 10.3: `--check` failed, and running `sudo update-crypto-policies --set DEFAULT` did **not** fix it, because it re-creates the symlink to the same edited file. `rpm -V` shows the damage:

    ```console
    $ rpm -V crypto-policies
    S.5....T.    /usr/share/crypto-policies/DEFAULT/opensslcnf.txt
    ```

    `S` is size, `5` is checksum, `T` is time. Fix it by removing your line from that file (after which `--check` passed again for us) or with `sudo dnf reinstall crypto-policies`. Change policy only with `--set` and `.pmod` files.

| Symptom | Cause | Fix |
|---|---|---|
| A peer breaks only after the update to 10.1 or later | The large hybrid ClientHello, or a peer with no common group | `DEFAULT:NO-PQ` on affected clients only; ticket it |
| Everything fails after `--set FUTURE:NO-PQ` | No key exchange left: `Groups = ` is empty | `sudo update-crypto-policies --set FUTURE` or `DEFAULT` |
| `--set DEFAULT:NO-SHA1` fails | Not shipped on 10.3 | `DEFAULT:NO-HMAC-SHA1`, or a scoped `.pmod` |
| Policy changed, a service still offers the old list | Libraries read the back-end only at start-up | Restart the service, or reboot |
| "We set FIPS, so we are FIPS-compliant" | The policy alone is not FIPS mode | Install with `fips=1`; check `cat /proc/sys/crypto/fips_enabled` |
| Locked out of SSH after enabling FIPS mode | FIPS mode refuses Ed25519 keys | Authorize an ECDSA P-256 or RSA key before the reboot |
| You disabled `ssh-rsa` and fear RSA keys stop working | `ssh-rsa` is RSA with SHA-1 only | RSA keys keep working through `rsa-sha2-256` and `rsa-sha2-512` |

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/66-catalog.md`. For each command below, paste the command, its output, today's date and one line saying what it means.

    1. `cat /etc/rocky-release; rpm -q crypto-policies; update-crypto-policies --show`: the release, the rulebook version and the policy name.
    2. `ls /usr/share/crypto-policies/policies/modules/`: which subpolicies this release ships.
    3. `grep -E '^(Groups|Ciphersuites|TLS.MinProtocol|SignatureAlgorithms)' /etc/crypto-policies/back-ends/opensslcnf.config`: the TLS slots, hybrids first.
    4. `grep -E '^(Ciphers|MACs|KexAlgorithms)' /etc/crypto-policies/back-ends/opensshserver.config`: the SSH slots.
    5. `cat /etc/crypto-policies/back-ends/krb5.config`: the Kerberos enctypes.
    6. `update-crypto-policies --check; rpm -V crypto-policies`: proof that nobody hand-edited the rulebook.
    7. One sentence per slot: which slots on this host are post-quantum today, and which are classical.

    **A good entry proves:** the policy in force, the exact lists each library reads, and that they match the shipped rules.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `update-crypto-policies --show` | Name the policy in force, with its subpolicies |
| `less /etc/crypto-policies/state/CURRENT.pol` | Read every rule of the policy in force |
| `ls /usr/share/crypto-policies/policies/modules/` | List the shipped subpolicies |
| `sudo update-crypto-policies --set DEFAULT:NO-PQ` | Switch policy and regenerate every back-end file |
| `update-crypto-policies --check` | Check the back-end files match a fresh generation |
| `update-crypto-policies --is-applied` | Check the named policy was applied (not the file contents) |
| `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` | TLS key-exchange groups; `*` sends a key share, `/` splits tuples |
| `grep -e ^Ciphers -e ^MACs -e ^KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config` | The SSH server's slots |
| `cat /etc/crypto-policies/back-ends/krb5.config` | Kerberos enctypes |
| `rpm -V crypto-policies` | Find edited package files |
| `rpm -q --changelog crypto-policies` | What changed in the rulebook, and when (newest first) |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

What are the five slots in every TLS or SSH connection?

Key exchange, signature, bulk cipher, MAC or AEAD, and hash. A policy lists the allowed answers for each, plus minimum sizes and protocol versions.

</div>

<div class="card" markdown>

Decode `TLS_AES_256_GCM_SHA384`.

A TLS 1.3 suite: AES with a 256-bit key, GCM (AEAD, so the tag is built in), SHA-384 for the key schedule. Key exchange and signature are not in the name.

</div>

<div class="card" markdown>

`X25519MLKEM768`, `MLKEM768-X25519`, `GROUP-X25519-MLKEM768`, `mlkem768x25519`, `mlkem768x25519-sha256`: how many algorithms?

One: the ML-KEM-768 plus X25519 hybrid, spelled by OpenSSL, crypto-policies, GnuTLS, NSS and SSH.

</div>

<div class="card" markdown>

What does `aes256-cts-hmac-sha1-96` need, and when?

It is the AD-compatible Kerberos enctype. DEFAULT already allows it; on FIPS or FUTURE add `:AD-SUPPORT`.

</div>

<div class="card" markdown>

Why is HMAC-SHA1 still allowed in DEFAULT when SHA-1 signatures are not?

HMAC does not rely on collision resistance, which is what SHA-1 lost. Signatures do. `NO-HMAC-SHA1` removes it on 10.3 when an audit insists.

</div>

<div class="card" markdown>

What does FUTURE mean on Rocky 10.2 and later?

TLS 1.3 only, hybrid key exchange only, 256-bit AEAD in TLS, 3072-bit RSA and DH floors, no SHA-1, no DTLS. Many peers cannot connect.

</div>

<div class="card" markdown>

What are the `*`, `/` and `?` in OpenSSL's `Groups` line?

`/` splits it into a post-quantum tuple and a classical tuple. `*` marks the entry that sends a key share in each. `?` means "skip if unknown".

</div>

<div class="card" markdown>

Why never `FUTURE:NO-PQ`?

FUTURE allows only hybrids and NO-PQ removes them, so no key exchange is left. Rocky 10.3 accepts it without a warning.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - Every connection fills five slots: key exchange, signature, bulk cipher, MAC or AEAD, hash. A policy is the allowed answers per slot plus floors and protocol versions.
    - Read the policy in force, never from memory: `update-crypto-policies --show`, `CURRENT.pol`, then the back-end file for the library you care about.
    - Decode a name by asking which slot each part fills. One algorithm has a different spelling in each library; `MLKEM768-X25519` and `X25519MLKEM768` are the same hybrid.
    - LEGACY, DEFAULT and FUTURE form one ruler; FIPS is a different, approved list. On Rocky 10 even LEGACY requires TLS 1.2, 2048-bit keys and no SHA-1 signatures; FUTURE on 10.2+ is TLS 1.3 and hybrids only.
    - Post-quantum changes two slots. Key exchange has been hybrid by default since 10.1, with one hybrid and one classical key share. ML-DSA is allowed but certificates and SSH keys are still classical. The cipher, MAC and hash slots need no change.
    - Change the policy with the smallest subpolicy for the one slot that fails: `NO-PQ`, `AD-SUPPORT`, `AD-SUPPORT-LEGACY`, `NO-HMAC-SHA1`. Never `FUTURE:NO-PQ`, never `NO-SHA1` on 10.3, never hand-edited back-ends.

!!! unknown "What nobody outside the project can tell you"
    - What the next minor release's policy files will contain. Every release so far moved something (hybrids in 10.1, FUTURE in 10.2, the `?` prefixes and `NO-HMAC-SHA1` in 10.3). Re-read `CURRENT.pol`, the back-end files and `rpm -q --changelog crypto-policies` at every upgrade.
    - Not tested by us: every `sshd`, `openssl`, `kinit`, `klist` and `dnf` step on this page (the 10.3 container image has none of them working), whether Rocky's mirrors answer under FUTURE, Rocky 9 and Rocky 10.0 to 10.2 systems, and anything on a host booted with `fips=1` beyond the `Groups` line, the default TLS group and the SSH lockout (observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07). The policy files, back-end files, subpolicy behaviour and TLS handshakes were captured on Rocky 10.3.

## Go deeper

- [[man:crypto-policies(7)]] [[man:update-crypto-policies(8)]] [[man:sshd_config(5)]] [[man:krb5.conf(5)]] [[man:openssl-ciphers(1)]]
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the `.pol` and `.pmod` sources and the generators behind every matrix cell on this page.
- [OpenSSL 3.5 documentation](https://docs.openssl.org/3.5/): the `Groups` syntax, `SECLEVEL` and the ML-KEM and ML-DSA names.
- [NIST FIPS 203 (ML-KEM)](https://csrc.nist.gov/pubs/fips/203/final) and [NIST FIPS 204 (ML-DSA)](https://csrc.nist.gov/pubs/fips/204/final): the post-quantum standards behind the hybrids and the new signature names.
- [RFC 8996: deprecating TLS 1.0 and 1.1](https://www.rfc-editor.org/rfc/rfc8996) and [RFC 7465: prohibiting RC4](https://www.rfc-editor.org/rfc/rfc7465): two of the graveyard's death certificates.
- [Rocky Linux documentation](https://docs.rockylinux.org/): release notes for each Rocky 10 minor release.
- Related modules: [33: The policy levels](33-tls-and-crypto-policies.md#the-policy-levels) and [Subpolicies and custom modules](33-tls-and-crypto-policies.md#subpolicies-and-custom-modules), [26: Kerberos in plain English](26-centralized-identity.md#kerberos-in-plain-english), [17 · Security Hardening](17-security-hardening.md), [63 · Rocky's crypto stack](63-rockys-crypto-stack.md) for the policy fence and the restart rule, and [68 · Post-quantum on Rocky](68-post-quantum-on-rocky.md) for the migration plan.

**Next:** [67 · The quantum threat and the new maths](67-the-quantum-threat-and-pqc.md)
