---
title: Security Hardening
description: Turn a default Rocky Linux install into a hardened server, layer by layer, with patching, SSH, sudo, crypto policies, auditing, file integrity and compliance scanning, and prove each control works.
---

# 17 · Security Hardening

<ul class="module-meta">
  <li>⏱ ~3 hours</li>
  <li>6 labs</li>
  <li>Builds on: 03 · Users, Groups and sudo, 12 · Firewalls with firewalld, 16 · SELinux</li>
  <li>Verified: Rocky 10.3 policy files and TLS handshakes, 2026-12-06 (crypto policy section)</li>
</ul>

A new server goes on the internet at 10:00. By 10:05 its SSH port is being hammered by password-guessing bots, and by next week a critical OpenSSL advisory will be published. Security is not one setting you switch on; it is a set of small, boring, verifiable habits stacked on top of each other. In this module you will build that stack on Rocky Linux 10 and, just as important, learn how to *prove* each layer is doing its job.

!!! abstract "What you'll learn"
    - Explain hardening in one sentence: independent locks, each with a command that proves it's on.
    - Read a proof command's output and tell whether a control really works, and what overrides it if not.
    - Explain defense in depth and map Rocky's security tools onto it.
    - Find and apply security updates by advisory (`RLSA`) and severity, and automate them.
    - Harden SSH with keys and drop-in config, and verify the effective settings.
    - Keep sudo tidy, and lock out password guessers with faillock or fail2ban.
    - Read and change the system-wide crypto policy, prove that SSH and TLS prefer post-quantum hybrid key exchange on Rocky 10.3, and know which policy switches lock you out.
    - Record security-relevant events with auditd and detect file tampering with AIDE.
    - Scan a system against a CIS or STIG profile with OpenSCAP, and know when fapolicyd and USBGuard help.

## The big picture

### Hardening in one sentence

Here is the whole idea:

> **Stack small, independent locks so an attacker has to beat all of them, and for every lock, run the one command that proves it's really on.**

Everything in this module is either a lock or a proof.

- A **lock** (a **control**) is one setting or tool that blocks or limits something: a closed port, key-only SSH, a patched library, SELinux.
- A **proof** is the command that shows the lock is actually working on *this* machine right now: `ss -tulpn`, `sshd -T`, `dnf needs-restarting`, `getenforce`. A lock you set but never proved is a guess.
- **Watchers** (auditd and AIDE) are a special kind of lock: they don't block anything, they tell you when something got through or changed.

No single control stops every attack. A firewall does not help once an attacker has a valid password; SELinux does not help if you never install the patch for a remote exploit. **Defense in depth** means stacking independent layers so that each one catches what the others miss, and an attacker must beat *all* of them.

```mermaid
flowchart TB
    ATK["Attacker"] --> L1["Network: firewalld,<br/>few open ports"]
    L1 --> L2["Access: SSH keys, no root login,<br/>faillock / fail2ban"]
    L2 --> L3["System: patches, minimal packages,<br/>strong crypto policy"]
    L3 --> L4["Containment: SELinux, sudo rules,<br/>systemd sandboxing, fapolicyd"]
    L4 --> DATA["Your data and services"]
    L1 -.-> DET["Detection: auditd, AIDE, journal"]
    L2 -.-> DET
    L3 -.-> DET
    L4 -.-> DET
    DET -.-> COMP["Verification: OpenSCAP reports"]
```

Read it left to right: each layer reduces what reaches the next. The dotted lines are just as important: **detection** tells you when a layer was bypassed, and **verification** tells you the layers are still configured the way you think.

Click through the layers to see which Rocky tool covers each one and where this course explains it.

<div class="layers" data-hint="Click a layer to see the tools that cover it." data-open="0" markdown>

<div class="layer" data-label="Network exposure" data-tag="module 12" markdown>

**Goal:** expose as little as possible. Only the ports that must be reachable are open, and only to the networks that need them.

**Tools:** `firewalld` zones and rich rules, `ss -tulpn` to see what listens. See [Firewalls with firewalld](12-firewalld.md).

</div>

<div class="layer" data-label="Authentication" data-tag="SSH, faillock" markdown>

**Goal:** make it hard to log in as someone you are not. Keys instead of passwords, no direct root login, lockouts for guessers.

**Tools:** `sshd` drop-ins, `ssh-keygen`, `pam_faillock`, `fail2ban` (EPEL).

</div>

<div class="layer" data-label="Privilege" data-tag="sudo" markdown>

**Goal:** people and services get only the rights they need. Admin actions are attributable to a named person.

**Tools:** `sudo` and `/etc/sudoers.d/`, groups. See [Users, Groups and sudo](03-users-groups-and-sudo.md).

</div>

<div class="layer" data-label="Software and crypto" data-tag="dnf, crypto-policies" markdown>

**Goal:** no known holes, nothing installed that is not needed, no weak algorithms.

**Tools:** `dnf updateinfo`, `dnf upgrade --security`, `dnf-automatic`, `update-crypto-policies`, minimal installs.

</div>

<div class="layer" data-label="Containment" data-tag="module 16" markdown>

**Goal:** if a service is compromised, the damage stays inside it.

**Tools:** SELinux, `systemd` sandboxing options, `fapolicyd`, `USBGuard`. See [SELinux](16-selinux.md).

</div>

<div class="layer" data-label="Detection and verification" data-tag="auditd, AIDE, OpenSCAP" markdown>

**Goal:** notice when something changes or goes wrong, and prove the other layers are in place.

**Tools:** `auditd` with `ausearch`/`aureport`, AIDE, the journal, `oscap` with the SCAP Security Guide.

</div>

</div>

### The few locks that stop most attacks

You can spend weeks on hardening. These five locks, with their proofs, stop the large majority of real attacks on a Linux server. Do them first.

| Lock | Why it matters | The change | The proof |
|---|---|---|---|
| **1. Fewer doors** | Every listening service is something to attack | Disable and remove what the server doesn't need | `sudo ss -tulpn` shows only intended ports |
| **2. Patched** | Most compromises use known holes that already have a fix | `sudo dnf upgrade --security`, then `dnf-automatic` | `dnf updateinfo list --security` is empty and `dnf needs-restarting -r` says no reboot is needed |
| **3. Keys, not passwords** | Bots guess passwords all day | `/etc/ssh/sshd_config.d/10-hardening.conf` with `PasswordAuthentication no`, `PermitRootLogin no` | `sudo sshd -T` shows `passwordauthentication no` and `permitrootlogin no` |
| **4. Contained** | A hijacked service should stay stuck in its own room | SELinux enforcing, narrow sudo rules | `getenforce` prints `Enforcing`; `sudo -l -U <user>` shows only what you meant |
| **5. Watched** | You need to know when something got through | Audit rules and an AIDE baseline | `sudo auditctl -l` lists your rules; `sudo aide --check` runs clean |

And one loop for every control in the module:

```mermaid
flowchart TB
    A["Pick a lock<br/>(from the table or a benchmark)"] --> B["Change it the supported way<br/>(drop-in file, tool, not the packaged file)"]
    B --> C["Run its proof command"]
    C --> D{"Does the proof show<br/>the lock is on?"}
    D -- "Yes" --> E["Save the output as evidence.<br/>Next lock."]
    D -- "No" --> F["Something else wins<br/>(earlier drop-in, old process,<br/>another tool). Find it."]
    F --> B
```

### Words you'll see

| Word | Plain meaning |
|---|---|
| **control** | One lock: a setting or tool that blocks, limits or records something |
| **defense in depth** | Stacking independent controls so one failing doesn't expose everything |
| **attack surface** | Everything an attacker can reach: open ports, installed software, accounts |
| **CVE** | A public, numbered vulnerability: `CVE-`, a year and a number |
| **RLSA** | A Rocky Linux Security Advisory: an update that fixes one or more CVEs |
| **drop-in** | A small config file in a `.d/` directory that adds to or overrides the main config |
| **effective configuration** | What a program actually uses after merging all its files. The thing to prove |
| **crypto policy** | One system-wide setting that decides which encryption algorithms every library allows |
| **subpolicy** | A small add-on to a crypto policy, written after a colon: `DEFAULT:NO-HMAC-SHA1` |
| **hybrid key exchange** | Classical key agreement and post-quantum ML-KEM run together. The session key stays safe if either one holds |
| **auid** | The audit UID: who originally logged in, even after `sudo` |
| **baseline** | A saved snapshot of "how it looked when it was good", used by AIDE |
| **profile** / **benchmark** | A published list of required settings (CIS, STIG) that OpenSCAP checks |

## Proving a control: read the proof, not the config file

This is the core skill of the module. A config file tells you what someone *asked for*. A proof command tells you what the system is *actually doing*. They often differ, because another file wins, a process is still running old code, or a tool overrode your setting.

The template is the same every time:

> **"I set `<lock>`. The proof command `<command>` says `<value>`. Is that what I set? If not, what else is winning?"**

### Practise: is the lock really on?

Each case shows a lock someone set and the output of its proof. Decide whether the lock works before opening the answer.

**Case A.** You installed the OpenSSL security update an hour ago.

```console
$ sudo dnf needs-restarting -s
sshd.service
httpd.service
```

??? success "Answer A"
    **Not yet.** The new library is on disk, but `sshd` and `httpd` still have the old one loaded in memory. Until you restart them, they are as vulnerable as before the update. Restart those services (and reboot if `-r` says the kernel changed). See "Keeping patched".

**Case B.** You wrote `/etc/ssh/sshd_config.d/90-hardening.conf` with `PermitRootLogin no` and reloaded sshd.

```console
$ ls /etc/ssh/sshd_config.d/
01-permitrootlogin.conf  40-redhat-crypto-policies.conf  50-redhat.conf  90-hardening.conf
$ sudo sshd -T | grep '^permitrootlogin '
permitrootlogin yes
```

??? success "Answer B"
    **No.** Drop-ins are read in alphabetical order and, for most options, the first value wins. `01-permitrootlogin.conf` sorts first and says `yes`. Rename yours to sort earlier (`00-` or `10-`, and remove the old file), reload, and run `sshd -T` again. See "SSH hardening".

**Case C.** You're on Rocky 10.3 with the `DEFAULT` crypto policy and want to know whether SSH uses post-quantum key exchange. A colleague shows you this:

```console
$ update-crypto-policies --show
DEFAULT
$ grep '^KexAlgorithms' /etc/crypto-policies/back-ends/openssh.config | cut -d, -f1-4
KexAlgorithms mlkem768x25519-sha256,mlkem768nistp256-sha256,mlkem1024nistp384-sha384,curve25519-sha256
```

