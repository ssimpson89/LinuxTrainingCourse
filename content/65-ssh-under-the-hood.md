---
title: "SSH under the hood: three layers, host keys, who decides the algorithms, certificates and agents"
description: SSH is three layers on one TCP connection. Learn what each layer proves, which file really decides the algorithms on Rocky 10, what is post-quantum and what is still classical, and how host keys, certificates and agents fit together.
---

# 65 · SSH under the hood: three layers, host keys, who decides the algorithms, certificates and agents

<ul class="module-meta">
  <li>⏱ ~3 hours</li>
  <li>5 labs + 1 optional try-it</li>
  <li>Builds on: 62 · Strangers agree on a secret, 63 · Rocky's crypto stack, 17 · Security Hardening</li>
  <li>Environment: Tier B</li>
  <li>Verified: Rocky 10.3 policy files, policy generator and key sizes, 2026-12-06</li>
</ul>

You put `Ciphers aes256-gcm@openssh.com` in `/etc/ssh/sshd_config.d/60-mine.conf`, restarted sshd, and the scanner still reports `chacha20-poly1305`. Meanwhile your Rocky 10 server quietly agreed on a post-quantum key with every client that could do it this morning, and nobody asked you. Both facts come from the same place: on Rocky, the crypto policy decides what SSH may use, and the order of a few small files decides whether your line counts at all.

This module opens SSH up. You will see the three layers inside one connection, prove which algorithms were really used, and learn which parts of SSH on Rocky 10 are already post-quantum and which are still classical.

<div class="series-strip crypto-strip" data-here="3 4 5 6" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Cipher, Exchange, Sign and Trust (boxes 3 to 6 of 6), all inside one SSH connection. Quantum: Exchange is hybrid by default, Sign is still classical. Before: TLS under the hood (module 64). After: the algorithm catalog (module 66).*

<div class="quiz" data-title="Retrieval: module 62" data-answer="2" markdown>

During an SSH connection, what does the server's host key do?

- It encrypts the session traffic
- It signs the key exchange, so you know who answered
- It is the shared secret both sides use

Right. A long-term key signs; a fresh exchange makes the traffic keys. That split is the same in TLS and SSH.

</div>

<div class="quiz" data-title="Retrieval: module 63" data-answer="2" markdown>

On Rocky 10, a `Ciphers` line for sshd only counts if its drop-in file sorts before which file?

- `50-redhat.conf`
- `40-redhat-crypto-policies.conf`
- `99-local.conf`

Right. The `40-` file includes the policy's SSH list, and sshd keeps the first value it reads.

</div>

<div class="quiz" data-title="Retrieval: module 62" data-answer="3" markdown>

What does "hybrid" mean in `mlkem768x25519-sha256`?

- ML-KEM is used only if X25519 fails
- The connection picks one of the two at random
- Both exchanges run, and both secrets are hashed into one key, so an attacker must break both

Right. A hybrid is at least as strong as the stronger of its two halves.

</div>

!!! abstract "What you'll learn"
    - Name SSH's three layers (transport, user-auth, connection) and say what each one proves.
    - Prove what SSH can do, may do and actually did with `ssh -Q`, `ssh -G`, `sshd -T` and `ssh -v`.
    - Explain who decides the algorithms on Rocky 10: the crypto policy, the drop-in order, and the client's "read last" rule.
    - Say exactly what is post-quantum in SSH on Rocky 10.0, 10.1, 10.2 and 10.3, and what is still classical.
    - Handle host keys safely: first-use trust, fingerprints, and the "host identification has changed" warning.
    - Replace "copy my key to 500 servers" with SSH certificates, and use an agent without lending it out.

## The big picture

### SSH in one sentence

> **SSH is three layers on one TCP connection: transport agrees on a key and proves the server, user-auth proves you, connection carries channels; and what a config file seems to say never beats what `sshd -T` and `ssh -v` prove.**

**Transport** is the first layer. It agrees on a fresh secret, proves the server is the one you expect, and then encrypts everything. **User-auth** runs inside that encrypted pipe and proves who you are. **Connection** carries your shell, file copies and tunnels as separate **channels** inside the same pipe. The last half of the sentence is the habit from module 63: a file shows what should happen, a command shows what did.

Click a layer to see what it does and which `ssh -v` line shows it.

<div class="layers" data-open="0" data-hint="Click a layer to see what it proves and the debug line that shows it." markdown>

<div class="layer" data-label="Connection layer" data-tag="channels" markdown>

[[promise:secrecy]]

**What it does:** carries many **channels** inside one encrypted pipe: your shell, an `scp` copy, a port forward, the agent. Each channel has a number. **Look for:** in `ssh -v` output, a line that mentions `channel 0` and `new session`. That is your shell starting.

</div>

<div class="layer" data-label="User-auth layer" data-tag="your key, your password" markdown>

[[promise:authenticity]]

**What it does:** proves who you are. Your key signs a challenge, or you type a password, or Kerberos vouches for you. It runs only after the pipe is encrypted, so a password never crosses the wire in clear. **Look for:** a line starting `Authentications that can continue:` (the methods the server offers) and a line starting `Authenticated to`, which names the method that worked.

</div>

<div class="layer" data-label="Transport layer" data-tag="kex, host key, cipher" markdown>

[[promise:agreement]] [[promise:authenticity]] [[promise:secrecy]] [[state:hybrid]]

**What it does:** agrees on a fresh key (**key exchange**, "kex"), checks the server's host key signature, then encrypts and protects every packet. On Rocky 10.1 and later the default key exchange is a post-quantum hybrid. **Look for:** lines containing `kex: algorithm:`, `kex: host key algorithm:` and `kex: server->client cipher:`.

</div>

</div>

Read it from the bottom up. Transport comes first and makes the encrypted pipe. User-auth runs inside the pipe. Connection uses the pipe for everything you actually want to do. If the transport layer fails, you never see a password prompt.

### The few things that solve most problems

| Question | Command | Line to read | Funnel level |
|---|---|---|---|
| What can this ssh binary do? | `ssh -Q kex` | every name it knows | Supported |
| What will my client offer to host X? | `ssh -G X` | `kexalgorithms`, `ciphers`, `macs` | Allowed |
| What will the server offer? | `sudo sshd -T` | the same keywords | Allowed |
| What did this connection use? | `ssh -v X` | `kex: algorithm:` | Used |
| Why is my `Ciphers` line ignored? | `sudo sshd -T` | `ciphers` still shows the policy list | Allowed |
| Is the host key the right one? | `ssh-keygen -lf FILE.pub` on the server | the `SHA256:` fingerprint | Outside the funnel: trust |

The last column is the **funnel** from module 63: supported, allowed, used. Each level can only narrow the one above it. Most SSH surprises are a level you did not check. The host key question sits outside the funnel: it is about whom you trust, not which algorithm runs.

### Words you'll see

| Term | Plain meaning |
|---|---|
| **KEXINIT** | The first message from each side: "here are all the algorithms I accept" |
| **Kex** | Key exchange: the step that makes the shared secret |
| **Hybrid key exchange** | Two exchanges at once, one post-quantum (ML-KEM) and one classical (X25519 or a NIST curve), hashed into one secret |
| **AEAD** | A cipher that encrypts and checks integrity in one step, such as AES-GCM; `ssh -v` then prints `MAC: <implicit>` |
| **ETM** | Encrypt-then-MAC: the MAC tags the ciphertext. Names end in `-etm@openssh.com` |
| **Host key** | The server's long-term key pair. It signs each key exchange |
| **known_hosts** | Your client's notebook of host keys it has accepted |
| **TOFU** | Trust on first use: you accept a host key the first time and check it after that |
| **Fingerprint** | A short hash of a public key, for comparing by eye: `SHA256:` plus 43 characters |
| **ssh-rsa** | Two things with one name: the RSA *key type*, and the old SHA-1 *signature*, which Rocky 10 turns off |
| **RequiredRSASize** | The smallest RSA key SSH accepts: 2048 bits on DEFAULT, 3072 on FUTURE |
| **User certificate, host certificate** | A public key signed by an SSH CA, with names and a validity window |
| **Principal** | A name written into a certificate: a user name or a host name |
| **KRL** | Key revocation list: a file of keys and certificates sshd must refuse |
| **Agent** | A small program that holds your unlocked private keys and signs on request |
| **ProxyJump** | Reaching a host through a jump host with `ssh -J`, end to end |
| **sk key** | A key that lives on a FIDO2 hardware token (`ed25519-sk`) |
| **sshd-session** | Since OpenSSH 9.8, the program that handles one connection; `sshd` only listens |
| **Strict kex** | A fix for the Terrapin attack: both sides refuse unexpected messages during key exchange |

## The core skill: prove what SSH really does

[[fence:in]] [[promise:agreement]]

SSH reads several config files, and the crypto policy feeds two of them. You cannot reliably work out the result by reading files. So ask SSH itself, at three levels.

<div class="funnel" data-focus="3" role="group" aria-label="SSH: supported, allowed, used" markdown>

1. **Supported:** what this ssh binary can do. `ssh -Q kex`
2. **Allowed:** what policy and config permit. `ssh -G localhost | grep '^kexalgorithms '` and `sudo sshd -T | grep '^kexalgorithms '`
3. **Used:** what this connection negotiated. `ssh -v localhost 2>&1 | grep 'kex: algorithm'`

</div>

*Each level can only narrow the one above it. Only the last command shows what actually happened.*

The rule for picking an algorithm is simple. Both sides send their list. **The client's first choice that the server also lists wins.** So the client's order matters most, and the server can only veto.

`ssh -Q kex` is the level people misread most. It lists what the binary was built with, including methods that no Rocky policy turns on. On Rocky 10, look for `sntrup761x25519-sha512` in that list: it is compiled in, but no Rocky 10 policy allows it, so it never appears in `ssh -G` or `sshd -T`.

The policy files are the one level we could capture: our Rocky 10.3 container image has the policy but no OpenSSH. This is the server's key exchange line with `DEFAULT`:

```console
$ update-crypto-policies --show
DEFAULT
$ grep ^KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config
KexAlgorithms mlkem768x25519-sha256,mlkem768nistp256-sha256,mlkem1024nistp384-sha384,curve25519-sha256,curve25519-sha256@libssh.org,ecdh-sha2-nistp256,ecdh-sha2-nistp384,ecdh-sha2-nistp521,diffie-hellman-group-exchange-sha256,diffie-hellman-group14-sha256,diffie-hellman-group16-sha512,diffie-hellman-group18-sha512
```

Three post-quantum hybrids come first, then classical elliptic curves, then classic finite-field Diffie-Hellman at the tail. `sudo sshd -T | grep '^kexalgorithms '` on a server with no overrides should print the same list after a lower-case keyword. If the two differ, something in `sshd_config.d` overrides the policy.

### Practice: which level answers the question?

`sudo sshd -T` lists `mlkem768x25519-sha256` first. A scanner connecting from an old appliance reports `curve25519-sha256`.

??? success "Answer"
    Both are right. The server allows the hybrid; the scanner's client did not offer it, so the first common method was `curve25519-sha256`. The used level depends on both ends. Check from a Rocky 10 client with `ssh -v`.

`/etc/crypto-policies/back-ends/openssh.config` starts its `KexAlgorithms` line with `mlkem768x25519-sha256`, but `ssh -G web01 | grep '^kexalgorithms '` starts with `curve25519-sha256`.

??? success "Answer"
    The allowed level on the client is not the policy file. Something read before the policy sets `KexAlgorithms`: a `Host web01` block in `~/.ssh/config`, an `-o` option, or an earlier file in `/etc/ssh/ssh_config.d/`. The client reads the policy last, so any of those wins. Find it with `grep -ri kexalgorithms ~/.ssh/config /etc/ssh/ssh_config.d/`.

Two Rocky 10.3 machines connect, and `ssh -v` prints `kex: algorithm: mlkem768nistp256-sha256` instead of `mlkem768x25519-sha256`.

