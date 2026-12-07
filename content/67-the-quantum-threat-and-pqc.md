---
title: "The quantum threat and the new maths: Shor, Grover, lattices and the PQC family"
description: A large quantum computer would break the public-key half of cryptography and only weaken the symmetric half. Learn what Shor and Grover do, why key exchange moved first, how noisy equations make ML-KEM and ML-DSA hard, and what Rocky 10 already uses.
---

# 67 · The quantum threat and the new maths: Shor, Grover, lattices and the PQC family

<ul class="module-meta">
  <li>⏱ ~2.5 hours</li>
  <li>3 labs + 1 optional</li>
  <li>Builds on: 61 · Locking the data, 62 · Strangers agree on a secret, 66 · The algorithm catalog</li>
  <li>Environment: Tier A</li>
  <li>Verified: Rocky 10.3 policy files, TLS handshakes and post-quantum key sizes, 2026-12-06</li>
</ul>

Someone is recording your SSH session today. They cannot read it, and nobody alive can. When could they? If the key exchange was classical, the honest answer is "on the day a large quantum computer exists", and nobody knows that date. If it was the hybrid that Rocky 10.1 and later use by default, the answer is "not even then, as long as the new maths holds".

This module explains that difference without the algebra. You will see what a quantum computer would break and what it would only dent, why key exchange moved first and signatures are still moving, how a few noisy equations replace the old maths, and which of the new algorithms your Rocky machine already has.

<div class="series-strip crypto-strip" data-here="4 5" data-pq="2:holds 3:holds 4:risk 5:risk" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Exchange and Sign (boxes 4 and 5 of 6). A large quantum computer would break the classical tools in both boxes; Hash and MAC and Cipher hold. Before: the algorithm catalog (module 66). After: post-quantum on Rocky (module 68).*

<div class="quiz" data-title="Retrieval: module 61" data-answer="2" markdown>

AES-128 and AES-256 differ in what?

- AES-256 encrypts in 256-bit blocks, AES-128 in 128-bit blocks
- The key length, and so the work a brute-force search needs
- AES-256 is an AEAD mode, AES-128 is not

Right. Both use 128-bit blocks. The number is the key length, and for a good cipher the key length is its bits of security.

</div>

<div class="quiz" data-title="Retrieval: module 62" data-answer="3" markdown>

What does a KEM do that Diffie-Hellman does not?

- It signs the handshake so you know who answered
- It encrypts the bulk data
- One side picks a secret and seals it to the other side's public key; the other side opens it

Right. In a KEM one side alone chooses the secret. ML-KEM is a KEM, which is why Rocky's hybrid sends an encapsulation key one way and a ciphertext back.

</div>

<div class="quiz" data-title="Retrieval: module 66" data-answer="1" markdown>

Which job does `X25519MLKEM768` do?

- Key exchange: it agrees on a secret
- Signature: it proves who the server is
- Bulk encryption: it protects the records

Right. It is a TLS group name, so it lives in the exchange box. The signature and the cipher have their own names.

</div>

!!! abstract "What you'll learn"
    - Say in one sentence what Shor's algorithm breaks and what Grover's algorithm only weakens.
    - Sort any use of crypto on a Rocky machine into "harvest now, decrypt later", "future forgery" or "neither".
    - Use Mosca's inequality to decide whether a data flow is already late, without guessing the year a quantum computer arrives.
    - Explain learning with errors with noisy equations, and say why hybrids and a hash-only backup exist.
    - Name the post-quantum family (ML-KEM, ML-DSA, SLH-DSA, LMS and XMSS, FN-DSA, HQC), the job of each, and its status on 2026-12-06.
    - List, size and use the post-quantum algorithms in Rocky 10.3's OpenSSL, including a self-signed ML-DSA certificate.

## The big picture

### The quantum turn in one sentence

> A large fault-tolerant quantum computer, which nobody has yet, would break the public-key half of cryptography (agreeing on keys and signing) but only weaken the symmetric half, so post-quantum crypto replaces exactly two boxes: key exchange first, because recorded traffic can be decrypted later, and long-lived signing keys early, because they are trusted for years.

Every section below hangs off that sentence. Three words in it carry the weight. **Large fault-tolerant quantum computer**: a machine with enough reliable qubits to run Shor's algorithm against real key sizes; the field calls it a **CRQC**, a cryptographically relevant quantum computer. **Public-key half**: RSA, elliptic curves and Diffie-Hellman, the tools of boxes 4 and 5. **Symmetric half**: AES, ChaCha20, SHA-2 and SHA-3, the tools of boxes 2 and 3.

```mermaid
flowchart TB
    accTitle: What a large quantum computer would do to each kind of tool
    accDescr: Shor's algorithm breaks classical key exchange and classical signatures. Grover's algorithm only weakens ciphers and hashes. Each branch ends in its risk and in Rocky's answer.
    Q["Large quantum computer (none exists yet)"] --> S["Shor's algorithm"]
    Q --> G["Grover's algorithm"]
    S --> KX["Key exchange: X25519, ECDH, RSA"]
    S --> SG["Signatures: RSA, ECDSA, Ed25519"]
    G --> SY["Ciphers and hashes: AES, SHA-2, SHA-3"]
    KX --> H["Harvest now, decrypt later"]
    SG --> F["Future forgery"]
    SY --> W["Weakened, not broken"]
    H --> A1["Rocky 10.1 and later: ML-KEM hybrid by default"]
    F --> A2["ML-DSA and SLH-DSA: in progress"]
    W --> A3["AES-256 and SHA-2: keep them"]
```

Read the diagram from the top. A quantum computer brings two algorithms. Shor's breaks the classical key exchange and the classical signatures outright, which creates two risks: recorded traffic opened later, and signatures forged later. Grover's only speeds up guessing, so ciphers and hashes lose some margin and stay in service. Rocky already answers the first risk by default, is preparing for the second, and needs no change for the third.

### The few things that solve most problems

| Use on a Rocky machine | Shor or Grover? | Exposure | Urgency |
|---|---|---|---|
| TLS and SSH session key exchange | Shor breaks | [[pq:hndl]] | First. Done by default since Rocky 10.1 [[state:hybrid]] |
| TLS and SSH handshake signature | Shor breaks | [[pq:forgery]] only while a connection is live | Later [[state:classical]] |
| Package, firmware, boot and root CA keys | Shor breaks | [[pq:forgery]] for as long as machines trust the key | Early, because new keys must reach every machine first [[state:pending]] |
| AES-256 disks, SHA-2 hashes | Grover weakens | [[pq:neither]] in practice | None |
| Password hashes in `/etc/shadow` | Grover at most | [[pq:neither]] | None |

To pick the row, ask two questions. Is there public-key crypto in it at all? If not, it is the last two rows and you are done. If there is, does it agree on a key for data someone could record (first row), or does it sign something (second and third rows, split by how long the signature is trusted)?

### Words you'll see

| Term | Plain meaning |
|---|---|
| **CRQC** | Cryptographically relevant quantum computer: one big and reliable enough to break RSA or elliptic curves. None exists. |
| **Shor's algorithm** | A quantum algorithm that factors numbers and solves discrete logarithms quickly. It breaks RSA, DH and every elliptic-curve scheme. |
| **Grover's algorithm** | A quantum search that needs about the square root of the guesses. It halves a key's bits of security in theory. |
| **Harvest now, decrypt later** | Record encrypted traffic today, decrypt it once a CRQC exists. Short form: HNDL. |
| **Future forgery** | Use a CRQC to compute a private key from a public key, then sign whatever you like under it. |
| **Mosca's inequality** | X + Y > Z: if data must stay secret X years and moving takes Y years, you are late when a CRQC comes within Z years. |
| **Lattice** | A regular grid of points in many dimensions. The new KEM and signature hide their secrets in lattice problems. |
| **LWE** | Learning with errors: solve linear equations where every answer has a small random error added. Easy without noise, hard with it. |
| **ML-KEM** | The NIST post-quantum KEM (FIPS 203), built on module lattices. Formerly Kyber. |
| **ML-DSA** | The main NIST post-quantum signature (FIPS 204), built on module lattices. Formerly Dilithium. |
| **SLH-DSA** | A post-quantum signature built only from hash functions (FIPS 205). Big and slow, very conservative. Formerly SPHINCS+. |
| **LMS, XMSS** | Older hash-based signatures that keep a counter (state). Approved for firmware and code signing. |
| **FN-DSA** | A compact lattice signature from Falcon. Draft standard, not final. |
| **HQC** | A code-based KEM chosen in 2025 as a backup to ML-KEM. Standard not yet published. |
| **Hybrid** | A classical algorithm and a post-quantum one used together, so an attacker must break both. |
| **Crypto-agility** | Being able to swap algorithms by changing configuration, not rewriting software. On Rocky, the crypto policy is the switch. |
| **NIST security category** | A strength level from 1 to 5. Category 1 is about as hard as breaking AES-128, 3 is AES-192, 5 is AES-256. |
| **CNSA 2.0** | The US National Security Agency's algorithm suite for national security systems. It asks for the largest parameter sets. |

## The core skill: harvest, forgery or neither?

[[pq:hndl]] [[pq:forgery]] [[pq:neither]]

The one skill this module teaches is sorting. Given any use of crypto, put it in one of three bins. The bin tells you how urgent it is and which tool fixes it.

| Question | If yes | If no |
|---|---|---|
| 1. Does it use public-key crypto (RSA, DH, an elliptic curve)? | Go to 2 | **Neither.** Grover at most. Keep AES-256 and SHA-2. |
| 2. Does the public-key part agree on a key that protects data someone could record? | **Harvest now, decrypt later.** Needs post-quantum key exchange now. | Go to 3 |
| 3. Is the signature checked again later, or is the key trusted for years? | **Future forgery, early.** Plan the new key now. | **Future forgery, later.** A forged signature only helps an attacker during a live connection. |

<div class="decision" markdown>

<div class="node" data-id="start" markdown>

**Does it use public-key crypto (RSA, Diffie-Hellman, an elliptic curve)?**

<button data-goto="job">Yes</button> <button data-goto="neither">No, only a cipher, hash or MAC</button>

</div>

<div class="node" data-id="job" markdown>

**What does the public-key part do?**

<button data-goto="hndl">Agrees on a key for data in transit</button> <button data-goto="when">Signs something</button>

</div>

<div class="node" data-id="when" markdown>

**When is the signature checked?**

