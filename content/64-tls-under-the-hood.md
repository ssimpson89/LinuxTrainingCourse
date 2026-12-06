---
title: "TLS under the hood: handshake, key schedule and the certificate world in 2026"
description: Read a TLS handshake line by line on Rocky 10. See which key shares Rocky sends and why, what a HelloRetryRequest costs, what an observer can still read, how resumption and 0-RTT work, and how certificates changed in 2026, with real Rocky 10.3 captures.
---

# 64 · TLS under the hood: handshake, key schedule and the certificate world in 2026

<ul class="module-meta">
  <li>⏱ ~3 hours</li>
  <li>5 labs + 2 optional</li>
  <li>Builds on: 62 · Strangers agree on a secret, 63 · Rocky's crypto stack, 33 · TLS, Certificates and Crypto Policies</li>
  <li>Environment: Tier A</li>
  <li>Verified: Rocky 10.3 policy files and TLS handshakes, 2026-12-06</li>
</ul>

`openssl s_client` says `Verify return code: 0 (ok)`. Two minutes later curl refuses the same server: "no alternative certificate subject name matches target hostname". Both tools are right. They answered different questions, and only one of them checked the name.

This module takes one TLS connection apart on Rocky 10. You will see every message, the key shares Rocky sends since 10.1, what an observer on the wire can still read, and what changed for certificates in 2026. By the end, every line of handshake output maps to one tool keeping one promise.

<div class="series-strip crypto-strip" data-here="3 4 5 6" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Cipher, Exchange, Sign and Trust (boxes 3 to 6 of 6). TLS is where all four meet in one conversation. Before: Rocky's crypto stack (module 63). After: SSH under the hood (module 65).*

Three quick questions from modules 60 to 62 first. Each one comes back in this module.

<div class="quiz" data-title="Warm-up from 61" data-answer="2" markdown>

The suite `TLS_AES_256_GCM_SHA384` uses GCM. What does GCM give each record besides secrecy?

- Compression, so records are smaller
- A tag that makes any change to the record detectable (AEAD)
- The key exchange, so no separate key share is needed

Right. GCM is an AEAD mode: one operation encrypts and adds a tag. A record whose tag does not check is thrown away.

</div>

<div class="quiz" data-title="Warm-up from 62" data-answer="1" markdown>

Which job does `X25519MLKEM768` do in a handshake?

- Agreement: both sides end up with the same fresh secret
- Authenticity: it proves the server's identity
- Integrity: it hashes the transcript

Right. It is a hybrid key exchange: X25519 and ML-KEM-768 side by side. Proving identity is the certificate's signature, a different job.

</div>

<div class="quiz" data-title="Warm-up from 62" data-answer="3" markdown>

A thief steals a TLS 1.3 server's private key a year after recording its traffic. What can the thief do?

- Decrypt the whole recording
- Decrypt only the handshake, not the data
- Impersonate the server from now on, but not read the recording

Right. That is forward secrecy. The private key only signs; the traffic keys came from fresh shares that were thrown away.

</div>

!!! abstract "What you'll learn"
    - Read `openssl s_client`, `curl -v` and a small Python probe, and say which promise each line is about.
    - Draw the TLS 1.2 and TLS 1.3 handshakes, count their round trips, and say what an observer can read in each.
    - Read Rocky's `Groups` line and predict which key shares a client sends, and when a server forces a HelloRetryRequest.
    - Explain the key schedule, session tickets and 0-RTT, and why 0-RTT data can be replayed.
    - Check a certificate the way a client does (chain, name, dates, purpose) and name the error each failure gives.
    - Say what changed for public certificates in 2026: shorter lifetimes, CRLs over OCSP, no more client-auth in public certificates, and what a post-quantum certificate chain would cost.
    - Say what each Rocky 10 release, 10.0 to 10.3, changed for TLS.

## The big picture

### TLS in one sentence

> **TLS is a short conversation where both sides agree on a fresh key that nobody else can learn, and the server proves who it is with a certificate that a CA you trust vouched for; every line of handshake output is one tool keeping one promise.**

**A short conversation** means a handshake: a few messages, then encrypted data. **A fresh key** comes from a key exchange, and since Rocky 10.1 that exchange is a post-quantum hybrid by default. **Proves who it is** is a signature made with the certificate's private key. **A CA you trust** is a certificate authority whose root sits in your trust store (module 63). **One tool, one promise** is the habit from module 62: for each line, ask which job it does.

Click a layer to see which tool keeps which promise in one TLS 1.3 connection on Rocky 10.3.

<div class="layers" data-open="1" data-hint="Click a layer to see the tool, the promise and the module that explains it." markdown>

<div class="layer" data-label="Random numbers" data-tag="getrandom()" markdown>

[[promise:secrecy]]

**Job:** makes the client and server randoms, the private halves of every key share and every nonce. A weak generator breaks everything above it. Module 60 covers it.

</div>

<div class="layer" data-label="Key exchange" data-tag="X25519MLKEM768" markdown>

[[promise:agreement]] [[state:hybrid]]

**Job:** gives both sides the same fresh secret. Rocky 10.3's DEFAULT client sends a hybrid key share and a classical one; servers pick the hybrid when they know it. Module 62 covers the maths; this module covers the messages.

</div>

<div class="layer" data-label="Signature" data-tag="CertificateVerify" markdown>

[[promise:authenticity]] [[state:classical]]

**Job:** the server signs the conversation so far with its certificate's private key. Almost every certificate in use is still RSA or ECDSA. ML-DSA is allowed by the policy, but public CAs do not issue it yet.

</div>

<div class="layer" data-label="Key schedule" data-tag="HKDF" markdown>

[[promise:integrity]]

**Job:** turns the shared secret and a hash of every message into separate keys for each direction and phase. The `Finished` messages are MACs over the whole transcript, so any tampering shows. Module 60 introduced HKDF.

</div>

<div class="layer" data-label="Records" data-tag="AES-256-GCM" markdown>

[[promise:secrecy]] [[promise:integrity]]

**Job:** encrypts and tags every record after the hello messages. Module 61 covers AEAD.

</div>

<div class="layer" data-label="Trust" data-tag="certificate chain" markdown>

[[promise:authenticity]]

**Job:** the client builds a chain from the server's certificate to a root in its trust store and checks name, dates and purpose. Module 63 covers the trust store; this module covers the checks.

</div>

</div>

The stack reads from the bottom of the conversation upward: randomness feeds the key exchange, the signature binds that exchange to a name, HKDF turns it into keys, the records use them, and the trust layer decides whether the name was worth believing. Only the exchange and the signature use public-key maths, so only those two change for post-quantum.

### The few things that solve most problems

Almost every TLS question is answered by five lines of `openssl s_client` output. This table maps each line to its tool, its promise and the check from module 33's five checks.

| Look for this in `s_client` output | Tool | Promise | Module 33 check |
|---|---|---|---|
| `Negotiated TLS1.3 group:` or `Peer Temp Key:` | Key exchange or KEM | [[promise:agreement]] | Policy |
| `Cipher is` | AEAD suite | [[promise:secrecy]] [[promise:integrity]] | Policy |
| `Peer signature type:` | Signature | [[promise:authenticity]] | Key |
| the `s:` and `i:` chain lines, and `Verify return code` | Chain building | [[promise:authenticity]] | Chain, Dates |
| nothing at all unless you add `-verify_hostname NAME` | SAN match | [[promise:authenticity]] | Name |

The flow for picking one: if the handshake fails, look at the group and suite lines (policy). If it completes but a client refuses it, look at the verify code (chain and dates). If `s_client` is happy and curl is not, it is the name: `s_client` never checked it.

### Words you'll see

| Term | Plain meaning |
|---|---|
| **ClientHello** | The client's first message: versions, suites, groups, key shares, the server name |
| **ServerHello** | The server's answer: the chosen suite and group, and its own key share |
| **key_share** | The extension that carries a public key share for one group |
| **supported_groups** | The list of groups the client accepts, longer than the key shares it sends |
| **HelloRetryRequest (HRR)** | "Send me a share for this other group": costs one extra round trip |
| **EncryptedExtensions** | The server's first encrypted message in TLS 1.3 (ALPN and similar) |
| **Certificate** | The message that carries the server's certificate chain |
| **CertificateVerify** | The server's signature over the transcript so far |
| **Finished** | A MAC over the whole transcript, one from each side |
| **Transcript hash** | A running hash of every handshake message, fed into the key schedule |
| **Key schedule** | The HKDF ladder that turns secrets into keys |
| **PSK** | Pre-shared key; in TLS 1.3 usually from a session ticket |
| **Session ticket** | A sealed blob the server gives the client so the next handshake can skip the certificate |
| **0-RTT** | Early data sent with the first message of a resumed connection; replayable |
| **SNI** | Server Name Indication: the host name, sent in clear in the ClientHello |
| **ALPN** | Which application protocol to speak inside TLS, such as `h2` |
| **ECH** | Encrypted Client Hello, which hides the SNI; not in Rocky 10's OpenSSL |
| **SAN** | Subject Alternative Name: the names a certificate is valid for |
| **Intermediate** | A CA certificate between your leaf and the root; the server must send it |
| **CRL** | Certificate Revocation List: a signed list of revoked serial numbers |
| **OCSP** | Online status check for one certificate; optional for public CAs since 2024 |
| **Stapling** | The server attaches a fresh OCSP answer to the handshake |
| **CT** | Certificate Transparency: public logs of every publicly trusted certificate |
| **ACME** | The protocol that automates certificate issuance and renewal |
| **EKU** | Extended Key Usage: what a certificate may be used for, such as server or client auth |
| **mTLS** | Mutual TLS: the client also presents a certificate |

## The core skill: read a handshake line by line

[[promise:agreement]] [[promise:authenticity]]

Module 63 taught the funnel: supported, allowed, used. For TLS the last level is the one that matters, because it is the only one that shows what happened.

<div class="funnel" data-focus="3" role="group" aria-label="TLS: supported, allowed, used" markdown>

1. **Supported:** what this OpenSSL can do. `openssl list -kem-algorithms`
2. **Allowed:** what the policy permits. `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config`
3. **Used:** what this connection negotiated. `openssl s_client -connect HOST:PORT -servername HOST </dev/null 2>/dev/null | grep -E 'Negotiated|Temp Key|Cipher is|Peer signature|Verify return'`

</div>

*Each level can only narrow the one above it. The last command prints the five lines from the table above. We took those line names from OpenSSL 3.5's source and module 33; we did not capture them, because the Rocky 10.3 image we tested has no `openssl` command.*

Two tools on every Rocky 10 box show the same answers, and we did capture both: `curl -v`, and Python, which `dnf` itself depends on. curl prints one summary line that holds three of the five answers.

