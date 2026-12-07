---
title: "Strangers agree on a secret: key exchange, KEMs, signatures and forward secrecy"
description: How two machines that have never met agree on a key in public, prove who they are, and keep yesterday's traffic safe when a key leaks tomorrow. Diffie-Hellman, KEMs and ML-KEM hybrids, signatures from RSA-PSS to ML-DSA, HKDF, and what Rocky 10.3 does with each.
---

# 62 · Strangers agree on a secret: key exchange, KEMs, signatures and forward secrecy

<ul class="module-meta">
  <li>⏱ ~2.5 hours</li>
  <li>4 labs + stretch</li>
  <li>Builds on: 60 · Four promises and one key cutter, 61 · Locking the data</li>
  <li>Environment: Tier A</li>
  <li>Verified: Rocky 10.3 policy files, libcrypto key operations and TLS handshakes, 2026-12-06</li>
</ul>

You and a server have never met, and everyone on the wire can hear every byte you send. Yet within one round trip you share a secret key that nobody listening can work out, and you know you are talking to the right server. On Rocky 10.3 that first message is also post-quantum: the handshake we captured on a stock DEFAULT policy opened with a 1,534-byte ClientHello carrying an `X25519MLKEM768` key share. By the end of this module you can say what each part of that handshake does, which parts are still classical, and why a key stolen next year cannot unlock what was recorded today.

<div class="series-strip crypto-strip" data-here="4 5" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Exchange and Sign (boxes 4 and 5 of 6). Quantum: Exchange hybrid on by default since Rocky 10.1, Sign still classical. Before: Cipher. After: Trust.*

!!! abstract "What you'll learn"
    - Tell the three public-key jobs apart: key exchange, KEM and signature, and say which algorithm on Rocky does which.
    - Explain Diffie-Hellman with paint, say where the analogy breaks, and see two X25519 keys agree on Rocky's own library.
    - Explain a KEM as a locked box in an envelope, and why Rocky's default `X25519MLKEM768` uses two locks at once.
    - Explain what a signature proves, why signing is not "encrypting with the private key", and where RSA-PSS, ECDSA, Ed25519 and ML-DSA appear on Rocky.
    - Label every step of a real Rocky 10.3 TLS handshake with its job: fresh randomness, exchange, signature, HKDF, AEAD.
    - Explain forward secrecy, show that Rocky 10 DEFAULT no longer allows TLS RSA key transport, and read which exchanges and signatures each Rocky 10.3 policy allows.

## The big picture

### Public-key crypto in one sentence

> **You hand out the public key and guard the private key; agreeing on a secret (an exchange or a KEM) and proving who you are (a signature) are different jobs, and every handshake follows one recipe: fresh secrets agree on a key, a signature proves who answered, HKDF turns the secret into keys, and AEAD protects the data.**

A **key pair** is two linked keys. The **public key** can go anywhere: in a certificate, in `known_hosts`, in a mail signature. The **private key** never leaves its owner. Module 61 assumed both ends already shared one secret key. This module shows how they get it without ever sending it, and how each side knows who is on the other end.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m62-three-jobs.svg"
</div>
<figcaption markdown>Filled shapes are secret, outlined shapes are public, hatched shapes are ciphertext. Nothing filled crosses the wire.</figcaption>
</figure>

The figure shows the three jobs side by side. In an exchange, both sides send public shares and each computes the same secret. In a KEM, one side sends an open padlock and the other seals a fresh secret in it. In a signature, a private key makes a seal that anyone with the public key can check.

```mermaid
flowchart TB
    accTitle: The handshake recipe
    accDescr: The key cutter makes fresh ephemeral secrets. An ephemeral exchange or KEM turns them into one shared secret. Everything said so far forms the transcript. The server's long-term private key signs the transcript to prove who answered. HKDF turns the shared secret and the transcript into traffic keys, and AEAD uses those keys to protect the data.
    R["Key cutter: fresh random bytes (module 60)"] --> E["Ephemeral exchange or KEM:<br/>one shared secret, made in public"]
    E --> T["Transcript: every handshake message so far"]
    L["Long-term private key<br/>(certificate or SSH host key)"] --> S["Signature over the transcript:<br/>proves who answered"]
    T --> S
    E --> H["HKDF: shared secret and transcript become traffic keys"]
    T --> H
    H --> A["AEAD protects the data (module 61)"]
```

Read it top down. Fresh randomness feeds a short-lived exchange that produces one shared secret. The server's long-term key signs everything said so far, which ties the exchange to a real identity. HKDF turns the secret into keys, and the AEAD cipher from module 61 does the bulk work. TLS 1.3, SSH and IPsec all follow this recipe; only the names change.

### The few things that solve most problems

| Question | Answer | Where on Rocky |
|---|---|---|
| Does the certificate or host key encrypt my traffic? [[promise:authenticity]] | No. It signs. A fresh, short-lived exchange makes the traffic keys. | `CertificateVerify` in TLS 1.3, the host key signature in SSH |
| If someone steals the server key next year, can they decrypt today's recorded TLS 1.3? | No. That is **forward secrecy**. It was yes for TLS 1.2 RSA key transport, which Rocky 10 DEFAULT no longer allows. | `-kRSA` in the `CipherString` of `opensslcnf.config` |
| Can an Ed25519 key encrypt? | No. Ed25519, ECDSA and ML-DSA only sign. | Rocky's library answers "operation not supported for this keytype" |
| What is a KEM? [[promise:agreement]] | One side hands out an open padlock; the other locks a fresh random secret in a box with it. | ML-KEM-768 inside `X25519MLKEM768` and `mlkem768x25519-sha256` |
| Is Rocky's key exchange post-quantum? | Yes, hybrid by default since 10.1: a classical lock and an ML-KEM lock together. [[state:hybrid]] | `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config` |
| Are Rocky's signatures post-quantum? | Not in practice yet. ML-DSA is allowed in TLS, but certificates, SSH host keys and packages are still classical. [[state:pending]] | `grep ^SignatureAlgorithms /etc/crypto-policies/back-ends/opensslcnf.config` |

### Words you'll see

| Term | Plain meaning |
|---|---|
| **Key pair** | A public key and a private key made together. What one does, only the other can check or undo. |
| **Public key** | The half you hand out. Safe to publish. |
| **Private key** | The half you guard. Whoever holds it *is* you, as far as the maths knows. |
| **Ephemeral** | Made for one handshake and thrown away right after. |
| **Long-term key** | A key that lives for months or years: a certificate key, an SSH host key, a signing key. |
| **Diffie-Hellman (DH)** | Two sides mix public shares with private values and both arrive at the same secret. |
| **ECDH** | Diffie-Hellman on an elliptic curve. Much smaller keys for the same strength. |
| **X25519** | ECDH on Curve25519. Rocky's classical default. 32-byte public keys. |
| **Group** | TLS's word for one key exchange method with fixed parameters, such as `X25519` or `X25519MLKEM768`. |
| **Key share** | The public value a TLS 1.3 side sends for one group. |
| **KEM** | Key encapsulation mechanism: lock a fresh random secret in the recipient's open padlock. |
| **Encapsulation key** | A KEM's public key: the open padlock. |
| **Encapsulate / decapsulate** | Seal a fresh secret into a ciphertext (the sealed box) / open it with the private key. |
| **ML-KEM** | The NIST post-quantum KEM (FIPS 203). ML-KEM-768 is the size Rocky uses by default. |
| **Hybrid** | A classical exchange and ML-KEM run together; both secrets go into the key. |
| **Signature** | A value only the private key can make and anyone with the public key can check. |
| **RSA-PSS / RSA-OAEP** | RSA's padding for signing (PSS) and for encryption (OAEP). Different jobs, different padding. |
| **ECDSA, Ed25519, ML-DSA, SLH-DSA** | Signature algorithms: two classical, two post-quantum (FIPS 204 and 205). Sign only. |
| **Transcript** | Every handshake message so far. The signature and HKDF both cover it. |
| **HKDF** | The key derivation function that turns one secret into many labelled keys (module 60). |
| **Forward secrecy** | Stealing a long-term key later does not decrypt sessions recorded earlier. |
| **RSA key transport** | The old TLS 1.2 method where the client encrypts the secret to the server's RSA key. No forward secrecy. |

## The core skill: name the job in a handshake

[[promise:agreement]] [[promise:authenticity]]

You meet public-key algorithm names in policy files, `sshd -T` output, scanner reports and handshake logs. The skill that unlocks all of them is to ask one question first: **which job is this name doing?** Three questions settle almost every case.

1. **Does it make a shared secret?** Then it is an exchange or a KEM. Hints: `x25519`, `curve25519`, `ecdh`, `secp256r1`, `ffdhe`, `diffie-hellman`, `mlkem`.
2. **Does it prove who sent something?** Then it is a signature. Hints: `ecdsa`, `ed25519`, `rsa_pss`, `rsa-sha2`, `mldsa`.
3. **Does it turn a secret into keys, or protect data?** Then it is a KDF, a cipher or a MAC, which modules 60 and 61 covered. Hints: `sha256` at the end of a name, `gcm`, `poly1305`.

Here are three real names from Rocky 10.3's policy files, split into their parts.

<div class="decode" role="group" aria-label="X25519MLKEM768 decoded">
<span data-slot="kex" data-note="X25519: the classical exchange">X25519</span><span data-slot="kex" data-note="ML-KEM-768: the post-quantum KEM">MLKEM768</span>
</div>

*Read as: a TLS 1.3 group that runs X25519 and ML-KEM-768 together and feeds both secrets into the key schedule. First in the `Groups` line of DEFAULT, LEGACY and FUTURE.*

<div class="decode" role="group" aria-label="mlkem768x25519-sha256 decoded">
<span data-slot="kex" data-note="ML-KEM-768: the post-quantum KEM">mlkem768</span><span data-slot="kex" data-note="X25519: the classical exchange">x25519</span>-<span data-slot="hash" data-note="hash that combines the two secrets">sha256</span>
</div>

*Read as: the same hybrid idea in SSH, with SHA-256 joining the two secrets. First in the `KexAlgorithms` line of DEFAULT, LEGACY and FUTURE.*

<div class="decode" role="group" aria-label="rsa_pss_rsae_sha256 decoded">
<span data-slot="sig" data-note="RSA signature">rsa</span>_<span data-slot="param" data-note="PSS: RSA's signing padding">pss</span>_<span data-slot="param" data-note="the key is an ordinary RSA key">rsae</span>_<span data-slot="hash" data-note="hash of the signed data">sha256</span>
</div>

*Read as: a TLS signature scheme. RSA with PSS padding, made by an ordinary RSA key, over a SHA-256 hash. Signature only: it never carries a key.*

<div class="quiz" data-title="Which job?" data-answer="2" markdown>

`sudo sshd -T` on a Rocky 10.3 server prints a `kexalgorithms` line and a `hostkeyalgorithms` line. Which statement is right?