??? success "Answer"
    At least one end runs the `FIPS` policy, which leaves X25519 out. If the client is on FIPS, its first choice is `mlkem768nistp256-sha256`. If only the server is, the client's first choice is missing there, and its second choice wins. Either way the session is still hybrid. Check with `update-crypto-policies --show` on both ends.

<div class="terminal-sim" data-title="Read SSH's rulebook" markdown>

<div class="task" data-expect="grep ^KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config||grep KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config" data-hint="grep for ^KexAlgorithms in /etc/crypto-policies/back-ends/opensshserver.config" markdown>

**Step 1.** Show the server's key exchange list from the policy.

```text
KexAlgorithms mlkem768x25519-sha256,mlkem768nistp256-sha256,mlkem1024nistp384-sha384,curve25519-sha256,curve25519-sha256@libssh.org,ecdh-sha2-nistp256,ecdh-sha2-nistp384,ecdh-sha2-nistp521,diffie-hellman-group-exchange-sha256,diffie-hellman-group14-sha256,diffie-hellman-group16-sha512,diffie-hellman-group18-sha512
```

</div>

<div class="task" data-expect="grep ^Ciphers /etc/crypto-policies/back-ends/openssh.config||grep Ciphers /etc/crypto-policies/back-ends/openssh.config" data-hint="The client's back-end file is openssh.config. grep for ^Ciphers." markdown>

**Step 2.** Show the client's cipher list. Which cipher comes first?

```text
Ciphers aes256-gcm@openssh.com,chacha20-poly1305@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr
```

</div>

<div class="task" data-expect="grep -c ^HostKeyAlgorithms /etc/crypto-policies/back-ends/openssh.config /etc/crypto-policies/back-ends/opensshserver.config" data-hint="Count ^HostKeyAlgorithms lines in both files with grep -c, client file first." markdown>

**Step 3.** Count the `HostKeyAlgorithms` lines in the client file and the server file.

```text
/etc/crypto-policies/back-ends/openssh.config:0
/etc/crypto-policies/back-ends/opensshserver.config:1
```

</div>

</div>

All three outputs were captured on Rocky 10.3, on `DEFAULT`. Step 2 says Rocky prefers `aes256-gcm@openssh.com`, so two Rocky 10 machines use it. Step 3 is a surprise worth remembering: the policy gives the **client** no host key order at all. The generator's own comment explains why: OpenSSH would otherwise ignore host keys you already have in `known_hosts`, and existing users would break. So your client's host key order is OpenSSH's built-in one.

<div class="quiz" data-answer="3" markdown>

`ssh -Q kex` on Rocky 10.3 lists `sntrup761x25519-sha512`. What does that tell you?

- Rocky uses it as its post-quantum key exchange
- The policy allows it, but ranks it last
- The binary can do it; whether it is allowed or used needs `ssh -G`, `sshd -T` and `ssh -v`

Right. `-Q` is the supported level only. On Rocky 10 no policy allows sntrup761, so it never reaches the allowed level.

</div>

## One connection, step by step

[[promise:agreement]] [[promise:authenticity]] [[promise:secrecy]]

Here is one login from a Rocky 10.3 client to a Rocky 10.3 server on `DEFAULT`, message by message. Step through it and watch the centre lane: it shows what someone recording the wire sees.

<div class="ladder" data-title="One SSH login, Rocky 10.3 DEFAULT on both ends" data-left="Client" data-right="Server" data-observer="Eve sees" data-reveal markdown>

<div class="msg" data-dir="right" data-label="Version banner + KEXINIT" data-seen="the software version and every list" markdown>
The client says which SSH version it speaks, then sends its lists: key exchange, host key types, ciphers, MACs. [[promise:agreement]]
</div>

<div class="msg" data-dir="left" data-label="Version banner + KEXINIT" data-seen="the server's version and lists" markdown>
The server sends its own lists. Each side now works out the same choice: the client's first pick that the server also lists.
</div>

<div class="msg" data-dir="right" data-label="Hybrid init: ML-KEM key + X25519 share" data-seen="both public parts" markdown>
For `mlkem768x25519-sha256`: an ML-KEM-768 encapsulation key (1,184 bytes) and an X25519 share (32 bytes), 1,216 bytes together. [[state:hybrid]]
</div>

<div class="msg" data-dir="left" data-label="Reply: shares, host key, signature" data-seen="the shares, the host key and the signature" markdown>
An ML-KEM ciphertext (1,088 bytes) plus the server's X25519 share (32 bytes), then the server's public host key and its signature over the exchange hash. Unlike TLS 1.3, SSH sends the host key in clear. [[promise:authenticity]] [[state:classical]]
</div>

<div class="divider" data-label="Both sides derive keys from K and H"></div>

<div class="msg" data-dir="both" data-label="NEWKEYS: switch on encryption" data-seen="a short message" markdown>
Each side says "new keys from here on". The client also checks the host key against `known_hosts` before it continues.
</div>

<div class="msg" data-dir="right" data-lock data-label="User-auth: public key + signature" data-seen="only ciphertext and packet sizes" markdown>
The client asks for the `ssh-userauth` service and proves it holds your private key by signing. The server answers with success. [[promise:authenticity]]
</div>

<div class="msg" data-dir="both" data-lock data-label="Channel 0: your shell" data-seen="only ciphertext and timing" markdown>
The connection layer opens a session channel and starts your shell. More channels can share the pipe. [[promise:secrecy]]
</div>

</div>

*In words: both sides announce their lists, run one hybrid key exchange in two messages, and the server signs it with its host key. After NEWKEYS everything is encrypted, including your login and your shell. An observer sees the versions, the lists, the host key and the sizes, never the keys or your typing.* The byte sizes come from Rocky's own library: we measured ML-KEM-768 and X25519 with OpenSSL 3.5.9 on Rocky 10.3, and the same 1,216 and 1,120 bytes appear in the TLS handshakes of module 64. We did not capture an SSH packet trace.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m65-hybrid-kex.svg"
</div>
<figcaption markdown>`mlkem768x25519-sha256` in five steps: two exchanges, one SHA-256, one signature.</figcaption>
</figure>

The figure shows the hybrid as two locks closed at once: ML-KEM and X25519 each make a secret, SHA-256 joins them into one key, and the host key signs the result.

??? question "Under the hood: from one secret to six keys"
    The key exchange ends with a shared secret **K** and an **exchange hash H**. H is a hash of everything said so far: both version strings, both KEXINIT lists, the host key and both shares. The host key signs H, which ties the server's identity to this exact exchange.

    For the hybrid methods, K is SHA-256 of the ML-KEM secret followed by the X25519 secret (32 bytes each). An attacker who breaks only one of the two still faces a hash of something they cannot know.

    SSH then derives six values from K and H, one per letter A to F: an IV and an encryption key for each direction, and an integrity key for each direction. The first H of a connection also becomes the **session ID**, which user-auth signs later. That is why a signature from one connection cannot be replayed in another. Long sessions rekey with a fresh exchange inside the existing pipe.

### Reading the names

Every name in an SSH list packs several jobs together. Here are two real names from Rocky 10.3's policy files.

<div class="decode" role="group" aria-label="mlkem768nistp256-sha256 decoded">
<span data-slot="kex" data-note="ML-KEM-768: the post-quantum KEM">mlkem768</span><span data-slot="kex" data-note="ECDH on NIST P-256: the classical half">nistp256</span>-<span data-slot="hash" data-note="joins the two secrets and hashes the exchange">sha256</span>
</div>

*Read as: the same hybrid idea as `mlkem768x25519-sha256`, but with the NIST curve P-256 as the classical half. The FIPS policy puts it first because it leaves Curve25519 out. Upstream OpenSSH does not ship it: Rocky's build adds it, so it works only when both ends have that addition.*

<div class="decode" role="group" aria-label="hmac-sha2-256-etm@openssh.com decoded">
<span data-slot="mac" data-note="keyed hash: the MAC">hmac</span>-<span data-slot="hash" data-note="the hash inside it">sha2-256</span>-<span data-slot="mode" data-note="encrypt-then-MAC">etm</span><span data-slot="param" data-note="named by OpenSSH, not an IETF name">@openssh.com</span>
</div>

*Read as: an HMAC with SHA-256 that tags the ciphertext, not the plaintext. It is only used with a non-AEAD cipher such as `aes256-ctr`. With `aes256-gcm@openssh.com` or `chacha20-poly1305@openssh.com` the cipher protects itself and `ssh -v` prints `MAC: <implicit>`.*

<div class="quiz" data-answer="2" markdown>

`ssh -v` prints `kex: server->client cipher: aes256-gcm@openssh.com MAC: <implicit>`. What does `<implicit>` mean?

- No integrity check: the data could be changed in transit
- The cipher is AEAD, so it encrypts and authenticates each packet itself
- The MAC is negotiated later, during user-auth

Right. GCM and ChaCha20-Poly1305 produce their own tag. A separate MAC would add nothing.

</div>

## Who decides the algorithms

[[fence:in]] [[promise:agreement]]

On a fresh Rocky 10 box you never set `Ciphers` or `KexAlgorithms`, yet sshd and ssh both have exact lists. They come from the crypto policy, through two generated files and two include lines.

```mermaid
flowchart TB
    accTitle: Who decides SSH algorithms on Rocky 10
    accDescr: The crypto policy generates one server file and one client file. sshd reads its file through an early drop-in, so only earlier drop-ins can override it. ssh reads its file last, inside a Match final block, so user config and command-line options override it.
    P["Crypto policy: DEFAULT, FUTURE, FIPS, LEGACY"] --> S["opensshserver.config"]
    P --> C["openssh.config"]
    E["Your 10- or 39- drop-in"] --> SD["sshd: first value wins"]
    S --> I["40- drop-in: Include"]
    I --> SD
    L["Your 50- or 60- drop-in"] -.->|"ignored for crypto"| SD
    U["~/.ssh/config and ssh -o"] --> CL["ssh: first value wins"]
    C --> M["Client drop-in: Match final, read last"]
    M --> CL
    classDef ignored stroke-dasharray: 4 4
    class L ignored
```

The server and the client do opposite things. On the **server**, the policy include sits in an early drop-in, so it usually wins and you must be earlier still. On the **client**, the policy include sits in a `Match final` block that is read last, so anything you set wins.

### The server: drop-ins in name order

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m63-dropin-order.svg"
</div>
<figcaption markdown>Rocky 10 server drop-ins in name order. The crypto include sits in `40-redhat-crypto-policies.conf`; the other defaults sit in `50-redhat.conf`.</figcaption>
</figure>

`/etc/ssh/sshd_config` starts with `Include /etc/ssh/sshd_config.d/*.conf`. sshd reads those files in name order and keeps the **first** value it meets for most keywords. A crypto keyword in `10-mine.conf` is read before the policy and wins. The same keyword in `60-mine.conf` comes after it and is silently ignored.

On a Rocky 10 server, look for yourself. This is a Rocky 10.3 cloud VM on 2026-12-07:

```console
$ sudo ls /etc/ssh/sshd_config.d/
40-redhat-crypto-policies.conf
50-cloud-init.conf
50-redhat.conf
```

cloud-init added its own `50-` file; a non-cloud install has only the other two. Now read the crypto one:

```bash
sudo ls -l /etc/ssh/sshd_config.d/  # (1)!
sudo cat /etc/ssh/sshd_config.d/40-redhat-crypto-policies.conf  # (2)!
```

1. Look for files owned by root with mode `-rw-------`. The directory itself is `0700`. An installer may add a file such as `01-permitrootlogin.conf`.
2. Look for one active line, `Include /etc/crypto-policies/back-ends/opensshserver.config`, and a comment warning that crypto changes in this or later files have no effect.

Use the decision tree when a setting "does nothing".

<div class="decision" markdown>

<div class="node" data-id="start" markdown>

