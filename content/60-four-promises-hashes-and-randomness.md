---
title: Four promises and one key cutter
description: Name the job before you pick the tool. Learn the four promises cryptography makes, where Rocky gets its random bytes, how hashes, MACs and HMAC work, why passwords need a slow salted hash, and why none of these tools need replacing for the post-quantum move.
---

# 60 · Four promises and one key cutter

<ul class="module-meta">
  <li>⏱ ~2.5 hours</li>
  <li>4 labs</li>
  <li>Builds on: 02 · The Shell and the Filesystem, 03 · Users, Groups and sudo, 05 · Software: RPM and DNF</li>
  <li>Environment: Tier A</li>
  <li>Verified: Rocky 10.3 policy files, password defaults and hash output, 2026-12-06</li>
</ul>

Here are four strings you can find on any Rocky 10.3 box: `aGVsbG8=`, `2cf24dba5fb0…`, `$y$j9T$…` and an SSH key fingerprint that starts `SHA256:`. People call all four "encrypted". None of them is. By the end of this module you can say what each one is, which promise it keeps, and which tool on Rocky made it.

<div class="series-strip crypto-strip" data-here="1 2" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Random and Hash and MAC (boxes 1 and 2 of 6). Before: nothing. After: Cipher.*

!!! abstract "What you'll learn"
    - Name the four promises cryptography makes (secrecy, integrity, authenticity, agreement) and pick the right tool family for a job.
    - Explain where every key, nonce and salt on Rocky comes from, and why `/dev/random` and `/dev/urandom` give the same bytes today.
    - Use `sha256sum`, SHA-3 and HMAC on Rocky, and say what a matching digest does and does not prove.
    - Read a password field in `/etc/shadow` part by part, and find the two settings that decide its algorithm.
    - Tell encoding, hashing, MACs and encryption apart on sight.
    - Say what the post-quantum move changes for these tools (almost nothing) and what Rocky 10.3 changed for HMAC-SHA1.

## The big picture

### Start with a question

Look at the four strings from the opening again. Before you read on, decide which of them is encryption.

<div class="quiz" data-answer="4" markdown>

Which of these is encryption? (1) `aGVsbG8=` (2) `2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824` (3) a shadow field that starts `$y$j9T$` (4) an SSH fingerprint that starts `SHA256:`

- Only 1: it looks scrambled
- Only 3: it protects a password
- 1 and 3
- None of them

None. String 1 is Base64, an **encoding**: anyone can turn it back into `hello`, with no key. String 2 is a SHA-256 **hash** of `hello`: nobody can turn it back, but anyone can recompute it. String 3 is a slow, salted password hash: also one way. String 4 is a hash of a public key, shown in Base64. Encryption needs a key and can be undone by whoever holds it. None of the four has a key.

</div>

You can feel the difference in your browser. Type anything in the box below. The Base64 and hex lines can be decoded. The SHA-256 line cannot.

<div class="cryptobench" data-mode="encode" data-a="hello" data-title="Encoding against hashing" markdown>

```console
$ echo -n hello | base64
aGVsbG8=
$ echo -n aGVsbG8= | base64 -d
hello
$ echo -n hello | sha256sum
2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824  -
```

</div>

The output above was captured on Rocky 10.3 on 2026-12-06. Base64 goes both ways for anyone. The hash goes one way for everyone.

### Cryptography in one sentence

> **Cryptography makes four promises, and the first job is to name the promise before you pick the tool. This module covers the tools that need no key pair: the random-number generator that cuts every key, hashes that fingerprint data, MACs that add a secret, and slow hashes for passwords.**

The four promises are the vocabulary of the whole series. **Secrecy** means only the right people can read it. **Integrity** means nobody changed it. **Authenticity** means it really came from who it says. **Agreement** means two machines that never met end up with the same secret key while talking in public. Each promise has its own family of tools, and most mistakes come from using a tool for a promise it does not make.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m60-four-promises.svg"
</div>
<figcaption>Four promises, four tool families. Filled shapes are secret, outlined shapes are public.</figcaption>
</figure>

<div class="step" data-title="Secrecy" markdown>

[[promise:secrecy]] A cipher turns readable data into ciphertext (hatched) that only a key holder can turn back. LUKS disks, TLS records and SSH packets all use one. [Module 61](61-symmetric-ciphers-and-aead.md) goes deep.

</div>

<div class="step" data-title="Integrity" markdown>

[[promise:integrity]] A hash gives data a short fingerprint. Change one bit and the fingerprint changes completely. This module goes deep.

</div>

<div class="step" data-title="Authenticity" markdown>

[[promise:authenticity]] A MAC (shared key) or a signature (private key) proves who made the data. A bare hash cannot, because anyone can compute it. MACs are in this module, signatures in [module 62](62-key-exchange-kems-and-signatures.md).

</div>

<div class="step" data-title="Agreement" markdown>

[[promise:agreement]] Key exchange or a KEM lets two strangers end with the same secret over a public wire. On Rocky 10.1 and later, TLS does this with a hybrid post-quantum method by default. [Module 62](62-key-exchange-kems-and-signatures.md) explains how.

</div>

</div>

The picture has four panels. Secrecy is a cipher, integrity is a hash or MAC, authenticity is a MAC or a signature, and agreement is a key exchange. Every later module points back to one of these four panels.

### The few things that solve most problems

| Need | Promise | Tool family | On Rocky | Goes deep |
|------|---------|-------------|----------|-----------|
| Check an ISO did not change in transit | [[promise:integrity]] | Hash | `sha256sum` against a signed CHECKSUM file | [47](47-trust-signatures-and-keys.md) |
| Prove a file came from Rocky | [[promise:authenticity]] | Signature | `rpm -Kv`, the signed CHECKSUM file | [62](62-key-exchange-kems-and-signatures.md), [47](47-trust-signatures-and-keys.md) |
| Detect tampering on a link | [[promise:integrity]] [[promise:authenticity]] | MAC or AEAD tag | Every TLS record, every SSH packet | [61](61-symmetric-ciphers-and-aead.md), [64](64-tls-under-the-hood.md), [65](65-ssh-under-the-hood.md) |
| Store a password | None: it is not encryption | Slow, salted, memory-hard hash | `$y$` fields in `/etc/shadow` | [03](03-users-groups-and-sudo.md) |
| Get a key, nonce or salt | Feeds all four | Random-number generator | `getrandom()`, `/dev/urandom`, `openssl rand` | This module |

To pick a row, ask one question first: does the reader of this data need to know *what* it says, *that* it did not change, *who* made it, or do two machines need a *shared key*? The answer is the promise. The promise picks the tool family. Only then do you choose an algorithm name.

### Words you'll see

| Word | Plain meaning |
|------|---------------|
| **hash** | A function that turns any input into a short fixed-size output. One way: there is no "unhash". |
| **digest** | The output of a hash. `2cf24dba…` is the SHA-256 digest of `hello`. |
| **avalanche** | Change one bit of input and about half the output bits flip. |
| **collision** | Two different inputs with the same digest. A good hash makes finding one infeasible. |
| **preimage** | An input that produces a given digest. Finding one is "reversing" the hash. |
| **MAC** | Message authentication code: a tag made from a message and a shared secret key. |
| **HMAC** | The standard way to build a MAC from a hash, for example HMAC-SHA256. |
| **salt** | Random bytes stored next to a password hash, in the clear, so equal passwords hash differently. |
| **nonce** | A number used once. A cipher needs a fresh one for every message under the same key. |
| **KDF** | Key derivation function: turns one secret into one or more keys. HKDF is the common one. |
| **CSPRNG** | A cryptographically secure random-number generator. The kernel's is called the CRNG. |
| **encoding** | A reversible change of format, such as Base64 or hex. No key, no secrecy. |
| **bits of security** | How much work an attack takes, as a power of two. 128 bits means about 2^128 tries. [Module 61](61-symmetric-ciphers-and-aead.md) defines it properly. |

## The core skill: name the job before the tool

Most crypto confusion is a tool used for the wrong job. Someone hashes a file and thinks it is now secret. Someone Base64-encodes a token and thinks it is protected. Someone stores passwords with SHA-256 because "it is a strong hash". Each mistake disappears when you name the promise first.

```mermaid
flowchart TB
    accTitle: Which job? From need to tool family
    accDescr: Start from what you need. Keeping data unreadable is secrecy and needs a cipher. Detecting change is integrity and needs a hash, unless an attacker could also replace the hash, in which case you need a MAC or a signature. Proving who made it is authenticity and needs a MAC or signature. Sharing a key with a stranger is agreement and needs a key exchange or KEM. Storing a password is none of these and needs a slow salted hash.
    N["What does the data need?"] --> S["Nobody else can read it"]
    N --> I["Nobody changed it"]
    N --> A["It came from who it says"]
    N --> G["Two machines need one key"]
    N --> P["Check a password later"]
    S --> C["Cipher (module 61)"]
    I --> Q{"Could an attacker also<br/>replace the fingerprint?"}
    Q -- "no" --> H["Hash"]
    Q -- "yes" --> M["MAC or signature"]
    A --> M
    G --> K["Key exchange or KEM (module 62)"]
    P --> Y["Slow, salted hash"]
```

The chart starts from the need. Unreadable means a cipher. Unchanged means a hash, but only if the fingerprint itself comes from somewhere the attacker cannot touch; otherwise you need a MAC or a signature. Proving origin also needs a MAC or a signature. A shared key needs a key exchange. A password needs a slow, salted hash, which is a different tool from all four.

Here is the template. Say the data, then say who must not learn it, change it or fake it. That sentence names the promise. Then look up the tool family in the table above.

Try three before you read on.