- Both lines choose how the traffic is encrypted
- `kexalgorithms` chooses how the shared secret is made; `hostkeyalgorithms` chooses how the server proves who it is
- `hostkeyalgorithms` chooses the key that encrypts the session

Right. The exchange makes the secret. The host key only signs, so the client knows the exchange was with the right server. The cipher is a third, separate list (module 61).

</div>

### Ask Rocky itself

You do not have to guess which names your server uses. The crypto policy writes them into the back-end files, in order. These lines were read from a stock Rocky 10.3 image on the DEFAULT policy.

```console
$ grep -E '^(SignatureAlgorithms|Groups)' /etc/crypto-policies/back-ends/opensslcnf.config
SignatureAlgorithms = ?mldsa44:?mldsa65:?mldsa87:?ECDSA+SHA256:?ECDSA+SHA384:?ECDSA+SHA512:?ed25519:?ed448:?rsa_pss_pss_sha256:?rsa_pss_pss_sha384:?rsa_pss_pss_sha512:?rsa_pss_rsae_sha256:?rsa_pss_rsae_sha384:?rsa_pss_rsae_sha512:?RSA+SHA256:?RSA+SHA384:?RSA+SHA512:?ECDSA+SHA224:?RSA+SHA224
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024/*?X25519:?secp256r1:?X448:?secp521r1:?secp384r1:?ffdhe2048:?ffdhe3072:?ffdhe4096:?ffdhe6144:?ffdhe8192
$ grep -E '^(KexAlgorithms|HostKeyAlgorithms)' /etc/crypto-policies/back-ends/opensshserver.config
KexAlgorithms mlkem768x25519-sha256,mlkem768nistp256-sha256,mlkem1024nistp384-sha384,curve25519-sha256,curve25519-sha256@libssh.org,ecdh-sha2-nistp256,ecdh-sha2-nistp384,ecdh-sha2-nistp521,diffie-hellman-group-exchange-sha256,diffie-hellman-group14-sha256,diffie-hellman-group16-sha512,diffie-hellman-group18-sha512
HostKeyAlgorithms ecdsa-sha2-nistp256,ecdsa-sha2-nistp256-cert-v01@openssh.com,sk-ecdsa-sha2-nistp256@openssh.com,…,ssh-ed25519,…,rsa-sha2-256,rsa-sha2-256-cert-v01@openssh.com,rsa-sha2-512,rsa-sha2-512-cert-v01@openssh.com
```

The `HostKeyAlgorithms` line is trimmed at each `…`; the other three are complete. How to read the `Groups` line: the `/` splits it into two lists, a post-quantum one and a classical one. `*` marks the group in each list that gets a key share in the very first message, and `?` means "skip this name if the library does not know it". So a Rocky 10.3 client sends two key shares, one hybrid and one plain X25519 as a fallback.

<!-- ev: captures/be/DEFAULT/opensslcnf.config and opensshserver.config | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: exchange is post-quantum first, signatures are classical in practice"
    **Seen on:** Rocky 10.3 official container image, x86_64, `crypto-policies-20260811-1.git4dcd294.el10`, DEFAULT policy, 2026-12-06.

    Every exchange list starts with a hybrid that contains ML-KEM. The TLS signature list starts with `mldsa44`, `mldsa65` and `mldsa87`, but a server can only use one of those if its certificate holds an ML-DSA key, and such certificates are still rare. The SSH host key list holds no post-quantum algorithm at all.

    **Check it yourself:** run the two `grep` commands above on your own Rocky 10.1 or later VM.

### Practice: name the job

**1.** `SecP256r1MLKEM768`, from the TLS `Groups` line.

??? success "Answer"
    An exchange: it makes a shared secret. `SecP256r1` is classical ECDH on the P-256 curve and `MLKEM768` is the post-quantum KEM, so it is a hybrid. The FIPS policy puts it first, because P-256 is a NIST curve.

**2.** `ssh-ed25519`, from `HostKeyAlgorithms`.

??? success "Answer"
    A signature. An Ed25519 host key signs the exchange so the client knows which server it reached. It never makes or carries the session secret.

## Key pairs: an open padlock you hand out

[[promise:agreement]] [[promise:authenticity]]

Symmetric crypto has one problem it cannot solve by itself: both ends need the same key before they start. Public-key crypto solves it with key pairs. What the public key starts, only the private key can finish, so the public half can be printed on a billboard.

Each algorithm on Rocky does a fixed set of jobs. Knowing which is half of reading any config file.

| Algorithm | Exchange or KEM | Sign | Encrypt data | Where Rocky uses it |
|---|---|---|---|---|
| X25519, ECDH on P-256 | Yes | No | No | TLS and SSH key exchange, the classical half of a hybrid |
| ML-KEM-768 | Yes (KEM) | No | No | The post-quantum half of `X25519MLKEM768` and `mlkem768x25519-sha256` |
| Ed25519, ECDSA | No | Yes | No | SSH host and user keys, TLS certificates |
| ML-DSA, SLH-DSA | No | Yes | No | Allowed in TLS signature lists; rare in practice |
| RSA | Only as key transport (OAEP) | Yes (PSS) | Only tiny secrets | Certificates and package signatures; key transport only in LEGACY TLS 1.2 |

RSA is the odd one out. It can sign and it can encrypt a small value, which is why people say "signing is encrypting with the private key". That shortcut was never quite true even for RSA, since signing and encryption use different padding (PSS and OAEP). For every other algorithm in the table it is plainly false, and Rocky's library says so.

<!-- ev: m62cap cap1.py (EVP_PKEY_encrypt_init on Ed25519 and ML-DSA keys via ctypes) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: an Ed25519 key refuses to encrypt"
    **Seen on:** Rocky 10.3 official container, `libcrypto.so.3` from `openssl-libs` 3.5.9, called through Python `ctypes` (the image has no `openssl` command), 2026-12-06.

    ```text
    Ed25519 EVP_PKEY_encrypt_init rc: -2
    error:03000096:digital envelope routines::operation not supported for this keytype
    ```

    ML-DSA-44, ML-DSA-65 and ML-DSA-87 keys gave the same error. A return code of `-2` is OpenSSL's way of saying "this key type cannot do this operation at all".

    **Check it yourself:** Lab 2, step 4 tries the same with the `openssl` command.

## Agreeing in public: Diffie-Hellman

[[promise:agreement]]

**Diffie-Hellman** lets two sides agree on a secret while an eavesdropper hears every message. Each side picks a private value, sends a public share computed from it, and combines its own private value with the other side's share. Both arrive at the same result. The eavesdropper holds both shares and still cannot.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m62-paint-mixing.svg"
</div>
<figcaption>Each step adds one row. Filled is secret, outlined is public. Mixing paint is easy; unmixing it is not.</figcaption>
</figure>

<div class="step" data-title="Secrets and a public base" markdown>

Alice and Bob each pick a secret colour and keep it. They agree on a public base colour, which Eve on the wire also knows. In X25519 the "base" is a fixed point on the curve and each secret is a random 32-byte number from the key cutter (module 60).

</div>

<div class="step" data-title="Mix and swap" markdown>

Each mixes their secret into the base and sends the mixture across. Eve copies both mixtures. In X25519 each mixture is a 32-byte public key: the key share.

</div>

<div class="step" data-title="Add your own secret again" markdown>

Each adds their own secret to the mixture they received. Alice gets a + b + base, Bob gets b + a + base: the same colour. It never crossed the wire, and Eve cannot unmix the two mixtures she copied to get it.

</div>

<div class="step" data-title="Where the analogy breaks" markdown>

Mallory sits in the middle instead of just listening. She swaps both mixtures for her own. Alice now shares a colour with Mallory, and so does Bob, and neither can tell. Plain Diffie-Hellman proves nothing about who is on the other end. A signature fixes that, later in this module.

</div>

</div>

The scene shows two secret colours and a public base, two public mixtures crossing the wire, both sides ending with the same unsent colour, and finally a person in the middle who swaps the mixtures because nothing proves who sent them.

!!! analogy "Think of it like mixing paint"
    Mixing two paints is easy. Separating a mixture back into its parts is, for practical purposes, impossible. Diffie-Hellman uses a mathematical operation with the same shape: easy one way, infeasible the other way.

    **Where it breaks:** real paint can be analysed in a lab. The maths behind X25519 cannot be unmixed by any known classical method, but a large quantum computer running **Shor's algorithm** could do it. That is the reason the post-quantum work started with key exchange, and [module 67](67-the-quantum-threat-and-pqc.md) explains the threat.

Here is the same agreement done by Rocky 10.3's own library: two fresh X25519 key pairs, each side combining its private key with the other's public key.

<!-- ev: m62cap cap1.py (EVP_PKEY_Q_keygen X25519, EVP_PKEY_derive both ways) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: two X25519 keys agree on a 32-byte secret"
    **Seen on:** Rocky 10.3 official container, OpenSSL 3.5.9 `libcrypto` through `ctypes`, 2026-12-06.

    ```text
    X25519 public key (raw) bytes: 32  DER SubjectPublicKeyInfo bytes: 44
    X25519 shared secret bytes: 32  alice==bob: True
    X25519 security bits: 128
    ```

    The public key is 32 bytes on the wire; wrapped in the standard key file format (DER) it is 44. Both directions of the derive gave the same 32-byte secret. OpenSSL rates X25519 at 128 bits of security.

    **Check it yourself:** Lab 1 does the same with `openssl genpkey` and `openssl pkeyutl -derive`.

??? question "What is the one-way maths?"
    Classic Diffie-Hellman works in arithmetic modulo a large prime: computing g<sup>a</sup> mod p from a is fast, getting a back from g<sup>a</sup> mod p (the **discrete logarithm**) is infeasible for large p. Elliptic-curve DH replaces "raise to a power" with "add a point to itself a times" on a curve. The reverse problem is the same shape and much harder per bit, which is why a 32-byte X25519 key gives about the strength of a 3072-bit RSA or DH key. This course does not go further into curve arithmetic; the picture of easy-forward, hard-backward is all you need to reason about it.

??? question "Why does Diffie-Hellman alone prove nothing about identity?"
    Every message in the exchange is public, and every private value is fresh. Nothing in it is tied to a name. A person in the middle who can change packets runs one exchange with you and another with the server, and relays between them. The fix is to sign the exchange with a long-term key that the client can check, which is exactly what TLS 1.3's `CertificateVerify` and SSH's host key signature do. That is why a handshake needs both jobs.

<div class="quiz" data-answer="1" markdown>

A home-made protocol does an X25519 exchange and nothing else, then encrypts with AES-GCM. What can an active attacker on the path do?

- Sit in the middle, run one exchange with each side, and read everything while relaying it
- Nothing, because X25519 cannot be broken classically
- Only replay old messages

Right. The exchange itself is sound, but nothing ties it to the server's identity. Without a signature over the exchange, a person in the middle simply runs two exchanges.

</div>

## KEMs: a locked box in an envelope

[[promise:agreement]] [[state:hybrid]]

