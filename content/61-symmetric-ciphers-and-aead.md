---
title: "Locking the data: symmetric ciphers, modes, AEAD and bits of security"
description: One shared key locks every byte of bulk data on Rocky Linux. Read a cipher name, see why ECB leaks and nonce reuse breaks everything, know what an AEAD tag catches, why LUKS has no tag, and how to compare strength in bits.
---

# 61 · Locking the data: symmetric ciphers, modes, AEAD and bits of security

<ul class="module-meta">
  <li>⏱ ~2.5 hours</li>
  <li>5 labs</li>
  <li>Builds on: 60 · Four promises and one key cutter, 10 · LVM, RAID and Encryption</li>
  <li>Environment: Tier A</li>
  <li>Verified: Rocky 10.3 policy files, libcrypto output and TLS handshakes, 2026-12-06</li>
</ul>

Take a picture of a padlock, cut it into 16-byte blocks, and encrypt every block with AES-128 under the same key. You might expect noise. Below is what Rocky 10.3's own crypto library actually produced. On the left, the padlock is still there. On the right, the same picture with the same key and the same cipher has turned into noise. The only thing that changed is the **mode**.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m61-ecb-vs-ctr.svg"
</div>
<figcaption markdown>Made from real output: the picture's 192 blocks were encrypted by Rocky 10.3's `libcrypto` (OpenSSL 3.5.9) in the official container, with the lab key `000102…0f`. A square is filled when the first byte of its ciphertext block is 128 or more.</figcaption>
</figure>

The left grid shows ECB mode: identical input blocks gave identical output blocks, so the shape survived encryption. The right grid shows CTR mode: every block came out different, so nothing of the shape is left.

Every byte of bulk data on a Rocky server (TLS records, SSH packets, LUKS sectors, Kerberos tickets, IPsec packets) is locked by a **symmetric cipher**: one shared key that both locks and unlocks. The cipher itself is almost never the weak point. The mode, the nonce and the missing tamper check are. This module shows you all three on real Rocky output, so you can read any cipher name and say what it protects.

<div class="series-strip crypto-strip" data-here="3" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Cipher (box 3 of 6). Before: Hash and MAC. After: Exchange and Sign.*

!!! abstract "What you'll learn"
    - Tell a block cipher (AES) from a stream cipher (ChaCha20), and say why a block cipher needs a mode.
    - Read a cipher name such as `aes256-gcm@openssh.com` or `TLS_CHACHA20_POLY1305_SHA256` and say whether it gives secrecy only or secrecy plus a tamper tag (AEAD).
    - Explain two different failures: ECB leaks patterns, and a reused nonce cancels the keystream. See both in real Rocky output.
    - Explain why `openssl enc` refuses GCM, why TLS 1.3 and SSH never ask you for a nonce, and why `ssh -v` prints `MAC: <implicit>`.
    - Read which bulk ciphers each Rocky 10.3 policy allows, from the back-end files, and why FUTURE allows only 256-bit keys.
    - Say what LUKS2's `aes-xts-plain64` protects and what it does not.
    - Compare strength in bits of security, not key length, and know why quantum computers barely dent AES-256.

## The big picture

### Locking data in one sentence

> **One shared key locks and unlocks bulk data: the cipher is the lock, the mode is how a long message is packed, and AEAD adds a tamper seal, so the one rule you must never break is reusing a nonce with the same key.**

Everything in this module hangs off that sentence. **One shared key** means both ends hold the same secret. Getting it there safely is the job of key exchange, which is module 62; here we assume both sides already have it. **The cipher** is the core algorithm: AES or ChaCha20 on Rocky. **The mode** decides how the cipher is applied to data longer than one block, and a bad mode leaks, as the padlock showed. **AEAD** (authenticated encryption with associated data) means the output also carries a short **tag** that exposes any change. **The nonce rule** is the one mistake that undoes all of it.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m61-block-vs-stream.svg"
</div>
<figcaption markdown>Filled shapes are secret, outlined shapes are public, hatched shapes are ciphertext.</figcaption>
</figure>

A block cipher turns exactly one 16-byte block into another 16-byte block under a key, so it needs a mode for anything longer. A stream cipher turns a key and a public nonce into a long keystream and XORs it with a message of any length.

```mermaid
flowchart TB
    accTitle: How one shared key locks bulk data
    accDescr: A shared key feeds a cipher, AES or ChaCha20. A mode decides how long data is packed. ECB leaks patterns. CTR, CBC and XTS give secrecy only. GCM, CCM and Poly1305 give AEAD, secrecy plus a tag, which protects TLS, SSH and IPsec. XTS protects LUKS2 disks. A nonce that must never repeat feeds the mode.
    K["One shared secret key<br/>(agreed by key exchange, module 62)"] --> C["Cipher: AES or ChaCha20"]
    C --> M["Mode: how a long message is packed"]
    N["Nonce: never repeat it with the same key"] -.-> M
    M --> E["ECB: leaks patterns, never used"]
    M --> T["CTR, CBC, XTS: secrecy only"]
    M --> A["GCM, CCM, Poly1305: AEAD,<br/>secrecy plus a tag"]
    A --> R["TLS records, SSH packets, IPsec"]
    T --> D["LUKS2 disk sectors (XTS)"]
```

Read the diagram top down: a key feeds a cipher, the cipher is used through a mode, and the mode decides what you get. AEAD modes protect everything that travels on Rocky; the disk mode XTS gives secrecy only. The dotted line is the nonce: the keystream modes (CTR, GCM, ChaCha20) fail badly if it ever repeats under the same key.

### AES and ChaCha20 at a glance

Rocky uses two ciphers for almost everything. The sizes below come from Rocky 10.3's own library, read through its EVP interface on 2026-12-06.

| | AES | ChaCha20 |
|---|---|---|
| Kind | Block cipher, 16-byte blocks | Stream cipher |
| Key sizes | 128, 192 or 256 bits | 256 bits |
| AEAD form | AES-GCM and AES-CCM: 12-byte nonce, 16-byte tag | ChaCha20-Poly1305: 12-byte nonce, 16-byte tag |
| Fast because | AES-NI and VAES CPU instructions | Only add, rotate and XOR, fast even without special instructions |
| In Rocky's FIPS provider | Yes | No |
| Where Rocky uses it | First choice in TLS and SSH, LUKS2 disks (XTS), Kerberos tickets, IPsec | Second choice in TLS and SSH (not under FIPS), IPsec |

### The few things that solve most problems