<button data-goto="early">Again and again, for years (packages, firmware, root CA)</button> <button data-goto="late">Once, during a live handshake</button>

</div>

<div class="node" data-id="neither" markdown>

**Neither.** Grover only weakens symmetric tools. AES-256 and SHA-256 keep a large margin. Nothing to migrate.

</div>

<div class="node" data-id="hndl" markdown>

**Harvest now, decrypt later.** A recording made today can be opened by a future CRQC. Use hybrid key exchange now. On Rocky 10.1 and later, TLS and SSH already do by default; check the peers that cannot.

</div>

<div class="node" data-id="early" markdown>

**Future forgery, early.** A CRQC could sign new packages or firmware under the old key. The replacement key must reach every machine before that day, so the work starts years ahead.

</div>

<div class="node" data-id="late" markdown>

**Future forgery, later.** Forging yesterday's handshake signature achieves nothing: that connection is over. Move these when post-quantum certificates are practical.

</div>

</div>

### Practice: sort these

Decide the bin for each, then open the answer.

1. The VPN between two data centres uses WireGuard with no preshared key.
2. Your LUKS2 disks use `aes-xts-plain64` with a passphrase.
3. The UEFI Secure Boot keys that sign your bootloader.

??? success "Answer"
    1. **Harvest now, decrypt later.** WireGuard agrees on keys with Curve25519, which Shor breaks. WireGuard's optional preshared key is a symmetric secret mixed into that exchange; distributed out of band, it closes this gap.
    2. **Neither.** The passphrase goes through a password hash and the data is encrypted with AES. No public-key step exists, so there is nothing for Shor to break.
    3. **Future forgery, early.** Firmware checks these signatures on every boot, for the life of the machine. A forged bootloader signature would be accepted wherever the old key is trusted. [Module 48](48-trust-secure-boot-and-reproducibility.md) covers the chain.

<div class="quiz" data-answer="3" data-title="Sort it" markdown>

Your monitoring server reads `/etc/shadow` hashes for an audit. Which bin?

- Harvest now, decrypt later, because hashes can be recorded
- Future forgery, because a password hash proves identity
- Neither: a password hash is a one-way function with no public key, and Grover at most speeds up guessing

Right. Grover's square-root speed-up applies in theory, but a slow, salted password hash is already built to make guessing expensive. Weak passwords stay weak; that was true before quantum computers.

</div>

## Two quantum algorithms: a wrecking ball and a lockpick

[[promise:agreement]] [[promise:authenticity]] [[promise:secrecy]]

Classical public-key crypto rests on two problems that ordinary computers cannot solve at real sizes: factoring a large number (RSA) and the discrete logarithm (Diffie-Hellman and every elliptic curve, including X25519 and Ed25519). Peter Shor showed in 1994 that a quantum computer solves both efficiently. Lov Grover showed in 1996 that a quantum computer can search an unsorted space in about the square root of the steps. Step through the picture.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m67-wrecking-ball.svg"
</div>
<figcaption>A schematic, not a physics diagram. Each step adds one part of the story.</figcaption>
</figure>

<div class="step" data-title="Two walls today" markdown>

Today you guard secrets with two kinds of barrier. The public-key wall (RSA, elliptic curves) lets strangers agree on keys and check signatures. The symmetric door (AES-128 here) locks the data once both sides hold a key. At real key sizes, ordinary computers cannot break either one.

</div>

<div class="step" data-title="Shor: a wrecking ball" markdown>

Shor's algorithm does not pick the lock on the wall. It demolishes the wall. Factoring and discrete logarithms become easy, so a CRQC could compute any RSA or elliptic-curve private key from its public key. A bigger key does not help: RSA-4096 and P-521 fall too, just a little later. [[pq:hndl]] [[pq:forgery]]

</div>

<div class="step" data-title="Grover: a faster lockpick" markdown>

Grover's algorithm only speeds up guessing. A key with n bits of security needs about 2<sup>n/2</sup> quantum steps instead of 2<sup>n</sup>. AES-128 drops to about 64 bits in theory, AES-256 to about 128. The door is weakened, not opened. [[pq:neither]]

</div>

<div class="step" data-title="The fixes" markdown>

The two problems get two fixes. For the wall, new maths with no known quantum shortcut: lattices (ML-KEM, ML-DSA) and hashes (SLH-DSA). For the door, a longer key: AES-256, which Rocky's DEFAULT policy already lists first. [[state:hybrid]]

</div>

</div>

The figure shows the whole argument of this section. Shor turns a hard problem into an easy one, so the classical public-key tools must be replaced. Grover only makes a hard problem somewhat less hard, so the symmetric tools keep working with enough key length.

!!! analogy "Think of it like a wrecking ball and a lockpick"
    Shor is a wrecking ball against a brick wall: it does not matter how thick you build the wall, the ball goes through. Grover is a faster lockpick: it gets through a short lock sooner, so you fit a lock with twice as many pins and the pick is slow again.

    **Where it breaks:** a real lockpick works today. Neither quantum tool exists at a useful size. And Grover's "faster" is only in theory: it must run its steps one after another, so it gains little from extra machines.

### The bits ladder with a quantum computer on it

Module 61 put ciphers on one scale and module 62 put public-key algorithms on it. Here they are together. Toggle the overlay to see the same rows against a large quantum computer.

<!-- ev: m62cap cap1.py (EVP_PKEY_get_security_bits per key type) and m67cap cap1.py (SLH-DSA security bits) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
<div class="barchart" data-scale="linear" data-max="256" data-unit="bits of security" data-mark="112|DEFAULT's stated floor" data-overlay="Show a large quantum computer" data-title="Bits of security, today and against a large quantum computer" markdown>

| Algorithm | Bits of security | Kind | Large quantum computer |
|-----------|-----------------:|------|------------------------|
| RSA-2048 | 112 | classic | broken |
| RSA-3072 | 128 | classic | broken |
| P-256 (ECDH, ECDSA) | 128 | classic | broken |
| X25519, Ed25519 | 128 | classic | broken |
| AES-128 | 128 | symmetric | 64 |
| AES-256 | 256 | symmetric | 128 |
| ML-KEM-768 | 192 | pq | |
| ML-DSA-65 | 192 | pq | |
| SLH-DSA-SHA2-128s | 128 | pq | |

</div>

*Every classical public-key row breaks outright, whatever its size. The symmetric rows lose half their bits in theory, and AES-256 stays at 128 bits even then. The post-quantum rows get no quantum bar on purpose. NIST rates them by category, and a category means "at least as hard to break as AES key search of this size", for a classical or a quantum attacker. So read ML-KEM-768 and ML-DSA-65 like AES-192, and SLH-DSA-SHA2-128s like AES-128.*

For the public-key rows, the left column is what Rocky's own OpenSSL reports for each key type (`EVP_PKEY_get_security_bits`). The AES rows are their key lengths. The quantum column is the textbook effect: "broken" for Shor, half for Grover.

??? question "Is AES-128 still fine, then?"
    For most uses, yes. NIST's post-quantum guidance keeps AES-128 acceptable, because Grover's search must run as one long serial computation: splitting it over many machines gives far less than the usual speed-up, so 2<sup>64</sup> quantum steps is a floor, not a forecast. CNSA 2.0, the US national-security suite, requires AES-256 anyway. Rocky's DEFAULT policy already offers `TLS_AES_256_GCM_SHA384` first, and every handshake we captured on Rocky 10.3 chose it.

??? question "How close is Shor to real keys?"
    Nobody has run Shor's algorithm against a real-sized key. What exists are resource estimates, and they keep falling. In May 2025, Craig Gidney (arXiv 2505.15917) estimated that RSA-2048 could be factored with under one million noisy qubits in under a week, about twenty times fewer qubits than his 2019 estimate. Today's largest machines are far smaller than that and far too error-prone. The estimates matter because they move the question from "if" towards "when", which Mosca's inequality turns into a plan.

<div class="quiz" data-answer="2" markdown>

A colleague proposes moving every RSA-2048 key to RSA-8192 "to be quantum-safe". What is wrong with that?

- Nothing: Shor's algorithm needs four times more qubits, which is enough
- Shor's algorithm breaks RSA at any key size; a bigger key only delays it a little and costs a lot of speed
- RSA-8192 is not allowed by Rocky's DEFAULT policy

Right. Shor's work grows only slowly with the key size. The fix for the public-key wall is different maths, not a thicker wall.

</div>

## Harvest now, decrypt later, and future forgery

[[pq:hndl]] [[pq:forgery]] [[promise:agreement]]

If no CRQC exists, why did Rocky 10.1 turn on post-quantum key exchange in 2025? Because an attacker does not need the quantum computer today. They need a recording today and the computer later. Encrypted traffic is easy to copy and cheap to store, and a recording does not expire.

Signatures are different. A forged signature is only useful if someone checks it after the CRQC exists. Yesterday's handshake signature is never checked again. A package signature is checked every time a machine installs the package, for years. Step through the time capsule.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m67-time-capsule.svg"
</div>
<figcaption>Client left, server right, the recorder in the centre lane, time flowing down. Hatched shapes are ciphertext.</figcaption>
</figure>

<div class="step" data-title="Record today" markdown>

Two sessions cross the wire this morning. One used classical key exchange (`X25519` alone, as with `DEFAULT:NO-PQ`), the other the default hybrid (`X25519MLKEM768`). The recorder cannot read either. It copies both, key shares included, and seals them away. [[promise:secrecy]]

</div>

<div class="step" data-title="Wait" markdown>

Years pass. Nothing about the recordings changes. Forward secrecy from module 62 does not help here: it protects against a key stolen later, not against an attacker who can solve the exchange itself.

</div>

<div class="step" data-title="A CRQC arrives" markdown>

The recorder runs Shor's algorithm on the classical session's two X25519 key shares, recovers the shared secret, derives the session keys exactly as the endpoints did, and reads everything. [[pq:hndl]]

</div>

<div class="step" data-title="The hybrid holds" markdown>

The hybrid session's key came from X25519 *and* ML-KEM-768 together. Shor breaks the X25519 half and learns nothing useful, because the ML-KEM half has no known quantum shortcut. The capsule stays sealed. [[state:hybrid]]

</div>

<div class="step" data-title="Signatures are different" markdown>

Forging the server's 2026 handshake signature in 2040 achieves nothing: that conversation ended long ago. Forging a *new* package signature under a 2026 signing key that machines still trust is dangerous. That is why long-lived signing keys move early and handshake signatures can wait. [[pq:forgery]]

</div>

