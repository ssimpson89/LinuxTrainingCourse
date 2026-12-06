---
title: "Start here: locks, keys and proof"
description: Cryptography makes four promises, each with its own tool, all fed by one random-number generator and ruled by one crypto policy. Post-quantum adds a second lock only for key agreement and signatures. On Rocky 10.1 and later, agreement is hybrid by default; signing is still in progress.
---

# Locks, keys and proof

Your Rocky 10 server agreed on a post-quantum key this morning without asking you. By the end of this series you can prove that, say what it protects, and say which of its locks are still classical.

That has been the default since Rocky 10.1. It happens only with peers that can do it, and nothing tells you when a peer cannot. This series teaches the cryptography underneath, from random bytes and hashes to the new post-quantum algorithms, and every step ends with a command that proves what your own machine does.

> Cryptography makes four promises (secrecy, integrity, authenticity, agreeing on a key in public); each has its own tool, every tool takes its keys from one random-number generator, one crypto policy decides which tools each Rocky library may use, and post-quantum crypto adds a second lock only for the two public-key jobs, where agreement is already on by default since Rocky 10.1 and signing is still in progress.

Every module hangs off that sentence. When a module feels like a lot, come back to it and ask which promise you are looking at, which tool keeps it, and what the policy says about that tool.

## Who this is for

You run Rocky and you want to know what the crypto on it actually does. Operators need to prove which algorithms a connection used and change the policy without breaking things. Auditors need to say, line by line, how ready a host is for post-quantum cryptography. Developers and students want the ideas without the algebra.

**Prerequisites.** Hard requirements are [00 · Start Here](00-start-here.md), [02 · The Shell and the Filesystem](02-shell-and-filesystem.md), [05 · Software: RPM and DNF](05-software-rpm-and-dnf.md) and [07 · systemd and Services](07-systemd-and-services.md). Strongly recommended are [33 · TLS, Certificates and Crypto Policies](33-tls-and-crypto-policies.md) and [17 · Security Hardening](17-security-hardening.md). Where it helps, modules link back to [47 · Trust I](47-trust-signatures-and-keys.md), [48 · Trust II](48-trust-secure-boot-and-reproducibility.md), [10 · LVM, RAID and Encryption](10-lvm-raid-and-encryption.md), [30 · Unattended Disk Unlock](30-network-bound-encryption.md) and [26 · Centralized Identity](26-centralized-identity.md). Each module's meta bar lists what it builds on.

!!! tip "This series is the why; module 33 is the run-it"
    [33 · TLS, Certificates and Crypto Policies](33-tls-and-crypto-policies.md) shows you how to run TLS on Rocky: make a certificate, set the policy, fix a handshake. This series explains why each of those steps works, and what changes when post-quantum arrives. If you only have an afternoon, read module 33 first.

## The four promises

Cryptography does four different jobs. Most confusion starts when two of them get mixed up, so the series names the job before it names a tool.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m60-four-promises.svg"
</div>
<figcaption markdown>Four promises, four tool families. Filled shapes are secret, outlined shapes are public.</figcaption>
</figure>

The figure shows four panels. Secrecy is a hatched box under a padlock, made by a cipher. Integrity is a message with a fingerprint, made by a hash or a MAC. Authenticity is a message with a wax seal, made by a MAC or a signature. Agreement is two machines that swap public values across the wire and each end up holding the same secret key.

| Promise | The plain question | Tool family | Where you meet it on Rocky | Module that goes deep |
|---------|--------------------|-------------|----------------------------|-----------------------|
| [[promise:secrecy]] | Can anyone else read it? | Cipher | LUKS disks, TLS and SSH records | [61](61-symmetric-ciphers-and-aead.md), [10](10-lvm-raid-and-encryption.md) |
| [[promise:integrity]] | Did it change? | Hash or MAC | `sha256sum`, RPM digests, TLS and SSH record tags | [60](60-four-promises-hashes-and-randomness.md), [47](47-trust-signatures-and-keys.md) |
| [[promise:authenticity]] | Who made it? | MAC or signature | RPM signatures, certificates, SSH host keys | [62](62-key-exchange-kems-and-signatures.md), [47](47-trust-signatures-and-keys.md), [33](33-tls-and-crypto-policies.md) |
| [[promise:agreement]] | How do two strangers get the same key in public? | Key exchange or KEM | TLS key shares, SSH key exchange | [62](62-key-exchange-kems-and-signatures.md), [64](64-tls-under-the-hood.md), [65](65-ssh-under-the-hood.md) |