**Is the keyword a crypto list?** (`Ciphers`, `MACs`, `KexAlgorithms`, `HostKeyAlgorithms`, `PubkeyAcceptedAlgorithms`, `CASignatureAlgorithms`, `RequiredRSASize`, `GSSAPIKexAlgorithms`)

<button data-goto="crypto">Yes</button> <button data-goto="other">No, something like PermitRootLogin</button>

</div>

<div class="node" data-id="crypto" markdown>

**Does your file's name sort before `40-redhat-crypto-policies.conf`?**

<button data-goto="early">Yes, for example 10-mine.conf</button> <button data-goto="late">No, for example 50- or 60-</button>

</div>

<div class="node" data-id="early" markdown>

**It wins,** as long as no even earlier file sets the same keyword. Prove it with `sudo sshd -T | grep '^ciphers '`, then `sudo sshd -t && sudo systemctl reload sshd`. Better still for a fleet: write a subpolicy (below), so every SSH program follows it.

</div>

<div class="node" data-id="late" markdown>

**It is ignored.** The policy set the value first. Rename it to `10-mine.conf` or `39-mine.conf`, or move the change into a subpolicy. `sudo sshd -T` will show the policy's list until you do.

</div>

<div class="node" data-id="other" markdown>

**Order matters only against other files that set the same keyword.** `50-redhat.conf` sets a few defaults (for example `UsePAM yes` and `X11Forwarding yes`), so `10-hardening.conf` from [module 17](17-security-hardening.md#configure-sshd-with-drop-ins) is early enough for everything. A few keywords, such as `HostKey` and `ListenAddress`, collect every value instead of keeping the first.

</div>

</div>

!!! version "Rocky 9 vs 10: which drop-in carries the crypto include"
    On **Rocky 10**, the server's crypto include has its own file, `40-redhat-crypto-policies.conf`, so a crypto override must sort before `40`. On **Rocky 9**, the include sits inside `50-redhat.conf`, so a `49-` file was early enough. Advice that says "anything below 50 works" is right for Rocky 9 and wrong for crypto keywords on Rocky 10. Rocky 9 also moved from OpenSSH 8.7 to 9.9 in a 2025-26 minor release, which brought the `sshd-session` split there too.

### The client: your settings win

The client reads `/etc/ssh/ssh_config`, which includes `/etc/ssh/ssh_config.d/*.conf`. Rocky's `50-redhat.conf` there wraps the policy include in a `Match final all` block, which is evaluated last. Because the client also keeps the first value, `~/.ssh/config`, `ssh -o` and earlier drop-ins all beat the policy. This is convenient for one awkward device. It also means a single line in a user's `~/.ssh/config` can turn post-quantum key exchange off for that user without any admin noticing. `ssh -G HOST` is how you find out.

### The clean way: a subpolicy scoped to SSH

[[fence:in]]

A drop-in changes one daemon. A **subpolicy** changes the rulebook, so sshd, the ssh client and libssh all follow it, and it survives package updates. The scope `@SSH` limits a rule to SSH. We tried this on Rocky 10.3: a two-line module that drops ChaCha20 from SSH only.

```ini title="/etc/crypto-policies/policies/modules/SSH-NO-CHACHA.pmod"
# Drop ChaCha20-Poly1305 from SSH only
cipher@SSH = -CHACHA20-POLY1305
```

```console
$ sudo update-crypto-policies --set DEFAULT:SSH-NO-CHACHA
Setting system policy to DEFAULT:SSH-NO-CHACHA
Note: System-wide crypto policies are applied on application start-up.
It is recommended to restart the system for the change of policies
to fully take place.
$ grep -H '^Ciphers' /etc/crypto-policies/back-ends/opensshserver.config /etc/crypto-policies/back-ends/openssh.config
/etc/crypto-policies/back-ends/opensshserver.config:Ciphers aes256-gcm@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr
/etc/crypto-policies/back-ends/openssh.config:Ciphers aes256-gcm@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr
$ grep -c -i chacha20 /etc/crypto-policies/back-ends/opensslcnf.config /etc/crypto-policies/back-ends/gnutls.config
/etc/crypto-policies/back-ends/opensslcnf.config:1
/etc/crypto-policies/back-ends/gnutls.config:1
```

ChaCha20 left both SSH files and the libssh file, and stayed in the OpenSSL and GnuTLS files, so TLS is untouched. Module 63 showed that `update-crypto-policies --set` restarts sshd for you, through `reload-cmds.sh`. On a Rocky 10.3 VM on 2026-12-07 we watched it happen: sshd's `MainPID` went from 1091 to 5213 across this `--set`, and `sshd -T` then listed the four ciphers without ChaCha20. Anything else that uses SSH needs a restart of its own. [Module 33](33-tls-and-crypto-policies.md#subpolicies-and-custom-modules) has the full `.pmod` grammar.

<!-- ev: m65cap pmod.sh (custom SSH-NO-CHACHA.pmod, update-crypto-policies --set, grep of back-ends) | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: an SSH-scoped subpolicy changes the SSH back-ends and nothing else"
    **Seen on:** Rocky 10.3 official container image, 2026-12-06. `update-crypto-policies --check` afterwards printed "The configured policy matches the generated policy". The libssh back-end also lost `chacha20-poly1305`.

    **Check it yourself:** create the module, run `sudo update-crypto-policies --set DEFAULT:SSH-NO-CHACHA`, then `sudo sshd -T | grep '^ciphers '`. Undo with `sudo update-crypto-policies --set DEFAULT` and delete the file.

## What each policy allows in SSH

[[fence:in]] [[promise:agreement]] [[promise:secrecy]]

The four base policies produce different SSH lists. These are the real lines from Rocky 10.3's generated server files. Pick a column on a phone to compare.

<div class="matrix" data-pick data-title="SSH key exchange by policy, Rocky 10.3 server file" markdown>

| Key exchange | LEGACY | DEFAULT | FUTURE | FIPS |
|---|---|---|---|---|
| `mlkem768x25519-sha256` | Preferred, first | Preferred, first | Preferred, first | Off |
| `mlkem768nistp256-sha256` | Allowed, second | Allowed, second | Allowed, second | Preferred, first |
| `mlkem1024nistp384-sha384` | Allowed, third | Allowed, third | Allowed, third | Allowed, second |
| `curve25519-sha256` | Allowed | Allowed, first classical | Off | Off |
| `ecdh-sha2-nistp256` | Allowed | Allowed | Off | Allowed, first classical |
| `diffie-hellman-group14-sha256` | Allowed, near the end | Allowed, near the end | Off | Allowed, near the end |
| `diffie-hellman-group14-sha1` | Allowed, last | Off | Off | Off |
| `sntrup761x25519-sha512` | Off, compiled in only | Off, compiled in only | Off, compiled in only | Off, compiled in only |

<div class="matrix__src" markdown>

- **`mlkem768x25519-sha256`**: the `KexAlgorithms` line of `opensshserver.config` under each policy. Re-check: `grep ^KexAlgorithms /etc/crypto-policies/back-ends/opensshserver.config`
- **`mlkem768nistp256-sha256`**: the same line. The FIPS column was captured with the FIPS policy set, then confirmed with `sshd -T` observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07.
- **`mlkem1024nistp384-sha384`**: the same line.
- **`curve25519-sha256`**: the same line. The `@libssh.org` alias follows it everywhere it appears.
- **`ecdh-sha2-nistp256`**: the same line; P-384 and P-521 follow it.
- **`diffie-hellman-group14-sha256`**: the same line; `group-exchange-sha256`, `group16-sha512` and `group18-sha512` sit beside it.
- **`diffie-hellman-group14-sha1`**: only in the LEGACY line, with `diffie-hellman-group-exchange-sha1`.
- **`sntrup761x25519-sha512`**: absent from every generated file, `DEFAULT:TEST-PQ` included. `ssh -Q kex` lists it because the binary is built with it.

</div>

</div>

The cipher and MAC lines change less. These are summaries of the same generated files; the full lists sit one `grep` away.

| Policy | Ciphers | MACs | RequiredRSASize |
|---|---|---|---|
| LEGACY | DEFAULT's list plus `aes256-cbc` and `aes128-cbc` | as DEFAULT | 2048 |
| DEFAULT | `aes256-gcm@openssh.com` first, then `chacha20-poly1305@openssh.com`, AES-CTR and AES-128-GCM | `hmac-sha2-256-etm@openssh.com` first, every ETM MAC before the non-ETM ones; HMAC-SHA1 and UMAC still allowed | 2048 |
| FUTURE | AES-256-GCM, ChaCha20-Poly1305, AES-256-CTR only | as DEFAULT without HMAC-SHA1 | 3072 |
| FIPS | AES-GCM and AES-CTR only, no ChaCha20 | SHA-2 HMACs only, no UMAC | 2048 |

`DEFAULT:NO-HMAC-SHA1`, new in 10.3, removes `hmac-sha1-etm@openssh.com` and `hmac-sha1` from SSH. Its one rule is not scoped, so it also drops HMAC-SHA1 from the TLS libraries; we saw that in the OpenSSL, GnuTLS and NSS files too. `GSSAPIKexAlgorithms` (Kerberos key exchange, see below) is present on DEFAULT and LEGACY and replaced by `GSSAPIKeyExchange no` on FUTURE and FIPS.

<!-- ev: captures/be/{LEGACY,DEFAULT,FUTURE,FIPS,DEFAULT_NO-HMAC-SHA1,DEFAULT_TEST-PQ}/opensshserver.config, generated with update-crypto-policies --set | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! freshness "As of 2026-12-06 on Rocky 10.3"
    Every cell above comes from the generated files of crypto-policies 20260811. These lists change with `crypto-policies` updates, usually at a minor release. Volatility: medium.

    **Re-check:** `grep -E '^(KexAlgorithms|Ciphers|MACs|RequiredRSASize)' /etc/crypto-policies/back-ends/opensshserver.config`

## Post-quantum SSH on Rocky 10

[[promise:agreement]] [[state:hybrid]] [[promise:authenticity]] [[state:classical]]

This is the most important section of the module. SSH has two public-key jobs, and post-quantum changed only one of them.

- **Key exchange is hybrid by default** since Rocky 10.1, whenever both ends support a hybrid. A recording of such a session cannot be decrypted later by a large quantum computer, as long as ML-KEM holds.
- **Host keys and user keys are still classical.** They are ECDSA, Ed25519 or RSA. That is acceptable for now, because a signature only has to resist forgery at the moment you connect, not for years afterwards.

### What changed in each Rocky 10 release

The OpenSSH version is 9.9p1 on every Rocky 10 release, with fixes backported. What moved is the crypto policy that feeds it.

| Release | SSH key exchange on DEFAULT | FUTURE and FIPS | Other SSH changes |
|---|---|---|---|
| 10.0 | Classical: `curve25519-sha256` first. Post-quantum only as a preview package with `DEFAULT:TEST-PQ` | Classical | `sshd-session` split, no `sshd-auth` |
| 10.1 | `mlkem768x25519-sha256` first, classical methods after it | FUTURE: the same hybrid first, classical still allowed. FIPS: no SSH hybrid yet | `NO-PQ` subpolicy added as the off switch |
| 10.2 | Two NIST-curve hybrids added in second and third place | FUTURE: hybrids only. FIPS: `mlkem768nistp256-sha256` first | libssh gets the ML-KEM hybrids |
| 10.3 | Unchanged from 10.2 | Unchanged from 10.2 | `NO-HMAC-SHA1` subpolicy added |

<!-- ev: rpm -q --changelog crypto-policies in the 10.3 image (captures/cp-changelog.txt: 20250424 "LEGACY/DEFAULT/FUTURE: enable hybrid ML-KEM", 20251126 "openssh: support mlkem768nistp256-sha256 and mlkem1024nistp384-sha384", 20251127 "FUTURE: disable kex other than KEM-ECDH", 20260216 "FIPS: allow NIST hybrid kexes for openssh" and "libssh: add mlkem768x25519-sha256", 20260708 "NO-HMAC-SHA1: introduce") mapped to minors by date; 10.3 row observed | our reading | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Our reading: release boundaries come from package changelog dates"
    **Seen on:** the `crypto-policies` changelog inside the Rocky 10.3 image, 2026-12-06. The entries are real, for example "openssh: support mlkem768nistp256-sha256 and mlkem1024nistp384-sha384" and "FUTURE: disable kex other than KEM-ECDH". Which minor release first shipped each one is our reading of the dates. The 10.3 row is what we observed.

    **Check it yourself:** `rpm -q --changelog crypto-policies | grep -E '^\*|openssh|libssh|kex|FUTURE' | head -30`

Because Rocky 10 is one major version that updates in place, a 10.0 box that runs `dnf update` gets the 10.3 lists. A running sshd keeps its old lists until it restarts; module 63 measured that rule for TLS.

### How big is a hybrid key exchange?

The hybrid costs bytes, not round trips. Here are the public parts each side sends, worked out from sizes we measured with Rocky's own OpenSSL.

<div class="barchart" data-scale="log" data-unit="bytes" data-mark="1460|One TCP segment of payload (typical)" data-title="Public key-exchange values in one SSH login" markdown>

| Piece | Bytes | Kind |
|-------|------:|------|
| Curve25519, client share | 32 | classic |
| ECDH on P-256, client share | 65 | classic |
| ML-KEM-768 + X25519, client share | 1,216 | hybrid |
| ML-KEM-768 + X25519, server share | 1,120 | hybrid |
| ML-KEM-768 + P-256, client share | 1,249 | hybrid |
| ML-KEM-1024 + P-384, client share | 1,665 | hybrid |

</div>

*The default hybrid sends about 38 times more key material than plain Curve25519, but it is still one message each way. It fits in one typical TCP segment; the largest hybrid is just over one.*

<!-- ev: m65cap sizes.py (EVP_PKEY keygen and encapsulate via ctypes on libcrypto 3.5.9) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: the sizes behind the chart"
    **Seen on:** Rocky 10.3 official container image, OpenSSL 3.5.9, 2026-12-06. Measured: ML-KEM-768 encapsulation key 1,184 bytes, ciphertext 1,088; ML-KEM-1024 key and ciphertext 1,568 each; both shared secrets 32 bytes; X25519 public value 32; P-256 point 65; P-384 point 97. Each hybrid row is the sum of its two halves (for example 1,184 + 32 = 1,216). The sums match the TLS key shares we captured in module 64.

    **Check it yourself:** compare with `ssh -vvv HOST 2>&1 | grep -i 'kex'` on a VM; the debug output names the method but not every byte count.

### Who meets whom: mixed fleets

The rule "client's first choice that the server also lists" decides whether a connection is post-quantum. This table is our reading of the published lists; we did not capture these connections.

| Client | Server | First method both list | Post-quantum? |
|---|---|---|---|
| Rocky 10.3, DEFAULT | Rocky 10.3, DEFAULT | `mlkem768x25519-sha256` | Yes, hybrid |
| Rocky 10.3, DEFAULT | Rocky 10.0 with original packages | `curve25519-sha256` | No |
| Rocky 10.3, DEFAULT | Rocky 9, DEFAULT | `curve25519-sha256` | No |
| Rocky 10.3, FIPS | Rocky 10.3, FIPS | `mlkem768nistp256-sha256` (observed in FIPS mode) | Yes, hybrid |
| Rocky 10.3, FIPS | Upstream OpenSSH 10.x | `ecdh-sha2-nistp256` | No: upstream lacks the NIST hybrids |
| Rocky 10.3, FUTURE | Rocky 9, DEFAULT | none | Refused: "no matching key exchange method found" |

The FIPS row surprises people: a FIPS client talking to a plain upstream OpenSSH server gets classical key exchange, because the NIST-curve hybrids it prefers are not in upstream OpenSSH.

### Will anyone warn you?

[[promise:agreement]]

Not your Rocky client. OpenSSH added a warning in version 10.1, and Rocky 10 has 9.9p1 without it. So a Rocky 10 client connecting to a Rocky 9 server is silent, and the session is classical. Newer clients do warn when the server offers no post-quantum method: any client built from OpenSSH 10.1 or later. They will warn about your Rocky 9 servers, Rocky 10.0 servers that were never updated, and Rocky 10 servers set to `DEFAULT:NO-PQ`.

<!-- ev: OpenSSH 10.1 release notes and openssh.com post-quantum page via research dossier; Rocky 10 openssh 9.9p1 patch list has no such option | stated | not captured, 2026-12-06 -->
!!! evidence "Stated by the project: OpenSSH 10.1 warns about non-post-quantum key exchange"
    **Seen on:** the OpenSSH 10.1 release notes, as summarised in our research. The warning text begins `** WARNING: connection is not using a post-quantum key exchange algorithm.` and the option `WarnWeakCrypto` in `ssh_config` controls it. We did not capture it, because the 10.3 image has no ssh client, and Rocky's 9.9p1 client does not have the option.

    **Check it yourself:** from a newer client, `ssh -v rocky9-host 2>&1 | grep -i -E 'kex: algorithm|post-quantum'`.

Silence is not proof. To test a server from any client, ask for the hybrid only and see whether the connection gets as far as a login prompt:

```bash
ssh -o KexAlgorithms=mlkem768x25519-sha256 server.example.lan true  # (1)!
ssh -v server.example.lan true 2>&1 | grep 'kex: algorithm'  # (2)!
```

1. If the server lacks the hybrid, this fails at once with a "no matching key exchange method found" error and lists the server's offer. If it reaches your normal login, the server supports it.
2. The method this connection really used. Look for `mlkem768x25519-sha256` (or `mlkem768nistp256-sha256` on FIPS).

### The off switch and its trap

`DEFAULT:NO-PQ` removes every hybrid and leaves the classical list. We captured its line: it starts at `curve25519-sha256`. Use it only for a device that breaks on large key exchange messages, and record why.

??? question "Why FUTURE:NO-PQ behaves strangely for SSH"
    FUTURE allows only the three hybrid exchanges. NO-PQ removes them. Together they leave an empty list. We generated this policy on Rocky 10.3: both SSH back-end files then have **no** `KexAlgorithms` line at all (`grep -c ^KexAlgorithms` prints 0 for both).

    Our reading of the generator explains it: it writes the line only when the list is not empty. With no line, the policy no longer controls SSH key exchange, and OpenSSH would fall back to its own compiled-in list, which is not FUTURE-grade. We did not test what sshd then negotiates. For TLS the same combination leaves `Groups =` empty, which module 68 covers. Treat `FUTURE:NO-PQ` as a combination to avoid.

### Why the signatures have not moved

[[state:classical]] [[promise:authenticity]]

The policy already lists ML-DSA for TLS. For SSH it cannot: OpenSSH 9.9p1 has no post-quantum key type. We checked the generated SSH files on Rocky 10.3 and found no `mldsa` entry anywhere, while the OpenSSL file has one. As of late 2026, post-quantum SSH signatures are still IETF drafts (reported names: `draft-sfluhrer-ssh-mldsa` and `draft-ietf-sshm-composite-sigs`), and no OpenSSH release ships them.

Size is part of the story. A host key signs every connection, and post-quantum signatures are much bigger.

<div class="barchart" data-scale="log" data-unit="bytes" data-title="Host key public keys and signatures" markdown>

| Piece | Bytes | Kind |
|-------|------:|------|
| Ed25519 public key | 32 | classic |
| Ed25519 signature | 64 | classic |
| RSA-3072 signature | 384 | classic |
| ML-DSA-65 public key | 1,952 | pq |
| ML-DSA-44 signature | 2,420 | pq |
| ML-DSA-65 signature | 3,309 | pq |

</div>

*An ML-DSA-65 signature is about 50 times bigger than an Ed25519 one. All six sizes were measured with Rocky 10.3's OpenSSL, which already has ML-DSA; OpenSSH simply has no way to use it yet.*

<div class="quiz" data-answer="2" markdown>

A manager reads "post-quantum SSH is on by default since Rocky 10.1". Which statement is correct?

- All SSH keys on Rocky 10.1 and later are quantum-safe
- The key exchange is a hybrid; host and user keys are still classical
- Rocky uses sntrup761, like upstream OpenSSH 9.x

Right. Only the exchange is post-quantum. Keys are ECDSA, Ed25519 or RSA, and sntrup761 is compiled in but never allowed by a Rocky 10 policy.

</div>

## Host keys and known_hosts

[[promise:authenticity]] [[state:classical]]

The host key proves the server is the one you met before. Rocky makes the host keys on first boot: the units `sshd-keygen@rsa`, `sshd-keygen@ecdsa` and `sshd-keygen@ed25519` (grouped in `sshd-keygen.target`) create any missing key in `/etc/ssh/`. Private keys are mode `0600`, public keys `0644`. RSA host keys are 3072 bits. On a machine in FIPS mode sshd skips the Ed25519 key and logs `Ed25519 keys are not allowed in FIPS mode, skipping /etc/ssh/ssh_host_ed25519_key`. `sshd -T` still lists the file as a `hostkey`, so read the journal, not only `sshd -T`.

### Trust on first use

<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m65-tofu.svg"
</div>
<figcaption>Each step adds one visit.</figcaption>
</figure>

<div class="step" data-title="First visit: write down the face" markdown>

Your client has never seen `web01`. It shows the host key's fingerprint and asks. If you answer `yes`, it writes the key into `~/.ssh/known_hosts`. This is the only moment an attacker in the middle could slip in, so compare the fingerprint with one you got another way.

```text title="Example (illustrative)"
The authenticity of host 'web01 (192.168.122.12)' can't be established.
ED25519 key fingerprint is SHA256:ojnnoh2D0Do1didctTjjJMzrAOA/oBsHKKAlcXQgD0g.
This key is not known by any other names.
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

</div>

<div class="step" data-title="Next visit: the face matches" markdown>

The server presents the same key. It matches the notebook, so there is no prompt at all. `ssh -v` shows a line containing `Host 'web01' is known and matches`.

</div>

<div class="step" data-title="The face changed: stop" markdown>

The same name now shows a different key. Either the server was rebuilt or someone is in the middle. OpenSSH refuses to continue and prints a banner of `@` signs with `WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!`. It names the line in `known_hosts` that holds the old key. Never just delete that line: first find out why the key changed.

</div>

</div>

In words: the first visit writes the server's key into `known_hosts`, a later visit with the same key passes in silence, and a different key under the same name stops the connection.

The prompt above is illustrative: the format is OpenSSH's, the fingerprint belongs to a key we generated for this page. On a Rocky 10.3 VM on 2026-12-07, a first connection with an empty `known_hosts` chose `kex: host key algorithm: ssh-ed25519`, even though the server also had ECDSA and RSA host keys, and `ssh -G` listed `ssh-ed25519` before every `ecdsa-sha2-*` name. Your prompt can still name another type if `known_hosts` already holds one. The policy does not set the client's host key order (you counted zero `HostKeyAlgorithms` lines in the drill), so the type comes from OpenSSH's built-in order and from what `known_hosts` already holds. Read which type the prompt names, and compare the fingerprint of that type. For automation, `-o StrictHostKeyChecking=accept-new` accepts unknown keys silently but still refuses changed ones. That is much safer than `StrictHostKeyChecking=no`, which accepts anything.

### A fingerprint is just a hash

[[promise:integrity]]

A `.pub` file has three fields: the key type, the key in Base64, and a comment. The fingerprint is SHA-256 of the decoded key, printed in Base64 without padding. You can compute it yourself:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub  # (1)!
python3 -c 'import base64,hashlib,sys; b=base64.b64decode(open(sys.argv[1]).read().split()[1]); print("SHA256:"+base64.b64encode(hashlib.sha256(b).digest()).decode().rstrip("="))' /etc/ssh/ssh_host_ed25519_key.pub  # (2)!
```

1. Prints the key size, the `SHA256:` fingerprint, the comment and the type in brackets, for example `(ED25519)`.
2. The same `SHA256:` value, computed by hand. If they match, you understand what a fingerprint is.

We ran the hash step on Rocky 10.3 against an Ed25519 key built in OpenSSH's format. The Base64 key is always 68 characters and always starts `AAAAC3NzaC1lZDI1NTE5`, which decodes to a length field plus the text `ssh-ed25519`. The fingerprint is always `SHA256:` plus 43 characters.

A `known_hosts` line is the same thing with a host name in front:

```text
web01.lab.example,192.168.122.12 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI…
@cert-authority *.lab.example ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI…
```

Read each line as: an optional marker (`@cert-authority` means "trust host certificates signed by this key", `@revoked` means "never accept this key"), then the host names and addresses, comma-separated and patterns allowed, then the key type and the key in Base64.

If `HashKnownHosts` is on, the hosts field is replaced by a hash that starts with `|1|`, so a stolen `known_hosts` does not list your servers. `ssh-keygen -F web01` still finds the line.

### Story: the host identification changed after a rebuild

**Symptom.** You reinstalled `web01` yesterday. Today `ssh web01` stops with the `@@@` banner and `Host key verification failed.`

**Evidence.** Ask your notebook and the server, separately:

```bash
ssh-keygen -F web01  # (1)!
ssh-keyscan -t ecdsa,ed25519 web01 | ssh-keygen -lf -  # (2)!
```

1. The old line or lines your client stored, with the line number.
2. The keys the server offers now, as fingerprints. Look for a different `SHA256:` value from the one you expected.

**Reasoning.** A reinstall runs `sshd-keygen` again, which makes brand-new host keys. That explains the change. It does not prove it: an attacker would produce the same symptom. The only proof is a fingerprint you get through a channel the attacker cannot touch.

**Fix.** On the server's console (or your cloud provider's serial console, or a configuration database you trust), run `sudo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. If it matches what `ssh-keyscan` showed, remove the old entry with `ssh-keygen -R web01` and connect again.

**Check.** `ssh web01` asks once, you compare, and the next login is silent. For a fleet, host certificates (below) remove this whole story.

## User authentication: proving it is you

[[promise:authenticity]] [[state:classical]]

After the pipe is encrypted, the server asks who you are. With a key, your client signs a challenge that includes the session ID, and the server checks the signature with the public key in `~/.ssh/authorized_keys`. [Module 17](17-security-hardening.md#keys-instead-of-passwords) sets this up; here is what the algorithms mean.

- **Ed25519** is the default type for `ssh-keygen` since OpenSSH 9.5, and the one to choose for new keys. It is not allowed in FIPS mode; use ECDSA P-256 there.
- **ECDSA** keys are allowed everywhere and come first in Rocky's server list.
- **RSA** keys still work, but only with SHA-2 signatures: `rsa-sha2-256` or `rsa-sha2-512`. They must be at least 2048 bits (3072 on FUTURE).

<!-- ev: capFIPS.txt (journalctl -u sshd, sshd -T, ssh -v, ssh -o KexAlgorithms=mlkem768x25519-sha256, ssh-keygen -t ed25519) | observed | Rocky 10.3 VM booted with fips=1, OpenSSH 9.9p1, 2026-12-07 -->
!!! evidence "Observed: SSH in real FIPS mode, and the Ed25519 lockout"
    **Seen on:** a Rocky 10.3 VM, OpenSSH 9.9p1, observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07.

    sshd refused Ed25519 at both ends of authentication. The journal showed:

    ```text
    sshd[1143]: main: sshd: Ed25519 keys are not allowed in FIPS mode, skipping /etc/ssh/ssh_host_ed25519_key
    sshd-session[2025]: userauth_pubkey: signature algorithm ssh-ed25519 not in PubkeyAcceptedAlgorithms [preauth]
    ```

    `sshd -T` listed only ECDSA and `rsa-sha2-*` types in `pubkeyacceptedalgorithms`. `ssh-keygen -t ed25519` printed `ED25519 keys are not allowed in FIPS mode` and exited 255. Key exchange stayed post-quantum: `sshd -T` offered `mlkem768nistp256-sha256,mlkem1024nistp384-sha384`, then the `ecdh-sha2-nistp*` methods and the DH groups, with no Curve25519 at all. `ssh -v localhost` showed `kex: algorithm: mlkem768nistp256-sha256` and `kex: host key algorithm: ecdsa-sha2-nistp256`. Forcing `-o KexAlgorithms=mlkem768x25519-sha256` failed with `no matching key exchange method found`.

    **What this means for you:** if your only login key is Ed25519, you are locked out after the FIPS reboot. Before rebooting, make an ECDSA P-256 key (`ssh-keygen -t ecdsa -b 256`) or an RSA key, add it to `authorized_keys`, and test a login with it.

The name `ssh-rsa` causes endless confusion. As a **key type**, it is the label on every RSA public key, old or new, and that is fine. As a **signature algorithm**, it means RSA with SHA-1, which OpenSSH 8.8 turned off by default in 2021. On Rocky 10 the SHA-1 signature is absent from every policy, LEGACY included. Your RSA key is not broken; only the SHA-1 way of signing with it is gone.

<div class="quiz" data-answer="3" markdown>

An old appliance only accepts `ssh-rsa` (SHA-1) signatures. Does any Rocky 10 base policy bring them back?

- Yes, `LEGACY`
- Yes, `DEFAULT:NO-PQ`
- No base policy does, LEGACY included, so plan to replace or isolate the appliance

Right. LEGACY on Rocky 10 re-enables CBC ciphers and SHA-1 key exchange for SSH, but never SHA-1 signatures. We counted `ssh-rsa` in the generated LEGACY server and client files on Rocky 10.3: zero in both. Forcing SHA-1 signatures back would take a custom subpolicy that we have not tested.

</div>

### Story: an old 1024-bit RSA key is refused

**Symptom.** A long-time user can no longer log in with their key after the server moved to Rocky 10. Password login still works.

**Evidence.** Look at the key and at the limit:

```bash
ssh-keygen -lf ~/.ssh/id_rsa.pub  # (1)!
ssh -G server.example.lan | grep '^requiredrsasize '  # (2)!
```

1. The first field is the key size in bits. Look for `1024`.
2. The client's limit: `requiredrsasize 2048` on DEFAULT. `sudo sshd -T` on the server shows the same.

**Reasoning.** Both ends enforce `RequiredRSASize`. A Rocky 10 client will not even offer the key, so the server may log no key attempt at all.

**Fix.** Make a new key: `ssh-keygen -t ed25519`, then install it with `ssh-copy-id` while password login still works.

**Check.** `ssh -v server.example.lan 2>&1 | grep 'Authenticated to'` names `publickey`, and `ssh-keygen -lf ~/.ssh/id_ed25519.pub` ends in `(ED25519)`.

### Hardware keys: FIDO2 tokens

[[promise:authenticity]] [[state:classical]]

Rocky's OpenSSH is built with FIDO2 support, so `ssh-keygen -t ed25519-sk` works with a USB security key out of the box. The private key never leaves the token, and each login needs a touch. That makes the key **phishing-resistant** and impossible to copy from a stolen laptop. It is still classical (Ed25519 inside the token). The `sk-` types (such as `sk-ssh-ed25519@openssh.com`) are allowed on DEFAULT and FUTURE and absent on FIPS: we checked the generated FIPS file and found no `sk-` entry.

!!! example "Try it (optional, needs a FIDO2 token with a PIN)"
    Not run for this page: no token and no OpenSSH in our container.

    ```bash
    ssh-keygen -t ed25519-sk -O resident -O verify-required -f ~/.ssh/id_ed25519_sk  # (1)!
    ssh-keygen -lf ~/.ssh/id_ed25519_sk.pub  # (2)!
    ```

    1. The file is only a handle; the private key stays on the token. `resident` stores a copy of the handle on the token, so `ssh-keygen -K` can fetch it on a new laptop.
    2. Look for `(ED25519-SK)` at the end. Install the `.pub` with `ssh-copy-id -i`, and every login waits for your PIN and a touch.

## SSH certificates: badges instead of key lists

[[promise:authenticity]]

A key in `authorized_keys` is a key you copied to one server. With 500 servers and 50 people, that is 25,000 copies, and removing a leaver means touching all of them. **SSH certificates** replace the copies with one trusted signer.

<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m65-badges.svg"
</div>
<figcaption markdown>One signing desk with two CA keys, one for users and one for hosts. The server trusts the user CA (`TrustedUserCAKeys`); the client trusts the host CA (`@cert-authority`).</figcaption>
</figure>

The figure shows two flows that cross. Your user certificate travels to the server, which checks it against the user CA key named by `TrustedUserCAKeys`. The server's host certificate travels to you, and your client checks it against an `@cert-authority` line in `known_hosts`.

An SSH certificate is not X.509. It is a small OpenSSH format with a key ID, one or more **principals** (the user or host names it is valid for), a validity window, and options such as "no port forwarding". `ssh-keygen` makes and reads them.

```bash
ssh-keygen -t ed25519 -f user_ca  # (1)!
ssh-keygen -s user_ca -I alice@lab -n alice -V +1d ~/.ssh/id_ed25519.pub  # (2)!
ssh-keygen -L -f ~/.ssh/id_ed25519-cert.pub  # (3)!
```

1. The CA is just a key pair. Protect its private half like a root password; in production, keep it offline or in a hardware token.
2. Sign Alice's public key: key ID `alice@lab`, principal `alice`, valid for one day. The result is `~/.ssh/id_ed25519-cert.pub`, which `ssh` picks up automatically next to the key.
3. Read it back. Look for `Type: ssh-ed25519-cert-v01@openssh.com user certificate`, the `Principals:` list, and the `Valid:` window.

On each server, one line trusts the CA: `TrustedUserCAKeys /etc/ssh/user_ca.pub` in a drop-in. Any user whose certificate is valid and names their login as a principal gets in, with no `authorized_keys` entry. Lab 4 does this end to end.

For hosts, sign the host key with `-h` (`sudo ssh-keygen -s host_ca -I web01 -h -n web01.lab.example -V +52w /etc/ssh/ssh_host_ed25519_key.pub`), point sshd at the result with `HostCertificate`, and give clients one `@cert-authority *.lab.example` line. No more first-use prompts, and no more "host identification has changed" after a rebuild, as long as the new key is signed.

??? question "Revoking: KRLs and short lifetimes"
    A certificate is valid until it expires, even if the person leaves. Short lifetimes (hours or a day, issued by an automated signer) make revocation rarely needed. Otherwise use a **key revocation list (KRL)**: `ssh-keygen -k -f /etc/ssh/revoked_keys alice-cert.pub` builds one, `RevokedKeys /etc/ssh/revoked_keys` in sshd refuses anything in it, and `ssh-keygen -Q -f /etc/ssh/revoked_keys KEYFILE` tests a key. Deploy it carefully: if that file is missing or unreadable, sshd refuses all public key logins.

<div class="quiz" data-answer="3" markdown>

You add `TrustedUserCAKeys /etc/ssh/ca.pub` on every server. What changes for clients connecting to those servers?

- Clients now trust the servers' host certificates without a prompt
- Nothing, until each user also adds the CA to `known_hosts`
- Users with a valid user certificate from that CA can log in; host trust is unchanged

Right. `TrustedUserCAKeys` is a server setting about users. Clients trust host certificates through an `@cert-authority` line in `known_hosts`.

</div>

## The agent: lend the signature, not the car

[[promise:authenticity]]

An **agent** holds your unlocked private keys in memory and signs on request, so you type your passphrase once. `ssh-add` loads keys into it, and the socket named by `SSH_AUTH_SOCK` is how programs reach it. Rocky's `openssh-clients` ships user units `ssh-agent.socket` and `ssh-agent.service`; a desktop session may already run an agent of its own, so check `echo $SSH_AUTH_SOCK` first.

The danger is **forwarding**. `ssh -A` makes your agent reachable from the remote host while you are connected.

<figure class="cfig cfig--pair" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m65-car.svg"
</div>
<div class="cfig__art">
--8<-- "includes/crypto/m65-jump.svg"
</div>
<figcaption markdown>Left: `ssh -A` lends your car keys to the jump host. Right: `ssh -J` drives through the gate yourself.</figcaption>
</figure>

On the left, root on the jump host can use the forwarded socket to make your agent sign as you, for any server your key opens, for as long as you stay connected. On the right, one SSH session runs from your laptop to the target, the jump host only relays encrypted bytes, and nothing there leads back to your agent.

!!! analogy "Think of it like lending your car"
    Agent forwarding is handing your car keys to the valet at the jump host. The valet cannot copy the keys, but while you are inside, they can drive your car anywhere. ProxyJump is driving through the gate yourself: the gatekeeper opens the barrier and never touches the keys.

    **Where it breaks:** a valet is one person. Root on a shared jump host may be many people, or malware, and you cannot see them driving. You only find out from the logs of the servers they visited.

Use the agent with limits:

```bash
ssh-add -t 1h ~/.ssh/id_ed25519  # (1)!
ssh-add -c ~/.ssh/id_ed25519  # (2)!
ssh-add -h jump.lab.example -h 'jump.lab.example>db.lab.example' ~/.ssh/id_ed25519  # (3)!
ssh -J jump.lab.example db.lab.example  # (4)!
```

1. The key leaves the agent after one hour.
2. Ask before every use. This needs a graphical askpass helper to show the question; on a text-only VM, skip it.
3. Destination constraints (OpenSSH 8.9 and later): the key may be used to reach `jump`, and from `jump` to `db`, nowhere else. Both hosts must already be in your `known_hosts`.
4. ProxyJump: the safe default. No agent forwarding at all.

<div class="quiz" data-answer="2" markdown>

You connect with `ssh -A jump`. What can root on `jump` do?

- Copy your private key file to their own machine
- Ask your agent to sign logins as you, while your connection stays open
- Nothing, because the agent only answers your own terminal

Right. The key never leaves your laptop, but the signatures do. Prefer `ssh -J`, and if you must forward, constrain the key with `ssh-add -h`.

</div>

## Inside the server: privilege separation

[[promise:secrecy]]

Since OpenSSH 9.8 the listening `sshd` no longer handles logins itself. For each connection it starts `sshd-session`, which splits again into a small root **monitor** and an unprivileged child that talks to the network. A bug in the code that parses hostile input lands in a process with no root powers. Rocky 10 has `/usr/sbin/sshd` and `/usr/libexec/openssh/sshd-session`. It does not have `sshd-auth`, the further split in upstream OpenSSH 10.0.

```mermaid
flowchart TB
    accTitle: sshd privilege separation on Rocky 10
    accDescr: systemd starts sshd, the listener. For each connection sshd starts sshd-session as a root monitor, which starts a second sshd-session running as the user. That one talks to the network and starts the user's shell.
    A["systemd"] --> B["sshd: listener, root"]
    B --> C["sshd-session: alice [priv], root monitor"]
    C --> D["sshd-session: alice@pts/0, runs as alice"]
    D --> E["bash"]