A **KEM** (key encapsulation mechanism) reaches the same result as an exchange, a shared secret, by a different route. One side publishes an **encapsulation key**, the open padlock. The other side generates a fresh random secret, **encapsulates** it into a **ciphertext** with that padlock, and sends the ciphertext back. Only the holder of the private key can **decapsulate** it.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m62-kem-box.svg"
</div>
<figcaption>Filled is secret, outlined is public, hatched is ciphertext. The last step shows the hybrid Rocky uses by default.</figcaption>
</figure>

<div class="step" data-title="Hand out an open padlock" markdown>

Alice, the client, makes a fresh ML-KEM-768 key pair. She keeps the private key and sends the encapsulation key, 1,184 bytes, to Bob, the server. Eve sees it, which is fine: it only closes. In TLS 1.3 and in SSH the client is the one that hands out the padlock.

</div>

<div class="step" data-title="Seal a fresh secret" markdown>

Bob's library makes a fresh random 32-byte secret and encapsulates it with Alice's padlock. Out comes a 1,088-byte ciphertext: the sealed box.

</div>

<div class="step" data-title="Send the box back" markdown>

The ciphertext crosses the wire. Eve now holds the padlock and the sealed box, and neither helps her open it.

</div>

<div class="step" data-title="Open it with the private key" markdown>

Alice decapsulates the ciphertext with her private key and gets the same 32-byte secret. Both sides now share it, and it never crossed the wire in the clear.

</div>

<div class="step" data-title="Two locks: the hybrid" markdown>

Rocky's default runs an X25519 exchange and an ML-KEM-768 encapsulation in the same message, and feeds both secrets into HKDF. To read the traffic, an attacker must break X25519 *and* ML-KEM. A future quantum computer breaks only the first; an unexpected flaw in the new maths breaks only the second.

</div>

</div>

The scene shows an open padlock sent from client to server, a fresh secret sealed into a box with it, the box sent back, the client opening it with the private key, and finally two locks side by side whose secrets HKDF joins into one key.

!!! analogy "Think of it like a locked box in an envelope"
    You mail a stranger an open padlock. They put a freshly cut key in a small box, snap your padlock on it, and mail it back. The postman handled both the padlock and the box and still has no key.

    **Where it breaks:** a real padlock can be cut, and the postman could swap your padlock for his own on the way out. ML-KEM has no known way to cut the lock, classical or quantum. The swap, though, is just as possible as in the paint scene: nothing here proves who mailed the padlock. As with Diffie-Hellman, a signature has to cover the exchange.

### Exchange and KEM side by side

Both reach the same place: one shared secret per handshake. The message pattern differs, and that difference shows up directly in TLS 1.3's key shares.

<div class="ladder-pair" markdown>

<div class="ladder" data-title="X25519 exchange" data-left="Client" data-right="Server" data-observer="Eve sees" markdown>

<div class="msg" data-dir="right" data-label="Client key share (public point)" data-seen="the client's share" markdown>
A fresh X25519 public key, 32 bytes.
</div>

<div class="msg" data-dir="left" data-label="Server key share (public point)" data-seen="the server's share" markdown>
Another fresh X25519 public key, 32 bytes.
</div>

</div>

<div class="ladder" data-title="ML-KEM-768 encapsulation" data-left="Client" data-right="Server" data-observer="Eve sees" markdown>

<div class="msg" data-dir="right" data-label="Encapsulation key (open padlock)" data-seen="the encapsulation key" markdown>
The client's fresh ML-KEM-768 public key, 1,184 bytes.
</div>

<div class="msg" data-dir="left" data-label="Ciphertext (sealed secret)" data-seen="the ciphertext" markdown>
The server encapsulates a fresh secret: 1,088 bytes.
</div>

</div>

</div>

*In words: in an exchange both sides send the same kind of public value and combine them. In a KEM the first message is an encapsulation key and the reply is a ciphertext. In TLS 1.3 with ML-KEM the client is the one holding the padlock: the client's key share is an encapsulation key and the server's key share is a ciphertext.*

<!-- ev: m62cap cap1.py (EVP_PKEY_encapsulate and EVP_PKEY_decapsulate for ML-KEM-512, 768, 1024) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: ML-KEM-768 on Rocky's own library"
    **Seen on:** Rocky 10.3 official container, OpenSSL 3.5.9 `libcrypto` through `ctypes`, default provider, 2026-12-06.

    ```text
    ML-KEM-512:  encapsulation key bytes 800,  DER pub 822,  ciphertext bytes 768,  shared secret bytes 32
    ML-KEM-768:  encapsulation key bytes 1184, DER pub 1206, ciphertext bytes 1088, shared secret bytes 32
    ML-KEM-1024: encapsulation key bytes 1568, DER pub 1590, ciphertext bytes 1568, shared secret bytes 32
    ```

    For each size, decapsulation returned exactly the secret that encapsulation produced. OpenSSL rates ML-KEM-768 at 192 bits of security. All three are in the default provider of OpenSSL 3.5, which Rocky has shipped since 10.1.

    **Check it yourself:** the stretch lab makes an ML-KEM-768 key with `openssl genpkey` and measures it.

??? question "What happens if someone changes the ciphertext in transit?"
    You might expect decapsulation to fail. It does not. ML-KEM uses **implicit rejection**: given a tampered ciphertext, it still returns a 32-byte secret, just a different, unpredictable one. On Rocky 10.3 we flipped one bit of an ML-KEM-768 ciphertext: decapsulation returned success and a secret that did not match. The handshake then fails a moment later, because the two sides derive different keys and the Finished check (an HMAC over the transcript) does not match. This design avoids leaking any hint about why a ciphertext was bad.

??? question "Is a KEM just Diffie-Hellman with a new name?"
    No, though you can build a KEM from DH. In DH both sides contribute a share and the secret depends on both. In a KEM one side alone picks the secret and the other only receives it, and the two messages are different kinds of object (a public key, then a ciphertext). The maths underneath ML-KEM is also unrelated: it is built on noisy linear equations over lattices, not on curves, which is why Shor's algorithm does not apply to it. [Module 67](67-the-quantum-threat-and-pqc.md) shows the idea without the algebra.

<div class="quiz" data-answer="2" markdown>

In a Rocky 10.3 TLS 1.3 handshake that negotiates `X25519MLKEM768`, what is in the client's 1,216-byte key share?

- Two X25519 public keys
- An ML-KEM-768 encapsulation key (1,184 bytes) plus an X25519 public key (32 bytes)
- An ML-KEM-768 ciphertext plus an X25519 public key

Right. The client holds the padlock, so it sends an encapsulation key, plus its classical share. The server answers with a 1,088-byte ciphertext plus its own 32-byte X25519 share: 1,120 bytes.

</div>

### What Rocky does with hybrids, release by release

!!! version "Rocky 10.0 to 10.3"
    - **10.0:** OpenSSL 3.2, with no ML-KEM in the main library. Post-quantum key exchange was a Technology Preview: extra preview packages plus the `TEST-PQ` subpolicy. DEFAULT offered no hybrid exchange in TLS or SSH.
    - **10.1:** OpenSSL 3.5 brought ML-KEM, ML-DSA and SLH-DSA into the default provider. LEGACY, DEFAULT and FUTURE turned the hybrids on and put them first: `X25519MLKEM768` in TLS, `mlkem768x25519-sha256` in SSH. ML-DSA entered the TLS signature lists. The `NO-PQ` subpolicy appeared as the off switch.
    - **10.2:** FUTURE became TLS 1.3 only and accepts only hybrid groups and hybrid SSH exchanges. SSH gained two hybrids on NIST curves, `mlkem768nistp256-sha256` and `mlkem1024nistp384-sha384`, which the FIPS policy uses because it leaves out Curve25519.
    - **10.3:** no change to the exchange and signature defaults shown in this module. Every policy line here was read on 10.3.

    Signatures moved far less: SSH host and user keys are classical on every 10.x release, and certificates almost always are. The two NIST-curve SSH hybrids are downstream additions in Rocky's OpenSSH 9.9p1 that upstream OpenSSH does not ship, so most non-Rocky clients will not offer them.

!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Hybrid exchange is on by default in TLS and SSH; signatures are classical in practice. This changes with `crypto-policies` updates, typically at a minor release. Volatility: medium.

    **Re-check:** `rpm -q --changelog crypto-policies | head -20`

## Signatures: a seal only one key can make

[[promise:authenticity]] [[state:classical]]

A **signature** answers a different question from an exchange: did this come from the holder of that key, unchanged? The signer runs the message and the private key through a signing algorithm. Anyone with the public key can **verify** the result. The signature is not secret, and it hides nothing: the message stays readable.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m62-wax-seal.svg"
</div>
<figcaption markdown>The seal and the document are both public. Only the private key is filled, and it never crosses the wire.</figcaption>
</figure>

The figure shows a private key putting a seal on a document, the document and seal travelling openly, and anyone with the public key checking it. When one line changes on the way, the same check fails.

```mermaid
flowchart TB
    accTitle: Sign and verify
    accDescr: The signer signs a message with the private key, which gives a signature. The signature travels with the message. The verifier checks the message as received against the signature using the public key. If they match, the message came from the key holder unchanged. If not, it was changed or signed by another key.
    M["Message"] --> SG["Sign with the private key"]
    SG --> SIG["Signature: public, travels with the message"]
    SIG --> V{"Verify with the public key:<br/>does it match this message?"}
    MR["Message as received"] --> V
    V -- "yes" --> OK["Valid: from the key holder, unchanged"]
    V -- "no" --> NO["Invalid: changed in transit, or another key signed it"]
```

Verification is a yes-or-no check that needs three inputs: the message as received, the signature, and the public key. A change to any one of them turns the answer to no.

!!! analogy "Think of it like a wax seal and a signet ring"
    Only the owner has the signet ring. Anyone who knows the ring's pattern can look at a seal and tell whether it is genuine, and a seal cannot be lifted from one letter and pressed onto another.

    **Where it breaks:** a wax seal sits beside the words. A digital signature is computed from every bit of the message, so changing one comma breaks it, as the figure shows. And a seal proves only which ring made it, never who was wearing the ring. A stolen private key signs perfectly.

<!-- ev: m62cap cap1.py (EVP_DigestSign and EVP_DigestVerify with Ed25519, ML-DSA, SLH-DSA, RSA, ECDSA) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: one changed character fails verification"
    **Seen on:** Rocky 10.3 official container, OpenSSL 3.5.9 `libcrypto` through `ctypes`, 2026-12-06. The message was `Deploy build 4711 to production`; the tampered copy said `4712`.

    ```text
    Ed25519 public key bytes: 32  DER pub: 44  signature bytes: 64
    Ed25519 verify original: 1  verify tampered message: 0
    Ed25519 verify flipped signature bit: 0
    Ed25519 same message signed twice gives same signature: True
    ML-DSA-65: public key bytes 1952, DER pub 1974, signature bytes 3309, verify 1, tampered 0, security bits 192
    ```

    `1` means valid and `0` means invalid. Ed25519 is deterministic: the same key and message always give the same signature. ML-DSA-65 behaved the same way at fifty times the size.

    **Check it yourself:** Lab 2 signs, verifies and tampers with the `openssl` command.

