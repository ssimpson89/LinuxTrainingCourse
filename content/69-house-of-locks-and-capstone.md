---
title: "House of locks: every other place crypto lives on Rocky, plus the series capstone"
description: TLS and SSH are two doors of a house with many locks that share one key cutter. Name each lock's job, whether the crypto policy reaches it and its quantum exposure, prove it with one command, then audit your own host and fix seeded faults without weakening the policy.
---

# 69 · House of locks: every other place crypto lives on Rocky, plus the series capstone

<ul class="module-meta">
  <li>⏱ ~4 hours</li>
  <li>3 labs + capstone</li>
  <li>Builds on: 60 to 68, the whole series</li>
  <li>Environment: Tier A to D</li>
  <li>Verified: Rocky 10.3 policy files, package signatures and TLS handshakes, 2026-12-06</li>
</ul>

TLS and SSH are two doors. This house has ten more. Your disk, your password, every package you install, the boot chain, your Kerberos tickets, the DNS answers you trust and your VPN tunnels all use the same few tools, and all of them take their keys from one key cutter.

An auditor will not ask "is TLS post-quantum?". They will ask "is this machine ready?". By the end of this module you can walk through every door, say what it protects and what a large quantum computer would do to it, prove it with one command, and hand over a readiness report that you can defend line by line.

<div class="series-strip crypto-strip" data-here="1 2 3 4 5 6 rail" data-pq="2:holds 3:holds 4:hybrid 5:pending" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: all six boxes and the rail. Quantum: Exchange hybrid on, Sign in progress; Hash and MAC and Cipher hold. Before: post-quantum on Rocky (module 68). After: your own machines.*

!!! abstract "What you'll learn"
    - Name every place crypto lives on a Rocky 10 machine, beyond TLS and SSH, and the one command that shows each.
    - For any lock, say its promise and primitive, whether the crypto policy reaches it, and its quantum exposure.
    - Prove that changing the policy leaves existing hashes, disks and signatures alone.
    - Read the Kerberos, DNSSEC, Libreswan and RPM back-end files and say what changes between DEFAULT, FUTURE, FIPS and `NO-PQ`.
    - Explain why DNSSEC signs but hides nothing, why WireGuard ignores the policy, and why Secure Boot decides whether unsigned modules load.
    - Write `~/crypto-dossier/readiness.md` for your own host, find and fix six seeded faults with evidence, and defend a three-sentence "migrate first" recommendation.

## The big picture

### The whole house in one sentence

> TLS and SSH are two doors of a house with many locks that share one key cutter; for each lock, name the promise and the primitive, whether the policy governs it, its quantum exposure and one command that shows it, then audit your own host and fix faults without weakening the policy globally.

Everything below hangs off that sentence. A **lock** is any place where the machine uses cryptography: a disk header, a password hash, a signature on a package. The **key cutter** is the kernel's random generator from [module 60](60-four-promises-hashes-and-randomness.md#the-key-cutter-where-every-secret-starts). The **policy** is the crypto-policies rulebook from [module 63](63-rockys-crypto-stack.md#the-policy-fence-what-the-rulebook-cannot-reach). Step through the house below.

!!! analogy "Think of it like a house with many locks and one key cutter"
    A house has a front door and a back door, but also a safe, a filing cabinet, a garage and a letterbox with a seal on the post. Each has its own kind of lock, and every key was cut on the same machine. Checking the front door tells you nothing about the safe.

    **Where it breaks:** in a real house the owner fits every lock. On Rocky some locks were fitted by someone else long ago (a package signature, a firmware key), and some change their own rules when you change the rulebook, while others never read it.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m69-house.svg"
</div>
<figcaption>Twelve doors and one foundation. From step 2 on, the doors that do not belong to the step fade out.</figcaption>
</figure>

<div class="step" data-title="One key cutter" markdown>

Every key in the house is cut from the kernel's random generator: the LUKS volume key, the SSH host keys, each TLS session key, the salt in your password hash, the Kerberos session keys and a WireGuard tunnel's short-lived keys. If the cutter were predictable, every door would open. It is not a door you configure; it is the foundation. [[promise:secrecy]]

</div>

<div class="step" data-title="Inside the fence" markdown>

Six doors read the crypto policy: TLS, SSH, packages (through `rpm-sequoia`), Kerberos, DNSSEC (through BIND) and the IPsec half of VPN (through Libreswan). Change the policy and these change on their next start. The other doors never read it. [[fence:in]]

</div>

<div class="step" data-title="Harvest now, decrypt later" markdown>

Doors that agree on a key with classical public-key maths can be recorded today and opened by a future quantum computer: TLS, SSH, VPN tunnels, and Kerberos only when it logs in with certificates (PKINIT). TLS and SSH already use hybrid key exchange by default since Rocky 10.1. The VPN doors do not. [[pq:hndl]]

</div>

<div class="step" data-title="Future forgery" markdown>

Doors that check a classical signature could be fooled by a forged one once a quantum computer can recover private keys: packages, the boot chain, IMA, DNSSEC, the kernel's trusted keys, certificate logins in Kerberos, and the certificates and host keys behind TLS and SSH. These are still classical on Rocky 10.3. [[pq:forgery]]

</div>

<div class="step" data-title="No quantum exposure" markdown>

Disk encryption with AES-256 and password hashes only use symmetric tools, which a quantum computer weakens at most. Nothing to migrate. The TPM door stays unlit on purpose: its secret never leaves the chip, and we explain below why no single label fits. [[pq:neither]]

</div>

</div>

In words: twelve doors stand on one foundation, the key cutter. Six of them read the policy. TLS, SSH, VPN and certificate logins in Kerberos face harvest now, decrypt later. Packages, boot, IMA, DNSSEC, keyrings and the certificate side of TLS, SSH and Kerberos face future forgery. Disk and passwords face neither.

### The few things that solve most problems

The house itself is the table. One row per door, in the order this module walks through them.