```

The tree reads top down: one listener, then a root monitor per connection, then an unprivileged child that owns the network and your shell. [Module 06](06-processes-and-signals.md#seeing-the-tree-with-pstree) shows the same tree in `pstree`, and `ps -o pid,user,args -C sshd-session` prints both lines with their users.

Rocky also adds **GSSAPI key exchange**: in a Kerberos realm, the key exchange itself can be authenticated by Kerberos instead of a host key. That is what the `GSSAPIKexAlgorithms` line in the policy controls. [Module 26](26-centralized-identity.md#kerberos-in-plain-english) explains Kerberos.

??? question "Terrapin and strict kex"
    In late 2023 researchers showed the Terrapin attack (CVE-2023-48795). An attacker in the middle could delete a few messages at the very start of the encrypted phase without being noticed, which could switch off some protections. It mattered for `chacha20-poly1305@openssh.com` and for ETM MACs with CBC ciphers.

    The fix is **strict kex**: both sides reset their packet counters at NEWKEYS and refuse any unexpected message during the key exchange. Upstream OpenSSH added it in 9.6, so Rocky 10's 9.9p1 has it. It protects only when both ends support it. An old client or appliance without strict kex is still exposed when it uses the affected modes.

## Worked stories

### The scanner still reports chacha20

**Symptom.** A compliance scanner flags `chacha20-poly1305@openssh.com` on your Rocky 10.3 servers. You added `Ciphers aes256-gcm@openssh.com,aes256-ctr` in `/etc/ssh/sshd_config.d/60-ciphers.conf` and restarted sshd. The next scan reports the same thing.

**Evidence.** `sudo sshd -T | grep '^ciphers '` still prints the policy's list, with `chacha20-poly1305@openssh.com` second. `sudo ls /etc/ssh/sshd_config.d/` shows your `60-ciphers.conf` sorting after `40-redhat-crypto-policies.conf`.

**Reasoning.** sshd keeps the first `Ciphers` value. The `40-` file set it from the policy before your file was read.

**Fix.** For one server, rename the file to `10-ciphers.conf` and run `sudo sshd -t && sudo systemctl reload sshd`. For a fleet, use the `SSH-NO-CHACHA` subpolicy from earlier: it also fixes the ssh client and libssh, and it survives updates.

**Check.** `sudo sshd -T | grep '^ciphers '` no longer lists ChaCha20, and the rescan is clean. ChaCha20 itself is not weak; scanners often flag it for the old Terrapin issue, which strict kex already fixes.

### FUTURE locked me out of the old switch

**Symptom.** You set `FUTURE` on your admin workstation. Now `ssh admin@switch01` fails at once with `no matching key exchange method found`. Every Rocky 10 server still works.

**Evidence.**

```bash
ssh -G switch01 | grep '^kexalgorithms '  # (1)!
ssh -v switch01 2>&1 | grep -i 'their offer'  # (2)!
```

1. Only the three `mlkem…` names. FUTURE allows nothing else.
2. The error line ends with the switch's own list after `Their offer:`. Look for classical names only, such as `ecdh-sha2-nistp256`.

**Reasoning.** The switch has no post-quantum method, and FUTURE has nothing else, so there is no common choice.

**Fix.** The client reads the policy last, so a per-host block in `~/.ssh/config` wins:

```text title="~/.ssh/config"
Host switch01
    KexAlgorithms ecdh-sha2-nistp256