```console
$ curl -v --cacert ca.crt https://web.lab.example:4433/ 2>&1 | grep -E 'SSL connection|subjectAltName|issuer'
* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ecPublicKey
*  subjectAltName: host "web.lab.example" matched cert's "web.lab.example"
*  issuer: CN=Lab Issuing CA
```

Read the first line left to right: protocol, suite (the AEAD and the hash), group (the key exchange) and the server's key type (`id-ecPublicKey` is an elliptic-curve key, so the signature is ECDSA). The second line is the name check that `s_client` skips. Captured on Rocky 10.3 with curl 8.12.1, against a lab server with a P-256 certificate, 2026-12-06.

### A probe that shows the key shares

curl shows the result, not the offer. To see what Rocky's client offers, the sizes, and any retry, save this probe. It uses only Python's standard `ssl` module, which uses Rocky's OpenSSL and therefore the crypto policy.

```python title="hello-peek.py"
import socket, ssl, struct, sys
NAMES = {0x11ec: 'X25519MLKEM768', 0x11eb: 'SecP256r1MLKEM768', 0x11ed: 'SecP384r1MLKEM1024',
         0x001d: 'X25519', 0x0017: 'secp256r1', 0x0018: 'secp384r1', 0x0019: 'secp521r1', 0x001e: 'X448'}
HRR = bytes.fromhex('cf21ad74e59a6111be1d8c021e65b891c2a211167abb8c5e079e09e2c8a8339c')  # (1)!
host, port = sys.argv[1], int(sys.argv[2])
cafile = sys.argv[3] if len(sys.argv) > 3 else None

def key_share(msg, client):
    p = 38 + 1 + msg[38]
    if client:
        p += 2 + struct.unpack('>H', msg[p:p + 2])[0]
        p += 1 + msg[p]
    else:
        p += 3
    end = p + 2 + struct.unpack('>H', msg[p:p + 2])[0]
    p += 2
    while p < end:
        kind, size = struct.unpack('>HH', msg[p:p + 4])
        if kind == 51:  # (2)!
            return msg[p + 4:p + 4 + size]
        p += 4 + size
    return b''

def show(conn, direction, version, ctype, mtype, data):
    if ctype != ssl._TLSContentType.HANDSHAKE:
        return
    msg = bytes(data)
    if direction == 'write' and msg[0] == 1:
        ks, q, shares = key_share(msg, True), 2, []
        while q < len(ks):
            g, n = struct.unpack('>HH', ks[q:q + 4])
            shares.append('%s (%d)' % (NAMES.get(g, hex(g)), n))
            q += 4 + n
        print('ClientHello        %5d bytes, key shares: %s' % (len(msg), ', '.join(shares)))
    elif direction == 'read' and msg[0] == 2:
        ks = key_share(msg, False)
        if not ks:
            print('ServerHello        %5d bytes, no key share (TLS 1.2)' % len(msg))
            return
        g = NAMES.get(struct.unpack('>H', ks[:2])[0], ks[:2].hex())
        if msg[6:38] == HRR:
            print('HelloRetryRequest  %5d bytes, server asks for %s' % (len(msg), g))
        else:
            print('ServerHello        %5d bytes, chose %s, share %d bytes' % (len(msg), g, len(ks) - 4))
    elif direction == 'read' and msg[0] in (11, 15):
        print('%-18s %5d bytes' % ('Certificate' if msg[0] == 11 else 'CertificateVerify', len(msg)))

ctx = ssl.create_default_context(cafile=cafile)  # (3)!
ctx._msg_callback = show  # (4)!
with ctx.wrap_socket(socket.create_connection((host, port), timeout=10), server_hostname=host) as tls:
    print('Result: %s, %s' % (tls.version(), tls.cipher()[0]))
```

1. A HelloRetryRequest is a ServerHello with this fixed "random" value. That is how TLS 1.3 tells the two apart.
2. Extension 51 is `key_share`.
3. The default context checks the chain and the host name, and follows the crypto policy like any other OpenSSL program.
4. A debugging hook in Python's `ssl` module. It is private and may change, which is fine for a lab probe.

Run against a lab server on the same Rocky 10.3 box, it printed this:

```console
$ python3 hello-peek.py web.lab.example 4433 ca.crt
ClientHello         1540 bytes, key shares: X25519MLKEM768 (1216), X25519 (32)
ServerHello         1210 bytes, chose X25519MLKEM768, share 1120 bytes
Certificate          848 bytes
CertificateVerify     79 bytes
Result: TLSv1.3, TLS_AES_256_GCM_SHA384
```

Module 62's capture had a 1,534-byte ClientHello. This one is 1,540 bytes because `web.lab.example` is six characters longer than `localhost`: the server name travels inside the hello. Your Certificate and CertificateVerify sizes depend on your certificate's key type.

### Practice: which line answers it?

**Case A.** A colleague asks whether connections to the internal API are post-quantum protected. You have `curl` output only.

??? success "Answer"
    The third field of `* SSL connection using` names the group. `X25519MLKEM768` (or another `MLKEM` name) means the key exchange was hybrid. `x25519` or `secp256r1` means classical. The certificate's signature is a separate question, and it is still classical almost everywhere.

**Case B.** `s_client` prints `Verify return code: 0 (ok)` against `api.lab.example`, but curl says the name does not match.

??? success "Answer"
    `s_client` checked the chain and dates, not the name, because you did not pass `-verify_hostname api.lab.example`. curl always checks. Read the names with `openssl x509 -noout -ext subjectAltName` and reissue the certificate with the missing name.

**Case C.** The probe prints a `HelloRetryRequest` line, then a second, smaller ClientHello.

??? success "Answer"
    The server wanted a group the client listed but sent no key share for, so it asked again. The connection works, but costs a round trip. The section on key shares below shows which servers cause it.

## Two handshakes side by side: TLS 1.2 and TLS 1.3

[[promise:agreement]] [[promise:authenticity]] [[promise:secrecy]]

Rocky's DEFAULT policy still allows TLS 1.2, so you will meet both. We ran the same lab server twice on Rocky 10.3, once with the client capped at TLS 1.2, and recorded every byte through a relay in the middle: the observer's seat. Press Next on each ladder to walk it.

<div class="ladder-pair" markdown>

<div class="ladder" data-title="TLS 1.2: two round trips" data-left="Client" data-right="Server" data-observer="Eve sees" data-reveal markdown>

<div class="msg" data-dir="right" data-label="ClientHello" data-seen="the server name and the offered suites" markdown>
194 bytes. No key share: TLS 1.2 waits for the server to pick a group.
</div>

<div class="msg" data-dir="left" data-label="ServerHello, Certificate" data-seen="the whole certificate chain" markdown>
65 + 843 bytes. The chain travels in clear text. [[promise:authenticity]]
</div>

<div class="msg" data-dir="left" data-label="ServerKeyExchange, ServerHelloDone" data-seen="the server's share and its signature" markdown>
115 bytes: a signed X25519 share. TLS 1.2 cannot use the hybrid groups. [[state:classical]]
</div>

<div class="msg" data-dir="right" data-label="ClientKeyExchange, Finished" data-seen="the client's share, then ciphertext" markdown>
The client's share in clear, then its first encrypted message.
</div>

<div class="msg" data-dir="left" data-label="NewSessionTicket, Finished" data-seen="a sealed ticket, then ciphertext" markdown>
Only now has the server proved it holds the keys.
</div>

<div class="divider" data-label="Two round trips before data"></div>

<div class="msg" data-dir="right" data-lock data-label="Application data" data-seen="only ciphertext" markdown>
`ECDHE-ECDSA-AES256-GCM-SHA384`. [[promise:secrecy]]
</div>

</div>

<div class="ladder" data-title="TLS 1.3: one round trip" data-left="Client" data-right="Server" data-observer="Eve sees" data-reveal markdown>

<div class="msg" data-dir="right" data-label="ClientHello + two key shares" data-seen="the key shares and the server name" markdown>
1,540 bytes, a hybrid share and a classical one. [[promise:agreement]] [[state:hybrid]]
</div>

<div class="msg" data-dir="left" data-label="ServerHello + one hybrid share" data-seen="the server's share" markdown>
1,210 bytes. Both sides can now derive handshake keys.
</div>

<div class="divider" data-label="Handshake keys derived (HKDF)"></div>

<div class="msg" data-dir="left" data-lock data-label="EncryptedExtensions, Certificate" data-seen="only ciphertext" markdown>
The certificate is encrypted. [[promise:authenticity]]
</div>

<div class="msg" data-dir="left" data-lock data-label="CertificateVerify, Finished" data-seen="only ciphertext" markdown>
The signature over the transcript, then the server's MAC.
</div>

<div class="msg" data-dir="right" data-lock data-label="Finished, then application data" data-seen="only ciphertext" markdown>
The client can send data right after its Finished.
</div>

<div class="divider" data-label="One round trip before data"></div>

<div class="msg" data-dir="left" data-lock data-label="Two NewSessionTickets" data-seen="only ciphertext" markdown>
Tickets for next time, sent after the handshake.
</div>

</div>

</div>

*In words: TLS 1.2 needs two round trips and shows the certificate to anyone on the path. TLS 1.3 sends key shares in the first message, so it finishes in one round trip and encrypts everything after the ServerHello, the certificate included. In both, the server name travels in clear.*

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m64-what-eve-sees.svg"
</div>
<figcaption markdown>What the relay in the middle could read. Hatched means sealed.</figcaption>
</figure>

The grid sums up the capture: the server name and the key shares are readable in both versions, the certificate is readable only in TLS 1.2, and your data is sealed in both.

<!-- ev: m64cap cap.py relay test (tls13 and tls12 runs: record types per direction, byte search for the host name, the leaf certificate DER and the issuer name) | observed | rockylinux/rockylinux:10.3 container, Python 3.12 ssl over OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: TLS 1.2 shows the certificate on the wire, TLS 1.3 does not"
    **Seen on:** Rocky 10.3 official container, x86_64, Python 3.12 `ssl` over OpenSSL 3.5.9, DEFAULT policy, a lab chain (root, intermediate, P-256 leaf for `web.lab.example`), 2026-12-06.

    A relay between client and server searched the raw bytes. With TLS 1.2, the leaf certificate's exact DER bytes and the text `Lab Issuing CA` appeared in the server's stream. With TLS 1.3, neither did. The name `web.lab.example` appeared in the client's stream in both cases: that is the SNI. On the wire, TLS 1.3's encrypted handshake looked like ordinary data records (record type 23, sizes 23, 865, 96 and 69 bytes), after one 1-byte ChangeCipherSpec record kept for middlebox compatibility.

    **Check it yourself:** Optional Lab 6 decrypts your own capture with a key log.