**Practice 1.** A backup job writes `backup.tar` and `backup.tar.sha256` to the same NFS share. Anyone with write access to the share could replace both. Which promise does the `.sha256` file keep against that person?

??? success "Answer"
    None against that person. A hash keeps integrity only against accidents (a bad disk, a cut-off copy). Someone who can replace the archive can also run `sha256sum` and replace the digest. To keep integrity against a person, you need a MAC with a key they do not have, or a signature, or a digest stored somewhere they cannot write.

**Practice 2.** A web app stores each user's API token, then compares what the client sends with what it stored. Which tool family should the stored copy go through?

??? success "Answer"
    A hash, because the app only needs to check the token later, never read it back. A long random token can use a fast hash such as SHA-256, because nobody can guess 256 random bits. A human-chosen password cannot: it needs a slow, salted hash, covered later in this module.

**Practice 3.** Two Rocky servers must agree on a fresh session key every time they connect, over a network an attacker records. Which promise is that, and is any tool in this module enough?

??? success "Answer"
    Agreement. No tool in this module does it: a hash, a MAC and a random-number generator cannot create a shared secret between two machines that share nothing yet. That is key exchange, in [module 62](62-key-exchange-kems-and-signatures.md). The random-number generator still supplies each side's private values.

<div class="quiz" data-title="Which job?" data-answer="3" markdown>

You publish a script on an internal web server and want colleagues to be sure that what they download is exactly what *you* wrote, even if someone else can edit files on that server. What do you need?

- A SHA-256 digest published next to the script on the same server
- Base64-encode the script so it cannot be changed unnoticed
- A signature made with a key only you hold, checked against your public key
- Encrypt the script with AES

Right. "Exactly what you wrote, even if someone else can edit the server" is authenticity, not only integrity. A digest on the same server can be replaced along with the script. Base64 is an encoding with no protection at all. Encryption hides the script but does not prove who wrote it.

</div>

## The key cutter: where every secret starts

[[promise:secrecy]] Every key, nonce and salt in this series is a handful of random bytes. If an attacker can predict them, every other tool fails, however strong it is. So before hashes, ciphers or post-quantum anything, there is one question: where do the random bytes come from?

On Rocky the answer is one place. The kernel runs a **CRNG** (cryptographic random-number generator). It collects unpredictable noise, mixes it into a small secret state, and from then on produces as many random bytes as anyone asks for. Programs ask with the `getrandom()` system call, or by reading `/dev/urandom`. OpenSSL keeps its own generator, but seeds it from the kernel.

!!! analogy "Think of it like a key cutter in a locksmith's shop"
    Every lock in the house gets its key from one cutting machine. The machine needs a good blank to start from (the seed). Once it has one, it can cut as many keys as you like, and no key tells you anything about the next. You do not need a second machine for "important" keys.

    **Where it breaks:** a real key cutter wears out and a real stock of blanks runs out. The kernel's generator does neither: it does not "use up" randomness as it hands it out. The only time it is weak is before it has its first good seed, very early in boot.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m60-key-cutter.svg"
</div>
<figcaption>One generator, many keys, three doors. Filled shapes are secret.</figcaption>
</figure>

<div class="step" data-title="Noise in" markdown>

At boot the kernel gathers noise: timing jitter from interrupts and CPU work, the CPU's own random instruction where it has one, and a seed the boot loader can pass in. No single source has to be perfect. The kernel mixes them all.

</div>

<div class="step" data-title="Seeded" markdown>

Once enough noise is mixed in, the CRNG is **initialised**. From this moment its output is unpredictable, and it stays that way: it reseeds itself from new noise as the system runs. This happens early in boot on a normal machine.

</div>

<div class="step" data-title="Keys out" markdown>

Every consumer draws from the same generator: a salt for `passwd`, a nonce for a TLS record, the key for a TLS session, an SSH host key at first boot, the volume key for a LUKS disk. Post-quantum keys come from here too: ML-KEM key generation starts from two 32-byte random seeds.

</div>

<div class="step" data-title="Three doors" markdown>

`getrandom()`, `/dev/urandom` and `/dev/random` are three doors into the same generator. On a modern kernel, including Rocky 10's 6.12, they return the same quality of bytes. The only difference is what they do before the first seed: `getrandom()` and `/dev/random` wait, while `/dev/urandom` may hand out bytes anyway.

</div>

</div>

The figure shows noise sources feeding one kernel generator, which then hands secret bytes to a salt, a nonce, a TLS key, an SSH host key and a LUKS key. At the bottom, three doors (`getrandom()`, `/dev/urandom`, `/dev/random`) open onto the same generator.

### What it looks like on Rocky

Three commands show the whole story. Read the kernel's counter, take some bytes, then try to "use up" `/dev/random`.

<!-- ev: m60 cap1.sh | observed | rockylinux/rockylinux:10.3 container on an x86_64 host kernel 6.18, 2026-12-06 -->
!!! evidence "Observed: entropy_avail reads 256 and /dev/random does not run out"
    **Seen on:** a Rocky 10.3 container (`rockylinux/rockylinux:10.3`), x86_64, 2026-12-06. A container reads the host's kernel, which was 6.18 here, not Rocky's 6.12. The design these lines show has been upstream since kernel 5.18, so a Rocky 10 VM should print the same; we did not run this on a Rocky kernel.

    ```console
    $ cat /proc/sys/kernel/random/entropy_avail
    256
    $ head -c 16 /dev/urandom | od -An -tx1
     28 f3 38 cb 6c f4 27 c9 37 aa 0b a3 52 5d 8a 9c
    $ head -c 1000000 /dev/random | wc -c
    1000000
    ```

    **Check it yourself:** Lab 1 runs all three. Your random bytes will differ, which is the point. The million bytes from `/dev/random` arrive at once, with no wait.

`entropy_avail` reads 256 and stays there. It is not a fuel gauge that drains as programs read random bytes. Old advice told you to watch it and to install a daemon such as `haveged` when it dropped. On Rocky 10 there is nothing to watch: once seeded, the generator is fine, and reading from it costs nothing. Some images ship such a daemon anyway: on a Rocky 10.3 AWS VM on 2026-12-07, `entropy_avail` read `256` and `systemctl is-enabled rngd` printed `enabled`. That does no harm, but it is not a sign you need one.

The one real risk is **early boot**. A VM cloned from an image, or a tiny device with no good noise sources, may ask for random bytes before the generator is seeded. `getrandom()` handles this by waiting until it is ready, which is why it is the right interface for new code. In practice you see this as a short pause at first boot, not as a security problem.

<div class="quiz" data-answer="2" markdown>

A colleague's script generates a TLS private key and reads `/dev/random` "because `/dev/urandom` runs out of entropy". On Rocky 10, what is true?

- `/dev/random` is safer, because it blocks when the pool is low
- Both give the same quality of bytes once the generator is seeded; neither runs out
- `/dev/urandom` is safer, because `/dev/random` can return predictable bytes
- Neither is safe; install `haveged` first

Right. Since kernel 5.6 there is no separate blocking pool, so both devices read the same generator, and 5.18 finished making them alike. The "runs out" idea comes from a design that Rocky 10's kernel no longer has.

</div>

??? question "Why the old advice changed"
    Linux 5.6 removed the separate blocking pool, so `/dev/random` now blocks only until the generator is first seeded. Linux 5.17 switched the mixing of noise to BLAKE2s, and 5.18 finished the rework around a ChaCha20-based generator, so `/dev/random` and `/dev/urandom` now behave the same in all but name. Rocky 10's 6.12 kernel has all of this. Rocky 9's 5.14 kernel has much of it backported, but do not assume it matches line for line.

??? question "Do I have to trust the CPU's random instruction?"
    The kernel mixes the CPU's random instruction (RDRAND and RDSEED on x86) and a seed from the boot loader into its state, and by default it also counts them towards being "seeded". Two boot parameters control that crediting: `random.trust_cpu=` and `random.trust_bootloader=`. Setting one to `off` means the kernel still mixes the source in but does not let it alone end the early-boot wait. Older advice mentions kernel build options for this; on Rocky 10's kernel the boot parameters are the control that matters.

??? question "Where does OpenSSL get its random bytes?"
    OpenSSL 3.5 on Rocky keeps its own deterministic random bit generator (a DRBG) per thread and seeds it from the kernel. On Rocky 10.3 the default provider offers `CTR-DRBG`, `HASH-DRBG` and a seed source called `SEED-SRC`; we fetched all three by name from Rocky's libcrypto in a container on 2026-12-06. `openssl rand -hex 32` is the command-line door to it. For your own scripts, `openssl rand`, Python's `secrets` module and reading `/dev/urandom` are all fine.

## Hashes: a fingerprint for data

[[promise:integrity]] A **hash** turns any input, a word or a 10 GB ISO, into a short output of fixed size. SHA-256 always gives 256 bits, shown as 64 hex characters. The same input always gives the same digest, and there is no key, so anyone can compute it.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m60-three-transforms.svg"
</div>
<figcaption markdown>Three ways to change `hello`. Only one of them needs a key.</figcaption>
</figure>

The figure puts three transforms side by side. Encoding (Base64) can be reversed by anyone. A hash (SHA-256) can be computed by anyone and reversed by nobody. Encryption (AES) needs a secret key, drawn filled, and only the key holder can reverse it.

!!! analogy "Think of it like a fingerprint"
    A fingerprint identifies a person, it is tiny compared with the person, and you cannot rebuild the person from it. Two people with the same fingerprint would be a disaster. Hashes have all four of those properties.

    **Where it breaks:** anyone can take a fingerprint of a file, including an attacker who swapped it. A fingerprint on its own proves the file matches *that fingerprint*, not who made either. That is the gap MACs and signatures fill.