```

If the switch's host key is RSA with 2048 bits, FUTURE's `RequiredRSASize 3072` refuses it next; add `RequiredRSASize 2048` to the same block. Or return the workstation to `DEFAULT`, which still prefers the hybrids.

**Check.** `ssh -v switch01 2>&1 | grep 'kex: algorithm'` names `ecdh-sha2-nistp256` for this host only, and `ssh -G otherhost | grep '^kexalgorithms '` still shows the three hybrids.

??? question "Diagnose it: your turn"
    A monitoring server on Rocky 10.3 logs into 40 hosts every minute with a script. After a reinstall of the monitoring server, the script hangs on every host. Run by hand, `ssh host1` shows a question that ends in `(yes/no/[fingerprint])?`. The admin wants to add `-o StrictHostKeyChecking=no` to the script. What is really going on, and what is the better fix?

    ??? success "Answer"
        The reinstall gave the monitoring server an empty `~/.ssh/known_hosts`, so every host is "first use" again and the script waits for an answer. `StrictHostKeyChecking=no` would also accept a changed or forged key, forever. Better: rebuild `known_hosts` from a trusted source (`ssh-keyscan` from inside the trusted network, compared with fingerprints from your inventory), or use `accept-new`, which accepts unknown keys but still refuses changed ones. Best for 40 hosts: host certificates and one `@cert-authority` line.

## Labs

!!! lab "Lab 1: Funnel drill"

    - **Tier** A: one Rocky 10 VM, sudo
    - **Status** Tested partly
    - **Time** about 20 minutes
    - **Hardware** any Rocky 10 VM with `openssh-server` running
    - **Tested on** Rocky 10.3 official container, 2026-12-06: the policy-file steps were captured. Steps 1 and 3, and the `ssh -G` and `sshd -T` lines of step 2, were run on a Rocky 10.3 VM (openssh 9.9p1) on 2026-12-07; the `requiredrsasize` line was not grepped there
    - **Promise** [[promise:agreement]]

    **Goal:** Check SSH at all three funnel levels and catch the one name that is supported but never allowed.

    1. Supported: what the binary can do.

        ```bash
        ssh -V  # (1)!
        ssh -Q kex | grep -E 'mlkem|sntrup'  # (2)!
        ```

        1. Look for `OpenSSH_9.9p1` and the OpenSSL version after it.
        2. Look for `sntrup761x25519-sha512` beside the `mlkem` names. Write down which `mlkem` names your binary lists.

    2. Allowed: the rulebook, then the effective lists on both sides.

        ```bash
        grep -E '^(KexAlgorithms|Ciphers|MACs|RequiredRSASize)' /etc/crypto-policies/back-ends/opensshserver.config  # (1)!
        ssh -G localhost | grep -E '^(kexalgorithms|ciphers|macs|hostkeyalgorithms) '  # (2)!
        sudo sshd -T | grep -E '^(kexalgorithms|ciphers|macs|requiredrsasize) '  # (3)!
        ```

        1. The policy's server file. This line is the one we captured on 10.3.
        2. The client's view. `hostkeyalgorithms` here is OpenSSH's built-in order, not the policy's.
        3. The server's view. The algorithm lists should match the first command's, with lower-case keywords.

    3. Used:

        ```bash
        ssh -v localhost true 2>&1 | grep -E 'kex: algorithm|host key algorithm|cipher:|Authenticated'
        ```

    **Check your work:** `sntrup761x25519-sha512` appears in step 1 and nowhere in steps 2 and 3. Step 3 names `mlkem768x25519-sha256` and `aes256-gcm@openssh.com` with `MAC: <implicit>`. On our VM, step 1 printed `OpenSSH_9.9p1, OpenSSL 3.5.9 29 Sep 2026`, and `ssh -Q kex` listed `sntrup761x25519-sha512`, `sntrup761x25519-sha512@openssh.com`, `mlkem768x25519-sha256`, `mlkem768nistp256-sha256` and `mlkem1024nistp384-sha384`. Both `ssh -G` and `sshd -T` started their `kexalgorithms` line with the three `mlkem` names, then `curve25519-sha256`, and the `ciphers` line read `aes256-gcm@openssh.com,chacha20-poly1305@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr`. Step 3 printed:

    ```text
    debug1: kex: algorithm: mlkem768x25519-sha256
    debug1: kex: host key algorithm: ssh-ed25519
    debug1: kex: server->client cipher: aes256-gcm@openssh.com MAC: <implicit> compression: none
    debug1: kex: client->server cipher: aes256-gcm@openssh.com MAC: <implicit> compression: none
    Authenticated to localhost ([::1]:22) using "publickey".
    ```

    **Clean up:** nothing changed. Keep the output for your dossier.

!!! lab "Lab 2: The ignored cipher line"

    - **Tier** A: one Rocky 10 VM, sudo, console access in case you lock sshd
    - **Status** Tested
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 cloud VM, 2026-12-07, as root: all three steps and the clean up ran as shown. The subpolicy file was first captured in a Rocky 10.3 container, 2026-12-06
    - **Promise** [[promise:secrecy]]

    **Goal:** Watch a late drop-in get ignored and an early one win, then do it properly with a subpolicy.

    1. Add a late drop-in and test it:

        ```bash
        echo 'Ciphers aes256-ctr' | sudo tee /etc/ssh/sshd_config.d/60-test.conf
        sudo chmod 600 /etc/ssh/sshd_config.d/60-test.conf
        sudo sshd -t && sudo sshd -T | grep '^ciphers '  # (1)!
        ```

        1. `sshd -t` checks syntax. The `ciphers` line still shows the policy's list. Our run: `ciphers aes256-gcm@openssh.com,chacha20-poly1305@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr`. The `aes256-ctr` line was ignored.

    2. Rename it so it sorts first, and test again:

        ```bash
        sudo mv /etc/ssh/sshd_config.d/60-test.conf /etc/ssh/sshd_config.d/10-test.conf
        sudo sshd -T | grep '^ciphers '  # (1)!
        ```

        1. Now `ciphers aes256-ctr`. `sshd -T` reads the files fresh; the running daemon would need a reload to use it.

    3. Extension: remove the drop-in with `sudo rm /etc/ssh/sshd_config.d/10-test.conf` and get the same kind of change from the rulebook. Create `/etc/crypto-policies/policies/modules/SSH-NO-CHACHA.pmod` as shown in "The clean way" above, then watch sshd's process ID while you set it:

        ```console
        $ systemctl show -p MainPID --value sshd
        1091
        $ sudo update-crypto-policies --set DEFAULT:SSH-NO-CHACHA
        Setting system policy to DEFAULT:SSH-NO-CHACHA
        Note: System-wide crypto policies are applied on application start-up.
        It is recommended to restart the system for the change of policies
        to fully take place.
        $ systemctl show -p MainPID --value sshd
        5213
        $ sudo sshd -T | grep '^ciphers '
        ciphers aes256-gcm@openssh.com,aes256-ctr,aes128-gcm@openssh.com,aes128-ctr
        $ cat /usr/share/crypto-policies/reload-cmds.sh
        systemctl try-reload-or-restart bind.service 2>/dev/null || :
        systemctl try-restart ipsec.service 2>/dev/null || :
        systemctl try-restart sshd.service 2>/dev/null || :
        ```

        The new process ID shows `--set` restarted sshd for you, despite the note. `try-restart` means "only if it is running". BIND, Libreswan and sshd are the only services on that list; httpd, nginx and the rest still need their own restart.

    **Check your work:** step 1 shows the policy list, step 2 shows only `aes256-ctr`, step 3 shows a new sshd process ID and the policy list without `chacha20-poly1305@openssh.com`.

    ??? success "What just happened?"
        sshd keeps the first value. The `40-` drop-in includes the policy, so only earlier files and the policy itself can change crypto lists. The subpolicy changed the rulebook for every SSH program at once.

    **Clean up:** `sudo rm -f /etc/ssh/sshd_config.d/10-test.conf /etc/ssh/sshd_config.d/60-test.conf`; `sudo update-crypto-policies --set DEFAULT`; `sudo rm /etc/crypto-policies/policies/modules/SSH-NO-CHACHA.pmod`; `sudo systemctl reload sshd`; confirm with `sudo sshd -T | grep '^ciphers '`. On our VM it printed the full list again, with `chacha20-poly1305@openssh.com` second.

!!! lab "Lab 3: Host key changed"

    - **Tier** B: two Rocky 10 VMs, `vm1` (client) and `vm2` (server), console access to `vm2`
    - **Status** Tested
    - **Time** about 20 minutes
    - **Hardware** two VMs on one network
    - **Tested on** two Rocky 10.3 cloud VMs, 2026-12-07, as root: every step ran; the output below is from that run, trimmed
    - **Promise** [[promise:authenticity]]

    **Goal:** Trigger the "host identification has changed" warning on purpose and resolve it the safe way.

    1. On `vm2`'s console, record the true fingerprints:

        ```console
        $ for f in /etc/ssh/ssh_host_*_key.pub; do sudo ssh-keygen -lf "$f"; done
        256 SHA256:73o2VBA+IK6QBqga2gkNFML4LCN9LM4vpyomH+wNJ68 root@crypto-lab-952 (ECDSA)
        256 SHA256:ZLelpZQWAC0Mbr33oD204GLobOxRUl9eO8Z48vIhkqs root@crypto-lab-952 (ED25519)
        3072 SHA256:wa7iVN/Vc5hAUMRKCiC3K4ieb3Sb1wJqnbsMBmwjVmE root@crypto-lab-952 (RSA)
        ```

    2. On `vm1`, run `ssh vm2` once and compare the prompt's fingerprint with step 1 before you type `yes`. Note which key type it names. Ours ended with `Warning: Permanently added 'vm2' (ED25519) to the list of known hosts.`: a Rocky 10.3 client stores the server's `ssh-ed25519` key. Then, on `vm2`, replace the host keys, as a reinstall would:

        ```bash
        sudo rm /etc/ssh/ssh_host_*_key /etc/ssh/ssh_host_*_key.pub
        sudo ssh-keygen -A  # (1)!
        sudo restorecon -v /etc/ssh/ssh_host_*  # (2)!
        sudo systemctl restart sshd
        for f in /etc/ssh/ssh_host_*_key.pub; do sudo ssh-keygen -lf "$f"; done
        ```

        1. Creates every missing default host key type. Ours printed `ssh-keygen: generating new host keys: RSA ECDSA ED25519`. Rocky's `sshd-keygen@` units do the same at first boot.
        2. Gives the new files the SELinux label sshd expects. This is not optional: on our VM it printed six lines like `Relabeled /etc/ssh/ssh_host_ed25519_key from unconfined_u:object_r:etc_t:s0 to unconfined_u:object_r:sshd_key_t:s0`. Keys made by hand from a shell get `etc_t`, the wrong label.

    3. On `vm1`, run `ssh vm2` and read the banner. Ours, trimmed:

        ```text
        @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
        @    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @
        @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
        IT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!
        Someone could be eavesdropping on you right now (man-in-the-middle attack)!
        It is also possible that a host key has just been changed.
        The fingerprint for the ED25519 key sent by the remote host is
        SHA256:ZpkN4DZizEEo1eNQN8cPUkmegTm/8wS9Unx2uFawQUc.
        Please contact your system administrator.
        Add correct host key in /root/.ssh/known_hosts to get rid of this message.
        Offending ED25519 key in /root/.ssh/known_hosts:1
        Host key for vm2 has changed and you have requested strict checking.
        Host key verification failed.
        ```

        Then resolve it:

        ```bash
        ssh-keygen -F vm2  # (1)!
        ssh-keyscan -t ecdsa,ed25519 vm2 | ssh-keygen -lf -  # (2)!
        ssh-keygen -R vm2  # (3)!
        ssh vm2 true
        ```

        1. The old entry and its line number: `# Host vm2 found: line 1`.
        2. The new keys as fingerprints. Ours: `256 SHA256:zI1og7sh... vm2 (ECDSA)` and `256 SHA256:ZpkN4DZi... vm2 (ED25519)`. Compare them with step 2's console output, not with each other.
        3. Removes the old entry. Ours printed `/root/.ssh/known_hosts updated.` and `Original contents retained as /root/.ssh/known_hosts.old`.

    **Check your work:** the fingerprints from `ssh-keyscan` match `vm2`'s console output from step 2. After `ssh-keygen -R`, `ssh vm2 true` asks once (or, with `accept-new`, prints `Permanently added`), and the next run is silent. Both exited 0 on our VMs.

    ??? success "What just happened?"
        You played both the rebuild and the careful admin. The client cannot tell a rebuild from an attack; only a fingerprint fetched through another channel can. That is the unknown box of this module.

    **Clean up:** nothing to undo; `vm2` simply has new host keys. Remove `vm1`'s `~/.ssh/known_hosts.old` if you like.