</div>

The figure tells one story in five steps: record, wait, break the classical exchange, fail against the hybrid, then the contrast with signatures. Only the data's secrecy period matters for key exchange; only the key's trust period matters for signatures.

### The same session, recorded twice

These two ladders show what the recorder keeps from one TLS 1.3 handshake, captured on Rocky 10.3 with Python over Rocky's OpenSSL. The sizes are in the notes.

<div class="ladder" data-title="DEFAULT:NO-PQ, classical only" data-left="Client" data-right="Server" data-observer="Recorder keeps" markdown>

<div class="msg" data-dir="right" data-label="ClientHello + X25519 share" data-seen="the client's share" markdown>
One key share: `X25519`, 32 bytes. ClientHello 512 bytes.
</div>

<div class="msg" data-dir="left" data-label="ServerHello + X25519 share" data-seen="the server's share" markdown>
The server answers with its own 32-byte share. ServerHello 122 bytes.
</div>

<div class="divider" data-label="Keys derived from one secret"></div>

<div class="msg" data-dir="left" data-lock data-label="Certificate, Finished, then app data" data-seen="ciphertext" markdown>
AES-256-GCM protects everything after this point, in both directions.
</div>

<div class="divider" data-label="Years later: a CRQC exists"></div>

<div class="msg" data-dir="both" data-label="Recorder solves X25519 from both shares" markdown>
Both shares are public, so Shor recovers the secret and every record opens. [[pq:hndl]]
</div>

</div>

<div class="ladder" data-title="DEFAULT, hybrid" data-left="Client" data-right="Server" data-observer="Recorder keeps" markdown>

<div class="msg" data-dir="right" data-label="ClientHello + two key shares" data-seen="both shares" markdown>
`X25519MLKEM768` (1,216 bytes) plus a plain `X25519` fallback (32). ClientHello 1,534 bytes.
</div>

<div class="msg" data-dir="left" data-label="ServerHello + hybrid share" data-seen="the server's share" markdown>
The server picks the hybrid and returns 1,120 bytes: an ML-KEM ciphertext plus its X25519 share. ServerHello 1,210 bytes.
</div>

<div class="divider" data-label="Keys derived from two secrets"></div>

<div class="msg" data-dir="left" data-lock data-label="Certificate, Finished, then app data" data-seen="ciphertext" markdown>
Same cipher, same suite: `TLS_AES_256_GCM_SHA384`, in both directions.
</div>

<div class="divider" data-label="Years later: a CRQC exists"></div>

<div class="msg" data-dir="both" data-label="Recorder solves only the X25519 half" markdown>
The ML-KEM half still hides its secret, so the session keys stay out of reach. [[state:hybrid]]
</div>

</div>

*In words: both handshakes take one round trip and end with the same cipher. The classical one leaves the recorder everything it needs once Shor's algorithm runs; the hybrid one does not. The price is about a kilobyte more in each direction.*