??? question "What TLS 1.3 removed, and why"
    TLS 1.3 deleted every option that had caused a real attack or blocked forward secrecy:

    - **RSA key transport and static Diffie-Hellman.** Every TLS 1.3 key exchange is ephemeral, so forward secrecy is always on.
    - **Every non-AEAD cipher:** CBC with a separate MAC, RC4, 3DES. Only AEAD suites are left.
    - **Compression and renegotiation**, both sources of attacks.
    - **SHA-1 in handshake signatures.** The old codepoints survive only for signatures inside certificates, and Rocky's policy rejects SHA-1 there anyway.
    - **Custom Diffie-Hellman groups.** Only named groups remain.

    On Rocky, TLS 1.2 is still allowed by DEFAULT, but the policy already strips its worst parts: no RSA key exchange (`-kRSA` in the `CipherString`), no CBC in FUTURE and FIPS. We counted 31 TLS 1.2 suites enabled under DEFAULT on 10.3; none uses plain RSA key exchange.

!!! version "TLS 1.3 got a new RFC in 2026"
    The IETF republished TLS 1.3 as RFC 9846 in July 2026. It replaces RFC 8446, keeps the version number and the wire protocol, and formally obsoletes the TLS 1.2 document, RFC 5246. Nothing changes on the wire or on Rocky. Section numbers differ between the two RFCs, so check a citation against RFC 9846 before you quote it. TLS 1.2 is still deployed and still allowed by Rocky's DEFAULT policy.

### What the suite name tells you, and what it hides

[[promise:secrecy]] [[promise:integrity]]

A TLS 1.2 suite name packs four choices. A TLS 1.3 name holds only two, because the key exchange and the signature are negotiated separately.

<div class="decode" role="group" aria-label="ECDHE-ECDSA-AES256-GCM-SHA384 decoded">
<span data-slot="kex" data-note="ephemeral elliptic-curve exchange">ECDHE</span>-<span data-slot="sig" data-note="certificate key type">ECDSA</span>-<span data-slot="cipher" data-note="AES, 256-bit key">AES256</span>-<span data-slot="mode" data-note="GCM: AEAD">GCM</span>-<span data-slot="hash" data-note="hash for the handshake PRF">SHA384</span>
</div>

*Read as: TLS 1.2 with an ephemeral elliptic-curve exchange, an ECDSA certificate, AES-256-GCM records and SHA-384 in the handshake. This is the suite our TLS 1.2 capture used.*

<div class="decode" role="group" aria-label="TLS_AES_256_GCM_SHA384 decoded">
<span data-slot="proto">TLS</span>_<span data-slot="cipher" data-note="AES, 256-bit key">AES_256</span>_<span data-slot="mode" data-note="GCM: AEAD, cipher and tag in one">GCM</span>_<span data-slot="hash" data-note="hash for HKDF and the transcript">SHA384</span>
</div>

*Read as: a TLS 1.3 suite using AES-256 in GCM mode with SHA-384 for the key schedule. Key exchange and signature are not in the name. Look for them in the group and signature lines.*

TLS 1.3 defines five suites. Rocky's policies enable at most four: none enables `TLS_AES_128_CCM_8_SHA256`, which has a short tag. This matrix reads the TLS settings straight from each policy's OpenSSL back-end on Rocky 10.3. Tap a row name to see its source line.

<div class="matrix" data-pick data-title="TLS settings by policy, Rocky 10.3" markdown>

| Setting | LEGACY | DEFAULT | FUTURE | FIPS |
|---------|--------|---------|--------|------|
| `TLSv1.2` | Allowed, lowest version | Allowed, lowest version | Off, TLS 1.3 only | Allowed, lowest version |
| `kRSA` | Allowed, TLS 1.2 only | Off | Off | Off |
| `TLS_CHACHA20_POLY1305_SHA256` | Allowed, second suite | Allowed, second suite | Allowed, second suite | Off |
| `TLS_AES_128_GCM_SHA256` | Allowed, third suite | Allowed, third suite | Off | Allowed, second suite |
| `mldsa65` | Allowed, second signature | Allowed, second signature | Allowed, second signature | Allowed, second signature |
| `X25519` | Allowed, fallback key share | Allowed, fallback key share | Off | Off |

<div class="matrix__src" markdown>

- **TLSv1.2**: the `TLS.MinProtocol` line of `opensslcnf.config` is `TLSv1.2` in LEGACY, DEFAULT and FIPS, `TLSv1.3` in FUTURE. Re-check: `grep MinProtocol /etc/crypto-policies/back-ends/opensslcnf.config`
- **kRSA**: the `CipherString` line has `kRSA` in LEGACY and `-kRSA` in the others. Re-check: `grep ^CipherString /etc/crypto-policies/back-ends/opensslcnf.config`
- **TLS_CHACHA20_POLY1305_SHA256**: the `Ciphersuites` line; FIPS lists only the AES suites. Re-check: `grep ^Ciphersuites /etc/crypto-policies/back-ends/opensslcnf.config`
- **TLS_AES_128_GCM_SHA256**: the same `Ciphersuites` line; FUTURE lists only `TLS_AES_256_GCM_SHA384` and `TLS_CHACHA20_POLY1305_SHA256`.
- **mldsa65**: the `SignatureAlgorithms` line starts `?mldsa44:?mldsa65:?mldsa87` in all four. Re-check: `grep -o 'mldsa[0-9]*' /etc/crypto-policies/back-ends/opensslcnf.config`
- **X25519**: the second half of the `Groups` line. FUTURE has no second half, and FIPS starts it with `secp256r1`. Re-check: `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config`

</div>

</div>

Read the matrix by columns. DEFAULT keeps TLS 1.2 but without RSA key exchange. FUTURE is TLS 1.3 only, with two suites (AES-256-GCM and ChaCha20-Poly1305) and hybrid groups only. FIPS drops ChaCha20 and X25519. All four already accept ML-DSA signatures, if a server ever presents one. The FIPS column was captured with the FIPS policy set, not in FIPS mode.