### The signature algorithms you meet on Rocky

| Algorithm | Signature size (captured) | Where it shows up | Quantum status |
|---|---:|---|---|
| RSA-2048 with PSS or PKCS#1 v1.5 | 256 bytes | Most web certificates (Rocky's package key is RSA-4096, so its signatures are 512 bytes) | Classical |
| ECDSA P-256 | 70 to 72 bytes (DER) | SSH host keys (first in Rocky's list), many certificates | Classical |
| Ed25519 | 64 bytes | SSH user keys (the common choice), some host keys | Classical |
| ML-DSA-65 | 3,309 bytes | Allowed in Rocky's TLS signature lists; test certificates | Post-quantum |
| SLH-DSA-SHA2-128s | 7,856 bytes | Rare. Rocky 10.3's OpenPGP policy for RPM allows the SHAKE variant of the same size (`slhdsa128s`); no Rocky package uses it | Post-quantum |

Two RSA details matter in practice. TLS 1.3 accepts only **PSS** padding for RSA signatures in the handshake (`rsa_pss_rsae_*`), and SSH uses `rsa-sha2-256` or `rsa-sha2-512`, never the old SHA-1 `ssh-rsa`. And RSA keys below 2048 bits are refused by every Rocky 10 policy (`RequiredRSASize 2048` in the SSH back-end), with FUTURE asking for 3072.

??? question "RSA-OAEP, RSA-PSS and the 1998 attack that started it"
    RSA can encrypt a small value (OAEP padding) and sign (PSS padding). The older PKCS#1 v1.5 padding for encryption has a long history: Bleichenbacher's attack in 1998 showed that a server which reveals whether a decrypted value had valid padding lets an attacker decrypt a captured secret; ROBOT in 2017 found the same flaw alive in many TLS servers; Marvin in 2023 showed timing differences can leak it again. Every one of these attacks targets RSA *key transport*. Removing RSA key transport from TLS, as TLS 1.3 did and Rocky 10 DEFAULT does for TLS 1.2, removes the whole family.

<div class="quiz" data-answer="3" markdown>

A user compares the SHA-256 fingerprint of a server's host key with the one in their notes, and they match. What has that proved?

- That the server holds the matching private key
- That the connection is post-quantum
- Only that the public key they were shown is the one they expected

Right. A fingerprint is a hash of the *public* key (module 60), and anyone can copy a public key. Possession of the private key is proved separately, when the server signs the exchange during the handshake and the client verifies it with that public key.

</div>

### Signatures after the quantum turn

A future quantum computer would let an attacker forge classical signatures, by computing a private key from its public key. Unlike recorded traffic, a forgery is useless until that machine exists, so the move to post-quantum signatures is slower and more deliberate. On Rocky 10.3 the state is:

In TLS, ML-DSA is allowed and listed first, but a server uses it only if its certificate holds an ML-DSA key [[state:pending]]. SSH has no post-quantum host or user key types in any policy [[state:classical]]. For packages, [module 47](47-trust-signatures-and-keys.md) found every Rocky package signed with RSA only as of 2026-11-06, with an ML-DSA-87 plus Ed448 certificate already published in the key file [[state:pending]].

<!-- ev: module 47 measurement 2026-11-06; captures/be/DEFAULT/opensshserver.config HostKeyAlgorithms | observed and reported | Rocky 10.2 packages, 10.3 policy files, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Signature status changes when Rocky starts signing with a new key or a policy adds host key types. Volatility: medium.

    **Re-check:** `rpm -Kv` on any freshly downloaded Rocky package; look for a line other than `Header V4 RSA/SHA256 Signature`.

## The handshake recipe

[[promise:agreement]] [[promise:authenticity]]

Every secure connection on Rocky is the same five ingredients in the same order. Tap each layer to see what it does and where you can see it.

<div class="layers" data-open="0" data-hint="Click a layer to see its job and one place you can see it." markdown>

<div class="layer" data-label="Fresh randomness" data-tag="getrandom()" markdown>

[[promise:secrecy]]

**Job:** cuts every ephemeral private key, the client and server random values, and the secret inside a KEM. If this fails, everything after it fails, so module 60 starts here. **See it:** `python3 -c 'import os; print(os.urandom(32).hex())'` reads the same generator.

</div>

<div class="layer" data-label="Ephemeral exchange or KEM" data-tag="X25519MLKEM768" markdown>

[[promise:agreement]] [[state:hybrid]]

**Job:** makes one shared secret in public, fresh for this connection only, then the private parts are erased. **See it:** `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config` and `grep ^KexAlgorithms /etc/crypto-policies/back-ends/openssh.config`.

</div>

<div class="layer" data-label="Signature" data-tag="CertificateVerify, host key" markdown>

[[promise:authenticity]] [[state:classical]]

**Job:** the server's long-term private key signs the transcript, including the key shares, so the client knows who made the exchange. **See it:** `grep ^SignatureAlgorithms /etc/crypto-policies/back-ends/opensslcnf.config` and `sudo sshd -T | grep ^hostkeyalgorithms`.

</div>

<div class="layer" data-label="HKDF key schedule" data-tag="SHA-384 in TLS_AES_256_GCM_SHA384" markdown>

[[promise:agreement]]

**Job:** turns the shared secret and a hash of the transcript into separate keys for each direction and each phase. **See it:** the hash at the end of the TLS 1.3 suite name, and Lab 4.

</div>

<div class="layer" data-label="AEAD records" data-tag="AES-256-GCM" markdown>

[[promise:secrecy]] [[promise:integrity]]

**Job:** encrypts and tags every record with the keys HKDF produced. **See it:** `grep ^Ciphersuites /etc/crypto-policies/back-ends/opensslcnf.config` (module 61).

</div>

</div>

The stack reads top to bottom in the order things happen: randomness, then the exchange, then the signature that binds it to an identity, then HKDF, then the cipher. Only the second and third layers use public-key crypto, so only those two change for post-quantum.

### The recipe in one real handshake

This ladder replays one TLS 1.3 handshake between a client and a server on the same Rocky 10.3 machine, both on the DEFAULT policy. Press Next to walk it one message at a time.

<div class="ladder" data-title="Rocky 10.3 DEFAULT, one TLS 1.3 handshake" data-left="Client" data-right="Server" data-observer="Eve sees" data-reveal markdown>

<div class="msg" data-dir="right" data-label="ClientHello + two key shares" data-seen="both key shares, the offered groups and the server name" markdown>
Offers its groups and sends two key shares: `X25519MLKEM768` (1,216 bytes) and plain `X25519` (32 bytes) as a fallback. The whole ClientHello was 1,534 bytes. [[promise:agreement]] [[state:hybrid]]
</div>

<div class="msg" data-dir="left" data-label="ServerHello + one hybrid share" data-seen="the server's hybrid share" markdown>
Picks `X25519MLKEM768` and answers with 1,120 bytes: a 1,088-byte ML-KEM ciphertext plus its own 32-byte X25519 share.
</div>

<div class="msg" data-dir="both" data-label="Both derive the hybrid secret" markdown>
The client decapsulates and runs X25519. The server already knows both secrets. Two secrets, joined.
</div>

<div class="divider" data-label="Handshake keys derived (HKDF)"></div>

<div class="msg" data-dir="left" data-lock data-label="Certificate" data-seen="only ciphertext" markdown>
The server's long-term public key, inside a certificate. Encrypted in TLS 1.3, so Eve does not see it.
</div>

<div class="msg" data-dir="left" data-lock data-label="CertificateVerify: the signature" data-seen="only ciphertext" markdown>
The server signs the transcript so far, key shares included. Our test certificate had a P-256 key, so this is an ECDSA signature. [[promise:authenticity]] [[state:classical]]
</div>

<div class="msg" data-dir="both" data-lock data-label="Finished, each way" data-seen="only ciphertext" markdown>
Each side sends an HMAC over the transcript with a key from HKDF, proving it derived the same keys.
</div>

<div class="divider" data-label="Traffic keys derived (HKDF)"></div>

<div class="msg" data-dir="right" data-lock data-label="Application data" data-seen="only ciphertext and tags" markdown>
`TLS_AES_256_GCM_SHA384`: AES-256-GCM records, as in module 61. [[promise:secrecy]]
</div>

</div>

*In words: the client sends a hybrid and a classical key share, the server answers with one hybrid share, both derive the same secret, and from then on everything is encrypted, including the certificate and the signature that proves who the server is.*

<!-- ev: CAPTURED-FACTS handshakes table; captures/tls/hs.py and handshakes.txt | observed | rockylinux/rockylinux:10.3 container, Python ssl over OpenSSL 3.5.9, localhost, 2026-12-06 -->
!!! evidence "Observed: one hybrid and one classical key share"
    **Seen on:** Rocky 10.3 official container, Python 3.12 `ssl` over OpenSSL 3.5.9, client and server on localhost, P-256 test certificate, client with its default context, 2026-12-06. FIPS row captured with the FIPS policy set, not in FIPS mode.

    | Policy | ClientHello | Key shares sent (bytes) | Server chose | Server share |
    |---|--:|---|---|--:|
    | DEFAULT | 1,534 | `X25519MLKEM768` (1,216) + `X25519` (32) | `X25519MLKEM768` | 1,120 |
    | DEFAULT:NO-PQ | 512 | `X25519` (32) | `X25519` | 32 |
    | FUTURE | 1,405 | `X25519MLKEM768` (1,216) only | `X25519MLKEM768` | 1,120 |
    | FIPS policy | 1,564 | `SecP256r1MLKEM768` (1,249) + `secp256r1` (65) | `SecP256r1MLKEM768` | 1,153 |
    | LEGACY | 1,550 | `X25519MLKEM768` (1,216) + `X25519` (32) | `X25519MLKEM768` | 1,120 |

    The arithmetic checks out: 1,216 = 1,184 + 32 and 1,120 = 1,088 + 32. On the FIPS policy the classical half is P-256 instead: 1,249 = 1,184 + 65 and 1,153 = 1,088 + 65. Every run ended in `TLS_AES_256_GCM_SHA384`.

    **Check it yourself:** [module 64](64-tls-under-the-hood.md) shows the negotiated group with `openssl s_client` on a VM. On OpenSSL 3.5 look for a line starting `Negotiated TLS1.3 group:`.

### HKDF: one secret, many keys

Module 60 introduced **HKDF**. In a handshake its job is to take the shared secret (both secrets, for a hybrid) plus a hash of the transcript, and expand them into separate keys: one for each direction, one set for the handshake, another for the data. Each key comes from the same secret with a different label, and knowing one key tells you nothing about the others.

<!-- ev: m62cap cap1.py (EVP_KDF HKDF-SHA256 via ctypes, compared with RFC 5869 computed in Python hmac) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: change only the label, get an unrelated key"
    **Seen on:** Rocky 10.3 official container, OpenSSL 3.5.9 `libcrypto` HKDF through `ctypes`, 2026-12-06. Input key `secret`, salt `salt`, SHA-256, 32 bytes out. Python's own `hmac` module computed the same bytes by following RFC 5869 by hand.

    ```text
    info=client key  BB:D7:E2:D7:82:0A:87:C0:CB:D0:44:FB:D7:85:81:F3:FA:A9:C8:56:CE:1F:A1:04:67:16:5A:92:A2:02:14:21
    info=server key  04:50:17:FC:43:A9:68:3F:F0:04:BC:81:2B:76:77:B7:97:14:41:79:D0:EB:9C:05:92:65:D7:B9:65:3F:8D:75
    ```

    Same secret, same salt, two labels, two unrelated keys. TLS 1.3 does exactly this, with labels such as `c hs traffic` and `s hs traffic`.

    **Check it yourself:** Lab 4 runs the same derivation with `openssl kdf`.

<div class="quiz" data-title="Lap checkpoint: label the recipe" data-answer="4" markdown>

Match the handshake parts to their jobs: (a) `X25519MLKEM768` key shares, (b) `CertificateVerify`, (c) the SHA-384 in `TLS_AES_256_GCM_SHA384`, (d) AES-256-GCM records. Which labelling is right?

- (a) signature, (b) exchange, (c) cipher, (d) KDF
- (a) exchange, (b) cipher, (c) signature, (d) KDF
- (a) KDF, (b) signature, (c) exchange, (d) cipher
- (a) exchange, (b) signature, (c) KDF, (d) cipher

Right. The key shares agree on a secret, `CertificateVerify` proves who answered, the hash drives HKDF, and AES-GCM protects the data. Only (a) and (b) use public-key crypto, so only they change for post-quantum, and only (a) has changed on Rocky so far.

</div>

## Forward secrecy: record now, steal the key later

[[promise:secrecy]] [[promise:agreement]]

Assume someone records every packet between your users and your server this year. Next year they steal the server's private key, from a backup, a leaked image or a decommissioned disk. Can they decrypt the recording? **Forward secrecy** means the answer is no.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m62-record-now.svg"
</div>
<figcaption markdown>Time flows down. Hatched is ciphertext; faded squares are ephemeral secrets that no longer exist.</figcaption>
</figure>

The figure compares two recordings of the same session. With RSA key transport, the stolen key unwraps the recorded session secret and the whole recording becomes plaintext. With an ephemeral exchange, the secrets were erased right after the handshake, and the stolen key can only sign, so the recording stays ciphertext.

<div class="ladder-pair" markdown>

<div class="ladder" data-title="TLS 1.2, RSA key transport" data-left="Client" data-right="Server" data-observer="Recorder keeps" markdown>

<div class="msg" data-dir="left" data-label="ServerHello + RSA certificate" data-seen="the certificate" markdown>
The server picked a suite such as `AES256-GCM-SHA384` (no ECDHE in the name) and sent its RSA public key.
</div>

<div class="msg" data-dir="right" data-lock data-label="Secret, encrypted to the RSA key" data-seen="the wrapped secret" markdown>
The client picks the session secret and encrypts it with the server's RSA key.
</div>

<div class="divider" data-label="A year later: RSA private key stolen"></div>

<div class="msg" data-dir="both" data-label="Recorder unwraps the old secret" markdown>
The stolen key decrypts the recorded secret, and the secret decrypts every recorded record.
</div>

</div>

<div class="ladder" data-title="TLS 1.3, ephemeral exchange" data-left="Client" data-right="Server" data-observer="Recorder keeps" markdown>

<div class="msg" data-dir="right" data-label="ClientHello + key share" data-seen="the client's share" markdown>
A fresh share, used once.
</div>

<div class="msg" data-dir="left" data-label="ServerHello + key share" data-seen="the server's share" markdown>
Another fresh share, used once.
</div>

<div class="msg" data-dir="left" data-lock data-label="Certificate + CertificateVerify" data-seen="only ciphertext" markdown>
The long-term key only signs.
</div>

<div class="divider" data-label="Keys erased; key stolen a year later"></div>

<div class="msg" data-dir="both" data-label="The key signs; it opens nothing old" markdown>
The secrets that made the traffic keys no longer exist anywhere. The thief can impersonate the server from now on, but cannot read the recording.
</div>

</div>

</div>

*In words: with RSA key transport the long-term key protects the session secret, so stealing it later opens old recordings. With an ephemeral exchange the long-term key only signs, the secrets that made the keys are erased after the handshake, and a stolen key opens nothing that was recorded before.*

TLS 1.3 has no RSA key transport at all; every TLS 1.3 handshake is forward secret. TLS 1.2 still has it, and Rocky 10 DEFAULT turned it off.

<!-- ev: m62cap cap2.sh (python3 ssl get_ciphers kea field per policy); captures/be/*/opensslcnf.config CipherString; captures/pol/DEFAULT.pol and LEGACY.pol key_exchange | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: no TLS RSA key transport on DEFAULT, eight suites on LEGACY"
    **Seen on:** Rocky 10.3 official container, Python 3.12 `ssl` over OpenSSL 3.5.9, policies set with `update-crypto-policies --set`, 2026-12-06. FIPS row captured with the FIPS policy set, not in FIPS mode.

    | Policy | `CipherString` contains | Suites with plain RSA key transport |
    |---|---|--:|
    | LEGACY | `kRSA` | 8 |
    | DEFAULT | `-kRSA` | 0 |
    | FUTURE | `-kRSA` | 0 |
    | FIPS policy | `-kRSA` | 0 |

    The source is one word in the policy file. LEGACY's `key_exchange` line contains `RSA`; DEFAULT's does not. On LEGACY the eight suites include `AES256-GCM-SHA384` and `AES128-GCM-SHA256`: suite names without `ECDHE` or `DHE` at the front.

    DEFAULT still lists six `kx-rsa-psk` suites. Those need a pre-shared key configured by hand on both sides, so a normal web server, mail server or mirror never offers them.

    **Check it yourself:** `python3 -c 'import ssl; print(sum(c["kea"] == "kx-rsa" for c in ssl.create_default_context().get_ciphers()))'` prints `0` on DEFAULT.

!!! version "Rocky 9 vs 10"
    Rocky 9's DEFAULT policy still allowed TLS 1.2 suites with RSA key transport. Rocky 10's DEFAULT does not; only LEGACY brings them back. If you compare a Rocky 9 and a Rocky 10 server with a TLS scanner, the Rocky 9 one may list suites such as `AES256-GCM-SHA384`, and sessions that negotiated one of those are exposed to a later key theft.

Forward secrecy is a promise about the past, not about quantum computers. It protects old recordings from a *stolen key*. It does not protect them from someone who can *break the exchange itself*. A classical X25519 exchange recorded today could be solved by a large quantum computer in the future, without any stolen key. That attack is called **harvest now, decrypt later**, and it is why key exchange went post-quantum first. [Module 67](67-the-quantum-threat-and-pqc.md) covers it; the hybrid groups in this module are Rocky's answer.

<div class="quiz" data-answer="2" markdown>

An attacker recorded a TLS 1.3 session to your Rocky 10.3 server last year, which negotiated `X25519MLKEM768`. Today they steal the server's certificate private key. What can they do?

- Decrypt the recording, because the certificate key protected it
- Impersonate the server from now on, but not decrypt the recording
- Nothing at all, because TLS 1.3 keys cannot be used after they expire

Right. The certificate key only signed. The secrets that made the traffic keys were ephemeral and are gone. Revoke and replace the certificate anyway, because the key can still sign handshakes today.

</div>

## What Rocky allows: exchange and signatures by policy

[[promise:agreement]] [[promise:authenticity]] [[fence:in]]

As with ciphers, you rarely choose these by hand. The crypto policy writes the lists. The table below is read from the back-end files of Rocky 10.3 for each policy.

<!-- ev: captures/be/{LEGACY,DEFAULT,FUTURE,FIPS}/opensslcnf.config and opensshserver.config; m62cap cap2.sh | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
<div class="matrix" data-pick data-title="Exchange and signatures by policy, Rocky 10.3" markdown>

| Algorithm | LEGACY | DEFAULT | FUTURE | FIPS |
|-----------|--------|---------|--------|------|
| X25519MLKEM768 in TLS | Preferred, key share sent | Preferred, key share sent | Preferred, only key share | Allowed, listed second |
| SecP256r1MLKEM768 in TLS | Allowed | Allowed | Allowed | Preferred, key share sent |
| X25519 in TLS | Allowed, fallback key share | Allowed, fallback key share | Off | Off |
| RSA key transport in TLS 1.2 | Allowed, 8 suites | Off | Off | Off |
| mlkem768x25519-sha256 in SSH | Preferred, first | Preferred, first | Preferred, first | Off |
| mlkem768nistp256-sha256 in SSH | Allowed, second | Allowed, second | Allowed, second | Preferred, first |
| ML-DSA signatures in TLS | Allowed, listed first | Allowed, listed first | Allowed, listed first | Allowed, listed first |

<div class="matrix__src" markdown>

- **X25519MLKEM768 in TLS**: first entry of the first tuple of `Groups` in `opensslcnf.config`, marked `*`, for LEGACY and DEFAULT; the only `*` entry in FUTURE; second in FIPS. The FIPS column was captured with the FIPS policy set, not in FIPS mode. Re-check: `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config`
- **SecP256r1MLKEM768 in TLS**: in the first tuple of `Groups` for every policy; first and marked `*` in FIPS. Re-check: `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config`
- **X25519 in TLS**: first entry of the second tuple, marked `*`, in LEGACY and DEFAULT; FUTURE's `Groups` has only the three hybrids; FIPS's second tuple starts with `secp256r1`. Re-check: `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config`
- **RSA key transport in TLS 1.2**: `kRSA` in LEGACY's `CipherString`, `-kRSA` in the others; suite count from Python's `get_ciphers()` key exchange field. Re-check: `grep ^CipherString /etc/crypto-policies/back-ends/opensslcnf.config`
- **mlkem768x25519-sha256 in SSH**: first in `KexAlgorithms` of `opensshserver.config` for LEGACY, DEFAULT and FUTURE; absent from FIPS. Re-check: `grep ^KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config`
- **mlkem768nistp256-sha256 in SSH**: second in LEGACY, DEFAULT and FUTURE; first in FIPS. Re-check: `grep ^KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config`
- **ML-DSA signatures in TLS**: `?mldsa44:?mldsa65:?mldsa87` open the `SignatureAlgorithms` line in all four policies; `DEFAULT:NO-PQ` removes them. Re-check: `grep ^SignatureAlgorithms /etc/crypto-policies/back-ends/opensslcnf.config`

</div>

</div>

Read the table by columns. LEGACY and DEFAULT differ here only in RSA key transport. FUTURE drops every classical exchange, so a peer without ML-KEM cannot connect at all. FIPS swaps the Curve25519-based hybrids for NIST-curve ones and keeps classical NIST-curve exchanges as fallback.

<!-- ev: crypto-policies 20260811 back-ends in the 10.3 image | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    These lists come from `crypto-policies` 20260811 in the Rocky 10.3 image. They change when `crypto-policies` is updated or you switch policy. Volatility: medium, because the post-quantum parts are still moving.

    **Re-check:** `grep -E '^(Groups|SignatureAlgorithms|CipherString)' /etc/crypto-policies/back-ends/opensslcnf.config`

<div class="terminal-sim" data-title="Read your exchange and signature lists" markdown>

<div class="task" data-expect="grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config||grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config||grep Groups /etc/crypto-policies/back-ends/opensslcnf.config" data-hint="grep for the line starting with Groups in the opensslcnf.config back-end file." markdown>

**Step 1.** Print the TLS groups. Find the two entries marked `*`.

```text
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024/*?X25519:?secp256r1:?X448:?secp521r1:?secp384r1:?ffdhe2048:?ffdhe3072:?ffdhe4096:?ffdhe6144:?ffdhe8192
```

</div>

<div class="task" data-expect="grep ^KexAlgorithms /etc/crypto-policies/back-ends/openssh.config||grep '^KexAlgorithms' /etc/crypto-policies/back-ends/openssh.config||grep KexAlgorithms /etc/crypto-policies/back-ends/openssh.config" data-hint="The SSH client's exchange list is the KexAlgorithms line of openssh.config." markdown>

**Step 2.** Print the SSH client's key exchange list.

```text
KexAlgorithms mlkem768x25519-sha256,mlkem768nistp256-sha256,mlkem1024nistp384-sha384,curve25519-sha256,curve25519-sha256@libssh.org,ecdh-sha2-nistp256,ecdh-sha2-nistp384,ecdh-sha2-nistp521,diffie-hellman-group-exchange-sha256,diffie-hellman-group14-sha256,diffie-hellman-group16-sha512,diffie-hellman-group18-sha512
```

</div>

<div class="task" data-expect="grep ^SignatureAlgorithms /etc/crypto-policies/back-ends/opensslcnf.config||grep '^SignatureAlgorithms' /etc/crypto-policies/back-ends/opensslcnf.config||grep SignatureAlgorithms /etc/crypto-policies/back-ends/opensslcnf.config" data-hint="The TLS signature list is the SignatureAlgorithms line of opensslcnf.config." markdown>

**Step 3.** Print the TLS signature schemes.

```text
SignatureAlgorithms = ?mldsa44:?mldsa65:?mldsa87:?ECDSA+SHA256:?ECDSA+SHA384:?ECDSA+SHA512:?ed25519:?ed448:?rsa_pss_pss_sha256:?rsa_pss_pss_sha384:?rsa_pss_pss_sha512:?rsa_pss_rsae_sha256:?rsa_pss_rsae_sha384:?rsa_pss_rsae_sha512:?RSA+SHA256:?RSA+SHA384:?RSA+SHA512:?ECDSA+SHA224:?RSA+SHA224
```

</div>

<div class="task" data-expect="python3 -c 'import ssl; print(sum(c[&quot;kea&quot;] == &quot;kx-rsa&quot; for c in ssl.create_default_context().get_ciphers()))'" data-match="python3 -c .*kx-rsa.*" data-hint="Use Python's ssl module: count the entries of ssl.create_default_context().get_ciphers() whose kea field is kx-rsa." markdown>

**Step 4.** Count the allowed TLS suites that use RSA key transport.

```text
0
```

</div>

</div>

## Sizes and strength

[[promise:agreement]] [[promise:authenticity]]

Post-quantum keys and signatures are much bigger than the elliptic-curve ones they sit next to. Every number below was measured on Rocky 10.3's own library.

<!-- ev: m62cap cap1.py (raw public key, ciphertext and signature lengths) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
<div class="barchart" data-scale="log" data-unit="bytes" data-mark="1460|One TCP segment of payload (typical)" data-title="How big is each piece?" markdown>

| Piece | Bytes | Kind |
|-------|------:|------|
| X25519 public key (key share) | 32 | classic |
| Ed25519 signature | 64 | classic |
| P-256 public key (key share) | 65 | classic |
| ECDSA P-256 signature, typical | 71 | classic |
| RSA-2048 signature | 256 | classic |
| ML-KEM-768 ciphertext | 1,088 | pq |
| ML-KEM-768 encapsulation key | 1,184 | pq |
| X25519MLKEM768 client key share | 1,216 | hybrid |
| ML-DSA-65 public key | 1,952 | pq |
| ML-DSA-65 signature | 3,309 | pq |
| SLH-DSA-SHA2-128s signature | 7,856 | pq |

</div>

*The post-quantum exchange pieces are about 35 times bigger than X25519's, but each still fits in one TCP segment. Post-quantum signatures are bigger again, which is one reason they are arriving more slowly: a certificate chain carries several of them.*

The hybrid made Rocky's default ClientHello three times bigger, 512 to 1,534 bytes in our capture, and it no longer fits in one typical TCP segment. It is still one round trip, and about one extra kilobyte on a connection that then moves megabytes is a cheap insurance policy.

<!-- ev: m62cap cap1.py and cap6.py (EVP_PKEY_get_security_bits for each key type; cap6 adds Ed25519) | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
<div class="barchart" data-scale="linear" data-max="256" data-unit="bits of security" data-mark="112|DEFAULT's minimum (security level 2)" data-overlay="Show a large quantum computer" data-title="Public-key algorithms on one scale" markdown>

| Algorithm | Bits of security | Kind | Large quantum computer |
|-----------|-----------------:|------|------------------------|
| RSA-2048 | 112 | classic | broken |
| RSA-3072 | 128 | classic | broken |
| P-256 (ECDH, ECDSA) | 128 | classic | broken |
| X25519 | 128 | classic | broken |
| Ed25519 | 128 | classic | broken |
| ML-KEM-768 | 192 | pq | |
| ML-DSA-65 | 192 | pq | |
| AES-256 (for comparison) | 256 | symmetric | |

</div>

*Every classical public-key algorithm here sits at or above DEFAULT's 112-bit floor today, and a large quantum computer running Shor's algorithm would break every one of them at any key size. ML-KEM-768 and ML-DSA-65 are in NIST's security category 3, roughly AES-192 strength, and are designed to hold against that computer.*

The public-key bits are the values Rocky's OpenSSL itself reports for each key type. AES-256 is shown at its key length, on the same scale as the symmetric chart in module 61.

## Worked stories

### Recorded in 2025, key stolen in 2026: what leaks?

**Symptom.** A web server's private key turns up in a leaked backup in 2026. The security team asks: is all the traffic we exchanged with that server in 2025 now readable by whoever has the key and a recording?

**Evidence.** Two servers used that key in 2025. One is a Rocky 10 server on DEFAULT. On it, the Python one-liner from the terminal above prints `0` suites with RSA key transport, so every session used an ephemeral exchange: `X25519MLKEM768` with up-to-date clients, classical ECDHE with older ones. The other is an old Rocky 9 host on DEFAULT, where TLS 1.2 suites such as `AES256-GCM-SHA384` were still allowed, and its access logs (if they record the cipher) show a few old clients that negotiated one.

**Reasoning.** On the Rocky 10 server every session used an ephemeral exchange. The leaked key only ever signed, so a recording stays sealed. On the Rocky 9 host, any session that used RSA key transport had its session secret encrypted to that key: those recordings open. Sessions there that used `ECDHE-…` suites are forward secret and stay sealed.

**Fix.** Revoke and replace the certificate on both, because the key can impersonate the servers today. Keep Rocky 10 on DEFAULT, not LEGACY. On anything still on Rocky 9, disable RSA key transport or plan the move. Treat the data in the exposed Rocky 9 sessions as disclosed.

**Check.** On each server, `python3 -c 'import ssl; print(sum(c["kea"] == "kx-rsa" for c in ssl.create_default_context().get_ciphers()))'` prints `0`, and a handshake test from [module 64](64-tls-under-the-hood.md) shows a negotiated group, which only ephemeral exchanges have.

### FUTURE locks out a monitoring agent

**Symptom.** A test server is switched to the FUTURE policy to try out a post-quantum-only setup. Browsers and other Rocky 10.3 clients still connect. A monitoring agent built against a library without ML-KEM now fails every check with a handshake failure.

**Evidence.** We reproduced this on Rocky 10.3 with a server on FUTURE and a client limited to classical groups (`DEFAULT:NO-PQ`, standing in for any library without ML-KEM). The client got `SSLV3_ALERT_HANDSHAKE_FAILURE`; the server logged `NO_SUITABLE_KEY_SHARE` (the full lines are in the evidence box below). On the server, `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config` prints only the three hybrids.

**Reasoning.** FUTURE offers no classical group at all since Rocky 10.2. The agent offers only classical groups. There is no group in common, so the server refuses, and the client only sees a generic alert. The server's message names the real cause.

**Fix.** Put the server back on DEFAULT (`sudo update-crypto-policies --set DEFAULT`, then restart the service), which keeps the hybrid first and a classical fallback. Or update the agent to a library with ML-KEM. FUTURE is for testing what a post-quantum-only world breaks, which is what it just did.

**Check.** The same pair, with the server back on DEFAULT, completed the handshake in our capture: the classical client got `X25519`, and a DEFAULT client still got `X25519MLKEM768`. Both runs are in the evidence box below.

<!-- ev: m62cap cap4.sh, cap5.sh and peer.py (server and client processes on different policies via OPENSSL_CONF) | observed | rockylinux/rockylinux:10.3 container, Python ssl over OpenSSL 3.5.9, localhost, 2026-12-06 -->
!!! evidence "Observed: FUTURE refuses a classical peer; DEFAULT falls back without an error"
    **Seen on:** Rocky 10.3 official container, Python 3.12 `ssl` over OpenSSL 3.5.9, 2026-12-06. One process used the system policy, the other an OpenSSL config that loads the captured `DEFAULT:NO-PQ` back-end file.

    ```text
    == server FUTURE, client DEFAULT:NO-PQ
    client error: SSLError(1, '[SSL: SSLV3_ALERT_HANDSHAKE_FAILURE] ssl/tls alert handshake failure (_ssl.c:999)')
    server error: SSLError(1, '[SSL: NO_SUITABLE_KEY_SHARE] no suitable key share (_ssl.c:999)')
    == server DEFAULT:NO-PQ, client DEFAULT
    client: handshake ok TLSv1.3 TLS_AES_256_GCM_SHA384 group X25519
    == server DEFAULT, client DEFAULT:NO-PQ
    client: handshake ok TLSv1.3 TLS_AES_256_GCM_SHA384 group X25519
    == server DEFAULT, client DEFAULT
    client: handshake ok TLSv1.3 TLS_AES_256_GCM_SHA384 group X25519MLKEM768
    ```

    The two middle cases matter most in daily life. When either side lacks ML-KEM, a DEFAULT peer silently settles on X25519. Nothing fails and nothing warns, so only the negotiated group tells you whether a connection was hybrid.

    **Check it yourself:** [module 68](68-post-quantum-on-rocky.md) checks the negotiated group against real servers.

??? question "Diagnose it: your turn"
    After a hardening sprint, `ssh -v` from one admin's laptop to a Rocky 10.3 server shows `kex: algorithm: curve25519-sha256`, while colleagues get `kex: algorithm: mlkem768x25519-sha256` to the same server. The server's `sudo sshd -T | grep ^kexalgorithms` starts with `mlkem768x25519-sha256`. What is the likely cause, and what is the fix?

    ??? success "Answer"
        The admin's own `~/.ssh/config` (or a file under `/etc/ssh/ssh_config.d/` on the laptop) pins `KexAlgorithms curve25519-sha256`, a common hardening snippet from before ML-KEM existed. The client then never offers the hybrid, and SSH picks the best algorithm both sides offer. Remove the `KexAlgorithms` line so the client follows the system policy, or put `mlkem768x25519-sha256` first in it. Check with `ssh -G HOST | grep ^kexalgorithms` (what the client will offer) and `ssh -v HOST 2>&1 | grep 'kex: algorithm'` (what was used).

## Labs

!!! lab "Lab 1: Agree in public"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM with the `openssl` package (`sudo dnf -y install openssl`)
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the X25519 keygen and derive in both directions were captured from the same `libcrypto` through Python `ctypes`; the `openssl` commands were not run (no `openssl` command in the image)
    - **Promise** [[promise:agreement]]

    **Goal:** Make two X25519 key pairs, exchange only the public halves, and watch both sides compute the same secret.

    1. Make a key pair for Alice and one for Bob:

        ```bash
        mkdir -p ~/lab62 && cd ~/lab62
        openssl genpkey -algorithm X25519 -out alice.key  # (1)!
        openssl genpkey -algorithm X25519 -out bob.key
        ```

        1. The private key file. It never leaves this side.

    2. Extract the public halves. These are the only files that would cross the wire:

        ```bash
        openssl pkey -in alice.key -pubout -out alice.pub
        openssl pkey -in bob.key -pubout -out bob.pub
        openssl pkey -pubin -in alice.pub -noout -text  # (1)!
        ```

        1. Print the public key as text. It shows 32 bytes after `pub:`.

    3. Each side combines its own private key with the other's public key:

        ```bash
        openssl pkeyutl -derive -inkey alice.key -peerkey bob.pub -out a.bin  # (1)!
        openssl pkeyutl -derive -inkey bob.key -peerkey alice.pub -out b.bin
        sha256sum a.bin b.bin
        wc -c a.bin
        ```

        1. Alice's private key plus Bob's public key. Bob's command is the mirror image.

    **Check your work:** step 2 prints a header that names X25519 and 32 bytes of hex after `pub:`. In step 3 both `sha256sum` lines show the same hash, and `wc -c` prints `32 a.bin`. Those are the sizes we captured on Rocky's library.

    ??? success "What just happened?"
        Each side mixed its private value with the other side's public share, exactly as in the paint scene. Only the `.pub` files would ever travel. The 32-byte result was never sent, yet both sides hold it. In a real handshake HKDF would now turn it into keys, and the two `.key` files would be erased.

    **Clean up:** `rm ~/lab62/{alice,bob}.{key,pub} ~/lab62/{a,b}.bin` (keep `~/lab62` for the next labs).

!!! lab "Lab 2: Sign and tamper"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: Ed25519 signing, verification, the tamper failure and the encrypt refusal were captured from the same `libcrypto` through `ctypes`; the `openssl` commands and their exact wording were not run
    - **Promise** [[promise:authenticity]]

    **Goal:** Sign a message with Ed25519, verify it, change one character, and see verification fail. Then try to make the same key encrypt.

    1. Make a key pair and a message:

        ```bash
        cd ~/lab62
        openssl genpkey -algorithm ED25519 -out ed.key
        openssl pkey -in ed.key -pubout -out ed.pub
        printf 'Deploy build 4711 to production\n' > msg.txt
        ```

    2. Sign the message with the private key:

        ```bash
        openssl pkeyutl -sign -rawin -inkey ed.key -in msg.txt -out msg.sig  # (1)!
        wc -c msg.sig
        ```

        1. `-rawin` hands the whole message to Ed25519, which hashes it internally. Ed25519 does not take a pre-made hash.

    3. Verify it with the public key only, then change one character and verify again:

        ```bash
        openssl pkeyutl -verify -rawin -pubin -inkey ed.pub -in msg.txt -sigfile msg.sig
        sed -i 's/4711/4712/' msg.txt
        openssl pkeyutl -verify -rawin -pubin -inkey ed.pub -in msg.txt -sigfile msg.sig
        echo "exit status: $?"
        ```

    4. Ask the same key pair to encrypt:

        ```bash
        openssl pkeyutl -encrypt -pubin -inkey ed.pub -in msg.txt -out msg.enc
        echo "exit status: $?"
        ```

    **Check your work:** step 2 prints `64 msg.sig`. Step 3 prints `Signature Verified Successfully`, then `Signature Verification Failure` and a non-zero exit status. Step 4 fails with a non-zero exit status; among the error lines, look for `operation not supported for this keytype`, the reason Rocky's library gave in our capture. Copy that line into your dossier.

    ??? success "What just happened?"
        The private key made a 64-byte value that depends on every byte of the message. The public key could check it but not make it. One changed character made the check fail. There is no encryption operation for Ed25519 at all, which is the clearest proof that signing is its own job.

    **Clean up:** `rm ~/lab62/{ed.key,ed.pub,msg.txt,msg.sig,msg.enc}`; `msg.enc` may not exist.

!!! lab "Lab 3: The same ideas with SSH tools"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM with `openssh-clients` (installed by default)
    - **Tested on** Rocky 10.3 VM, 2026-12-07: an Ed25519 key and the step 2 `-Y sign` were captured, plus a check with `-Y check-novalidate` instead of the allowed-signers `-Y verify`. Step 1's fingerprint comparison and step 3 were not run; their tokens come from OpenSSH's documented output
    - **Promise** [[promise:authenticity]]

    **Goal:** Make an SSH key pair, see that its fingerprint is just a hash of the public key, and sign and verify a file with `ssh-keygen`.

    1. Make an Ed25519 key pair (no passphrase, lab only), show its fingerprint, and compute the same fingerprint yourself:

        ```bash
        cd ~/lab62
        ssh-keygen -t ed25519 -f ~/lab62/id_ed25519 -N '' -C lab62  # (1)!
        ssh-keygen -lf ~/lab62/id_ed25519.pub
        python3 -c 'import base64,hashlib,sys; b=base64.b64decode(open(sys.argv[1]).read().split()[1]); print("SHA256:"+base64.b64encode(hashlib.sha256(b).digest()).decode().rstrip("="))' ~/lab62/id_ed25519.pub  # (2)!
        ```

        1. `-N ''` sets an empty passphrase. Fine for a throwaway lab key, never for a real one.
        2. The second field of a `.pub` file is the key blob in Base64. Hash it with SHA-256 and print it in Base64 without padding: that is the fingerprint.

    2. Sign a file, and say who may sign files of this kind:

        ```bash
        printf 'release notes v1\n' > notes.txt
        ssh-keygen -Y sign -f ~/lab62/id_ed25519 -n file notes.txt  # (1)!
        printf 'lab62 %s\n' "$(cut -d' ' -f1,2 ~/lab62/id_ed25519.pub)" > allowed_signers
        ```

        1. `-n file` is the namespace. A signature made for `file` cannot be passed off as one made for another purpose, such as `git`.

        On our VM the sign step printed:

        ```text
        Signing file notes.txt
        Write signature to notes.txt.sig
        ```

        (We captured it with a file named `f`; the file name is the only difference.)

    3. Verify, then tamper and verify again:

        ```bash
        ssh-keygen -Y verify -f allowed_signers -I lab62 -n file -s notes.txt.sig < notes.txt
        printf 'release notes v2\n' > notes.txt
        ssh-keygen -Y verify -f allowed_signers -I lab62 -n file -s notes.txt.sig < notes.txt
        echo "exit status: $?"
        ```

    **Check your work:** in step 1, `ssh-keygen -lf` prints a line starting `256 SHA256:` and ending `lab62 (ED25519)`, and the `python3` line prints the same `SHA256:` string. In step 3, the first verify prints a line starting `Good "file" signature for lab62`. (Our `-Y check-novalidate` run, which skips the allowed-signers file, printed `Good "file" signature with ED25519 key SHA256:…` instead.) the second does not, and its exit status is not 0.

    ??? success "What just happened?"
        A fingerprint is a hash of the public key, nothing more, so anyone can compute it and it proves nothing about who holds the private key. The `-Y sign` signature did prove that: only the private key could make it, and the allowed signers file told `ssh-keygen` which public key to trust for the name `lab62`. During an SSH login the same kind of signature is what proves the server holds its host key.

    **Clean up:** `rm ~/lab62/{id_ed25519,id_ed25519.pub,notes.txt,notes.txt.sig,allowed_signers}`

!!! lab "Lab 4: One secret, many keys with HKDF"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the expected bytes were computed by the same `libcrypto` HKDF through `ctypes` and matched an independent Python computation; the `openssl kdf` command itself was not run
    - **Promise** [[promise:agreement]]

    **Goal:** Derive two keys from one secret that differ only in their label, the way TLS 1.3 derives its keys.

    1. Derive a 32-byte key with the label `client key`:

        ```bash
        openssl kdf -keylen 32 -kdfopt digest:SHA256 -kdfopt key:secret \
            -kdfopt salt:salt -kdfopt info:'client key' HKDF  # (1)!
        ```

        1. `key:` is the shared secret, `salt:` a non-secret salt, `info:` the label that names what this key is for.

    2. Change only the label:

        ```bash
        openssl kdf -keylen 32 -kdfopt digest:SHA256 -kdfopt key:secret \
            -kdfopt salt:salt -kdfopt info:'server key' HKDF
        ```

    3. Change it back to `client key` and run step 1 again.

    **Check your work:** step 1 prints 32 bytes as colon-separated uppercase hex starting `BB:D7:E2:D7:82:0A` and ending `A2:02:14:21`. Step 2 starts `04:50:17:FC:43:A9` and ends `65:3F:8D:75`. Step 3 repeats step 1 exactly.

    ??? success "What just happened?"
        HKDF is deterministic: same secret, salt and label give the same key every time, which is how both ends of a handshake arrive at identical keys without sending them. A different label gives an unrelated key, so the client's write key tells an attacker nothing about the server's. In TLS 1.3 the secret is the output of the exchange and the labels include a hash of the transcript.

    **Clean up:** nothing to remove.

!!! lab "Stretch lab: Measure ML-KEM-768 (Rocky 10.1 and later)"

    - **Tier** A: one Rocky 10.1 or later VM, no root needed
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10.1 or later VM (Rocky 10.0's OpenSSL has no ML-KEM)
    - **Tested on** Rocky 10.3 official container, 2026-12-06: key and ciphertext sizes and the encapsulate and decapsulate round trip were captured from the same `libcrypto` through `ctypes`; the `openssl` commands were not run there. On a Rocky 10.3 VM on 2026-12-07, `openssl genpkey -algorithm ML-KEM-768` worked and `openssl pkey -noout -text` printed `ML-KEM-768 Private-Key:`; the DER sizes were not measured there, and the `-encap` and `-decap` options are shown only for you to confirm on your VM
    - **Promise** [[promise:agreement]]

    **Goal:** Make an ML-KEM-768 key, compare its public key with X25519's, and, if your `openssl` supports it, do one encapsulation by hand.

    1. Make one key of each kind and compare the public keys in the standard DER format:

        ```bash
        cd ~/lab62
        openssl genpkey -algorithm ML-KEM-768 -out mlkem.key
        openssl genpkey -algorithm X25519 -out x.key
        openssl pkey -in mlkem.key -pubout -out mlkem.pub
        openssl pkey -in mlkem.key -pubout -outform DER -out mlkem.der
        openssl pkey -in x.key -pubout -outform DER -out x.der
        wc -c mlkem.der x.der
        ```

    2. Ask your `openssl` whether `pkeyutl` has KEM options:

        ```bash
        openssl pkeyutl -help 2>&1 | grep -E 'encap|decap|secret'
        ```

    3. Only if step 2 lists `-encap`, `-decap` and `-secret`, seal a fresh secret into `ct.bin` (sender's side), then open it with the private key:

        ```bash
        openssl pkeyutl -encap -pubin -inkey mlkem.pub -out ct.bin -secret ss1.bin
        openssl pkeyutl -decap -inkey mlkem.key -in ct.bin -secret ss2.bin
        wc -c ct.bin ss1.bin
        cmp ss1.bin ss2.bin && echo same secret
        ```

    **Check your work:** step 1 shows `1206 mlkem.der` and `44 x.der`, the sizes we captured: 1,184 bytes of ML-KEM key plus 22 bytes of format header, against 32 plus 12. If you ran step 3, `ct.bin` is 1,088 bytes, `ss1.bin` is 32, and `cmp` prints `same secret`. If step 2 lists nothing, skip step 3 and note the `openssl version` in your dossier.

    ??? success "What just happened?"
        You made the post-quantum half of Rocky's default key share and measured it: 37 times the size of an X25519 key share. If you ran step 3, you did by hand what a TLS server does when it answers an `X25519MLKEM768` share: seal a fresh secret in the client's padlock.

    **Clean up:** `rm -r ~/lab62` when you are done with this module.

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| "We replaced the certificate, so last year's recordings are safe again" | Replacing a key does nothing for the past. Forward secrecy, or its absence, was decided at each handshake | Check what the old sessions negotiated: ephemeral exchanges are safe, RSA key transport sessions are exposed |
| A script calls `openssl pkeyutl -encrypt` with an Ed25519 or ECDSA key and fails | Those algorithms only sign | Use a KEM or an exchange plus a cipher, or a tool such as `gpg` that does both for you |
| After a switch to FUTURE, older clients fail with a handshake failure and the server logs `no suitable key share` | FUTURE offers only hybrid groups since Rocky 10.2 | Go back to DEFAULT, or update the clients to a library with ML-KEM |
| `FUTURE:NO-PQ` leaves TLS and SSH with no usable key exchange | FUTURE allows only hybrids, and NO-PQ removes them: on 10.3 its `Groups` line is empty and SSH has no `KexAlgorithms` line | Never combine them. Use `DEFAULT:NO-PQ` if you must turn PQ off for a test |
| One user never gets a hybrid SSH exchange | A personal `KexAlgorithms` line pins `curve25519-sha256` | Remove it and let the system policy choose |

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/62-exchange-and-signatures.md`. For each command below, paste the command, its output, today's date and one line saying what it means.

    1. `update-crypto-policies --show`: the policy that chose your exchanges and signatures.
    2. `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config`: the two groups that get a key share (marked `*`), and whether the first contains `MLKEM`.
    3. `grep ^KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config`: the first SSH exchange your server offers.
    4. `sudo ls /etc/ssh/ssh_host_*_key.pub` and `ssh-keygen -lf` on each: your host key types and fingerprints. These are signature keys, all classical.
    5. `python3 -c 'import ssl; print(sum(c["kea"] == "kx-rsa" for c in ssl.create_default_context().get_ciphers()))'`: should be `0`.
    6. One sentence in your own words: which of this machine's public-key jobs is post-quantum today, and which is not.

    **A good entry proves:** you can point at the line that makes your key exchange hybrid, name your host key types, and show that RSA key transport is off.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `update-crypto-policies --show` | Show the active crypto policy |
| `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config` | TLS groups in order; `*` marks the groups that get a key share |
| `grep ^SignatureAlgorithms /etc/crypto-policies/back-ends/opensslcnf.config` | TLS signature schemes in order |
| `grep ^KexAlgorithms /etc/crypto-policies/back-ends/openssh.config` | SSH key exchanges the client offers, in order |
| `openssl genpkey -algorithm X25519 -out K` | Make an X25519 key pair (also `ED25519`, `ML-KEM-768`, `ML-DSA-65` on 10.1+) |
| `openssl pkeyutl -derive -inkey MINE -peerkey THEIRS.pub -out S` | Run a key exchange and write the shared secret |
| `openssl pkeyutl -sign -rawin -inkey ed.key -in F -out F.sig` | Sign a file with Ed25519 |
| `openssl pkeyutl -verify -rawin -pubin -inkey ed.pub -in F -sigfile F.sig` | Verify an Ed25519 signature |
| `openssl kdf -keylen 32 -kdfopt digest:SHA256 -kdfopt key:K -kdfopt salt:S -kdfopt info:L HKDF` | Derive a key with HKDF |
| `ssh-keygen -lf KEY.pub` | Show an SSH key's fingerprint (a hash of the public key) |
| `ssh -v HOST`, then read the `kex: algorithm:` line | The SSH key exchange a real connection used |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

What are the three public-key jobs?

Key exchange (both sides contribute to one secret), KEM (one side seals a fresh secret with the other's encapsulation key), and signature (prove who made something).

</div>

<div class="card" markdown>

Does a TLS 1.3 certificate key encrypt the traffic?

No. It signs the handshake transcript in `CertificateVerify`. An ephemeral exchange makes the traffic keys.

</div>

<div class="card" markdown>

What is forward secrecy?

Stealing a long-term key later does not decrypt sessions recorded earlier, because the secrets that made the traffic keys were ephemeral and erased.

</div>

<div class="card" markdown>

In a TLS 1.3 handshake using ML-KEM, which side sends the encapsulation key?

The client, in its key share. The server answers with a ciphertext.

</div>

<div class="card" markdown>

Which Rocky 10 policy still allows TLS RSA key transport?

Only LEGACY (8 suites on 10.3). DEFAULT, FUTURE and FIPS have `-kRSA`.

</div>

<div class="card" markdown>

Which public-key job on Rocky 10.3 is post-quantum by default, and which is not?

Key exchange is hybrid by default (since 10.1). Signatures are still classical in practice: ML-DSA is allowed in TLS, but certificates, SSH keys and packages use RSA, ECDSA or Ed25519.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - A key pair splits a job in two: the public half goes anywhere, the private half never moves. Exchange, KEM and signature are three different jobs built on that idea.
    - Diffie-Hellman agrees on a secret in public but proves nothing about identity; a signature over the exchange stops a person in the middle. A KEM seals a fresh secret in the recipient's open padlock. Rocky's default `X25519MLKEM768` runs X25519 and ML-KEM-768 together, so an attacker must break both.
    - A signature proves who made something and that it did not change. Ed25519, ECDSA and ML-DSA only sign; RSA signs with PSS and encrypts with OAEP. Signing is not encrypting.
    - Every handshake is one recipe: fresh randomness, an ephemeral exchange, a signature over the transcript, HKDF, AEAD. Only the exchange and the signature change for post-quantum.
    - Forward secrecy: a key stolen later opens nothing recorded earlier, because the long-term key only signed. Rocky 10 DEFAULT has no TLS RSA key transport; only LEGACY brings it back.
    - Post-quantum pieces are big: 1,216 bytes for the default client share, 3,309 bytes for an ML-DSA-65 signature. Exchange went first because of harvest now, decrypt later; signatures are still in progress.

!!! unknown "What nobody outside the project can tell you"
    - Whether anyone recorded your past traffic. Nobody can tell you, and you will probably never know. Forward secrecy is the answer that does not depend on knowing: sessions that used an ephemeral exchange stay sealed even if your keys leak. Sessions that used TLS RSA key transport (Rocky 9 DEFAULT with old clients, or any Rocky 10 host on LEGACY) do not.
    - When Rocky will sign its packages with ML-DSA, or ship post-quantum SSH host keys. Not public.
    - Not tested by us: every `openssl` and `ssh-keygen` command on this page (the container image used for verification has neither command), and anything in a VM booted with `fips=1`. The key operations, sizes, policy files and handshakes were captured; the tool runs were not.

## Go deeper

- [[man:openssl-genpkey(1)]] [[man:openssl-pkeyutl(1)]] [[man:openssl-kdf(1)]] [[man:ssh-keygen(1)]] [[man:crypto-policies(7)]] [[man:update-crypto-policies(8)]]
- [NIST FIPS 203, ML-KEM](https://csrc.nist.gov/pubs/fips/203/final): the post-quantum KEM in Rocky's default groups, with its key and ciphertext sizes.
- [NIST FIPS 204, ML-DSA](https://csrc.nist.gov/pubs/fips/204/final): the post-quantum signature algorithm in Rocky's TLS signature lists.
- [RFC 8446, TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446): the handshake, the key schedule built on HKDF, and why RSA key transport is gone.
- [RFC 7748, X25519](https://www.rfc-editor.org/rfc/rfc7748) and [RFC 8032, Ed25519](https://www.rfc-editor.org/rfc/rfc8032): the classical exchange and signature Rocky uses most.
- [draft-ietf-tls-ecdhe-mlkem](https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/): the IETF specification of `X25519MLKEM768` and the NIST-curve hybrid groups.
- [OpenSSL 3.5 `openssl-pkeyutl` manual](https://docs.openssl.org/3.5/man1/openssl-pkeyutl/): derive, sign, verify, and the KEM options on your version.
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy sources that write every list in this module.
- Related modules: [33 · TLS, Certificates and Crypto Policies](33-tls-and-crypto-policies.md#the-tls-handshake-in-plain-english) for the handshake in operator terms, [17 · Security Hardening](17-security-hardening.md#keys-instead-of-passwords) for SSH keys in practice, [47 · Trust I](47-trust-signatures-and-keys.md) for package signatures.

**Next:** [63 · Rocky's crypto stack](63-rockys-crypto-stack.md)