Post-quantum changes only the public-key tools of the last two promises.

## The crypto strip

Every module starts with the same strip of six boxes on one rail, so you always know which tools the module is about. Here nothing is lit. In a module, the lit boxes are where it lives.

<div class="series-strip crypto-strip" data-here="" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*Legend: six boxes, Random, Hash and MAC, Cipher, Exchange, Sign and Trust, sit on one rail, the crypto policy. In a module, the lit boxes are marked "here" and the sentence under the strip says the same in words.*

| Box | What happens there | Promise | Modules that light it |
|-----|--------------------|---------|-----------------------|
| 1 Random | The kernel's generator cuts every key, nonce and salt | Feeds all four | 60, 69 |
| 2 Hash and MAC | A fingerprint of data, with or without a key | [[promise:integrity]] [[promise:authenticity]] | 60, 66, 69 |
| 3 Cipher | One shared key locks and unlocks bulk data | [[promise:secrecy]] | 61, 64, 65, 66, 69 |
| 4 Exchange | Two machines agree on a fresh key in public | [[promise:agreement]] | 62, 64, 65, 66, 67, 68, 69 |
| 5 Sign | A private key stamps data; anyone can check the stamp | [[promise:authenticity]] | 62, 64, 65, 66, 67, 68, 69 |
| 6 Trust | A list of keys you already believe, and chains back to them | [[promise:authenticity]] | 64, 65, 69 |
| Rail | The crypto policy: which tool each library may use | All four | 63, 66, 69 |

From module 67 on, the strip also carries quantum markers. This is the strip you will see there.

<div class="series-strip crypto-strip" data-here="" data-pq="2:holds 3:holds 4:risk 5:risk" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*What changes in module 67: a large quantum computer would break the classical tools in Exchange and Sign (marked "at risk"). Hash and MAC and Cipher hold (marked "holds"). Random and Trust carry no marker.*

Post-quantum changes two of six boxes. Since Rocky 10.1 one of them is already hybrid by default. In modules 68 and 69 the markers read "hybrid on" for Exchange and "in progress" for Sign.

Each Rocky 10 minor release moved this a little. The table is a summary; module 68 shows the line to look for on each release.

| Release | Exchange on the DEFAULT policy | What else changed for post-quantum |
|---------|--------------------------------|------------------------------------|
| 10.0 | Classical. OpenSSL 3.2 has no ML-KEM | Post-quantum only as a preview, with `DEFAULT:TEST-PQ` |
| 10.1 | Hybrid by default in TLS (`X25519MLKEM768`) and SSH (`mlkem768x25519-sha256`) | `NO-PQ` subpolicy added |
| 10.2 | Unchanged; SSH also gets two hybrids on NIST curves | `FUTURE` allows only hybrid key exchange |
| 10.3 | Unchanged | RPM follows the policy for post-quantum signatures; `NO-HMAC-SHA1` added |

The 10.3 row is what we saw in the official Rocky 10.3 image. The earlier rows are our reading of the `crypto-policies` package changelog, as [module 68](68-post-quantum-on-rocky.md) explains. Signing is the slow half: Rocky 10's key file already holds a post-quantum key, but every package we checked on 10.3 carries an RSA signature only.

## How to read the pictures

Every drawing in the series uses the same few shapes. Learn them once here.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/landing-glyphs.svg"
</div>
<figcaption markdown>The glyph grammar: client left, server right, Eve on the wire, time flowing down.</figcaption>
</figure>

The figure shows the client on the left and the server on the right, with an observer, Eve, watching a dashed wire in the middle. A filled dot is a secret and stays on its own side. An outlined dot is a public value and may cross. A hatched box is ciphertext and crosses as noise. Nothing filled ever crosses the wire, except in two scenes (forward secrecy and nonce reuse) that break the rule on purpose and say so.