| Question | Answer | Where on Rocky |
|---|---|---|
| Is this cipher name secrecy only, or secrecy plus integrity? [[promise:secrecy]] [[promise:integrity]] | Names with GCM, CCM, OCB or POLY1305 are AEAD. Everything else needs a separate MAC. | `aes256-gcm@openssh.com`, `TLS_AES_256_GCM_SHA384` |
| Why does `ssh -v` say `MAC: <implicit>`? | The cipher is AEAD, so it authenticates by itself. | [module 65](65-ssh-under-the-hood.md) |
| Can I encrypt a file with `openssl enc -aes-256-gcm`? | No. `enc` refuses AEAD modes on purpose. | Use `gpg --symmetric`; see the pitfall below |
| Does my LUKS disk detect tampering? | No. `aes-xts-plain64` has no tag. | [module 10](10-lvm-raid-and-encryption.md#encryption-with-luks2) |
| How strong is it? | Compare bits of security, not key length. | The bits-of-security chart in this module |
| Which ciphers may my server use? [[fence:in]] | Whatever the crypto policy writes to the back-end files. | `/etc/crypto-policies/back-ends/` |

If you remember one picture, make it the padlock: the cipher was the same on both sides, and only the mode decided whether the shape leaked.

### Words you'll see

| Term | Plain meaning |
|---|---|
| **Key** | The shared secret both ends hold. 128 or 256 random bits on Rocky. |
| **Block** | A fixed-size chunk a block cipher works on. 16 bytes for AES. |
| **Block cipher** | Turns one block into another under a key. AES is one. |
| **Stream cipher** | Turns a key and a nonce into a keystream. ChaCha20 is one. |
| **Keystream** | A long run of secret-looking bytes made from key and nonce, XORed with the data. |
| **XOR** | Bit-by-bit "exclusive or". XOR the same value twice and it cancels out. |
| **Mode** | The recipe for applying a block cipher to long data: ECB, CBC, CTR, GCM, XTS. |
| **ECB** | Electronic codebook: each block encrypted alone. Leaks patterns. Never use it for data. |
| **CBC** | Cipher block chaining: each block mixed with the one before. Secrecy only. |
| **CTR** | Counter mode: AES turns a counter into a keystream. Secrecy only. |
| **GCM** | Galois/Counter Mode: CTR for secrecy plus a fast tag. An AEAD mode. |
| **Poly1305** | The tag that pairs with ChaCha20 to make the AEAD cipher ChaCha20-Poly1305. |
| **IV** | Initialisation vector: the public starting value a mode needs. |
| **Nonce** | "Number used once": an IV that must never repeat under the same key. Not secret. |
| **Tag** | A short check value (16 bytes here) computed over the ciphertext. |
| **AEAD** | Authenticated encryption with associated data: ciphertext plus a tag, in one step. |
| **AAD** | Associated data: bytes the tag protects but the cipher does not hide, such as a header. |
| **XTS** | A mode for disk sectors. Secrecy only, no tag. |
| **AES-NI** | CPU instructions that run AES in hardware. VAES is the wide, newer version. |
| **Bits of security** | About how many guesses an attacker needs, as a power of two. Each bit doubles the work. |

## The core skill: read a cipher name

[[promise:secrecy]] [[promise:integrity]]

You meet cipher names in `sshd -T`, in TLS scanner output, in `luksDump` and in policy files. Every name answers the same three questions, and you can read them off the string itself.

1. **Which cipher, and how big a key?** `aes256`, `AES_128`, `CHACHA20`.
2. **Which mode?** `gcm`, `ctr`, `cbc`, `xts`, or a word that implies one.
3. **Is there a tag?** If the mode is GCM, CCM or OCB, or the name contains POLY1305, the answer is yes: it is AEAD. Otherwise the tag must come from a separate MAC, or there is none.

Here are four real names from Rocky 10.3, split into their parts.

<div class="decode" role="group" aria-label="aes256-gcm@openssh.com decoded">
<span data-slot="cipher" data-note="AES, 256-bit key">aes256</span>-<span data-slot="mode" data-note="GCM: AEAD, cipher and tag in one">gcm</span>@<span data-slot="proto" data-note="OpenSSH's own name space">openssh.com</span>
</div>

*Read as: AES-256 in GCM mode, as named by OpenSSH. AEAD, so no separate MAC is used. First in Rocky 10.3's DEFAULT SSH cipher list.*

<div class="decode" role="group" aria-label="aes256-ctr decoded">
<span data-slot="cipher" data-note="AES, 256-bit key">aes256</span>-<span data-slot="mode" data-note="CTR: secrecy only">ctr</span>
</div>

*Read as: AES-256 in counter mode. Secrecy only: SSH pairs it with a MAC from the separate `MACs` list.*

<div class="decode" role="group" aria-label="TLS_CHACHA20_POLY1305_SHA256 decoded">
<span data-slot="proto">TLS</span>_<span data-slot="cipher" data-note="ChaCha20 stream cipher, 256-bit key">CHACHA20</span>_<span data-slot="mac" data-note="Poly1305: the tag, so AEAD">POLY1305</span>_<span data-slot="hash" data-note="hash for HKDF and the transcript">SHA256</span>
</div>

*Read as: a TLS 1.3 suite using ChaCha20 with a Poly1305 tag (AEAD), and SHA-256 for the key schedule. Key exchange and signature are not in the name.*

<div class="decode" role="group" aria-label="aes-xts-plain64 decoded">
<span data-slot="cipher" data-note="AES; key size is set separately">aes</span>-<span data-slot="mode" data-note="XTS: disk mode, no tag">xts</span>-<span data-slot="param" data-note="IV is the 64-bit sector number">plain64</span>
</div>

*Read as: AES in XTS mode, with each sector's number as its IV. This is LUKS2's default. Secrecy only: there is no tag anywhere in a LUKS2 sector.*

The same reasoning as a flow you can run in your head:

```mermaid
flowchart TB
    accTitle: Is this cipher name AEAD?
    accDescr: Start with a cipher name. If it contains GCM, CCM, OCB or POLY1305 it is AEAD. Otherwise, if it contains XTS it is a disk mode with secrecy only. Otherwise, if a separate MAC is named next to it, it is secrecy plus a separate MAC. Otherwise it is secrecy only, and you must check the MAC setting.
    A["A cipher name"] --> B{"Contains GCM, CCM, OCB or POLY1305?"}
    B -- "yes" --> C["AEAD: secrecy and a tag in one step"]
    B -- "no" --> D{"Contains XTS?"}
    D -- "yes" --> E["Disk mode: secrecy only, no tag"]
    D -- "no" --> F{"Is a separate MAC named with it?"}
    F -- "yes" --> G["Secrecy plus a separate MAC"]
    F -- "no" --> H["Secrecy only: go and find the MAC setting"]
```

Two questions decide almost every case: does the name carry a tag-making mode, and if not, where does the tag come from. A name that answers "nowhere" gives secrecy only.

<div class="quiz" data-title="AEAD or not?" data-answer="3" markdown>

Which of these four Rocky names gives secrecy **and** a tamper tag by itself?

- `aes256-ctr`
- `aes-xts-plain64`
- `aes256-gcm@openssh.com`
- `aes128-cbc`

Right. GCM is an AEAD mode. CTR and CBC give secrecy only and need a separate MAC. XTS is the disk mode and has no tag at all.

</div>

### Ask Rocky itself

You do not have to trust your eyes. Python's `ssl` module on Rocky uses the system OpenSSL and the system policy, and it reports, for every suite the policy allows, which symmetric cipher it uses and whether it is AEAD.

```console
$ python3 -c 'import ssl; [print(c["name"], c["symmetric"], c["aead"]) for c in ssl.create_default_context().get_ciphers()[:6]]'
TLS_AES_256_GCM_SHA384 aes-256-gcm True
TLS_CHACHA20_POLY1305_SHA256 chacha20-poly1305 True
TLS_AES_128_GCM_SHA256 aes-128-gcm True
TLS_AES_128_CCM_SHA256 aes-128-ccm True
ECDHE-ECDSA-AES256-GCM-SHA384 aes-256-gcm True
ECDHE-RSA-AES256-GCM-SHA384 aes-256-gcm True
```

The first four are the TLS 1.3 suites, in the order the policy prefers them. The rest are TLS 1.2 suites, which still exist because DEFAULT allows TLS 1.2.

<!-- ev: m61cap cap5.sh, python3 ssl get_ciphers under each policy | observed | rockylinux/rockylinux:10.3 container, x86_64, 2026-12-06 -->
!!! evidence "Observed: DEFAULT still allows 22 TLS 1.2 suites that are not AEAD"
    **Seen on:** Rocky 10.3 official container image, x86_64, python3 3.12.16 over OpenSSL 3.5.9, 2026-12-06. Policies set with `update-crypto-policies --set`.

    | Policy | Suites allowed | AEAD | Not AEAD (all AES-CBC) |
    |---|--:|--:|--:|
    | LEGACY | 61 | 35 | 26 |
    | DEFAULT | 53 | 31 | 22 |
    | FUTURE | 9 | 9 | 0 |
    | FIPS (policy set, not FIPS mode) | 21 | 21 | 0 |

    The non-AEAD suites are TLS 1.2 suites such as `ECDHE-RSA-AES256-SHA`: AES-CBC plus HMAC-SHA1. They are allowed, not preferred. The TLS 1.3 handshake we captured on DEFAULT chose `TLS_AES_256_GCM_SHA384`. The suite counts include PSK suites that a normal web server never offers.

    **Check it yourself:** `python3 -c 'import ssl; cs = ssl.create_default_context().get_ciphers(); print(sum(c["aead"] for c in cs), "AEAD of", len(cs))'` prints `31 AEAD of 53` on DEFAULT.

### Practice: classify three names

Use the three questions. Then open the answer.

**1.** `aes128-ctr`, from the SSH cipher list.

??? success "Answer"
    AES-128 in counter mode. Secrecy only. SSH picks a MAC from its separate `MACs` list (on DEFAULT the first is `hmac-sha2-256-etm@openssh.com`) and sends the tag next to each packet.

**2.** `ECDHE-RSA-AES256-SHA`, a TLS 1.2 suite DEFAULT still allows.

??? success "Answer"
    AES-256, and the mode is hidden: TLS 1.2 names without GCM, CCM or CHACHA20 use CBC. `SHA` here means HMAC-SHA1 is the separate MAC. Secrecy plus a separate MAC, not AEAD. Python reports it as `aes-256-cbc False`.

**3.** `aes256-cts-hmac-sha384-192`, the first Kerberos encryption type in DEFAULT.

??? success "Answer"
    AES-256 in CTS mode (ciphertext stealing, a CBC variant that avoids padding), plus HMAC-SHA-384 cut to 192 bits. Authenticated, but by two separate tools, so it is not AEAD by name. It still detects tampering, because the MAC is checked before decryption.

## Block ciphers need a mode: why ECB leaks

[[promise:secrecy]]

AES on its own handles exactly one 16-byte block. Real data is longer, so something has to decide how the blocks are fed through. The simplest idea is to encrypt each block on its own. That is **ECB**, and it is the padlock on the left of the opening figure.

!!! analogy "Think of it like a rubber stamp set"
    ECB gives you one stamp per possible input block. Every time the block `YELLOW SUBMARINE` comes along, you press the same stamp. Nobody can read the stamp, but anyone can see that the same stamp appears four times, and where. A picture with large flat areas becomes a picture made of the same few stamps, so its outline shows.

    **Where it breaks:** the analogy explains only pattern leakage. It says nothing about nonce reuse, which is a different failure with a different fix (next section).

Here is the smallest possible proof: the 16-byte block `YELLOW SUBMARINE` four times in a row, under the lab key `000102030405060708090a0b0c0d0e0f`.

<div class="hexgrid" markdown>

| Block | ECB ciphertext | CTR ciphertext, IV all zero |
|---|---|---|
| 1 | ==761ab98c7086c509261f322cb3ffa7d9== | 9fe4777bc8d87bd13a0dcc23f381963c |
| 2 | ==761ab98c7086c509261f322cb3ffa7d9== | 2a035fd9da97944d1c39f0a237bd634f |
| 3 | ==761ab98c7086c509261f322cb3ffa7d9== | 1093cb1fd6cc86dfb6cb372932c8fed8 |
| 4 | ==761ab98c7086c509261f322cb3ffa7d9== | e0e867627b3de26b051f7b1fcefeb213 |

</div>

In ECB the four ciphertext blocks are identical, because the four input blocks were. In CTR each block is XORed with a different piece of keystream, so the four are unrelated.

<!-- ev: m61cap cap1.py and cap7.sh (EVP AES-128-ECB and AES-128-CTR via ctypes, od) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: ECB repeats, CTR does not"
    **Seen on:** Rocky 10.3 official container, x86_64, `libcrypto.so.3` from `openssl-libs` 3.5.9, called through Python `ctypes` (the image has no `openssl` command), 2026-12-06.

    ```console
    $ od -An -tx1 -w16 ecb.bin
     76 1a b9 8c 70 86 c5 09 26 1f 32 2c b3 ff a7 d9
    *
    $ od -An -tx1 -w16 ctr.bin
     9f e4 77 7b c8 d8 7b d1 3a 0d cc 23 f3 81 96 3c
     2a 03 5f d9 da 97 94 4d 1c 39 f0 a2 37 bd 63 4f
     10 93 cb 1f d6 cc 86 df b6 cb 37 29 32 c8 fe d8
     e0 e8 67 62 7b 3d e2 6b 05 1f 7b 1f ce fe b2 13
    ```

    The `*` is `od` saying "the same line again, until the next line shown". Even `od` noticed the repetition. AES is deterministic, so `openssl enc` on a Rocky VM gives the same bytes for the same key, IV and input.

    **Check it yourself:** Lab 1 runs it with `openssl enc` on a VM.

Rocky's policies never offer ECB for data in TLS, SSH, IPsec or LUKS. You meet it only when you call a library yourself, which is exactly when it bites.

??? question "How do CBC, CTR and GCM avoid the stamp problem?"
    **CBC** XORs each plaintext block with the previous ciphertext block before encrypting it, starting from a random IV. Equal blocks no longer give equal output. It needs padding, and padding errors were the root of a long series of TLS attacks, which is why TLS 1.3 dropped CBC entirely.

    **CTR** never feeds your data into AES at all. It encrypts a counter (nonce, then 1, 2, 3…) to make a keystream and XORs that with the data. It needs no padding and can run blocks in parallel.

    **GCM** is CTR for secrecy plus a fast tag (GHASH) computed over the ciphertext and the associated data. ChaCha20-Poly1305 is the same idea with a different cipher and a different tag.

??? question "Could the padlock picture have come out blank?"
    Yes. In ECB the whole picture became just two distinct ciphertext blocks, one for "lock" blocks and one for "background" blocks. Our shading rule (filled if the first byte is 128 or more) had to put those two blocks on different sides of 128, or both shades would match. We chose the fill characters `#` and `.`, and their two ciphertext blocks start with bytes `bd` and `58`, so they differ. Real images have many byte values per block, which is why the famous ECB pictures leak without any luck in the shading.

## The one rule: never reuse a nonce

[[promise:secrecy]]

CTR, GCM and ChaCha20 all work the same way underneath: key plus nonce makes a keystream, and the keystream is XORed with your data. The nonce is public and the key is secret. If the same key is ever used with the same nonce twice, the keystream repeats, and XOR does the rest.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m61-xor-sheet.svg"
</div>
<figcaption>Each step adds one row. This scene breaks the "nothing filled crosses the wire" rule on purpose: a reused keystream is the failure it shows.</figcaption>
</figure>

<div class="step" data-title="Key and nonce make a keystream" markdown>

AES in counter mode turns the secret key and a public nonce into a keystream S. S looks random and is as long as you need. The same key and nonce always give the same S.

</div>

<div class="step" data-title="Encrypt the first message" markdown>

Ciphertext C1 is plaintext P1 XOR S. Without S, C1 tells an observer nothing about P1 except its length.

</div>

<div class="step" data-title="Reuse the nonce" markdown>

A script encrypts a second message P2 with the same key and the same nonce. It gets the same S again. C2 is P2 XOR S.

</div>

<div class="step" data-title="The keystream cancels" markdown>

An observer XORs the two ciphertexts. C1 XOR C2 = (P1 XOR S) XOR (P2 XOR S) = P1 XOR P2. S is gone. No key was needed.

</div>

<div class="step" data-title="One known message reveals the other" markdown>

If the observer knows or guesses P1 (a file header, a greeting, a form), P1 XOR P2 XOR P1 gives P2 in the clear. Even without a guess, P1 XOR P2 leaks a lot about two pieces of text.

</div>

</div>

The scene reads top to bottom: a key and nonce make a keystream, two messages are encrypted with the same keystream, XORing the two ciphertexts removes it, and one known message then reveals the other.

!!! analogy "Think of it like a one-time pad sheet used twice"
    A spy encrypts by adding a page of random letters to the message. Used once, the page makes the message unreadable. Used twice, anyone who lays the two coded messages over each other cancels the page and is left with two plain messages mixed together, which is easy to pull apart.

    **Where it breaks:** a stream cipher never stores the sheet. It regenerates it from key plus nonce every time. That is exactly why repeating the nonce reproduces the same sheet, even though nobody wrote it down.

<div class="cryptobench" data-mode="ctr-reuse" data-a="Meet at the north gate at 9pm." data-b="The vault code is 4-8-1-5-1-6." data-title="Nonce reuse: recover message 2" markdown>

```console
$ python3 xor.py c1.bin c2.bin > x.bin
$ od -An -tx1 x.bin
 19 0d 00 54 56 00 01 4c 00 48 06 4f 0a 0a 52 1d
 1b 00 53 4c 4c 48 11 4c 41 0d 08 5d 5b 00
$ python3 xor.py x.bin p1.txt; echo
The vault code is 4-8-1-5-1-6.
```

</div>

The output above was captured on Rocky 10.3 on 2026-12-06. `c1.bin` and `c2.bin` were made with AES-256-CTR by Rocky's `libcrypto` (same key, same all-zero IV); the XOR and `od` steps ran as shown. The `x.bin` bytes are P1 XOR P2, so you get exactly these bytes on your VM whatever key you pick.

<!-- ev: m61cap cap2.sh and cap7.sh (EVP AES-256-CTR via ctypes, xor.py, od) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: a fresh nonce turns the same attack into noise"
    **Seen on:** Rocky 10.3 official container, OpenSSL 3.5.9 `libcrypto` through `ctypes`, 2026-12-06. Message 2 was encrypted a second time with the same key and a different IV, then the same two XOR steps were run.

    ```console
    $ python3 xor.py c1.bin c3.bin > y.bin; python3 xor.py y.bin p1.txt | od -An -c
     346   $ 002 223 005 031 266   V  \a   S 265 370   . 250   & 006
     311   : 212   , 202 016 211 023 316 270 367 255 376 203
    ```

    Same attack, same known P1, nothing readable. The only change was the nonce.

    **Check it yourself:** Lab 2, step 5.

### Encryption alone does not stop tampering

Nonce reuse breaks secrecy. There is a second, quieter problem with every secrecy-only mode: an attacker who knows where a byte sits can change it without knowing the key. In CTR, flipping one bit of ciphertext flips exactly the same bit of plaintext, and decryption succeeds without complaint.

<!-- ev: m61cap cap2.py (CTR bit flip, EVP AES-256-CTR via ctypes) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: one flipped bit turns 100 into 900"
    **Seen on:** Rocky 10.3 official container, AES-256-CTR from OpenSSL 3.5.9 `libcrypto`, 2026-12-06. The fifth ciphertext byte was XORed with `0x08` in transit.

    ```text
    sent:     Pay 100 EUR to Alice
    received: Pay 900 EUR to Alice
    ```

    The attacker never saw the key. They only needed to know the message format: `1` is `0x31`, `9` is `0x39`, and the two differ in one bit.

    **Check it yourself:** the crypto bench in the next section flips bytes for you and shows that AES-GCM refuses where CTR would not.

That is the reason for the next section. A tag turns "decrypts to something" into "decrypts, or refuses".

??? question "Is nonce reuse in GCM worse than in CTR?"
    Yes. GCM is CTR plus a tag, so a repeated nonce leaks P1 XOR P2 exactly as above. On top of that, two messages under one key and nonce give an attacker enough to work out the secret value GCM uses to compute tags, after which they can forge tags for messages of their choice under that key and nonce. Secrecy and integrity both fail. ChaCha20-Poly1305 has the same weakness, because Poly1305's one-time key comes from the same key and nonce. This is why protocols never let a person pick the nonce.

<div class="quiz" data-answer="3" markdown>

Two backup files were encrypted with `openssl enc -aes-256-ctr`, the same `-K` and the same `-iv`. The key is long and random and has never leaked. What is the risk?

- None, because the key is secret
- Only that both files have the same length
- XORing the two files cancels the keystream, so one known file reveals the other

Right. Same key plus same nonce gives the same keystream, and XOR removes it. The strength of the key does not matter.

</div>

## AEAD: a tamper seal on every message

[[promise:secrecy]] [[promise:integrity]]

**AEAD** does two jobs in one call: it encrypts the data and computes a **tag** over the ciphertext and any **associated data** (AAD). The receiver recomputes the tag before it hands back a single byte. If anything changed, it refuses.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m61-aead-envelope.svg"
</div>
<figcaption>Filled is secret, outlined is public, hatched is ciphertext. The tag is drawn in the integrity colour.</figcaption>
</figure>

<div class="step" data-title="Four inputs" markdown>

The sender hands AEAD four things: the plaintext, the secret key, a nonce that must be unique for this key, and the AAD. AAD is data that must arrive unchanged but need not be secret, such as a record header or a sequence number.

</div>

<div class="step" data-title="Ciphertext plus a tag" markdown>

Out come the ciphertext (the same length as the plaintext) and a 16-byte tag. The tag depends on the key, the nonce, the ciphertext and the AAD.

</div>

<div class="step" data-title="One bit changes on the way" markdown>

Somewhere between sender and receiver, one bit of the ciphertext is flipped. With CTR alone, this would have turned 100 into 900 silently.

</div>

<div class="step" data-title="The receiver refuses" markdown>

The receiver recomputes the tag from what arrived. It does not match, so decryption fails and no plaintext is released. TLS closes the connection; SSH drops the session.

</div>

</div>

The scene shows four inputs going into an encrypt step, ciphertext plus a tag coming out, one bit changing on the wire, and the receiver refusing because the tag no longer matches.

!!! analogy "Think of it like a tamper-evident envelope"
    Nobody can read through the envelope, and any attempt to open or alter it leaves a mark the recipient sees at once. The address label on the outside (the AAD) is readable by the postman but sealed under the same strip, so it cannot be swapped either.

    **Where it breaks:** the seal proves only that someone holding the shared key sealed it. Both ends hold that key, so it does not prove which of them did. Proving who sent something to a third party needs a signature (module 62).

<div class="cryptobench" data-mode="gcm-tamper" data-a="Pay 100 EUR to Alice" data-title="Flip a byte, watch AES-GCM refuse" markdown>

```text
Summary of captured results, AES-256 key and 12-byte nonce, AAD "seq=1":
AES-256-CTR        byte 5 flipped   decrypts to "Pay 900 EUR to Alice"
AES-256-GCM        untouched        accepted: "Pay 100 EUR to Alice"
AES-256-GCM        byte 5 flipped   refused (DecryptFinal returned 0)
AES-256-GCM        AAD "seq=2"      refused
ChaCha20-Poly1305  byte 5 flipped   refused
```

</div>

The results above were captured on Rocky 10.3 on 2026-12-06 with OpenSSL 3.5.9's `libcrypto` through Python `ctypes`. The 20-byte message gave 20 bytes of ciphertext and a 16-byte tag.

<!-- ev: m61cap cap2.py (EVP AES-256-GCM and ChaCha20-Poly1305 decrypt with altered ciphertext and AAD) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: changing the ciphertext or the AAD makes decryption fail"
    **Seen on:** Rocky 10.3 official container, `libcrypto` from `openssl-libs` 3.5.9, 2026-12-06.

    Flipping one bit of the GCM ciphertext made the final decrypt call return 0 (failure). So did leaving the ciphertext alone and changing only the AAD from `seq=1` to `seq=2`. The same flip under ChaCha20-Poly1305 also failed. The untouched message decrypted normally.

    **Check it yourself:** the bench above does the same in your browser with a public demo key. On a VM, Lab 5 shows the tool-level version with `gpg`.

### Nobody asks you for a nonce in TLS or SSH

The nonce rule sounds like a burden for admins. In practice the protocols take it off your hands. In TLS 1.3 each direction has its own key and its own IV, both derived during the handshake, and each record's nonce is that IV XORed with the record's sequence number. The sequence number goes 0, 1, 2… and is never sent, so it can never repeat within a connection. SSH keeps a per-direction packet counter for the same purpose.

<div class="ladder" data-title="TLS 1.3 records after the handshake" data-left="Client" data-right="Server" data-observer="Eve sees" markdown>

<div class="divider" data-label="Traffic keys and IVs derived (HKDF)"></div>

<div class="msg" data-dir="right" data-lock data-label="Record, sequence number 0" data-seen="ciphertext and a tag" markdown>
Nonce = client IV XOR 0. Encrypted with AES-256-GCM. [[promise:secrecy]]
</div>

<div class="msg" data-dir="right" data-lock data-label="Record, sequence number 1" data-seen="ciphertext and a tag" markdown>
Nonce = client IV XOR 1. Nobody chose it, so nobody can repeat it.
</div>

<div class="msg" data-dir="left" data-lock data-label="Server record, sequence number 0" data-seen="ciphertext and a tag" markdown>
The server's direction has its own key and IV, so its 0 never collides with the client's 0.
</div>

<div class="msg" data-dir="right" data-lock data-fail data-label="Record altered in transit" data-seen="ciphertext and a tag" markdown>
The tag check fails. The receiver closes the connection with a `bad_record_mac` alert. [[promise:integrity]]
</div>

</div>

*In words: after the handshake each side encrypts records with its own key, and the nonce for each record is its IV combined with a counter that only goes up. A record changed in transit fails the tag check and ends the connection.*

Two places where you see this on Rocky:

- `ssh -v` prints a line containing `kex: server->client cipher: aes256-gcm@openssh.com MAC: <implicit>`. "Implicit" means the cipher is AEAD, so the separate `MACs` list is not used for this connection. With `aes256-ctr` you would see a real MAC name there. [Module 65](65-ssh-under-the-hood.md) reads that output in full.
- Every TLS 1.3 handshake we captured on Rocky 10.3 ended in `TLS_AES_256_GCM_SHA384`, whatever the key exchange.

<!-- ev: CAPTURED-FACTS handshakes table; captures/tls/hs.py | observed | rockylinux/rockylinux:10.3 container, Python ssl over OpenSSL 3.5.9, localhost, 2026-12-06 -->
!!! evidence "Observed: post-quantum key exchange, AES-256-GCM data"
    **Seen on:** Rocky 10.3 official container, Python `ssl` over OpenSSL 3.5.9, client and server on localhost, P-256 certificate, 2026-12-06. FIPS row captured with the FIPS policy set, not in FIPS mode.

    | Policy | Key exchange the server chose | Bulk cipher (TLS 1.3 suite) |
    |---|---|---|
    | DEFAULT | `X25519MLKEM768` (hybrid) | `TLS_AES_256_GCM_SHA384` |
    | DEFAULT:NO-PQ | `X25519` (classical) | `TLS_AES_256_GCM_SHA384` |
    | FUTURE | `X25519MLKEM768` (hybrid) | `TLS_AES_256_GCM_SHA384` |
    | FIPS policy | `SecP256r1MLKEM768` (hybrid) | `TLS_AES_256_GCM_SHA384` |
    | LEGACY | `X25519MLKEM768` (hybrid) | `TLS_AES_256_GCM_SHA384` |

    The post-quantum part of Rocky's TLS protects how the key is agreed. The data itself is always locked by AES-256-GCM with that key. Both have to hold.

    **Check it yourself:** [module 64](64-tls-under-the-hood.md) captures the handshake; [module 68](68-post-quantum-on-rocky.md) checks the group.

!!! pitfall "openssl enc and GCM"
    `openssl enc` is the tool people reach for to encrypt a file, and it does not support AEAD modes. The OpenSSL manual says so and recommends `openssl cms` for authenticated file encryption. `enc` also leaves the key, the IV and the nonce rule to you, which is how the two-backups story below happened. For a file, use a tool that picks the nonce and writes the tag for you, such as `gpg --symmetric` (Lab 5). If a script you inherit uses `openssl enc -aes-256-ctr` or `-aes-256-cbc`, it has no tamper check at all.

??? question "Authenticated but not AEAD: SSH's etm MACs and Kerberos"
    Before AEAD modes existed, protocols combined a secrecy-only cipher with a MAC. The safe order is **encrypt-then-MAC**: encrypt first, then compute the MAC over the ciphertext, and check the MAC before decrypting anything. OpenSSH's `-etm@openssh.com` MACs (`hmac-sha2-256-etm@openssh.com` is first on DEFAULT) do exactly that when the cipher is `aes256-ctr`. Kerberos's `aes256-cts-hmac-sha384-192` is the same idea with AES-CTS. These are sound. AEAD is preferred because it is one call that cannot be put together in the wrong order.

## What Rocky allows: bulk ciphers by policy

[[promise:secrecy]] [[fence:in]]

You never pick the bulk cipher by hand on a stock Rocky server. The crypto policy writes a list for each library into `/etc/crypto-policies/back-ends/`, and the library offers ciphers in that order. The table below is read straight from those files on Rocky 10.3.

<!-- ev: captures/be/{LEGACY,DEFAULT,FUTURE,FIPS}/opensslcnf.config and openssh.config; m61cap cap4.sh and cap5.sh | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
<div class="matrix" data-pick data-title="Bulk ciphers by policy, Rocky 10.3" markdown>

| Cipher | LEGACY | DEFAULT | FUTURE | FIPS |
|--------|--------|---------|--------|------|
| AES-256-GCM | Preferred, first in TLS 1.3 and SSH | Preferred, first in TLS 1.3 and SSH | Preferred, first in TLS 1.3 and SSH | Preferred, first in TLS 1.3 and SSH |
| ChaCha20-Poly1305 | Allowed, second | Allowed, second | Allowed, second | Off |
| AES-128-GCM | Allowed, TLS and SSH | Allowed, TLS and SSH | Off | Allowed, TLS and SSH |
| AES-128-CCM | Allowed, TLS 1.3 suite | Allowed, TLS 1.3 suite | Off | Allowed, TLS 1.3 suite |
| AES-CTR in SSH | Allowed, 256 and 128 | Allowed, 256 and 128 | Allowed, 256 only | Allowed, 256 and 128 |
| AES-CBC in TLS 1.2 | Allowed, 26 suites | Allowed, 22 suites | Off | Off |
| AES-CBC in SSH | Allowed, each after its CTR twin | Off | Off | Off |

<div class="matrix__src" markdown>

- **AES-256-GCM**: first entry of `Ciphersuites` in `opensslcnf.config` (`TLS_AES_256_GCM_SHA384`) and of `Ciphers` in `openssh.config` (`aes256-gcm@openssh.com`) for all four policies. Re-check: `grep ^Ciphersuites /etc/crypto-policies/back-ends/opensslcnf.config`
- **ChaCha20-Poly1305**: second entry in both files for LEGACY, DEFAULT and FUTURE; absent from both in FIPS. The FIPS column was captured with the FIPS policy set, not in FIPS mode. Re-check: `grep ^Ciphers /etc/crypto-policies/back-ends/openssh.config`
- **AES-128-GCM**: `TLS_AES_128_GCM_SHA256` and `aes128-gcm@openssh.com`; FUTURE's lists hold only 256-bit ciphers. Re-check: the same two `grep` commands.
- **AES-128-CCM**: `TLS_AES_128_CCM_SHA256` in `Ciphersuites`; SSH has no CCM cipher. Re-check: `grep ^Ciphersuites /etc/crypto-policies/back-ends/opensslcnf.config`
- **AES-CTR in SSH**: `aes256-ctr` and `aes128-ctr` in `openssh.config`; FUTURE lists `aes256-ctr` only. Re-check: `grep ^Ciphers /etc/crypto-policies/back-ends/openssh.config`
- **AES-CBC in TLS 1.2**: count of non-AEAD suites from Python's `get_ciphers()`, all AES-CBC; FUTURE allows only TLS 1.3, and FIPS's `CipherString` contains `-CBC`. Re-check: `python3 -c 'import ssl; cs = ssl.create_default_context().get_ciphers(); print(sum(c["aead"] for c in cs), "AEAD of", len(cs))'`
- **AES-CBC in SSH**: only LEGACY's `Ciphers` line contains them: `aes256-cbc` right after `aes256-ctr`, and `aes128-cbc` last, after `aes128-ctr`. The policy source says CBC in SSH is "considered vulnerable to plaintext recovery attacks". Re-check: `grep ^Ciphers /etc/crypto-policies/back-ends/openssh.config`

</div>

</div>

Read the table by columns. Every policy leads with AES-256-GCM. FUTURE keeps only 256-bit ciphers. FIPS drops ChaCha20, because Rocky's FIPS provider does not contain it. DEFAULT keeps some TLS 1.2 CBC suites for old clients. They come after the TLS 1.3 suites and the ECDHE AEAD suites, so a modern client never lands on them.

<!-- ev: crypto-policies 20260811 back-ends and policy sources in the 10.3 image | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    The cipher lists above come from `crypto-policies` 20260811 in the Rocky 10.3 image. They change only when `crypto-policies` is updated or you switch policy, so check them after each minor release. Volatility: low.

    **Re-check:** `grep -E '^(Ciphersuites|Ciphers)' /etc/crypto-policies/back-ends/opensslcnf.config /etc/crypto-policies/back-ends/openssh.config`

<!-- ev: m61cap cap6.sh (FUTURE.pol header and cipher@TLS line) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: FUTURE asks for 256-bit symmetric keys as quantum preparation"
    **Seen on:** `/usr/share/crypto-policies/policies/FUTURE.pol`, Rocky 10.3 container, 2026-12-06.

    ```text
    # A level that will provide security on a conservative level that is
    # believed to withstand any near-term future attacks. And also provide
    # some (not complete) preparation for post quantum encryption support
    # in form of 256 bit symmetric encryption requirement.
    ```

    and further down, `cipher@TLS = AES-256-GCM AES-256-CCM CHACHA20-POLY1305`. That is the whole symmetric side of post-quantum preparation: use 256-bit keys. The section on bits of security below explains why that is enough.

    **Check it yourself:** `head -4 /usr/share/crypto-policies/policies/FUTURE.pol`

<div class="quiz" data-answer="1" markdown>

A user's `~/.ssh/config` forces `Ciphers chacha20-poly1305@openssh.com`. The server they connect to is switched to the FIPS policy. What happens?

- The connection fails, because the server's FIPS cipher list has no ChaCha20
- The connection silently falls back to AES-CBC
- Nothing changes, because client settings override the server policy

Right. Both sides must share at least one cipher. On FIPS the server offers `aes256-gcm@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr`, so a client that will accept only ChaCha20 has nothing in common with it.

</div>

### Where Rocky uses symmetric ciphers

The same two ciphers turn up behind almost every lock on the machine. Most follow the crypto policy; the disk does not.

<div class="layers" data-layout="grid" data-hint="Tap a lock to see its cipher and one command that shows it." markdown>

<div class="layer" data-label="TLS records" data-tag="OpenSSL, GnuTLS, NSS" markdown>

[[promise:secrecy]] [[fence:in]]

**Cipher:** `TLS_AES_256_GCM_SHA384` first, ChaCha20-Poly1305 second. **One command:** `grep ^Ciphersuites /etc/crypto-policies/back-ends/opensslcnf.config`

</div>

<div class="layer" data-label="SSH packets" data-tag="OpenSSH, libssh" markdown>

[[promise:secrecy]] [[fence:in]]

**Cipher:** `aes256-gcm@openssh.com` first. **One command:** `grep ^Ciphers /etc/crypto-policies/back-ends/openssh.config`

</div>

<div class="layer" data-label="Disk at rest" data-tag="LUKS2" markdown>

[[promise:secrecy]] [[fence:out]]

**Cipher:** `aes-xts-plain64`, chosen when the volume is created and stored in its header. No tag. **One command:** `sudo cryptsetup luksDump DEVICE | grep -i cipher`

</div>

<div class="layer" data-label="Kerberos tickets" data-tag="krb5" markdown>

[[promise:secrecy]] [[fence:in]]

**Cipher:** `aes256-cts-hmac-sha384-192` first: AES plus a separate HMAC. **One command:** `cat /etc/crypto-policies/back-ends/krb5.config`

</div>

<div class="layer" data-label="IPsec tunnels" data-tag="Libreswan" markdown>

[[promise:secrecy]] [[fence:in]]

**Cipher:** `aes_gcm256` first, then `chacha20_poly1305`. **One command:** `grep esp= /etc/crypto-policies/back-ends/libreswan.config`

</div>

</div>

The grid shows five places one Rocky host uses a symmetric cipher. Four of them read their list from the crypto policy. LUKS2 stores its cipher in the volume header when the volume is created, and a policy change never touches it.

!!! version "Rocky 10.0 to 10.3"
    The post-quantum steps in Rocky 10 were about how keys are agreed and which MACs are allowed: 10.0 shipped post-quantum as a preview only, 10.1 turned hybrid key exchange on by default, 10.2 made FUTURE accept only hybrid key exchange, and 10.3 added the `NO-HMAC-SHA1` subpolicy. None of those headline steps was about bulk ciphers. The cipher lists in this module were read on 10.3 only; on an older 10.x box, run the same `grep` commands rather than assume they match.

<div class="terminal-sim" data-title="Read your policy's cipher lists" markdown>

<div class="task" data-expect="update-crypto-policies --show" data-hint="Ask update-crypto-policies which policy is active." markdown>

**Step 1.** Show which crypto policy is active.

```text
DEFAULT
```

</div>

<div class="task" data-expect="grep ^Ciphers /etc/crypto-policies/back-ends/openssh.config||grep '^Ciphers' /etc/crypto-policies/back-ends/openssh.config||grep Ciphers /etc/crypto-policies/back-ends/openssh.config" data-hint="grep for lines starting with Ciphers in the openssh.config back-end file." markdown>

**Step 2.** Print the SSH client cipher list the policy wrote.

```text
Ciphers aes256-gcm@openssh.com,chacha20-poly1305@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr
```

</div>

<div class="task" data-expect="grep ^Ciphersuites /etc/crypto-policies/back-ends/opensslcnf.config||grep '^Ciphersuites' /etc/crypto-policies/back-ends/opensslcnf.config||grep Ciphersuites /etc/crypto-policies/back-ends/opensslcnf.config" data-hint="The TLS 1.3 list is the Ciphersuites line of opensslcnf.config." markdown>

**Step 3.** Print the TLS 1.3 suite list for OpenSSL.

```text
Ciphersuites = TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:TLS_AES_128_GCM_SHA256:TLS_AES_128_CCM_SHA256
```

</div>

<div class="task" data-match="python3 -c .*get_ciphers.*aead.*" data-hint="Use the python3 one-liner from this module that counts suites whose aead field is true." markdown>

**Step 4.** Count how many allowed TLS suites are AEAD.

```text
31 AEAD of 53
```

</div>

<div class="task" data-match="grep .*aes.*/proc/cpuinfo.*" data-hint="grep -m1 -o -w -E 'aes|pclmulqdq|vaes|avx2' /proc/cpuinfo | sort -u" markdown>

**Step 5.** Check whether the CPU offers AES instructions (output from our build host; yours will differ).

```text
aes
avx2
pclmulqdq
vaes
```

</div>

</div>

## Disks are different: LUKS2 and XTS

[[promise:secrecy]] [[fence:out]]

A disk cannot do what TLS does. A 4 KiB sector must stay 4 KiB on disk, so there is no room for a 16-byte tag per sector, and any sector can be read or rewritten in any order. LUKS2 therefore uses **XTS**, a mode built for this: each sector is encrypted on its own, using its sector number as the IV.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m61-luks-layout.svg"
</div>
<figcaption markdown>Schematic, not to scale. Filled is secret, outlined is public, hatched is ciphertext.</figcaption>
</figure>

The figure shows a LUKS2 volume as a header, a keyslot area and encrypted sectors. Your passphrase goes through argon2id to open a keyslot, the keyslot yields the volume key, and the volume key drives `aes-xts-plain64` sector by sector, with no tag.

Three facts follow from the picture.

- **The passphrase never touches your data.** A random volume key does. argon2id (module 60) turns the passphrase into a key that opens one keyslot, and the keyslot holds an encrypted copy of the volume key. That is why changing a passphrase is instant and re-encrypts nothing. [Module 30](30-network-bound-encryption.md#luks2-keyslots-and-tokens-revisited) adds TPM and network unlocking as more keyslots.
- **The key is 512 bits, but the strength is AES-256.** XTS splits its key into two AES-256 keys: one encrypts the data, one scrambles the sector position. Rocky's `libcrypto` reports `AES-256-XTS` as a 512-bit key.
- **There is no tamper check.** Someone with the raw disk can overwrite a sector with an older copy of itself, or with random bytes. XTS decrypts it to the old data or to garbage, and nothing raises an error. LUKS protects against a stolen laptop, not against someone who can write to the disk and give it back.

<!-- ev: m61cap cap1.py (EVP_CIPHER_get_key_length for AES-256-XTS) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: AES-256-XTS takes a 512-bit key and is not AEAD"
    **Seen on:** Rocky 10.3 official container, OpenSSL 3.5.9 `libcrypto`, EVP interface, 2026-12-06.

    ```text
    AES-256-XTS        key=512 bits iv=16 bytes block= 1 bytes aead=no
    AES-256-GCM        key=256 bits iv=12 bytes block= 1 bytes aead=yes
    ```

    The `aead` column is OpenSSL's own AEAD flag for each cipher. LUKS itself encrypts through the kernel's crypto API, not through `libcrypto`; the mode is the same.

    **Check it yourself:** Lab 4 reads `Key: 512 bits` and `cipher: aes-xts-plain64` from `luksDump` on a VM.

??? question "Can LUKS2 detect tampering if I want it to?"
    Yes, with a separate layer called **dm-integrity**, which stores a tag per sector in extra space on the disk. `cryptsetup` can set it up together with LUKS2 (its `--integrity` option). The cost is real: it uses disk space, it writes more for every write, and the first setup has to write the whole device. It is a deliberate trade-off, not a default, and this course does not cover setting it up. Read [[man:cryptsetup(8)]] and the cryptsetup project documentation before trying it on a disk you care about.

??? question "What changes for LUKS in FIPS mode?"
    In FIPS mode, new keyslots use PBKDF2 instead of argon2id, because argon2id is not a FIPS-approved function. Rocky's cryptsetup still lets you open existing argon2id keyslots in FIPS mode, with a warning, so a disk made before the switch does not lock you out. The cipher stays `aes-xts-plain64`.

<div class="quiz" data-answer="2" markdown>

An attacker borrows your LUKS2-encrypted USB disk for an hour, rewrites a few sectors with random bytes, and returns it. What happens when you unlock it?

- `cryptsetup open` refuses, because the sectors fail their tags
- It unlocks normally; the changed sectors decrypt to garbage and nothing warns you
- The whole volume becomes unreadable

Right. `aes-xts-plain64` has no tags. The header and keyslots are intact, so the volume opens, and XTS turns the random sectors into random plaintext. The filesystem may complain later, or may not.

</div>

## Bits of security: the measuring stick

[[promise:secrecy]]

"AES-256" and "RSA-2048" both carry a number, and the numbers are not comparable. **Bits of security** is the common scale: an algorithm has n bits of security if the best known attack needs about 2<sup>n</sup> operations. For a good symmetric cipher, the best attack is trying every key, so the strength is the key length. Public-key algorithms need much longer keys for the same strength, because better shortcut attacks exist.

<div class="barchart" data-scale="linear" data-max="256" data-unit="bits of security" data-mark="64|Within reach of a large attacker;112|DEFAULT's stated floor" data-title="Symmetric ciphers on one scale" markdown>

| Cipher | Bits of security | Kind | Large quantum computer (module 67) |
|--------|-----------------:|------|------------------------------------|
| DES (retired) | 56 | symmetric | |
| Three-key 3DES (retired) | 112 | symmetric | |
| AES-128 | 128 | symmetric | |
| AES-192 | 192 | symmetric | |
| AES-256 | 256 | symmetric | |
| ChaCha20 (256-bit key) | 256 | symmetric | |

</div>

*AES-128 sits well above the 112-bit floor that Rocky's DEFAULT policy aims for, and AES-256 and ChaCha20 sit at the top of the scale. The quantum column stays empty until module 67.*

Each bit doubles the work. So AES-256 is not "twice as strong" as AES-128: it needs 2<sup>128</sup> times as many guesses. The DEFAULT policy file states its own goal in its first lines: "It should provide 112-bit security."

The same scale across families, from NIST SP 800-57 Part 1:

| Bits of security | Symmetric | RSA or finite-field DH | Elliptic curve |
|---:|---|---|---|
| 112 | Three-key 3DES | 2048 | 224 to 255 bits |
| 128 | AES-128 | 3072 | 256 to 383 bits (P-256, X25519) |
| 192 | AES-192 | 7680 | 384 to 511 bits (P-384) |
| 256 | AES-256 | 15360 | 512 bits and up (P-521) |

Read across a row: a 256-bit elliptic-curve key and a 3072-bit RSA key are about as strong as AES-128. RSA-2048, Rocky's minimum, gives about 112 bits. FUTURE raises the RSA minimum to 3072 bits, which is the 128-bit row.

??? question "What does a quantum computer do to AES?"
    A large quantum computer running **Grover's algorithm** could search a key space in roughly the square root of the classical time. In theory that puts AES-128 at about 2<sup>64</sup> quantum steps and AES-256 at about 2<sup>128</sup>. In practice Grover's steps must run one after another and split badly across many machines, so AES-128 is not considered broken by it; AES-256 keeps a wide margin either way. That is why FUTURE asks for 256-bit symmetric keys and nothing more.

    Public-key algorithms are a different story: **Shor's algorithm** breaks RSA, Diffie-Hellman and elliptic curves outright, at any key size. NIST's transition report (IR 8547, final on 2026-10-27) deals with those public-key algorithms; symmetric algorithms such as AES are not part of that transition. Module 62 covers the public-key jobs, and [module 67](67-the-quantum-threat-and-pqc.md) fills in the quantum column of the chart above.

<div class="quiz" data-answer="3" markdown>

Which statement about strength is correct?

- RSA-2048 is stronger than a 256-bit elliptic-curve key, because 2048 is bigger
- AES-256 needs twice as much work to brute-force as AES-128
- AES-128, X25519 and RSA-3072 are all at about 128 bits of security

Right. Key lengths cannot be compared across families. RSA-2048 is about 112 bits, and every extra bit doubles the work, so AES-256 is 2<sup>128</sup> times harder than AES-128, not twice.

</div>

## Speed comes from the CPU

[[promise:secrecy]]

A modern server encrypts at many gigabytes per second, because the CPU does AES in hardware. Intel and AMD call the instructions **AES-NI**; **VAES** is the wide version that works on several blocks at once. GCM's tag also has a hardware helper, `pclmulqdq`. Without them, AES runs in plain software and is several times slower.

<div class="barchart" data-scale="linear" data-unit="MB/s" data-title="Throughput on our build host, Rocky 10.3 container" markdown>

| Algorithm | MB/s | Kind |
|-----------|-----:|------|
| AES-256-XTS (disks) | 21,900 | symmetric |
| AES-128-GCM | 10,200 | symmetric |
| AES-256-GCM | 9,300 | symmetric |
| ChaCha20-Poly1305 | 3,300 | symmetric |
| SHA-256 (for comparison) | 1,800 | hash |

</div>

*On a CPU with AES-NI and VAES, AES modes run several times faster than ChaCha20-Poly1305, and all of them outrun SHA-256.*

<!-- ev: m61cap cap3.py, two runs (EVP_EncryptUpdate on 16 KB buffers, hashlib) | observed | rockylinux/rockylinux:10.3 container on a 4-vCPU Intel Xeon build host, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Measured in the Rocky 10.3 container on our 4-vCPU Intel Xeon build host with `aes`, `vaes`, `pclmulqdq` and `avx2` flags, one thread, 16 KB buffers, rounded to the nearest 100 MB/s. Two runs agreed within about 5 percent. These numbers belong to that host: yours depend on the CPU, the hypervisor and the load. Volatility: high.

    **Re-check:** `openssl speed -seconds 1 -evp aes-256-gcm` on your VM (Lab 3).

ChaCha20 is not the slow choice everywhere. It needs no special instructions, so on a CPU or a virtual CPU without AES-NI it usually beats software AES. That is why it sits second in every non-FIPS list: a client without AES hardware can still get a fast AEAD cipher.

One trap catches people who know Rocky 10's CPU requirement. Rocky 10 on x86_64 needs the **x86-64-v3** level (AVX2 and friends), but AES-NI and `pclmulqdq` are not part of any x86-64 level. A machine can run Rocky 10 and still have no AES instructions, most often a VM whose hypervisor shows a generic CPU model. [Module 27](27-virtualization-kvm.md#cpu-models-and-x86-64-v3) explains CPU models.

<!-- ev: m61cap cap3.txt (/proc/cpuinfo flags and ld.so --help) | observed | rockylinux/rockylinux:10.3 container on the build host, 2026-12-06 -->
!!! evidence "Observed: two separate questions, two separate commands"
    **Seen on:** Rocky 10.3 official container on our build host (Intel Xeon, x86_64), 2026-12-06.

    ```console
    $ grep -m1 -o -w -E 'aes|pclmulqdq|vaes|avx2' /proc/cpuinfo | sort -u
    aes
    avx2
    pclmulqdq
    vaes
    $ /lib64/ld-linux-x86-64.so.2 --help | grep x86-64-v
      x86-64-v4 (supported, searched)
      x86-64-v3 (supported, searched)
      x86-64-v2 (supported, searched)
    ```

    The first command answers "does this CPU do AES in hardware?". The second answers "which x86-64 level can glibc use?". A "yes" to the second does not imply a "yes" to the first. A container sees the host's CPU, so this is the host's answer, not a VM's.

    **Check it yourself:** Lab 3 runs both inside your VM.

??? question "Does Rocky turn AES-NI on somewhere?"
    No switch is needed. OpenSSL, the kernel's crypto API (used by LUKS) and GnuTLS check the CPU flags at start-up and pick the fastest code the CPU supports. If `aes` is missing from `/proc/cpuinfo`, they quietly use software AES. Nothing logs it, which is why the slow-VM story below takes a moment to spot.

## Worked stories

### Two backup archives, same key, same IV

**Symptom.** A nightly script encrypts database dumps with `openssl enc -aes-256-ctr -K "$KEY" -iv 0000…0000`. During an audit, someone notices the `-iv` is hard-coded.

**Evidence.** Take two nights' dumps. Run `python3 xor.py night1.enc night2.enc | od -An -c | head`. Where the two dumps share a structure (the same table header, the same column names), the XOR shows long runs of zero bytes. Where they differ, readable fragments appear when you XOR in a known header.

**Reasoning.** Same key and same IV in CTR mode give the same keystream every night. XORing two ciphertexts cancels it, exactly as in the scene above. The key itself never leaked and did not need to.

**Fix.** Stop using `openssl enc` for this job. Use a tool that picks a fresh nonce and writes a tag, such as `gpg --symmetric` (Lab 5), and rotate the key, because every archive made so far is exposed to this attack.

**Check.** XOR two new archives the same way. The output should look like noise, with no runs of zero bytes, as in the fresh-nonce evidence box.

### cryptsetup benchmark crawls on one VM but not its twin

**Symptom.** Two Rocky 10 VMs with the same size and the same image. `cryptsetup benchmark` shows `aes-xts` several times slower on one, and its encrypted data volume is sluggish.

**Evidence.** On both, run `grep -m1 -o -w -E 'aes|pclmulqdq|vaes|avx2' /proc/cpuinfo | sort -u`. The fast VM lists `aes`. The slow one lists `avx2` but no `aes`. Both boot Rocky 10, so both pass `x86-64-v3`.

**Reasoning.** The hypervisor gives each VM a virtual CPU model. The slow VM was created from an old template with a named model that hides AES-NI. AES is still correct, just done in software.

**Fix.** Give the VM the host's CPU model (`host-passthrough` or `host-model` in libvirt; other platforms have a similar setting), then shut it down fully and start it again.

**Check.** `aes` now appears in `/proc/cpuinfo`, and `cryptsetup benchmark` shows `aes-xts` in line with the twin.

??? question "Diagnose it: your turn"
    After a host is switched to the FIPS policy, one developer can no longer reach it with SSH. Everyone else can. Their client prints an error containing `no matching cipher found`. On the server, `grep ^Ciphers /etc/crypto-policies/back-ends/opensshserver.config` prints `Ciphers aes256-gcm@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr` under FIPS. What is the likely cause, and what is the fix?

    ??? success "Answer"
        The developer's `~/.ssh/config` pins `Ciphers chacha20-poly1305@openssh.com` (a common speed tweak). FIPS removes ChaCha20 from every list, so client and server have no cipher in common. Remove the `Ciphers` line from the user's config so the client uses the system policy, or add an AES-GCM cipher to it. Check with `ssh -v HOST 2>&1 | grep 'cipher:'`, which should name `aes256-gcm@openssh.com`.

## Labs

!!! lab "Lab 1: Watch ECB leak"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the ciphertext bytes were captured from the same `libcrypto` through Python `ctypes`; the `openssl enc` commands were not run (no `openssl` command in the image)
    - **Promise** [[promise:secrecy]]

    **Goal:** Encrypt the same 16-byte block four times with ECB and with CTR, and see the difference in the bytes.

    **You'll need:** a Rocky 10 VM with the `openssl` package (`sudo dnf -y install openssl` if `openssl version` is not found).

    1. Make a file with the block `YELLOW SUBMARINE` four times:

        ```bash
        mkdir -p ~/m61 && cd ~/m61
        printf 'YELLOW SUBMARINE%.0s' 1 2 3 4 > four.txt  # (1)!
        wc -c four.txt
        ```

        1. `%.0s` prints nothing but uses up one argument, so the text repeats once per argument: 64 bytes.

    2. Encrypt it with AES-128 in ECB mode and dump the bytes 16 per line:

        ```bash
        K=000102030405060708090a0b0c0d0e0f  # (1)!
        openssl enc -aes-128-ecb -K $K -nopad -in four.txt | od -An -tx1 -w16
        ```

        1. A fixed, public lab key so your bytes match the page. Never use a key like this for real data.

    3. Now in CTR mode with an all-zero IV:

        ```bash
        openssl enc -aes-128-ctr -K $K -iv 00000000000000000000000000000000 -in four.txt | od -An -tx1 -w16
        ```

    **Check your work:** step 1 prints `64 four.txt`. Step 2 prints one line starting ` 76 1a b9 8c` and then a single `*`, which is `od` saying the same line repeats. Step 3 prints four different lines, the first starting ` 9f e4 77 7b`. Those are the bytes in the hex grid above.

    ??? success "What just happened?"
        ECB encrypted each block on its own, so four equal blocks gave four equal ciphertext blocks, and `od` collapsed them. CTR XORed each block with a different piece of keystream, made from the counter, so the four blocks came out unrelated. The cipher and key were the same; only the mode changed.

    **Clean up:** `rm ~/m61/four.txt` (keep the `~/m61` directory for the next labs).

!!! lab "Lab 2: Break a reused nonce"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: `xor.py`, `od` and the recovery were run on AES-256-CTR ciphertext made by the same `libcrypto` through `ctypes`; the `openssl enc` and `openssl rand` commands were not run
    - **Promise** [[promise:secrecy]]

    **Goal:** Recover a message you never decrypted, using only two ciphertexts and one known plaintext. Throwaway data only.

    **You'll need:** the VM from Lab 1.

    1. Create a tiny XOR helper:

        ```bash
        cd ~/m61
        cat > xor.py <<'EOF'
        import sys
        a = open(sys.argv[1], 'rb').read()
        b = open(sys.argv[2], 'rb').read()
        sys.stdout.buffer.write(bytes(x ^ y for x, y in zip(a, b)))
        EOF
        ```

    2. Write two messages of the same length:

        ```bash
        printf 'Meet at the north gate at 9pm.' > p1.txt
        printf 'The vault code is 4-8-1-5-1-6.' > p2.txt
        ```

    3. Encrypt both with one random key and the same IV (this is the mistake):

        ```bash
        K=$(openssl rand -hex 32)  # (1)!
        IV=00000000000000000000000000000000
        openssl enc -aes-256-ctr -K "$K" -iv "$IV" -in p1.txt -out c1.bin
        openssl enc -aes-256-ctr -K "$K" -iv "$IV" -in p2.txt -out c2.bin
        ```

        1. A real random 256-bit key. The attack works anyway.

    4. Attack without the key:

        ```bash
        python3 xor.py c1.bin c2.bin > x.bin  # (1)!
        od -An -tx1 x.bin
        python3 xor.py x.bin p1.txt; echo  # (2)!
        ```

        1. C1 XOR C2. The keystream cancels, leaving P1 XOR P2.
        2. XOR in the message you know. What is left is the other one.

    5. Repeat with a fresh IV for message 2 and try the same attack:

        ```bash
        openssl enc -aes-256-ctr -K "$K" -iv "$(openssl rand -hex 16)" -in p2.txt -out c3.bin
        python3 xor.py c1.bin c3.bin > y.bin
        python3 xor.py y.bin p1.txt | od -An -c
        ```

    **Check your work:** step 4 prints the same two lines of hex as the bench above (` 19 0d 00 54 …`), whatever key you got, and then `The vault code is 4-8-1-5-1-6.` Step 5 prints unreadable bytes.

    ??? success "What just happened?"
        The same key and IV gave the same keystream twice. XORing the ciphertexts removed it, which is why your hex matches the page even though your key is different. One known message turned the XOR into the other message. With a fresh IV the two keystreams differ and do not cancel.

    **Clean up:** `rm ~/m61/{p1.txt,p2.txt,c1.bin,c2.bin,c3.bin,x.bin,y.bin}` and `unset K IV`. Keep `xor.py`.

!!! lab "Lab 3: Where the speed comes from"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any x86_64 Rocky 10 VM (on aarch64, look for `aes` and `pmull` in the `Features` line instead)
    - **Tested on** Rocky 10.3 official container on our build host, 2026-12-06: steps 2 and 3 were run. The step 1 AES-256-GCM command was run on a Rocky 10.3 VM (AWS) on 2026-12-07; the SHA-256 line was not
    - **Promise** [[promise:secrecy]]

    **Goal:** Measure AES-GCM against SHA-256, then find out whether your CPU does AES in hardware.

    1. Time AES-256-GCM and SHA-256 for one second each:

        ```bash
        openssl speed -seconds 1 -evp aes-256-gcm  # (1)!
        openssl speed -seconds 1 sha256
        ```

        1. `-evp` is required for AES-GCM. Without it, `openssl speed` does not recognise `aes-256-gcm`.

    2. Ask the CPU for its AES-related flags:

        ```bash
        grep -m1 -o -w -E 'aes|pclmulqdq|vaes|avx2' /proc/cpuinfo | sort -u
        ```

    3. Ask glibc which x86-64 levels it can use:

        ```bash
        /lib64/ld-linux-x86-64.so.2 --help | grep x86-64-v
        ```

    **Check your work:** in step 1, each command ends with a table headed by block sizes from `16 bytes` to `16384 bytes`, with figures in thousands of bytes per second. On our AWS VM the AES-256-GCM row read:

    ```text
    type             16 bytes     64 bytes    256 bytes   1024 bytes   8192 bytes  16384 bytes
    AES-256-GCM      53114.65k   200428.74k   666707.52k  1663920.13k  3064913.92k  3313440.58k
    ```

    That is about 3.3 GB per second at 16 KiB. Compare the `16384 bytes` column: AES-256-GCM should be several times faster than SHA-256 if your CPU has AES-NI. Step 2 should list `aes` and `pclmulqdq`. If it does not, note that, and read the slow-VM story. Step 3 shows `x86-64-v3 (supported, searched)` on every machine that runs Rocky 10.

    ??? success "What just happened?"
        OpenSSL picked hardware AES because the CPU advertised it. Step 3 proved the CPU meets Rocky 10's level, and step 2 proved separately whether it has AES instructions. Two different questions.

    **Clean up:** nothing to remove.

!!! lab "Lab 4: Read a LUKS2 header on a loop file"

    - **Tier** A: one Rocky 10 VM with sudo
    - **Status** Tested
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM with 1 GiB of free RAM (argon2id is memory-hungry on purpose)
    - **Tested on** Rocky 10.3 cloud VM (4 GB RAM), 2026-12-07, as root: steps 2 to 4 ran with `cryptsetup` 2.8.6, installed with `dnf install cryptsetup` because the cloud image does not ship it. We formatted the image file directly (no loop device) and gave the passphrase on stdin; the header comes out the same
    - **Promise** [[promise:secrecy]]

    **Goal:** Make a throwaway LUKS2 volume in a file and read its cipher, key size and PBKDF.

    **You'll need:** `cryptsetup`. Install it with `sudo dnf -y install cryptsetup` if `cryptsetup --version` fails.

    1. Create a 64 MiB file and attach it to a loop device:

        ```bash
        cd ~/m61
        truncate -s 64M disk.img
        LOOP=$(sudo losetup -f --show disk.img)
        echo "$LOOP"
        ```

    2. Format it as LUKS2. Type `YES` in capitals, then a throwaway passphrase twice:

        ```bash
        sudo cryptsetup luksFormat --type luks2 "$LOOP"
        ```

    3. Read the parts this module talks about. Our run printed this (trimmed):

        ```console
        $ sudo cryptsetup luksDump "$LOOP" | grep -E 'Version|cipher:|Cipher|Key:|PBKDF|Time cost|Memory|Hash'
        Version:       	2
        	cipher: aes-xts-plain64
        	Key:        512 bits
        	Cipher:     aes-xts-plain64
        	Cipher key: 512 bits
        	PBKDF:      argon2id
        	Time cost:  4
        	Memory:     676436
        	Hash:       sha256
        ```

        A 512-bit XTS key is two AES-256 keys, so this is AES-256-XTS. `Memory` is in KiB: argon2id took about 660 MiB per guess on our 4 GB VM. cryptsetup picks the cost by timing your machine at format time, so a bigger or smaller VM prints a different number. `Hash: sha256` is the digest that checks the volume key.

    4. Benchmark the disk cipher on this CPU, at both key sizes:

        ```console
        $ cryptsetup benchmark -c aes-xts-plain64
        # Algorithm |       Key |      Encryption |      Decryption
            aes-xts        256b      1690.9 MiB/s      1656.7 MiB/s
        $ cryptsetup benchmark -c aes-xts-plain64 -s 512
            aes-xts        512b      1435.8 MiB/s      1469.3 MiB/s
        ```

        Plain `cryptsetup benchmark` tests every cipher and PBKDF; your figures depend on the CPU.

    **Check your work:** step 3 shows `Version:` with `2`, `cipher: aes-xts-plain64`, `Key: 512 bits` and `PBKDF: argon2id`. On a FIPS-mode VM the PBKDF line says `pbkdf2` instead. In step 4 the 512-bit line is a little slower than the 256-bit one (about 15% on our VM); compare it with your Lab 3 results.

    ??? success "What just happened?"
        `luksFormat` made a random volume key, wrapped it in keyslot 0 with a key derived from your passphrase by argon2id, and recorded `aes-xts-plain64` in the header. Nothing in the dump mentions a tag, because XTS has none.

    **Clean up:** detach the loop device with `sudo losetup -d "$LOOP"`. Keep `disk.img` for module 69, which attaches it again. If you will not do module 69, also run `rm ~/m61/disk.img`.

!!! lab "Lab 5: The refused shortcut"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 VM, 2026-12-07: the step 1 refusal was captured (with `-pbkdf2 -pass` in place of `-K` and `-iv`; the error is the same). The GnuPG steps were not run
    - **Promise** [[promise:secrecy]] [[promise:integrity]]

    **Goal:** See `openssl enc` refuse an AEAD mode, then encrypt a file with a tool that adds a tamper check.

    **You'll need:** `openssl` and `gnupg2` (`sudo dnf -y install openssl gnupg2` if either is missing).

    1. Ask `openssl enc` for AES-256-GCM:

        ```bash
        cd ~/m61
        echo 'payroll: 48210' > notes.txt
        openssl enc -aes-256-gcm -K "$(openssl rand -hex 32)" -iv "$(openssl rand -hex 12)" -in notes.txt -out notes.enc
        echo "exit status: $?"
        ```

    2. Encrypt the same file with a passphrase using GnuPG:

        ```bash
        gpg --symmetric --cipher-algo AES256 --output notes.gpg notes.txt  # (1)!
        ```

        1. GnuPG picks the salt, the IV or nonce, and the integrity protection for you, and stores them in the file.

    3. Look at the packet that holds the data (enter the passphrase if asked):

        ```bash
        gpg --list-packets notes.gpg
        ```

    4. Flip one byte near the end of the file and try to decrypt:

        ```bash
        cp notes.gpg bad.gpg
        printf '\x00' | dd of=bad.gpg bs=1 seek=$(( $(stat -c %s bad.gpg) - 5 )) conv=notrunc 2>/dev/null
        gpg --decrypt bad.gpg
        ```

    **Check your work:** step 1 prints `enc: AEAD ciphers not supported` and `enc: Use -help for summary.`, then a non-zero exit status, and `notes.enc` is missing or empty. In step 3, the data packet line reads either `:aead encrypted packet:` or `:encrypted data packet:` followed by an `mdc_method` line. Both mean the file carries a tamper check. Step 4 ends with an error about the message's integrity (the wording depends on the packet type) and a non-zero exit status; check it with `echo $?`. Treat any text printed before that error as untrusted, because that is exactly what the error says. If the byte you hit already was `00`, pick `seek` one lower and repeat.

    ??? success "What just happened?"
        `openssl enc` refuses AEAD modes because it has no way to store and check a tag safely. GnuPG wraps the data in a packet that is integrity-protected (an AEAD packet, or a packet with a modification detection code), so a changed byte makes decryption fail instead of returning altered text.

    **Clean up:** `rm ~/m61/{notes.txt,notes.enc,notes.gpg,bad.gpg}`. If you are done with this module and not doing module 69, `rm -r ~/m61`.

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| A script "secures" a blob with AES-CTR or AES-CBC and trusts whatever decrypts | Secrecy-only modes have no tag: one flipped bit turned `100` into `900` above | Use an AEAD mode through a tool that manages nonces (TLS, SSH, `gpg`) |
| `-iv 0000…` or another constant IV in a backup script | Same key plus same IV repeats the keystream | Switch to `gpg --symmetric` and rotate the key |
| "The disk is encrypted, so nobody can alter it" | `aes-xts-plain64` has no tag; altered sectors decrypt to garbage silently | Treat LUKS as theft protection; look at dm-integrity if you need more |
| "RSA-2048 must beat a 256-bit curve" | Key lengths only compare within one family | Compare bits of security: about 112 against about 128 |
| A Rocky 10 VM boots fine but encrypts slowly | AES-NI is in no x86-64 level, and a generic virtual CPU can hide it | Check `/proc/cpuinfo` for `aes`; use a host CPU model |
| SSH fails with `no matching cipher found` after a host moves to FIPS | A personal config pins ChaCha20, which FIPS removes | Remove `Ciphers` lines from personal configs and let the policy choose |

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/61-ciphers.md` (make the directory if it does not exist). For each command below, paste the command, its output, today's date and one line saying what it means.

    1. `update-crypto-policies --show`: the policy that chose your ciphers.
    2. `grep -E '^(Ciphersuites|Ciphers)' /etc/crypto-policies/back-ends/opensslcnf.config /etc/crypto-policies/back-ends/openssh.config`: the first TLS 1.3 suite and the first SSH cipher.
    3. `python3 -c 'import ssl; cs = ssl.create_default_context().get_ciphers(); print(sum(c["aead"] for c in cs), "AEAD of", len(cs))'`: how many allowed TLS suites are AEAD.
    4. `grep -m1 -o -w -E 'aes|pclmulqdq|vaes|avx2' /proc/cpuinfo | sort -u`: whether this machine does AES in hardware.
    5. One sentence in your own words: which of the four locks on this machine (TLS, SSH, disk, Kerberos) has no tamper check, and why.

    **A good entry proves:** you can name the bulk cipher your server prefers, say that it is AEAD, and say whether the hardware is helping.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `update-crypto-policies --show` | Show the active crypto policy |
| `grep ^Ciphersuites /etc/crypto-policies/back-ends/opensslcnf.config` | TLS 1.3 suites the policy allows, in order |
| `grep ^Ciphers /etc/crypto-policies/back-ends/openssh.config` | SSH client ciphers the policy allows, in order |
| `python3 -c 'import ssl; …get_ciphers()…'` | List allowed TLS suites with their cipher and AEAD flag |
| `ssh -v HOST`, then read the `kex: … cipher:` lines | The SSH cipher a real connection negotiated (look for `MAC: <implicit>`) |
| `openssl enc -aes-256-ctr -K KEY -iv IV -in F -out F.enc` | Secrecy-only file encryption, no tag (avoid for real data) |
| `gpg --symmetric --cipher-algo AES256 F` | Passphrase file encryption with a tamper check |
| `openssl speed -seconds 1 -evp aes-256-gcm` | Measure AES-GCM throughput |
| `grep -m1 -o -w -e aes -e pclmulqdq -e vaes /proc/cpuinfo` | Check for AES instructions |
| `sudo cryptsetup luksDump DEV` | Show a LUKS2 header: cipher, key size, PBKDF |
| `cryptsetup benchmark` | Measure disk-cipher and PBKDF speed on this CPU |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

What is the difference between a cipher and a mode?

The cipher (AES) transforms one block under a key. The mode (ECB, CBC, CTR, GCM, XTS) decides how the cipher is applied to data longer than one block.

</div>

<div class="card" markdown>

What happens if you reuse a nonce with the same key in CTR or GCM?

The keystream repeats. XORing the two ciphertexts cancels it and gives P1 XOR P2; with GCM, tags can also be forged.

</div>

<div class="card" markdown>

Which words in a cipher name mean AEAD?

GCM, CCM, OCB, or POLY1305.

</div>

<div class="card" markdown>

Why does `ssh -v` print `MAC: <implicit>`?

The negotiated cipher is AEAD, so it carries its own tag and no separate MAC is used.

</div>

<div class="card" markdown>

What does `aes-xts-plain64` give a LUKS2 disk, and what does it not?

Secrecy per sector. No integrity tag, so altered sectors decrypt to garbage without an error.

</div>

<div class="card" markdown>

Which bulk cipher leads every Rocky 10.3 policy, and which one is missing under FIPS?

AES-256-GCM leads all four. ChaCha20-Poly1305 is absent under FIPS.

</div>

<div class="card" markdown>

How many times more work is AES-256 than AES-128 to brute-force?

2<sup>128</sup> times. Each bit of security doubles the work.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - One shared key locks bulk data. The cipher is the lock, the mode is how long data is packed, and AEAD adds a tamper seal.
    - ECB leaks patterns because equal blocks give equal output. Rocky's policies never offer it for data.
    - Never reuse a nonce with the same key: the keystream cancels, and with GCM tags can be forged too. TLS 1.3 and SSH derive nonces from counters, so admins never manage them.
    - AEAD names contain GCM, CCM, OCB or POLY1305. Anything else needs a separate MAC or has no tamper check at all.
    - Every Rocky 10.3 policy puts AES-256-GCM first. FUTURE allows only 256-bit ciphers as quantum preparation, FIPS drops ChaCha20, and DEFAULT still allows some TLS 1.2 CBC suites after the preferred AEAD ones.
    - LUKS2's `aes-xts-plain64` protects a stolen disk, not a tampered one. It ignores crypto-policies.
    - Compare strength in bits of security. AES-128, X25519 and RSA-3072 are all about 128 bits. Quantum computers weaken AES only a little; AES-256 keeps a wide margin.
    - Speed comes from AES-NI, which no x86-64 level guarantees. Check `/proc/cpuinfo`.

!!! unknown "What nobody outside the project can tell you"
    - Whether your hypervisor passes AES-NI and VAES to your VMs depends on the CPU model your platform chose. No document from Rocky can tell you; only `/proc/cpuinfo` inside the VM shows it.
    - Whether a later Rocky release will move DEFAULT toward FUTURE's 256-bit-only cipher list, or drop the remaining TLS 1.2 CBC suites. Not public.
    - Not tested by us: most `openssl enc` and `openssl speed` steps, the `gpg` steps, and anything in a VM booted with `fips=1`. Lab 4's `cryptsetup` steps and parts of Labs 3 and 5 ran on a Rocky 10.3 VM on 2026-12-07; each lab's Tested on line says which.

## Go deeper

- [[man:openssl-enc(1)]] [[man:cryptsetup(8)]] [[man:crypto-policies(7)]] [[man:update-crypto-policies(8)]] [[man:ssh_config(5)]]
- [OpenSSL 3.5 `openssl-enc` manual](https://docs.openssl.org/3.5/man1/openssl-enc/): the note that `enc` does not support AEAD modes and the pointer to `openssl cms`.
- [NIST SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final): the GCM specification, including why a nonce must never repeat.
- [RFC 8439, ChaCha20 and Poly1305](https://www.rfc-editor.org/rfc/rfc8439): the stream cipher and tag that sit second in Rocky's lists.
- [NIST SP 800-57 Part 1 Rev. 5](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final): the bits-of-security table used in this module.
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy sources that write every cipher list on this page.
- [cryptsetup project](https://gitlab.com/cryptsetup/cryptsetup): LUKS2, XTS and dm-integrity documentation.
- Related modules: [10 · LVM, RAID and Encryption](10-lvm-raid-and-encryption.md#encryption-with-luks2) for running LUKS2, [30 · Network-bound encryption](30-network-bound-encryption.md#luks2-keyslots-and-tokens-revisited) for keyslots and tokens, [33 · TLS, Certificates and Crypto Policies](33-tls-and-crypto-policies.md#crypto-policies-one-switch-for-every-library) for switching policies.

**Next:** [62 · Strangers agree on a secret](62-key-exchange-kems-and-signatures.md)