!!! lab "Lab 4: A user CA"

    - **Tier** A: one Rocky 10 VM, sudo, console access
    - **Status** Tested
    - **Time** about 25 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 cloud VM, 2026-12-07, as root: every step ran. We signed the principal `root` instead of `$USER`, and connected with `-o BatchMode=yes` so a fallback to a password could not hide a failure
    - **Promise** [[promise:authenticity]]

    **Goal:** Log in with a certificate and no `authorized_keys` entry.

    1. Make a CA and sign your own key:

        ```bash
        mkdir -p ~/lab65 && cd ~/lab65
        ssh-keygen -t ed25519 -f ~/lab65/user_ca -N '' -C lab65-user-ca  # (1)!
        [ -f ~/.ssh/id_ed25519 ] || ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519
        ssh-keygen -s ~/lab65/user_ca -I "$USER@lab" -n "$USER" -V +1d ~/.ssh/id_ed25519.pub
        ssh-keygen -L -f ~/.ssh/id_ed25519-cert.pub  # (2)!
        ```

        1. No passphrase, lab only. A real CA key is protected and kept offline.
        2. Look for `user certificate`, your login under `Principals:`, and a `Valid:` window of one day.

        Our run, as root (trimmed):

        ```text
        Signed user key /root/.ssh/id_ed25519-cert.pub: id "root@lab" serial 0 for root valid from 2026-12-07T15:16:00 to 2026-12-08T15:17:45
        /root/.ssh/id_ed25519-cert.pub:
                Type: ssh-ed25519-cert-v01@openssh.com user certificate
                Public key: ED25519-CERT SHA256:ZNmd23yXkg0uNTXpvTP+tKin8PnwDQ8o5XX2arJh/mw
                Signing CA: ED25519 SHA256:LGtNuTSMesNvQrH7/PMlnT9e7rWpI72hZw6UCqzYIkc (using ssh-ed25519)
                Key ID: "root@lab"
                Serial: 0
                Valid: from 2026-12-07T15:16:00 to 2026-12-08T15:17:45
                Principals: 
                        root
                Critical Options: (none)
                Extensions: 
                        permit-X11-forwarding
                        permit-agent-forwarding
                        permit-port-forwarding
                        permit-pty
                        permit-user-rc
        ```

        The window starts a minute or two in the past on purpose, so a slightly slow server clock does not reject a fresh certificate.

    2. Tell sshd to trust the CA:

        ```bash
        sudo install -m 644 ~/lab65/user_ca.pub /etc/ssh/user_ca.pub
        echo 'TrustedUserCAKeys /etc/ssh/user_ca.pub' | sudo tee /etc/ssh/sshd_config.d/20-user-ca.conf
        sudo chmod 600 /etc/ssh/sshd_config.d/20-user-ca.conf
        sudo sshd -t && sudo systemctl reload sshd
        ```

    3. Take your key out of `authorized_keys` and log in:

        ```bash
        [ -f ~/.ssh/authorized_keys ] && mv ~/.ssh/authorized_keys ~/.ssh/authorized_keys.lab65
        ssh -v localhost true 2>&1 | grep -E 'ED25519-CERT|Authenticated to'  # (1)!
        ```

        1. Look for a line offering an `ED25519-CERT` key and a line `Authenticated to localhost` using `publickey`. Ours:

            ```text
            debug1: Offering public key: /root/.ssh/id_ed25519 ED25519-CERT SHA256:ZNmd23yXkg0uNTXpvTP+tKin8PnwDQ8o5XX2arJh/mw
            debug1: Server accepts key: /root/.ssh/id_ed25519 ED25519-CERT SHA256:ZNmd23yXkg0uNTXpvTP+tKin8PnwDQ8o5XX2arJh/mw
            Authenticated to localhost ([::1]:22) using "publickey".
            ```

    **Check your work:** the login succeeds with no `authorized_keys` file. `sudo sshd -T | grep '^trustedusercakeys '` prints `trustedusercakeys /etc/ssh/user_ca.pub`.

    **Clean up:** `[ -f ~/.ssh/authorized_keys.lab65 ] && mv ~/.ssh/authorized_keys.lab65 ~/.ssh/authorized_keys`; `sudo rm /etc/ssh/sshd_config.d/20-user-ca.conf /etc/ssh/user_ca.pub`; `sudo systemctl reload sshd`; `rm -r ~/lab65 ~/.ssh/id_ed25519-cert.pub`.