There are no photographs: schematic drawings and real captured output show what a photo cannot. A drawing can show a key that never leaves a machine, and captured output shows what Rocky really did. Both also follow the site's light and dark themes.

Four other devices come back in every module.

| Device | Example | What it tells you |
|--------|---------|-------------------|
| Promise chip | [[promise:agreement]] | Which of the four jobs this section, lab or algorithm does |
| Exposure chip (from module 67) | [[pq:hndl]] | What a large quantum computer would do to it: here, traffic recorded today could be read later |
| State chip | [[state:hybrid]] | Where Rocky stands: hybrid on, still classical, or in progress |
| Funnel and name decoder | Below | How to check a setting, and how to read an algorithm name |

The **funnel** is the series' checking habit. What a library supports is more than the policy allows, and what is allowed is more than one connection uses. Only the last level shows what happened.

<div class="funnel" data-focus="3" role="group" aria-label="TLS: supported, allowed, used" markdown>

1. **Supported:** what this OpenSSL can do. `openssl list -kem-algorithms`
2. **Allowed:** what the policy permits. `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config`
3. **Used:** what this connection negotiated. `openssl s_client -connect HOST:443 </dev/null 2>/dev/null | grep 'Negotiated TLS1.3 group'`

</div>

*Each level can only narrow the one above it. Only the last command shows what actually happened.*

The **name decoder** splits one real algorithm name into its parts.

<div class="decode" role="group" aria-label="mlkem768x25519-sha256 decoded">
<span data-slot="kex" data-note="ML-KEM-768: the post-quantum half">mlkem768</span><span data-slot="kex" data-note="X25519: the classical half">x25519</span>-<span data-slot="hash" data-note="hash for the exchange and the keys">sha256</span>
</div>

*Read as: the SSH key exchange Rocky 10.1 and later try first. Two locks, ML-KEM-768 and X25519, are combined, and SHA-256 turns the result into session keys. It is the first name on the `KexAlgorithms` line of the DEFAULT policy's SSH files.*

## Check yourself first

Ten questions, about five minutes. Answer from what you know now; nobody sees your score. The first five ask which job a tool does. The last five are true or false on common mix-ups. When you pick the right answer, an explanation opens that names the mix-up behind each wrong one. The same questions come back at the end of [module 69](69-house-of-locks-and-capstone.md), so you can see what moved.

### Ten-question pre-check

<div class="quiz" data-title="Pre-check 1 of 10" data-answer="2" markdown>

You downloaded an ISO, and you already checked the signature on the CHECKSUM file next to it. Which tool tells you the ISO itself was not damaged?

- A cipher, because encryption protects files
- A hash, such as `sha256sum`
- A key exchange with the mirror

Right. A hash is a fingerprint: any change to the file changes it. A cipher is the "encryption protects everything" mix-up; it hides data but does not tell you it changed. A key exchange is the "TLS makes the file correct" mix-up; it protects the download in transit, not the file the mirror holds.

</div>

<div class="quiz" data-title="Pre-check 2 of 10" data-answer="3" markdown>

Two servers have never met. Someone records every byte between them. They need the same session key. Which tool family does that?

- A hash of both host names
- A signature over a key one of them picked
- A key exchange or a KEM

Right. Key exchange and KEMs exist for exactly this. A hash of the names is the "a hash can make a secret" mix-up; anyone can compute it. A signature is the "signing hides data" mix-up; it proves who sent the key but hides nothing.

</div>

<div class="quiz" data-title="Pre-check 3 of 10" data-answer="1" markdown>

Rocky wants anyone in the world to check that a package came from Rocky, without sharing a secret with them. Which tool?

- A signature
- An HMAC
- A SHA-256 checksum published on the same server

Right. A signature is checked with a public key, so anyone can verify it and only the key holder can make it. An HMAC is the "a MAC is a signature" mix-up; checking it needs the same secret key that makes it. A checksum on the same server is the "a digest proves who made it" mix-up; whoever can change the file can change the checksum too.

</div>

<div class="quiz" data-title="Pre-check 4 of 10" data-answer="3" markdown>

You must store login passwords so that a stolen `/etc/shadow` is slow to crack. What does Rocky use?