??? success "Answer C"
    **Not proven yet.** The policy is `DEFAULT`, and the rulebook's SSH file lists the hybrid post-quantum `mlkem768x25519-sha256` first. But that file is the config, not the proof. A user's `~/.ssh/config` or an early sshd drop-in can override it, and an old server silently falls back to `curve25519-sha256`. The proof is the connection itself: `ssh -v HOST true 2>&1 | grep 'kex: algorithm'` must name `mlkem768x25519-sha256`. See "Post-quantum key exchange on Rocky 10".

Notice the pattern. When a proof disagrees with what you set, the cause is almost always one of three things: **another file wins** (drop-in order), **old code is still running** (restart or reboot), or **another tool set it** (tuned, a compliance remediation, a second timer). Look for those before assuming the setting itself is broken.

## Start small: minimal installs and unused services

Every installed package is code that might have a vulnerability, and every running service is a door. The cheapest hardening is to not have the thing at all. Rocky's "Minimal Install" environment is a good base for servers; add only what the server's job requires.

First, find out what is running and listening:

```console
$ systemctl list-unit-files --type=service --state=enabled
UNIT FILE                    STATE   PRESET
auditd.service               enabled enabled
chronyd.service              enabled enabled
cockpit.socket               enabled enabled
crond.service                enabled enabled
firewalld.service            enabled enabled
NetworkManager.service       enabled enabled
rsyslog.service              enabled enabled
sshd.service                 enabled enabled
…
$ sudo ss -tulpn
Netid State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
udp   UNCONN 0      0          127.0.0.1:323       0.0.0.0:*     users:(("chronyd",pid=812,fd=5))
tcp   LISTEN 0      128          0.0.0.0:22        0.0.0.0:*     users:(("sshd",pid=1023,fd=3))
tcp   LISTEN 0      4096               *:9090            *:*     users:(("systemd",pid=1,fd=58))
```

Port 9090 is **Cockpit**, the web console, activated through a socket by systemd. If you do not use it, turn it off and close its firewall service. If a package is not needed at all, remove it:

```console
$ sudo systemctl disable --now cockpit.socket
Removed '/etc/systemd/system/sockets.target.wants/cockpit.socket'.
$ sudo firewall-cmd --permanent --remove-service=cockpit && sudo firewall-cmd --reload
success
success
$ sudo dnf remove telnet-server       # example: anything you do not need
```

`systemctl mask` goes one step further and makes a unit impossible to start, even as a dependency. See [systemd and Services](07-systemd-and-services.md).

## Keeping patched

Most real-world compromises use **known** vulnerabilities for which a fix already exists. Patching quickly is the single most effective control on this page.