| Door | Job and tool | Follows the policy? | Quantum exposure | One command | Go deep |
|---|---|---|---|---|---|
| Key cutter | [[promise:secrecy]] kernel random generator | [[fence:out]] | [[pq:neither]] | `cat /proc/sys/kernel/random/entropy_avail` | [60](60-four-promises-hashes-and-randomness.md#the-key-cutter-where-every-secret-starts) |
| Disk | [[promise:secrecy]] LUKS2, AES-XTS, argon2id | [[fence:out]] | [[pq:neither]] | `sudo cryptsetup luksDump DEVICE` | [10](10-lvm-raid-and-encryption.md#encryption-with-luks2), [61](61-symmetric-ciphers-and-aead.md#disks-are-different-luks2-and-xts) |
| Passwords | [[promise:integrity]] yescrypt hash | [[fence:out]] | [[pq:neither]] | `grep '^ENCRYPT_METHOD' /etc/login.defs` | [03](03-users-groups-and-sudo.md#reading-a-password-hash), [60](60-four-promises-hashes-and-randomness.md#password-hashing-make-every-guess-expensive) |
| Packages | [[promise:authenticity]] RSA OpenPGP signature | [[fence:in]] | [[pq:forgery]] | `rpm -q --qf '%{RSAHEADER:pgpsig}\n' bash` | [47](47-trust-signatures-and-keys.md) |
| Boot and modules | [[promise:authenticity]] RSA signatures, shim to modules | [[fence:out]] | [[pq:forgery]] | `mokutil --sb-state` | [29](29-secure-boot-and-drivers.md), [48](48-trust-secure-boot-and-reproducibility.md) |
| File integrity | [[promise:integrity]] IMA measurement, EVM | [[fence:out]] | [[pq:forgery]] | `sudo cat /sys/kernel/security/ima/policy` | [47](47-trust-signatures-and-keys.md#ima-file-signatures-present-then-absent) |
| TPM2 and Clevis | [[promise:secrecy]] a secret sealed to boot state | [[fence:out]] | not rated (see below) | `sudo clevis luks list -d DEVICE` | [30](30-network-bound-encryption.md#tpm2-unlock-only-on-this-machine-in-this-state) |
| Kerberos | [[promise:secrecy]] AES enctypes; PKINIT adds RSA or ECC | [[fence:in]] | [[pq:neither]] for tickets; [[pq:hndl]] and [[pq:forgery]] for PKINIT | `cat /etc/krb5.conf.d/crypto-policies` | [26](26-centralized-identity.md#kerberos-in-plain-english), [66](66-the-algorithm-catalog.md#kerberos-enctypes-per-policy) |
| DNSSEC | [[promise:authenticity]] signed DNS answers | [[fence:in]] | [[pq:forgery]] | `cat /etc/crypto-policies/back-ends/bind.config` | this module |
| VPN | [[promise:agreement]] Libreswan IKEv2, WireGuard | [[fence:in]] Libreswan, [[fence:out]] WireGuard | [[pq:hndl]] | `cat /etc/crypto-policies/back-ends/libreswan.config` | this module |
| Keyrings | [[promise:authenticity]] the kernel's trusted keys | [[fence:out]] | [[pq:forgery]] | `sudo keyctl list %:.builtin_trusted_keys` | [29](29-secure-boot-and-drivers.md#mok-your-own-key-in-the-chain) |
| TLS (front door) | [[promise:agreement]] `X25519MLKEM768` first | [[fence:in]] | [[state:hybrid]] | `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` | [64](64-tls-under-the-hood.md), [68](68-post-quantum-on-rocky.md) |
| SSH (front door) | [[promise:agreement]] `mlkem768x25519-sha256` first | [[fence:in]] | [[state:hybrid]] | `grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/opensshserver.config` | [65](65-ssh-under-the-hood.md#post-quantum-ssh-on-rocky-10), [68](68-post-quantum-on-rocky.md) |

To use the table, start from the door a question names ("is our VPN quantum-safe?") and read across: the job tells you which tool to look at, the fence column tells you whether the policy is the lever, and the command gives you evidence instead of an opinion.

### Words you'll see

| Term | Plain meaning |
|---|---|
| **Volume key** | The random key that really encrypts a LUKS disk. Your passphrase only unlocks a copy of it. |
| **Keyslot** | One locked copy of the volume key in the LUKS header. Each passphrase, TPM binding or Tang binding has its own. |
| **Lockdown** | A kernel mode, switched on by Secure Boot, that refuses unsigned modules and other ways to change the running kernel. |
| **MOK** | Machine Owner Key: your own key, enrolled through shim, that the kernel trusts for module signatures. |
| **`.platform`, `.machine`** | Kernel keyrings for keys that came from the firmware and from MOK. |
| **Taint** | A flag the kernel sets when something it cannot vouch for, such as an unsigned module, has loaded. |
| **IMA, EVM** | Integrity Measurement Architecture and Extended Verification Module: kernel features that hash files, and can check file signatures, before use. |
| **IMA arch policy** | A small IMA rule set the kernel loads by itself when Secure Boot is on. |
| **PCR** | A TPM register that holds a running hash of what booted. A sealed secret opens only when the PCRs match. |
| **Enctype** | Kerberos's name for a cipher plus an integrity check, such as `aes256-cts-hmac-sha384-192`. |
| **PKINIT** | Kerberos login with a certificate or smart card instead of a password. It uses RSA or elliptic-curve keys. |
| **DNSSEC validation** | Checking the signatures on DNS answers up to the root. Only a validating resolver does it. |
| **`delv`** | A DNS lookup tool from `bind-utils` that validates DNSSEC itself and tells you the result. |
| **IKEv2** | The key-exchange protocol of IPsec. Libreswan speaks it. |
| **Readiness report** | Your `readiness.md`: one row per door and endpoint with job, algorithm seen, policy, exposure and dated evidence. |

## The core skill: four questions for any lock

[[promise:secrecy]] [[promise:integrity]] [[promise:authenticity]] [[promise:agreement]]

Every door in this module, and every new one you meet at work, yields to the same four questions. Ask them in this order. Write the answer to each next to the command that proved it.

1. **Which promise, which tool?** Secrecy, integrity, authenticity or agreement, and the primitive that keeps it (cipher, hash, MAC, signature, key exchange).
2. **Who chooses the algorithm?** The crypto policy (inside the fence), the program's own config, the protocol itself, or a file on disk that was written years ago.
3. **What would a large quantum computer do?** Harvest now, decrypt later for key agreement; future forgery for signatures; neither for ciphers and hashes.
4. **Which command shows it?** One command, its output, today's date.

Here is the template applied to a door you met in [module 30](30-network-bound-encryption.md).

| Question | Clevis unlocking a LUKS2 root disk with the TPM |
|---|---|
| Promise and tool | Secrecy. The disk is AES-XTS. Clevis adds its own keyslot with a random passphrase, and the TPM seals that passphrase so it opens only if the boot PCRs match. |
| Who chooses | The LUKS2 header (written at `luksFormat`) and the Clevis binding (written at `clevis luks bind`). Not the policy. |
| Quantum | The data is AES-256 [[pq:neither]]. The TPM's own keys are RSA or ECC, but the sealed blob sits in the LUKS header and only this TPM, in this boot state, can open it. Nothing crosses a network, so there is no recording to harvest. |
| Command | `sudo clevis luks list -d DEVICE`, then `sudo cryptsetup luksDump DEVICE` for the token and keyslot. |

??? version "Rocky 9 vs 10: same house, different locks"
    The four questions are the same on Rocky 9; several answers are not. New passwords there get SHA-512 crypt (`$6$`), the sshd crypto include sits in `50-redhat.conf`, and the policy files differ in what they offer for post-quantum. Run the same commands on a Rocky 9 host rather than copying the Rocky 10 answers into its report.

### Practice: answer the four questions

Answer all four for each door before you open the answer.

??? question "A site-to-site WireGuard tunnel between two offices"
    ??? success "Answer"
        Agreement and secrecy: a Curve25519 key exchange, then ChaCha20-Poly1305 for the packets. The WireGuard protocol fixes every algorithm, so neither the policy nor its config file chooses them. The exchange is classical, so recordings are [[pq:hndl]] unless both ends set a `PresharedKey` that was shared out of band. Show it with `sudo wg show`, which prints `preshared key: (hidden)` on a peer that has one.

??? question "The signature on the `bash` package you just installed"
    ??? success "Answer"
        Authenticity: an RSA OpenPGP signature over the package header. The signer chose RSA; your host's policy only decides whether `rpm-sequoia` accepts it. A forged signature would need the private key, which Shor's algorithm could recover from the public key: [[pq:forgery]]. Show it with `rpm -q --qf '%{RSAHEADER:pgpsig}\n' bash`.

??? question "A Kerberos ticket for an NFS mount, after a password login"
    ??? success "Answer"
        Secrecy and integrity with symmetric AES enctypes; the ticket is encrypted with keys derived from passwords and service keytabs. The policy chooses the enctype list through `krb5.config`. Symmetric only, so [[pq:neither]], as long as the login did not use PKINIT. Show it with `klist -e`, which prints the enctype of each ticket.

## One key cutter feeds every door

[[promise:secrecy]] [[fence:out]] [[pq:neither]]

[Module 60](60-four-promises-hashes-and-randomness.md#the-key-cutter-where-every-secret-starts) showed the cutter itself. Here is what it cuts.

```mermaid
flowchart TB
    accTitle: One random generator feeds every lock in the house
    accDescr: The kernel random generator, reached through getrandom, supplies the LUKS volume key, password salts, SSH host keys, TLS session keys through OpenSSL's own generator, Kerberos session keys and WireGuard's per-handshake keys.
    R["Kernel random generator<br/>getrandom(), /dev/urandom"] --> L["LUKS volume key<br/>once, at luksFormat"]
    R --> S["Password salt<br/>every passwd"]
    R --> H["SSH host keys<br/>first boot"]
    R --> O["OpenSSL's DRBG<br/>seeded from the kernel"]
    O --> T["TLS session keys<br/>every connection"]
    R --> K["Kerberos session keys<br/>every ticket"]
    R --> W["WireGuard keys<br/>every handshake"]
```

The diagram shows one generator at the top and six consumers under it; one of them, OpenSSL's own generator, feeds TLS. Some draw once and keep the result for years (the volume key, the host keys); others draw for every connection or ticket. OpenSSL keeps its own generator but seeds it from the kernel, so the chain still ends at one place.

That is why the cutter matters more than any single lock. A good generator is the reason two LUKS disks formatted on the same machine still have different volume keys. It cannot help keys that were cut once and then copied: two VMs cloned from one template share its SSH host keys until you delete them and let each VM cut its own. The one real risk is early boot on a freshly cloned VM, before the generator is seeded, and `getrandom()` handles that by waiting.

The cutter has no quantum exposure. A quantum computer does not make well-seeded random output predictable. Post-quantum keys come from the same generator: ML-KEM key generation starts from two 32-byte random seeds.

## The doors, one by one

Each door below has the same shape: what it protects, what Rocky does, the trap learners fall into, and the module that goes deeper. The house table above is the summary; this is the detail.

### Disk: LUKS2

[[promise:secrecy]] [[fence:out]] [[pq:neither]]

A LUKS2 disk is encrypted with a random **volume key** that the generator cut once, at `luksFormat`. Your passphrase never touches the data. argon2id turns the passphrase into a key that opens one keyslot, and that keyslot holds a copy of the volume key. [Module 61](61-symmetric-ciphers-and-aead.md#disks-are-different-luks2-and-xts) has the picture; [module 10](10-lvm-raid-and-encryption.md#encryption-with-luks2) has the workflow.

What Rocky does: `cryptsetup` writes `aes-xts-plain64` with a 512-bit key (two AES-256 keys) and argon2id keyslots. The crypto policy does not touch either: LUKS encrypts through the kernel's crypto API, and the choice is written into the header at format time. On a host booted in FIPS mode, new keyslots use PBKDF2 instead of argon2id.

!!! pitfall "Changing the passphrase does not re-encrypt the disk"
    `cryptsetup luksChangeKey` rewraps one keyslot in seconds. The volume key, and so the data, stay as they were. If an old header backup and its old passphrase leaked, the attacker still has the volume key. To change the volume key itself you need `cryptsetup reencrypt`, which rewrites every sector.

The quantum verdict is easy. AES-256 with a random key has no public-key part for Shor's algorithm to attack, and Grover's algorithm leaves it with a large margin. LUKS needs nothing for the quantum turn.

<div class="quiz" data-answer="3" markdown>

A colleague says "LUKS encrypts the disk with my passphrase, so a long passphrase makes the data stronger". What is right?

- Correct: the passphrase is the encryption key
- Wrong: LUKS uses the passphrase only as a salt
- Wrong: a random volume key encrypts the data; the passphrase, through argon2id, only unlocks a keyslot holding a copy of it
- Wrong: LUKS stores the passphrase in the header

Right. A long passphrase makes guessing the keyslot expensive. It does not change the key that encrypts the sectors, which is why changing it is instant.

</div>

### Passwords: yescrypt in /etc/shadow

[[promise:integrity]] [[fence:out]] [[pq:neither]]

`/etc/shadow` does not hold encrypted passwords. It holds **hashes**: a salt, a cost setting and the output of a deliberately slow function. Login hashes what you typed with the same salt and compares. Nothing can be decrypted, because nothing was encrypted.

<!-- ev: m69cap cap1.sh (useradd demo69, chpasswd, getent shadow prefix before and after update-crypto-policies --set FUTURE) | observed | rockylinux/rockylinux:10.3 container, shadow-utils 4.15.0, 2026-12-06 -->
!!! evidence "Observed: new passwords on Rocky 10.3 get yescrypt, and the policy does not choose it"
    **Seen on:** the official Rocky 10.3 container image, x86_64, 2026-12-06. A test account `demo69` was given a password with `chpasswd`.

    ```console
    $ grep '^ENCRYPT_METHOD' /etc/login.defs
    ENCRYPT_METHOD YESCRYPT
    $ sudo awk -F: '$1=="demo69" {print substr($2,1,6)}' /etc/shadow
    $y$j9T
    ```

    `$y$` is yescrypt and `j9T` its default cost. Two other settings decide it too: the `pam_unix.so yescrypt` line that `authselect` writes, and `crypt_style` in `/etc/libuser.conf`. [Module 60](60-four-promises-hashes-and-randomness.md#reading-a-shadow-field) reads all three.

    **Check it yourself:** Lab 69.1 step 2, with your own account.

The trap: none of those settings is a crypto policy, so `update-crypto-policies --set FUTURE` does not change how passwords are hashed. Lab 69.3 proves it. Existing hashes also stay as they are until each user changes their password, because the system never knows the password otherwise.

<div class="quiz" data-answer="2" markdown>

An audit finding says "passwords in /etc/shadow are encrypted with a classical algorithm and must be migrated to post-quantum encryption". What do you answer?

- Agree: re-encrypt them with ML-KEM
- They are salted yescrypt hashes, not encryption; there is no key to recover, and a quantum computer could at most speed up guessing, where every guess still costs a full, slow yescrypt run
- Agree, but only for root's hash

Right. A password hash is a one-way function with a salt. The defence is cost per guess and a good password. There is no post-quantum migration to do.

</div>

### Packages: RPM signatures

[[promise:authenticity]] [[fence:in]] [[pq:forgery]]

Every Rocky package carries an OpenPGP signature over its main header, and that header holds the digests of the payload and of every file. [Module 47](47-trust-signatures-and-keys.md) takes it apart. Here the questions are which key signed it, which keys your host trusts, and what the policy allows.

<!-- ev: m69cap cap1.sh and cap2.sh (rpm -qa RSAHEADER census, gpg-pubkey packet decode) | observed | rockylinux/rockylinux:10.3 container, rpm 4.19.1.1, rpm-sequoia 1.10.2.3, 2026-12-06 -->
!!! evidence "Observed: every package in the 10.3 image is RSA-signed, and the image already trusts a post-quantum key"
    **Seen on:** the official Rocky 10.3 container image, x86_64, 2026-12-06.

    ```console
    $ rpm -q --qf '%{RSAHEADER:pgpsig}\n' bash
    RSA/SHA256, Wed May 21 13:19:52 2025, Key ID 5b106c736fedfc85
    $ rpm -qa --qf '%{RSAHEADER:pgpsig}\n' | grep -o 'Key ID .*' | sort | uniq -c
        137 Key ID 5b106c736fedfc85
    $ rpm -q gpg-pubkey --qf '%{NAME}-%{VERSION}-%{RELEASE}\n'
    gpg-pubkey-6fedfc85-682ae1a9
    gpg-pubkey-2ebba43f-6a7b0932
    ```

    All 137 installed packages carry one RSA signature from key `6fedfc85`. Decoding the two imported keys' first packets showed a version 4 RSA-4096 key created 2025-05-19 and a version 6 key created 2026-08-11 with OpenPGP algorithm number 31, the number the OpenPGP post-quantum draft (draft-ietf-openpgp-pqc) gives to ML-DSA-87 combined with Ed448. `%{SIGPGP:pgpsig}` printed `(none)`.

    **Check it yourself:** run the second command on your VM. One `Key ID` line means one signing key for everything installed.

So the verifying side is ready for a post-quantum signature and the signing side has not started. The policy is the third piece. RPM checks signatures through `rpm-sequoia`, which reads `/etc/crypto-policies/back-ends/rpm-sequoia.config`.

<div class="funnel" data-focus="3" role="group" aria-label="Packages: trusted, allowed, used" markdown>

1. **Trusted:** which keys this rpm database holds. `rpm -q gpg-pubkey --qf '%{NAME}-%{VERSION}-%{RELEASE}\n'`
2. **Allowed:** what the policy lets RPM accept. `grep -E '^(rsa2048|mldsa87-ed448|slhdsa128s) ' /etc/crypto-policies/back-ends/rpm-sequoia.config`
3. **Used:** what actually signed this package. `rpm -q --qf '%{RSAHEADER:pgpsig}\n' bash`

</div>

*The funnel narrows from every key you imported, to what the policy accepts, to the one signature on the package in front of you. Only the last level says what protected it.*

The policy line matters more than people expect, and in both directions:

| Policy | `rsa2048` | `mldsa87-ed448` (ML-DSA-87 with Ed448) | What it means for RPM |
|---|---|---|---|
| DEFAULT | always | always | RSA-2048 and up, and the post-quantum composites, are accepted |
| DEFAULT:NO-PQ | always | never | A package signed only with a post-quantum key would be refused |
| FUTURE | never | always | A third-party repository signed with RSA-2048 would be refused |
| FIPS (policy set, not FIPS mode) | always | always | Ed25519 and Ed448 are `never` here instead |

<!-- ev: crypto/captures/be/*/rpm-sequoia.config under DEFAULT, DEFAULT_NO-PQ, FUTURE, FIPS | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Read from `rpm-sequoia.config` under each policy in the 10.3 image. The package changelog dates the composite ML-DSA entries to September 2025, the 10.1 era, and SLH-DSA for Sequoia to July 2026, the 10.3 era. This changes when Rocky starts signing with a post-quantum key. Volatility: medium.

    **Re-check:** `grep -E '^(rsa2048|nistp256|ed25519|mldsa65-ed25519|mldsa87-ed448|slhdsa128s) ' /etc/crypto-policies/back-ends/rpm-sequoia.config`

Two lessons. `NO-PQ` is not only "turn off the hybrid key exchange"; it also stops RPM accepting post-quantum signatures, which matters on the day packages arrive signed that way. And FUTURE is not only "stricter TLS": by our reading of that line, a vendor repository signed with a 2048-bit RSA key would stop installing. Rocky's own key is RSA-4096, so Rocky packages still install under FUTURE; we checked the key size, not a FUTURE `dnf install`.

### Boot chain and kernel modules

[[promise:authenticity]] [[fence:out]] [[pq:forgery]]

Secure Boot is a chain of signatures: the firmware checks shim, shim checks GRUB and the kernel, and the kernel checks each module it loads. [Module 29](29-secure-boot-and-drivers.md) and [module 48](48-trust-secure-boot-and-reproducibility.md) walk the chain link by link. Every link is a classical signature today, and none of them reads the crypto policy: the keys live in firmware variables, in shim and in the kernel image.

```mermaid
flowchart TB
    accTitle: Who enforces module signatures
    accDescr: With Secure Boot on, the kernel enters lockdown and refuses unsigned modules. With Secure Boot off, the kernel still checks signatures but loads an unsigned module anyway and marks itself tainted.
    F["UEFI firmware: db keys"] --> S["shim: Rocky key plus your MOK keys"]
    S --> K["Kernel"]
    K --> Q{"Secure Boot on?"}
    Q -- "yes" --> L["Lockdown on"]
    L --> M["Signed by a trusted key: loads"]
    L --> U["Unsigned or unknown key: refused"]
    Q -- "no" --> T["Unsigned module loads; kernel tainted"]
```

Read it from the top. The firmware and shim establish which keys the kernel trusts. Whether a bad signature stops a module depends on one thing: Secure Boot. With it on, the kernel is in **lockdown** and refuses unsigned modules. With it off, the kernel still notices, loads the module, and records a **taint**.

<!-- ev: research data-at-rest dossier: upstream Rocky 10 kernel-x86_64 build config (MODULE_SIG=y, MODULE_SIG_ALL=y, MODULE_SIG_SHA512=y, MODULE_SIG_FORCE not set, LOCK_DOWN_IN_EFI_SECURE_BOOT=y) | inference | upstream source read 2026-12; not run on a Rocky kernel -->
!!! evidence "Our reading: Rocky's kernel signs every module but enforces only under Secure Boot"
    **Seen on:** the kernel build configuration in the upstream source that Rocky 10 rebuilds, read for this series in December 2026. It signs every module (`CONFIG_MODULE_SIG_ALL=y`) with an RSA key and SHA-512, does not set `CONFIG_MODULE_SIG_FORCE`, and sets `CONFIG_LOCK_DOWN_IN_EFI_SECURE_BOOT=y`. We did not boot a Rocky kernel for this page.

    **Check it yourself:** `grep -E 'MODULE_SIG_(FORCE|ALL|SHA512)|LOCK_DOWN_IN_EFI' /boot/config-$(uname -r)` and `modinfo -F sig_hashalgo xfs`. Look for `# CONFIG_MODULE_SIG_FORCE is not set` and a hash name such as `sha512`.

The trap is the word "only". Secure Boot does not mean "only Rocky's modules load". Any key you enrol as a MOK is trusted too, which is how [module 29](29-secure-boot-and-drivers.md#signing-a-module-yourself) signs a driver. And with Secure Boot off, nothing is refused at all.

<!-- ev: research data-at-rest dossier (Phoronix report of ML-DSA module signing in mainline Linux 7.0, February 2026) | reported | secondary source read in research, 2026-12; not checked against kernel.org -->
!!! evidence "Reported, not confirmed: upstream Linux has added ML-DSA module signing"
    **Seen on:** secondary reports read during research in December 2026, describing ML-DSA signatures for kernel modules merged upstream in early 2026. Rocky 10 runs a 6.12-based kernel, and its modules are RSA-signed by its build configuration.

    **Check it yourself:** `modinfo -F sig_hashalgo xfs` and `modinfo -F signer xfs` on your VM name the hash and the signing key's owner.

<div class="quiz" data-answer="3" markdown>

"Secure Boot is on, so only Rocky's own kernel modules can load." What is true?

- True: lockdown accepts only Rocky's key
- False: Secure Boot does not affect modules at all
- False: modules signed by any key the kernel trusts load, including MOK keys you enrolled
- True, unless the module is in `/lib/modules/extra`

Right. Lockdown refuses unsigned or untrusted modules. It trusts the built-in key and every key you enrolled through MOK, which is the whole point of MOK.

</div>

### File integrity: IMA and EVM

[[promise:integrity]] [[fence:out]] [[pq:forgery]]

**IMA** can hash files as they are opened and executed, keep a log of those hashes, extend them into a TPM PCR, and refuse files whose signatures do not match. **EVM** protects the file attributes IMA relies on. Rocky's kernel has both built in. What turns them on is an **IMA policy**.

With Secure Boot off, no policy is active. [Module 47](47-trust-signatures-and-keys.md#ima-file-signatures-present-then-absent) read an empty `/sys/kernel/security/ima/policy` on a Rocky 10.2 lab VM. With Secure Boot on, the kernel's build options load a small **arch policy** by itself: it measures modules and kexec kernels, and depending on the build it may also demand signatures on kexec kernels or on IMA policy updates. It still does not check ordinary files. We did not capture that policy on a Secure Boot VM; Lab 69.1 tells you what to look for.

The trap is reading absence as tampering. Rocky packages carried IMA file signatures until 2026-03-17 and none after that date, as module 47 measured. A package without them was signed after the cut. It was not altered.

### TPM2 and Clevis

[[promise:secrecy]] [[fence:out]]

The TPM can **seal** a secret: it releases it only when the boot measurements in chosen PCRs match the values at sealing time. Clevis uses that to unlock a LUKS2 disk at boot without a passphrase, by storing a sealed secret in a LUKS2 token and opening its own keyslot. [Module 30](30-network-bound-encryption.md#tpm2-unlock-only-on-this-machine-in-this-state) binds and breaks one.

Which quantum label? None fits neatly. The TPM uses RSA or elliptic-curve keys inside the chip, but the sealed secret is released only by that chip, to that boot state. A recording of the boot gives an attacker nothing, and the data behind it is AES-256. We leave it "not rated" in this module and say why, rather than force a chip onto it. The practical risk is the usual one: a PCR 7 binding can stop unlocking after a shim or firmware update, which is a [module 30](30-network-bound-encryption.md#choosing-a-pcr-policy) problem, not a quantum one.

### Kerberos

[[promise:secrecy]] [[promise:integrity]] [[fence:in]]

Kerberos tickets use only symmetric crypto. Their algorithms are **enctypes**, and the policy chooses them through `krb5.config`, which `/etc/krb5.conf.d/crypto-policies` points to.

<!-- ev: m69cap cap1.sh and cap3.sh (ls -l /etc/krb5.conf.d, krb5.config under DEFAULT and FUTURE, rpm -q --changelog krb5-libs) | observed | rockylinux/rockylinux:10.3 container, krb5-libs 1.21.3-11.el10_3.2, 2026-12-06 -->
!!! evidence "Observed: four AES enctypes by default, one under FUTURE, and no RC4 session keys"
    **Seen on:** the official Rocky 10.3 container image, 2026-12-06.

    ```console
    $ ls -l /etc/krb5.conf.d/
    total 0
    lrwxrwxrwx 1 root root 42 Nov  3 00:00 crypto-policies -> /etc/crypto-policies/back-ends/krb5.config
    $ cat /etc/krb5.conf.d/crypto-policies
    [libdefaults]
    permitted_enctypes = aes256-cts-hmac-sha384-192 aes128-cts-hmac-sha256-128 aes256-cts-hmac-sha1-96 aes128-cts-hmac-sha1-96
    ```

    Under FUTURE the same file lists only `aes256-cts-hmac-sha384-192` and adds `pkinit_dh_min_bits=4096`. The `krb5-libs` changelog has an entry dated 2025-04-28, before Rocky 10.0 shipped: "Don't issue RC4 session keys by default".

    **Check it yourself:** `cat /etc/krb5.conf.d/crypto-policies` and `rpm -q --changelog krb5-libs | grep -i rc4`.

Two traps live here. First, `AD-SUPPORT` does not turn on RC4. On Rocky 10.3 it adds `aes256-cts-hmac-sha1-96`, which DEFAULT already allows, so it only matters on FIPS and FUTURE. RC4 comes back only with `AD-SUPPORT-LEGACY`, as [module 66](66-the-algorithm-catalog.md#kerberos-enctypes-per-policy) showed in its matrix.

Second, "Kerberos has no quantum exposure" is true only for password logins. **PKINIT** logs in with a certificate or a smart card, and uses RSA or elliptic-curve keys to sign the request and to deliver the reply key. A forged signature is a future forgery; a recorded Diffie-Hellman exchange could, in principle, be opened later. FUTURE raises `pkinit_dh_min_bits` to 4096, which helps against classical attacks and does nothing against a quantum one. If your estate uses smart-card logins, Kerberos belongs in both quantum bins.

<div class="quiz" data-answer="2" markdown>

An Active Directory domain still has accounts with only RC4 keys. A colleague sets `DEFAULT:AD-SUPPORT`. What happens on Rocky 10.3?

- RC4 is allowed again
- Nothing changes for RC4; `AD-SUPPORT` adds only an AES-SHA1 enctype that DEFAULT already allows
- Kerberos stops working, because `AD-SUPPORT` removes AES

Right. RC4 needs `AD-SUPPORT-LEGACY`, and the right fix is to rekey those accounts with AES so you never need it.

</div>

### DNSSEC

[[promise:authenticity]] [[fence:in]] [[pq:forgery]]

**DNSSEC** adds signatures to DNS answers so a resolver can prove an answer came from the zone's owner. It does not hide anything: the question and the answer still cross the network in clear text. Hiding DNS is a different tool, DNS over TLS.

On Rocky, the policy reaches DNSSEC through BIND's `bind.config`, which lists algorithms a validating BIND must not trust.

<!-- ev: crypto/captures/be/{DEFAULT,FUTURE,FIPS,LEGACY}/bind.config | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: DEFAULT distrusts SHA-1 and older DNSSEC algorithms; FUTURE also distrusts ECDSA"
    **Seen on:** the official Rocky 10.3 container image, 2026-12-06.

    ```console
    $ cat /etc/crypto-policies/back-ends/bind.config
    disable-algorithms "." {
    RSAMD5;
    RSASHA1;
    NSEC3RSASHA1;
    DSA;
    NSEC3DSA;
    ECCGOST;
    };
    disable-ds-digests "." {
    SHA-1;
    GOST;
    };
    ```

    Under FUTURE the list also has `ECDSAP256SHA256` and `ECDSAP384SHA384`. Under the FIPS policy (set in a container, not FIPS mode) it has `ED25519` and `ED448` instead. LEGACY drops the `RSASHA1` lines and `SHA-1` from the list.

    **Check it yourself:** `cat /etc/crypto-policies/back-ends/bind.config` on your VM, then again after Lab 69.3 sets FUTURE.

Our reading of the FUTURE line, which we did not test: a validating BIND on FUTURE would treat zones signed only with ECDSA P-256, one of the most common DNSSEC algorithms, as if they were unsigned. That is a quiet downgrade, not an error.

The bigger trap is assuming your host validates at all. A default Rocky 10 install sends DNS queries to whatever resolver DHCP or your connection profile named. It does not run a validating resolver, so `bind.config` matters only on hosts that run BIND as a resolver. Lab 69.2 shows the difference with `delv`, which validates by itself.

<div class="quiz" data-answer="3" markdown>

"We turned on DNSSEC for our zone, so our DNS traffic is encrypted and every Rocky host checks it." What is right?

- Both halves are right
- The traffic is encrypted, but hosts do not check it
- Neither: DNSSEC signs answers and hides nothing, and a default Rocky host does not validate; only a validating resolver does
- The traffic is not encrypted, but every host checks the signatures

Right. Signing protects authenticity for whoever validates. For privacy you need DNS over TLS; for validation you need a validating resolver on the path you trust.

</div>

### VPN: Libreswan and WireGuard

[[promise:agreement]] [[promise:secrecy]] [[pq:hndl]]

A VPN does two jobs: agree on keys (IKEv2 for IPsec, the Noise handshake for WireGuard), then encrypt every packet. The key agreement is the part a recording can attack later, so VPNs are a harvest-now door.

**Libreswan** reads the policy. Its back-end sets the default proposals for every connection.

<div class="decode" role="group" aria-label="aes_gcm256-sha2_512+sha2_256-dh19 decoded">
<span data-slot="cipher" data-note="AES-256 in GCM mode">aes_gcm256</span>-<span data-slot="hash" data-note="PRF: SHA-512 or SHA-256">sha2_512+sha2_256</span>-<span data-slot="kex" data-note="group 19: ECDH on P-256">dh19</span>
</div>

*Read as: an IKEv2 proposal with AES-256-GCM, a SHA-2 pseudo-random function and key exchange group 19, elliptic-curve Diffie-Hellman on P-256. Classical, so a recorded handshake is exposed to Shor's algorithm.*

<!-- ev: crypto/captures/be/*/libreswan.config (DEFAULT, DEFAULT_TEST-PQ, FUTURE, FIPS, LEGACY) | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: no policy file on Rocky 10.3 offers ML-KEM to Libreswan"
    **Seen on:** `libreswan.config` under DEFAULT, LEGACY, FUTURE, the FIPS policy, `DEFAULT:NO-PQ` and `DEFAULT:TEST-PQ` in the official Rocky 10.3 container image, 2026-12-06. Under DEFAULT each IKE proposal ends in the groups `dh19+dh14+dh31+dh21+dh20+dh15+dh16+dh18`: P-256, 2048-bit MODP, Curve25519, P-521, P-384 and three larger MODP groups. The ESP line still allows SHA-1 integrity (`aes256-sha2_512+sha1+sha2_256`). No file, not even TEST-PQ, mentions ML-KEM. Under FUTURE the IKE lines carry no key-exchange group at all.

    **Check it yourself:** `grep -o 'dh[0-9]*' /etc/crypto-policies/back-ends/libreswan.config | sort -u` and `grep -c -i mlkem /etc/crypto-policies/back-ends/libreswan.config`.

<!-- ev: research crypto-stack dossier (Libreswan 5.4 IKEv2 ML-KEM in Rocky 10.3, confidence likely; configuration syntax not verified) | reported | secondary sources read in research, 2026-12 -->
!!! evidence "Reported, not confirmed: Libreswan in Rocky 10.3 can do ML-KEM in IKEv2 when you configure it"
    **Seen on:** release coverage of Rocky 10.3 read during research, December 2026. It describes ML-KEM key exchange for IKEv2 in Libreswan 5.4 as available on request, not on by default. We did not install Libreswan or test a connection, and we do not print a configuration line we have not seen work.

    **Check it yourself:** `rpm -q libreswan`, then read the `ike=` section of [[man:ipsec.conf(5)]] on your VM for ML-KEM names. Test it between two lab VMs before any production tunnel.

What FUTURE does to Libreswan is our open question. The IKE lines with no group could mean Libreswan's own defaults apply, or that no proposal matches; we did not run it. Treat FUTURE on an IPsec gateway as a lab test first, like everywhere else.

**WireGuard** is the other VPN. Its protocol fixes every algorithm: the Noise IK handshake with Curve25519, ChaCha20-Poly1305 for packets, BLAKE2s for hashing. There is nothing to negotiate, so there is nothing for a policy to choose, and crypto-policies does not configure it. Its one post-quantum lever is the optional `PresharedKey`: a 256-bit secret mixed into every handshake. If both ends got that key out of band, a recorded handshake cannot be opened by breaking Curve25519 alone.

<div class="quiz" data-answer="2" markdown>

The policy on two Rocky 10.3 gateways is FUTURE. Is their WireGuard tunnel now post-quantum?

- Yes: FUTURE is post-quantum only
- No: WireGuard ignores the policy; its handshake is classical Curve25519, and only a pre-shared key shared out of band adds post-quantum protection
- Yes, but only after `systemctl restart wg-quick@wg0`

Right. The policy fence does not reach WireGuard. `sudo wg show` shows whether each peer has a preshared key.

</div>

### Kernel keyrings

[[promise:authenticity]] [[fence:out]] [[pq:forgery]]

The kernel keeps its own trust anchors in named **keyrings**. `.builtin_trusted_keys` holds the keys compiled into the kernel, including the one that signed its modules. `.secondary_trusted_keys` can take more at run time. `.platform` and `.machine` hold keys from the firmware and from MOK. `.blacklist` holds revoked hashes and keys. This is the trust store the boot door uses, and it has nothing to do with the policy or with `/etc/pki`.

`sudo keyctl list %:.builtin_trusted_keys` should show one or more `asymmetric:` entries naming Rocky's kernel signing key, the key that signed every module on the box. `%:.platform` and `%:.machine` hold firmware and MOK keys; which of the two holds an enrolled MOK depends on kernel options, and we did not capture it on a Secure Boot VM.

Every key on these rings is RSA or elliptic-curve today: a future forgery door. Replacing them is the boot chain's migration, and it starts outside Rocky, in firmware and in shim.

## The policy fence, door by door

[[fence:in]] [[fence:out]]

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m69-fence-doors.svg"
</div>
<figcaption markdown>Six doors read the rulebook. Seven never do. None of them rewrites what is already on disk.</figcaption>
</figure>

The figure puts the rulebook above a fenced yard holding TLS, SSH, packages, Kerberos, DNSSEC and IPsec, and seven doors outside it with dashed outlines: disk, passwords, boot, IMA, TPM, WireGuard and keyrings. The note at the bottom is the part people forget: a policy change never re-hashes, re-encrypts or re-signs anything.

Inside the fence, the four policies differ in ways module 66 did not cover. This matrix shows the non-TLS doors.

<div class="matrix" data-pick data-title="Other doors by policy, Rocky 10.3" markdown>

| Setting | LEGACY | DEFAULT | DEFAULT:NO-PQ | FUTURE | FIPS |
|---|---|---|---|---|---|
| Kerberos `aes256-cts-hmac-sha1-96` | Allowed | Allowed | Allowed | Off | Off |
| DNSSEC `RSASHA1` | Allowed | Off | Off | Off | Off |
| DNSSEC `ECDSAP256SHA256` | Allowed | Allowed | Allowed | Off | Allowed |
| IKE group `dh31` (Curve25519) | Allowed | Allowed | Allowed | n/a, no group in the file | Off |
| IKE ML-KEM | Off, not in the file | Off, not in the file | Off, not in the file | Off, not in the file | Off, not in the file |
| RPM `rsa2048` | Allowed | Allowed | Allowed | Off | Allowed |
| RPM `mldsa87-ed448` | Allowed | Allowed | Off | Allowed | Allowed |

<div class="matrix__src" markdown>

- **Kerberos `aes256-cts-hmac-sha1-96`**: the `permitted_enctypes` line of `krb5.config`. Re-check: `cat /etc/crypto-policies/back-ends/krb5.config`
- **DNSSEC `RSASHA1`**: the `disable-algorithms` block of `bind.config`; LEGACY is the only policy that leaves it out. Re-check: `cat /etc/crypto-policies/back-ends/bind.config`
- **DNSSEC `ECDSAP256SHA256`**: the same block. Only FUTURE lists it. The FIPS column was captured with the FIPS policy set, not in FIPS mode.
- **IKE group `dh31` (Curve25519)**: the `ike=` lines of `libreswan.config`. FIPS drops Curve25519; FUTURE lists no group, so Libreswan's own defaults or a refusal decide, and we did not test which. Re-check: `grep -o 'dh[0-9]*' /etc/crypto-policies/back-ends/libreswan.config | sort -u`
- **IKE ML-KEM**: no policy file mentions it, TEST-PQ included. Re-check: `grep -c -i mlkem /etc/crypto-policies/back-ends/libreswan.config`
- **RPM `rsa2048`**: `rpm-sequoia.config`. FUTURE sets it to `never`. Re-check: `grep '^rsa2048' /etc/crypto-policies/back-ends/rpm-sequoia.config`
- **RPM `mldsa87-ed448`**: the same file. `NO-PQ` sets every post-quantum signature to `never`. Re-check: `grep '^mldsa' /etc/crypto-policies/back-ends/rpm-sequoia.config`

</div>

</div>

<!-- ev: crypto/captures/be/{LEGACY,DEFAULT,DEFAULT_NO-PQ,FUTURE,FIPS}/{krb5,bind,libreswan,rpm-sequoia}.config | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Every cell was read from the generated back-end files in the 10.3 image under each policy. These files change with `crypto-policies` updates, usually at a minor release. Volatility: medium.

    **Re-check:** `rpm -q crypto-policies`, then the Re-check command of each row.

Now the claim from the figure, proved. We created an account, noted its hash and a package signature, switched to FUTURE, and looked again.

<!-- ev: m69cap cap1.sh (shadow prefix and sha256 of the hash field, rpm RSAHEADER of bash, before and after update-crypto-policies --set FUTURE) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: switching to FUTURE changed no hash and no signature"
    **Seen on:** the official Rocky 10.3 container image, 2026-12-06. `hashfp` is the first 16 hex digits of the SHA-256 of the whole shadow hash field, so the field itself is not printed.

    ```text
    before: prefix=$y$j9T hashfp=1b2eb6133f8a137c policy=DEFAULT
    before: bash sig=RSA/SHA256, Wed May 21 13:19:52 2025, Key ID 5b106c736fedfc85
    Setting system policy to FUTURE
    Note: System-wide crypto policies are applied on application start-up.
    It is recommended to restart the system for the change of policies
    to fully take place.
    after:  prefix=$y$j9T hashfp=1b2eb6133f8a137c policy=FUTURE
    after:  bash sig=RSA/SHA256, Wed May 21 13:19:52 2025, Key ID 5b106c736fedfc85
    ```

    The policy changed; the stored hash and the package signature did not. A LUKS header behaves the same way; we could not show it in a container, and Lab 69.3 adds it on a VM.

    **Check it yourself:** Lab 69.3.

## Quantum exposure, door by door

[[pq:hndl]] [[pq:forgery]] [[pq:neither]]

[Module 67](67-the-quantum-threat-and-pqc.md#the-core-skill-harvest-forgery-or-neither) taught the three bins. Here is the whole house sorted into them.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m69-three-bins.svg"
</div>
<figcaption markdown>Three bins. Only the TLS and SSH key exchanges are already hybrid on Rocky 10.3.</figcaption>
</figure>

The first bin holds the key exchanges: TLS and SSH, which are hybrid by default since Rocky 10.1, then IPsec, WireGuard and PKINIT, which are still classical. The second holds every signature that a machine trusts for a long time, all still classical and in progress. The third holds the symmetric doors, which need nothing.

Harvest now, decrypt later: act first, because the recording is being made today.

| Door | What a recorder keeps | Rocky 10.3 by default | Your lever |
|---|---|---|---|
| TLS | The handshake and every record | [[state:hybrid]] `X25519MLKEM768` | Keep DEFAULT; prove it per service ([module 68](68-post-quantum-on-rocky.md)) |
| SSH | The key exchange and the session | [[state:hybrid]] `mlkem768x25519-sha256` | Keep DEFAULT; check old peers with `ssh -v` |
| IPsec (Libreswan) | IKEv2 exchange and ESP packets | [[state:classical]] ECDH and MODP groups | Plan an ML-KEM opt-in after lab testing |
| WireGuard | The Noise handshake and packets | [[state:classical]] Curve25519 | Add a `PresharedKey` shared out of band |
| Kerberos with PKINIT | The certificate login exchange | [[state:classical]] RSA or ECC | Inventory smart-card logins; follow upstream work |

Future forgery: act early for long-lived keys, because new keys must reach every verifier first.

| Door | What a forger would need | Rocky 10.3 by default | What exists today |
|---|---|---|---|
| Packages | Rocky's RSA signing key | [[state:pending]] RSA-signed; a post-quantum key already imported | `rpm-sequoia` accepts ML-DSA composites and SLH-DSA |
| Boot chain and keyrings | Firmware, shim or kernel signing keys | [[state:classical]] RSA | Nothing on Rocky 10 |
| IMA | The IMA signing key | [[state:classical]] no signatures after 2026-03-17 | Nothing to verify on new packages |
| DNSSEC | A zone's signing key | [[state:classical]] RSA, ECDSA or EdDSA | No post-quantum DNSSEC algorithm in the policy |
| TLS and SSH certificates, host keys | The server's private key, during a live connection | [[state:classical]] | ML-DSA allowed in TLS signatures; certificates rare |

What changed for these doors in each Rocky 10 release:

| Release | Packages (RPM) | Kerberos, DNSSEC and IPsec |
|---|---|---|
| 10.0 | Classical signatures only | RC4 session keys already not issued by default; nothing post-quantum |
| 10.1 | Composite ML-DSA accepted in every policy, even under `NO-PQ` | Unchanged |
| 10.2 | Unchanged | Unchanged |
| 10.3 | SLH-DSA added for Sequoia; `NO-PQ` now refuses post-quantum signatures in RPM | Libreswan ML-KEM reported as opt-in; no policy file offers it |

<!-- ev: crypto/captures/cp-changelog.txt and krb5-libs changelog (m69cap cap3.sh) mapped to minors by date; 10.3 row from captures/be/* | inference | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: release boundaries come from changelog dates; the 10.3 row is observed"
    **Seen on:** the `crypto-policies` and `krb5-libs` changelogs in the Rocky 10.3 image, 2026-12-06. The entries are "rpm-sequoia: enable MLDSA65-ED25519 and MLDSA87-ED448 in all policies" and "force enable all PQ algorithms for now" (2025-09-05), "rpm-sequoia: revert force-enabling PQ algorithms" (2026-05-25) and "sequoia: add support for SLH-DSA" (2026-07-31). Which minor release first shipped each one is our reading of those dates. The 10.3 row matches the generated files we read.

    **Check it yourself:** `rpm -q --changelog crypto-policies | grep -i -E 'sequoia|pq' | head`

<div class="quiz" data-answer="2" markdown>

Sort these by what they do: LUKS2 data, a `/etc/shadow` entry, an RPM header signature. Which line is right?

- Encrypt, encrypt, sign
- Encrypt, hash, sign
- Hash, hash, sign
- Encrypt, hash, hash

Right. LUKS encrypts with AES-XTS. Shadow stores a salted hash. RPM signs a header that holds digests. Only the last one has a public-key part, so only the last one is a quantum migration item.

</div>

<div class="quiz" data-answer="3" markdown>

A vendor scanner gives a Rocky 10.3 host a green "post-quantum ready" badge because its TLS port negotiates `X25519MLKEM768`. What is missing from that verdict?

- Nothing: TLS is the only door that matters
- Only SSH
- Every other door: VPN key exchange, package and boot signatures, DNSSEC, certificate logins, and the clients and peers this host talks to
- AES-256 for the disks

Right. A scanner sees the doors it can knock on from outside. Readiness is a statement about every door and every peer, with dated evidence for each.

</div>

## Worked stories

### An unsigned module loads on one box and is refused on another

**Symptom.** A monitoring agent ships its own kernel module. On `web1` it loads. On `web2`, built from the same kickstart, `modprobe` fails with `Key was rejected by service`.

**Evidence.**

```bash
mokutil --sb-state  # (1)!
sudo journalctl -k -b | grep -i -E 'taint|module verification'  # (2)!
modinfo -F signer agentmod  # (3)!
```

1. On `web1` look for `SecureBoot disabled`; on `web2`, `SecureBoot enabled`.
2. On `web1` look for a line saying module verification failed and the kernel is tainted. That is the kernel loading it anyway.
3. An empty answer means the module carries no signature.

**Reasoning.** Rocky's kernel checks every module's signature, but refuses a bad one only in lockdown, and lockdown comes from Secure Boot. `web1` was installed with Secure Boot off in the VM settings. Both boxes have the same kernel; only the firmware setting differs.

**Fix.** Do not turn Secure Boot off on `web2`. Sign the module with your own key and enrol that key as a MOK, as [module 29](29-secure-boot-and-drivers.md#signing-a-module-yourself) does, or get a signed build from the vendor. Then turn Secure Boot on for `web1` too, so the fleet behaves the same.

**Check.** `modinfo -F signer agentmod` names your key, and the module loads on both boxes with no taint line in the kernel log.

### "Is our VPN quantum-safe?"

**Symptom.** An auditor asks the question about two links: an IPsec tunnel from Libreswan on Rocky 10.3 to the head office, and a WireGuard tunnel to a small branch.

**Evidence.** `grep -c -i mlkem /etc/crypto-policies/back-ends/libreswan.config` prints `0`, and the IPsec connection's own file sets no `ike=` line, so the policy's proposals apply. `sudo wg show` prints no `preshared key` line for the branch peer.

**Reasoning.** Both key exchanges are classical: ECDH or MODP for IKEv2, Curve25519 for WireGuard. The ciphers (AES-GCM, ChaCha20-Poly1305) are fine. So both links are harvest-now doors, and the TLS and SSH hybrids that are on by default do nothing for them.

**Fix.** For WireGuard, generate a pre-shared key with `wg genpsk`, carry it to the branch out of band, and set it on both ends. For IPsec, test the ML-KEM opt-in between two lab VMs first, using the syntax your installed Libreswan documents; then roll it out link by link. Write a dated row for each link in the readiness report, including "classical until DATE".

**Check.** Re-run the inventory row: `sudo wg show` lists `preshared key: (hidden)` for the branch, and the IPsec log for the head office names an ML-KEM key exchange in the negotiated proposal.

??? question "Diagnose it: your turn"
    A Rocky 10.3 file server uses Kerberos for NFS. After someone set `FUTURE` "for quantum safety", Windows clients in the Active Directory domain cannot mount shares, and Linux clients with smart cards cannot log in. Which two back-end lines do you read, what do you expect each to say, and what is the scoped fix?

    ??? success "Answer"
        Read `cat /etc/krb5.conf.d/crypto-policies`. Under FUTURE it lists only `aes256-cts-hmac-sha384-192`, which many AD domains do not issue, so the SHA-1 AES enctypes they use are refused. The same file sets `pkinit_dh_min_bits=4096`, which smart-card clients that offer smaller groups do not meet. FUTURE did nothing for quantum safety here: Kerberos tickets are symmetric, and PKINIT stays classical under every policy. The scoped fix is to go back to DEFAULT (or to `FUTURE:AD-SUPPORT` if FUTURE is required for other reasons and the domain uses AES-SHA1), and to test the smart-card clients before changing the PKINIT setting again.

## Labs

!!! lab "Lab 69.1: One command per door"

    - **Tier** A: one Rocky 10 VM with sudo; Secure Boot on is better but not required
    - **Status** Tested partly
    - **Time** about 30 minutes
    - **Hardware** any Rocky 10 VM; the disk image from module 61 Lab 4 if you kept it
    - **Tested on** Rocky 10.3 official container, 2026-12-06: steps 1, 3 and 7 were run (step 1 for a test account); steps 2 and 4 to 6 need a booted VM with `cryptsetup` and a Rocky kernel and are read-along. On a Rocky 10.3 cloud VM on 2026-12-07, step 1 printed `256` and `ENCRYPT_METHOD YESCRYPT` (the cloud user's hash field was `!`, a locked password, so no prefix), `bash` carried one RSA OpenPGP signature from key `6fedfc85`, and `cryptsetup` was not installed. The step 2 values come from module 61 Lab 4, run on a Rocky 10.3 VM on 2026-12-07
    - **Promise** [[promise:secrecy]] [[promise:integrity]] [[promise:authenticity]] [[promise:agreement]]

    **Goal:** Walk every door of your own house and write down what each one uses today.

    **You'll need:** `cryptsetup`, `mokutil`, `keyutils` and `kmod`. Install any that are missing with `sudo dnf -y install cryptsetup mokutil keyutils kmod`.

    1. The key cutter and the passwords:

        ```bash
        cat /proc/sys/kernel/random/entropy_avail
        grep '^ENCRYPT_METHOD' /etc/login.defs
        sudo awk -F: -v u="$USER" '$1==u {print substr($2,1,6)}' /etc/shadow
        ```

        Look for `256`, `ENCRYPT_METHOD YESCRYPT` and `$y$j9T`. An account created on Rocky 9 may still show `$6$`. A cloud image user that logs in only with a key shows `!` instead: it has no password at all.

    2. The disk. Reuse the file from module 61 Lab 4, or skip this step:

        ```bash
        LOOP=$(sudo losetup -j ~/m61/disk.img | cut -d: -f1)
        [ -n "$LOOP" ] || LOOP=$(sudo losetup -f --show ~/m61/disk.img)
        sudo cryptsetup luksDump "$LOOP" | grep -E 'cipher:|Key:|PBKDF:'
        ```

        Look for `cipher: aes-xts-plain64`, `Key: 512 bits` and `PBKDF: argon2id`. That is what module 61 Lab 4 printed on a Rocky 10.3 VM on 2026-12-07, after `sudo dnf install cryptsetup` (the cloud image does not ship it). The same dump showed `Time cost: 4` and `Memory: 676436` (KiB) on a 4 GB VM; the memory figure scales with the machine.

    3. The packages:

        ```bash
        rpm -q --qf '%{RSAHEADER:pgpsig}\n' bash
        rpm -qa --qf '%{RSAHEADER:pgpsig}\n' | grep -o 'Key ID .*' | sort | uniq -c
        ```

        Look for `RSA/SHA256` and one `Key ID` line covering every installed package, unless you added third-party repositories.

    4. The boot chain and modules:

        ```bash
        mokutil --sb-state
        modinfo -F signer xfs
        modinfo -F sig_hashalgo xfs
        ```

        Look for `SecureBoot enabled` or `disabled`, a signer name that mentions Rocky, and a hash name.

    5. The keyrings and IMA. Compare the IMA policy with the Secure Boot state from step 4:

        ```bash
        sudo keyctl list %:.builtin_trusted_keys
        sudo cat /sys/kernel/security/ima/policy
        ```

        With Secure Boot off, expect an empty IMA policy. With it on, expect a few `measure` lines for modules and kexec kernels, perhaps an `appraise` line, and nothing about ordinary files.

    6. Optional, if you have a Clevis-bound disk from module 30: `sudo clevis luks list -d DEVICE`. Look for `tpm2` or `tang` and the PCR list.

    7. The doors inside the fence that are not TLS or SSH:

        ```bash
        cat /etc/krb5.conf.d/crypto-policies
        cat /etc/crypto-policies/back-ends/bind.config
        grep -c -i mlkem /etc/crypto-policies/back-ends/libreswan.config
        ```

        Look for four AES enctypes and no `arcfour`, `RSASHA1` in the disabled DNSSEC list, and `0` lines mentioning ML-KEM.

    **Check your work:** you have one line per door: the door, the algorithm you saw, and the command. Steps 1, 3 and 7 match the evidence boxes above on a stock Rocky 10.3 host.

    ??? success "What just happened?"
        You proved, rather than assumed, which tool guards each door. Three doors (key cutter, disk, passwords) never read the policy and need nothing for the quantum turn. Four (packages, boot, IMA, keyrings) are classical signatures. The VPN back-end has no post-quantum option in any policy. That list is the skeleton of the capstone's readiness report.

    **Clean up:** this is the last module that uses the module 61 image. `sudo losetup -d "$LOOP"; rm -f ~/m61/disk.img`

Drill the tour before you run it on a real machine. Every output below was captured on Rocky 10.3.

<div class="terminal-sim" data-title="Walk the house" data-prompt="[alex@rocky-lab ~]$ " markdown>

<div class="task" data-expect="grep '^ENCRYPT_METHOD' /etc/login.defs||grep ^ENCRYPT_METHOD /etc/login.defs||grep ENCRYPT_METHOD /etc/login.defs" data-hint="grep for ENCRYPT_METHOD in /etc/login.defs." markdown>

**Step 1.** Which hash do new passwords get from the shadow-utils tools?

```text
ENCRYPT_METHOD YESCRYPT
```

</div>

<div class="task" data-expect="rpm -q --qf '%{RSAHEADER:pgpsig}\n' bash" data-hint="Ask rpm -q for the RSAHEADER tag of bash, rendered with :pgpsig, followed by \n." markdown>

**Step 2.** Who signed `bash`, and with what?

```text
RSA/SHA256, Wed May 21 13:19:52 2025, Key ID 5b106c736fedfc85
```

</div>

<div class="task" data-expect="grep -c -i mlkem /etc/crypto-policies/back-ends/libreswan.config||grep -ci mlkem /etc/crypto-policies/back-ends/libreswan.config||grep -c mlkem /etc/crypto-policies/back-ends/libreswan.config" data-hint="Count lines matching mlkem, ignoring case, in /etc/crypto-policies/back-ends/libreswan.config with grep -c -i." markdown>

**Step 3.** Does the Libreswan back-end offer ML-KEM?

```text
0
```

</div>

</div>

!!! lab "Lab 69.2: DNSSEC is signing, not secrecy"

    - **Tier** A: one Rocky 10 VM with internet access
    - **Status** Tested
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM that can reach public DNS
    - **Tested on** Rocky 10.3 cloud VM, 2026-12-07: steps 2 to 5 ran as shown, with `bind-utils` installed
    - **Promise** [[promise:authenticity]]

    **Goal:** Watch a DNSSEC validation succeed, see that the answer was never hidden, and find out whether your own resolver validates.

    1. Install the tools:

        ```bash
        sudo dnf -y install bind-utils
        ```

    2. Let `delv` validate a zone that is known to be signed:

        ```console
        $ delv isc.org A | head -4
        ; fully validated
        isc.org.		300	IN	A	151.101.131.42
        isc.org.		300	IN	A	151.101.195.42
        isc.org.		300	IN	A	151.101.67.42
        ```

        `delv` validates by itself, with its own copy of the root key, whatever your resolver does. The addresses you see will differ.

    3. Look at the signing keys. The first field is the flags (256 is a zone-signing key, 257 a key-signing key) and the second is the algorithm:

        ```console
        $ dig isc.org DNSKEY +short | awk '{print $1, $3}' | sort | uniq -c
              1 256 13
              1 257 13
        ```

        Algorithm 13 is `ECDSAP256SHA256` (ECDSA P-256 with SHA-256), 8 is `RSASHA256`, 15 is `ED25519`. Compare with the disabled list in `bind.config`: under FUTURE, 13 would be distrusted.

    4. Now ask whether your resolver validated for you:

        ```console
        $ dig +dnssec isc.org A | grep -E 'flags:|RRSIG'
        ;; flags: qr rd ra; QUERY: 1, ANSWER: 5, AUTHORITY: 0, ADDITIONAL: 1
        ; EDNS: version: 0, flags: do; udp: 1232
        isc.org.		300	IN	RRSIG	A 13 2 300 20261218041327 20261204041125 27566 isc.org. lLprMXLK...
        ```

        The signature came back (the `RRSIG` line, algorithm 13), but the header flags are `qr rd ra` with no `ad`. The resolver on our VM's network passed the signature along and did not claim to have validated it, so the host had no validation result at all. That is why `delv` matters. If your `flags:` line does include `ad`, the resolver in `resolv.conf` claims it validated. That one bit crossed an unprotected network path, and your host did not check anything itself.

    5. Try a zone that is not signed, and one that is signed badly on purpose:

        ```console
        $ delv rockylinux.org SOA | head -2
        ; unsigned answer
        rockylinux.org.		1800	IN	SOA	liv.ns.cloudflare.com. dns.cloudflare.com. ...
        $ dig dnssec-failed.org A | grep status
        ;; ->>HEADER<<- opcode: QUERY, status: SERVFAIL, id: 30845
        $ delv dnssec-failed.org A
        ;; resolution failed: failure
        ```

        `rockylinux.org` was not DNSSEC-signed when we ran this, so there is nothing to validate. `dnssec-failed.org` is signed with a broken chain on purpose. The upstream resolver answered `SERVFAIL` and `delv` refused it too. That SERVFAIL hints the upstream does some checking even though it never sets `ad`; your host cannot tell either way, which is the point. Try a domain you use at work the same way.

    **Check your work:** step 2 printed `; fully validated`, and the answer itself was plain text on your screen, just as it was on the wire.

    ??? success "What just happened?"
        DNSSEC gave you proof of origin for whoever validates. Nobody encrypted anything. A default Rocky host leaves validation to its upstream resolver. At most it gets that resolver's `ad` bit (ours did not even set it), and the system resolver library ignores even that unless `resolv.conf` has `options trust-ad`. Only a local validating resolver, or a tool like `delv`, checks the signatures on your machine.

    **Clean up:** `sudo dnf -y remove bind-utils` if you do not want to keep it.

!!! lab "Lab 69.3: The policy leaves existing data alone"

    - **Tier** C: a throwaway Rocky 10.1 or later VM, with console access
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM; `cryptsetup` for step 3
    - **Tested on** Rocky 10.3 official container, 2026-12-06: steps 1, 2, 4 and 5 for the password and package; the LUKS part of steps 3 and 5 is read-along
    - **Promise** [[promise:integrity]] [[promise:authenticity]]

    **Goal:** Prove that `update-crypto-policies --set` changes what programs will use, not what is already stored.

    !!! warning "FUTURE can lock out old SSH clients"
        Under FUTURE, sshd accepts only the three ML-KEM hybrid key exchanges and RSA keys of 3072 bits or more, so a client that offers no hybrid, or logs in with a 2048-bit RSA key, is refused. `update-crypto-policies --set` runs `/usr/share/crypto-policies/reload-cmds.sh`, which restarts sshd if it is running (and ipsec and BIND). So sshd picks up FUTURE the moment step 4 runs. Existing sessions stay up, but new logins from old clients fail until step 5 switches back. Run this lab from the console, or keep your existing session open.

    1. Make a test account and note its hash prefix and a fingerprint of the hash field:

        ```bash
        sudo useradd demo69
        echo 'demo69:Lab-only-pass-69' | sudo chpasswd
        sudo awk -F: '$1=="demo69" {print substr($2,1,6)}' /etc/shadow
        sudo awk -F: '$1=="demo69" {print $2}' /etc/shadow | sha256sum | cut -c1-16
        ```

    2. Note a package signature: `rpm -q --qf '%{RSAHEADER:pgpsig}\n' bash`

    3. Make a small LUKS2 file and note its PBKDF (type `YES`, then a throwaway passphrase):

        ```bash
        truncate -s 32M ~/lab693.img
        LOOP=$(sudo losetup -f --show ~/lab693.img)
        sudo cryptsetup luksFormat --type luks2 "$LOOP"
        sudo cryptsetup luksDump "$LOOP" | grep -E 'cipher:|PBKDF:'
        ```

    4. Switch the policy:

        ```bash
        sudo update-crypto-policies --set FUTURE
        update-crypto-policies --show
        ```

    5. Repeat steps 1 (the two `awk` lines only), 2 and the `luksDump` line of step 3. Then switch back:

        ```bash
        sudo update-crypto-policies --set DEFAULT
        ```

    **Check your work:** every value from step 5 equals its value from steps 1 to 3: the same `$y$j9T`, the same 16-digit fingerprint, the same `Key ID`, the same `aes-xts-plain64` and `argon2id`. Only `--show` changed. Our run printed the lines in the evidence box under "The policy fence, door by door".

    ??? success "What just happened?"
        The policy is a rulebook for programs that start after it changes. A hash, a LUKS header and a package signature were written earlier, with the algorithm in force then, and they carry that choice with them. To move stored data to a new algorithm you must rewrite it: a password change, `cryptsetup reencrypt`, a re-signed package. That is why "migration" for stored data is a project, not a switch.

    **Clean up:** `sudo losetup -d "$LOOP"; rm -f ~/lab693.img; sudo userdel -r demo69; update-crypto-policies --show` (it must print `DEFAULT`).

## Capstone: a readiness report you can defend

[[promise:secrecy]] [[promise:integrity]] [[promise:authenticity]] [[promise:agreement]]

This is the series' final exercise. You will inventory real machines, fix seeded faults the way you would fix them at work, and write a short recommendation that a manager can act on. Pick the tier that matches what you have.

| Tier | What you need | What you do |
|---|---|---|
| A | One Rocky 10.1 or later VM | Part A on that VM; Part C |
| B | A second VM, optionally Rocky 9 | Part A on both, including SSH and TLS between them |
| C | A throwaway VM you can break | Part B, the seeded-fault drill |
| D | A VM booted with `fips=1` (installed that way, ideally) | The optional FIPS part |

The work is a loop, not a one-off report. Step through it.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m69-readiness-loop.svg"
</div>
<figcaption>Five steps around one file. Each box and arrow appears at its step.</figcaption>
</figure>

<div class="step" data-title="Inventory" markdown>

List every door and every endpoint: this host's services, the peers it talks to, the disks and keys it holds. Lab 69.1 is the door list; `ss -tlnp` and your monitoring are the endpoint list.

</div>

<div class="step" data-title="Evidence" markdown>

For each row, run the command that shows what is used, not what is configured, and paste its output with the date. Module 68's verification recipe covers TLS and SSH.

</div>

<div class="step" data-title="Classify" markdown>

Give each row a job and an exposure: harvest now decrypt later, future forgery, or neither. Mark whether the policy reaches it.

</div>

<div class="step" data-title="Fix, scoped" markdown>

Fix the narrowest thing that solves the problem: one peer, one service, one subpolicy. Never weaken the whole host to rescue one connection.

</div>

<div class="step" data-title="Re-check" markdown>

Run the evidence commands again after every minor release, every new peer and every policy change. The report has a date for a reason.

</div>

</div>

The figure shows five boxes in a ring around one document, `readiness.md`: inventory, evidence, classify, fix scoped and re-check, with the last arrow returning to inventory.

### Part A: fill in the readiness report

Run the module 68 verification recipe and the Lab 69.1 tour on every VM you have. Write the result in this shape.

```markdown title="~/crypto-dossier/readiness.md"
# Crypto readiness: HOSTNAME, YYYY-MM-DD

Rocky release: (cat /etc/rocky-release)
Policy: (update-crypto-policies --show)    Applied: (update-crypto-policies --is-applied)

| Door or endpoint | Job | Algorithm seen | Follows policy? | Quantum exposure | Evidence (command, date) | Action, owner, review date |
|---|---|---|---|---|---|---|
| TLS :443 (httpd) | agreement | X25519MLKEM768 | yes | HNDL, hybrid on | openssl s_client ... grep Negotiated, YYYY-MM-DD | none |
| SSH from admin laptops | agreement | mlkem768x25519-sha256 | yes | HNDL, hybrid on | ssh -v ... grep 'kex: algorithm', YYYY-MM-DD | none |
| Disk /dev/vda3 | secrecy | aes-xts-plain64, argon2id | no | neither | cryptsetup luksDump, YYYY-MM-DD | none |
| Packages | authenticity | RSA-4096, key 6fedfc85 | yes | forgery, in progress | rpm -qa RSAHEADER census, YYYY-MM-DD | watch for PQ signing |
| IPsec to head office | agreement | dh19 (ECDH P-256) | yes | HNDL, classical | ipsec log, YYYY-MM-DD | lab-test ML-KEM, NAME, YYYY-MM-DD |

## Exceptions
(every NO-PQ, LEGACY or per-host override: why, ticket, expiry)

## Migrate first
(three sentences, from Part C)
```

Each row needs a command and a date. A row without evidence is an opinion; mark it "not checked" rather than guessing.

### Part B: the seeded-fault drill

Use lab kit 07 on a throwaway VM: [README.txt](lab-kits/07-crypto-faults/README.txt), [seed.sh](lab-kits/07-crypto-faults/seed.sh), [check.sh](lab-kits/07-crypto-faults/check.sh) and [reset.sh](lab-kits/07-crypto-faults/reset.sh); the [lab kits page](lab-kits.md) records what was tested. It seeds six faults in two rounds of three, because two of them cannot coexist on one host. Find each fault with evidence, fix it in the narrowest way, verify, then reset.

!!! lab "Capstone B: find and fix six crypto faults"

    - **Tier** C: a throwaway Rocky 10.1 or later VM with console access, `dnf` access to the Rocky repositories
    - **Status** Tested partly
    - **Time** about 90 minutes
    - **Hardware** 2 vCPU, 2 GiB RAM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the policy faults and the reset ran with `NO_SERVICES=1`; the sshd and httpd faults need a booted VM and are read-along
    - **Promise** [[promise:agreement]] [[promise:authenticity]]

    **Goal:** Find six faults a real host collects over a year, fix each without weakening the whole policy, and leave the host on DEFAULT.

    1. Copy the three scripts into one directory on the VM, read the README, and seed round 1. On a host with no sshd or httpd, run `sudo NO_SERVICES=1 bash seed.sh 1` instead, which seeds only the policy faults:

        ```bash
        sudo bash seed.sh 1
        ```

    2. Investigate with the commands of this series only: `update-crypto-policies --show` and `--check`, `ls -l` on the back-end files, `sudo sshd -T`, `systemctl cat`, `systemctl show -p Environment`, `openssl s_client`. Write each finding as symptom, evidence, reasoning, fix, check.

    3. Fix the three faults, then run `sudo bash check.sh 1`.

    4. Run `sudo bash reset.sh` (the kit refuses to seed round 2 while round 1 is still seeded), then seed round 2 with `sudo bash seed.sh 2`, repeat, and run `sudo bash check.sh 2`.

    **Check your work:** `check.sh` prints `PASS` for every line of both rounds, and you wrote down why each fix is the narrowest one.

    **Clean up:** `sudo bash reset.sh`, then `update-crypto-policies --show` prints `DEFAULT` and `update-crypto-policies --check` says the policy matches.

Open the model answers only after you have written your own.

??? success "Model answer 1"
    **Symptom.** An old monitoring host can no longer SSH in, and some TLS clients fail.

    **Evidence.** `update-crypto-policies --show` prints `FUTURE`. `stat -c %y /etc/crypto-policies/config` shows it was set weeks ago.

    **Reasoning.** FUTURE was set for a test and never reverted. It allows only the hybrid key exchanges and TLS 1.3, so it locks out older peers. It is a valid policy, so nothing warns about it.

    **Fix.** `sudo update-crypto-policies --set DEFAULT`. That restarts a running sshd for you; restart the TLS services such as httpd yourself (or reboot). DEFAULT already uses the hybrids first. If someone needs FUTURE, that is a decision with an owner, not a leftover.

    **Check.** `--show` prints `DEFAULT`; the monitoring host connects and `ssh -v` from it names `mlkem768x25519-sha256` or its best classical choice.

??? success "Model answer 2"
    **Symptom.** A ticket says "SSH restricted to AES-256-GCM", and the file `/etc/ssh/sshd_config.d/60-ciphers.conf` says so too. A scanner still lists ChaCha20 and AES-CTR.

    **Evidence.** `sudo sshd -T | grep '^ciphers '` prints the policy's full list, not the one cipher in the file.

    **Reasoning.** sshd keeps the first value it reads. `40-redhat-crypto-policies.conf` includes the policy before `60-ciphers.conf` is read, so the drop-in is silently ignored, as [module 65](65-ssh-under-the-hood.md#the-server-drop-ins-in-name-order) showed.

    **Fix.** Delete the file and write a subpolicy scoped to SSH. On Rocky 10.3 a module file `/etc/crypto-policies/policies/modules/SSH-AES256GCM.pmod` holding the one line `cipher@SSH = AES-256-GCM`, set with `sudo update-crypto-policies --set DEFAULT:SSH-AES256GCM`, wrote `Ciphers aes256-gcm@openssh.com` into both SSH back-ends and left TLS alone (we ran it in the 10.3 container). Renaming the file to `39-ciphers.conf` also works but changes only sshd.

    **Check.** `sudo sshd -T | grep '^ciphers '` prints only `aes256-gcm@openssh.com`.

??? success "Model answer 3"
    **Symptom.** TLS clients connect with an older protocol than the policy should allow.

    **Evidence.** `update-crypto-policies --check` prints "The configured policy does NOT match the generated policy", while `--is-applied` still says the policy is applied. `ls -l /etc/crypto-policies/back-ends/opensslcnf.config` shows a regular file instead of a symlink, and its `TLS.MinProtocol` line was edited by hand.

    **Reasoning.** Someone loosened one library by editing a generated file. The next policy run will silently undo it, and until then the host is not running the policy it reports. `--is-applied` compares two state files and cannot see this; `--check` can.

    **Fix.** `sudo update-crypto-policies --set "$(update-crypto-policies --show)"` regenerates the file. If an old client really needs the change, express it as a subpolicy with an owner and an expiry.

    **Check.** `--check` says the policy matches and `ls -l` shows the symlink again.

??? success "Model answer 4"
    **Symptom.** A handshake probe shows `X25519` where `X25519MLKEM768` was expected, on every service.

    **Evidence.** `update-crypto-policies --show` prints `DEFAULT:NO-PQ`. No ticket or comment explains it. `grep -c -i mlkem /etc/crypto-policies/back-ends/opensslcnf.config` prints `0`, and `rpm-sequoia.config` sets the post-quantum signatures to `never`.

    **Reasoning.** `NO-PQ` was added for one broken peer and left on for the whole host. Every connection lost its hybrid, so every recording is exposed again, and RPM would refuse a package signed only with a post-quantum key.

    **Fix.** Find the peer that needed it. Fix the peer, or turn the hybrid off for that one connection on the client side, then `sudo update-crypto-policies --set DEFAULT`. If the global exception must stay for a while, record it under "Exceptions" with a ticket and an expiry.

    **Check.** `--show` prints `DEFAULT`, and the probe names `X25519MLKEM768` again after a service restart.

??? success "Model answer 5"
    **Symptom.** `curl --cacert /etc/pki/faultlab/root.pem https://localhost:8443/` fails with a certificate error, although that is the right root. A browser that met the lab intermediate somewhere else may still connect.

    **Evidence.** `openssl s_client -connect localhost:8443 -servername localhost -CAfile /etc/pki/faultlab/root.pem </dev/null 2>&1 | grep -E '^depth=|Verify return code'`. Look for `depth=0` lines only, and a `Verify return code:` that is not `0 (ok)`, naming a missing issuer or the first certificate.

    **Reasoning.** httpd sends the leaf certificate without its intermediate. Clients that cached the intermediate cope; the rest cannot build a chain to the root. Nothing about the policy is involved.

    **Fix.** Concatenate the leaf and the intermediate into one file and point `SSLCertificateFile` at it, then `sudo systemctl restart httpd`.

    **Check.** The same `s_client` line shows `depth=2`, `depth=1` and `depth=0` and `Verify return code: 0 (ok)`, and `sudo bash check.sh 2` passes that line.

??? success "Model answer 6"
    **Symptom.** A growing file of TLS secrets appears under `/var/log/httpd/`.

    **Evidence.** `systemctl show -p Environment httpd` lists `SSLKEYLOGFILE=...`. `systemctl cat httpd` shows it comes from a drop-in `90-debug.conf`.

    **Reasoning.** Rocky's OpenSSL writes every session secret to that file for a process that has the variable, as [module 63](63-rockys-crypto-stack.md#the-debug-variable-that-leaked-keys) showed. Anyone with the file and a packet capture can decrypt those sessions, hybrid or not: the post-quantum key exchange protects nothing once the session keys are written down.

    **Fix.** Remove the drop-in, `sudo systemctl daemon-reload`, restart httpd, and `shred -u` the key log. Treat sessions since the drop-in appeared as exposed.

    **Check.** `systemctl show -p Environment httpd` has no `SSLKEYLOGFILE`, and the file does not come back after a few requests.

### Part C: decide what to migrate first

Use the Mosca slider for two real flows from your report: one harvest-now flow (a tunnel, a backup link) and one long-lived signing key. X is how long the data must stay secret or the key must be trusted; Y is how long moving it takes you.

<div class="mosca" data-x="10" data-y="3" data-z="15" data-max="40" data-presets="Payroll over IPsec:10,3|Package signing key:10,5|Admin SSH sessions:1,1" markdown>

**Worked example.** Payroll data crosses an IPsec tunnel and must stay confidential for X = 10 years. Testing and rolling out an ML-KEM opt-in on every gateway takes Y = 3 years. If you assume Z = 15 years, X + Y = 13 is less than 15, so you are on time, but only if you start now. If you assume Z = 10, you are already late for anything recorded today. Nobody knows Z, which is why the classical tunnel goes near the top of the list.

</div>

!!! unknown "What nobody outside the project can tell you"
    - **Which of your peers and appliances will still be classical in 2030.** Nobody outside your organisation can tell you, and most vendors will not commit. The readiness report is how you find out: the "algorithm seen" column, re-checked each year, is the only honest answer.
    - **When Rocky will sign packages with its post-quantum key.** The key is already in the 10.3 image's rpm database; the date signing starts is not public.

!!! note "What we did not test"
    `cryptsetup`, `mokutil`, `keyctl`, IMA and `modinfo` on a Rocky kernel, `delv`, Libreswan and WireGuard connections, the sshd and httpd faults in kit 07, and anything in FIPS mode beyond the module 68 checks quoted in the Tier D part. The container we used reads the host's kernel and has no network, so those steps are written from documentation and earlier modules, and each says what to look for instead of showing output.

Then write three sentences under "Migrate first" in `readiness.md`: what moves first, why (harvest now versus forgery, with your X and Y), and what you will check again and when. A good answer names a flow, not an algorithm.

??? success "Example answer"
    "First, the IPsec tunnel to head office: it carries payroll data that must stay secret for ten years, and recordings of today's classical key exchange are exposed to a future quantum computer, while TLS and SSH on these hosts are already hybrid. Second, our internal package-signing key, because signatures need years to roll out to every verifier, though nothing can be forged until a quantum computer exists. We will re-run the readiness checks after each Rocky minor release and review this order in twelve months."

### Optional Tier D: the FIPS trade-off

On a VM booted with `fips=1`, repeat the TLS and SSH checks from module 68. Before the reboot, authorize an ECDSA P-256 or RSA SSH key: FIPS mode refuses Ed25519 keys, so an Ed25519-only admin is locked out. Here is what we saw, observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07: `openssl s_client` negotiated `SecP256r1MLKEM768` by default and `X25519MLKEM768` when asked by name, `-groups X25519` failed before connecting, and `ssh -v` used `mlkem768nistp256-sha256` with an `ecdsa-sha2-nistp256` host key. Record what your own host does. Then write one sentence: what FIPS mode gives you (enforcement of the approved list, part of a compliance claim; a validation certificate is a separate fact about the module build) and what it takes away (Ed25519 keys and Curve25519 in SSH, plain X25519 and ChaCha20 in TLS, MD5 everywhere, with the X25519 hybrid moved to second place), and whether the trade is worth it for this host.

### Rubric

| Criterion | Full marks | Partial | None |
|---|---|---|---|
| Evidence | Every row has a command, its output and a date | Most rows; some "configured" values used as "used" | Claims without commands |
| Right question | Uses supported, allowed and used at the right level for each door | Mixes allowed and used once or twice | Reads config files only |
| Exposure | HNDL, forgery or neither right for every door, PKINIT and TPM included | One or two wrong | Treats all crypto as equally at risk |
| Scoped fixes | Peer fixes, per-host overrides and scoped subpolicies, each with an expiry | A global change with a ticket and expiry | `LEGACY` or `NO-PQ` for the whole host with no record |
| Standards claims | Every 2026 standard or date has a source or says "reported" | One undated claim | Invented numbers or dates |
| Clean finish | VM back on DEFAULT, `--check` matches, kit reset | DEFAULT but leftovers remain | Faults still seeded |

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| A password audit asks for "post-quantum encryption of /etc/shadow" | Hashes confused with encryption | Shadow holds salted yescrypt hashes; nothing to migrate |
| Policy switched to FUTURE "to make the disks quantum-safe" | Policy assumed to reach stored data | LUKS, shadow and signatures ignore the policy; AES-256 disks need nothing |
| WireGuard listed as "covered by crypto-policies" | Fence assumed to reach the kernel | WireGuard's algorithms are fixed; add a `PresharedKey` for post-quantum protection |
| "DNSSEC is on, so DNS is private" | Signing confused with encryption | DNSSEC hides nothing; use DNS over TLS for privacy and a validating resolver for checks |
| `DEFAULT:AD-SUPPORT` set to bring back RC4 | Subpolicy names misread | `AD-SUPPORT-LEGACY` adds RC4; rekey accounts with AES instead |
| "Missing IMA signatures" treated as tampering | The 2026-03-17 cut-over not known | Check the package's signing date; use `rpm -V` for changed files |
| One green TLS scan filed as "PQ ready" | One door taken for the house | Fill the readiness report for every door and peer |

## Add to your dossier

!!! example "Dossier entry"
    This module's entry is `~/crypto-dossier/readiness.md` itself. Build it from the entries of modules 60 to 68.

    1. The Lab 69.1 tour: one row per door with the algorithm seen, the command and today's date.
    2. The module 68 verification recipe for every TLS and SSH endpoint you can reach, as rows.
    3. The Lab 69.3 before-and-after lines: hash prefix, fingerprint, `Key ID` and PBKDF under DEFAULT and FUTURE.
    4. Every exception on the host (`NO-PQ`, `LEGACY`, a per-host override), each with a reason, a ticket and an expiry.
    5. Your three "migrate first" sentences with the X, Y and Z you used.

    **A good entry proves:** what each door uses today, which doors are classical and why that is acceptable or not, and when you will look again.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `cat /proc/sys/kernel/random/entropy_avail` | Key cutter: prints 256 once the generator is seeded |
| `sudo cryptsetup luksDump DEVICE` | Disk: cipher, key size, keyslots, PBKDF and tokens |
| `grep '^ENCRYPT_METHOD' /etc/login.defs` | Passwords: the hash shadow-utils tools use for new passwords |
| `rpm -q --qf '%{RSAHEADER:pgpsig}\n' PACKAGE` | Packages: signature algorithm, date and key ID |
| `mokutil --sb-state` | Boot: is Secure Boot on (and so lockdown)? |
| `sudo cat /sys/kernel/security/ima/policy` | IMA: the active policy, empty when none |
| `sudo keyctl list %:.builtin_trusted_keys` | Keyrings: the kernel's built-in trusted keys |
| `cat /etc/krb5.conf.d/crypto-policies` | Kerberos: enctypes the policy allows |
| `cat /etc/crypto-policies/back-ends/bind.config` | DNSSEC: algorithms a validating BIND distrusts |
| `delv NAME` | DNSSEC: validate one answer yourself |
| `cat /etc/crypto-policies/back-ends/libreswan.config` | IPsec: default IKE and ESP proposals |
| `sudo wg show` | WireGuard: peers, handshakes and whether a preshared key is set |
| `update-crypto-policies --check` | Spots hand-edited back-end files |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

What four questions do you ask of any lock?

Which promise and tool; who chooses the algorithm; what a large quantum computer would do (harvest now, forgery or neither); which command shows it.

</div>

<div class="card" markdown>

Does changing the policy re-hash passwords or re-encrypt disks?

No. It changes what programs use from their next start. Stored hashes, LUKS headers and signatures keep the algorithm they were written with.

</div>

<div class="card" markdown>

With Secure Boot off, what happens to an unsigned module?

It loads and the kernel marks itself tainted. Lockdown, which refuses it, comes only with Secure Boot.

</div>

<div class="card" markdown>

Does DNSSEC encrypt DNS?

No. It signs answers. Only a validating resolver checks them, and a default Rocky host does not run one.

</div>

<div class="card" markdown>

How does WireGuard get post-quantum protection?

Only through an optional `PresharedKey` shared out of band. Its handshake is fixed Curve25519, and crypto-policies does not configure it.

</div>

<div class="card" markdown>

Is Kerberos exposed to a quantum computer?

Password-based tickets are symmetric: no. PKINIT (certificate and smart-card logins) uses RSA or ECC: yes.

</div>

<div class="card" markdown>

What does `NO-PQ` do to RPM?

It sets the post-quantum signature algorithms in `rpm-sequoia.config` to `never`, so a package signed only with a post-quantum key would be refused.

</div>

</div>

## Series recap

You started with four promises and one key cutter. Here they are again, now with every door attached.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m60-four-promises.svg"
</div>
<figcaption markdown>Four promises, four tool families. Filled shapes are secret, outlined shapes are public.</figcaption>
</figure>

The figure from module 60 shows the four promises and the tool family behind each one. This table maps them onto the house.

| Promise | Tool family | Doors in this house | Quantum status on Rocky 10.3 |
|---|---|---|---|
| [[promise:secrecy]] | Ciphers (AES, ChaCha20) | Disk, TLS and SSH records, VPN packets, Kerberos tickets | [[pq:neither]] holds |
| [[promise:integrity]] | Hashes and MACs | Passwords, package digests, IMA, record tags | [[pq:neither]] holds |
| [[promise:authenticity]] | Signatures | Packages, boot, keyrings, DNSSEC, certificates, PKINIT | [[state:pending]] in progress |
| [[promise:agreement]] | Key exchange and KEMs | TLS, SSH, IPsec, WireGuard | [[state:hybrid]] for TLS and SSH; classical for the VPNs |

The strip at the top of this page is fully lit for the same reason: every box has a door in your house. Post-quantum changed two of the six boxes. Since Rocky 10.1 one of them, Exchange, is hybrid by default for TLS and SSH; Sign is in progress, with the verifying side ready and the signing side not started.

Before you leave, take the ten-question check from the [series start page](series-locks-keys-and-proof.md) again. You took it before module 60; compare your answers.

!!! recap "Key takeaways"
    - TLS and SSH are two doors of a house with many locks, and every lock's keys come from one random generator.
    - For each lock, name the promise and tool, who chooses the algorithm, the quantum exposure and one command that proves it.
    - Six doors read the crypto policy (TLS, SSH, RPM, Kerberos, DNSSEC, Libreswan). Disk, passwords, boot, IMA, TPM, WireGuard and keyrings do not.
    - A policy change never re-hashes, re-encrypts or re-signs stored data; Lab 69.3 proved it on Rocky 10.3.
    - Harvest now, decrypt later: TLS and SSH are hybrid by default since Rocky 10.1; IPsec, WireGuard and PKINIT are still classical.
    - Future forgery: packages, boot, keyrings, IMA and DNSSEC are classical. The 10.3 image already trusts a post-quantum package key, but every package is still signed with RSA-4096.
    - `NO-PQ` and FUTURE reach further than TLS: they change what RPM, Kerberos, DNSSEC and Libreswan accept.
    - Readiness is a dated, evidence-backed report, re-checked after every release and every new peer, with scoped fixes and expiring exceptions.

## Go deeper

- [[man:cryptsetup(8)]] [[man:crypto-policies(7)]] [[man:update-crypto-policies(8)]] [[man:keyctl(1)]] [[man:mokutil(1)]] [[man:krb5.conf(5)]] [[man:delv(1)]] [[man:wg(8)]]
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy sources and every back-end generator, including Kerberos, BIND, Libreswan and Sequoia.
- [cryptsetup project](https://gitlab.com/cryptsetup/cryptsetup): LUKS2 on-disk format and the FAQ on keyslots and re-encryption.
- [Linux kernel documentation: module signing](https://docs.kernel.org/admin-guide/module-signing.html) and [IMA templates](https://docs.kernel.org/security/IMA-templates.html): what the kernel checks and what IMA records.
- [WireGuard protocol](https://www.wireguard.com/protocol/): the fixed algorithms and the role of the pre-shared key.
- [Libreswan](https://libreswan.org/): IKEv2 configuration and release notes, where ML-KEM support is described.
- [BIND 9 documentation](https://bind9.readthedocs.io/): `disable-algorithms`, `delv` and validation.
- [draft-ietf-openpgp-pqc](https://datatracker.ietf.org/doc/draft-ietf-openpgp-pqc/): post-quantum OpenPGP, including the ML-DSA-87 with Ed448 algorithm in Rocky's new key.
- [Rocky Linux documentation](https://docs.rockylinux.org/): release notes for each Rocky 10 minor release.
- Where next in the course: [33 · TLS and crypto policies](33-tls-and-crypto-policies.md), [17 · Security hardening](17-security-hardening.md), [47 · Trust I](47-trust-signatures-and-keys.md), [48 · Trust II](48-trust-secure-boot-and-reproducibility.md) and [30 · Network-bound encryption](30-network-bound-encryption.md).

**Next:** back to the start: [Locks, keys and proof](series-locks-keys-and-proof.md)