- AES encryption of each password
- A plain SHA-256 hash of each password
- A slow, salted password hash such as yescrypt

Right. A password hash is slow on purpose and salted per account, so each guess is expensive and identical passwords look different. AES is the "store it encrypted" mix-up; the key must live on the same machine, and anyone with it gets every password back. Plain SHA-256 is the "any hash will do" mix-up; it is built to be fast, which helps the attacker.

</div>

<div class="quiz" data-title="Pre-check 5 of 10" data-answer="2" markdown>

A laptop with a Rocky install is stolen. Which tool keeps the disk unreadable?

- A signature on every file
- A symmetric cipher, such as AES in LUKS
- A hash of the whole disk

Right. LUKS locks every sector with a symmetric cipher and one key. Signing files is the "signing hides data" mix-up; a signed file is still readable. A disk hash is the "hashing is encryption" mix-up; the data stays in the clear.

</div>

<div class="quiz" data-title="Pre-check 6 of 10" data-answer="2" markdown>

True or false: Base64 is a weak kind of encryption.

- True
- False

Right, false. Base64 is an encoding: it has no key, and anyone can reverse it with `base64 -d`. Answering true is the "anything unreadable is encrypted" mix-up.

</div>

<div class="quiz" data-title="Pre-check 7 of 10" data-answer="2" markdown>

True or false: a large quantum computer would break AES-256 the same way it breaks RSA.

- True
- False

Right, false. Shor's algorithm breaks RSA and elliptic curves outright. Grover's algorithm only weakens symmetric ciphers, and AES-256 keeps a wide margin. Answering true is the "quantum breaks all crypto" mix-up.

</div>

<div class="quiz" data-title="Pre-check 8 of 10" data-answer="2" markdown>

True or false: on Rocky 10.3 you must switch the policy to FUTURE to get post-quantum key exchange.

- True
- False

Right, false. Since Rocky 10.1 the DEFAULT policy offers a hybrid key exchange first in TLS and SSH. For key exchange, FUTURE only adds refusals: it drops the classical choices. Answering true is the "post-quantum is opt-in" mix-up, which was true only on Rocky 10.0.

</div>

<div class="quiz" data-title="Pre-check 9 of 10" data-answer="2" markdown>

True or false: Rocky 10.3 packages are already signed with a post-quantum signature.

- True
- False

Right, false. Rocky 10's key file holds a post-quantum key, and RPM can check such signatures, but every package we checked carried an RSA signature only. Answering true is the "having the key means using it" mix-up.

</div>

<div class="quiz" data-title="Pre-check 10 of 10" data-answer="2" markdown>

True or false: reading a lot from `/dev/random` uses up the system's randomness, so keys made afterwards are weaker.

- True
- False

Right, false. On a modern kernel, once the generator is seeded, it produces as many bytes as anyone asks for, and `/dev/random` does not run dry. Answering true is the "randomness is a fuel tank" mix-up.

</div>

### Which track fits you?

Count your right answers on the first try, then answer two questions.

<div class="decision" markdown>

<div class="node" data-id="start" markdown>

**Do you look after Rocky machines as part of your job?**

<button data-goto="job">Yes</button> <button data-goto="nojob">No</button>

</div>

<div class="node" data-id="job" markdown>

**Do you have to report on post-quantum readiness or answer auditors?**

<button data-goto="auditor">Yes</button> <button data-goto="operator">No</button>

</div>

<div class="node" data-id="nojob" markdown>

**Do you want to run commands on a Rocky VM, or only understand the ideas?**

<button data-goto="full">Run commands</button> <button data-goto="concepts">The ideas</button>

</div>

<div class="node" data-id="auditor" markdown>

**Auditor and post-quantum readiness track:** 63, 66, 67, 68, 69 (about 15 hours). If you got fewer than seven pre-check questions right, read the big-picture sections of 60 to 62 first.

</div>

<div class="node" data-id="operator" markdown>

**Operator track:** 60, 63, 64, 65, 68, 69 (about 18.5 hours). If question 2, 3 or 8 caught you, add module 62.

</div>

<div class="node" data-id="concepts" markdown>