### What a good hash promises

Three properties make a hash useful for security. Each one has a name you will meet in advisories.

| Property | Plain meaning | What breaks if it fails |
|----------|---------------|-------------------------|
| Preimage resistance | Given a digest, you cannot find any input that makes it | Stored hashes could be reversed |
| Second-preimage resistance | Given a file, you cannot find a different file with the same digest | Someone could swap a file you already have |
| Collision resistance | You cannot find *any* two inputs with the same digest | Someone could get one document signed and use the other |

Collision resistance is the hardest to keep, because the attacker gets to choose both inputs. That is why SHA-1 fell to collisions first, while finding a preimage for SHA-1 is still out of reach.

### The avalanche: change one letter

Change `hello` to `hellp` and compare. Try it in your browser first, then look at the bytes.

<div class="cryptobench" data-mode="hash" data-a="hello" data-b="hellp" data-title="Avalanche: change one letter" markdown>

```console
$ echo -n hello | sha256sum
2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824  -
$ echo -n hellp | sha256sum
fdd7585e08c4e2afd71dcabdb4636c89d557a3f42db9e2040c8bbd1708aa4ce7  -
```

</div>

The output above was captured on Rocky 10.3 on 2026-12-06. Here are the first 16 of the 32 bytes, with every byte that differs marked.

<div class="hexgrid" markdown>

| Input, bytes | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| `hello`, 1 to 8 | 2c | f2 | 4d | ba | 5f | b0 | a3 | 0e |
| `hellp`, 1 to 8 | ==fd== | ==d7== | ==58== | ==5e== | ==08== | ==c4== | ==e2== | ==af== |
| `hello`, 9 to 16 | 26 | e8 | 3b | 2a | c5 | b9 | e2 | 9e |
| `hellp`, 9 to 16 | ==d7== | ==1d== | ==ca== | ==bd== | ==b4== | ==63== | ==6c== | ==89== |

</div>

Every byte in the grid differs. Over the whole digest, 63 of 64 hex characters differ and 131 of 256 bits flipped (counted with Python on the same Rocky 10.3 container). About half the bits flip, which is what a good hash should do. Most hex characters differ because a hex character holds four bits, and all four must match by chance for it to stay the same.

### SHA-2 and SHA-3

Rocky gives you two families. **SHA-2** (SHA-256, SHA-384, SHA-512) is what `sha256sum`, RPM digests, TLS cipher suites and certificate fingerprints use. **SHA-3** (SHA3-256 and friends) is a newer design built a completely different way (a "sponge" called Keccak). Nobody has broken SHA-2; SHA-3 exists so that one surprise cannot take out every hash at once. SHA-3 also gives you **SHAKE**, a hash with output of any length you ask for, which the post-quantum algorithms use heavily.

```console
$ python3 -c 'import hashlib; print(hashlib.sha3_256(b"hello").hexdigest())'
3338be694f50c5f338814986cdf0686453a888b84f424d792af4b9202398f392
```

Captured on Rocky 10.3 on 2026-12-06. Python's `hashlib` uses Rocky's OpenSSL here. On a VM, `echo -n hello | openssl dgst -sha3-256` gives the same 64 hex characters after `= `. There is no `sha3sum` in coreutils on Rocky, and coreutils' `cksum -a` does not offer SHA-3 either.

The crypto policy names the hashes each library may use for signatures and certificates. Here is the `hash` line of the DEFAULT policy on Rocky 10.3:

```text title="/usr/share/crypto-policies/policies/DEFAULT.pol (Rocky 10.3, excerpt)"
hash = SHA2-256 SHA2-384 SHA2-512 SHA3-256 SHA3-384 SHA3-512 SHA2-224 SHA3-224 \
       SHAKE-256
```

SHA-1 is not on it. In LEGACY the same line ends with `SHAKE-128 SHA1`, and LEGACY also sets `sha1_in_certs = 1`, so old certificates signed with SHA-1 still verify there. DEFAULT sets `sha1_in_certs = 0`. Even LEGACY does not offer SHA-1 signatures in TLS or SSH; only its DNSSEC line lists them. HMAC is a separate line, covered in the next section.

??? question "Collisions, SHA-1 and the SHAttered attack"
    In February 2017 a public team produced two different PDF files with the same SHA-1 digest. The attack was named SHAttered. It was the first practical SHA-1 collision, and it meant that a signature over a SHA-1 digest could be moved from one document to another.

    NIST had already disallowed SHA-1 for creating new digital signatures after 2013. In December 2022 it announced the plan to end all remaining uses of SHA-1 by 2030-12-31. Verifying old signatures was not banned in 2013, which is why you still meet SHA-1 in old archives.

    MD5 fell to collisions much earlier. It is not in the main `hash` line of any Rocky 10.3 policy; only LEGACY still lists it, for old PKCS#12 and S/MIME files. `rpm -Kv` still prints an `MD5 digest` line for old-format compatibility; [module 47](47-trust-signatures-and-keys.md) shows that anyone can recompute it, so it proves nothing about origin.

### Where Rocky uses hashes and MACs

Tap a tile to see the job, the setting that controls it and one command that shows it. The chips show whether the system crypto policy decides the algorithm (more on that in [module 63](63-rockys-crypto-stack.md)).

<div class="layers" data-layout="grid" data-hint="Tap a tile to see what it protects and one command that shows it." markdown>

<div class="layer" data-label="Key cutter (kernel CRNG)" data-tag="getrandom()" data-center markdown>

[[promise:secrecy]] [[fence:out]]

**Job:** supplies every key, nonce and salt below. No policy chooses it; there is only one.

```console
$ cat /proc/sys/kernel/random/entropy_avail
256
```

</div>

<div class="layer" data-label="Downloads" data-tag="sha256sum" markdown>

[[promise:integrity]] [[fence:out]]

**Job:** checks an ISO or image against a CHECKSUM file. Coreutils does not read the crypto policy. The hash proves integrity only if the CHECKSUM file is signed and you check that signature ([module 47](47-trust-signatures-and-keys.md)).

</div>

<div class="layer" data-label="Packages" data-tag="rpm -Kv" markdown>

[[promise:integrity]] [[promise:authenticity]] [[fence:in]]

**Job:** SHA-256 digests over the header and payload, plus a signature over the header. Signature checking follows the policy's `rpm-sequoia` back-end.

</div>

<div class="layer" data-label="SSH packets" data-tag="MACs" markdown>

[[promise:integrity]] [[promise:authenticity]] [[fence:in]]

**Job:** a tag on every packet. With Rocky's first-choice ciphers (AES-GCM, ChaCha20-Poly1305) the tag comes from the cipher; the `MACs` list is used only with the CTR ciphers (and, in LEGACY, the CBC ones).

</div>

<div class="layer" data-label="TLS records and keys" data-tag="HKDF" markdown>

[[promise:integrity]] [[fence:in]]

**Job:** an AEAD tag on every record, and HKDF with SHA-384 or SHA-256 to turn the handshake secret into traffic keys.

</div>

<div class="layer" data-label="Local passwords" data-tag="/etc/shadow" markdown>

[[fence:out]]

**Job:** a slow, salted yescrypt hash. `login.defs` and the `pam_unix` line decide the algorithm, not the crypto policy.

</div>

<div class="layer" data-label="Disk passphrases" data-tag="LUKS2" markdown>

[[promise:secrecy]] [[fence:out]]

**Job:** argon2id stretches your passphrase into a key that unlocks the volume key ([module 10](10-lvm-raid-and-encryption.md)).

</div>

<div class="layer" data-label="Inside post-quantum" data-tag="SHA-3, SHAKE" markdown>

[[promise:agreement]] [[state:hybrid]]

**Job:** ML-KEM and ML-DSA are built from SHA-3 and SHAKE. The hybrid TLS group `X25519MLKEM768` is on by default since Rocky 10.1.

</div>

</div>

The grid shows eight places on one Rocky machine. The kernel generator feeds them all. Downloads, passwords and disk passphrases ignore the crypto policy; packages, SSH, TLS and the post-quantum algorithms follow it.

## MACs and HMAC: a fingerprint only key holders can make

[[promise:authenticity]] [[promise:integrity]] A **MAC** is a tag computed from a message *and* a secret key. Both ends share the key. The sender attaches the tag; the receiver recomputes it and compares. Someone who changes the message cannot make a matching tag, because they do not have the key.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m60-hmac.svg"
</div>
<figcaption>The key stays on both ends. Only the message and its tag cross the wire.</figcaption>
</figure>

<div class="step" data-title="Honest delivery" markdown>

The sender mixes the message with the shared key and gets a tag. Message and tag cross the wire. The receiver mixes the message with its copy of the key, gets the same tag, and accepts.

</div>

<div class="step" data-title="Eve edits" markdown>

Eve, in the middle, changes one line of the message. She can see the old tag, but without the key she cannot compute a new one. The receiver's recomputed tag differs, and the message is rejected.

</div>

</div>

In words: the sender and receiver each hold the same secret key, drawn filled, and it never crosses the wire. An honest message arrives with a matching tag and is accepted. A message Eve edits arrives with a tag that no longer matches, and is rejected.

**HMAC** is the standard recipe for turning a hash into a MAC. You will see it as `HMAC-SHA256`, `hmac-sha2-256` or similar. Same message, different key: a completely different tag. Try it.

<div class="cryptobench" data-mode="hmac" data-a="hello" data-keys="keyA|keyB" data-title="One message, two keys" markdown>