!!! lab "Lab 5: Use an agent safely"

    - **Tier** B: two Rocky 10 VMs (`jump` and `target`), or one VM used as both
    - **Status** Tested partly
    - **Time** about 15 minutes
    - **Hardware** any Rocky 10 VMs
    - **Tested on** Rocky 10.3 cloud VM, 2026-12-07, as root: the unit files were listed, and step 2 ran with a private agent from `eval $(ssh-agent -s)` and a 300-second limit. `systemctl --user` in step 1 and the jump host in step 3 were not run
    - **Promise** [[promise:authenticity]]

    **Goal:** Run an agent with a time limit, then reach a second host through a jump host without forwarding the agent.

    1. Find or start an agent:

        ```bash
        echo "$SSH_AUTH_SOCK"  # (1)!
        systemctl --user enable --now ssh-agent.socket  # (2)!
        export SSH_AUTH_SOCK=$XDG_RUNTIME_DIR/ssh-agent.socket
        ```

        1. If this prints a path, an agent is already running (a desktop session often has one). Skip the next two lines.
        2. Rocky's packaged per-user agent, started on first use. `rpm -ql openssh-clients` lists `/usr/lib/systemd/user/ssh-agent.socket` and `ssh-agent.service`. On our VM `systemctl --global is-enabled ssh-agent.socket ssh-agent.service` printed `disabled` and `indirect`: nothing starts it until you enable the socket. Without a user session (a bare `su` or `sudo -i` shell), use `eval $(ssh-agent -s)` instead.

    2. Load a key for one hour and list it:

        ```bash
        ssh-add -t 1h ~/.ssh/id_ed25519
        ssh-add -l
        ```

        Our run used `-t 300` and printed `Identity added: /root/.ssh/id_ed25519 (root@crypto-lab-951)`, `Lifetime set to 300 seconds`, then `256 SHA256:ZNmd23yX... root@crypto-lab-951 (ED25519)`.

    3. Reach `target` through `jump`, with no forwarding:

        ```bash
        ssh -J jump target 'echo "agent on target: ${SSH_AUTH_SOCK:-none}"'  # (1)!
        ```

        1. Prints `agent on target: none`. Your key worked end to end, and nothing on either host can use your agent.

    **Check your work:** `ssh-add -l` shows your key; the ProxyJump command prints `none`. For contrast, `ssh -A jump 'echo $SSH_AUTH_SOCK'` prints a socket path on `jump`: that is the door you just avoided.

    **Clean up:** `ssh-add -D` removes all keys from the agent. `systemctl --user disable --now ssh-agent.socket` if you enabled it.

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| A `Ciphers` line in `50-` or `60-` does nothing | `40-redhat-crypto-policies.conf` set it first | Use `10-` to `39-`, or a subpolicy; prove with `sudo sshd -T` |
| A user turned PQ off without telling anyone | A `KexAlgorithms` line in `~/.ssh/config`; the client reads the policy last | `ssh -G HOST` shows the effective list |
| Locked out after the FIPS reboot | Your key is Ed25519; FIPS mode refuses `ssh-ed25519` | Authorize an ECDSA P-256 or RSA key before rebooting; fix from the console |
| FIPS client to an upstream OpenSSH server is classical | The NIST-curve hybrids are not in upstream OpenSSH | Accept it, or use a Rocky server; check with `ssh -v` |
| Old RSA key silently not offered | `RequiredRSASize 2048` on both ends | `ssh-keygen -t ed25519` |
| `StrictHostKeyChecking=no` in scripts | Fixing a first-use prompt the dangerous way | `accept-new`, a trusted `known_hosts`, or host certificates |
| `ssh -A` to a shared jump host | Root there can use your agent | `ssh -J`, or `ssh-add -h` constraints |