**Concepts track:** 60, 61, 62, 67 (about 10 hours). Most of it needs no root, and modules 60 and 61 have an in-browser bench for readers without a VM.

</div>

<div class="node" data-id="full" markdown>

**Full track:** all ten modules in order (about 28.5 hours).

</div>

</div>

## The shape of the series: four laps

The series runs four laps over the same strip. Each lap lights different boxes and asks a different question.

| Lap | Modules | Boxes lit | The question you carry |
|-----|---------|-----------|------------------------|
| 1. Foundations | 60 to 62 | Random, Hash and MAC, Cipher, Exchange, Sign | What does each tool do, and how does it break? |
| 2. Rocky's machinery | 63 to 66 | The rail first, then Cipher, Exchange, Sign and Trust inside TLS and SSH, then every box but Random against the rail | Who decides which tool runs, and how do I prove it? |
| 3. The quantum turn | 67 and 68 | Exchange and Sign, with quantum markers | What would a quantum computer break, and what has Rocky already changed? |
| 4. The whole house | 69 | All six boxes and the rail | Where else does crypto live, and is this machine ready? |

## Four ways to read it

You do not need all of it. Hours are the sums of the module meta bars, with labs.

| Track | Who | Modules | Hours |
|-------|-----|---------|-------|
| Concepts | Developers, students, anyone without root | 60, 61, 62, 67 | about 10 |
| Operator | Sysadmins and on-call engineers | 60, 63, 64, 65, 68, 69 | about 18.5 |
| Auditor and post-quantum readiness | Security and compliance staff | 63, 66, 67, 68, 69 | about 15 |
| Full | Anyone who wants the whole picture | 60 to 69 | about 28.5 |

## The modules

Hours and labs come from each module's meta bar. The last column is what the module lets you do.