When Rocky ships a security fix, the Rocky project publishes a **Rocky Linux Security Advisory** with an ID like `RLSA-2026:1234`, and lists it on the [Rocky Linux errata site](https://errata.rockylinux.org/). Each advisory has a **severity** (Critical, Important, Moderate, Low) and lists the **CVEs** it fixes. (A **CVE** is a public, numbered vulnerability: `CVE-`, the year and a number.) DNF downloads this metadata along with the repositories, so you can ask questions about it. The advisory IDs, CVE numbers and versions below are illustrative; yours will differ.

```console
$ dnf updateinfo summary
Updates Information Summary: available
    5 Security notice(s)
        2 Important Security notice(s)
        3 Moderate Security notice(s)
    3 Bugfix notice(s)
    1 Enhancement notice(s)
$ dnf updateinfo list --security
RLSA-2026:1234 Important/Sec.  openssl-libs-1:3.5.9-2.el10_3.x86_64
RLSA-2026:1234 Important/Sec.  openssl-1:3.5.9-2.el10_3.x86_64
RLSA-2026:1251 Important/Sec.  kernel-6.12.0-211.8.1.el10_3.x86_64
RLSA-2026:1260 Moderate/Sec.   libxml2-2.12.5-9.el10_3.x86_64
…
$ dnf updateinfo info RLSA-2026:1234
===============================================================================
  Important: openssl security update
===============================================================================
  Update ID: RLSA-2026:1234
       Type: security
    Updated: 2026-10-12 10:14:33
       CVEs: CVE-2026-NNNNN
           : CVE-2026-MMMMM
Description: …
   Severity: Important
```

Apply only security fixes, or one specific advisory:

```console
$ sudo dnf upgrade --security
$ sudo dnf upgrade --advisory=RLSA-2026:1234
$ sudo dnf upgrade --security --sec-severity=Critical
```

An updated library only protects you once programs using it are restarted, and a new kernel only once you reboot. `dnf needs-restarting` (from `dnf-plugins-core`, installed by default) tells you what is still running old code:

```console
$ sudo dnf needs-restarting -r
Core libraries or services have been updated since boot-up:
  * kernel
  * kernel-core

Reboot is required to fully utilize these updates.
…
$ sudo dnf needs-restarting -s
sshd.service
httpd.service
```

`-r` asks "is a reboot needed?" and `-s` lists services to restart.

<div class="quiz" data-answer="2" markdown>

You installed the fix for an OpenSSL advisory an hour ago. A scanner still reports the long-running `httpd` as vulnerable. Why?

- The scanner is wrong; installing the package is enough
- `httpd` still has the old OpenSSL library loaded in memory until it is restarted
- DNF only downloaded the update, it did not install it

Right. Files on disk changed, but running processes keep the version they loaded at start. `dnf needs-restarting -s` lists services to restart; for the kernel, reboot.

</div>

### Automating security updates

For many servers, applying security updates automatically is safer than waiting for a human. The `dnf-automatic` package does exactly that from a systemd timer.

```console
$ sudo dnf install -y dnf-automatic
$ sudo grep -E '^(upgrade_type|apply_updates)' /etc/dnf/automatic.conf
upgrade_type = default
apply_updates = no
```

```ini title="/etc/dnf/automatic.conf (changed lines)"
[commands]
upgrade_type = security
apply_updates = yes
```

- `upgrade_type = security` installs only updates that fix security advisories.
- `apply_updates = yes` installs them, not just downloads them.

```console
$ sudo systemctl enable --now dnf-automatic.timer
$ systemctl list-timers dnf-automatic.timer
NEXT                        LEFT     LAST PASSED UNIT                ACTIVATES
Fri 2026-10-16 06:23:11 UTC 19h left -    -      dnf-automatic.timer dnf-automatic.service
```

By default `dnf-automatic` does not reboot. Pair it with a maintenance window (or the `reboot = when-needed` option in `automatic.conf` if your service can tolerate it) and monitor `needs-restarting -r`.

??? question "Under the hood: four timers, and only one reads your settings"
    The package ships four timer units: `dnf-automatic.timer`, `dnf-automatic-download.timer`, `dnf-automatic-install.timer` and `dnf-automatic-notifyonly.timer`. They all run the same program, but the three specialised ones pass command-line flags that **override** `download_updates` and `apply_updates` in `automatic.conf`. Only plain `dnf-automatic.timer` obeys the file.

    So if a colleague enabled `dnf-automatic-install.timer`, updates are installed no matter what `apply_updates` says. Check which are active with `systemctl list-timers 'dnf-automatic*'`. The schedule (daily around 06:00 with a random delay) is in the timer unit; change it with `sudo systemctl edit dnf-automatic.timer`, not by editing the packaged file.

## SSH hardening

SSH is the front door of almost every Linux server, so it gets the most attention from attackers. Three changes stop the vast majority of attacks: use keys instead of passwords, never log in directly as root, and make sure the server really runs the config you think it does.

### Keys instead of passwords

With **public key authentication**, you hold a **private key** that never leaves your machine, and the server holds the matching **public key** in `~/.ssh/authorized_keys`. The server sends a challenge only the private key can sign. No secret ever crosses the network, and there is nothing to guess.

```mermaid
sequenceDiagram
    participant C as Your laptop (private key)
    participant S as sshd on the server
    C->>S: Hello, I'm alice, I can prove I own key SHA256:9fQx…
    S->>S: Is that public key in ~alice/.ssh/authorized_keys?
    S->>C: Yes. Sign this session data.
    C->>S: Signature made with the private key
    S->>S: Verify signature with the public key
    S->>C: Welcome, alice
```

Use the **Ed25519** algorithm: short keys, fast, and strong (on a FIPS-mode host use ECDSA P-256 instead; see below). Protect the private key with a passphrase (and an agent, so you type it once).

```console
$ ssh-keygen -t ed25519 -C "alice@laptop"
Generating public/private ed25519 key pair.
Enter file in which to save the key (/home/alice/.ssh/id_ed25519):
Enter passphrase (empty for no passphrase):
…
$ ssh-copy-id alice@web01.example.lan
Number of key(s) added: 1
$ ssh alice@web01.example.lan      # should not ask for the account password now
```

On the server, the permissions must be strict, or `sshd` ignores the file: `~/.ssh` is `700` and `authorized_keys` is `600`, both owned by the user. The files are labeled `ssh_home_t` by SELinux; `restorecon -Rv ~/.ssh` fixes them if you created them oddly.

### Configure sshd with drop-ins

The main config is `/etc/ssh/sshd_config`, but on Rocky you should not edit it. It starts with `Include /etc/ssh/sshd_config.d/*.conf`, and you put your settings in your own file there. Two rules make this work:

1. Drop-ins are read in **alphabetical order**.
2. For most options, sshd uses the **first** value it reads and ignores later ones.

So a file whose name sorts first wins. Rocky 10 ships two files there:

- `40-redhat-crypto-policies.conf` holds one `Include` line that pulls in the crypto policy's SSH settings (`Ciphers`, `MACs`, `KexAlgorithms` and the other algorithm lists).
- `50-redhat.conf` holds the other defaults, such as `UsePAM yes` and `X11Forwarding yes`.

Name your file with a low number, like `10-hardening.conf`, so your settings take priority over both. sshd_config files do not allow a comment at the end of a line, so the explanations sit under the block.

```ini title="/etc/ssh/sshd_config.d/10-hardening.conf"
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitEmptyPasswords no
MaxAuthTries 3
LoginGraceTime 30
AllowGroups wheel sshusers
X11Forwarding no
```

- `PermitRootLogin no`: no direct root logins at all. Admins log in as themselves and use `sudo`, so every action is tied to a person.
- `PasswordAuthentication no` and `KbdInteractiveAuthentication no`: only keys. Bots guessing passwords now have nothing to guess.
- `MaxAuthTries 3`: disconnect after three failed attempts per connection.
- `AllowGroups wheel sshusers`: only members of these groups may log in over SSH. Make sure your own account is in one of them first.

!!! warning "Crypto keywords need a name that sorts before 40"
    For non-crypto options like the ones above, any name before `50-` works, and `10-` is the safe habit. Crypto keywords are different on Rocky 10. A `Ciphers`, `MACs` or `KexAlgorithms` line must sit in a file that sorts **before** `40-redhat-crypto-policies.conf`, for example `10-` or `39-`. In a `50-` or `60-` file it is silently ignored, because the policy include set the value first. On Rocky 9 the include sat inside `50-redhat.conf`, so old advice that says "anything below 50" is wrong for crypto keywords on Rocky 10. Better still, change SSH algorithms with a subpolicy (see "System-wide crypto policies"), so sshd, the ssh client and libssh all follow it. [Module 65](65-ssh-under-the-hood.md#the-server-drop-ins-in-name-order) walks through the order with a decision tree.

Always validate before reloading, then check the **effective** configuration:

```console
$ sudo sshd -t && echo "config OK"
config OK
$ sudo systemctl reload sshd
$ sudo sshd -T | grep -E '^(permitrootlogin|passwordauthentication|maxauthtries) '
permitrootlogin no
passwordauthentication no
maxauthtries 3
```

`sshd -T` prints the configuration sshd will actually use, after merging all files. It is the only reliable way to know which value won.

??? question "Under the hood: Match blocks, and the new sshd-session process"
    Plain `sshd -T` shows the settings for a connection that matches no `Match` block. If you use `Match Group contractors` or `Match Address 10.0.5.0/24` to give some users different rules, test the result for a specific connection with `-C`:

    ```console
    $ sudo sshd -T -C user=bob,host=laptop.example.lan,addr=10.0.5.20 | grep -E '^(passwordauthentication|allowtcpforwarding) '
    passwordauthentication no
    allowtcpforwarding no
    ```

    Since OpenSSH 9.8 the server is split in two; Rocky 10 ships 9.9. The listening `sshd` daemon only accepts connections, and each connection is handled by a separate **`sshd-session`** program. You will see it in `ps` and, importantly, in the journal: login and failure messages are now tagged `sshd-session[PID]` rather than `sshd[PID]`. Scripts, log alerts and fail2ban filters that match only `sshd` miss them. `journalctl -u sshd` still finds everything, because the unit is the same.

!!! danger "Do not lock yourself out"
    Before disabling passwords, confirm key login works in a **new** terminal while your current session stays open. A reload does not drop existing sessions, so the old one is your safety net. On a remote server, know how to reach the console (hypervisor, cloud serial console, BMC) before you start.

!!! version "Rocky 9 vs 10: root login defaults"
    On both versions, OpenSSH's default is `PermitRootLogin prohibit-password`: root may log in with a key but never with a password. A default Rocky 10 installation also leaves the root account itself **disabled** unless you enable it in the installer, and expects an administrator user in the `wheel` group. If you (or a compliance tool) changed this, look for drop-ins like `01-permitrootlogin.conf` or `00-complianceascode-hardening.conf` in `/etc/ssh/sshd_config.d/`; they sort first and win.

<div class="quiz" data-answer="1" markdown>

`/etc/ssh/sshd_config.d/` contains `01-permitrootlogin.conf` with `PermitRootLogin yes` and your `90-hardening.conf` with `PermitRootLogin no`. What does `sshd -T` report?

- `permitrootlogin yes`, because `01-` is read first and the first value wins
- `permitrootlogin no`, because the last file read wins
- sshd refuses to start because of the conflict

Right. For most sshd options the first value read wins, and drop-ins are read in alphabetical order. Rename yours (for example `00-` or `10-` and remove the old file) and check with `sshd -T`.

</div>

## sudo hygiene

`sudo` decides who may run what as whom, and it logs every use. Good habits (the details are in [Users, Groups and sudo](03-users-groups-and-sudo.md)):

- **Named accounts plus `wheel`.** Admins log in as themselves and are members of `wheel`, which Rocky's `/etc/sudoers` already allows. Nobody shares a root password.
- **Least privilege for everyone else.** Grant specific commands, not `ALL`. Put each rule in its own file in `/etc/sudoers.d/` and always edit with `visudo`.
- **Be careful with `NOPASSWD`.** It is fine for a narrow automation command, dangerous as `ALL=(ALL) NOPASSWD: ALL`, because then anyone who steals that account's session owns the machine.
- **Watch for shell escapes.** Allowing `vim`, `less`, `find` or `tar` as root effectively allows a root shell, since they can run other commands.

```console
$ sudo visudo -f /etc/sudoers.d/webops
$ sudo cat /etc/sudoers.d/webops
%webops ALL=(root) /usr/bin/systemctl restart httpd, /usr/bin/systemctl status httpd
Defaults:%webops !visiblepw
$ sudo visudo -c
/etc/sudoers: parsed OK
/etc/sudoers.d/webops: parsed OK
$ sudo -l -U bob
User bob may run the following commands on web01:
    (root) /usr/bin/systemctl restart httpd, /usr/bin/systemctl status httpd
$ journalctl _COMM=sudo --since today | tail -2
Oct 15 11:02:44 web01 sudo[3121]:      bob : TTY=pts/1 ; PWD=/home/bob ; USER=root ; COMMAND=/usr/bin/systemctl restart httpd
Oct 15 11:02:44 web01 sudo[3121]: pam_unix(sudo:session): session opened for user root(uid=0) by bob(uid=1002)
```

## Stopping password guessers: faillock and fail2ban

Even with SSH keys, local and console logins, Cockpit and other services may still accept passwords. Two tools limit guessing, at different layers.

**faillock** is a PAM module (`pam_faillock`) built into Rocky. It counts failed logins per *user account* and locks the account after too many. It works for every PAM service (console, SSH passwords, Cockpit, `su`). Enable it with `authselect`, which manages the PAM stack for you:

```console
$ sudo authselect enable-feature with-faillock
$ sudo grep -E '^\s*(deny|unlock_time|fail_interval)' /etc/security/faillock.conf
$ sudo vi /etc/security/faillock.conf      # set deny = 5, unlock_time = 900
$ sudo faillock --user bob
bob:
When                Type  Source                                           Valid
2026-10-15 11:10:02 RHOST 203.0.113.50                                         V
2026-10-15 11:10:09 RHOST 203.0.113.50                                         V
$ sudo faillock --user bob --reset
```

**fail2ban** (from the **EPEL** repository, see [Software: RPM and DNF](05-software-rpm-and-dnf.md)) works at the network layer instead. It watches logs for failures and bans the *source IP address* with a firewall rule for a while. It protects the server from noisy scanners but cannot stop an attacker who rotates addresses.

```console
$ sudo dnf install -y epel-release
$ sudo dnf install -y fail2ban fail2ban-firewalld
$ sudo tee /etc/fail2ban/jail.d/sshd.local >/dev/null <<'EOF'
[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
EOF
$ sudo systemctl enable --now fail2ban
$ sudo fail2ban-client status sshd
Status for the jail: sshd
|- Filter
|  |- Currently failed:	1
|  |- Total failed:	14
|  `- Journal matches:	…
`- Actions
   |- Currently banned:	1
   |- Total banned:	2
   `- Banned IP list:	203.0.113.50
```

| | faillock | fail2ban |
|---|---|---|
| Where | PAM, inside Rocky | Separate daemon, EPEL |
| Counts failures per | User account | Source IP address |
| Action | Lock the account | Firewall ban of the IP |
| Risk | Attacker can lock out a real user on purpose | Attacker can rotate IPs |
| Best for | Compliance, local and console logins | Cutting noise on internet-facing SSH |

If SSH allows keys only, password guessing against SSH simply fails, and fail2ban becomes mostly log-noise reduction. Disabling passwords is the real fix.

### Example: a real user keeps getting locked out

- **Symptom:** Bob can't log in to the console. He swears he typed his password correctly.
- **Evidence:**

    ```console
    $ sudo faillock --user bob
    bob:
    When                Type  Source                                           Valid
    2026-10-15 11:10:02 RHOST 203.0.113.50                                         V
    2026-10-15 11:10:09 RHOST 203.0.113.50                                         V
    ```

- **Reasoning:** the failures came from a remote host (`RHOST 203.0.113.50`), not from Bob at the console. Someone on the network is guessing Bob's password over SSH, and faillock is doing its job by locking the *account*. That's the risk in the table: an attacker can lock out a real user on purpose. The lock that's missing is lock 3: SSH still accepts passwords.
- **Fix:** unlock Bob with `sudo faillock --user bob --reset`, then set `PasswordAuthentication no` in your SSH drop-in so remote guesses can't count against the account at all. If the noise bothers you, add fail2ban to ban the address.
- **Check:** `sudo sshd -T | grep '^passwordauthentication '` prints `passwordauthentication no`, and `sudo faillock --user bob` stays empty.

## System-wide crypto policies

Dozens of programs do cryptography: OpenSSH, OpenSSL (used by `curl`, `httpd`, Python), GnuTLS, NSS, Kerberos, Java, RPM. Configuring allowed algorithms in each one separately would be error-prone. Rocky solves this with **system-wide cryptographic policies**: you pick one policy, and `update-crypto-policies` writes a matching config file for every library into `/etc/crypto-policies/back-ends/` (on Rocky 10.3, thirteen of them, from `bind.config` to `sequoia.config`). For hardening, the policy is a lock like any other: you read it, change it the supported way, and prove what it did.

```console
$ update-crypto-policies --show
DEFAULT
$ update-crypto-policies --check
The configured policy matches the generated policy
```

`--check` is the proof that nobody hand-edited a back-end file. It says nothing about running programs; more on that below.

<!-- ev: docker run rockylinux/rockylinux:10.3 (update-crypto-policies --show, ls back-ends, --check, --set FUTURE/FIPS/DEFAULT:NO-SHA1/DEFAULT:NO-HMAC-SHA1, grep of back-ends) and captures/be per policy | observed | rockylinux/rockylinux:10.3 container, crypto-policies 20260811, 2026-12-06 -->
!!! evidence "Observed: every policy line and file list in this section"
    **Seen on:** the official Rocky Linux 10.3 container image, x86_64, `crypto-policies` 20260811 and OpenSSL 3.5.9, 2026-12-06. We set each policy with `update-crypto-policies --set` and read the generated files. The FIPS lines were captured with the FIPS policy set, not in FIPS mode; the FIPS-mode facts below were observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07. A container has no sshd, so `sshd -T` and `ssh -v` lines are described, not shown.

    **Check it yourself:** `rpm -q crypto-policies; ls /usr/share/crypto-policies/policies/modules/`

The policy levels on Rocky 10.3 are:

| Policy | Use it when | What it does on Rocky 10.3 |
|---|---|---|
| `DEFAULT` | Almost always | TLS 1.2 and 1.3, RSA and DH at least 2048 bits, no TLS RSA key exchange. Prefers hybrid post-quantum key exchange in TLS and SSH and falls back to classical with any peer that lacks it. |
| `LEGACY` | You must talk to very old systems, temporarily | Re-allows TLS RSA key exchange, CBC ciphers, SHA-1 key exchange in SSH, and SHA-1 hashing. SHA-1 signatures stay off in TLS and SSH (only DNSSEC allows them). RSA and DH still at least 2048 bits, TLS 1.2 minimum. Hybrids still preferred. |
| `FUTURE` | Lab and closed networks where every peer is Rocky 10.2 or later | RSA at least 3072 bits, TLS 1.3 only, and **only** the three hybrid groups and the three hybrid SSH key exchanges. Every classical-only peer is refused. A lockout, not a stricter DEFAULT. |
| `FIPS` | Regulation requires FIPS 140, together with a FIPS-mode installation | Only FIPS-approved algorithms. Prefers the NIST-curve hybrids (`SecP256r1MLKEM768`, `mlkem768nistp256-sha256`), drops plain X25519 and ChaCha20. Setting it alone is not FIPS compliance. |

### Subpolicies: narrow switches instead of LEGACY

A **subpolicy** adjusts one aspect of a policy. You add it with a colon, and you can stack several: `DEFAULT:AD-SUPPORT`, `DEFAULT:NO-HMAC-SHA1`. Rocky 10.3 ships eight:

```console
$ ls /usr/share/crypto-policies/policies/modules/
AD-SUPPORT-LEGACY.pmod  ECDHE-ONLY.pmod      NO-HMAC-SHA1.pmod  OSPP.pmod
AD-SUPPORT.pmod         NO-ENFORCE-EMS.pmod  NO-PQ.pmod         TEST-PQ.pmod
```

The list changes between minor releases, so check the directory instead of trusting a guide. Two changes matter for hardening on 10.3:

- **`NO-HMAC-SHA1` is new in Rocky 10.3.** Its whole rule is `mac = -HMAC-SHA1`. It removes `hmac-sha1` and `hmac-sha1-etm@openssh.com` from SSH, which `DEFAULT` still allows, and it reaches every library, Kerberos and IPsec included. That is what a scanner that flags "SSH HMAC-SHA1" wants.
- **There is no `NO-SHA1` on Rocky 10.3.** Hardening scripts written for Rocky 9 often set `DEFAULT:NO-SHA1`. On 10.3 the tool refuses it, leaves the policy unchanged and exits with status 1. The package changelog shows `NO-SHA1` was briefly revived in May 2026 and dropped again in July 2026 ("not doing much"), so a 10.2 machine may or may not have it. Rocky 9's `SHA1` module does not exist on Rocky 10 at all.

```console
$ sudo update-crypto-policies --set DEFAULT:NO-SHA1
Unknown policy `NO-SHA1`: file `NO-SHA1.pmod` not found in (., policies/modules, /etc/crypto-policies/policies/modules, /usr/share/crypto-policies/policies/modules)
$ sudo update-crypto-policies --set DEFAULT:NO-HMAC-SHA1
Setting system policy to DEFAULT:NO-HMAC-SHA1
Note: System-wide crypto policies are applied on application start-up.
It is recommended to restart the system for the change of policies
to fully take place.
$ grep -c hmac-sha1 /etc/crypto-policies/back-ends/opensshserver.config
0
```

On a host joined to Active Directory, `NO-HMAC-SHA1` also removes the two `-sha1-96` Kerberos encryption types AD needs. Put `AD-SUPPORT` **after** it, `DEFAULT:NO-HMAC-SHA1:AD-SUPPORT`, because the module listed last wins. [Module 66](66-the-algorithm-catalog.md#subpolicies-the-small-switches) describes every module and its sharp edges, and [module 33](33-tls-and-crypto-policies.md#subpolicies-and-custom-modules) has the grammar for writing your own. Prefer a narrow subpolicy over switching the whole machine to `LEGACY`.

### Changing the policy, and who notices

Note the message `--set` printed above: each program reads the policy when it starts. `--set` restarts sshd, BIND and Libreswan for you if they are running (the script is `/usr/share/crypto-policies/reload-cmds.sh`). Everything else keeps its old lists until you restart it: httpd, nginx, Postfix, Java services. New client commands such as `curl` or `ssh` pick up the change at once. A reboot is the simplest way to be sure every daemon did.

Switch back to `DEFAULT` right away on a lab VM. Under `FUTURE`, even `dnf` fails. Rocky's mirrors speak the hybrid, but their certificate has a 2048-bit RSA key, and FUTURE requires at least 3072 bits. The error says `EE certificate key too weak` and never mentions the policy. [Module 68](68-post-quantum-on-rocky.md#future-a-lockout-not-a-stricter-default) shows that failure captured.

??? question "Under the hood: what a policy really is"
    A policy is a small text file of algorithm lists (`/usr/share/crypto-policies/policies/DEFAULT.pol`) plus optional subpolicy modules (`.pmod`). `update-crypto-policies` compiles them into one config snippet per library, in that library's own syntax, under `/etc/crypto-policies/back-ends/`. Each library is set up to read its snippet. For SSH the wiring is two include lines:

    - **Server:** `/etc/ssh/sshd_config.d/40-redhat-crypto-policies.conf` includes `/etc/crypto-policies/back-ends/opensshserver.config`. Because sshd keeps the first value, only a drop-in that sorts before `40-` can override it.
    - **Client:** `/etc/ssh/ssh_config.d/50-redhat.conf` includes `/etc/crypto-policies/back-ends/openssh.config` inside a `Match final all` block, which is read last. So `~/.ssh/config` and `ssh -o` override the policy for the client.

    That design gives you two escape hatches that are much better than `LEGACY`:

    - A **custom subpolicy**: write `/etc/crypto-policies/policies/modules/SSH-NO-CHACHA.pmod` containing `cipher@SSH = -CHACHA20-POLY1305` and apply `DEFAULT:SSH-NO-CHACHA`. The `@SSH` scope changes sshd, ssh and libssh and leaves TLS alone. [Module 65](65-ssh-under-the-hood.md#the-clean-way-a-subpolicy-scoped-to-ssh) shows the captured result.
    - A **per-application override**: an application config that sets its own algorithms explicitly wins over the back-end file. Use it sparingly, because it silently stops following future policy updates, including the next post-quantum change.

    Never edit the files in `back-ends/` by hand: the next `--set` overwrites them, and `update-crypto-policies --check` reports the mismatch.

### Post-quantum key exchange on Rocky 10

A large future quantum computer could break today's public-key algorithms. An attacker can record encrypted traffic now and decrypt it on that day: **harvest now, decrypt later**. That makes key exchange the urgent part. **ML-KEM** (NIST FIPS 203) is a post-quantum key exchange. Rocky deploys it as a **hybrid**: classical X25519 (or a NIST curve) and ML-KEM-768 run together, so an attacker must break both. In TLS the hybrid is called `X25519MLKEM768`; in SSH it is `mlkem768x25519-sha256`.

What each Rocky 10 minor release did:

| Release | DEFAULT | FUTURE and FIPS | Off switch |
|---|---|---|---|
| 10.0 | Classical: OpenSSL 3.2 has no ML-KEM. Post-quantum only as a preview package with `DEFAULT:TEST-PQ` | Classical | None needed |
| 10.1 | OpenSSL 3.5. Hybrids on and preferred in TLS and SSH, with a classical fallback | FUTURE prefers hybrids; FIPS has TLS hybrids only | `NO-PQ` added |
| 10.2 | SSH adds two NIST-curve hybrids; libssh gets the hybrids | FUTURE allows **only** hybrids and TLS 1.3; FIPS adds `mlkem768nistp256-sha256` for SSH | Unchanged |
| 10.3 | Unchanged | Unchanged | `NO-PQ` now also reaches RPM's signature checks; `NO-HMAC-SHA1` added |

The 10.3 row is what we observed. The earlier rows are our reading of the `crypto-policies` changelog dates; [module 68](68-post-quantum-on-rocky.md#what-each-rocky-10-release-did) shows the line to look for on each release. Rocky 10 updates in place, so a 10.1 machine that runs `dnf update` gets the 10.3 lists, and its daemons use them after a restart.

**Proving it follows the module's rule: the config is a promise, the connection is the proof.** Read the rulebook first. These lines are from Rocky 10.3 on `DEFAULT`:

```console
$ grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config
Groups = *?X25519MLKEM768:?x25519_mlkem768:?SecP256r1MLKEM768:?p256_mlkem768:?SecP384r1MLKEM1024:?p384_mlkem1024/*?X25519:?secp256r1:?X448:?secp521r1:?secp384r1:?ffdhe2048:?ffdhe3072:?ffdhe4096:?ffdhe6144:?ffdhe8192
$ grep -o 'mlkem[^,]*' /etc/crypto-policies/back-ends/opensshserver.config
mlkem768x25519-sha256
mlkem768nistp256-sha256
mlkem1024nistp384-sha384
```

The `/` splits the TLS line into two lists, and each `*` marks a group the client sends a key share for. So a Rocky 10.3 client sends two: the hybrid, and plain X25519 as a fallback for servers that lack it. Then prove the connection:

- **SSH server:** `sudo sshd -T | grep '^kexalgorithms '`. The first name should be `mlkem768x25519-sha256`. If it is not, an early drop-in overrides the policy.
- **SSH connection:** `ssh -v HOST true 2>&1 | grep 'kex: algorithm'`. Look for `mlkem768x25519-sha256` (or `mlkem768nistp256-sha256` on FIPS). `curve25519-sha256` means the peer had no hybrid.
- **TLS connection:** `curl -sv https://HOST/ -o /dev/null 2>&1 | grep 'SSL connection'`. The third field is the group: `X25519MLKEM768` or a classical one such as `x25519`.

`ssh -Q kex` is not a proof: it lists what the binary *supports*, not what the policy *allows*.

<!-- ev: captures/tls/handshakes.txt and captures/tls/hs.py (Python ssl over Rocky OpenSSL 3.5.9, localhost, P-256 certificate, DEFAULT and DEFAULT:NO-PQ) | observed | rockylinux/rockylinux:10.3 container, 2026-12-06 -->
!!! evidence "Observed: the hybrid works, and makes the first message three times bigger"
    **Seen on:** the official Rocky 10.3 container image, Python's `ssl` module over Rocky's OpenSSL 3.5.9, localhost, 2026-12-06. Under `DEFAULT` the ClientHello was 1,534 bytes and carried two key shares, `X25519MLKEM768` (1,216 bytes) and `X25519` (32 bytes). The server chose `X25519MLKEM768`. Under `DEFAULT:NO-PQ` the ClientHello was 512 bytes with one `X25519` share. Both completed in one round trip.

    **Check it yourself:** on a VM, `curl -sv https://HOST/ -o /dev/null 2>&1 | grep 'SSL connection'`, once on `DEFAULT` and once after `sudo update-crypto-policies --set DEFAULT:NO-PQ`. Set `DEFAULT` again afterwards.

At 1,534 bytes the first message no longer fits in one typical TCP segment. Most networks do not care. A few old middleboxes and load balancers do, and the symptom is a timeout against one server that Rocky 9 clients reach fine.

What a hardener should do with all this:

| Situation | Do this | Not this |
|---|---|---|
| A normal server or client | Leave `DEFAULT`. It already prefers the hybrid | `DEFAULT:TEST-PQ`: an experimental lab module, not "the PQ switch" |
| You want the "most quantum-safe" setting | `DEFAULT`, plus proving the connections that matter | `FUTURE` on anything that talks to the internet, Rocky 9 or appliances |
| One TLS peer breaks on the big hello | A [TLS-only custom subpolicy](68-post-quantum-on-rocky.md#narrower-drop-post-quantum-from-tls-only) with `group@TLS = -*MLKEM*`, on that client, with a ticket and a review date | `DEFAULT:NO-PQ` fleet-wide: it also removes the SSH hybrid and post-quantum signatures |
| A scanner flags SSH HMAC-SHA1 (10.3) | `DEFAULT:NO-HMAC-SHA1`, with `:AD-SUPPORT` after it on AD hosts | `DEFAULT:NO-SHA1`, which does not exist on 10.3 |
| Anyone, ever | | `FUTURE:NO-PQ`: it leaves no TLS group and no SSH key exchange in the policy, yet the tool accepts it |

Two limits keep this honest. First, only key exchange is post-quantum. SSH host and user keys are still Ed25519, ECDSA or RSA, and Rocky 10's OpenSSH 9.9 has no post-quantum key type. The TLS policy already allows ML-DSA signatures, but public certificates do not use them yet. A signature only has to resist forgery when you connect, so this can wait; recorded key exchange cannot. Second, Rocky's ssh client does not warn when a server is classical. Silence is not proof. [Module 68](68-post-quantum-on-rocky.md#the-core-skill-prove-which-lock-a-connection-got) turns this into a full audit, and [module 33](33-tls-and-crypto-policies.md#post-quantum-tls-on-rocky-10) shows the TLS side with `openssl s_client`.

**FIPS mode** is best chosen at install time on Rocky 10. The `fips-mode-setup` tool is gone. You can add `fips=1` to an installed system by hand ([module 63](63-rockys-crypto-stack.md#fips-one-switch-three-different-claims) shows how), but a switched system may not count as a validated configuration, so the conservative route is to boot the installer with the `fips=1` kernel argument, and check with `cat /proc/sys/crypto/fips_enabled` (`1` means FIPS mode). When you set only the policy, `sudo update-crypto-policies --set FIPS` itself warns: "Using 'update-crypto-policies --set FIPS' is not sufficient for FIPS compliance. The kernel must be started with `fips=1` for FIPS compliance."

The FIPS policy is still post-quantum. It prefers `SecP256r1MLKEM768` in TLS and `mlkem768nistp256-sha256` in SSH, whose classical half is a NIST curve. In FIPS mode, sshd skips its Ed25519 host key and refuses Ed25519 user keys (`signature algorithm ssh-ed25519 not in PubkeyAcceptedAlgorithms`), observed in FIPS mode (fips=1) on a Rocky 10.3 VM, 2026-12-07. If your only key is Ed25519, add an ECDSA P-256 or RSA key to `authorized_keys` and test it before the FIPS reboot, or you are locked out. [Module 63](63-rockys-crypto-stack.md#fips-one-switch-three-different-claims) separates the three meanings of "FIPS".

!!! version "Rocky 9 vs 10: crypto policies"
    Rocky 9's `DEFAULT` offers no post-quantum key exchange. A Rocky 10.3 client talking to a Rocky 9 server falls back to `X25519` or `curve25519-sha256` without a warning. Rocky 10's `DEFAULT` also dropped **TLS RSA key exchange**, which Rocky 9's `DEFAULT` still allowed, so an old client that only speaks those suites fails against Rocky 10 with `handshake failure`. On Rocky 9 the SSH crypto include sits inside `50-redhat.conf`; on Rocky 10 it has its own `40-redhat-crypto-policies.conf`. And the subpolicy lists differ: check `/usr/share/crypto-policies/policies/modules/` on each.

<div class="quiz" data-answer="2" markdown>

A hardening checklist written for Rocky 9 says: "Set `DEFAULT:NO-SHA1`, and for maximum security use `FUTURE`." You run a public web server on Rocky 10.3. What do you do?

- Follow it: both settings make the server stronger
- Neither: `NO-SHA1` does not exist on 10.3 and is refused, and `FUTURE` refuses every classical-only client; stay on `DEFAULT`, which already prefers the hybrid, and add `NO-HMAC-SHA1` if a scanner asks
- Use `DEFAULT:TEST-PQ`, which is how Rocky turns post-quantum on

Right. On 10.3 the tool exits with status 1 for `NO-SHA1` and changes nothing. `FUTURE` allows only hybrid key exchange since 10.2, so every classical-only client is refused, and many public clients are still classical. `TEST-PQ` is experimental, and `DEFAULT` has preferred the hybrid since 10.1.

</div>

## Auditing with auditd

The journal records what services *say*. The **Linux audit system** records what the *kernel sees*: which user changed `/etc/shadow`, who ran a command as root, every SELinux denial. Its records are written by `auditd` to `/var/log/audit/audit.log`, and each record carries the **audit UID** (`auid`), the account the person originally logged in with, which stays the same even after `sudo` or `su`. That is how you answer "who really did this?".

```mermaid
flowchart LR
    K["Kernel audit subsystem"] -- "events that match rules" --> D["auditd"]
    R["/etc/audit/rules.d/*.rules"] -- "augenrules --load" --> K
    D --> L["/var/log/audit/audit.log"]
    L --> S["ausearch: find events"]
    L --> P["aureport: summaries"]
```

Rules live in `/etc/audit/rules.d/`. `augenrules` merges them into `/etc/audit/audit.rules` and loads them. Two kinds of rules cover most needs:

```bash title="/etc/audit/rules.d/50-hardening.rules"
# Watch files: -w path -p permissions(r,w,x,a=attribute change) -k key
-w /etc/passwd -p wa -k identity
-w /etc/shadow -p wa -k identity
-w /etc/group -p wa -k identity
-w /etc/sudoers -p wa -k sudoers
-w /etc/sudoers.d/ -p wa -k sudoers
-w /etc/ssh/sshd_config.d/ -p wa -k sshd_config

# Syscall rule: log every command run as root by a real (logged-in) user
-a always,exit -F arch=b64 -S execve -F euid=0 -F auid>=1000 -F auid!=unset -k root_cmds
```

The `-k` **key** is a label you choose so you can search for the events later.

```console
$ sudo augenrules --load
$ sudo auditctl -l
-w /etc/passwd -p wa -k identity
-w /etc/shadow -p wa -k identity
…
-a always,exit -F arch=b64 -S execve -F euid=0 -F auid>=1000 -F auid!=-1 -F key=root_cmds
$ sudo useradd audittest
$ sudo ausearch -k identity -i -ts recent | grep -m1 type=SYSCALL
type=SYSCALL msg=audit(10/15/2026 11:31:07.412:2210) : arch=x86_64 syscall=openat success=yes exit=5 … auid=alice uid=root … comm=useradd exe=/usr/sbin/useradd … key=identity
```

`-i` translates numbers into names (`auid=alice`, even though the command ran as root). `aureport` gives summaries:

```console
$ sudo aureport --summary | head -12

Summary Report
======================
Range of time in logs: 10/15/2026 09:12:40.112 - 10/15/2026 11:31:07.412
Selected time for report: 10/15/2026 09:12:40 - 10/15/2026 11:31:07.412
Number of changes in configuration: 14
Number of changes to accounts, groups, or roles: 3
Number of logins: 4
Number of failed logins: 9
Number of authentications: 12
Number of failed authentications: 9
$ sudo aureport --login --failed | tail -3
```

!!! warning "Immutable audit rules"
    Many hardening guides end the rules with `-e 2`, which makes the loaded rules **immutable** until the next reboot: nobody, not even root, can change or delete them. That is the point (an intruder cannot quietly turn auditing off), but it also means your own fixes need a reboot. Also note that Rocky's `auditd.service` sets `RefuseManualStop=yes`, so `systemctl restart auditd` is refused and `sudo service auditd restart` is the supported way (check with `systemctl cat auditd | grep Refuse`). You rarely need it: `augenrules --load` reloads rules without restarting the daemon.

<div class="quiz" data-answer="3" markdown>

Alice logs in over SSH, runs `sudo -i`, and edits `/etc/passwd`. Which field in the audit record still identifies Alice?

- `uid`, which is Alice's UID
- `euid`, which is Alice's UID
- `auid`, the login UID, which `sudo` does not change
- None; after `sudo -i` everything is root

Right. `uid` and `euid` are `0` (root) after `sudo`, but `auid` was set at login and follows the session. `ausearch -i` prints it as `auid=alice`.

</div>

??? question "Under the hood: who sets the auid, and why services have none"
    The `auid` is stored per process in `/proc/<pid>/loginuid`. It is written exactly once, at login, by the `pam_loginuid` PAM module (it is in the `sshd` and `login` PAM stacks), and child processes inherit it. With the default kernel settings it cannot be changed afterwards, which is what makes it trustworthy.

    ```console
    $ cat /proc/self/loginuid; echo
    1000
    $ sudo cat /proc/1/loginuid; echo
    4294967295
    ```

    `4294967295` is `-1` as an unsigned number, shown by `ausearch -i` as `unset`. Services started by systemd at boot never went through a login, so their `auid` is unset. That is why the rule above filters on `auid>=1000 -F auid!=unset`: it captures root commands typed by *people* and skips the thousands of commands that daemons and timers run.

## File integrity with AIDE

If an attacker replaces `/usr/bin/ssh` with a password-stealing copy, how would you notice? **AIDE** (Advanced Intrusion Detection Environment) takes a **baseline**: checksums, permissions, owners and SELinux labels of important files. Later it compares the system against that baseline and reports every difference.

```console
$ sudo dnf install -y aide
$ sudo aide --init
Start timestamp: 2026-10-15 11:40:02 +0000 (AIDE 0.19.2)
AIDE initialized database at /var/lib/aide/aide.db.new.gz
…
$ sudo mv /var/lib/aide/aide.db.new.gz /var/lib/aide/aide.db.gz
$ sudo aide --check
AIDE found differences between database and filesystem!!

Summary:
  Total number of entries:	61842
  Added entries:		1
  Removed entries:		0
  Changed entries:		2
…
```

Below the summary, AIDE lists every added, removed and changed file, and then a detailed section per file showing which attributes changed (size, checksum, permissions, SELinux context) with old and new values.

What is checked is defined in `/etc/aide.conf`. Two rules make AIDE trustworthy:

- **Protect the baseline.** An attacker with root could update the database too. Copy `aide.db.gz` somewhere read-only or off the host after each `--init` or `--update`.
- **Re-baseline after legitimate changes.** After patching, run `sudo aide --update` and review the report, then promote the new database. Otherwise every check is a wall of expected noise and real changes get missed.

Run `aide --check` regularly, for example from a systemd timer, and send the result somewhere a human reads it.

## Compliance scanning with OpenSCAP

You have now seen dozens of individual settings. Organisations usually need to prove they match a published **benchmark**: the **CIS** Benchmarks, or the US government's **DISA STIG**. Checking hundreds of rules by hand is not realistic.

**SCAP** is a standard format for machine-readable security checks. **OpenSCAP** (`oscap`) is the scanner, and the **SCAP Security Guide** (`scap-security-guide` package, built from the ComplianceAsCode project) provides the content: rules and profiles for Rocky and other distributions.

```console
$ sudo dnf install -y openscap-scanner scap-security-guide
$ ls /usr/share/xml/scap/ssg/content/
```

The content is a **datastream** file named after the distribution and version: `ssg-<product>-ds.xml`. Rocky's builds use an `rl` tag (Rocky 9 has `ssg-rl9-ds.xml`), so on Rocky 10 look for `ssg-rl10-ds.xml`. Use the file that matches your release, and list its **profiles** (sets of rules):

```console
$ DS=/usr/share/xml/scap/ssg/content/ssg-rl10-ds.xml    # use the file you found above
$ oscap info --profiles "$DS"
xccdf_org.ssgproject.content_profile_cis_server_l1:CIS … Benchmark for Level 1 - Server
xccdf_org.ssgproject.content_profile_cis:CIS … Benchmark for Level 2 - Server
xccdf_org.ssgproject.content_profile_stig:DISA STIG …
…
```

The exact profile list depends on the content version; for very new releases, some profiles (STIG in particular) may still be drafts. Now scan:

```console
$ sudo oscap xccdf eval \
    --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \
    --results /tmp/cis-results.xml \
    --report /tmp/cis-report.html \
    "$DS"
Title   Ensure /tmp Located On Separate Partition
Rule    xccdf_org.ssgproject.content_rule_partition_for_tmp
Result  fail

Title   Disable SSH Root Login
Rule    xccdf_org.ssgproject.content_rule_sshd_disable_root_login
Result  pass
…
```

Open the HTML report in a browser: every rule has a description, a rationale, the result, and remediation steps. `oscap` exits with code `2` when some rules fail, which is normal for a first scan.

??? question "Under the hood: why a scan says notapplicable for everything"
    Every rule in a datastream carries a **CPE** platform check: "this rule applies to platform X, version 10", for example. `oscap` first asks "is this machine that platform?" by looking at files such as `/etc/os-release`. If you scan a Rocky machine with a datastream built for a different distribution (such as `ssg-rhel10-ds.xml`, which may sit in the same directory), many rules come back `notapplicable` instead of `pass` or `fail`, and the report looks oddly clean. It is a common "OpenSCAP is broken" report on the Rocky forums.

    The fix is to use the datastream built for your distribution. If you see a wall of `notapplicable`, check which file you passed. The datastream is just XML: `oscap info "$DS"` shows its product, version and generation date, which also tells you whether your content is older than the benchmark revision an auditor is asking about.

OpenSCAP can also *generate* fixes as a Bash script or Ansible playbook:

```console
$ oscap xccdf generate fix --fix-type ansible \
    --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \
    --output cis-fix.yml "$DS"
```

!!! warning "Read before you remediate"
    Profiles are written for a generic server, not yours. Blindly applying a full remediation can disable services you need or change SSH access in ways that lock you out (CIS remediation writes its own `00-complianceascode-hardening.conf` SSH drop-in, for example). Review the playbook, apply it to a test VM first, and record intentional exceptions.

## Two more containment tools

**fapolicyd** (file access policy daemon) decides which programs may *execute*. By default it trusts files installed by RPM packages and denies running untrusted binaries, so a tool an attacker downloaded into `/tmp` does not run, even if the permissions allow it.

```console
$ sudo dnf install -y fapolicyd
$ sudo systemctl enable --now fapolicyd
$ sudo fapolicyd-cli --list | head -3
$ sudo fapolicyd-cli --file add /opt/myapp/bin/myapp --trust-file myapp
$ sudo fapolicyd-cli --update
```

Locally built or vendor tools outside RPM must be added to the trust database, as shown. Test in permissive mode (`permissive = 1` in `/etc/fapolicyd/fapolicyd.conf`) before enforcing it on a production host.

**USBGuard** blocks USB devices that are not on an allow list, protecting physical machines from rogue keyboards and storage sticks. Most VMs and cloud servers don't need it.

??? question "For physical machines: setting up USBGuard"
    ```console
    $ sudo dnf install -y usbguard
    $ sudo sh -c 'usbguard generate-policy > /etc/usbguard/rules.conf'
    $ sudo systemctl enable --now usbguard
    $ sudo usbguard list-devices
    ```

    Generate the policy *before* starting the service, while your keyboard is plugged in, or you may block it.

## systemd sandboxing: hardening one service at a time

systemd can confine a service with options in its unit file: a read-only view of the OS, a private `/tmp`, no access to home directories, no new privileges. These stack on top of SELinux, and need no policy writing. `systemd-analyze security` scores how exposed each service is:

```console
$ systemd-analyze security --no-pager | head -6
UNIT                                 EXPOSURE PREDICATE HAPPY
auditd.service                            8.7 EXPOSED   🙁
chronyd.service                           3.9 OK        🙂
crond.service                             9.6 UNSAFE    😨
httpd.service                             9.2 UNSAFE    😨
sshd.service                              9.6 UNSAFE    😨
```

Lower is better. Add options in a drop-in (`sudo systemctl edit httpd`), never in the packaged unit:

```ini title="/etc/systemd/system/httpd.service.d/override.conf"
[Service]
ProtectSystem=full
ProtectHome=true
PrivateTmp=true
NoNewPrivileges=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
```

Then `sudo systemctl restart httpd` and run `systemd-analyze security httpd.service` again to see the score drop and the details for each setting. Test the service thoroughly: an option like `ProtectHome=true` breaks a web server that serves `~/public_html`.

## A hardening run, step by step

Here is the whole module as an order of operations for a fresh server. Click through it.

<div class="stepper" markdown>

<div class="step" data-title="Inventory" markdown>

Know what you have before changing anything.

```console
$ sudo ss -tulpn
$ systemctl list-unit-files --type=service --state=enabled
$ getenforce
$ update-crypto-policies --show
$ update-crypto-policies --check
```

</div>

<div class="step" data-title="Patch" markdown>

```console
$ sudo dnf upgrade --security
$ sudo dnf needs-restarting -r
```

Then enable `dnf-automatic.timer` with `upgrade_type = security`.

</div>

<div class="step" data-title="Reduce" markdown>

Disable and remove what the server does not need. Close the matching firewall services. Confirm with `ss -tulpn` that only intended ports listen.

</div>

<div class="step" data-title="Lock the doors" markdown>

Install your SSH key, test it, then add `/etc/ssh/sshd_config.d/10-hardening.conf` (no root, no passwords, `AllowGroups`). Validate with `sshd -t`, reload, verify with `sshd -T`. Tidy `/etc/sudoers.d/`. Enable faillock. Leave the crypto policy on `DEFAULT` and prove the hybrid key exchange; add `NO-HMAC-SHA1` if your scanner asks.

</div>

<div class="step" data-title="Contain" markdown>

Keep SELinux enforcing and fix denials properly ([module 16](16-selinux.md)). Add systemd sandboxing to exposed services. Consider fapolicyd and USBGuard where they fit.

</div>

<div class="step" data-title="Watch" markdown>

Add audit rules for identity files, sudoers and SSH config. Build the AIDE baseline and schedule checks. Make sure logs leave the host (central logging, [module 08](08-logging-and-the-journal.md)).

</div>

<div class="step" data-title="Prove it" markdown>

Run an OpenSCAP scan against the profile your organisation uses. Fix what matters, document the exceptions, and re-scan on a schedule so drift is caught.

</div>

</div>

### Practice: check a server's security posture

Type each command. The output it prints is illustrative, not from a real host.

<div class="terminal-sim" data-title="Security posture check" data-prompt="[alex@web01 ~]$ " markdown>

<div class="task" data-expect="dnf updateinfo list --security" data-match="(sudo )?dnf updateinfo (list )?--security( list)?|(sudo )?dnf updateinfo list sec" data-hint="dnf updateinfo can list advisories; filter with --security." markdown>

**Step 1.** List the security advisories that apply to this machine.

```text
RLSA-2026:1234 Important/Sec.  openssl-libs-1:3.5.9-2.el10_3.x86_64
RLSA-2026:1251 Important/Sec.  kernel-6.12.0-211.8.1.el10_3.x86_64
```

</div>

<div class="task" data-expect="sudo dnf upgrade --security" data-match="(sudo )?dnf (upgrade|update) --security( -y)?|(sudo )?dnf -y (upgrade|update) --security" data-hint="dnf upgrade with the --security filter." markdown>

**Step 2.** Install only the security updates.

```text
Upgraded:
  kernel-6.12.0-211.8.1.el10_3.x86_64   openssl-libs-1:3.5.9-2.el10_3.x86_64 …
Complete!
```

</div>

<div class="task" data-expect="sudo dnf needs-restarting -r" data-match="(sudo )?dnf needs-restarting -r" data-hint="dnf needs-restarting with -r answers 'is a reboot needed?'." markdown>

**Step 3.** Is a reboot needed to use the new kernel and libraries?

```text
Core libraries or services have been updated since boot-up:
  * kernel
  * kernel-core

Reboot is required to fully utilize these updates.
```

</div>

<div class="task" data-expect="update-crypto-policies --show" data-hint="The crypto policy tool has a --show option." markdown>

**Step 4.** Which system-wide crypto policy is active?

```text
DEFAULT
```

</div>

<div class="task" data-expect="sudo sshd -T" data-match="(sudo )?sshd -T( .*)?" data-hint="sshd -T prints the effective, merged configuration." markdown>

**Step 5.** Show the SSH server's *effective* configuration (you can pipe it to `grep` on a real system).

```text
permitrootlogin no
passwordauthentication no
maxauthtries 3
…
```

</div>

</div>

## Labs

!!! lab "Lab 1: Security update inventory"

    **Goal:** Find out exactly which security fixes your VM is missing, and what they fix.

    **You'll need:** a Rocky 10 VM with repository access, sudo.

    1. Summarise and list security advisories:

        ```bash
        dnf updateinfo summary
        dnf updateinfo list --security
        dnf updateinfo list --security --sec-severity=Important
        ```

    2. Pick one advisory ID from the list and read it:

        ```bash
        dnf updateinfo info RLSA-XXXX:NNNN     # replace with a real ID from step 1
        ```

    3. See which installed package would change, without installing:

        ```bash
        sudo dnf upgrade --security --assumeno
        ```

    4. Check what is running stale code right now:

        ```bash
        sudo dnf needs-restarting -r
        sudo dnf needs-restarting -s
        ```

    **Check your work:** you can name at least one advisory, its severity, its CVE IDs, and the packages it updates. If your VM is fully patched, `updateinfo list --security` is empty and that is a valid result.

    ??? success "What just happened?"
        DNF matched the advisory metadata from the Rocky repositories against your installed package versions. `--assumeno` showed the transaction and then declined it.

    **Clean up:** nothing to undo. Applying the updates (`sudo dnf upgrade --security`) is a good idea on a lab VM anyway.

!!! lab "Lab 2: Keys only, no root"

    **Goal:** Switch SSH to key-only authentication with a drop-in, prove which settings are effective, and prove passwords are refused.

    **You'll need:** a Rocky 10 VM, sudo, two terminals (keep one logged in as a safety net).

    1. Create a key for yourself and authorize it on this same machine:

        ```bash
        mkdir -p -m 700 ~/.ssh
        ssh-keygen -t ed25519 -N '' -f ~/.ssh/lab_ed25519 -C "lab key"
        cat ~/.ssh/lab_ed25519.pub >> ~/.ssh/authorized_keys
        chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys
        restorecon -R ~/.ssh
        ssh -i ~/.ssh/lab_ed25519 -o StrictHostKeyChecking=accept-new localhost whoami
        ```

    2. Look at the current effective settings:

        ```bash
        sudo sshd -T | grep -E '^(permitrootlogin|passwordauthentication|maxauthtries) '
        ls /etc/ssh/sshd_config.d/
        ```

    3. Add a hardening drop-in, validate, and reload:

        ```bash
        sudo tee /etc/ssh/sshd_config.d/10-lab-hardening.conf >/dev/null <<'EOF'
        PermitRootLogin no
        PasswordAuthentication no
        KbdInteractiveAuthentication no
        MaxAuthTries 3
        EOF
        sudo sshd -t && sudo systemctl reload sshd
        sudo sshd -T | grep -E '^(permitrootlogin|passwordauthentication|maxauthtries) '
        ```

    4. Prove keys work and passwords are refused:

        ```bash
        ssh -i ~/.ssh/lab_ed25519 localhost whoami
        ssh -o PubkeyAuthentication=no -o PreferredAuthentications=password localhost whoami
        ```

    **Check your work:** step 3 shows `permitrootlogin no`, `passwordauthentication no`, `maxauthtries 3`. In step 4 the key login prints your username, and the password attempt fails immediately with `Permission denied (publickey,gssapi-keyex,gssapi-with-mic).` without ever asking for a password.

    ??? success "What just happened?"
        Your `10-` file sorts before `40-redhat-crypto-policies.conf` and `50-redhat.conf`, and sshd keeps the first value it reads, so your settings won. `sshd -T` proved it. The "Permission denied" list shows the only methods the server now offers; `password` is no longer one of them.

    **Clean up:**

    ```bash
    sudo rm /etc/ssh/sshd_config.d/10-lab-hardening.conf
    sudo sshd -t && sudo systemctl reload sshd
    sed -i '/lab key$/d' ~/.ssh/authorized_keys
    rm -f ~/.ssh/lab_ed25519 ~/.ssh/lab_ed25519.pub
    ```

!!! lab "Lab 3: Who changed the user database?"

    **Goal:** Write audit rules, trigger them, and trace the change back to the person who made it.

    **You'll need:** a Rocky 10 VM, sudo. `auditd` is running by default.

    1. Add watch rules and load them:

        ```bash
        sudo tee /etc/audit/rules.d/50-lab.rules >/dev/null <<'EOF'
        -w /etc/passwd -p wa -k lab_identity
        -w /etc/group -p wa -k lab_identity
        -w /etc/sudoers.d/ -p wa -k lab_sudoers
        EOF
        sudo augenrules --load
        sudo auditctl -l | grep lab_
        ```

    2. Make some changes as root through sudo:

        ```bash
        sudo useradd labaudit
        echo 'labaudit ALL=(root) /usr/bin/id' | sudo tee /etc/sudoers.d/labaudit
        ```

    3. Find the events and the real person behind them:

        ```bash
        sudo ausearch -k lab_identity -i -ts recent | grep -E 'type=SYSCALL' | head -3
        sudo ausearch -k lab_sudoers -i -ts recent | grep -E 'type=SYSCALL' | head -3
        sudo aureport -k --summary
        ```

    **Check your work:** the SYSCALL records show `comm=useradd` and `comm=tee`, `uid=root`, and `auid=` your own login name. `aureport -k --summary` lists `lab_identity` and `lab_sudoers` with counts.

    ??? success "What just happened?"
        The kernel matched writes on the watched files and logged them with your login UID (`auid`), which `sudo` does not change. That is what makes audit logs useful for accountability: "root changed /etc/passwd" becomes "alice, using sudo, ran useradd".

    **Clean up:**

    ```bash
    sudo userdel -r labaudit
    sudo rm /etc/sudoers.d/labaudit /etc/audit/rules.d/50-lab.rules
    sudo augenrules --load
    ```

!!! lab "Lab 4: Catch a tampered file with AIDE"

    **Goal:** Build a baseline, change files, and watch AIDE report exactly what changed.

    **You'll need:** a Rocky 10 VM, sudo, a few minutes for the initial scan.

    1. Install AIDE and build the baseline:

        ```bash
        sudo dnf install -y aide
        sudo aide --init
        sudo mv /var/lib/aide/aide.db.new.gz /var/lib/aide/aide.db.gz
        ```

    2. Simulate tampering: change a file's content, another file's permissions and SELinux label, and drop a new file into `/etc`:

        ```bash
        sudo cp -a /etc/hosts /root/hosts.bak
        echo "203.0.113.66 updates.example.com" | sudo tee -a /etc/hosts
        sudo chmod 666 /etc/motd
        sudo chcon -t user_home_t /etc/motd
        sudo touch /etc/lab-dropped-file
        ```

    3. Check once, save the report, and read it:

        ```bash
        sudo aide --check > /tmp/aide-report.txt; echo "exit: $?"
        sed -n '/^Summary/,/^$/p' /tmp/aide-report.txt
        grep -E ': /etc/(hosts|motd|lab-dropped-file)$' /tmp/aide-report.txt
        grep -A6 'File: /etc/motd' /tmp/aide-report.txt
        ```

    **Check your work:** the summary shows at least 1 added and 2 changed entries. `/etc/lab-dropped-file` is listed as added, `/etc/hosts` as changed (size and checksum), and the detail section for `/etc/motd` shows the old and new permissions and SELinux context. The exit status is non-zero (AIDE uses it as a bit mask of what kind of differences it found).

    ??? success "What just happened?"
        AIDE compared checksums, metadata and labels against the baseline. A real attacker with root could also update `/var/lib/aide/aide.db.gz`, which is why production setups keep a copy of the baseline off the host.

    **Clean up:**

    ```bash
    sudo cp -a /root/hosts.bak /etc/hosts && sudo rm /root/hosts.bak
    sudo chmod 644 /etc/motd
    sudo restorecon -v /etc/motd
    sudo rm -f /etc/lab-dropped-file /tmp/aide-report.txt /var/lib/aide/aide.db.gz
    ```

!!! lab "Lab 5: Scan against a CIS profile"

    **Goal:** Run a real compliance scan, read the report, and review generated fixes without applying them.

    **You'll need:** a Rocky 10 VM, sudo, a browser (or copy the report to your workstation).

    1. Install the scanner and content, and find your datastream:

        ```bash
        sudo dnf install -y openscap-scanner scap-security-guide
        ls /usr/share/xml/scap/ssg/content/
        DS=$(ls /usr/share/xml/scap/ssg/content/ssg-rl10-ds.xml /usr/share/xml/scap/ssg/content/ssg-rhel10-ds.xml 2>/dev/null | head -1); echo "$DS"
        oscap info --profiles "$DS"
        ```

    2. Scan with the CIS Level 1 Server profile (pick the matching ID from the list if it differs):

        ```bash
        sudo oscap xccdf eval \
            --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \
            --results /tmp/cis-results.xml --report /tmp/cis-report.html \
            "$DS" > /tmp/cis-scan.txt; echo "exit: $?"
        grep -c 'Result.*pass' /tmp/cis-scan.txt
        grep -c 'Result.*fail' /tmp/cis-scan.txt
        grep -B2 'Result.*fail' /tmp/cis-scan.txt | grep Title | head -10
        ```

    3. Generate (but do not run) an Ansible remediation, and look at what it would do to SSH:

        ```bash
        oscap xccdf generate fix --fix-type ansible \
            --profile xccdf_org.ssgproject.content_profile_cis_server_l1 \
            --output /tmp/cis-fix.yml "$DS"
        grep -n 'sshd_config' /tmp/cis-fix.yml | head
        ```

    **Check your work:** the scan exits with `2` (some rules failed), you can count passes and failures, and `/tmp/cis-report.html` opens in a browser with a score and per-rule explanations.

    ??? success "What just happened?"
        `oscap` evaluated every rule in the profile against the live system. Compliance content is a checklist plus automation; the report is the evidence auditors ask for. Reviewing the generated playbook before running it is how you avoid hardening yourself out of your own server.

    **Clean up:** `rm -f /tmp/cis-results.xml /tmp/cis-report.html /tmp/cis-scan.txt /tmp/cis-fix.yml` (optionally `sudo dnf remove openscap-scanner scap-security-guide`).

!!! lab "Lab 6: Prove the crypto lock, then remove one weak MAC"

    - **Tier** A: one Rocky 10.3 VM with sudo and sshd running
    - **Status** Tested partly
    - **Time** about 10 minutes
    - **Hardware** any Rocky 10 VM
    - **Tested on** Rocky 10.3 official container image, 2026-12-06: the `update-crypto-policies` and `grep` commands. The step 1 `sshd -T` and `ssh -v` lines were captured on a Rocky 10.3 VM on 2026-12-07; the step 2 `sshd -T` line was not

    **Goal:** Prove that SSH and TLS prefer the post-quantum hybrid, then replace the Rocky 9 habit `NO-SHA1` with the Rocky 10.3 switch.

    1. Read the rulebook, then the effective server list and one real connection:

        ```bash
        update-crypto-policies --show; update-crypto-policies --check
        grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config | cut -d: -f1
        sudo sshd -T | grep -E '^(kexalgorithms|macs) '
        ssh -v -o BatchMode=yes localhost true 2>&1 | grep 'kex: algorithm'
        ```

    2. Try the old habit, then the new switch, and prove it reached sshd:

        ```bash
        sudo update-crypto-policies --set DEFAULT:NO-SHA1; echo "exit: $?"
        sudo update-crypto-policies --set DEFAULT:NO-HMAC-SHA1
        grep -c hmac-sha1 /etc/crypto-policies/back-ends/opensshserver.config
        sudo sshd -T | grep '^macs '
        ```

    **Check your work:** step 1 prints `DEFAULT`, "The configured policy matches the generated policy" and `Groups = *?X25519MLKEM768`. The `kexalgorithms` line starts with `mlkem768x25519-sha256`, and the `kex: algorithm` debug line names it (the login itself may fail in batch mode; the key exchange comes first). On our VM that line read `debug1: kex: algorithm: mlkem768x25519-sha256`, and the DEFAULT `macs` line still listed `hmac-sha1-etm@openssh.com` and `hmac-sha1`. In step 2, `NO-SHA1` is refused with `Unknown policy` and `exit: 1`, the `grep -c` prints `0`, and the `macs` line has no `hmac-sha1`.

    ??? success "What just happened?"
        The back-end files are the rulebook; `sshd -T` and `ssh -v` are the proof. You did not restart sshd in step 2: `update-crypto-policies --set` runs `reload-cmds.sh`, which restarts a running sshd. httpd or nginx would still need a restart of their own.

    **Clean up:** `sudo update-crypto-policies --set DEFAULT`

## Common pitfalls

| Symptom | Cause | Fix |
|---|---|---|
| Locked out after an SSH change | Disabled passwords before testing keys, or `AllowGroups` missed your group | Keep a session open; test in a new terminal; use console access to fix |
| SSH setting "ignored" | An earlier-sorting drop-in sets it first; for `Ciphers`, `MACs` or `KexAlgorithms`, the policy include in `40-redhat-crypto-policies.conf` | `sshd -T` to see the effective value; rename your file (`10-…`), or use a subpolicy |
| Updates installed, still vulnerable | Old library still loaded, old kernel still running | `dnf needs-restarting -r` / `-s`; restart or reboot |
| Audit rules cannot be changed | Rules loaded with `-e 2` (immutable) | Edit the files, then reboot |
| `systemctl restart auditd` refused | auditd's unit forbids manual stop | `sudo service auditd restart`, or `augenrules --load` for rules |
| AIDE report is pages of noise | Baseline never updated after patching | `aide --update` after reviewing, then promote the new DB |
| Old client cannot connect after policy change | `FUTURE` allows only hybrid key exchange (10.2+) and 3072-bit RSA, or the client only speaks TLS RSA key exchange, which `DEFAULT` no longer allows | Go back to `DEFAULT`; upgrade the client; use a narrow subpolicy if you must |
| `Unknown policy` for `DEFAULT:NO-SHA1` | That module does not exist on Rocky 10.3 | `DEFAULT:NO-HMAC-SHA1` if the goal is SSH HMAC-SHA1; check `policies/modules/` |
| `fips-mode-setup: command not found` | Removed in Rocky 10 | Install with `fips=1` on the installer kernel command line |
| SSH key refused after enabling FIPS mode | FIPS mode refuses Ed25519 keys | Authorize an ECDSA P-256 or RSA key before the reboot; fix from the console |
| A real user is locked out | faillock counted someone else's guesses | `faillock --user <name> --reset`; prefer keys and fail2ban for internet-facing SSH |
| OpenSCAP remediation broke a service | Applied a generic profile blindly | Test on a VM first; record exceptions |

!!! pitfall "Hardening by checklist without verification"
    A setting you "applied" but never verified is a guess. For every control in this module there is a command that proves it: `sshd -T`, `update-crypto-policies --show`, `auditctl -l`, `aide --check`, `oscap … eval`, `systemd-analyze security`. Use them, and save the output as evidence.

## Cheat sheet

| Command | What it does |
|---|---|
| `dnf updateinfo summary` / `list --security` | Overview / list of security advisories |
| `dnf updateinfo info <RLSA-ID>` | Details and CVEs for one advisory |
| `dnf upgrade --security` / `--advisory=<ID>` | Install security fixes / one advisory |
| `dnf needs-restarting -r` / `-s` | Reboot needed? / services to restart |
| `systemctl enable --now dnf-automatic.timer` | Automatic updates (configure `/etc/dnf/automatic.conf`) |
| `ssh-keygen -t ed25519` / `ssh-copy-id user@host` | Create a key / install it on a server |
| `sshd -t` / `sshd -T` | Validate config / show effective config |
| `visudo -f /etc/sudoers.d/<file>` / `visudo -c` | Edit a sudo rule safely / check all files |
| `sudo -l -U <user>` | What may this user run? |
| `authselect enable-feature with-faillock` | Turn on account lockout |
| `faillock --user <u>` / `--reset` | Show / clear a user's failures |
| `fail2ban-client status sshd` | Banned IPs for the SSH jail |
| `update-crypto-policies --show` / `--set <POLICY>` | Show / change crypto policy |
| `update-crypto-policies --check` | Back-end files still match the policy? |
| `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config` | TLS groups the policy allows; hybrid first on 10.1+ |
| `augenrules --load` / `auditctl -l` | Load / list audit rules |
| `ausearch -k <key> -i` | Find audit events by key, with names |
| `aureport --summary` / `--login --failed` | Audit summaries |
| `aide --init` / `--check` / `--update` | Baseline / compare / re-baseline |
| `oscap info --profiles <ds>` | List compliance profiles |
| `oscap xccdf eval --profile <id> --report r.html <ds>` | Run a compliance scan |
| `systemd-analyze security [unit]` | Service exposure score |
| `fapolicyd-cli --file add <path>` / `--update` | Trust a binary for fapolicyd |
| `usbguard list-devices` | USB devices and their allow/block state |

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

Explain hardening in one sentence.

Stack small, independent locks so an attacker has to beat all of them, and for every lock, run the one command that proves it's really on.

</div>

<div class="card" markdown>

A proof command disagrees with the setting you wrote. What are the three usual causes?

Another file wins (drop-in order), old code is still running (restart or reboot), or another tool set it (tuned, a compliance remediation, a second timer).

</div>

<div class="card" markdown>

Why does a security update not always protect you right away?

Running programs keep the old library in memory and the old kernel runs until reboot. Check with `dnf needs-restarting -r` and `-s`.

</div>

<div class="card" markdown>

How do SSH drop-ins in `/etc/ssh/sshd_config.d/` interact?

They are read in alphabetical order and, for most options, the first value wins. `10-hardening.conf` beats `50-redhat.conf`. Crypto keywords must sort before `40-redhat-crypto-policies.conf` on Rocky 10. Verify with `sshd -T`.

</div>

<div class="card" markdown>

Is a Rocky 10.3 server on DEFAULT post-quantum?

Its key exchange is: since 10.1, TLS prefers `X25519MLKEM768` and SSH `mlkem768x25519-sha256`, with a silent classical fallback. Its host keys and certificates are still classical. Prove each connection with `ssh -v` or `curl -sv`.

</div>

<div class="card" markdown>

`DEFAULT:NO-SHA1` fails on Rocky 10.3. What replaces it?

Nothing of that name: the module was dropped. If the goal is removing SSH HMAC-SHA1, use `DEFAULT:NO-HMAC-SHA1` (new in 10.3), with `:AD-SUPPORT` after it on AD hosts.

</div>

<div class="card" markdown>

How do you enable FIPS mode on Rocky 10?

At installation, with `fips=1` on the installer's kernel command line. `fips-mode-setup` was removed. Adding `fips=1` later works technically but may not count as a validated configuration.

</div>

<div class="card" markdown>

What is the audit UID (`auid`)?

The ID of the account the person originally logged in with. It survives `sudo` and `su`, so audit records show who really made a change.

</div>

<div class="card" markdown>

Why must you protect AIDE's database?

An attacker with root could update the baseline to hide their changes. Keep a copy read-only or off the host.

</div>

<div class="card" markdown>

What do OpenSCAP and the SCAP Security Guide each provide?

`oscap` is the scanner. `scap-security-guide` provides the content: rules and profiles such as CIS and STIG, as datastream files in `/usr/share/xml/scap/ssg/content/`.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - Hardening in one sentence: stack small, independent locks, and prove each one with its command (`ss -tulpn`, `sshd -T`, `needs-restarting`, `getenforce`, `auditctl -l`). A lock you never proved is a guess.
    - Security is layers: expose little, authenticate strongly, grant little, patch fast, contain damage, detect changes, and verify all of it.
    - Patch by advisory with `dnf updateinfo` and `dnf upgrade --security`, automate with `dnf-automatic`, and restart what `needs-restarting` reports.
    - SSH: Ed25519 keys, no root login, no passwords, settings in an early-sorting drop-in, proven with `sshd -T`.
    - Keep sudo rules narrow and in `/etc/sudoers.d/`; use faillock for accounts and fail2ban for noisy IPs.
    - One crypto policy configures every library. Since Rocky 10.1, DEFAULT prefers hybrid post-quantum key exchange; leave it on, prove it per connection, use narrow subpolicies (`NO-HMAC-SHA1` on 10.3, not `NO-SHA1`), and keep `FUTURE` off anything that talks to classical peers. FIPS mode is best chosen at install time, and it refuses Ed25519 SSH keys.
    - auditd records who did what (by `auid`); AIDE records what changed; OpenSCAP proves compliance against CIS or STIG.
    - fapolicyd, USBGuard and systemd sandboxing add containment where they fit.

## Go deeper

- Man pages: [[man:sshd_config(5)]] [[man:update-crypto-policies(8)]] [[man:crypto-policies(7)]] [[man:auditctl(8)]] [[man:ausearch(8)]] [[man:aureport(8)]] [[man:aide(1)]] [[man:oscap(8)]] [[man:faillock(8)]] [[man:dnf-automatic(8)]]
- [crypto-policies on GitLab](https://gitlab.com/redhat-crypto/fedora-crypto-policies): the policy and subpolicy sources, including `NO-PQ.pmod` and `NO-HMAC-SHA1.pmod`.
- [OpenSSH and post-quantum cryptography](https://www.openssh.com/pq.html): why key exchange moved first.
- [Rocky Linux errata](https://errata.rockylinux.org/): every RLSA with its CVEs and packages.
- Related modules: [33 · Post-quantum TLS on Rocky 10](33-tls-and-crypto-policies.md#post-quantum-tls-on-rocky-10), [65 · Post-quantum SSH on Rocky 10](65-ssh-under-the-hood.md#post-quantum-ssh-on-rocky-10), [68 · Post-quantum on Rocky](68-post-quantum-on-rocky.md).
- [ComplianceAsCode project (SCAP Security Guide)](https://github.com/ComplianceAsCode/content)
- [Rocky Linux documentation](https://docs.rockylinux.org/)

**Next:** [18 · Containers from the Ground Up](18-containers.md)