## Add to your dossier

!!! example "Dossier entry"
    Create `~/crypto-dossier/65-ssh.md`. For each command below, paste the command, its output, today's date and one line saying what it means.

    1. `rpm -q openssh openssh-server openssh-clients; update-crypto-policies --show`: the SSH build and the rulebook.
    2. `sudo sshd -T | grep -E '^(kexalgorithms|ciphers|macs|hostkeyalgorithms|requiredrsasize) '`: what the server allows.
    3. `ssh -v localhost true 2>&1 | grep -E 'kex: algorithm|host key algorithm|cipher:'`: what one connection used.
    4. `ls /etc/ssh/sshd_config.d/`: every drop-in, and one sentence on whether any of them sorts before `40-` and sets a crypto keyword.
    5. `for f in /etc/ssh/ssh_host_*_key.pub; do ssh-keygen -lf "$f"; done`: the host key fingerprints, to compare with clients later.
    6. One sentence: which of this server's SSH jobs are post-quantum today, and which are still classical.

    **A good entry proves:** the key exchange your server really used, the files that decide it, and the fingerprints a client should expect.

## Cheat sheet

| Command | What it does |
|---------|--------------|
| `ssh -Q kex` | Key exchange methods this binary supports (also `-Q cipher`, `-Q mac`, `-Q key`) |
| `ssh -G HOST` | The client's effective settings for HOST, after every config file |
| `sudo sshd -T` | The server's effective settings, after every drop-in |
| `ssh -v HOST` | Debug output: look for `kex: algorithm:` and `Authenticated to` |
| `sudo update-crypto-policies --set DEFAULT:NO-PQ` | Turn post-quantum key exchange off (record why) |
| `ssh -o KexAlgorithms=mlkem768x25519-sha256 HOST true` | Test whether a server supports the hybrid |
| `ssh-keygen -lf FILE.pub` | Show a key's size, fingerprint and type |
| `ssh-keygen -F HOST` and `ssh-keygen -R HOST` | Find and remove a `known_hosts` entry |
| `ssh-keygen -s CA -I ID -n NAME -V +1d KEY.pub` | Sign a user key; add `-h` for a host key |
| `ssh-add -t 1h KEY` | Load a key into the agent for one hour |
| `ssh -J JUMP TARGET` | Reach TARGET through JUMP without forwarding the agent |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

What are SSH's three layers, and what does each prove or carry?

Transport: agrees on a key, proves the server, encrypts. User-auth: proves you. Connection: carries channels (shell, copies, tunnels).

</div>

<div class="card" markdown>

On Rocky 10, why is a `Ciphers` line in `60-mine.conf` ignored?

`40-redhat-crypto-policies.conf` includes the policy first, and sshd keeps the first value. Use `10-` to `39-`, or a subpolicy.

</div>

<div class="card" markdown>

What is post-quantum in SSH on Rocky 10.1 and later, and what is not?

Key exchange: hybrid (`mlkem768x25519-sha256` first on DEFAULT). Host and user keys: still classical (ECDSA, Ed25519, RSA).

</div>

<div class="card" markdown>

Is an RSA key broken on Rocky 10?

No. Only the SHA-1 signature `ssh-rsa` is off. The same key signs with `rsa-sha2-256` or `rsa-sha2-512`, if it has at least 2048 bits.

</div>

<div class="card" markdown>

`TrustedUserCAKeys` or `@cert-authority`: which side, which certificates?

`TrustedUserCAKeys`: on the server, for user certificates. `@cert-authority`: in the client's `known_hosts`, for host certificates.

</div>

<div class="card" markdown>

Why prefer `ssh -J` over `ssh -A`?

With `-A`, root on the remote host can use your agent while you are connected. With `-J`, the jump host only relays encrypted bytes.

</div>

<div class="card" markdown>

Which SSH key exchange does the `FIPS` policy put first on Rocky 10.2 and 10.3, and why not `mlkem768x25519-sha256`?

`mlkem768nistp256-sha256`. FIPS leaves X25519 out, so its hybrids use the NIST curves P-256 and P-384.

</div>

<div class="card" markdown>

What do `DEFAULT:NO-PQ` and `FUTURE:NO-PQ` do to SSH key exchange?

`DEFAULT:NO-PQ` drops the three hybrids and starts at `curve25519-sha256`. `FUTURE:NO-PQ` leaves no `KexAlgorithms` line at all, so the policy stops controlling SSH key exchange. Avoid it.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - SSH is three layers on one TCP connection: transport (key, server proof, encryption), user-auth (you), connection (channels).
    - Prove, do not read: `ssh -Q` is supported, `ssh -G` and `sudo sshd -T` are allowed, `ssh -v` is used. The client's first choice that the server lists wins.
    - On Rocky 10 the crypto policy decides SSH's lists. Server overrides must sort before `40-redhat-crypto-policies.conf`; on the client, user config wins because the policy is read last. A `@SSH`-scoped subpolicy is the clean fleet-wide change.
    - Key exchange is a post-quantum hybrid by default since Rocky 10.1 (`mlkem768x25519-sha256`), with NIST-curve hybrids from 10.2 and first on FIPS. FUTURE allows only hybrids. sntrup761 is compiled in and never allowed. Rocky's 9.9p1 client never warns when a session is classical.
    - Host and user keys are still classical. OpenSSH 9.9p1 has no post-quantum key type, and post-quantum SSH signatures are still drafts.
    - Host keys are trusted on first use: compare fingerprints out of band, use `accept-new` for automation and host certificates for fleets. RSA keys still work with SHA-2 signatures and at least 2048 bits.
    - Agents sign, they do not hand out keys. Prefer `ssh -J` to `ssh -A`, and limit keys with `ssh-add -t` and `-h`.

!!! unknown "What nobody outside the project can tell you"
    - The fingerprint a host *should* have. No file, scanner or policy can tell you that. Only a channel you already trust can: the server's console, your inventory system, or a signed host certificate.
    - When Rocky's OpenSSH will offer post-quantum host and user keys. The IETF drafts are not finished and no OpenSSH release has them. Not public.
    - Not tested by us: the `systemctl --user` agent and the jump host in Lab 5, anything on a `fips=1` VM beyond the FIPS box above, a real OpenSSH 10.1 client's warning, and what sshd negotiates under `FUTURE:NO-PQ`. The policy files, the subpolicy, the changelog and the key sizes were captured on Rocky 10.3, and Labs 1 to 4 ran on Rocky 10.3 VMs on 2026-12-07 (a 10.3 client stores the server's `ssh-ed25519` key on first contact).

## Go deeper

- [[man:ssh(1)]] [[man:sshd(8)]] [[man:ssh_config(5)]] [[man:sshd_config(5)]] [[man:ssh-keygen(1)]] [[man:ssh-agent(1)]] [[man:ssh-add(1)]] [[man:crypto-policies(7)]]
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html): when each feature arrived, from FIDO keys to the post-quantum defaults and the 10.1 warning.
- [OpenSSH and post-quantum cryptography](https://www.openssh.com/pq.html): the upstream project's own explanation of why key exchange moved first.
- [OpenSSH certificate format (PROTOCOL.certkeys)](https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.certkeys): the exact fields inside a user or host certificate.
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy sources and the OpenSSH generator behind every matrix cell on this page.
- [RFC 4253: the SSH transport layer](https://www.rfc-editor.org/rfc/rfc4253) and [RFC 8332: RSA with SHA-2 in SSH](https://www.rfc-editor.org/rfc/rfc8332): the standards behind the ladder and the `rsa-sha2` names.
- [NIST FIPS 203 (ML-KEM)](https://csrc.nist.gov/pubs/fips/203/final): the post-quantum half of every hybrid on this page.
- [Rocky Linux documentation](https://docs.rockylinux.org/): release notes for each Rocky 10 minor release.
- Related modules: [17 · Security Hardening](17-security-hardening.md#ssh-hardening) for everyday sshd settings, [33: Subpolicies and custom modules](33-tls-and-crypto-policies.md#subpolicies-and-custom-modules), [63 · Rocky's crypto stack](63-rockys-crypto-stack.md) for the restart rule and the policy fence, [64 · TLS under the hood](64-tls-under-the-hood.md) for the same hybrid in TLS, and [68 · Post-quantum on Rocky](68-post-quantum-on-rocky.md) for the migration plan.

**Next:** [66 · The algorithm catalog](66-the-algorithm-catalog.md)