<!-- ev: captures/handshakes.txt via captures/tls/hs.py (ssl._msg_callback, localhost, P-256 cert, client default context) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: the default Rocky 10.3 ClientHello carries a hybrid share and a classical fallback"
    **Seen on:** the official Rocky 10.3 container image, x86_64, OpenSSL 3.5.9, Python 3.12 `ssl` talking to itself on localhost, 2026-12-06. With `DEFAULT`, the ClientHello was 1,534 bytes with two key shares, `X25519MLKEM768` (1,216 bytes) and `X25519` (32 bytes), and the server chose the hybrid. With `DEFAULT:NO-PQ`, the ClientHello was 512 bytes with one `X25519` share. Both negotiated `TLS_AES_256_GCM_SHA384`.

    **Check it yourself:** on a Rocky 10.1 or later VM, `openssl s_client -connect HOST:443 -servername HOST </dev/null 2>/dev/null | grep -E 'Negotiated|Temp Key'`. [Module 33](33-tls-and-crypto-policies.md#post-quantum-tls-on-rocky-10) shows the line that names the group.

??? question "Who else turned hybrid key exchange on, and when"
    Rocky is not alone, which is why a Rocky client meets the hybrid so often. OpenSSL 3.5 (released 2025-04-08) added ML-KEM, ML-DSA and SLH-DSA natively and made `X25519MLKEM768` a default TLS 1.3 key share. OpenSSH made `mlkem768x25519-sha256` its default in release 10.0 (April 2025), after shipping a different hybrid, `sntrup761x25519-sha512`, as its default since 9.0. Rocky 10 does not enable that older one: it appears in none of the 10.3 policies or subpolicies we read. Chrome and Edge from version 131 and Firefox from 132 on the desktop send `X25519MLKEM768` by default. Rocky 10 ships OpenSSH 9.9p1 and turns its hybrid on through the crypto policy, as [module 65](65-ssh-under-the-hood.md#post-quantum-ssh-on-rocky-10) shows.

<div class="quiz" data-answer="2" markdown>

"No quantum computer exists, so there is nothing to do yet." Which reply is right?

- Correct: migration can start once one is announced
- Wrong for key exchange: traffic recorded today can be decrypted once a CRQC exists, so the exchange must be post-quantum before the recording is made
- Wrong for everything: every algorithm must be replaced today

Right. Key exchange is the urgent part, which is why it moved first. Symmetric tools need nothing, and handshake signatures can follow later.

</div>

## Mosca's inequality: are you already late?

[[pq:hndl]]

Michele Mosca turned "when will a CRQC arrive?" into a question you can answer without knowing. Three numbers, all in years from now:

- **X**: how long the data must stay secret (for signatures: how long the key is trusted).
- **Y**: how long it takes you to migrate that flow to post-quantum.
- **Z**: your assumption of how long until a CRQC exists.

If **X + Y > Z**, data sent today over a classical link is exposed before its secrecy period ends. You do not need to know Z. You only need to see that for long-lived data, X + Y is already bigger than any Z you would bet on. Move the sliders.

<div class="mosca" data-x="25" data-y="5" data-z="15" data-max="40" data-presets="Hospital records:25,5|Session cookie:0,2|Firmware signing key:15,5" markdown>

**Worked example.** Records must stay secret for X = 25 years. Moving every link to hybrid key exchange takes Y = 5 years. If you assume Z = 15 years, then X + Y = 30 is more than 15, so records sent today over a classical-only link are exposed for the last 15 years of their required secrecy. Nobody knows Z. That is why key exchange moved first.

</div>

The slider makes one point visible: for data with a long secrecy period, the answer is "late" for almost any Z you choose. For a session cookie that is worthless in an hour, it is "fine" for any Z. The firmware preset is the signature case: a key that must be trusted for 15 years and takes 5 to replace is a planning problem today.

!!! unknown "What nobody outside the project can tell you"
    - **When a CRQC will exist, or whether one will.** Nobody can tell you that, including the teams building quantum computers. Resource estimates keep falling (see "How close is Shor to real keys?" above), and expert surveys such as the Global Risk Institute's Quantum Threat Timeline Report spread their answers over more than a decade. We could not check the latest report's exact wording, so we do not quote its numbers. Choose Z yourself, write it down, and revisit it every year.
    - **Whether the new lattice problems will hold for decades.** They have been studied hard for years, and NIST standardised them after a public competition that began in 2016. Confidence is high, not absolute. That is the reason for hybrids, and for SLH-DSA as a backup built on different maths.
    - **Not tested by us:** every `openssl` command on this page. The Rocky 10.3 container image has no `openssl` command-line tool, so we read the same library through Python instead; the algorithm lists and sizes match. Nothing here was run on a VM booted with `fips=1`, or on Rocky 10.0.

## The new maths: noisy equations

[[promise:agreement]] [[promise:authenticity]]

ML-KEM and ML-DSA are built on one idea, learning with errors. You already know half of it from school: three equations in three unknowns are easy to solve. The other half is noise. Add a small random error to every answer, and the same equations become a search for a needle in a haystack. Step through it.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m67-noisy-equations.svg"
</div>
<figcaption>A toy with three small unknowns. Real ML-KEM works on hundreds of unknowns with numbers that wrap around, and is not this simple.</figcaption>
</figure>

<div class="step" data-title="Exact equations are easy" markdown>

Three equations, three unknowns. Elimination, the method from school, finds a = 1, b = 2, c = 3 at once. A computer does the same for thousands of unknowns in a blink.

</div>

<div class="step" data-title="Add a little noise" markdown>

Add a small error to each answer: 14 instead of 13, 11 instead of 12. Elimination still runs, but it now returns a wrong answer, because every step multiplies and spreads the errors. You cannot tell which part of each answer is signal and which is noise.

</div>

<div class="step" data-title="Count the guesses" markdown>

Without elimination, you are left with guessing. In our toy each extra unknown multiplies the guesses by 31: three unknowns took 29,791 guesses, four took 923,521. ML-KEM-768 uses 768 unknowns. Real attackers use far smarter methods than guessing, and those methods are what set its rating at NIST category 3, but no known method, classical or quantum, makes the problem easy.

</div>

<div class="step" data-title="Turn it into a key pair" markdown>

Publish the noisy equations: that is the public key. Keep the unknowns: that is the private key. Anyone can use the public equations to wrap a secret; only the holder of the unknowns can strip the noise back off. [[promise:agreement]]

</div>

</div>

The figure shows why noise is the whole trick. Without it, the equations give the secret away; with it, the obvious method fails and only guessing is left, and guessing grows out of reach as the unknowns grow.

!!! analogy "Think of it like a blurred photo of a grid"
    Imagine a huge grid of evenly spaced points, and one dot drawn slightly off it, as if the photo were blurred. Your job is to say which grid point the dot belongs to. On paper, with two dimensions, you see it at once. Give the grid hundreds of dimensions and nobody knows a fast way to find the nearest point, with a normal computer or a quantum one.

    **Where it breaks:** "nobody knows a fast way" is a statement about today's best attacks, not a proof. The hardness depends on the number of dimensions, the size of the noise and the extra structure that makes the schemes fast. That is why the standards picked large, conservative parameters, why Rocky runs ML-KEM as a hybrid, and why a hash-only signature exists as a backup.

<details class="question" markdown>
<summary>For the curious: the lattice picture</summary>

The analogy above is the textbook picture of a lattice problem. The noisy equations are the same problem written as algebra: the grid points are the exact answers, and the noise is the blur.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m67-lattice.svg"
</div>
<figcaption markdown>A two-dimensional lattice with one blurred dot. Real schemes use hundreds of dimensions.</figcaption>
</figure>

The figure shows a slanted grid of points and one dot just off the grid; the arrow finds the nearest point, which is easy in two dimensions and has no known fast method in hundreds. The "ML" in ML-KEM and ML-DSA stands for **module lattice**: the equations are grouped into small blocks of polynomials, which makes keys smaller and the maths faster than a plain lattice of the same size. That structure is also the part cryptographers watch most closely.

</details>

??? question "Why does SHA-3 appear inside ML-KEM?"
    The equations in ML-KEM and ML-DSA are not sent in full. Each key carries a short random seed, and both sides expand it into the big matrix of coefficients with SHAKE, a SHA-3 function. The schemes also hash their inputs and outputs. So every hybrid key exchange Rocky makes by default runs SHA-3 inside, even though no group or cipher suite name mentions it. [Module 60](60-four-promises-hashes-and-randomness.md) has the hash side of the story.

<div class="quiz" data-answer="1" markdown>

Which statement about post-quantum cryptography is true?

- It is ordinary software that runs on today's CPUs; it does not need quantum hardware
- It needs a quantum network, like quantum key distribution
- It only works between machines that both have a quantum co-processor

Right. Post-quantum crypto is new maths on normal computers. Quantum key distribution (QKD) is a different, hardware-based idea that has nothing to do with ML-KEM.

</div>

## The post-quantum family

[[promise:agreement]] [[promise:authenticity]] [[state:pending]]

Six names matter. They split by job (KEM or signature) and by the maths underneath (lattices, hashes or codes). The table says what each does and what Rocky does with it.

| Name | Job | Maths | Standard | What Rocky 10.3 does with it |
|---|---|---|---|---|
| **ML-KEM** (was Kyber) | KEM [[promise:agreement]] | Module lattice | FIPS 203, final | Inside the default TLS and SSH hybrids since 10.1 [[state:hybrid]] |
| **ML-DSA** (was Dilithium) | Signature [[promise:authenticity]] | Module lattice | FIPS 204, final | Allowed first in TLS signature lists; needs an ML-DSA certificate [[state:pending]] |
| **SLH-DSA** (was SPHINCS+) | Signature | Hashes only | FIPS 205, final | In OpenSSL; the policy allows it for Sequoia and RPM verification [[state:pending]] |
| **LMS, XMSS** | Signature, stateful | Hashes only | NIST SP 800-208, final | Not in Rocky's OpenSSL; meant for firmware and code signing |
| **FN-DSA** (was Falcon) | Signature, compact | NTRU lattice | FIPS 206, draft | Not available |
| **HQC** | KEM, backup | Error-correcting codes | Not yet published | Not available |

<!-- ev: m67cap pqlist.py and cap3.sh (EVP_KEM and EVP_SIGNATURE do_all_provided; grep of CURRENT.pol and sequoia sign lines) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, crypto-policies 20260811, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    FIPS 203, 204 and 205 became final on 2024-08-13. NIST SP 800-208 (LMS and XMSS) dates from October 2020. NIST chose HQC as its backup KEM on 2025-03-11; its standard was not published by this date. The FN-DSA draft (FIPS 206) was submitted for approval in August 2025 and was not final by this date. In Rocky 10.3's OpenSSL we found ML-KEM, ML-DSA and all twelve SLH-DSA sets, and no LMS, XMSS, FN-DSA or HQC. Volatility: high for the two draft rows, low for the rest.

    **Re-check:** `openssl list -signature-algorithms`

Three things about the family trip people up:

- **Kyber is not ML-KEM on the wire.** The final standard changed details. Early browser experiments used a Kyber-based hybrid with its own name and codepoint, and it does not interoperate with `X25519MLKEM768`. The same goes for Dilithium and ML-DSA.
- **SLH-DSA is not a slower ML-DSA.** It rests on different maths: only the hash function. If lattices ever fall, SLH-DSA still stands. Its price is size and signing time.
- **LMS and XMSS must never reuse state.** Each signature uses up a one-time key, tracked by a counter. Sign twice with the same counter, for example after restoring a backup of the signing machine, and the key can be forged. That is fine for a carefully run firmware signing service and impossible for a TLS server.

### Read the names

The numbers in the names are not key sizes in bits. They pick a parameter set, and each set maps to a NIST security category.

<div class="decode" role="group" aria-label="ML-KEM-768 decoded">
<span data-slot="kex" data-note="module-lattice KEM, FIPS 203">ML-KEM</span>-<span data-slot="param" data-note="lattice dimension 3 x 256; category 3">768</span>
</div>

*Read as: the module-lattice KEM with dimension 768, rated category 3 (about AES-192). The other sets are 512 (category 1) and 1024 (category 5).*

<div class="decode" role="group" aria-label="ML-DSA-65 decoded">
<span data-slot="sig" data-note="module-lattice signature, FIPS 204">ML-DSA</span>-<span data-slot="param" data-note="a 6 by 5 matrix of polynomials; category 3">65</span>
</div>

*Read as: the module-lattice signature with a 6 by 5 matrix, rated category 3. ML-DSA-44 is category 2 and ML-DSA-87 category 5.*

<div class="decode" role="group" aria-label="SLH-DSA-SHA2-128s decoded">
<span data-slot="sig" data-note="stateless hash-based signature, FIPS 205">SLH-DSA</span>-<span data-slot="hash" data-note="the hash family inside: SHA2 or SHAKE">SHA2</span>-<span data-slot="param" data-note="category 1, about AES-128">128</span><span data-slot="param" data-note="s: small signature, slow signing; f: fast, bigger">s</span>
</div>

*Read as: the hash-based signature built on SHA-2, category 1, tuned for small signatures at the cost of slow signing.*

??? version "Comparison lens: CNSA 2.0"
    The US National Security Agency's CNSA 2.0 suite, for national security systems, asks for the largest sets: ML-KEM-1024, ML-DSA-87, LMS or XMSS for firmware, AES-256 and SHA-384 or SHA-512. By that rule `X25519MLKEM768` does not qualify, because its ML-KEM half is the 768 set. The closest TLS option on Rocky is `SecP384r1MLKEM1024`, which is in DEFAULT's group list but not first. NSA's milestones put software and firmware signing first and aim for national security systems to be quantum-resistant by 2035. Outside that world, NIST and the UK's NCSC accept ML-KEM-768.

<div class="quiz" data-answer="3" markdown>

A vendor proposes XMSS for your web servers' TLS certificates, "because it is the most conservative choice". What is the problem?

- XMSS is a KEM, not a signature
- XMSS is not post-quantum
- XMSS is stateful: every signature must use a fresh counter value, and a TLS server signs every handshake, so a restored backup or a cluster sharing the key could reuse a state and break it

Right. Stateful hash-based signatures fit a slow, careful signing service. For a busy server, use ML-DSA when certificates allow it, or SLH-DSA where its size is acceptable.

</div>

## What Rocky's library and policy already have

[[state:hybrid]] [[state:pending]] [[fence:in]]

Your Rocky machine has two layers to check. The library says what *can* be done. The crypto policy says what *may* be done. On Rocky 10.3 both already contain the new algorithms.

We listed every post-quantum algorithm in Rocky 10.3's OpenSSL by asking the library from Python, because the container image has no `openssl` command. On a VM, `openssl list` shows the same names.

<!-- ev: m67cap pqlist.py | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9 (openssl-libs 3.5.9-1.el10_3), 2026-12-06 -->
!!! evidence "Observed: Rocky 10.3's OpenSSL has seven post-quantum KEMs and fifteen post-quantum signatures"
    **Seen on:** the official Rocky 10.3 container image, x86_64, OpenSSL 3.5.9, 2026-12-06, through `EVP_KEM_do_all_provided` and `EVP_SIGNATURE_do_all_provided`. Every name came from the `default` provider.

    ```text
    KEM ['ML-KEM-512', 'ML-KEM-768', 'ML-KEM-1024', 'X25519MLKEM768', 'X448MLKEM1024', 'SecP256r1MLKEM768', 'SecP384r1MLKEM1024']
    SIGNATURE ['ML-DSA-44', 'ML-DSA-65', 'ML-DSA-87', 'SLH-DSA-SHA2-128s', 'SLH-DSA-SHA2-128f', 'SLH-DSA-SHA2-192s', 'SLH-DSA-SHA2-192f', 'SLH-DSA-SHA2-256s', 'SLH-DSA-SHA2-256f', 'SLH-DSA-SHAKE-128s', 'SLH-DSA-SHAKE-128f', 'SLH-DSA-SHAKE-192s', 'SLH-DSA-SHAKE-192f', 'SLH-DSA-SHAKE-256s', 'SLH-DSA-SHAKE-256f']
    ```

    **Check it yourself:** `openssl list -kem-algorithms` and `openssl list -signature-algorithms` on Rocky 10.1 or later. Lab 1 has a Python fallback for a machine without the `openssl` command.

The policy is where the decisions live. These are the post-quantum lines of the active DEFAULT policy on Rocky 10.3, trimmed at each `…`:

```console
$ grep -E 'MLKEM|MLDSA|KEM-ECDH' /etc/crypto-policies/state/CURRENT.pol
group = MLKEM768-X25519 P256-MLKEM768 P384-MLKEM1024 MLKEM1024-X448 X25519 SECP256R1 X448 SECP521R1 SECP384R1 FFDHE-2048 FFDHE-3072 FFDHE-4096 FFDHE-6144 FFDHE-8192
key_exchange = KEM-ECDH ECDHE DHE DHE-RSA PSK DHE-PSK ECDHE-PSK RSA-PSK ECDHE-GSS DHE-GSS
sign = MLDSA44 MLDSA65 MLDSA87 ECDSA-SHA3-256 ECDSA-SHA2-256 …
sign@sequoia = MLDSA44 MLDSA65 MLDSA87 … MLDSA65-ED25519 MLDSA87-ED448 SLHDSA-SHAKE-128S SLHDSA-SHAKE-128F SLHDSA-SHAKE-256S
sign@rpm = MLDSA44 MLDSA65 MLDSA87 … MLDSA65-ED25519 MLDSA87-ED448 SLHDSA-SHAKE-128S SLHDSA-SHAKE-128F SLHDSA-SHAKE-256S
```

Read it left to right. Hybrid groups come first in `group`, and `KEM-ECDH` (the policy's word for "hybrid KEM key exchange") comes first in `key_exchange`. Pure ML-DSA heads `sign`. For OpenPGP (Sequoia and RPM), the list ends with composite ML-DSA keys and three SLH-DSA sets, which is how Rocky's machines are ready to verify a post-quantum package signature before any package carries one.

<div class="terminal-sim" data-title="Find the post-quantum parts of the rulebook" data-prompt="[alex@rocky-lab ~]$ " markdown>

<div class="task" data-expect="update-crypto-policies --show" data-hint="update-crypto-policies has a --show option." markdown>

**Step 1.** Show which policy is active.

```text
DEFAULT
```

</div>

<div class="task" data-expect="grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config" data-match="grep (-E )?'?\^?Groups'? /etc/crypto-policies/back-ends/opensslcnf\.config" data-hint="grep for ^Groups in /etc/crypto-policies/back-ends/opensslcnf.config" markdown>

**Step 2.** Show the TLS groups OpenSSL may offer.

```text
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024/*?X25519:?secp256r1:?X448:?secp521r1:?secp384r1:?ffdhe2048:?ffdhe3072:?ffdhe4096:?ffdhe6144:?ffdhe8192
```

</div>

<div class="task" data-expect="grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/opensshserver.config" data-match="grep -o[a-zE ]* ['&quot;]?mlkem\[\^,\]\*['&quot;]? /etc/crypto-policies/back-ends/opensshserver\.config" data-hint="grep -o 'mlkem[^,]*' prints each mlkem name from the server's SSH file on its own line." markdown>

**Step 3.** List the hybrid key exchanges sshd may use.

```text
mlkem768x25519-sha256
mlkem768nistp256-sha256
mlkem1024nistp384-sha384
```

</div>

</div>

The list before the `/` in step 2 is all hybrids. The `*` in each list marks the group that gets a key share in the first message: the hybrid from the first list, and `X25519` from the second as the classical fallback. Step 3 shows SSH has three hybrids too; the two NIST-curve ones arrived in Rocky 10.2.

### What changed in each Rocky 10 release

| Release | Library | Default key exchange | Signatures |
|---|---|---|---|
| 10.0 | OpenSSL 3.2, no native ML-KEM | Classical. ML-KEM only as a preview (`crypto-policies-pq-preview` with the `TEST-PQ` subpolicy) | Classical |
| 10.1 | OpenSSL 3.5 | Hybrid first in TLS and SSH; `NO-PQ` added as the off switch | ML-DSA allowed in TLS; composite ML-DSA allowed for RPM |
| 10.2 | OpenSSL 3.5 | NIST-curve SSH hybrids; FUTURE allows only hybrids and TLS 1.3 | Unchanged |
| 10.3 | OpenSSL 3.5.9 | Unchanged; IKEv2 ML-KEM in Libreswan is opt-in, not in DEFAULT | SLH-DSA added for Sequoia and RPM; RPM's post-quantum list now follows the policy |

<!-- ev: captures/cp-changelog.txt (crypto-policies package changelog) mapped to minors by date; 10.3 row from captures/be/DEFAULT and cap3.sh | inference | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: release boundaries come from changelog dates; the 10.3 row is observed"
    **Seen on:** the `crypto-policies` changelog and generated files in the Rocky 10.3 image, 2026-12-06. The 10.3 row matches the files we read: `libreswan.config` has no ML-KEM entry on DEFAULT, and the Sequoia and RPM sign lists end with the SLH-DSA sets. Which minor release first shipped each earlier change is our reading of the changelog dates. [Module 68](68-post-quantum-on-rocky.md) shows the before and after lines for each release.

    **Check it yourself:** `rpm -q --changelog crypto-policies | grep -i -E 'mlkem|mldsa|slh|pq' | head`

Packages are the case to watch. Rocky has published a post-quantum OpenPGP key, ML-DSA-87 combined with Ed448, in its Rocky 10 key file, and [module 47](47-trust-signatures-and-keys.md#two-key-files-with-one-name-and-a-certificate-gnupg-cannot-read) found every package still signed with RSA only on 2026-11-06. The Rocky 10.3 image we checked on 2026-12-06 ships that two-certificate key file. The verification side is ready; no package we know of carries a post-quantum signature yet.

## The price: size and speed

[[promise:agreement]] [[promise:authenticity]]

Post-quantum keys and signatures are much bigger than the elliptic-curve ones they sit beside. Every number below was measured with Rocky 10.3's own OpenSSL; the chain row comes from module 64.

<!-- ev: m62cap cap1.py, m67cap cap1.py and cap2.py (EVP_PKEY keygen, encapsulate, DigestSign via ctypes); chain row from m64 mkcerts.py and cap.py | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
<div class="barchart" data-scale="log" data-unit="bytes" data-mark="1460|One TCP segment of payload (typical);14600|First flight a new TCP connection can send, about 14 KB" data-title="How big is each piece?" markdown>

| Piece | Bytes | Kind |
|-------|------:|------|
| X25519 key share | 32 | classic |
| Ed25519 signature | 64 | classic |
| ML-KEM-768 encapsulation key | 1,184 | pq |
| ML-KEM-768 ciphertext | 1,088 | pq |
| Hybrid share, client to server | 1,216 | hybrid |
| Hybrid share, server to client | 1,120 | hybrid |
| ML-DSA-65 public key | 1,952 | pq |
| ML-DSA-65 signature | 3,309 | pq |
| SLH-DSA-SHA2-128s signature | 7,856 | pq |
| SLH-DSA-SHA2-128f signature | 17,088 | pq |
| ML-DSA-65 leaf + intermediate, Certificate message | 11,098 | pq |

</div>

*The exchange pieces are more than 30 times bigger than X25519's but still fit in one TCP segment each. Signatures are the problem: one ML-DSA-65 chain takes most of the first 14 KB a new connection may send, and one fast SLH-DSA signature alone is bigger than that.*

This is the real reason signatures are moving more slowly than key exchange. A handshake carries one key share each way, but a certificate chain carries several public keys and several signatures, plus whatever the server adds. [Module 64](64-tls-under-the-hood.md#what-a-post-quantum-certificate-chain-would-cost) measured the whole first flight: 2,195 bytes with P-256, 15,683 with ML-DSA-65.

Speed is a smaller problem than people expect. These are rough timings on our build host, one core, including the overhead of calling the library from Python:

| Operation | Time per operation |
|---|---:|
| X25519: two key pairs and one shared secret | 107 µs |
| ML-KEM-768: key pair, encapsulate, decapsulate | 104 µs |
| X25519MLKEM768: the same, both halves | 235 µs |
| Ed25519: sign, then verify | 36 µs, 95 µs |
| ML-DSA-65: sign, then verify | 706 µs, 139 µs |
| SLH-DSA-SHA2-128f: sign, then verify | 15 ms, 0.9 ms |
| SLH-DSA-SHA2-128s: sign, then verify | 308 ms, 0.26 ms |

<!-- ev: m67cap cap1.py bench section (time.perf_counter over 3 to 2000 runs) | observed | rockylinux/rockylinux:10.3 container on the build host, x86_64, 2026-12-06 -->
!!! evidence "Observed: a hybrid key exchange costs about a tenth of a millisecond more than X25519"
    **Seen on:** the official Rocky 10.3 container on our build host, x86_64, OpenSSL 3.5.9, 2026-12-06. Absolute times depend on the CPU and include Python overhead; the ratios are the useful part. ML-KEM-768 on its own was as fast as X25519. SLH-DSA verifies quickly but signs slowly: the small-signature set took about a third of a second per signature.

    **Check it yourself:** Lab 2 times one SLH-DSA signature with `time`.

<div class="quiz" data-answer="2" markdown>

"Hybrid key exchange means double encryption, so it makes TLS twice as slow." What is right?

- Correct: every record is encrypted once with each half
- Wrong: the two halves only produce two secrets that are mixed into one key; the records are encrypted once, and the extra cost is about a kilobyte each way and a fraction of a millisecond
- Wrong: hybrid is slower only on FIPS machines

Right. The hybrid runs two key agreements once, at the start. Bulk encryption is unchanged.

</div>

## Hybrids: two padlocks on one chain

[[state:hybrid]] [[promise:agreement]]

A hybrid runs a classical exchange and a post-quantum one in the same message and feeds both secrets into the key derivation. To read the traffic, an attacker must break both. A CRQC breaks the classical half; an unexpected flaw in the new maths would break only the post-quantum half.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m67-two-padlocks.svg"
</div>
<figcaption markdown>Both padlocks must open before the chain comes off. Filled shapes are secrets.</figcaption>
</figure>

The figure shows X25519 and ML-KEM each producing a secret, Shor breaking only the X25519 one, and HKDF combining both into a single session key. It is not double encryption: the data is locked once, with a key that depends on both secrets.

In TLS the two secrets are joined end to end before they enter the key schedule. We measured the joined secret on Rocky 10.3: 64 bytes for `X25519MLKEM768` and `SecP256r1MLKEM768` (32 from each half), 80 bytes for `SecP384r1MLKEM1024` (48 from P-384, 32 from ML-KEM).

<div class="decode" role="group" aria-label="X25519MLKEM768 decoded">
<span data-slot="kex" data-note="classical half: X25519">X25519</span><span data-slot="kex" data-note="post-quantum half: ML-KEM-768">MLKEM768</span>
</div>

*Read as: one TLS group that runs X25519 and ML-KEM-768 together. On the wire the ML-KEM part comes first, despite the name.*

??? question "Under the hood: codepoints, byte order and sizes"
    The hybrid groups are defined by the IETF document `draft-ietf-tls-ecdhe-mlkem`. Each has a two-byte codepoint that appears in the ClientHello: `X25519MLKEM768` is 0x11EC (4588), `SecP256r1MLKEM768` is 0x11EB and `SecP384r1MLKEM1024` is 0x11ED. Only `X25519MLKEM768` puts the ML-KEM part first; the two NIST-curve hybrids put the elliptic-curve part first.

    Sizes we measured with Rocky 10.3's OpenSSL, client share then server share: `X25519MLKEM768` 1,216 and 1,120 bytes (1,184 + 32 and 1,088 + 32); `SecP256r1MLKEM768` 1,249 and 1,153 (65 bytes of P-256 point each way); `SecP384r1MLKEM1024` 1,665 both ways. OpenSSL also has `X448MLKEM1024` (1,624 bytes each way), which is not in the IETF document and not in Rocky's OpenSSL group list. The policy's `group` line does name `MLKEM1024-X448`; the Sequoia files carry an OpenPGP algorithm of that name.

??? question "Why not ML-KEM alone?"
    Pure ML-KEM is possible and smaller by 32 bytes. Rocky's `TEST-PQ` subpolicy adds pure ML-KEM groups for experiments, and is marked not for production. The argument for the hybrid is insurance: ML-KEM is young compared with X25519, and a hybrid is at least as strong as the stronger half. Some national guidance, such as CNSA 2.0, prefers pure ML-KEM-1024 and allows hybrids where a protocol needs them. The IETF document for pure ML-KEM in TLS is still a draft.

<div class="quiz" data-answer="1" markdown>

A Rocky 10.3 server negotiates `X25519MLKEM768`. Ten years later someone finds a fatal flaw in ML-KEM, and no CRQC exists yet. Can a recording of today's session be read?

- No: the X25519 half still protects the session key
- Yes: a hybrid is only as strong as its weaker half
- Yes: the flaw in ML-KEM reveals the X25519 secret too

Right. The attacker must break both halves. That is the reason Rocky runs ML-KEM as a hybrid.

</div>

## Deadlines are not predictions

[[state:pending]]

Governments and standards bodies have published migration dates. They are plans to finish the work *before* a plausible CRQC, not forecasts of when one arrives.

<!-- ev: research.json pqc-industry key_facts (NIST FIPS 203-205 date; HQC selection; OpenSSL 3.5 release post; OpenSSH 10.0 notes; NIST IR 8547 final news 2026-10-27; blueprint 10.1 and 10.3 dates) | official | standards bodies and projects, as researched 2026-12 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    ```mermaid
    flowchart TB
        accTitle: Post-quantum milestones that matter to a Rocky admin
        accDescr: From Shor's algorithm in 1994 to the NIST standards in 2024, the library releases and Rocky 10.1 in 2025, NIST's final transition report in 2026, and the 2030 and 2035 policy steps.
        T1["1994: Shor's algorithm"] --> T2["Aug 2024: FIPS 203, 204, 205 final"]
        T2 --> T3["Mar 2025: HQC chosen as backup KEM"]
        T3 --> T4["Apr 2025: OpenSSL 3.5, OpenSSH 10.0"]
        T4 --> T5["Nov 2025: Rocky 10.1, hybrids by default"]
        T5 --> T6["Oct 2026: NIST IR 8547 final"]
        T6 --> T7["Nov 2026: Rocky 10.3"]
        T7 --> T8["2030: first deprecation step"]
        T8 --> T9["2035: quantum-vulnerable public-key algorithms disallowed"]
    ```

    The chain runs from the discovery of Shor's algorithm, through the standards and the first default-on releases, to the two policy steps in 2030 and 2035. NIST published the final version of IR 8547, its transition report, on 2026-10-27. Its 2024 draft set two steps: quantum-vulnerable algorithms at the 112-bit level (such as RSA-2048) deprecated after 2030, and all quantum-vulnerable public-key algorithms disallowed after 2035, with AES and SHA-2 and SHA-3 out of scope. We have not compared the final wording with the draft, so read the final text on NIST's site before you quote it in a plan. Volatility: medium.

    **Re-check:** `rpm -q --changelog crypto-policies | head -20`

??? version "Comparison lens: other national timelines"
    - **UK NCSC** (March 2025): discover and plan by 2028, highest-priority migrations from 2028 to 2031, complete by 2035. The dates are described as indicative.
    - **European Union** coordinated roadmap (June 2025): national roadmaps by the end of 2026, high-risk use cases migrated by the end of 2030, as much as feasible by 2035.
    - **CNSA 2.0** (US national security systems): software and firmware signing first, everything quantum-resistant by 2035.
    - **Reported, not confirmed:** US Executive Order 14412 and OMB memo M-26-15 reportedly set federal deadlines for post-quantum key establishment and signatures. We have not read the primary text.

<!-- ev: research.json pqc-industry (MTC in IETF PLANTS WG; no public CA issues ML-DSA web certificates) and captures/be/DEFAULT/opensslcnf.config | official | IETF and CA ecosystem as researched 2026-12; policy line observed on Rocky 10.3 -->
??? freshness "As of 2026-12-06 on Rocky 10.3"
    No public certificate authority issues ML-DSA certificates for websites, and browsers do not accept them. The size problem from the chart above is the reason. One proposal being standardised at the IETF is **Merkle Tree Certificates**: instead of signing every certificate separately, the authority signs one summary of many certificates, and each site carries a short proof that it is included. Think of a head teacher who signs one class photo instead of every student's card, and each student carries a note saying "row 3, seat 5". Browser makers have announced experiments; nothing on Rocky depends on it yet. Volatility: high.

    **Re-check:** `grep ^SignatureAlgorithms /etc/crypto-policies/back-ends/opensslcnf.config`

<div class="quiz" data-answer="3" markdown>

What do the years 2030 and 2035 in NIST's transition plan mean?

- The years experts expect a CRQC
- The years NIST will stop publishing AES
- Policy steps for retiring quantum-vulnerable public-key algorithms, chosen to finish migration before a plausible CRQC

Right. They are deadlines for the work, not predictions of the threat.

</div>

## Worked stories

### The hospital backup link

**Symptom.** A hospital's auditor asks whether the nightly replication of patient records to the off-site Rocky 10.3 server is "quantum-safe". Records must stay confidential for 25 years.

**Evidence.** On the sending server, the policy is DEFAULT and the TLS group list starts with the hybrid:

```console
$ update-crypto-policies --show
DEFAULT
$ grep -o '^Groups = [^/]*' /etc/crypto-policies/back-ends/opensslcnf.config
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024
```

Those two outputs were captured on Rocky 10.3. But the replication goes through a vendor's storage appliance, and the policy only shows what Rocky *may* offer, not what the appliance accepts.

**Reasoning.** Mosca: X = 25, and the team estimates Y = 5 to replace or upgrade the appliance fleet. X + Y = 30. Few planners would bet that a CRQC is more than 30 years away, so any session that negotiates plain X25519 today is exposed. [[pq:hndl]] The disks at both ends use LUKS2 with AES, which is [[pq:neither]], so data at rest is not the issue.

**Fix.** Check the negotiated group on the real path, not the policy. On Rocky 10.1 or later, `openssl s_client -connect appliance.example.lan:443 -servername appliance.example.lan </dev/null 2>/dev/null | grep -E 'Negotiated|Temp Key'` names the group. If it names `X25519`, the appliance does not speak the hybrid and Rocky fell back silently. Upgrade the appliance, or route replication over a Rocky-to-Rocky TLS or SSH tunnel that negotiates the hybrid.

**Check.** The same command against the new path names `X25519MLKEM768`. Record the output, the date and the reasoning in the dossier. [Module 68](68-post-quantum-on-rocky.md) turns this into a repeatable proof for every flow.

### Why publish a post-quantum signing key with no quantum computer?

**Symptom.** A colleague inspects Rocky's key file and asks why a 2026 file holds an ML-DSA-87 key when no CRQC exists and no package is signed with it.

**Evidence.** [Module 47](47-trust-signatures-and-keys.md#two-key-files-with-one-name-and-a-certificate-gnupg-cannot-read) read the file with `sq inspect` on 2026-11-06: an RSA certificate, then a version 6 certificate with algorithm `ML-DSA-87+Ed448`, created 2026-08-11. Every package checked that day carried only the RSA signature.

**Reasoning.** A package signing key is the "future forgery, early" case. `dnf` checks signatures against keys already on the machine, for as long as the machine runs. If Rocky waited for a CRQC and then shipped a new key, the new key would arrive signed by the old, already forgeable one. Publishing the replacement years ahead lets it reach every machine through normal updates while the old key can still be trusted. The 10.3 policy already allows the matching algorithms for RPM verification, as the `sign@rpm` line above shows. [[pq:forgery]] [[state:pending]]

**Fix.** Nothing to fix. Keep `rocky-gpg-keys` updated, and use `sq` rather than GnuPG 2.4 to read the file.

**Check.** `rpm -q rocky-gpg-keys; grep -c 'BEGIN PGP PUBLIC KEY BLOCK' /etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-10` prints the package version and `2` on an updated machine. The Rocky 10.3 image we checked on 2026-12-06 printed `2`.

??? question "Diagnose it: your turn"
    A VPN vendor tells you: "Our tunnel between your Rocky 10.3 sites uses AES-256-GCM, so it is already quantum-safe." What is right and what is missing, and what do you ask for?

    ??? success "Answer"
        AES-256-GCM is fine: Grover leaves it with a large margin, so the record protection is [[pq:neither]]. The missing part is the key exchange. If the tunnel agrees on its keys with classical Diffie-Hellman or elliptic curves, recordings of it are [[pq:hndl]]. Ask which IKEv2 key exchange it negotiates. On Rocky 10.3, Libreswan can do ML-KEM in IKEv2 only when you opt in: the DEFAULT `libreswan.config` back-end has no ML-KEM entry (we checked). So "AES-256" alone answers the wrong question.

## Labs

!!! lab "Lab 1: Meet the algorithms"

    - **Tier** A: one Rocky 10 VM, 10.1 or later, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM with the `openssl` package
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the policy steps and the Python fallback were run. Steps 1 and 2 were run on a Rocky 10.3 VM on 2026-12-07 (`OpenSSL 3.5.9 29 Sep 2026`); there we printed only the first ten lines of the signature list, so the twelve SLH-DSA names were not all seen
    - **Promise** [[promise:agreement]]

    **Goal:** See that the post-quantum algorithms are in Rocky's library, and that the policy allows them.

    1. Check the versions. Rocky 10.1 and later have OpenSSL 3.5; Rocky 10.0 had 3.2.

        ```bash
        rpm -q openssl openssl-libs crypto-policies
        openssl version
        ```

    2. List the KEMs and the post-quantum signatures:

        ```bash
        openssl list -kem-algorithms
        openssl list -signature-algorithms | grep -i -E 'ML-DSA|SLH-DSA'
        ```

        On our 10.3 VM the KEM list ended like this:

        ```text
          { 2.16.840.1.101.3.4.4.2, id-alg-ml-kem-768, ML-KEM-768, MLKEM768 } @ default
          { 2.16.840.1.101.3.4.4.3, id-alg-ml-kem-1024, ML-KEM-1024, MLKEM1024 } @ default
          X25519MLKEM768 @ default
          X448MLKEM1024 @ default
          SecP256r1MLKEM768 @ default
          SecP384r1MLKEM1024 @ default
        ```

        Look for `ML-KEM-512`, `ML-KEM-768`, `ML-KEM-1024` and four hybrids (`X25519MLKEM768`, `X448MLKEM1024`, `SecP256r1MLKEM768`, `SecP384r1MLKEM1024`) in the first list, and three ML-DSA plus twelve SLH-DSA names in the second. Each name may be printed with its OID and the provider `@ default`.

    3. Now the rulebook:

        ```bash
        update-crypto-policies --show
        grep -E 'MLKEM|MLDSA|KEM-ECDH' /etc/crypto-policies/state/CURRENT.pol | cut -c1-80
        ```

    4. Optional, for a machine without the `openssl` command: ask the library directly. This is the script we ran on Rocky 10.3.

        ```bash
        cat > pqlist.py <<'EOF'
        import ctypes as C
        L = C.CDLL("libcrypto.so.3")
        CB = C.CFUNCTYPE(None, C.c_void_p, C.c_void_p)
        for kind in ("KEM", "SIGNATURE"):
            names = []
            get = getattr(L, f"EVP_{kind}_get0_name")
            get.restype, get.argtypes = C.c_char_p, [C.c_void_p]
            keep = CB(lambda obj, arg: names.append(get(obj).decode()))
            getattr(L, f"EVP_{kind}_do_all_provided")(None, keep, None)
            print(kind, [n for n in names if "ML" in n or "SLH" in n])
        EOF
        python3 pqlist.py
        ```

    **Check your work:** step 2 (or step 4) shows seven post-quantum KEM names and fifteen post-quantum signature names (the `openssl` list also has the classical KEMs `RSA`, `EC`, `X25519` and `X448`), the same as the evidence box above. Step 3 shows `DEFAULT` and three lines starting `group`, `key_exchange` and `sign`, plus the Sequoia and RPM `sign` lines. There is no LMS, XMSS, FN-DSA or HQC anywhere. On Rocky 10.0 step 2 shows no ML-KEM names at all: record that as the absence it is.

    ??? success "What just happened?"
        The library is the toolbox and the policy is the rulebook. Both already contain the new algorithms on Rocky 10.1 and later. The hybrids are in the KEM list because OpenSSL implements them as KEMs, which is exactly how TLS 1.3 uses them.

    **Clean up:** `rm -f pqlist.py`

!!! lab "Lab 2: Size them yourself"

    - **Tier** A: one Rocky 10 VM, 10.1 or later, no root needed
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: every size was measured with the same library through Python; the `openssl` command lines are read-along. On a Rocky 10.3 VM on 2026-12-07, `openssl genpkey` made ML-DSA-65, SLH-DSA-SHA2-128s and ML-KEM-768 keys without error; the sizes were not measured there
    - **Promise** [[promise:authenticity]]

    **Goal:** Measure post-quantum keys and signatures on your own machine and put them next to Ed25519.

    1. Make a key of each kind and measure its public key as DER, the encoding certificates use:

        ```bash
        mkdir -p ~/pq-lab && cd ~/pq-lab
        for a in ED25519 ML-DSA-65 SLH-DSA-SHA2-128s ML-KEM-768; do
          openssl genpkey -algorithm "$a" -out "$a.pem"
          printf '%-18s public key DER: %s bytes\n' "$a" "$(openssl pkey -in "$a.pem" -pubout -outform DER | wc -c)"
        done
        ```

    2. Sign the same small file with each signing key and measure the signatures:

        ```bash
        echo 'build 4711' > msg.txt
        for a in ED25519 ML-DSA-65 SLH-DSA-SHA2-128s; do
          openssl pkeyutl -sign -rawin -inkey "$a.pem" -in msg.txt -out "$a.sig"
          printf '%-18s signature: %s bytes\n' "$a" "$(wc -c < "$a.sig")"
        done
        ```

    3. Time one SLH-DSA signature:

        ```bash
        time openssl pkeyutl -sign -rawin -inkey SLH-DSA-SHA2-128s.pem -in msg.txt -out slow.sig
        ```

    4. Verify one signature, then break it:

        ```bash
        openssl pkeyutl -verify -rawin -inkey ML-DSA-65.pem -in msg.txt -sigfile ML-DSA-65.sig
        echo 'build 4712' > msg2.txt
        openssl pkeyutl -verify -rawin -inkey ML-DSA-65.pem -in msg2.txt -sigfile ML-DSA-65.sig
        ```

    **Check your work:** step 1 prints 44, 1974, 50 and 1206 bytes. Each is the raw key plus a small DER wrapper: 32 + 12, 1,952 + 22, 32 + 18 and 1,184 + 22, which is what we measured on Rocky 10.3. Step 2 prints 64, 3309 and 7856 bytes. Step 3 takes a noticeable fraction of a second; on our build host the library needed about 0.3 s per signature. In step 4 the first check succeeds and the second fails.

    ??? success "What just happened?"
        The ML-DSA-65 public key is about 45 times bigger than Ed25519's as DER (61 times as raw bytes), and its signature about 50 times. SLH-DSA flips the pattern: a tiny public key and a huge, slow signature. These are the numbers that decide where each one fits: ML-DSA for certificates and everyday signing, SLH-DSA where signatures are rare and trust must last.

    **Clean up:** `cd ~ && rm -rf ~/pq-lab`

!!! lab "Lab 3: A self-signed ML-DSA certificate"

    - **Tier** A: one Rocky 10 VM, 10.1 or later, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: ML-DSA-65 certificates of this shape were built and used in a TLS handshake through the library (module 64). Step 1 and the first line of step 2 were run on a Rocky 10.3 VM on 2026-12-07; the DER sizes and step 3 were not
    - **Promise** [[promise:authenticity]]

    **Goal:** Make a certificate whose key and signature are both post-quantum, and keep it for module 68.

    1. Make the key and the certificate. ML-DSA signs the message directly, so there is no `-sha256` option:

        ```bash
        mkdir -p ~/pq-cert && cd ~/pq-cert
        openssl genpkey -algorithm ML-DSA-65 -out mldsa.pem
        openssl req -x509 -new -key mldsa.pem -subj '/CN=pq.lab.example' -days 30 -out pq.crt
        ```

    2. Read the two algorithm lines and the size:

        ```bash
        openssl x509 -in pq.crt -noout -text | grep -E 'Signature Algorithm|Public Key Algorithm'
        openssl x509 -in pq.crt -outform DER | wc -c
        ```

    3. Compare with a classical certificate of the same shape:

        ```bash
        openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout ec.pem -subj '/CN=ec.lab.example' -days 30 -out ec.crt
        openssl x509 -in ec.crt -outform DER | wc -c
        ```

    **Check your work:** step 2 names ML-DSA-65 on both lines. On our VM it printed `Signature Algorithm: ML-DSA-65`, `Public Key Algorithm: ML-DSA-65` and `Signature Algorithm: ML-DSA-65` again (the outer signature). Also the certificate is roughly 5.5 KB of DER: a 1,952-byte key plus a 3,309-byte signature plus the usual fields. Module 64's ML-DSA-65 certificates were 5,514 and 5,566 bytes. The P-256 certificate in step 3 is a few hundred bytes.

    ??? success "What just happened?"
        You built the authenticity half of a fully post-quantum TLS connection. Rocky's DEFAULT policy already lists `mldsa65` in its TLS signature algorithms, so a Rocky 10.1 or later client can use this certificate today. Module 68 serves it with `openssl s_server` and proves both halves of the handshake.

    **Clean up:** keep `~/pq-cert` for module 68. When you are done with it: `rm -rf ~/pq-cert`

!!! lab "Lab 4 (optional): Noisy equations in Python"

    - **Tier** A: any machine with Python 3, no root needed
    - **Status** Tested
    - **Time** about 10 minutes
    - **Hardware** anything; the script runs in a few seconds
    - **Tested on** Rocky 10.3 official container, Python 3.12.16, 2026-12-06
    - **Promise** [[promise:agreement]]

    **Goal:** Watch noise defeat elimination, and watch guessing grow out of reach. This is a toy. It is not real ML-KEM and it is not secure.

    1. Save the script:

        ```bash
        mkdir -p ~/lwe && cd ~/lwe
        cat > noisy.py <<'EOF'
        #!/usr/bin/env python3
        # noisy.py: a toy of "learning with errors". NOT real ML-KEM, and not secure.
        import itertools, random, time
        Q = 31                                   # all arithmetic wraps around at 31
        rng = random.Random(67)

        def make(n, noise):
            secret = [rng.randrange(Q) for _ in range(n)]
            rows = []
            for _ in range(2 * n + 4):           # more equations than unknowns
                a = [rng.randrange(Q) for _ in range(n)]
                e = rng.randint(-noise, noise)   # the small error on each answer
                rows.append((a, (sum(x * s for x, s in zip(a, secret)) + e) % Q))
            return secret, rows

        def eliminate(rows, n):                  # school algebra, done modulo Q
            m = [a[:] + [b] for a, b in rows[:n]]
            for c in range(n):
                p = next(r for r in range(c, n) if m[r][c])
                m[c], m[p] = m[p], m[c]
                inv = pow(m[c][c], -1, Q)
                m[c] = [v * inv % Q for v in m[c]]
                for r in range(n):
                    if r != c and m[r][c]:
                        f = m[r][c]
                        m[r] = [(v - f * w) % Q for v, w in zip(m[r], m[c])]
            return [m[r][n] for r in range(n)]

        def brute(rows, n, noise):               # try every possible secret
            fits = []
            for guess in itertools.product(range(Q), repeat=n):
                if all(min((b - sum(x * g for x, g in zip(a, guess))) % Q,
                           (sum(x * g for x, g in zip(a, guess)) - b) % Q) <= noise
                       for a, b in rows):
                    fits.append(list(guess))
            return fits

        for noise in (0, 1):
            secret, rows = make(3, noise)
            print(f"noise {noise}: secret {secret}, elimination says {eliminate(rows, 3)}")
        print("brute force with noise 1:")
        for n in (1, 2, 3, 4):
            secret, rows = make(n, 1)
            t = time.perf_counter(); fits = brute(rows, n, 1)
            print(f"  {n} unknowns: {Q ** n:>9,} guesses, {time.perf_counter() - t:6.2f} s, secret found: {fits == [secret]}")
        print(f"each extra unknown multiplies the guesses by {Q}; ML-KEM-768 uses 768 unknowns modulo 3329")
        EOF
        ```

    2. Run it:

        ```bash
        python3 noisy.py
        ```

        This is the output we captured on Rocky 10.3. The seconds depend on your CPU; everything else is the same, because the random generator is seeded.

        ```text
        noise 0: secret [2, 3, 24], elimination says [2, 3, 24]
        noise 1: secret [22, 14, 24], elimination says [6, 11, 21]
        brute force with noise 1:
          1 unknowns:        31 guesses,   0.00 s, secret found: True
          2 unknowns:       961 guesses,   0.00 s, secret found: True
          3 unknowns:    29,791 guesses,   0.04 s, secret found: True
          4 unknowns:   923,521 guesses,   1.47 s, secret found: True
        each extra unknown multiplies the guesses by 31; ML-KEM-768 uses 768 unknowns modulo 3329
        ```

    3. Stretch: change the last loop to `(1, 2, 3, 4, 5)` and predict the time before you run it.

    **Check your work:** with noise 0, elimination returns the secret. With noise 1 it returns a wrong answer, and only brute force finds the secret. Each extra unknown multiplies the time by about 31, so the stretch run takes about 31 times as long as the 4-unknown line.

    ??? success "What just happened?"
        You saw both halves of learning with errors. Noise breaks the fast method, and the slow method grows exponentially. Real attacks are much cleverer than brute force, which is why real parameters are large and carefully chosen, but the shape of the problem is the one you just ran.

    **Clean up:** `cd ~ && rm -rf ~/lwe`

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| "Quantum computers break all encryption" in a risk report | Shor and Grover mixed up | Shor breaks public-key crypto; Grover only weakens AES and hashes. Keep AES-256 and SHA-2 |
| Plan says "replace all certificates first" | Signatures treated as the urgent part | Key exchange first (already hybrid on Rocky 10.1 and later); long-lived signing keys next; handshake certificates when practical |
| RSA-4096 or P-521 chosen "for quantum safety" | Bigger classical keys assumed to resist Shor | Use ML-KEM hybrids and ML-DSA; key size does not stop Shor |
| A vendor says its Kyber hybrid "works with ML-KEM" | Pre-standard Kyber is not ML-KEM on the wire | Ask for `X25519MLKEM768` by name and test the negotiated group |
| LMS or XMSS proposed for TLS | Stateful signatures used where state cannot be guarded | Keep them for firmware and code signing; use ML-DSA for TLS |
| "2035 is when quantum computers arrive" | Policy deadlines read as forecasts | Use Mosca: your data's X plus your migration's Y decides |
| FN-DSA or HQC written into a plan as available | Drafts treated as standards | Check the freshness box; neither is in Rocky's OpenSSL |

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/67-quantum.md`. For each item, paste the command, its output, today's date and one line saying what it means.

    1. `rpm -q openssl-libs crypto-policies; update-crypto-policies --show`: the library and the rulebook.
    2. `openssl list -kem-algorithms` (or `python3 pqlist.py`): the post-quantum KEMs this machine has.
    3. `grep -E 'MLKEM|MLDSA|KEM-ECDH' /etc/crypto-policies/state/CURRENT.pol | cut -c1-80`: what the policy allows.
    4. The sizes from Lab 2, as a small table: Ed25519, ML-DSA-65 and SLH-DSA-SHA2-128s public key and signature.
    5. Your Mosca numbers for one real data flow: X, Y, the Z you assume, and the verdict.
    6. One sentence per bin: one use on this machine that is harvest now decrypt later, one that is future forgery, and one that is neither.

    **A good entry proves:** which post-quantum algorithms this machine can use, which the policy allows, and which of your flows needs attention first, with the reasoning written down.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `openssl list -kem-algorithms` | KEMs in the library, including ML-KEM and the TLS hybrids |
| `openssl list -signature-algorithms` | Signature algorithms, including ML-DSA and SLH-DSA |
| `openssl genpkey -algorithm ML-DSA-65 -out k.pem` | Make an ML-DSA-65 key (also `ML-KEM-768`, `SLH-DSA-SHA2-128s`, `ED25519`) |
| `openssl pkey -in k.pem -pubout -outform DER` | Write the public key as DER; add `wc -c` to size it |
| `openssl pkeyutl -sign -rawin -inkey k.pem -in f -out f.sig` | Sign a file with an EdDSA, ML-DSA or SLH-DSA key |
| `openssl req -x509 -new -key k.pem -subj '/CN=NAME' -days 30 -out c.crt` | Self-signed certificate from an existing key |
| `update-crypto-policies --show` | The active policy and subpolicies |
| `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config` | The TLS groups, hybrids first |
| `grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/opensshserver.config` | The hybrid SSH key exchanges sshd may use |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

What does Shor's algorithm break, and what does Grover's algorithm do?

Shor breaks RSA, Diffie-Hellman and every elliptic curve, at any key size. Grover only speeds up guessing, halving a key's bits in theory, so AES-256 and SHA-2 stay in service.

</div>

<div class="card" markdown>

Why did key exchange go post-quantum before signatures?

Harvest now, decrypt later: traffic recorded today can be opened by a future CRQC. A handshake signature only matters while the connection is live.

</div>

<div class="card" markdown>

Which signatures must move early, and why?

Long-lived trust anchors: package, firmware, boot and root CA keys. They are checked for years, and their replacements must reach every machine before a CRQC exists.

</div>

<div class="card" markdown>

State Mosca's inequality.

If X (years the data must stay secret) plus Y (years to migrate) is more than Z (years until a CRQC), you are already late.

</div>

<div class="card" markdown>

ML-KEM: job, maths, status on Rocky?

A KEM built on module lattices (FIPS 203). Inside the default TLS and SSH hybrids since Rocky 10.1.

</div>

<div class="card" markdown>

ML-DSA versus SLH-DSA?

Both are final post-quantum signatures. ML-DSA (lattices) is the everyday choice. SLH-DSA (hashes only) is a conservative backup with small keys and big, slow signatures.

</div>

<div class="card" markdown>

LMS and XMSS: what is the catch?

They are stateful. Reusing a state, for example after restoring a backup, lets an attacker forge. Firmware and code signing only.

</div>

<div class="card" markdown>

FN-DSA and HQC: standards yet?

No, as of 2026-12-06. FN-DSA (FIPS 206) is a draft; HQC was chosen in 2025 but its standard is not published. Neither is in Rocky's OpenSSL.

</div>

<div class="card" markdown>

What is a hybrid, and is it double encryption?

A classical and a post-quantum key agreement run together, their secrets mixed into one key. An attacker must break both. The data is encrypted once.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - A large fault-tolerant quantum computer does not exist. If one is built, Shor's algorithm breaks classical public-key crypto at any key size, and Grover's algorithm only halves symmetric strength in theory.
    - Sort every use of crypto: harvest now decrypt later (key exchange), future forgery (signatures, early for long-lived keys) or neither (ciphers, hashes, password hashes).
    - Key exchange moved first because recordings last. Rocky 10.1 and later use `X25519MLKEM768` in TLS and `mlkem768x25519-sha256` in SSH by default; the default ClientHello we captured grew from 512 to 1,534 bytes.
    - Mosca's inequality replaces "when will Q-day come?" with "is X + Y bigger than any Z I would bet on?".
    - ML-KEM and ML-DSA hide secrets in noisy equations over lattices. Confidence is high, not absolute, which is why Rocky runs hybrids and why SLH-DSA exists.
    - FIPS 203, 204 and 205 are final. FN-DSA and HQC are not. LMS and XMSS are stateful and belong in firmware signing.
    - Rocky 10.3's OpenSSL has seven post-quantum KEMs and fifteen post-quantum signatures. The policy allows ML-DSA in TLS and SLH-DSA for RPM, while every package checked in module 47 was still RSA-signed.
    - Size, not speed, is why signatures lag: an ML-DSA-65 chain fills most of a new connection's first 14 KB.

## Go deeper

- [[man:openssl-list(1)]] [[man:openssl-genpkey(1)]] [[man:openssl-pkeyutl(1)]] [[man:openssl-req(1)]] [[man:crypto-policies(7)]] [[man:update-crypto-policies(8)]]
- [NIST post-quantum cryptography project](https://csrc.nist.gov/projects/post-quantum-cryptography): the standards, the drafts and the transition report.
- [FIPS 203 (ML-KEM)](https://csrc.nist.gov/pubs/fips/203/final), [FIPS 204 (ML-DSA)](https://csrc.nist.gov/pubs/fips/204/final) and [FIPS 205 (SLH-DSA)](https://csrc.nist.gov/pubs/fips/205/final): the three final standards, with the size tables this module quotes.
- [NIST SP 800-227, recommendations for KEMs](https://csrc.nist.gov/pubs/sp/800/227/final): what a KEM is and how to use one safely. [NIST SP 800-208](https://csrc.nist.gov/pubs/sp/800/208/final): LMS and XMSS.
- [draft-ietf-tls-ecdhe-mlkem](https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/): the hybrid TLS groups Rocky uses, with codepoints and byte order.
- [OpenSSL 3.5 release announcement](https://openssl-library.org/post/2025-04-08-openssl-35-final-release/) and [OpenSSH and post-quantum cryptography](https://www.openssh.com/pq.html): the two upstream projects behind Rocky's defaults.
- [NCSC: timelines for migration to post-quantum cryptography](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines): a calm, practical plan from the UK's national cyber security centre.
- [Gidney 2025, "How to factor 2048 bit RSA integers with less than a million noisy qubits"](https://arxiv.org/abs/2505.15917): the resource estimate quoted above.
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy sources, including `NO-PQ` and `TEST-PQ`.
- [Rocky Linux documentation](https://docs.rockylinux.org/): release notes for each Rocky 10 minor release.
- Related modules: [33 · Post-quantum TLS on Rocky 10](33-tls-and-crypto-policies.md#post-quantum-tls-on-rocky-10), [47 · Two key files with one name](47-trust-signatures-and-keys.md#two-key-files-with-one-name-and-a-certificate-gnupg-cannot-read), [48 · Secure Boot and reproducibility](48-trust-secure-boot-and-reproducibility.md), [62 · Forward secrecy](62-key-exchange-kems-and-signatures.md#forward-secrecy-record-now-steal-the-key-later), [64 · The cost of a post-quantum chain](64-tls-under-the-hood.md#what-a-post-quantum-certificate-chain-would-cost) and [65 · Post-quantum SSH](65-ssh-under-the-hood.md#post-quantum-ssh-on-rocky-10).

**Next:** [68 · Post-quantum on Rocky](68-post-quantum-on-rocky.md)