```console
$ python3 -c 'import hmac; print(hmac.new(b"keyA", b"hello", "sha256").hexdigest())'
97a693289f8eb0dea08edafe4408cf8ce3e52d1d1cd4bc4c3701d46cd328d865
$ python3 -c 'import hmac; print(hmac.new(b"keyB", b"hello", "sha256").hexdigest())'
9eab2c870af8e8387505eb628ee4ce840a46ff4dc1bf50ff23044c3822520ff8
```

</div>

The output above was captured on Rocky 10.3 on 2026-12-06, through Python's `hmac` module on Rocky's OpenSSL 3.5.9. On a VM, `echo -n hello | openssl dgst -sha256 -hmac keyA` prints the same hex after `= `, because HMAC-SHA256 of the same message and key is the same number everywhere.

??? question "Why not just hash the key and the message together?"
    It sounds enough: put the key in front of the message and hash the lot. With SHA-256 it is not. SHA-2 hashes are built so that, given the digest of some input, anyone can compute the digest of that input with more bytes added at the end, without knowing the input. That is called a **length-extension** attack: an attacker could append to your message and produce a valid "tag" without the key.

    HMAC avoids this by hashing twice, with the key mixed in differently each time (an inner and an outer pass). SHA-3 does not have the length-extension weakness, and it has its own keyed mode called KMAC, which Rocky's OpenSSL 3.5.9 also provides. HMAC remains the one you meet in protocols.

### HMAC-SHA1 is not broken, and Rocky 10.3 can turn it off anyway

SHA-1 collisions do not break HMAC-SHA1. HMAC's security rests on the hash behaving like a keyed random function, not on collision resistance. Rocky's own DEFAULT policy file says so in its header:

```text title="/usr/share/crypto-policies/policies/DEFAULT.pol (Rocky 10.3, first lines)"
# A reasonable default for today's standards.
# It should provide 112-bit security.
# SHA1 is allowed in HMAC where collision resistance does not matter.
```

So DEFAULT still allows HMAC-SHA1 in SSH. Compliance scanners flag it all the same, and some audits want it gone. Rocky 10.3 is the first Rocky release with a policy module for exactly that: `NO-HMAC-SHA1`. Apart from a comment, it holds one rule, `mac = -HMAC-SHA1`.