<!-- ev: back-end files for LEGACY, DEFAULT, FUTURE, FIPS captured with update-crypto-policies --set (captures/be/*/opensslcnf.config), plus ssl.create_default_context().get_ciphers() under DEFAULT | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    These cells come from `crypto-policies` 20260811 in the Rocky 10.3 image. Under DEFAULT, Python's `get_ciphers()` listed exactly the four TLS 1.3 suites above. Policy cells have changed in every Rocky 10 minor release so far. Volatility: medium.

    **Re-check:** `grep -E '^(Ciphersuites|TLS.MinProtocol|Groups)' /etc/crypto-policies/back-ends/opensslcnf.config`

<div class="quiz" data-answer="3" markdown>

TLS 1.3 encrypts everything after the ServerHello. Can someone on the network path see which site you are visiting?

- No, TLS 1.3 hides the whole handshake
- Only if the server uses TLS 1.2
- Yes, the server name (SNI) is in the ClientHello in clear text

Right. Our relay found `web.lab.example` in the client's bytes under TLS 1.3 too. Encrypted Client Hello (ECH) would hide it, but Rocky 10 ships OpenSSL 3.5, which has no ECH. The server's IP address is visible anyway.

</div>

## Key shares, guesses and HelloRetryRequest

[[promise:agreement]] [[state:hybrid]]

TLS 1.3 saves a round trip by guessing. The client sends key shares for the groups it thinks the server will pick, before it knows anything about the server. A good guess costs bytes. A bad guess costs a round trip.

Rocky's guess is written in one line of the OpenSSL back-end:

```text title="/etc/crypto-policies/back-ends/opensslcnf.config (DEFAULT, Rocky 10.3)"
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024/*?X25519:?secp256r1:?X448:?secp521r1:?secp384r1:?ffdhe2048:?ffdhe3072:?ffdhe4096:?ffdhe6144:?ffdhe8192
```

Three marks do the work:

- **`/`** splits the list into tuples: post-quantum hybrids first, classical groups second. The server picks from the first tuple it shares with the client.
- **`*`** marks the group in each tuple that gets a key share. So the client sends exactly two: `X25519MLKEM768` and `X25519`.
- **`?`** means "skip this name if this OpenSSL does not know it". Each hybrid is listed twice, under its standard name and an older alias.

<div class="decode" role="group" aria-label="X25519MLKEM768 decoded">
<span data-slot="kex" data-note="classical half: X25519, 32 bytes">X25519</span><span data-slot="kex" data-note="post-quantum half: ML-KEM">MLKEM</span><span data-slot="param" data-note="ML-KEM parameter set 768">768</span>
</div>

*Read as: a hybrid group that runs X25519 and ML-KEM-768 together. The client's share is 1,184 bytes of ML-KEM key plus 32 bytes of X25519 key, 1,216 bytes in all. The hybrid groups are defined in the IETF draft draft-ietf-tls-ecdhe-mlkem.*

On 10.3 every entry carries a `?`. That change is dated May 2026 in the `crypto-policies` changelog, so a 10.2 line may show fewer of them. Scripts should match group names, never the whole line. Module 66 decodes the other policies' lines.

### Why two shares: three servers, one client

We pointed one Rocky 10.3 DEFAULT client at three lab servers, each limited to a different group list, and ran the probe from above.

```console
$ python3 hello-peek.py web.lab.example 4435 ca.crt     # server knows only X25519
ClientHello         1540 bytes, key shares: X25519MLKEM768 (1216), X25519 (32)
ServerHello          122 bytes, chose X25519, share 32 bytes
…
$ python3 hello-peek.py web.lab.example 4434 ca.crt     # server knows only P-256
ClientHello         1540 bytes, key shares: X25519MLKEM768 (1216), X25519 (32)
HelloRetryRequest     88 bytes, server asks for secp256r1
ClientHello          512 bytes, key shares: secp256r1 (65)
ServerHello          155 bytes, chose secp256r1, share 65 bytes
…
```

The first server is any server that does not know the hybrids yet. It found a share it could use, the classical `X25519`, so the connection took one round trip with no retry. That is the whole reason Rocky sends a second share: falling back costs nothing. The second server only knew P-256. The client listed `secp256r1` in `supported_groups` but sent no share for it, so the server answered with a HelloRetryRequest and the client tried again.

<div class="ladder" data-title="A P-256-only server forces a retry" data-left="Client" data-right="Server" data-observer="Eve sees" data-reveal markdown>

<div class="msg" data-dir="right" data-label="ClientHello + two key shares" data-seen="the shares and the server name" markdown>
`X25519MLKEM768` and `X25519`. The server can use neither.
</div>

<div class="msg" data-dir="left" data-label="HelloRetryRequest: send secp256r1" data-seen="the group the server wants" markdown>
An 88-byte ServerHello with the fixed retry value. No keys yet.
</div>

<div class="msg" data-dir="right" data-label="Second ClientHello + P-256 share" data-seen="the new share" markdown>
512 bytes this time: one 65-byte share for `secp256r1`. [[state:classical]]
</div>

<div class="msg" data-dir="left" data-label="ServerHello + P-256 share" data-seen="the server's share" markdown>
The handshake carries on as usual, one round trip late.
</div>

<div class="divider" data-label="Handshake keys derived (HKDF)"></div>

<div class="msg" data-dir="left" data-lock data-label="Certificate, CertificateVerify, Finished" data-seen="only ciphertext" markdown>
Encrypted from here on.
</div>

</div>

*In words: the client's two guesses missed, the server named the group it wanted, and the client sent a third share in a second hello. It works, it is classical, and it costs one extra round trip.*

The full set of results, all captured on Rocky 10.3:

| Client policy | Server accepts | What happened | Group used |
|---|---|---|---|
| DEFAULT | hybrids and classical | One round trip | `X25519MLKEM768` |
| DEFAULT | `X25519` only | One round trip, fallback share used | `X25519` |
| DEFAULT | `secp256r1` only | HelloRetryRequest, second hello of 512 bytes | `secp256r1` |
| DEFAULT | `SecP256r1MLKEM768` only | HelloRetryRequest, second hello of 1,537 bytes | `SecP256r1MLKEM768` |
| DEFAULT:NO-PQ | `X25519` only | One round trip, 512-byte hello | `X25519` |
| FUTURE | hybrids and classical | One round trip, one 1,216-byte share | `X25519MLKEM768` |
| FUTURE | `X25519` only | Refused: `alert handshake failure` | none |

The last row matters for anyone tempted by FUTURE. A FUTURE client offers only hybrids, so it cannot talk to any server that has not adopted them. The server logged `no suitable key share`; the client saw `ssl/tls alert handshake failure`.

<!-- ev: m64cap cap2.py and peektest.sh (separate server processes with OPENSSL_CONF Groups = X25519, secp256r1, SecP256r1MLKEM768; client under DEFAULT, DEFAULT:NO-PQ, FUTURE) | observed | rockylinux/rockylinux:10.3 container, Python 3.12 ssl over OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: the classical fallback share avoids a retry; a FUTURE client cannot reach a classical server"
    **Seen on:** Rocky 10.3 official container, x86_64, Python 3.12 `ssl` over OpenSSL 3.5.9, 2026-12-06. The servers were Python processes whose OpenSSL was given its own `Groups` line through `OPENSSL_CONF`, standing in for servers that do not know the hybrids. The clients used the real Rocky policies set with `update-crypto-policies`.

    The HelloRetryRequest was recognised by its fixed random value. In the P-256 case the second ClientHello carried one `secp256r1` share of 65 bytes; in the hybrid P-256 case, one `SecP256r1MLKEM768` share of 1,249 bytes. curl 8.12.1 showed the same retry as two `Client hello (1)` lines in its `-v` output, ending in `SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / secp256r1`.

    **Check it yourself:** Lab 2 reproduces the first three rows with `openssl s_server -groups`.

!!! warning "Bigger hellos and old middleboxes"
    A 1,540-byte ClientHello no longer fits in one typical TCP segment of 1,460 bytes. Most networks do not care. Some old load balancers, firewalls and inspection boxes mishandle a hello split across two segments and drop the connection, which looks like a timeout. If Rocky 10.1+ clients time out where `curl --curves X25519` works, suspect the path, fix the middlebox, and avoid `NO-PQ` as a permanent answer. Module 68 tells this story in full.

<div class="quiz" data-answer="2" markdown>

Why does Rocky's DEFAULT client send a plain `X25519` share next to the hybrid one?

- So that the connection is encrypted twice
- So that a server without the hybrids can answer in one round trip instead of asking for a retry
- Because TLS 1.3 requires at least two key shares

Right. The second share is insurance. Our X25519-only server used it directly; a P-256-only server, which matched neither share, forced a HelloRetryRequest.

</div>

## The key schedule: one secret, a ladder of keys

[[promise:integrity]] [[promise:secrecy]]

After the hellos, both sides hold the same shared secret. For a hybrid group that is both secrets joined: the ML-KEM secret and the X25519 secret. TLS 1.3 never uses that secret as a key directly. It feeds it into a **key schedule**: a ladder of HKDF steps that turns it into separate keys for each direction and each phase.

Two ideas make the ladder safe:

- **Every key depends on the transcript.** The transcript hash, a running hash of every handshake message so far, is mixed in at each step. If an attacker changed one byte of the ClientHello, both sides would derive different keys, and the `Finished` MACs would not match.
- **Every key has its own label.** Module 62 showed HKDF with two labels giving two unrelated keys. TLS uses labels such as `c hs traffic` and `s hs traffic`, so a key that leaks in one direction tells you nothing about the other.

The hash in the suite name drives all of it: SHA-384 for `TLS_AES_256_GCM_SHA384`. That is why a TLS 1.3 suite name needs only the cipher and the hash.

??? question "The ladder in detail"
    ```mermaid
    flowchart TB
        accTitle: The TLS 1.3 key schedule
        accDescr: A pre-shared key or zeros makes the early secret. The early secret and the key exchange secret make the handshake secret, which gives the handshake traffic keys and the Finished keys. The handshake secret then makes the master secret, which gives the application traffic keys and the resumption secret for the next ticket. Transcript hashes feed the traffic keys.
        PSK["PSK from a ticket, or zeros"] --> ES["Early secret"]
        ES --> HS["Handshake secret"]
        KX["Key exchange secret, both halves of the hybrid"] --> HS
        T1["Transcript hash up to ServerHello"] --> HK["Handshake traffic keys: c hs traffic, s hs traffic"]
        HS --> HK
        HK --> FIN["Finished MACs"]
        HS --> MS["Master secret"]
        T2["Transcript hash up to server Finished"] --> AK["Application traffic keys: c ap traffic, s ap traffic"]
        MS --> AK
        MS --> RS["Resumption secret, for the next ticket"]
    ```

    Each arrow into a secret is an HKDF-Extract step; each arrow out to keys is HKDF-Expand with a label and a transcript hash. The early secret is where 0-RTT keys come from, which is why early data is protected only by the ticket. The resumption secret becomes the PSK in the next ticket, which closes the loop. A `KeyUpdate` message can later roll the application keys forward without a new handshake.

<div class="quiz" data-answer="1" markdown>

An attacker on the path changes one byte of your ClientHello, and the server accepts the modified hello. What happens next?

- The Finished check fails, because the two sides hashed different transcripts
- Nothing: the ClientHello is not protected
- The certificate check fails, because the certificate covers the ClientHello

Right. The ClientHello is sent in clear, but its hash goes into every key and into both Finished MACs. A changed byte means different keys and a failed Finished, so the handshake aborts.

</div>

## Resumption and 0-RTT

[[promise:agreement]] [[promise:integrity]]

A full handshake costs a signature and a certificate check. When the same client comes back, TLS 1.3 can skip that work with a **session ticket**. Step through the picture: it works like a coat-check stub.

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m64-coat-check.svg"
</div>
<figcaption>Hatched tickets are sealed; the filled key never leaves the server.</figcaption>
</figure>

<div class="step" data-title="Full handshake" markdown>

The first connection is a normal handshake with a certificate and a signature. [[promise:authenticity]]

</div>

<div class="step" data-title="Tickets handed out" markdown>

After the handshake, the server sends tickets. Each one holds the resumption secret, sealed with a key only the server has. The client cannot read it; it just keeps it. OpenSSL servers send two by default, and our capture got two, 233 bytes each.

</div>

<div class="step" data-title="Come back with a ticket" markdown>

Later, the client sends its ClientHello with a ticket inside. Ours grew from 1,540 to 1,811 bytes. The server opens the ticket with its ticket key and recovers the secret. Nothing is stored per client, just like a cloakroom that writes everything on the stub.

</div>

<div class="step" data-title="Short handshake" markdown>

The server answers without a Certificate or CertificateVerify. Our resumed ServerHello was 1,216 bytes: it still carried a hybrid share, so the resumed session also got a fresh post-quantum exchange. [[state:hybrid]]

</div>

</div>

The picture shows a client that receives sealed tickets after a full handshake and later trades one for a short handshake. The server keeps only its ticket key, not a list of clients.

<!-- ev: m64cap cap.py resume test and resume-check.py (session=, session_reused, NewSessionTicket count via _msg_callback) | observed | rockylinux/rockylinux:10.3 container, Python 3.12 ssl over OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: two tickets, then a resumed handshake with no certificate"
    **Seen on:** Rocky 10.3 official container, Python 3.12 `ssl` over OpenSSL 3.5.9 on both ends, DEFAULT policy, 2026-12-06.

    First connection: ClientHello 1,540 bytes, then two `NewSessionTicket` messages of 233 bytes. Second connection, offering the saved session: ClientHello 1,811 bytes, ServerHello 1,216 bytes, EncryptedExtensions, Finished, and no Certificate or CertificateVerify. Python reported `session_reused` as `True`.

    **Check it yourself:** Lab 4 runs the same test with a 10-line script and with `openssl s_client -sess_out`/`-sess_in`.

!!! analogy "Think of it like a coat-check stub"
    The cloakroom gives you a stub instead of keeping a list. The stub itself says which coat is yours, written in a code only the cloakroom can read. Show the stub, get your coat, skip the queue.

    **Where it breaks:** a real stub is single-use, but a ticket may be accepted more than once unless the server tracks it. And whoever steals the cloakroom's code key can read every stub ever issued, so servers must rotate their ticket keys.

### 0-RTT: data before the handshake ends

A client with a ticket may also send **early data** (0-RTT) inside its very first flight, encrypted with keys from the ticket alone. It saves a round trip. It also has a flaw the protocol cannot fix: nothing in that first flight is fresh, so anyone who records it can send it again.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m64-postcard.svg"
</div>
<figcaption markdown>Early data is a postcard sent ahead. Eve does not need to read it to post it again.</figcaption>
</figure>

The figure shows a request sent as early data, copied by an observer and sent to the server again, so one order becomes two. Data sent after the handshake does not have this problem, because each connection derives fresh keys.

So 0-RTT is safe only for requests that do no harm when repeated, such as a plain page fetch. On Rocky: nginx keeps it off by default (`ssl_early_data off`), Apache httpd's `mod_ssl` does not offer it, and Python's `ssl` module cannot send it. Leave it off unless the application behind the server knows how to reject replays.

<div class="quiz" data-answer="2" markdown>

A developer wants to turn on 0-RTT for the payments API "because it is just faster TLS". What do you tell them?

- Fine, 0-RTT data is encrypted, so it is safe
- Early data can be recorded and replayed, so a "pay" request could run twice
- 0-RTT disables forward secrecy for the whole connection

Right. Early data is encrypted, but nothing in it is unique to this attempt. Only idempotent requests belong there, and payments are the opposite of idempotent.

</div>

## Certificates in 2026

[[promise:authenticity]]

The handshake proves the server holds a private key. The certificate says whose key it is. A client accepts a certificate only if four checks pass, and each failure has its own error.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m64-passport-chain.svg"
</div>
<figcaption markdown>The server sends the passport and the embassy letter. The government seal is already in your trust store.</figcaption>
</figure>

The figure shows a leaf certificate signed by an intermediate, which is signed by a root. The server sends the leaf and the intermediate; the client already holds the root and checks each signature up to it.

| Check | What the client asks | Error when it fails (OpenSSL code) |
|---|---|---|
| Chain | Can I build a path of valid signatures to a root I trust? | `unable to get local issuer certificate` (20) |
| Dates | Is every certificate in the chain inside its validity period? | `certificate has expired` (10) |
| Name | Is the name I asked for in the leaf's SAN? | `Hostname mismatch` (62) |
| Purpose | Does the EKU allow this use, server or client? | `unsuitable certificate purpose` |

We broke each check on purpose against a lab server on Rocky 10.3 and recorded what Python and curl said.

| What we broke | Python `ssl` (OpenSSL code) | curl 8.12.1 |
|---|---|---|
| Connected as `wrong.lab.example` | 62, `Hostname mismatch, certificate is not valid for 'wrong.lab.example'.` | `SSL: no alternative certificate subject name matches target hostname 'wrong.lab.example'` |
| Server sent the leaf without its intermediate | 20, `unable to get local issuer certificate` | `SSL certificate problem: unable to get local issuer certificate` |
| Leaf expired 30 days ago | 10, `certificate has expired` | `SSL certificate problem: certificate has expired` |
| Client trusted a different root | 20, `unable to get local issuer certificate` | (same as above) |
| Wrong name, hostname check turned off | Connected, no error | Connected with `-k` |

The last row is the trap from this module's opening. Turn off the name check, as `s_client` does unless you pass `-verify_hostname`, and a perfectly valid certificate for the wrong host is accepted.

<!-- ev: m64cap cap.py verification tests and ctest.sh/ctest2.sh (curl 8.12.1) against Python TLS servers with lab chains made by mkcerts.py through libcrypto | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: each broken check gives its own error"
    **Seen on:** Rocky 10.3 official container, x86_64, Python 3.12 `ssl` and curl 8.12.1, both over OpenSSL 3.5.9, 2026-12-06. The lab chain (root, intermediate, P-256 leaves) was made with Rocky's own `libcrypto` through Python `ctypes`, since the image has no `openssl` command.

    The verify codes come from OpenSSL itself (`SSLCertVerificationError.verify_code`). The name check also failed for a leaf whose CN was `other.lab.example` but whose SAN held only `web.lab.example`, when we connected as `other.lab.example`: code 62.

    **Check it yourself:** Lab 3 and Lab 5 break the name and chain checks with `s_client`, `curl` and `openssl verify`.

### The name lives in the SAN, not the CN

Clients compare the host name with the **Subject Alternative Name** list. The old Common Name (CN) is ignored when a SAN is present, and public CAs must put every name in the SAN. Our CN test above proves it on Rocky: a CN that matched did not help. Read the names with `openssl x509 -noout -ext subjectAltName -in cert.pem`.

<div class="quiz" data-answer="3" markdown>

`openssl s_client -connect api.lab.example:443 </dev/null` prints `Verify return code: 0 (ok)`. What has been checked?

- Chain, dates and the name `api.lab.example`
- Only the name
- Chain and dates, but not the name

Right. `s_client` does not check the host name unless you add `-verify_hostname api.lab.example`. curl, Python and browsers always check it.

</div>

### Lifetimes are shrinking

Public certificates used to live for up to 398 days. The CA/Browser Forum, where CAs and browser makers set the rules, voted in ballot SC-081v3 to cut that in steps.

<div class="barchart" data-scale="linear" data-max="400" data-unit="days" data-mark="90|Let's Encrypt default in 2026" data-title="Maximum lifetime of a public TLS certificate" markdown>

| Rule in force | Days |
|---------------|-----:|
| Before 2026-03-15 | 398 |
| From 2026-03-15 (now) | 200 |
| From 2027-03-15 | 100 |
| From 2029-03-15 | 47 |
| Let's Encrypt default from 2027-02-10 | 64 |
| Let's Encrypt default from 2028-02-16 | 45 |

</div>

*The maximum halves twice in three years and ends at 47 days in 2029. Let's Encrypt, already at 90 days, goes to 64 and then 45. A certificate that a person renews by hand will eventually expire on that person.*

<!-- ev: CA/B Forum ballot SC-081v3 and letsencrypt.org posts (blueprint F64-7, F64-11) | stated by the project | cabforum.org and letsencrypt.org, checked for the blueprint, 2026-12 -->
!!! freshness "As of 2026-12-06"
    Only the 200-day step is in force today. The same ballot shortens how long a CA may reuse a domain check: 200 days now, 100 days from 2027-03-15, 10 days from 2029-03-15. Let's Encrypt's opt-in `shortlived` profile (160 hours, about six days) and its IP-address certificates became generally available on 2026-01-15. Volatility: high; dates can slip.

    **Re-check:** `openssl x509 -noout -dates -in /etc/pki/tls/certs/YOUR-CERT.pem`

The answer is **ACME** automation: certbot from EPEL, or your platform's ACME client, renewing on a timer. Module 33 shows certbot on Rocky. Let's Encrypt recommends ACME Renewal Information (ARI, RFC 9773), where the CA tells the client when to renew, over a fixed "renew after 60 days" rule.

### Revocation: CRLs back, OCSP fading, stapling optional

[[promise:authenticity]]

Revocation means a CA cancels a certificate before it expires, for example after a key leak. There are two ways to publish that:

- A **CRL** is a signed list of revoked serial numbers that clients download.
- **OCSP** asks the CA about one certificate at a time. It leaks which sites you visit and fails open when the responder is down. **Stapling** has the server fetch the OCSP answer and attach it.

CA/B Forum ballot SC-063 made CRLs mandatory and OCSP optional for public CAs from 2024-03-15. Let's Encrypt stopped putting an OCSP URL in new certificates on 2025-05-07 and switched its OCSP service off on 2025-08-06. So stapling does nothing for a certificate with no OCSP URL. It still works for CAs that include one. Check before you configure it: `openssl x509 -noout -ocsp_uri -in cert.pem` prints a URL or nothing.

In practice, short lifetimes are now the main defence: a stolen key for a 47-day certificate is useful for weeks, not a year.

<!-- ev: CA/B Forum SC-063; letsencrypt.org OCSP end-of-life posts (blueprint F64-8, F64-9, F64-14) | stated by the project | cabforum.org and letsencrypt.org, checked for the blueprint, 2026-12 -->
!!! freshness "As of 2026-12-06"
    Public CAs must publish CRLs; OCSP is optional, and Let's Encrypt runs none. Other CAs still include OCSP URLs in some certificates. Volatility: medium.

    **Re-check:** `openssl x509 -noout -ocsp_uri -ext crlDistributionPoints -in cert.pem`

### Certificate Transparency: every public certificate is published

Every publicly trusted certificate is written to public, append-only **Certificate Transparency** logs before browsers accept it. Anyone can search them, for example at crt.sh. That catches CAs that mis-issue. It also means every name you put in a public certificate is public, internal host names included.

### Public certificates no longer do client authentication

[[promise:authenticity]]

In mutual TLS the client presents a certificate too, and that certificate needs the `clientAuth` EKU. Public CAs are removing it, following browser root program rules that split server and client hierarchies. Let's Encrypt dropped `clientAuth` from its default profile on 2026-02-11, closed its temporary `tlsclient` profile to new users on 2026-05-13 and retired it on 2026-07-08. The last such certificates expired by about early October 2026.

We tested what that means on Rocky 10.3: a server that requires client certificates, and a client presenting a certificate whose EKU says only `serverAuth`.

```text
server: certificate verify failed: unsuitable certificate purpose
client: ssl/tls alert unsupported certificate
```

The same client with a `clientAuth` certificate from the same lab CA connected. Client certificates belong to a private CA you run (module 33 builds one).

<!-- ev: m64cap cap2.py mtls_serverauth_only and mtls_clientauth (server CERT_REQUIRED with the lab root; client chain leaf + intermediate) | observed | rockylinux/rockylinux:10.3 container, Python 3.12 ssl over OpenSSL 3.5.9, 2026-12-06 -->
!!! freshness "As of 2026-12-06"
    As of this date no valid Let's Encrypt certificate carries `clientAuth`. Other public CAs have announced their own cut-off dates. The two error lines above were captured on Rocky 10.3; the server line is Python's wording around OpenSSL's reason text. Volatility: medium.

    **Re-check:** `openssl x509 -noout -ext extendedKeyUsage -in client.pem`

### What a post-quantum certificate chain would cost

[[promise:authenticity]] [[state:pending]]

Key exchange went post-quantum on Rocky in 10.1. Signatures have not, because of size. We built three lab chains with Rocky 10.3's own library (leaf plus intermediate, same shape for each) and measured one TLS 1.3 handshake with each.

<div class="barchart" data-scale="log" data-unit="bytes" data-mark="1460|One TCP segment of payload (typical);14600|First flight a new TCP connection can send, about 14 KB" data-title="Server handshake bytes by certificate type, Rocky 10.3" markdown>

| Piece | Bytes | Kind |
|-------|------:|------|
| P-256: Certificate message | 848 | classic |
| P-256: CertificateVerify | 79 | classic |
| RSA-2048: Certificate message | 1,640 | classic |
| RSA-2048: CertificateVerify | 264 | classic |
| ML-DSA-65: Certificate message | 11,098 | pq |
| ML-DSA-65: CertificateVerify | 3,317 | pq |
| P-256: server's first flight | 2,195 | classic |
| RSA-2048: server's first flight | 3,172 | classic |
| ML-DSA-65: server's first flight | 15,683 | pq |

</div>

*An ML-DSA-65 chain makes the server's first flight about seven times bigger than a P-256 one, and it no longer fits in the roughly 14 KB a new TCP connection may send before waiting for an acknowledgement. Real public chains are bigger still, because they carry log proofs and more names.*

<!-- ev: m64cap mkcerts.py (ML-DSA-65, RSA-2048 and P-256 chains via libcrypto ctypes) and cap.py chain_* runs | observed | rockylinux/rockylinux:10.3 container, OpenSSL 3.5.9, 2026-12-06 -->
!!! evidence "Observed: an ML-DSA-65 certificate chain works on Rocky 10.3, at a price"
    **Seen on:** Rocky 10.3 official container, x86_64, OpenSSL 3.5.9, DEFAULT policy, 2026-12-06. The certificates were made with `libcrypto` through Python `ctypes`. DER sizes: ML-DSA-65 leaf 5,566 bytes and intermediate 5,514 bytes, against 441 and 389 for P-256.

    The handshake completed with signature scheme `mldsa65` and key exchange `X25519MLKEM768`, so both public-key jobs were post-quantum in that lab connection. "First flight" is ServerHello, EncryptedExtensions, Certificate, CertificateVerify and Finished added up. TCP's initial window on Linux is 10 segments, about 14 KB.

    **Check it yourself:** module 33's fold "For the curious: post-quantum (ML-DSA) certificates" makes an ML-DSA certificate with `openssl req -newkey mldsa65`; serve it with `openssl s_server` and run `hello-peek.py` against it.

Public CAs do not issue ML-DSA certificates yet, and browsers do not accept them. The signature box stays "in progress". Module 67 explains why signatures can wait a little longer than key exchange: a forged signature needs a quantum computer at the time of the connection, while recorded key exchanges can be broken later.

## Where TLS appears on Rocky

[[fence:in]] [[fence:out]]

TLS on Rocky is mostly three libraries, and one rulebook tells all three what to allow. A few programs carry their own TLS code.

```mermaid
flowchart TB
    accTitle: Where TLS appears on Rocky 10
    accDescr: The crypto policy feeds OpenSSL, GnuTLS and NSS. dnf, curl, httpd, nginx, PostgreSQL, OpenLDAP clients, the rsyslog ossl driver and Python use OpenSSL. Cockpit and the rsyslog gtls driver use GnuTLS. Libreswan and 389 Directory Server use NSS. Go programs such as podman use Go's own TLS and ignore the policy. Java reads only a disable list from the policy.
    P["Crypto policy: update-crypto-policies"] --> O["OpenSSL 3.5"]
    P --> G["GnuTLS"]
    P --> N["NSS"]
    A1["dnf, curl, httpd, nginx, PostgreSQL, OpenLDAP clients, rsyslog ossl, Python"] --> O
    A2["cockpit-ws, rsyslog gtls"] --> G
    A3["Libreswan, 389 Directory Server"] --> N
    P -.->|"disable list only"| J["Java: its own TLS code"]
    X["Go programs such as podman and skopeo: Go's own TLS"]
    classDef outside stroke-dasharray: 5 5
    class J,X outside
```

The diagram shows the policy reaching OpenSSL, GnuTLS and NSS, and through them most of the system. Go programs sit outside the fence with their own TLS code, and Java takes only a list of things to switch off. Remember one more boundary: TLS protects packages on their way to you, but `dnf` trusts a package because of its signature (module 47), not because of TLS.

A few Rocky specifics worth knowing:

- **podman, skopeo, buildah** read per-registry CAs from `/etc/containers/certs.d/HOST:PORT/` (`*.crt` files; client pairs as `.cert` and `.key`). The port in the directory name must match.
- **Cockpit** serves the certificate that sorts last in `/etc/cockpit/ws-certs.d/`; `sudo /usr/libexec/cockpit-certificate-ensure --check` names it.
- **rsyslog** has two TLS drivers, `ossl` (package `rsyslog-openssl`) and `gtls` (package `rsyslog-gnutls`); syslog over TLS uses port 6514.
- **PostgreSQL** clients should use `sslmode=verify-full`, the only mode that checks both chain and name.

### Which tool answers which question?

<div class="decision" markdown>

<div class="node" data-id="start" markdown>

**What do you need to know?**

<button data-goto="sclient">What a server sends</button> <button data-goto="curl">What my application sees</button> <button data-goto="peek">The exact key shares and sizes</button> <button data-goto="x509">What is in a certificate file</button> <button data-goto="gnutls">Does GnuTLS agree?</button> <button data-goto="scan">Everything a server accepts</button>

</div>

<div class="node" data-id="sclient" markdown>

**`openssl s_client -connect HOST:PORT -servername HOST -showcerts </dev/null`.** The raw server view: the chain as sent, group, suite, verify code. Add `-verify_hostname HOST` to check the name, and `-groups X25519` or `-tls1_2` to force a choice.

</div>

<div class="node" data-id="curl" markdown>

**`curl -v https://HOST/ -o /dev/null`.** The application's view, name check included, with the system trust store. The `SSL connection using` line holds protocol, suite and group.

</div>

<div class="node" data-id="peek" markdown>

**`python3 hello-peek.py HOST PORT [CAFILE]`.** The script from the core skill. Shows each key share with its size, retries and the certificate sizes, using Rocky's policy.

</div>

<div class="node" data-id="x509" markdown>

**`openssl x509 -in cert.pem -noout -subject -issuer -dates -ext subjectAltName,keyUsage,extendedKeyUsage`.** No network needed. Lab 5 reads a certificate this way.

</div>

<div class="node" data-id="gnutls" markdown>

**`gnutls-cli -p PORT HOST`** from the `gnutls-utils` package. A second library, the one Cockpit uses, with its own view of the policy.

</div>

<div class="node" data-id="scan" markdown>

**A scanner such as `testssl` from EPEL.** It probes everything the server accepts, including options no Rocky client would offer. That answers "what does the server allow?", not "what will my Rocky clients negotiate?".

</div>

</div>

## Rocky 10.0 to 10.3: what changed for TLS

[[promise:agreement]] [[state:hybrid]]

| Release | What changed for TLS |
|---|---|
| 10.0 | OpenSSL 3.2. Classical groups only by default. Post-quantum only as a preview: the `crypto-policies-pq-preview` package, the `oqsprovider` plug-in and the `TEST-PQ` subpolicy. `s_client` printed `Server Temp Key:`. |
| 10.1 | OpenSSL 3.5. LEGACY, DEFAULT and FUTURE put `X25519MLKEM768` first and send one hybrid and one classical key share. The FIPS policy puts `SecP256r1MLKEM768` first. ML-DSA joins the signature lists. `NO-PQ` turns the hybrids off. |
| 10.2 | FUTURE allows only the three hybrid groups, and therefore only TLS 1.3. |
| 10.3 | The base policies' TLS settings match 10.2. Every group and signature entry carries `?`. OpenSSL 3.5.9 observed. |

<!-- ev: crypto-policies and openssl-libs changelogs in the 10.3 image (captures/cp-changelog.txt, ossl-changelog.txt) mapped to minors by date; 10.3 row observed | our reading | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: release boundaries come from package changelog dates"
    **Seen on:** the `crypto-policies` and `openssl-libs` changelogs inside the Rocky 10.3 image, 2026-12-06. The entries are real: "openssl: send one PQ and one classic key_share; prioritize PQ groups", "FUTURE: disable non-PQ groups, keep ML-KEM only", "openssl: prefix every group and sigalg with a ?". Which minor release first shipped each one is our reading of the dates. The 10.3 row is what we observed.

    **Check it yourself:** `rpm -q --changelog crypto-policies | grep -E '^\*|openssl|FUTURE' | head -20`

## Worked stories

### Log shipping over mTLS broke after a renewal

**Symptom.** In March 2026, after a routine certificate renewal, every Rocky host stopped shipping logs to the central rsyslog server over TLS. The server logs a handshake failure for each client.

**Evidence.** On a client, read the new certificate's purpose:

```bash
openssl x509 -noout -ext extendedKeyUsage -in /etc/pki/rsyslog/client.pem  # (1)!
openssl x509 -noout -issuer -dates -in /etc/pki/rsyslog/client.pem  # (2)!
```

1. Look for the line under `X509v3 Extended Key Usage`. It lists only `TLS Web Server Authentication`, where the old certificate also had `TLS Web Client Authentication`.
2. The issuer is a public CA, and the start date is the renewal day.

**Reasoning.** The clients use public certificates as mTLS client certificates. Public CAs stopped including `clientAuth` during 2026. The server checks the purpose and refuses, exactly like our captured `unsuitable certificate purpose`.

**Fix.** Issue client certificates from a private CA (module 33 builds one, module 26's FreeIPA can run one with automatic renewal), and add that CA to the rsyslog server's trusted CA file. Keep the public certificate for the server side only, if anything public connects to it.

**Check.** The new client certificate's EKU shows `TLS Web Client Authentication`, the server logs no handshake errors, and messages arrive.

### dnf works, podman pull fails

**Symptom.** `dnf` installs from the internal mirror `registry.lab:5000` without complaint. `podman pull registry.lab:5000/tools/app:1.4` fails with `x509: certificate signed by unknown authority`.

**Evidence.** `grep sslcacert /etc/yum.repos.d/internal.repo` shows the repository file points dnf at a private CA. `ls /etc/containers/certs.d/` shows no directory for the registry.

**Reasoning.** dnf was told about the private CA in its own config. podman is a Go program with its own TLS code; it trusts the system store plus per-registry CAs, and the CA is in neither.

**Fix.** Give the CA to the container tools for this registry only:

```bash
sudo mkdir -p /etc/containers/certs.d/registry.lab:5000  # (1)!
sudo cp lab-ca.crt /etc/containers/certs.d/registry.lab:5000/ca.crt
```

1. The directory name must include the port when the registry uses one. `registry.lab` alone would not match.

**Check.** `podman pull registry.lab:5000/tools/app:1.4` succeeds. If every program should trust the CA, add it to the system store instead (module 63), which covers dnf too.

### The secret host name

**Symptom.** A penetration tester's report lists `payroll-new.internal.example.com`, a host that is not in public DNS.

**Evidence.** A search for the domain on crt.sh lists a certificate issued last month whose SAN includes that name.

**Reasoning.** Someone requested a public certificate for an internal host. Certificate Transparency logs every public certificate, so the name became public the day it was issued.

**Fix.** Use a private CA for internal names, and treat the leaked name as public from now on.

**Check.** New internal certificates no longer appear on crt.sh for the domain.

??? question "Diagnose it: your turn"
    A team switched a Rocky 10.3 build host to `FUTURE` to "be quantum-safe". Builds now fail to download from an old internal artifact server with `ssl/tls alert handshake failure`. The same download works from a DEFAULT host. What is happening, and what are two good fixes?

    ??? success "Answer"
        A FUTURE client offers only the three hybrid groups. The artifact server knows none of them, so there is no shared group. Our capture shows exactly this: a FUTURE client against an X25519-only server ends in `alert handshake failure`, and the server logs `no suitable key share`. Fix the server: upgrade its TLS library so it knows `X25519MLKEM768`. Or keep the build host on DEFAULT, which already prefers the hybrid and falls back with no retry. FUTURE is a policy for a fleet where every peer is already ready.

## Labs

!!! lab "Lab 1: Offline handshake"

    - **Tier** A: one Rocky 10 VM, sudo for one line in `/etc/hosts`
    - **Status** Tested partly
    - **Time** about 20 minutes
    - **Hardware** any Rocky 10.1 or later VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the `hello-peek.py` and `curl` steps were captured against a Python TLS server; the `openssl` steps were not (no `openssl` command in the image)
    - **Promise** [[promise:agreement]] [[promise:authenticity]]

    **Goal:** Run a TLS server on localhost and read its handshake three ways.

    1. Make a lab CA and a certificate for `web.lab.example` with module 33's recipe in a new directory `~/tls64`, or copy `ca.crt`, `web.crt` and `web.key` from module 33's lab. Then make both lab names resolve:

        ```bash
        echo '127.0.0.1 web.lab.example wrong.lab.example' | sudo tee -a /etc/hosts
        ```

    2. Start a server in the background, and save `hello-peek.py` from the core skill section into `~/tls64`:

        ```bash
        cd ~/tls64
        openssl s_server -accept 4433 -cert web.crt -key web.key -www >s_server.log 2>&1 &  # (1)!
        ```

        1. `-www` answers HTTP requests with a status page, so curl gets a reply.

    3. Read the handshake with `s_client`, then curl, then the probe:

        ```bash
        openssl s_client -connect web.lab.example:4433 -servername web.lab.example -CAfile ca.crt </dev/null 2>/dev/null | grep -E 'Negotiated|Temp Key|Cipher is|Peer signature|Verify return'  # (1)!
        curl -v --cacert ca.crt https://web.lab.example:4433/ -o /dev/null 2>&1 | grep 'SSL connection'  # (2)!
        python3 hello-peek.py web.lab.example 4433 ca.crt  # (3)!
        ```

        1. Look for `Negotiated TLS1.3 group: X25519MLKEM768`, a line containing `Cipher is TLS_AES_256_GCM_SHA384`, a `Peer signature type:` line and `Verify return code: 0 (ok)`.
        2. Captured on 10.3: `* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ecPublicKey`. With module 33's RSA key the last field says `rsaEncryption`.
        3. Captured on 10.3: a 1,540-byte ClientHello with `X25519MLKEM768 (1216), X25519 (32)`, and a ServerHello that chose `X25519MLKEM768` with a 1,120-byte share.

    **Check your work:** all three tools name `X25519MLKEM768` and `TLS_AES_256_GCM_SHA384`, and the probe shows two key shares.

    ??? success "What just happened?"
        The same handshake, three views. `s_client` shows the server's side of the story, curl the application's, and the probe the bytes. All three use Rocky's OpenSSL and therefore the DEFAULT policy, which is why they agree.

    **Clean up:** keep the server for Lab 2. When you finish the labs: `kill %1` (or `pkill -f 's_server -accept 4433'`), and `sudo sed -i '/web.lab.example wrong.lab.example/d' /etc/hosts`.

!!! lab "Lab 2: Count key shares and force a retry"

    - **Tier** A: one Rocky 10 VM, sudo to switch the policy
    - **Status** Tested partly
    - **Time** about 20 minutes
    - **Hardware** any Rocky 10.1 or later VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the probe results for each server group list and for `DEFAULT:NO-PQ` were captured with Python servers; `openssl s_server -groups` was not run
    - **Promise** [[promise:agreement]]

    **Goal:** Watch the fallback share work, then make a server force a HelloRetryRequest.

    1. Start two more servers that each accept one classical group:

        ```bash
        cd ~/tls64
        openssl s_server -accept 4434 -cert web.crt -key web.key -www -groups secp256r1 >s4434.log 2>&1 &
        openssl s_server -accept 4435 -cert web.crt -key web.key -www -groups X25519 >s4435.log 2>&1 &
        ```

    2. Probe all three servers:

        ```bash
        for port in 4433 4434 4435; do echo "== $port"; python3 hello-peek.py web.lab.example $port ca.crt; done
        ```

    3. Switch the policy to `DEFAULT:NO-PQ`, probe the first server again, and switch back:

        ```bash
        sudo update-crypto-policies --set DEFAULT:NO-PQ
        python3 hello-peek.py web.lab.example 4433 ca.crt  # (1)!
        sudo update-crypto-policies --set DEFAULT
        ```

        1. The probe is a new process, so it reads the new policy. The `s_server` processes keep their old settings until restarted (module 63's restart rule), which does not matter here because the client decides what it offers.

    **Check your work:** port 4433 chooses `X25519MLKEM768`; port 4434 shows a `HelloRetryRequest` line asking for `secp256r1` and then a 512-byte ClientHello; port 4435 chooses `X25519` with no retry; under `NO-PQ` the ClientHello shrinks to 512 bytes with one `X25519 (32)` share.

    ??? success "What just happened?"
        The client always sends the same two guesses. Port 4435 could use the second guess, so it cost nothing. Port 4434 could use neither, so the server named the group it wanted and the client had to start the hello again. `NO-PQ` changed the guess itself, which is why the hello lost 1,028 bytes.

    **Clean up:** `pkill -f 's_server -accept 443[45]'` and confirm `update-crypto-policies --show` prints `DEFAULT`.

!!! lab "Lab 3: The name check you have to ask for"

    - **Tier** A: one Rocky 10 VM
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the `curl` and probe errors were captured against a Python TLS server; the `s_client` lines were not
    - **Promise** [[promise:authenticity]]

    **Goal:** See `s_client` accept the wrong name, then see every other client refuse it.

    1. Connect as `wrong.lab.example` with and without a name check:

        ```bash
        cd ~/tls64
        openssl s_client -connect wrong.lab.example:4433 -CAfile ca.crt </dev/null 2>/dev/null | grep 'Verify return'  # (1)!
        openssl s_client -connect wrong.lab.example:4433 -CAfile ca.crt -verify_hostname wrong.lab.example </dev/null 2>/dev/null | grep 'Verify return'  # (2)!
        ```

        1. Look for `Verify return code: 0 (ok)`. No name was checked.
        2. Look for code 62, the hostname mismatch code.

    2. Ask curl and the probe:

        ```bash
        curl -sS --cacert ca.crt https://wrong.lab.example:4433/ -o /dev/null  # (1)!
        curl -sS --cacert ca.crt --resolve api.lab.example:4433:127.0.0.1 https://api.lab.example:4433/ -o /dev/null  # (2)!
        python3 hello-peek.py wrong.lab.example 4433 ca.crt 2>&1 | tail -1  # (3)!
        ```

        1. Captured on 10.3: `curl: (60) SSL: no alternative certificate subject name matches target hostname 'wrong.lab.example'`.
        2. `--resolve` points a name at an address without touching `/etc/hosts`. Same error, for `api.lab.example`.
        3. Captured on 10.3: `certificate verify failed: Hostname mismatch, certificate is not valid for 'wrong.lab.example'.`

    **Check your work:** `s_client` without `-verify_hostname` says `0 (ok)` for the wrong name; with it, and with curl and Python, the connection is refused.

    ??? success "What just happened?"
        The certificate is valid, signed by a trusted CA and in date. It is simply for a different name. Checking the name is the client's job, and `s_client` only does it when asked. Scripts that use `s_client` as a health check must pass `-verify_hostname`.

    **Clean up:** nothing new to remove.

!!! lab "Lab 4: Resumption with a ticket"

    - **Tier** A: one Rocky 10 VM
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container, 2026-12-06: `resume-check.py` was captured against a Python TLS server; the `s_client` steps were not
    - **Promise** [[promise:agreement]] [[promise:integrity]]

    **Goal:** Get a ticket on one connection and use it on the next.

    1. Save this script as `~/tls64/resume-check.py`:

        ```python
        import socket, ssl, sys
        host, port, cafile = sys.argv[1], int(sys.argv[2]), sys.argv[3]
        ctx = ssl.create_default_context(cafile=cafile)
        session = None
        for attempt in (1, 2):
            sock = socket.create_connection((host, port), timeout=10)
            with ctx.wrap_socket(sock, server_hostname=host, session=session) as tls:
                tls.sendall(b'GET / HTTP/1.0\r\n\r\n')
                tls.recv(100)  # (1)!
                print('connection %d: %s, resumed: %s' % (attempt, tls.version(), tls.session_reused))
                session = tls.session
        ```

        1. In TLS 1.3 the tickets arrive after the handshake, so read something before saving the session.

    2. Run it against the Lab 1 server:

        ```console
        $ python3 resume-check.py web.lab.example 4433 ca.crt
        connection 1: TLSv1.3, resumed: False
        connection 2: TLSv1.3, resumed: True
        ```

        That output was captured on Rocky 10.3.

    3. Do the same with `s_client`:

        ```bash
        openssl s_client -connect web.lab.example:4433 -CAfile ca.crt -sess_out sess.pem </dev/null 2>/dev/null | grep -E '^(New|Reused),'
        openssl s_client -connect web.lab.example:4433 -CAfile ca.crt -sess_in sess.pem </dev/null 2>/dev/null | grep -E '^(New|Reused),'
        ```

        Look for a line starting `New,` the first time and `Reused,` the second. If the second also says `New,`, the first `s_client` exited before its ticket arrived; run step 2's script instead.

    **Check your work:** the second connection reports resumed or `Reused,`.

    ??? success "What just happened?"
        The server sealed the resumption secret in a ticket. The client offered it back as a PSK, and the server skipped the certificate and signature. In TLS 1.3 the resumed handshake still runs a fresh key exchange by default, so forward secrecy holds.

    **Clean up:** `rm -f ~/tls64/sess.pem`. A saved session is a secret: never leave one in a shared place.

!!! lab "Lab 5: Read a certificate like an auditor"

    - **Tier** A: one Rocky 10 VM, no root needed
    - **Status** Read-along
    - **Time** about 20 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** not run for this page (checked 2026-12-06): the Rocky 10.3 container image has no `openssl` command; the verify error texts match the codes captured with Python
    - **Promise** [[promise:authenticity]]

    **Goal:** Answer the four client checks from a file, without a network.

    1. Read the fields that cause most failures:

        ```bash
        cd ~/tls64
        openssl x509 -in web.crt -noout -subject -issuer -dates -ext subjectAltName,keyUsage,extendedKeyUsage  # (1)!
        openssl x509 -in web.crt -noout -ocsp_uri  # (2)!
        openssl x509 -in web.crt -noout -checkend 2592000; echo "exit status $?"  # (3)!
        ```

        1. Names, validity, and purpose in one view. Look for `DNS:web.lab.example` under the SAN and `TLS Web Server Authentication` under the EKU.
        2. Prints nothing for a lab certificate, and for any new Let's Encrypt certificate.
        3. `Certificate will not expire` and exit status 0 means at least 30 more days. A monitoring script needs only the exit status.

    2. Verify the chain offline, once with the right CA and once with no trust at all:

        ```bash
        openssl verify -CAfile ca.crt web.crt  # (1)!
        openssl verify -no-CAfile -no-CApath -no-CAstore web.crt  # (2)!
        ```

        1. Look for `web.crt: OK`.
        2. Nothing is trusted, so no chain can be built. Look for `error 20` and `unable to get local issuer certificate`, the same code 20 we captured when a server left out its intermediate.

    **Check your work:** you can say, for `web.crt`, its names, its last valid day, whether it may be used by a server, and which CA file makes it verify.

    ??? success "What just happened?"
        Every client check can be done from files. When a handshake fails, this lab's commands, run on the server's certificate and chain files, usually find the cause faster than another connection attempt.

    **Clean up:** nothing to remove.

!!! lab "Optional Lab 6: Decrypt your own handshake"

    - **Tier** A plus Wireshark on any machine
    - **Status** Read-along
    - **Time** about 20 minutes
    - **Hardware** any Rocky 10 VM with `tcpdump`
    - **Tested on** not run for this page: no packet capture in the container
    - **Promise** [[promise:secrecy]]

    **Goal:** See the encrypted TLS 1.3 handshake become readable with the session keys.

    1. Capture localhost traffic while `s_client` writes its secrets:

        ```bash
        sudo tcpdump -i lo -w ~/tls64/hs.pcap port 4433 &
        openssl s_client -connect web.lab.example:4433 -CAfile ca.crt -keylogfile ~/tls64/keys.log </dev/null
        sudo pkill tcpdump
        ```

    2. Open `hs.pcap` in Wireshark, set the TLS protocol's key log file to `keys.log`, and compare the Certificate message with and without the key log.

    **Check your work:** without the key log the server's handshake shows as encrypted records; with it, Wireshark shows the Certificate and CertificateVerify.

    **Clean up:** `shred -u ~/tls64/keys.log; rm -f ~/tls64/hs.pcap`. A key log decrypts everything it covers.

!!! lab "Optional Lab 7: Find your names in the public logs"

    - **Tier** a browser
    - **Status** Read-along
    - **Time** about 10 minutes
    - **Hardware** none
    - **Tested on** not run for this page
    - **Promise** [[promise:authenticity]]

    **Goal:** See what Certificate Transparency publishes about a domain you are responsible for.

    1. Open crt.sh and search for your domain with a leading `%.` to include subdomains.
    2. List every host name that appears. Mark the ones that are not meant to be public.

    **Check your work:** you can name every CA that issued for your domain this year, and you know whether any internal name leaked.

    **Clean up:** nothing to remove. Move internal names to a private CA if you found any.

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| `s_client` says `0 (ok)`, curl says the name does not match | `s_client` skips the name check | Add `-verify_hostname NAME`; reissue the certificate with the name in its SAN |
| Works in a browser, `unable to get local issuer certificate` in curl | The server does not send its intermediate; browsers sometimes fetch or cache it | Configure the full chain file on the server |
| Client time-outs from Rocky 10.1+ only, against one site | A middlebox mishandles the bigger ClientHello | Test with `curl --curves X25519`; fix the path, not the policy |
| A FUTURE host cannot reach an old server | FUTURE offers only hybrid groups | Upgrade the server, or keep the client on DEFAULT |
| mTLS clients refused after a renewal | Public certificates no longer carry `clientAuth` | Use a private CA for client certificates |
| An mTLS client is refused with `unable to get local issuer certificate` | The client sends its leaf without its intermediate | Give the client a chain file, leaf first |
| OCSP stapling "does nothing" | The certificate has no OCSP URL | Check with `openssl x509 -noout -ocsp_uri`; rely on short lifetimes |
| A scanner reports suites no Rocky client uses | Scanners probe what the server accepts | Use `curl -v` or `s_client` without forcing options for the client's view |

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/64-tls.md`. For each item, paste the command, its output, today's date and one line saying what it means.

    1. `grep -E '^(Groups|Ciphersuites|TLS.MinProtocol)' /etc/crypto-policies/back-ends/opensslcnf.config`: what this box offers.
    2. `python3 hello-peek.py web.lab.example 4433 ca.crt`: how many key shares it sends, and their sizes.
    3. `curl -v https://ONE-INTERNAL-SERVICE/ -o /dev/null 2>&1 | grep 'SSL connection'`: whether one real service negotiates a hybrid group.
    4. `openssl x509 -noout -issuer -enddate -ext extendedKeyUsage -in THAT-SERVICE-CERT.pem`: its CA, expiry and purpose.
    5. One sentence: which of your TLS services would break first under the 100-day rule in March 2027, and why.

    **A good entry proves:** you can name what Rocky offers, what one real connection used, and when its certificate becomes a problem.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `openssl s_client -connect HOST:PORT -servername HOST -verify_hostname HOST` | Raw handshake with a real name check |
| `openssl s_client -connect HOST:PORT -groups X25519` | Force one key exchange group |
| `openssl s_client -connect HOST:PORT -tls1_2` | Force TLS 1.2 |
| `openssl s_client -connect HOST:PORT -showcerts` | Print the chain exactly as the server sends it |
| `openssl s_server -accept 4433 -cert web.crt -key web.key -www` | A throwaway TLS server for labs |
| `curl -v --cacert ca.crt https://HOST/` | The application's view: protocol, suite, group, name check |
| `curl --resolve NAME:PORT:ADDR https://NAME:PORT/` | Test a name against one address without DNS |
| `curl --curves X25519 https://HOST/` | Test without the hybrid group |
| `python3 hello-peek.py HOST PORT CAFILE` | Show key shares, retries and certificate sizes |
| `grep ^Groups /etc/crypto-policies/back-ends/opensslcnf.config` | Which groups the policy offers, and which get a share |
| `openssl x509 -in CERT -noout -ext subjectAltName,extendedKeyUsage` | Names and purpose of a certificate |
| `openssl x509 -in CERT -noout -checkend 2592000` | Exit status 1 if it expires within 30 days |
| `openssl x509 -in CERT -noout -ocsp_uri` | Does stapling make sense for this certificate? |
| `openssl verify -CAfile ROOT -untrusted INTERMEDIATE LEAF` | Offline chain check |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

How many key shares does a Rocky 10.3 DEFAULT client send, and which?

Two: `X25519MLKEM768` (1,216 bytes) and `X25519` (32 bytes). The `*` marks in the `Groups` line pick them.

</div>

<div class="card" markdown>

What does a HelloRetryRequest cost, and when does it happen?

One extra round trip. It happens when the server's chosen group is in the client's list but got no key share, such as a P-256-only server.

</div>

<div class="card" markdown>

What can an observer read in a TLS 1.3 handshake?

The server name (SNI), the offered groups and the key shares. Not the certificate, which TLS 1.2 sends in clear.

</div>

<div class="card" markdown>

Why does a TLS 1.3 suite name have only a cipher and a hash?

Key exchange and signature are negotiated separately. The hash drives the HKDF key schedule.

</div>

<div class="card" markdown>

Why is 0-RTT data dangerous?

It is protected only by the ticket, with nothing fresh, so an observer can replay it. Only idempotent requests may use it.

</div>

<div class="card" markdown>

`Verify return code: 0 (ok)` from `s_client`: what was not checked?

The host name, unless you passed `-verify_hostname`.

</div>

<div class="card" markdown>

Maximum public certificate lifetime today, and in March 2029?

200 days since 2026-03-15; 100 days from 2027-03-15; 47 days from 2029-03-15.

</div>

<div class="card" markdown>

Where do mTLS client certificates come from in 2026?

A private CA. Public CAs removed the `clientAuth` purpose; a server-only certificate fails with "unsuitable certificate purpose".

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - TLS is agreement, authenticity, secrecy and integrity in one conversation: the key share, the certificate signature, the AEAD records and the HKDF schedule with its Finished MACs.
    - TLS 1.3 takes one round trip and encrypts everything after the ServerHello. TLS 1.2 takes two and shows the certificate. The server name is visible in both, and Rocky 10 has no ECH.
    - Since Rocky 10.1 the DEFAULT client sends a hybrid `X25519MLKEM768` share plus a classical `X25519` one. The fallback share avoids a retry with servers that lack the hybrids; a P-256-only server still forces a HelloRetryRequest. A FUTURE client cannot reach a classical server at all.
    - Tickets let a returning client skip the certificate; the resumed handshake still runs a fresh hybrid exchange. 0-RTT early data is replayable and stays off.
    - A client checks chain, dates, name (in the SAN) and purpose. `s_client` checks the name only with `-verify_hostname`.
    - 2026 changed certificates: 200-day maximum now, 47 days by 2029, CRLs over OCSP, no `clientAuth` in public certificates, and every public name in CT logs.
    - Post-quantum signatures work on Rocky 10.3 in the lab, but an ML-DSA-65 chain made the server's first flight about seven times bigger (15,683 bytes). Public CAs do not issue them yet.

!!! unknown "What nobody outside the project can tell you"
    - Which middleboxes on your network path mishandle a 1.5 KB ClientHello. Nobody can list them for you; only testing from your own clients, through your own load balancers and inspection boxes, tells you.
    - When public CAs will issue post-quantum certificates, and in which form. Not public, and not decided.
    - Not tested by us: every `openssl s_client`, `s_server`, `x509` and `verify` command on this page (the 10.3 image has no `openssl` command), anything in FIPS mode, packet captures, and a real 0-RTT exchange. The policy lines, the Python and curl handshakes, the retries, the verification errors, the mTLS purpose check, resumption and the ML-DSA chain were captured.

## Go deeper

- [[man:openssl-s_client(1)]] [[man:openssl-s_server(1)]] [[man:openssl-x509(1)]] [[man:openssl-verify(1)]] [[man:curl(1)]] [[man:crypto-policies(7)]] [[man:containers-certs.d(5)]]
- [RFC 9846: TLS 1.3](https://www.rfc-editor.org/rfc/rfc9846): the current specification, including the key schedule and the HelloRetryRequest rules.
- [draft-ietf-tls-ecdhe-mlkem](https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/): the IETF draft that defines `X25519MLKEM768` and the NIST-curve hybrids.
- [OpenSSL 3.5 s_client manual](https://docs.openssl.org/3.5/man1/openssl-s_client/): every option used in the labs.
- [CA/Browser Forum ballot SC-081v3](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/): the lifetime schedule.
- [Let's Encrypt: ending TLS client authentication](https://letsencrypt.org/2025/05/14/ending-tls-client-authentication/) and [from 90 to 45 days](https://letsencrypt.org/2025/12/02/from-90-to-45/).
- [crt.sh](https://crt.sh/): search the Certificate Transparency logs.
- [Rocky Linux documentation](https://docs.rockylinux.org/): release notes for each Rocky 10 minor release.
- Related modules: [33 · Anatomy of an X.509 certificate](33-tls-and-crypto-policies.md#anatomy-of-an-x509-certificate), [33: Building your own CA](33-tls-and-crypto-policies.md#building-your-own-ca-with-openssl), [33: TLS in web servers](33-tls-and-crypto-policies.md#tls-in-web-servers), [33: ACME and Let's Encrypt with certbot](33-tls-and-crypto-policies.md#acme-and-lets-encrypt-with-certbot), [33: Debugging TLS](33-tls-and-crypto-policies.md#debugging-tls), [33: Common failures and their error messages](33-tls-and-crypto-policies.md#common-failures-and-their-error-messages), [18 · Containers](18-containers.md), [47 · Trust I: signatures and keys](47-trust-signatures-and-keys.md), and [68 · Post-quantum on Rocky](68-post-quantum-on-rocky.md) for the middlebox story and the migration plan.

**Next:** [65 · SSH under the hood](65-ssh-under-the-hood.md)