| # | Module | Hours | Labs | Boxes lit | The promise of the module |
|---|--------|-------|------|-----------|---------------------------|
| 60 | [Four promises and one key cutter](60-four-promises-hashes-and-randomness.md) | 2.5 | 4 | Random, Hash and MAC | Name the job before the tool, see where every key comes from, and tell encoding, hashing, MACs and encryption apart on sight. |
| 61 | [Locking the data](61-symmetric-ciphers-and-aead.md) | 2.5 | 5 | Cipher | Read any cipher name, see why ECB leaks and nonce reuse breaks everything, and know what an AEAD tag catches. |
| 62 | [Strangers agree on a secret](62-key-exchange-kems-and-signatures.md) | 2.5 | 4 + stretch | Exchange, Sign | Explain key exchange, KEMs and signatures, and label every step of a real Rocky 10.3 handshake with its job. |
| 63 | [Rocky's crypto stack](63-rockys-crypto-stack.md) | 3 | 5 | The rail | Trace one setting from the policy to a running process, find what the policy cannot reach, and tell FIPS policy, mode and validation apart. |
| 64 | [TLS under the hood](64-tls-under-the-hood.md) | 3 | 5 + 1 optional | Cipher, Exchange, Sign, Trust | Read a TLS handshake line by line, count Rocky's key shares, and say what an observer can still see. |
| 65 | [SSH under the hood](65-ssh-under-the-hood.md) | 3 | 5 + 1 optional try-it | Cipher, Exchange, Sign, Trust | See SSH's three layers, prove which algorithms a connection used, and learn which file really decides them on Rocky 10. |
| 66 | [The algorithm catalog](66-the-algorithm-catalog.md) | 2.5 | 5 | Hash and MAC, Cipher, Exchange, Sign, the rail | Decode any algorithm name and read, from real files, what each policy allows on Rocky 10.0 to 10.3. |
| 67 | [The quantum threat and the new maths](67-the-quantum-threat-and-pqc.md) | 2.5 | 3 + 1 optional | Exchange, Sign | Say what Shor breaks and Grover only dents, why key exchange moved first, and how ML-KEM and ML-DSA stay hard. |
| 68 | [Post-quantum on Rocky](68-post-quantum-on-rocky.md) | 3 | 6 + 1 optional | Exchange, Sign | Prove which lock each connection got, find the gaps, use `NO-PQ`, `FUTURE` and `FIPS` safely, and plan for post-quantum signatures. |
| 69 | [House of locks and capstone](69-house-of-locks-and-capstone.md) | 4 | 3 + capstone | All six and the rail | Walk every place crypto lives on Rocky, then audit a host and fix seeded faults without weakening the policy. |

The full path is about 28.5 hours.

**Related modules this series links to rather than repeats:**

| # | Module | What it covers that this series does not repeat |
|---|--------|-------------------------------------------------|
| 33 | [TLS, Certificates and Crypto Policies](33-tls-and-crypto-policies.md) | Running TLS on Rocky: certificates, the policy commands, everyday fixes |
| 17 | [Security Hardening](17-security-hardening.md) | Hardening SSH and the system around it |
| 47 | [Trust I: signatures and keys](47-trust-signatures-and-keys.md) | What `rpm -K` proves, and Rocky's release keys |
| 48 | [Trust II: Secure Boot, module signing, reproducibility](48-trust-secure-boot-and-reproducibility.md) | The signature chain from firmware to kernel modules |
| 30 | [Unattended Disk Unlock](30-network-bound-encryption.md) | Unlocking LUKS with Clevis, Tang and a TPM |
| 10 | [LVM, RAID and Encryption](10-lvm-raid-and-encryption.md) | Setting up LUKS disks |
| 26 | [Centralized Identity](26-centralized-identity.md) | Kerberos and the identity services that use it |

The seeded-fault kit for the capstone is on the [lab kits](lab-kits.md) page.

## The crypto dossier

The through-line is your own evidence. In module 60 you create a folder, `~/crypto-dossier/`, and every module adds one file to it in a block titled "Dossier entry". Each entry has the same shape: the command, the output you saw, the date and release, and one line saying what it means. In module 69 you assemble the entries into `readiness.md`, a report you can defend line by line.

Here is a module 60 entry built from real output. We captured these lines in the official Rocky 10.3 container image on 2026-12-06.

```markdown title="~/crypto-dossier/60-random-and-hashes.md (one entry)"
## 2026-12-06, Rocky Linux release 10.3 (Red Quartz)

$ cat /proc/sys/kernel/random/entropy_avail
256
$ head -c 16 /dev/urandom | od -An -tx1
 3a 26 9c 8a f9 58 3c 1d c3 79 c0 e0 e6 d5 f2 ad

Means: the generator is seeded. 256 is a fixed counter, not a fuel gauge,
and every key, nonce and salt on this machine comes from here.
```

A container reads its host's kernel, which was 6.18 here, not Rocky's 6.12, so the first line came from that kernel. Module 60 explains why a Rocky 10 VM should print the same `256`. Your random bytes will differ every time, which is the point.

## What you need to run the labs

Every lab names its environment tier in its status line. The tiers add machines, not difficulty.

| Tier | What it needs | Fallback if you do not have it |
|------|---------------|--------------------------------|
| A: one VM | One Rocky 10.3 VM with root. Labs run offline against `localhost`. Post-quantum labs need 10.1 or later. | The official container (`podman run --rm -it rockylinux/rockylinux:10.3`) covers the policy and library steps. Modules 60 and 61 also have an in-browser bench. |
| B: two VMs | Tier A plus a second VM for SSH between hosts, optionally Rocky 9 | Read-along: each step says which line or token to look for |
| C: throwaway VM | A VM you can break by switching policies | A throwaway container: `update-crypto-policies --set` works there and rewrites the back-end files, but no services restart |
| D: FIPS VM | A VM installed with `fips=1` | Read-along. Setting the FIPS policy in a container shows the files, not FIPS mode |

Optional extras: internet access (certificate and DNSSEC labs), a FIDO2 security key with a PIN (the SSH try-it in module 65), and a host with Wireshark (the optional handshake-decryption lab in module 64).

The base container image has no `openssl` command and no OpenSSH. If your container can reach the Rocky mirrors, add them with `dnf install openssl openssh-clients`.

## How the evidence boxes work

This series uses the same boxes as [How Rocky Gets Built](series-how-rocky-gets-built.md#how-the-evidence-boxes-work): evidence boxes that say whether a claim was observed, stated by a project, our reading, or reported; freshness boxes that date a value that changes and give one command to re-check it; and one unknown box per module for what nobody outside the project can say. Learn them on that page. Here is one of each, filled with real data.

<!-- ev: captures/tls/handshakes.txt (hs.py, Python ssl over Rocky's OpenSSL 3.5.9, localhost, P-256 certificate, default client context) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: a default Rocky 10.3 client sends two key shares and gets the hybrid"
    **Seen on:** the official Rocky 10.3 container image, x86_64, OpenSSL 3.5.9, 2026-12-06. A Python client and server on `localhost`, both using Rocky's OpenSSL, with the policy set to DEFAULT and then to `DEFAULT:NO-PQ`.

    ```text
    DEFAULT ClientHello bytes 1534 key_shares [('X25519MLKEM768', 1216), ('X25519', 32)]
    DEFAULT ServerHello bytes 1210 chosen X25519MLKEM768 server share bytes 1120
    DEFAULT:NO-PQ ClientHello bytes 512 key_shares [('X25519', 32)]
    DEFAULT:NO-PQ ServerHello bytes 122 chosen X25519 server share bytes 32
    ```

    The hybrid share is 1,216 bytes: 1,184 for the ML-KEM-768 encapsulation key plus 32 for X25519. The plain X25519 share rides along for servers that do not know the hybrid. Both connections ended on `TLS_AES_256_GCM_SHA384`.

    **Check it yourself:** Lab 2 of [module 64](64-tls-under-the-hood.md) counts the key shares, and Lab 2 of [module 68](68-post-quantum-on-rocky.md) proves the hybrid on both ends.

<!-- ev: captures/be/DEFAULT (opensslcnf.config Groups and SignatureAlgorithms, openssh.config KexAlgorithms), captures/rpm-qa.txt, captures/cp-changelog.txt top entry 20260811 | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3: PQ status at a glance"
    Exchange is hybrid by default: the TLS `Groups` line starts with `*?X25519MLKEM768`, and the SSH `KexAlgorithms` line starts with `mlkem768x25519-sha256`. Sign is in progress: the TLS signature list starts with `?mldsa44:?mldsa65:?mldsa87`, so ML-DSA is allowed, but certificates that use it are rare, and packages are still RSA-signed. Hash and Cipher need no change. These lists come from `crypto-policies` 20260811 and change with its updates, usually at a minor release. Volatility: medium.

    **Re-check:** `rpm -q --changelog crypto-policies | head`. On 10.3 the top entry is version `20260811-1.git4dcd294`. A newer version means the lists may have moved, so read its entries before you trust this box.

Each module also has exactly one unknown box. It lists what the public record does not answer, and "not public" (the project has not said) is never swapped with "not tested" (we did not run it).

## An honest note on what is tested

Every lab carries a status of Tested, Tested partly or Read-along, with the platform and the date. Counted from the status lines on 2026-12-06, modules 60 to 69 hold 50 labs, optional, stretch and capstone labs included: 1 Tested, 37 Tested partly and 12 Read-along. The optional FIDO2 try-it in module 65 is not a lab and is not counted.

All captures come from the official Rocky 10.3 container image (`rockylinux/rockylinux:10.3`) on an x86_64 host, on 2026-12-06. Nothing was run on a Rocky VM, and nothing was run on a machine booted with `fips=1`. That is why the meta bars read like "Verified: Rocky 10.3 policy files and TLS handshakes, 2026-12-06" and never claim a VM run.

The image limits what we could capture, and the pages say so where it matters:

- It has no `openssl` command, no OpenSSH and no NSS tools. We captured the same library's behaviour through Python and the policy files instead. Where a lab step uses those commands, it is read-along and tells you which line or token to look for.
- FIPS results were captured with the FIPS policy set, not in FIPS mode.
- A container reads its host's kernel, so kernel-side lines came from kernel 6.18, not Rocky's 6.12.
- No package mirror was reachable, so nothing needed a download.

Where output on a page was not captured, it is either labelled "Example (illustrative)" or replaced by the line to look for. Where the public record stops, the text says so and stops with it.

**Start:** [60 · Four promises and one key cutter](60-four-promises-hashes-and-randomness.md)