<!-- ev: crypto/captures/be/*/openssh.config, pol/modules/NO-HMAC-SHA1.pmod, m60 cap4.sh | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
<div class="matrix" data-pick data-title="SSH MACs by policy, Rocky 10.3" markdown>

| SSH MAC | LEGACY | DEFAULT | DEFAULT:NO-HMAC-SHA1 | FUTURE | FIPS |
|---------|--------|---------|----------------------|--------|------|
| `hmac-sha2-256-etm@openssh.com` | Preferred, first | Preferred, first | Preferred, first | Preferred, first | Preferred, first |
| `hmac-sha1-etm@openssh.com` | Allowed, second | Allowed, second | Off | Off | Off |
| `hmac-sha1` | Allowed, sixth | Allowed, sixth | Off | Off | Off |
| `umac-128-etm@openssh.com` | Allowed, third | Allowed, third | Allowed, second | Allowed, second | Off |

<div class="matrix__src" markdown>

- **hmac-sha2-256-etm@openssh.com**: the `MACs` line of `openssh.config`, generated for each policy on Rocky 10.3. Re-check: `grep '^MACs' /etc/crypto-policies/back-ends/openssh.config`
- **hmac-sha1-etm@openssh.com**: the same line. DEFAULT lists it second; the `NO-HMAC-SHA1` module removes it. Re-check: `grep -o 'hmac-sha1[^,]*' /etc/crypto-policies/back-ends/openssh.config`
- **hmac-sha1**: the same line, sixth of eight in DEFAULT and LEGACY. The FIPS column was captured with the FIPS policy set, not in FIPS mode.
- **umac-128-etm@openssh.com**: the same line. It moves up to second place when the SHA-1 entries go, and the FIPS policy drops it.

</div>

</div>

The matrix shows four SSH MAC names across five policies. SHA-256 with encrypt-then-MAC comes first everywhere. The two SHA-1 MACs are allowed in LEGACY and DEFAULT and off in the other three columns.

!!! freshness "As of 2026-12-06 on Rocky 10.3"
    The `NO-HMAC-SHA1` module ships in crypto-policies 20260811 on Rocky 10.3. Its changelog entry is dated July 2026, after Rocky 10.2 shipped, so 10.2 as released does not have it. The same package dropped an older module called `NO-SHA1`, so advice that says `DEFAULT:NO-SHA1` no longer applies on 10.3. Volatility: medium, it changes with each crypto-policies update.

    **Re-check:** `ls /usr/share/crypto-policies/policies/modules/`

Do you need the MAC list at all? Often not. Rocky's first-choice SSH ciphers are `aes256-gcm@openssh.com` and `chacha20-poly1305@openssh.com`, and those are **AEAD** ciphers: they make their own tag, so the MAC list is not consulted. The funnel below shows how to see that on a real connection.

<div class="funnel" data-focus="3" role="group" aria-label="SSH MACs: supported, allowed, used" markdown>

1. **Supported:** what this ssh binary can do. `ssh -Q mac`
2. **Allowed:** what policy and config permit. `ssh -G localhost | grep '^macs '`
3. **Used:** what this connection negotiated. `ssh -v localhost 2>&1 | grep 'kex: server->client cipher'`

</div>

*Each level can only narrow the one above it. On the last line, look for the word after `MAC:`. With an AEAD cipher it reads `<implicit>`: the cipher made the tag. We did not capture this line for this page; [module 65](65-ssh-under-the-hood.md) does.*

<div class="quiz" data-answer="3" markdown>

An auditor's scanner flags `hmac-sha1` on your Rocky 10.3 SSH server as "broken SHA-1". What is accurate?

- It is broken: SHAttered produced SHA-1 collisions, so HMAC-SHA1 tags can be forged
- It is broken only in FIPS mode
- HMAC-SHA1 does not depend on collision resistance and is not practically broken; `DEFAULT:NO-HMAC-SHA1` removes it if policy requires
- You must switch the whole system to FUTURE to remove it

Right. The collision attack does not carry over to HMAC. You can still remove it for compliance with the 10.3 module, without the side effects of FUTURE, which also requires TLS 1.3 and post-quantum key exchange everywhere.

</div>

### One secret, many keys: KDFs and HKDF

A protocol rarely uses one secret directly. TLS needs separate keys for each direction, for the handshake and for application data. A **KDF** (key derivation function) takes one secret and stretches it into as many independent keys as needed, each tied to a label. The standard one is **HKDF**, defined in RFC 5869 and built on HMAC.

You see HKDF in every TLS 1.3 cipher suite name, as the hash at the end. In the TLS handshakes we captured on Rocky 10.3, every policy negotiated the same suite:

<div class="decode" role="group" aria-label="TLS_AES_256_GCM_SHA384 decoded">
<span data-slot="proto">TLS</span>_<span data-slot="cipher" data-note="AES, 256-bit key">AES_256</span>_<span data-slot="mode" data-note="GCM: AEAD, cipher and tag in one">GCM</span>_<span data-slot="hash" data-note="hash for HKDF and the transcript">SHA384</span>
</div>

*Read as: a TLS 1.3 suite using AES-256 in GCM mode, with SHA-384 driving HKDF and the hash of the handshake transcript. Key exchange and signature are not in the name.*

```bash
openssl kdf -keylen 32 -kdfopt digest:SHA256 -kdfopt key:secret \
    -kdfopt salt:salt -kdfopt info:label HKDF  # (1)!
```

1. Derive a 32-byte key from the secret `secret`, the salt `salt` and the context label `label`. Change only the label and you get an unrelated key. We could not capture this one on Rocky 10.3 (the container has no `openssl` command); on a VM, look for 32 bytes printed as colon-separated uppercase hex pairs.

??? question "How HKDF holds a post-quantum hybrid together"
    With the default group `X25519MLKEM768`, a Rocky 10.1 or later TLS client and server end the key exchange with two shared secrets: one from ML-KEM-768 and one from X25519. They join the two and feed the result into HKDF. Everything after that, every traffic key, comes out of HKDF. An attacker who records the session must recover *both* secrets to get the keys: breaking X25519 with a future quantum computer is not enough, and an unexpected flaw in ML-KEM is not enough either. The hash and HMAC inside HKDF are not the weak point in either case. [Module 64](64-tls-under-the-hood.md) walks the key schedule.

## Password hashing: make every guess expensive

A password is the odd one out. It is not secret enough on its own: people choose words, patterns and old favourites. If an attacker steals `/etc/shadow`, they do not need to reverse the hash. They guess, hash the guess and compare, billions of times. The only defence the hash itself can offer is to make every guess slow and expensive.

!!! analogy "Think of it like making every guess cost a coffee"
    If checking a guess costs nothing, an attacker tries every word in every dictionary. If each guess costs a coffee, they try a few thousand of the most likely and stop. You still pay one coffee each time you log in, which you never notice.

    **Where it breaks:** a coffee price does not save a password that is first on every list. `Summer2026!` falls in the first few thousand guesses whatever the hash. Slow hashing buys time for decent passwords; it does not rescue bad ones.

Three things make a password hash good. It is **slow**: thousands of times slower than SHA-256. It is **memory-hard**: each guess needs a block of memory, which makes cheap parallel hardware such as GPUs far less useful. And it is **salted**: a random salt per account means two people with the same password get different hashes, and an attacker cannot reuse one precomputed table for every account.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m60-salt.svg"
</div>
<figcaption>The salt is public. Its job is to make equal passwords look different, not to be secret.</figcaption>
</figure>

The figure shows alice and bob with the same password. Each gets a different random salt, stored in the clear. Both go through the same slow function, yescrypt, and come out as two different hashes.

<div class="quiz" data-answer="1" markdown>

A security review says: "The salt is visible in `/etc/shadow`, so the hashes are exposed. Store salts in a separate protected file." What is the right reply?

- The salt is meant to be public; its job is to make equal passwords hash differently, and it works in the clear
- Agree: a visible salt lets an attacker reverse the hash
- Agree, and also switch to SHA-256, which needs no salt
- The salt is encrypted with the root password, so it is safe already

Right. A salt defeats precomputed tables and hides equal passwords, and it does that while public. Hiding it adds nothing. A visible salt does not help reverse a hash, SHA-256 is the wrong tool for passwords, and nothing in `/etc/shadow` is encrypted.

</div>

### Reading a shadow field

On Rocky 10 a new local password is stored with **yescrypt**. Its field in `/etc/shadow` has four parts separated by `$`. Here is the shape, with placeholders instead of real values.

<div class="decode" role="group" aria-label="$y$j9T$SALT$HASH decoded">
<span data-slot="proto" data-note="algorithm: yescrypt">$y$</span><span data-slot="param" data-note="cost settings">j9T</span>$<span data-slot="salt" data-note="22 characters, stored in the clear">SALT</span>$<span data-slot="hash" data-note="43 characters, the result">HASH</span>
</div>

*Read as: yescrypt, with the default cost `j9T`, a 22-character salt and a 43-character hash. On Rocky 9 the same field starts `$6$` (SHA-512 crypt) and has no cost part unless someone set one.*

[Module 03](03-users-groups-and-sudo.md#reading-a-password-hash) reads a whole shadow line field by field. Here the question is which setting produced that `$y$`, because two different files decide it.

<!-- ev: m60 cap1.sh | observed | rockylinux/rockylinux:10.3 container, shadow-utils 4.15.0, authselect 1.5.3, libxcrypt 4.4.36, 2026-12-06 -->
!!! evidence "Observed: yescrypt is the default in both places on Rocky 10.3"
    **Seen on:** a Rocky 10.3 container (`rockylinux/rockylinux:10.3`), x86_64, 2026-12-06. A test account `demo60` was created and given a password with `chpasswd`; only the first characters of its field are shown.

    ```console
    $ grep '^ENCRYPT_METHOD' /etc/login.defs
    ENCRYPT_METHOD YESCRYPT
    $ grep 'password.*pam_unix' /etc/pam.d/system-auth
    password    sufficient                                   pam_unix.so yescrypt shadow nullok use_authtok
    $ grep crypt_style /etc/libuser.conf
    crypt_style = yescrypt
    $ sudo getent shadow demo60 | cut -d: -f2 | cut -d'$' -f1-3
    $y$j9T
    ```

    **Check it yourself:** Lab 4 runs the same commands on your VM, with your own test account.

Three settings, three sets of tools:

| Setting | File | Used by |
|---------|------|---------|
| `pam_unix.so yescrypt` | `/etc/pam.d/system-auth` (written by `authselect`) | `passwd` and any login-time password change through PAM |
| `ENCRYPT_METHOD YESCRYPT` | `/etc/login.defs` | `chpasswd`, `chgpasswd` and `newusers`, which hash passwords themselves (`useradd` only stores a hash you give it) |
| `crypt_style = yescrypt` | `/etc/libuser.conf` | the `libuser` tools (`luseradd`, `lpasswd`) |

On a stock Rocky 10.3 system all three agree. They are separate settings, so a hardening script or a hand edit can make them disagree, and then the prefix depends on *which tool* last set the password. The worked story below is exactly that.

!!! version "Rocky 9 vs 10"
    Rocky 9 hashes new passwords with SHA-512 crypt (`$6$`). Rocky 10 uses yescrypt (`$y$`) from 10.0 on. Existing hashes are never converted: the system does not know your password until you type it. An account migrated from Rocky 9 keeps its `$6$` hash until its password changes. Both kinds work for login.

### How much slower is slow?

We timed three ways of checking one password guess on one CPU core, in a Rocky 10.3 container, with the script from Lab 4.

<div class="barchart" data-scale="log" data-unit="guesses per second" data-title="Guesses per second on one CPU core" markdown>

| Way of hashing one guess | Guesses per second | Kind |
|--------------------------|-------------------:|------|
| SHA-256, one pass | 2,760,420 | hash |
| SHA-512 crypt (`$6$`, 5,000 rounds) | 532 | hash |
| yescrypt (`$y$j9T`) | 83 | hash |

</div>

*On this core, a plain SHA-256 guess is about 33,000 times cheaper than a yescrypt guess, and SHA-512 crypt is about six times cheaper than yescrypt. The scale is logarithmic: each grid step is ten times more.*

!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Measured in a `rockylinux/rockylinux:10.3` container on one core of a 4-vCPU Intel Xeon host at 2.3 GHz, through Python 3.12 on Rocky's libxcrypt and OpenSSL. The SHA-256 figure includes Python's loop overhead, so a real cracking tool in C is faster, and a GPU far faster again. The yescrypt run also grew the process by about 16 MiB, which is the memory each guess needs. Volatility: high, these numbers depend on the CPU. Only the ratios carry over.

    **Re-check:** `python3 /tmp/guess-rate.py` (the script in Lab 4)

??? question "yescrypt, argon2id and what OWASP says"
    yescrypt builds on scrypt, was a finalist in the Password Hashing Competition, and is now the default in several Linux distributions. **Argon2** won that competition and is specified in RFC 9106; **argon2id** is its recommended variant. On Rocky, argon2id is what LUKS2 uses to turn a disk passphrase into a key, outside FIPS mode ([module 10](10-lvm-raid-and-encryption.md)). In FIPS mode LUKS uses PBKDF2 instead, because argon2id is not a FIPS-approved KDF.

    The OWASP Password Storage Cheat Sheet ranks argon2id first, with a minimum of 19 MiB of memory, 2 iterations and 1 lane, then scrypt, then PBKDF2 for FIPS needs, and bcrypt for legacy systems. It does not list yescrypt. That is a statement about what OWASP reviewed, not a weakness in yescrypt; for `/etc/shadow` on Rocky, yescrypt is the supported choice.

!!! pitfall "Encoding is not encryption"
    Base64 and hex change how bytes look, not who can read them. `echo aGVsbG8= | base64 -d` prints `hello` for anyone. Kubernetes secrets, HTTP basic auth headers and many config files store "secrets" in Base64: they are readable by anyone who can read the file. Likewise, `openssl rand -base64 32` gives a strong random value because of `rand`, not because of Base64. If a value needs to stay secret, it needs encryption or file permissions, never just an encoding.

## Hashes, MACs and randomness after the quantum turn

Post-quantum is the priority of this series, so here is the short answer for this module's tools: **they stay**. The quantum threat is to public-key algorithms (key exchange and signatures), which modules 62, 67 and 68 cover. Hashes, MACs and random-number generators have no hidden structure for Shor's algorithm to break.

What a quantum computer could do to a hash is speed up brute-force search with **Grover's algorithm**. In theory that halves the bits of work: finding an input for a SHA-256 digest drops from about 2^256 to about 2^128 steps. In practice Grover's search is slow, hard to run in parallel and still far beyond any machine, so the halved figure is a conservative floor, not a forecast. Toggle the overlay to see it.

<div class="barchart" data-scale="linear" data-max="512" data-unit="bits of work" data-mark="128|128 bits, the usual security target" data-overlay="Show a large quantum computer" data-title="Work to find an input for a given digest" markdown>

| Hash | Bits of work today | Kind | With Grover, in theory |
|------|-------------------:|------|-----------------------:|
| SHA-256 | 256 | hash | 128 |
| SHA3-256 | 256 | hash | 128 |
| SHA-384 | 384 | hash | 192 |
| SHA-512 | 512 | hash | 256 |

</div>

*Even with Grover's halving, every hash in the chart stays at or above the 128-bit target line. The 224-bit hashes that DEFAULT also lists would drop to 112. Grover weakens a hash; it does not break it.*

Hashes are not only safe from the quantum turn, they are part of the answer:

- **ML-KEM and ML-DSA are built from SHA-3 and SHAKE.** Every hybrid key exchange Rocky 10.1 and later makes by default runs SHA-3 inside it.
- **SLH-DSA is a signature made only from hashes.** Its security rests on nothing but the hash function, which is why it is the most conservative post-quantum signature. It is large and slow, so it is a backup rather than the everyday choice. We fetched `SLH-DSA-SHA2-128s` and `SLH-DSA-SHAKE-128s` by name from Rocky 10.3's OpenSSL 3.5.9 in a container, and the DEFAULT policy file lists three SLH-DSA variants among the signature algorithms Sequoia and RPM may use.
- **The random-number generator is unchanged.** Post-quantum keys are bigger, so they draw more random bytes, from the same key cutter.

!!! version "Rocky 10.0 to 10.3: what changed for these tools"
    | Release | Random, hash and MAC tools | The wider post-quantum picture |
    |---------|----------------------------|--------------------------------|
    | 10.0 | yescrypt default for new passwords; kernel CRNG as described here | Post-quantum algorithms as a preview only |
    | 10.1 | No change | OpenSSL 3.5 brings ML-KEM, ML-DSA and SLH-DSA into the default provider; hybrid key exchange on by default |
    | 10.2 | No change | FUTURE allows only hybrid post-quantum key exchange |
    | 10.3 | New `NO-HMAC-SHA1` policy module; `NO-SHA1` removed | IKEv2 can use ML-KEM, as an opt-in |

    Module 68 checks each line of the right column. This module's own lines were checked on Rocky 10.3 only.

## Worked stories

### The download matched its checksum and was still bad

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m60-checksum-trap.svg"
</div>
<figcaption>A hash only matches whatever you compare it to. The signature is what ties the CHECKSUM file to the project.</figcaption>
</figure>

The figure has three columns. The project publishes an ISO and a signed CHECKSUM file. A bad mirror swaps the ISO and writes a new CHECKSUM to match, but cannot make the signature. You check: the hash matches, the signature fails.

**Symptom.** A team downloads a Rocky ISO and its CHECKSUM file from a mirror they found in a search result. `sha256sum -c` says OK. A week later the installed hosts are calling out to an address nobody recognises.

**Evidence.** The hash check passed. Nobody ran the signature check.

```text title="Example (illustrative)"
$ sha256sum -c Rocky-10.3-x86_64-boot.iso.CHECKSUM
Rocky-10.3-x86_64-boot.iso: OK
```

**Reasoning.** A hash proves the ISO matches the CHECKSUM file. It says nothing about who wrote the CHECKSUM file. Whoever could replace the ISO could replace the CHECKSUM file too, and anyone can run `sha256sum`. Integrity against an attacker needs a value the attacker cannot forge: the project's signature over the CHECKSUM file.

**Fix.** Fetch the CHECKSUM file and its `.asc` signature, and verify the signature against Rocky's release key whose fingerprint you checked out of band. Only then compare the hash. On Rocky 10, use `sq` (Sequoia), not `gpg`. The `gpg` 2.4.5 on Rocky 10.3 cannot read the Rocky 10 key file: it stops with `packet(6) with unknown version 6`. Start by looking at the key:

```console
$ sq inspect /etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10
/etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10: OpenPGP Certificate.

      Fingerprint: FC226859C0860BF0DDB95B085B106C736FEDFC85
  Public-key algo: RSA
  Public-key size: 4096 bits
    Creation time: 2025-05-19 07:45:45 UTC
        Key flags: certification, signing, transport encryption, data-at-rest encryption

           UserID: Release Engineering (Rocky Linux 10) <releng@rockylinux.org>

Note: There is another block of armored OpenPGP data.
Note: This is a non-standard extension to OpenPGP.

/etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10: OpenPGP Certificate.

      Fingerprint: E33684D42EBBA43FCB7D2CC3C0F472FC3280EB2F3A6F3850C23212DBECF449E0
  Public-key algo: ML-DSA-87+Ed448
    Creation time: 2026-08-11 11:36:18 UTC
        Key flags: certification, signing

           UserID: Release Engineering (Rocky Linux 10) <releng@rockylinux.org>
```

That was `sq` 1.4.0 on a Rocky 10.3 VM, 2026-12-07. The file holds two certificates: the RSA 4096 key with a 40-digit fingerprint, and a post-quantum ML-DSA-87+Ed448 key with a 64-digit (version 6) fingerprint. The second one is what trips `gpg`. Then verify the CHECKSUM file:

```bash
sq verify --signer-file /etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10 \
  --signature-file Rocky-10.3-x86_64-boot.iso.CHECKSUM.asc Rocky-10.3-x86_64-boot.iso.CHECKSUM
```

Look for a line saying the signature is good and naming one of the two fingerprints above, and an exit status of 0. A tampered CHECKSUM file gives an error and a non-zero exit status. We did not capture this command's output; check `sq verify --help` if your `sq` spells the options differently. [Module 47](47-trust-signatures-and-keys.md#how-to-verify-a-fingerprint-out-of-band) shows how to check the fingerprint out of band, and its Lab 2 runs the whole chain.

**Check.** `sq verify` reports a good signature, exits 0, and the fingerprint matches the one you verified. Then `sha256sum -c` reports OK.

### A fresh Rocky 10 account has a $6$ hash

**Symptom.** On a newly built Rocky 10.3 server, a new account's shadow field starts `$6$`, not `$y$`. Another account, made the same day, starts `$y$`.

**Evidence.** The two settings disagree. We reproduced this by changing only `login.defs`, as a hardening step might.

<!-- ev: m60r cap6.sh | observed | rockylinux/rockylinux:10.3 container, shadow-utils 4.15.0, 2026-12-06 -->
!!! evidence "Observed: chpasswd follows login.defs, passwd follows PAM"
    **Seen on:** a Rocky 10.3 container (`rockylinux/rockylinux:10.3`), x86_64, 2026-12-06, run as root. We set `ENCRYPT_METHOD SHA512` by hand, gave `demo6a` a password with `chpasswd` and `demo6b` one with `passwd`, and kept only the first three characters of each field.

    ```console
    $ grep '^ENCRYPT_METHOD' /etc/login.defs
    ENCRYPT_METHOD SHA512
    $ grep 'password.*pam_unix' /etc/pam.d/system-auth
    password    sufficient                                   pam_unix.so yescrypt shadow nullok use_authtok
    $ sudo getent shadow demo6a | cut -d: -f2 | cut -c1-3
    $6$
    $ sudo getent shadow demo6b | cut -d: -f2 | cut -c1-3
    $y$
    ```

    **Check it yourself:** on a throwaway VM, repeat it with two test accounts, then put `ENCRYPT_METHOD YESCRYPT` back and delete the accounts.

**Reasoning.** The `$6$` account was created by a provisioning script that used `chpasswd`, which reads `login.defs`. The `$y$` account set its password with `passwd`, which goes through PAM. On Rocky 10 both commands come from shadow-utils, yet only `passwd` uses the PAM line. A hardening step changed `login.defs` and left the PAM line alone. Neither hash is broken, but the system no longer has one policy.

<!-- ev: research fundamentals open question; blueprint F60-6 | reported | secondary sources read in research, late 2026; not run -->
!!! evidence "Reported, not confirmed: hardening profiles can set SHA-512 on Rocky 10"
    **Seen on:** reports about compliance content for this platform family, read during research in late 2026. Some hardening profiles are reported to require SHA-512 for password hashing, in `login.defs`, in the PAM line or both. We did not run a hardening profile for this page.

    **Check it yourself:** after applying your organisation's profile, run the two `grep` commands above and compare.

**Fix.** Decide which algorithm your organisation requires, then set it in both places through the tool that owns each file: your configuration management for `login.defs`, and `authselect` for the PAM line. The stock `authselect` profiles on Rocky 10.3 write `yescrypt` into that line, so a different choice needs a custom profile (`authselect create-profile`); a hand edit is undone by the next `authselect` run.

**Check.** Set a password for a test account with `passwd`, set another with `chpasswd`, and read the first four characters of each field. Both should show the same prefix.

??? question "Diagnose it: your turn"
    A colleague wants to "make the backups tamper-proof". Their plan: each night, write `backup.tar` to an object store, then write `backup.tar.sha256` next to it, using the same credentials. The restore script refuses any archive whose digest does not match. What does this protect against, what does it not, and what would you change?

    ??? success "Answer"
        It protects against accidental damage: a truncated upload or a flipped bit in storage. It does not protect against anyone who holds the write credentials, because they can replace the archive and recompute the digest. Two ways to fix it: make it a MAC (`openssl dgst -sha256 -hmac` with a key that lives only on the backup and restore hosts, never in the store), or sign the digest with a key the store never sees. Writing the digest to a separate, append-only location also works, because then the attacker cannot replace both.

## Labs

!!! lab "Lab 1: The key cutter"

    - **Tier** A: one Rocky 10.3 VM, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10.3 VM; the captured steps ran in a container on a 4-vCPU x86_64 host
    - **Tested on** Rocky 10.3 container (`rockylinux/rockylinux:10.3`), steps 1, 2 and 4, 2026-12-06. On a Rocky 10.3 VM on 2026-12-07, `entropy_avail` printed `256` and `openssl rand -hex 16` printed 32 hex characters (step 3 with a shorter length); `poolsize` and step 4 were not rerun there
    - **Promise** feeds all four

    **Goal:** Take random bytes from each door, and prove to yourself that the generator does not run out.

    **You'll need:** a Rocky 10.3 VM.

    1. Read the kernel's counter and the generator's size:

        ```bash
        cat /proc/sys/kernel/random/entropy_avail
        cat /proc/sys/kernel/random/poolsize
        ```

    2. Take 16 bytes from `/dev/urandom` and 32 from Python's `secrets` module:

        ```bash
        head -c 16 /dev/urandom | od -An -tx1
        python3 -c 'import secrets; print(secrets.token_hex(32))'
        ```

    3. Take 32 bytes from OpenSSL's generator:

        ```bash
        openssl rand -hex 32
        ```

    4. Try to drain `/dev/random`, and time it:

        ```bash
        time head -c 1000000 /dev/random | wc -c
        ```

    **Check your work:** step 1 prints `256` twice. Step 2 prints 16 hex pairs, then 64 hex characters, both different every time you run them. Step 3 prints 64 hex characters on one line. Step 4 prints `1000000` at once, with no wait (the `real` line from `time` shows how long it took), and running step 1 again still prints `256`.

    ??? success "What just happened?"
        All three sources drew from the same kernel generator (OpenSSL through its own generator, seeded from the kernel). A million bytes from `/dev/random` came back at once because it is the same generator as `/dev/urandom`, and `entropy_avail` stayed at 256 because nothing was "used up".

    **Clean up:** nothing to clean up.

!!! lab "Lab 2: Avalanche"

    - **Tier** A: one Rocky 10.3 VM, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10.3 VM
    - **Tested on** Rocky 10.3 container (`rockylinux/rockylinux:10.3`), steps 1 to 3, 2026-12-06; step 4 tested on a Rocky 10.3 VM on 2026-12-07
    - **Promise** Integrity

    **Goal:** See one changed letter change the whole digest, and count how much changed.

    **You'll need:** a Rocky 10.3 VM.

    1. Hash two words that differ in one letter:

        ```bash
        echo -n hello | sha256sum
        echo -n hellp | sha256sum
        ```

    2. Save this counter as `/tmp/avalanche.py`, then run `python3 /tmp/avalanche.py`:

        ```python title="/tmp/avalanche.py"
        import hashlib
        a = hashlib.sha256(b"hello").hexdigest()  # (1)!
        b = hashlib.sha256(b"hellp").hexdigest()
        print(sum(x != y for x, y in zip(a, b)), "of 64 hex characters differ")
        print(bin(int(a, 16) ^ int(b, 16)).count("1"), "of 256 bits differ")  # (2)!
        ```

        1. `hexdigest()` gives the same 64 characters `sha256sum` printed.
        2. XOR the two digests as numbers and count the 1 bits: each 1 is a bit that flipped.

    3. Hash `hello` with SHA-3 through Python:

        ```bash
        python3 -c 'import hashlib; print(hashlib.sha3_256(b"hello").hexdigest())'
        ```

    4. Do the same with the `openssl` command:

        ```bash
        echo -n hello | openssl dgst -sha3-256
        ```

    **Check your work:** step 1 prints `2cf24dba…9824` and `fdd7585e…4ce7`. Step 2 prints `63 of 64 hex characters differ` and `131 of 256 bits differ`. Step 3 prints `3338be69…f392`. Step 4 prints `SHA3-256(stdin)= 3338be69…f392`, the same 64 hex characters as step 3. About half the bits flipped; almost all hex characters changed.

    ??? success "What just happened?"
        A one-letter change flipped 131 of 256 bits, close to the half you expect from a good hash. Almost every hex character changed because each holds four bits, and all four would have to match by chance. SHA-3 gives a completely different digest from SHA-256 for the same input: different design, different output.

    **Clean up:** `rm /tmp/avalanche.py`

!!! lab "Lab 3: Keyed integrity, and the HMAC-SHA1 switch"

    - **Tier** C: a throwaway Rocky 10.3 VM with root for steps 4 to 6 (they change the system policy); steps 1 to 3 need no root
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10.3 VM
    - **Tested on** Rocky 10.3 container (`rockylinux/rockylinux:10.3`), steps 1 and 3 to 6, 2026-12-06; step 2 not run (no `openssl` command in the image)
    - **Promise** Authenticity

    **Goal:** Make two tags for one message with two keys, then see what the `NO-HMAC-SHA1` module removes and put it back.

    **You'll need:** a Rocky 10.3 VM you can throw away, with sudo.

    1. Make an HMAC-SHA256 tag of `hello` with two keys:

        ```bash
        python3 -c 'import hmac; print(hmac.new(b"keyA", b"hello", "sha256").hexdigest())'
        python3 -c 'import hmac; print(hmac.new(b"keyB", b"hello", "sha256").hexdigest())'
        ```

    2. Make the first tag again with the `openssl` command:

        ```bash
        echo -n hello | openssl dgst -sha256 -hmac keyA
        ```

    3. See which SHA-1 MACs the current SSH policy allows:

        ```bash
        update-crypto-policies --show
        grep -o 'hmac-sha1[^,]*' /etc/crypto-policies/back-ends/openssh.config
        ```

    4. Apply the 10.3 module:

        ```bash
        sudo update-crypto-policies --set DEFAULT:NO-HMAC-SHA1
        ```

    5. Look again:

        ```bash
        update-crypto-policies --show
        grep -c 'hmac-sha1' /etc/crypto-policies/back-ends/openssh.config
        ```

    6. Put the default back:

        ```bash
        sudo update-crypto-policies --set DEFAULT
        ```

    **Check your work:** step 1 prints `97a69328…d865` for keyA and `9eab2c87…0ff8` for keyB. Step 2 prints the keyA tag after `= `. Step 3 prints `DEFAULT`, then `hmac-sha1-etm@openssh.com` and `hmac-sha1`. Step 4 prints `Setting system policy to DEFAULT:NO-HMAC-SHA1` and a note recommending a restart. Step 5 prints `DEFAULT:NO-HMAC-SHA1` and `0`. After step 6, step 3 prints the two SHA-1 names again.

    ??? success "What just happened?"
        The same message gave two unrelated tags, because the key is part of the input. Anyone can check a tag only if they hold the key, and only they could have made it. The policy module rewrote the generated back-end files so OpenSSH no longer offers either SHA-1 MAC. Running services keep their old settings until they restart, which is what the restart note means.

    **Clean up:** step 6 restores DEFAULT. Check with `update-crypto-policies --show`.

!!! lab "Lab 4: Fast hash against slow hash"

    - **Tier** A: one Rocky 10.3 VM with sudo
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10.3 VM; the timings below came from one core of a 4-vCPU x86_64 host
    - **Tested on** Rocky 10.3 container (`rockylinux/rockylinux:10.3`), all steps, 2026-12-06; not run on a VM
    - **Promise** none: password storage is not one of the four

    **Goal:** Find the two settings that pick your password hash, create a test account, read its prefix, and measure what "slow" means on your CPU.

    **You'll need:** a Rocky 10.3 VM with sudo.

    1. Read the two settings (and the third, for the `libuser` tools):

        ```bash
        grep '^ENCRYPT_METHOD' /etc/login.defs
        grep 'password.*pam_unix' /etc/pam.d/system-auth
        grep crypt_style /etc/libuser.conf
        ```

    2. Create a test account, set a password and read only the algorithm and cost:

        ```bash
        sudo useradd demo60
        echo 'demo60:Correct-Horse-60' | sudo chpasswd
        sudo getent shadow demo60 | cut -d: -f2 | cut -d'$' -f1-3
        ```

    3. Save the timing script as `/tmp/guess-rate.py`:

        ```python title="/tmp/guess-rate.py"
        import ctypes, ctypes.util, hashlib, time, warnings
        warnings.simplefilter("ignore")
        import crypt  # (1)!
        lib = ctypes.CDLL(ctypes.util.find_library("crypt"))
        lib.crypt_gensalt.restype = ctypes.c_char_p
        lib.crypt_gensalt.argtypes = [ctypes.c_char_p, ctypes.c_ulong, ctypes.c_char_p, ctypes.c_int]
        def rate(fn, secs=2.0):
            n, t0 = 0, time.perf_counter()
            while time.perf_counter() - t0 < secs:
                fn(); n += 1
            return n / (time.perf_counter() - t0)
        guess = b"Correct-Horse-60"
        s6 = lib.crypt_gensalt(b"$6$", 0, None, 0).decode()  # (2)!
        sy = lib.crypt_gensalt(b"$y$", 0, None, 0).decode()
        print("sha256 %12.0f guesses/s" % rate(lambda: hashlib.sha256(guess).digest()))
        print("$6$    %12.0f guesses/s" % rate(lambda: crypt.crypt(guess.decode(), s6)))
        print("$y$    %12.0f guesses/s" % rate(lambda: crypt.crypt(guess.decode(), sy)))
        ```

        1. Python 3.12's `crypt` module calls the same libxcrypt that `passwd` uses. It is deprecated in Python and gone in 3.13, which is fine for a one-off measurement.
        2. Ask libxcrypt for a fresh salt with its default cost, exactly as a new password would get. Nothing is printed except the rates.

    4. Run it:

        ```bash
        python3 /tmp/guess-rate.py
        ```

    **Check your work:** step 1 prints `ENCRYPT_METHOD YESCRYPT`, a `pam_unix.so yescrypt` line and `crypt_style = yescrypt`. Step 2 prints `$y$j9T`. Step 4 prints three rates. Ours were 2,760,420, 532 and 83 guesses per second; yours will differ, but the order and the rough ratios (thousands of times between the first and the last, about six between the last two) should hold. If step 1 shows `SHA512` anywhere, a hardening profile or a hand edit has changed it: read the second worked story.

    ??? success "What just happened?"
        `chpasswd` read `ENCRYPT_METHOD` and produced a yescrypt field with the default cost `j9T`. The script hashed the same guess three ways for two seconds each. Every guess against a yescrypt field also needs about 16 MiB of memory, which is what makes it expensive on GPUs as well as on CPUs.

    **Clean up:** `sudo userdel -r demo60; rm /tmp/guess-rate.py`

### Practice terminal

<div class="terminal-sim" data-title="Encoding, hash or HMAC?" data-done="Done. Encoding goes both ways, a hash one way, and an HMAC needs the key." markdown>

<div class="task" data-expect="echo -n hello | base64" data-match="(echo -n hello|printf hello|printf '%s' hello) ?\| ?base64" data-hint="Pipe the word, with no newline, into base64." markdown>

**Step 1.** Encode the word `hello` as Base64. Do not include a newline.

```text
aGVsbG8=
```

</div>

<div class="task" data-expect="echo aGVsbG8= | base64 -d||echo -n aGVsbG8= | base64 -d||echo aGVsbG8= | base64 --decode||echo -n aGVsbG8= | base64 --decode" data-hint="base64 has a decode option." markdown>

**Step 2.** Turn `aGVsbG8=` back into text. Anyone can do this.

```text
hello
```

</div>

<div class="task" data-expect="echo -n hello | sha256sum" data-match="(echo -n hello|printf hello) ?\| ?sha256sum" data-hint="Pipe the word, with no newline, into sha256sum." markdown>

**Step 3.** Take the SHA-256 digest of `hello`. There is no option to undo this one.

```text
2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824  -
```

</div>

<div class="task" data-expect="echo -n hello | openssl dgst -sha3-256" data-match="(echo -n hello|printf hello) ?\| ?openssl dgst -sha3-256" data-hint="openssl dgst takes the hash name as an option, such as -sha3-256." markdown>

**Step 4.** Now the SHA3-256 digest of `hello`, with `openssl`.

```text
…(stdin)= 3338be694f50c5f338814986cdf0686453a888b84f424d792af4b9202398f392
```

</div>

<div class="task" data-expect="echo -n hello | openssl dgst -sha256 -hmac keyA" data-match="(echo -n hello|printf hello) ?\| ?openssl dgst -sha256 -hmac '?keyA'?" data-hint="openssl dgst -sha256 with the -hmac option, followed by the key." markdown>

**Step 5.** Make an HMAC-SHA256 tag of `hello` with the key `keyA`.

```text
…(stdin)= 97a693289f8eb0dea08edafe4408cf8ce3e52d1d1cd4bc4c3701d46cd328d865
```

</div>

</div>

The digests and the tag in this terminal are the values captured on Rocky 10.3; the label before `= ` is trimmed, because we could not capture the `openssl` command's own output.

## Common pitfalls

!!! pitfall "Trusting a checksum from the same place as the file"
    A digest you download from the same mirror as the ISO proves integrity against accidents, not against the mirror. Verify the signature on the CHECKSUM file first ([module 47](47-trust-signatures-and-keys.md)).

!!! pitfall "Storing passwords with a fast hash"
    SHA-256 is an excellent hash and a poor password store: on one core we measured about 2.7 million guesses a second against it, and 83 against yescrypt. Use the system's password hashing (`passwd`, `chpasswd`, or `crypt()` with a `$y$` salt) or argon2id in your own applications.

!!! pitfall "Treating the salt as a secret"
    The salt is stored in the clear on purpose. Hiding it adds nothing and complicates migrations. What matters is that each account gets its own random one, which the system does for you.

!!! pitfall "Watching entropy_avail and installing haveged"
    On Rocky 10 `entropy_avail` reads 256 and is not a gauge. Nothing drains it, and no extra daemon is needed. The only real early-boot concern is handled by `getrandom()` waiting.

!!! pitfall "Calling HMAC-SHA1 broken"
    SHA-1 collisions do not break HMAC-SHA1. If a scanner or a policy requires removing it, use `DEFAULT:NO-HMAC-SHA1` on Rocky 10.3, and say in the ticket that it is hygiene, not an emergency.

!!! pitfall "Changing one of the two password settings"
    `login.defs` drives `chpasswd` and `newusers`; the `pam_unix` line drives `passwd`. Change one and the prefix depends on which tool last set the password. Change both, through the tools that own them.

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/60-random-and-hashes.md`. On your Rocky 10.3 VM, run each command below, paste the output under a heading with today's date, and add one line saying what it means.

    1. `cat /proc/sys/kernel/random/entropy_avail`: the generator's counter (expect 256).
    2. `grep '^ENCRYPT_METHOD' /etc/login.defs` and `grep 'password.*pam_unix' /etc/pam.d/system-auth`: the two password-hash settings.
    3. `sudo getent shadow "$USER" | cut -d: -f2 | cut -c1-3`: the prefix of your own password field, nothing more.
    4. `update-crypto-policies --show` and `grep -o 'hmac-sha1[^,]*' /etc/crypto-policies/back-ends/openssh.config`: the policy, and whether SSH still offers SHA-1 MACs.

    **A good entry proves:** where your keys come from, which algorithm protects your local passwords and which settings chose it, and whether HMAC-SHA1 is on, with a date. Module 69 collects these entries into a readiness report.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `od -An -N16 -tx1 /dev/urandom` | Print 16 random bytes from the kernel as hex |
| `openssl rand -hex 32` | Print 32 random bytes from OpenSSL's generator |
| `cat /proc/sys/kernel/random/entropy_avail` | Show the kernel counter (256 on Rocky 10; not a gauge) |
| `sha256sum FILE` | SHA-256 digest of a file |
| `sha256sum -c FILE.CHECKSUM` | Compare files against a CHECKSUM list (check its signature first) |
| `openssl dgst -sha3-256 FILE` | SHA3-256 digest of a file |
| `openssl dgst -sha256 -hmac KEY FILE` | HMAC-SHA256 tag of a file with a key |
| `openssl kdf -keylen 32 -kdfopt digest:SHA256 -kdfopt key:SECRET -kdfopt salt:SALT -kdfopt info:LABEL HKDF` | Derive a 32-byte key with HKDF |
| `base64 FILE` and `base64 -d FILE` | Encode and decode Base64 (no secrecy) |
| `grep '^ENCRYPT_METHOD' /etc/login.defs` | Password hash for `chpasswd` and `newusers` |
| `grep 'password.*pam_unix' /etc/pam.d/system-auth` | Password hash for `passwd` |
| `update-crypto-policies --show` | Current system crypto policy and modules |
| `sudo update-crypto-policies --set DEFAULT:NO-HMAC-SHA1` | Remove HMAC-SHA1 from every library the policy reaches (Rocky 10.3 and later) |
| `ls /usr/share/crypto-policies/policies/modules/` | List the policy modules this release ships |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

Name the four promises and one tool family for each.

Secrecy: cipher. Integrity: hash or MAC. Authenticity: MAC or signature. Agreement: key exchange or KEM.

</div>

<div class="card" markdown>

Is Base64 encryption?

No. It is an encoding. Anyone can decode it, with no key.

</div>

<div class="card" markdown>

What does a matching `sha256sum` prove?

That the file matches the digest you compared it with. Nothing about who made either, unless the digest came from a source the attacker cannot change, such as a signed CHECKSUM file.

</div>

<div class="card" markdown>

`/dev/random` or `/dev/urandom` for keys on Rocky 10?

Either. Same generator, same quality once seeded. New code should call `getrandom()`, which waits for the first seed.

</div>

<div class="card" markdown>

What is the difference between a hash and a MAC?

A MAC also takes a secret key. Anyone can compute a hash; only key holders can compute or check a MAC.

</div>

<div class="card" markdown>

Is HMAC-SHA1 broken by SHA-1 collisions?

No. HMAC does not rely on collision resistance. Rocky 10.3 adds `NO-HMAC-SHA1` to remove it for compliance.

</div>

<div class="card" markdown>

Is a password salt secret?

No. It is stored in the clear. Its job is to make equal passwords hash differently and defeat precomputed tables.

</div>

<div class="card" markdown>

Which two settings decide the password hash on Rocky 10?

`ENCRYPT_METHOD` in `/etc/login.defs` (for `chpasswd`, `newusers`) and the `pam_unix.so` option in `/etc/pam.d/system-auth` (for `passwd`). Both say yescrypt by default.

</div>

<div class="card" markdown>

Does a quantum computer break SHA-256?

No. Grover's algorithm could at most halve the bits of work in theory (256 to 128). Hashes stay; post-quantum algorithms are built from them.

</div>

<div class="card" markdown>

What is HKDF for?

Turning one shared secret into many independent keys, each tied to a label. TLS 1.3 derives every traffic key with it.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - Name the promise before the tool: secrecy, integrity, authenticity or agreement. Password storage is a fifth job with its own tool.
    - One kernel generator cuts every key, nonce and salt. `getrandom()`, `/dev/urandom` and `/dev/random` all reach it, `entropy_avail` reads 256, and nothing runs out.
    - A hash is a fingerprint anyone can take. It proves integrity only against a value the attacker cannot replace.
    - A MAC adds a shared key, so only key holders can make or check the tag. HMAC-SHA1 is not broken; Rocky 10.3's `NO-HMAC-SHA1` removes it for compliance.
    - Passwords need slow, salted, memory-hard hashing. Rocky 10 uses yescrypt (`$y$j9T`), set in `login.defs` and in the `pam_unix` line; keep the two in step.
    - Encoding (Base64, hex) is not encryption.
    - The quantum turn leaves hashes, MACs and the random generator in place. Grover at most halves a hash's strength, and ML-KEM, ML-DSA and SLH-DSA are built from hashes.

!!! unknown "What nobody outside the project can tell you"
    Which password hash your organisation's compliance profile will force. That is decided by your auditors and the profile you apply, not by Rocky. You can read the result yourself: `grep '^ENCRYPT_METHOD' /etc/login.defs` for `chpasswd` and `newusers`, and `grep 'password.*pam_unix' /etc/pam.d/system-auth` for `passwd`. If they disagree, so will your users' hashes.

## Go deeper

- [[man:random(4)]] [[man:getrandom(2)]] [[man:sha256sum(1)]] [[man:openssl-dgst(1)]] [[man:openssl-kdf(1)]] [[man:crypt(5)]] [[man:login.defs(5)]] [[man:pam_unix(8)]] [[man:update-crypto-policies(8)]]
- [RFC 5869, HKDF](https://datatracker.ietf.org/doc/html/rfc5869): the extract-then-expand key derivation every TLS 1.3 key comes from.
- [RFC 2104, HMAC](https://datatracker.ietf.org/doc/html/rfc2104): the construction, and why it does not lean on collision resistance.
- [RFC 9106, Argon2](https://datatracker.ietf.org/doc/html/rfc9106): the memory-hard function LUKS2 uses for passphrases.
- [NIST FIPS 202, SHA-3](https://csrc.nist.gov/pubs/fips/202/final): SHA-3 and SHAKE, the hashes inside ML-KEM and ML-DSA.
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy and module files this module reads, including `NO-HMAC-SHA1`.
- Related modules: [03](03-users-groups-and-sudo.md) for shadow and PAM, [47](47-trust-signatures-and-keys.md) for signed checksums and `rpm -Kv`, [10](10-lvm-raid-and-encryption.md) for LUKS2, [33](33-tls-and-crypto-policies.md) for running crypto policies day to day.

**Next:** [61 · Locking the data](61-symmetric-ciphers-and-aead.md)
