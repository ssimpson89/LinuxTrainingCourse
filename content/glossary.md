---
title: Glossary
description: Plain-English definitions of the Linux and Rocky Linux terms used in this course, each linked to the module that covers it.
---

# Glossary

Plain-English definitions of the terms used across the course, in alphabetical order. Each entry links to the module that explains it in depth. Use your browser's find (++ctrl+f++) or the site search to jump to a term.

This glossary has 464 terms.

## A

**ACL (Access Control List)**
:   Extra permission entries on a file that grant or deny access to specific users or groups beyond the owner/group/other bits. Managed with `getfacl` and `setfacl`. See [module 04](04-permissions-and-acls.md).

**ACME**
:   The protocol a certificate authority such as Let's Encrypt uses to issue and renew certificates automatically, after proving you control the name (HTTP-01 or DNS-01 challenge). `certbot` is the usual client. See [module 33](33-tls-and-crypto-policies.md). More in [module 64](64-tls-under-the-hood.md).

**AEAD (authenticated encryption with associated data)**
:   A cipher that encrypts and adds a tamper-check tag in one step. The tag also covers associated data (AAD) that travels in the clear, such as a record header. AES-GCM and ChaCha20-Poly1305 are AEAD ciphers, and every TLS 1.3 cipher suite is one. See [module 61](61-symmetric-ciphers-and-aead.md).

**AES (Advanced Encryption Standard)**
:   The standard block cipher: it turns one 16-byte block into another under a 128- or 256-bit key. It always runs inside a mode, such as GCM for network traffic or XTS for disks. AES-256 keeps a wide margin even against a quantum computer. See [module 61](61-symmetric-ciphers-and-aead.md).

**AES-NI**
:   CPU instructions that run AES in hardware, which makes AES-GCM and disk encryption fast. VAES is the newer, wider version. Check for them with `grep -m1 -o -w aes /proc/cpuinfo`. See [module 61](61-symmetric-ciphers-and-aead.md).

**AF_ALG**
:   A socket family that lets user-space programs use the kernel's crypto code. In FIPS mode it refuses non-approved algorithms, like the rest of the kernel crypto API. See [module 63](63-rockys-crypto-stack.md).

**ALUA (Asymmetric Logical Unit Access)**
:   A SCSI feature where a storage array tells the host which paths to a LUN are optimal and which are slower fallbacks, so multipath sends I/O the right way. See [module 35](35-enterprise-storage.md).

**ANA (Asymmetric Namespace Access)**
:   The NVMe equivalent of ALUA: each path to an NVMe namespace reports whether it is optimized, non-optimized or inaccessible. Used by native NVMe multipath. See [module 35](35-enterprise-storage.md).

**Anaconda**
:   The Rocky Linux installer (shared with RHEL and Fedora). It runs from a small live environment in RAM and can be driven interactively or by a kickstart file. See [module 23](23-automated-installs.md). More in [module 43](43-installer-and-install-media.md).

**Anaconda profile**
:   A config file inside the installer image (`profile.d/rocky.conf`), picked by the OS ID in `os-release`, that tells the installer how to behave on this distribution. See [module 43](43-installer-and-install-media.md).

**Ansible**
:   An agentless configuration management tool: it connects over SSH, runs small Python modules on each machine, and brings it to the state you describe in YAML. Rocky ships `ansible-core` in AppStream. See [module 32](32-ansible-and-system-roles.md).

**Ansible Vault**
:   Ansible's built-in encryption for variable files and strings, so passwords and keys can live in Git safely. Managed with `ansible-vault`. See [module 32](32-ansible-and-system-roles.md).

**Apollo**
:   Rocky's errata service. It copies Red Hat's advisory data, matches it to the packages Rocky actually built, and supplies the `updateinfo` metadata that `dnf updateinfo` reads. You can browse the same data at errata.rockylinux.org. An advisory can appear hours after the package it describes. See [module 21](21-inside-rocky-linux.md). More in [module 46](46-pipeline-compose-to-your-server.md).

**AppStream**
:   The Rocky Linux repository holding applications, languages and tools, alongside BaseOS. It is updated alongside BaseOS with every minor release. See [module 05](05-software-rpm-and-dnf.md).

**Audit log**
:   The kernel audit system's record of security events, including SELinux denials, logins and `sudo` use, in `/var/log/audit/audit.log`. Searched with `ausearch`. See [module 16](16-selinux.md).

**Authenticode**
:   The signature format inside a PE file (a UEFI boot file). One file can carry several signatures, which is how a shim carries signatures under more than one Microsoft CA. See [module 48](48-trust-secure-boot-and-reproducibility.md).

**authselect**
:   The Rocky tool that writes the NSS and PAM configuration from a named profile (`sssd`, `winbind`, `local`) plus features such as `with-mkhomedir`, so you never hand-edit `/etc/pam.d`. See [module 26](26-centralized-identity.md).

**Avalanche effect**
:   The property of a good hash that changing one bit of input flips about half the output bits, so two similar inputs give unrelated digests. See [module 60](60-four-promises-hashes-and-randomness.md).

**AVC denial**
:   An SELinux "access vector cache" message saying the policy blocked an action. Each one names the process (source context), the object (target context) and the permission. See [module 16](16-selinux.md).

## B

**Back-end file (crypto policy)**
:   The crypto policy translated into one library's own config language, written by `update-crypto-policies` into `/etc/crypto-policies/back-ends/` (`opensslcnf.config`, `openssh.config`, `gnutls.config` and others). Read these files to see what a policy really allows. Do not edit them by hand: the next policy change overwrites them, and `update-crypto-policies --check` reports the difference. See [module 63](63-rockys-crypto-stack.md). More in [module 66](66-the-algorithm-catalog.md).

**Backing file**
:   A read-only base disk image that a qcow2 overlay records changes against. Many VMs can share one backing file, each with its own small overlay. See [module 27](27-virtualization-kvm.md).

**BaseOS**
:   The core Rocky Linux repository: the kernel, systemd, core libraries and tools that every system needs. See [module 05](05-software-rpm-and-dnf.md).

**Bind mount**
:   Mounting an existing directory at a second location so the same files appear in both places. Containers use bind mounts for volumes. See [module 18](18-containers.md).

**Bits of security**
:   How much work the best known attack takes, as a power of two: 128 bits means about 2<sup>128</sup> tries, and each extra bit doubles the work. AES-128, X25519 and RSA-3072 all give about 128 bits against a classical attacker. See [module 61](61-symmetric-ciphers-and-aead.md).

**Block cipher**
:   A cipher that turns one fixed-size block into another under a key. AES is a block cipher with 16-byte blocks; a mode of operation decides how longer data is fed through it. See [module 61](61-symmetric-ciphers-and-aead.md).

**Blueprint**
:   A short TOML file describing the image Image Builder should make: packages, users, services, customizations. See [module 23](23-automated-installs.md).

**Boot Loader Specification (BLS)**
:   A standard where each boot menu entry is a small file in `/boot/loader/entries/`. Rocky's GRUB reads these, and `grubby` edits them. See [module 14](14-the-boot-process.md).

**bootc (image mode)**
:   A way to run Rocky where the whole operating system is a bootable container image built from a `Containerfile`. `bootc` installs the image and later updates the host by pulling a newer one, keeping the previous version for rollback. See [module 23](23-automated-installs.md). More in [module 44](44-images-cloud-container-bootc.md).

**Bootstrap**
:   Getting a self-hosting system started when its build tools need the system to exist already. Every distribution starts from a **seed** of ready-made tools from outside the loop. In Rocky 10 the dist suffix `~bootstrap` sorts before the normal release because of rpm's tilde rule. See [module 40](40-how-an-os-gets-built.md) and [module 42](42-what-is-inside-an-os.md).

**Bootstrap chroot**
:   The small first chroot that `mock` (version 6.9 by default) uses to run `dnf` and create the real buildroot. See [module 49](49-build-your-own-packages-and-repo.md).

**bpftrace**
:   A small scripting language for writing eBPF tracing one-liners, such as counting system calls per process. See [module 19](19-performance-and-observability.md).

**Build ID**
:   A unique hash the linker embeds in every ELF binary and library. Debuggers use it to match a core dump with exactly the right debuginfo. Shown by `readelf -n`. See [module 24](24-debugging-crashes.md). More in [module 48](48-trust-secure-boot-and-reproducibility.md).

**Builder (kojid)**
:   The Koji daemon that takes tasks from the hub and runs `mock` to do the work. See [module 50](50-build-your-own-koji.md).

**BUILDHOST and PACKAGER**
:   Two fields in an RPM header that show where a package was built: a `pb-` host name and a Peridot packager string mean Peridot, other host names and packager strings map to Koji builders and to Release Engineering hosts. Read with `rpm -q --qf '%{BUILDHOST} %{PACKAGER}\n' PKG`. See [module 41](41-anatomy-of-a-package.md) and [module 45](45-pipeline-source-to-build.md).

**Buildroot**
:   A clean, disposable directory holding only the packages a build is allowed to see. Koji assembles one from a tag and records its exact package list, which Rocky's public hub lets anyone read anonymously. See [module 40](40-how-an-os-gets-built.md), [module 45](45-pipeline-source-to-build.md) and [module 49](49-build-your-own-packages-and-repo.md).

**.buildstamp**
:   A file `lorax` writes inside the installer image recording the product, the version and the lorax version used. See [module 43](43-installer-and-install-media.md).

## C

**Capability**
:   One slice of root's power, such as `CAP_NET_BIND_SERVICE` (bind low ports) or `CAP_SYS_ADMIN`. Lets a process have some root powers without all of them. See [module 17](17-security-hardening.md).

**Certificate authority (CA)**
:   An entity that signs certificates, vouching that a public key belongs to a name. Clients trust a site if its certificate chains up to a CA in their trust store. See [module 33](33-tls-and-crypto-policies.md). More in [module 64](64-tls-under-the-hood.md).

**Certificate Transparency (CT)**
:   Public, append-only logs of every publicly trusted TLS certificate. Browsers expect certificates to be logged, so a CA that issues a certificate by mistake can be caught. Anyone can search the logs, for example at crt.sh, which also means every name in a public certificate is public, internal host names included. See [module 64](64-tls-under-the-hood.md).

**cgroup (control group)**
:   A kernel feature that groups processes so their CPU, memory, I/O and process count can be measured and limited together. Rocky 10 uses only cgroup v2, a single tree under `/sys/fs/cgroup`. See [module 18](18-containers.md).

**ChaCha20-Poly1305**
:   An AEAD cipher made of the ChaCha20 stream cipher and the Poly1305 tag, with a 12-byte nonce and a 16-byte tag. It is fast on CPUs without AES instructions. Rocky's DEFAULT policy allows it in TLS and SSH; the FIPS policy removes it. See [module 61](61-symmetric-ciphers-and-aead.md).

**Chain build**
:   `mock --chain`: build several source RPMs in the order given, each able to use the results of the earlier ones through a local repo. See [module 49](49-build-your-own-packages-and-repo.md).

**Channel (Koji)**
:   A pool of Koji builders that accepts certain kinds of tasks. See [module 50](50-build-your-own-koji.md).

**CHECKSUM and CHECKSUM.asc**
:   The text file beside an ISO holding its SHA-256, and the detached signature over that file. The ISO itself has no signature of its own. See [module 43](43-installer-and-install-media.md) and [module 47](47-trust-signatures-and-keys.md).

**chrony**
:   Rocky's NTP implementation: the `chronyd` daemon keeps the clock synchronised, and `chronyc` inspects and controls it. It can also serve time and NTS to other machines. See [module 36](36-time-synchronization.md).

**chroot**
:   Changing a process's idea of the root directory `/`. Used in recovery (`chroot /sysroot`) and as one of the ideas behind containers. See [module 20](20-troubleshooting-playbook.md). `mock` builds inside one, and an installroot is a tree you can chroot into. More in [module 40](40-how-an-os-gets-built.md).

**CIB (Cluster Information Base)**
:   Pacemaker's configuration and state, an XML document replicated to every cluster node. `pcs` edits it for you. See [module 28](28-high-availability.md).

**Cipher suite**
:   A TLS name that bundles several algorithm choices. A TLS 1.3 suite such as `TLS_AES_256_GCM_SHA384` names only the AEAD cipher and the hash; the key exchange group and the signature are negotiated separately. A TLS 1.2 name such as `ECDHE-RSA-AES256-GCM-SHA384` names all of them. See [module 64](64-tls-under-the-hood.md). More in [module 66](66-the-algorithm-catalog.md).

**Clevis**
:   A framework that unlocks LUKS volumes automatically using a policy ("pin"): `tang` (a network server), `tpm2` (the machine's TPM) or `sss` (a threshold combination of others). It adds its own keyslot and keeps your passphrase working. See [module 30](30-network-bound-encryption.md).

**ClientHello and ServerHello**
:   The first two messages of a TLS handshake. The ClientHello lists the versions, cipher suites and groups the client accepts, and carries its key shares and the server name. The ServerHello picks one suite and one group and returns the server's own key share. A Rocky 10.3 client on DEFAULT sends a ClientHello of about 1,500 bytes, three times the classical size, because of its hybrid key share. See [module 64](64-tls-under-the-hood.md).

**cloud-init**
:   The first-boot agent in cloud images. It reads **user-data** from a **datasource** (the cloud's metadata service, or a NoCloud seed ISO) and sets the hostname, users, SSH keys, packages and more. See [module 23](23-automated-installs.md). More in [module 44](44-images-cloud-container-bootc.md).

**CMVP (Cryptographic Module Validation Program)**
:   The NIST programme that tests crypto modules against FIPS 140-3 and issues validation certificates for exact builds. A validated module, FIPS mode and the FIPS policy are three different claims. See [module 63](63-rockys-crypto-stack.md).

**CNSA 2.0**
:   The US National Security Agency's algorithm suite for national security systems. It asks for the largest sets, ML-KEM-1024 and ML-DSA-87, plus AES-256 and SHA-384 or SHA-512, so `X25519MLKEM768` does not meet it. See [module 67](67-the-quantum-threat-and-pqc.md).

**Cockpit**
:   A web-based admin console for Rocky (port 9090) showing metrics, services, logs, storage and more. See [module 19](19-performance-and-observability.md).

**Collection (Ansible)**
:   A distributable bundle of Ansible modules, roles and plugins with a namespace, such as `ansible.posix` or `redhat.rhel_system_roles`. Installed with `ansible-galaxy collection install`. See [module 32](32-ansible-and-system-roles.md).

**Collision**
:   Two different inputs that give the same hash digest. A good hash makes finding one infeasible. SHA-1 lost that property, which is why it is retired for signatures. See [module 60](60-four-promises-hashes-and-randomness.md).

**Compose**
:   A dated, self-describing release tree: the newest signed builds of one Koji tag laid out as repositories, installers and images, plus inventory files in the productmd format. See [module 40](40-how-an-os-gets-built.md) and [module 46](46-pipeline-compose-to-your-server.md).

**Compose ID**
:   The name of one compose, in the form `<short>-<version>-<YYYYMMDD>[.<type letter>].<respin>`, for example `Rocky-10.2-20260525.0`. See [module 46](46-pipeline-compose-to-your-server.md).

**Composefs and ostree**
:   The pieces under `bootc`. ostree is the object store the operating system's files live in, and composefs presents them as a read-only layer for `/usr`. See [module 44](44-images-cloud-container-bootc.md).

**Configuration drift**
:   The slow divergence of servers that should be identical, through manual fixes and one-off changes. Configuration management tools detect and correct it. See [module 32](32-ansible-and-system-roles.md).

**conntrack (connection tracking)**
:   The kernel's table of every network flow it has seen, with both directions recorded. It makes stateful rules (`ct state established`) and NAT work. Inspected with the `conntrack` tool. See [module 34](34-nftables-and-traffic-control.md).

**Container**
:   A normal process isolated with namespaces, limited with cgroups, given its own filesystem image and restricted by SELinux, seccomp and capabilities. It shares the host's kernel. See [module 18](18-containers.md). More in [module 44](44-images-cloud-container-bootc.md).

**Context (SELinux)**
:   The label on every process and file, written `user:role:type:level`, e.g. `system_u:object_r:httpd_sys_content_t:s0`. The type part drives most decisions. See [module 16](16-selinux.md).

**Core dump**
:   A file containing a crashed program's memory at the moment it died, used to debug the crash. On Rocky, `systemd-coredump` stores them and `coredumpctl` lists them. See [module 24](24-debugging-crashes.md).

**Corosync**
:   The cluster messaging and membership layer under Pacemaker. It tracks which nodes are alive and counts votes for quorum. See [module 28](28-high-availability.md).

**CPU isolation**
:   Splitting CPUs into **housekeeping** CPUs (the OS, daemons, interrupts) and **isolated** CPUs reserved for latency-critical work, using kernel arguments such as `isolcpus`, `nohz_full` and `rcu_nocbs`, usually set by a tuned profile. See [module 37](37-real-time-and-low-latency.md).

**CRB (CodeReady Builder)**
:   A Rocky repository of extra development packages, disabled by default, that many EPEL packages depend on. See [module 05](05-software-rpm-and-dnf.md). More in [module 42](42-what-is-inside-an-os.md).

**CRL (Certificate Revocation List)**
:   A list, signed by a CA, of the serial numbers of certificates it revoked before they expired. Public CAs must publish CRLs; OCSP became optional for them in 2024. See [module 64](64-tls-under-the-hood.md).

**CRQC (cryptographically relevant quantum computer)**
:   A quantum computer large and reliable enough to run Shor's algorithm against real RSA or elliptic-curve keys. None exists, and nobody can say when one will. Post-quantum migration is planning for the day one does. See [module 67](67-the-quantum-threat-and-pqc.md).

**crun**
:   The low-level OCI container runtime Podman uses on Rocky. It creates the namespaces and cgroups and starts the container's first process. See [module 18](18-containers.md).

**Crypto policy**
:   A system-wide setting that controls which algorithms, protocols and key sizes every library allows. The base policies are `DEFAULT`, `LEGACY`, `FUTURE` and `FIPS`; subpolicies such as `NO-PQ` adjust them after a colon. Set with `update-crypto-policies`, which writes one back-end file per library. Since Rocky 10.1 it is also what turns post-quantum hybrid key exchange on by default. See [module 17](17-security-hardening.md) and, for subpolicies and post-quantum settings, [module 33](33-tls-and-crypto-policies.md). More in [module 63](63-rockys-crypto-stack.md) and [module 66](66-the-algorithm-catalog.md).

**Crypto-agility**
:   Being able to change algorithms by changing configuration instead of rewriting software. On Rocky the crypto policy is the switch: in Rocky 10.1, updated libraries plus a policy change put post-quantum hybrids first for every program that follows the policy, without changing those programs. See [module 67](67-the-quantum-threat-and-pqc.md).

**CSPRNG and CRNG**
:   A cryptographically secure random-number generator: its output cannot be predicted, even by someone who saw earlier output. The Linux kernel's is called the CRNG. `getrandom()`, `/dev/urandom` and `/dev/random` all read from it, and every key, nonce and salt on Rocky starts there. See [module 60](60-four-promises-hashes-and-randomness.md).

**C-state**
:   A CPU idle (power-saving) state. Deeper C-states save more power but take longer to wake from, which adds latency. See [module 37](37-real-time-and-low-latency.md).

**CURRENT.pol**
:   `/etc/crypto-policies/state/CURRENT.pol`: the policy in force, with every rule written out and the subpolicies already applied. It is the quickest place to read lines such as `group = MLKEM768-X25519 …` or `key_exchange = KEM-ECDH …`. See [module 66](66-the-algorithm-catalog.md).

**cyclictest**
:   The standard tool for measuring scheduling latency: it wakes threads at fixed intervals and records how late they actually run. The maximum is the number that matters. See [module 37](37-real-time-and-low-latency.md).

## D

**D state (uninterruptible sleep)**
:   A process waiting inside the kernel, usually for disk or NFS I/O, that ignores signals, even `kill -9`, until the I/O completes (NFS waits use a "killable" variant that `SIGKILL` can end). Counts toward load average. See [module 06](06-processes-and-signals.md).

**Daemon**
:   A background program with no terminal, usually started by systemd, such as `sshd` or `chronyd`. See [module 07](07-systemd-and-services.md).

**Debranding**
:   Replacing Red Hat trademarks (logos, names, URLs) in RHEL's sources while changing nothing functional, which lets Rocky redistribute the result. Rocky records the changes as YAML actions in a per-package patch repository and keeps them to the smallest set of exact strings (names, URLs, identities). See [module 21](21-inside-rocky-linux.md) and [module 45](45-pipeline-source-to-build.md).

**debuginfo**
:   Separate packages (`foo-debuginfo`, `foo-debugsource`) holding the symbols and source that were stripped from a binary, needed for readable backtraces. They come from Rocky's debug repositories, which are disabled by default. See [module 24](24-debugging-crashes.md).

**Dependency generator**
:   A build-time script, with its rules in `/usr/lib/rpm/fileattrs/`, that reads the built files and writes the package's `Requires` and `Provides` for you. See [module 41](41-anatomy-of-a-package.md).

**Diffie-Hellman (DH)**
:   A method where two sides each mix a private value with the other's public share and both arrive at the same secret, which an eavesdropper cannot compute. ECDH and X25519 are its elliptic-curve forms. Shor's algorithm breaks every form, which is why ML-KEM now runs beside it. See [module 62](62-key-exchange-kems-and-signatures.md).

**Digest**
:   The fixed-size output of a hash function, such as the 64 hex characters of a SHA-256 digest. Also called a hash or a checksum. See [module 60](60-four-promises-hashes-and-randomness.md).

**Digital signature**
:   A value only the holder of a private key can make and anyone with the public key can check. It proves who made a message and that nobody changed it. RSA, ECDSA and Ed25519 are classical signatures; ML-DSA and SLH-DSA are post-quantum. See [module 62](62-key-exchange-kems-and-signatures.md).

**Direct reclaim**
:   When a process needing memory has to free pages itself, because the background reclaimer (`kswapd`) couldn't keep up. It shows up as latency spikes and `allocstall` counts in `/proc/vmstat`. See [module 25](25-memory-deep-dive.md).

**.discinfo**
:   A tiny file on an install ISO with a timestamp, the release name and the architecture. See [module 43](43-installer-and-install-media.md).

**Dist tag**
:   The `.el10` or `.el10_0` text at the end of a package's release, produced by the `%dist` macro that the `rocky-release` package owns. Rocky and Alma ship `el10_0` builds where CentOS Stream ships `el10`, so an NVR comparison needs the qualifier. See [module 41](41-anatomy-of-a-package.md) and [module 42](42-what-is-inside-an-os.md).

**Dist-git**
:   A Git repository holding one package's spec file and patches. Rocky's is `staging/rpms/PKG`, and Koji builds from it. See [module 45](45-pipeline-source-to-build.md).

**DKMS (Dynamic Kernel Module Support)**
:   A framework that keeps the source of an out-of-tree kernel module and rebuilds it automatically for each new kernel you install. Under Secure Boot the result must be signed with a key you enrolled as a MOK. See [module 29](29-secure-boot-and-drivers.md).

**DNF**
:   The Rocky Linux package manager. It resolves dependencies, downloads RPMs from repositories, and records every transaction in `dnf history`. See [module 05](05-software-rpm-and-dnf.md).

**DNS (Domain Name System)**
:   The service that turns names like `rockylinux.org` into IP addresses. Rocky's resolver settings are written to `/etc/resolv.conf` by NetworkManager. See [module 11](11-networking.md).

**DNSSEC**
:   Signatures on DNS records, checked from the root down by a validating resolver, so a forged answer is detected. It proves answers are genuine but does not hide them. `delv` from `bind-utils` validates one answer for you. See [module 69](69-house-of-locks-and-capstone.md).

**Dossier**
:   The evidence file (`~/dossier/which.md`) that a learner of the series appends command output to as the modules go along. See [module 40](40-how-an-os-gets-built.md). The cryptography series keeps its own, `~/crypto-dossier/`, which [module 69](69-house-of-locks-and-capstone.md) turns into a readiness report.

**dracut**
:   The tool that builds the initramfs, the small early-boot filesystem that finds and mounts the real root filesystem. See [module 14](14-the-boot-process.md).

**Drop-in**
:   A small `.conf` file in a `UNIT.d/` directory that overrides part of a unit file without editing the original. Created with `systemctl edit`. See [module 07](07-systemd-and-services.md).

## E

**eBPF**
:   A kernel feature that runs small, verified programs on kernel events, used for safe low-overhead tracing (bcc-tools, bpftrace) and networking. See [module 19](19-performance-and-observability.md).

**ECDH**
:   Diffie-Hellman on an elliptic curve, with much smaller keys than the classic form for the same strength. In TLS the curves are called groups, such as `X25519` and `secp256r1` (P-256). See [module 62](62-key-exchange-kems-and-signatures.md).

**ECDSA**
:   The elliptic-curve signature algorithm behind many TLS certificates and SSH host keys, usually on the P-256 curve. Classical: a CRQC could forge it. See [module 62](62-key-exchange-kems-and-signatures.md).

**ECH (Encrypted Client Hello)**
:   A TLS extension that encrypts most of the ClientHello, including the server name that SNI otherwise sends in the clear. Rocky 10's OpenSSL does not support it. See [module 64](64-tls-under-the-hood.md).

**Ed25519**
:   A fast elliptic-curve signature algorithm with small keys and signatures, common for SSH keys. Classical, like ECDSA. FIPS mode refuses it for SSH keys. See [module 62](62-key-exchange-kems-and-signatures.md).

**El Torito**
:   The standard that lets firmware boot from a disc image. A boot catalog on the ISO lists one boot image per firmware type (BIOS, UEFI). See [module 43](43-installer-and-install-media.md) and [module 51](51-build-your-own-install-media.md).

**ELF note**
:   A labelled record inside a program file, such as the build ID, the instruction set level it needs or its CET features. Read with `readelf -n`. See [module 42](42-what-is-inside-an-os.md).

**Emergency mode**
:   A minimal systemd target with only a root shell, entered when boot fails badly, most often because of a bad `/etc/fstab` entry. See [module 20](20-troubleshooting-playbook.md).

**EMS (Extended Master Secret)**
:   A TLS 1.2 fix that ties the session keys to the whole handshake. Rocky's FIPS policy requires it; the `NO-ENFORCE-EMS` subpolicy relaxes that rule for old TLS 1.2 peers. See [module 66](66-the-algorithm-catalog.md).

**Encoding**
:   A reversible change of format, such as Base64 or hex. It uses no key and gives no secrecy: anyone can decode it. See [module 60](60-four-promises-hashes-and-randomness.md).

**Enctype**
:   Kerberos's name for a cipher plus its integrity check, such as `aes256-cts-hmac-sha384-192`. The crypto policy decides which enctypes Kerberos may use, through `/etc/krb5.conf.d/crypto-policies`. See [module 66](66-the-algorithm-catalog.md). More in [module 69](69-house-of-locks-and-capstone.md).

**Engine (OpenSSL)**
:   The old OpenSSL plug-in interface for extra algorithms and hardware. It is deprecated on Rocky 10: providers replace it, and `pkcs11-provider` covers smart cards and HSMs. See [module 63](63-rockys-crypto-stack.md).

**Entropy**
:   Unpredictability, the raw material of random numbers. The kernel collects it from noise such as interrupt timing and uses it to seed the CRNG. On Rocky 10, `/proc/sys/kernel/random/entropy_avail` reads 256 and stays there: it is not a fuel gauge, nothing runs out, and no extra daemon is needed. See [module 60](60-four-promises-hashes-and-randomness.md).

**EPEL**
:   Extra Packages for Enterprise Linux: a community repository of additional software built for Rocky and RHEL. Install with `dnf install epel-release`. See [module 05](05-software-rpm-and-dnf.md).

**Ephemeral key**
:   A key made for one use and then thrown away. In key exchange, an ephemeral key lives for one handshake only, which is what gives forward secrecy; see [module 62](62-key-exchange-kems-and-signatures.md). In builds, Rocky's kernel module-signing key is of this kind: it differs from one kernel build to the next; see [module 29](29-secure-boot-and-drivers.md) and [module 48](48-trust-secure-boot-and-reproducibility.md).

**Errata (advisories)**
:   Rocky's published update notices: **RLSA** (security), **RLBA** (bug fix) and **RLEA** (enhancement), each listing CVEs and fixed packages. Queried with `dnf updateinfo`. See [module 21](21-inside-rocky-linux.md). More in [module 46](46-pipeline-compose-to-your-server.md).

**ESP (EFI System Partition)**
:   The small FAT partition that UEFI firmware reads to find a boot loader. An install ISO carries a hidden one as its UEFI boot image. See [module 14](14-the-boot-process.md) and [module 43](43-installer-and-install-media.md).

**ETM (encrypt-then-MAC)**
:   An SSH MAC mode where the tag is computed over the ciphertext, which is the safe order. Its names end in `-etm@openssh.com`, such as `hmac-sha2-256-etm@openssh.com`. See [module 65](65-ssh-under-the-hood.md).

**EVR (Epoch, Version, Release)**
:   The three parts RPM compares to decide which package is newer, written `epoch:version-release`. See [module 22](22-building-rpms.md). More in [module 41](41-anatomy-of-a-package.md).

**Exit code**
:   The number a program returns when it ends: 0 for success, anything else for failure. systemd also reports its own codes such as `203/EXEC`. See [module 07](07-systemd-and-services.md).

**External repository (Koji)**
:   A URL a Koji build tag borrows packages from. An empty Koji needs one to get its first buildroot. See [module 45](45-pipeline-source-to-build.md) and [module 50](50-build-your-own-koji.md).

## F

**Fencing**
:   See STONITH. See [module 28](28-high-availability.md).

**FHS (Filesystem Hierarchy Standard)**
:   The convention for where things live: `/etc` for config, `/var` for changing data, `/usr` for programs, and so on. See [module 02](02-shell-and-filesystem.md).

**File descriptor**
:   A small number a process uses to refer to an open file, socket or pipe. 0, 1 and 2 are standard input, output and error. See [module 01](01-how-linux-works.md).

**File list (fullfiletimelist)**
:   A tab-separated list of every file's modification time, type, size and path in Rocky's production tree, readable by anyone, mirrors included, to see what changed. See [module 46](46-pipeline-compose-to-your-server.md).

**File trigger**
:   A script that runs once per transaction when any package installs or removes files under a watched path. See [module 41](41-anatomy-of-a-package.md).

**Fingerprint (key)**
:   The full 40-hex-digit identity of an OpenPGP v4 key. It is the thing to compare, as opposed to the short key ID. See [module 47](47-trust-signatures-and-keys.md). SSH key fingerprints (`SHA256:` plus 43 characters) are explained in [module 65](65-ssh-under-the-hood.md).

**FIPS mode**
:   A boot state, set with the `fips=1` kernel option, in which the kernel and the crypto libraries refuse algorithms FIPS does not approve. `/proc/sys/crypto/fips_enabled` then shows `1`. Installing with `fips=1` is the conservative route; adding it later works but may not count for compliance. On Rocky 10.3 it refuses MD5, plain X25519 in TLS, and Ed25519 SSH keys (observed in FIPS mode on a Rocky 10.3 VM, 2026-12-07). It is not the same claim as the FIPS policy or a FIPS validation. See [module 63](63-rockys-crypto-stack.md). More in [module 68](68-post-quantum-on-rocky.md).

**Firecracker**
:   A minimal virtual machine monitor written in Rust by AWS for Lambda and Fargate. It runs microVMs with a handful of virtio devices and no firmware. See [module 38](38-sandboxing-and-microvms.md).

**firewalld**
:   Rocky's firewall service. It organises rules into zones and services and programs the kernel's nftables underneath. See [module 12](12-firewalld.md).

**FN-DSA**
:   A compact lattice-based post-quantum signature derived from Falcon, to become FIPS 206. It was still a draft on 2026-12-06 and is not available on Rocky. See [module 67](67-the-quantum-threat-and-pqc.md).

**Forward secrecy**
:   A property of a key exchange: session keys come from ephemeral secrets that are erased after the handshake, so stealing a long-term private key later cannot decrypt traffic recorded earlier. A full TLS 1.3 handshake and every SSH key exchange have it; TLS 1.2 RSA key transport does not. It does not stop a future quantum computer, which can attack the recorded classical exchange itself. That is the job of hybrid key exchange. See [module 62](62-key-exchange-kems-and-signatures.md). More in [module 33](33-tls-and-crypto-policies.md) and [module 67](67-the-quantum-threat-and-pqc.md).

**FreeIPA (IdM)**
:   An integrated identity system bundling an LDAP directory, a Kerberos KDC, a CA, DNS and central policy (HBAC, sudo rules). Red Hat calls it Identity Management (IdM). See [module 26](26-centralized-identity.md).

**fstab**
:   The file `/etc/fstab` listing filesystems to mount at boot. A mistake here can drop the system into emergency mode. See [module 09](09-disks-and-filesystems.md).

**FUTURE (crypto policy)**
:   The strictest base crypto policy. Since Rocky 10.2 it allows only TLS 1.3, only the three hybrid ML-KEM groups in TLS, only hybrid key exchange in SSH, and RSA keys of 3072 bits or more. So it refuses every classical-only peer (Rocky 9 machines, many appliances and public sites) and every RSA-2048 certificate, including the one on Rocky's own mirrors, so `dnf` fails under it. It is a lockout, not a stronger DEFAULT. See [module 68](68-post-quantum-on-rocky.md). More in [module 66](66-the-algorithm-catalog.md).

**Future forgery**
:   The second quantum risk, beside harvest now, decrypt later. Once a CRQC exists, an attacker can compute a private key from its public key and sign anything under it. It threatens keys that must still be trusted then, such as package-signing keys and CA roots. The attacker cannot act before the CRQC exists, so signatures can move later than key exchange. See [module 67](67-the-quantum-threat-and-pqc.md).

## G

**GCM (Galois/Counter Mode)**
:   An AEAD mode for AES: counter mode for secrecy plus a fast 16-byte tag, with a 12-byte nonce that must never repeat under the same key. `TLS_AES_256_GCM_SHA384` is the first TLS 1.3 suite in Rocky's DEFAULT policy. See [module 61](61-symmetric-ciphers-and-aead.md).

**GenericCloud**
:   Rocky's cloud image for any cloud or hypervisor that supports cloud-init. See [module 44](44-images-cloud-container-bootc.md).

**GID (Group ID)**
:   The number that identifies a group. Files store GIDs, not names. See [module 03](03-users-groups-and-sudo.md).

**glibc-hwcaps**
:   Subdirectories the loader searches for libraries tuned to a CPU level. See [module 42](42-what-is-inside-an-os.md).

**GnuTLS**
:   One of the TLS libraries on Rocky, beside OpenSSL and NSS. It follows the system crypto policy through its own back-end file, `gnutls.config`. See [module 63](63-rockys-crypto-stack.md).

**GPG key**
:   A public key used to verify that packages were signed by a trusted publisher. DNF refuses unsigned or wrongly signed packages. See [module 05](05-software-rpm-and-dnf.md). More in [module 47](47-trust-signatures-and-keys.md).

**gpg-pubkey**
:   The pseudo-package rpm creates for each imported key. Its version is the short key ID and its release is the key's creation time in hex. `rpm -qa 'gpg-pubkey*'` lists the keys rpm trusts. See [module 47](47-trust-signatures-and-keys.md).

**Group (TLS)**
:   TLS's word for one key exchange method with fixed parameters, such as `X25519`, `secp256r1` or the hybrid `X25519MLKEM768`. The `Groups` line of the OpenSSL back-end file lists them in order of preference. See [module 62](62-key-exchange-kems-and-signatures.md). More in [module 64](64-tls-under-the-hood.md).

**Grover's algorithm**
:   A quantum search algorithm that needs about the square root of the guesses a classical search needs. In theory it halves a symmetric key's bits of security. It must run as one long serial computation, so AES-128 is still judged acceptable and AES-256 leaves a wide margin. See [module 67](67-the-quantum-threat-and-pqc.md).

**GRUB2**
:   The boot loader on Rocky. It shows the boot menu, loads the kernel and initramfs, and passes kernel arguments. See [module 14](14-the-boot-process.md).

**gVisor**
:   A sandbox runtime (`runsc`) that runs a user-space kernel between a container and the host kernel, answering most system calls itself. See [module 38](38-sandboxing-and-microvms.md).

## H

**Hard link**
:   A second directory entry pointing to the same inode. Both names are equally real; the data is freed when the last link is removed. See [module 02](02-shell-and-filesystem.md).

**Harvest now, decrypt later (HNDL)**
:   Recording encrypted traffic today in order to decrypt it once a CRQC exists. It threatens every classical key exchange whose data must stay secret for years, and it is why key exchange moved to post-quantum hybrids first. Rocky 10.1 and later use a hybrid by default in TLS and SSH, so a recording made against a hybrid connection stays closed. See [module 67](67-the-quantum-threat-and-pqc.md). More in [module 68](68-post-quantum-on-rocky.md).

**Hash function**
:   A one-way function that turns any input into a short fixed-size digest. There is no way to run it backwards, and changing one bit of input changes about half the output. SHA-256 is the everyday one on Rocky. See [module 60](60-four-promises-hashes-and-randomness.md).

**HBAC (Host-Based Access Control)**
:   FreeIPA rules saying which users may log in to which hosts through which services. SSSD enforces them on each client; `ipa hbactest` simulates them. See [module 26](26-centralized-identity.md).

**HelloRetryRequest (HRR)**
:   The TLS 1.3 server's request for a key share in a different group, sent when none of the client's shares suits it. It costs one extra round trip. Rocky sends a hybrid share and a classical share, so most servers never need to ask. See [module 64](64-tls-under-the-hood.md).

**HKDF**
:   The HMAC-based key derivation function. It extracts a strong key from one shared secret and expands it into many labelled keys. TLS 1.3's key schedule is built on it. See [module 60](60-four-promises-hashes-and-randomness.md). More in [module 62](62-key-exchange-kems-and-signatures.md).

**HMAC**
:   The standard way to build a MAC from a hash function and a secret key, for example HMAC-SHA256. HMAC-SHA1 is still safe as a MAC; Rocky 10.3 adds the `NO-HMAC-SHA1` subpolicy for audits that want it gone. See [module 60](60-four-promises-hashes-and-randomness.md).

**HNDL**
:   Short for harvest now, decrypt later: see that entry above. See [module 67](67-the-quantum-threat-and-pqc.md).

**Host key (SSH)**
:   The server's long-term key pair. It signs each key exchange so the client knows it reached the right server, and clients remember it in `known_hosts`. Host keys on Rocky 10 are classical. See [module 65](65-ssh-under-the-hood.md).

**HQC**
:   A code-based KEM that NIST chose in 2025 as a backup to ML-KEM, built on different maths. Its standard was not yet published on 2026-12-06, and it is not available on Rocky. See [module 67](67-the-quantum-threat-and-pqc.md).

**Hub (Koji)**
:   The Koji web service (httpd plus `kojihub`) that holds the API and talks to the database. Builders, `kojira` and the command line all go through it. See [module 50](50-build-your-own-koji.md).

**Huge pages**
:   Memory pages larger than the normal 4 KiB (usually 2 MiB or 1 GiB), which cut TLB misses for large-memory workloads. Reserved explicitly (HugeTLB) or used automatically (THP). See [module 25](25-memory-deep-dive.md).

**Hybrid key exchange**
:   A classical key exchange and ML-KEM run together, with both secrets mixed into the session key, so an attacker must break both. Rocky 10.1 and later offer one first by default: `X25519MLKEM768` in TLS and `mlkem768x25519-sha256` in SSH. The FIPS policy prefers the NIST-curve forms, `SecP256r1MLKEM768` and `mlkem768nistp256-sha256`. Policy files call it `KEM-ECDH`. See [module 62](62-key-exchange-kems-and-signatures.md). More in [module 68](68-post-quantum-on-rocky.md).

## I

**Idempotence**
:   Running the same automation twice gives the same result, and the second run changes nothing. In Ansible a clean second run reports `changed=0`. See [module 32](32-ansible-and-system-roles.md).

**Identity package**
:   A package whose job is to say which distribution this is. On Rocky the three installed ones are `rocky-release`, `rocky-repos` and `rocky-gpg-keys`, all built from one source package that also builds a fourth, `rocky-sb-certs`. See [module 21](21-inside-rocky-linux.md), [module 42](42-what-is-inside-an-os.md) and [module 52](52-capstone-myorg-lab.md).

**ID_LIKE**
:   The ordered list in `os-release` of the distributions yours is built like. See [module 52](52-capstone-myorg-lab.md).

**IKEv2**
:   The key exchange protocol of IPsec VPNs, spoken by Libreswan. On Rocky 10.3 no crypto policy offers ML-KEM to Libreswan; post-quantum IKEv2 is reported as a per-connection opt-in. See [module 69](69-house-of-locks-and-capstone.md).

**IMA (Integrity Measurement Architecture)**
:   A Linux kernel feature that can measure files and, if you load an appraisal policy, refuse files that lack a valid per-file signature. Rocky signed per-file IMA signatures into its packages (stored in the RPM header's `FILESIGNATURES` tag) up to 2026-03-17; packages signed from 2026-03-25 carry none, and no IMA policy is active by default. See [module 21](21-inside-rocky-linux.md). More in [module 47](47-trust-signatures-and-keys.md).

**Image Builder**
:   Rocky's tool (`osbuild-composer`, driven by `composer-cli` or Cockpit) for building disk images (qcow2, ISO, cloud formats) from a blueprint. See [module 23](23-automated-installs.md).

**Import service account**
:   The service account that records imported builds in Rocky's Koji, so those builds show no task id. Older documentation describes an early build-orchestration tool with a similar name as part of the import flow; treat that as history. See [module 21](21-inside-rocky-linux.md) and [module 45](45-pipeline-source-to-build.md).

**Initiator**
:   The client side of a SAN protocol such as iSCSI or NVMe-oF: the host that sends storage commands to a target. See [module 35](35-enterprise-storage.md).

**Initramfs**
:   A compressed temporary root filesystem loaded with the kernel. It contains just enough tools and drivers to find, unlock and mount the real root. See [module 14](14-the-boot-process.md). More in [module 42](42-what-is-inside-an-os.md).

**Inode**
:   The filesystem record that holds a file's metadata (owner, mode, size, block locations) but not its name. A filesystem can run out of inodes before it runs out of space. See [module 09](09-disks-and-filesystems.md).

**install.img**
:   The installer's own root filesystem, a plain xz squashfs with Anaconda inside. It is stage 2 of an installation. See [module 43](43-installer-and-install-media.md).

**Installroot**
:   A directory that `dnf --installroot` fills as if it were a disk's root, without touching the host. The same idea as an OS image before it is put on a disk. See [module 40](40-how-an-os-gets-built.md) and [module 52](52-capstone-myorg-lab.md).

**Inventory (Ansible)**
:   The list of machines Ansible manages, organised into groups, with per-group and per-host variables. See [module 32](32-ansible-and-system-roles.md).

**I/O scheduler**
:   The kernel layer that orders and merges block requests before they reach a device: `none`, `mq-deadline`, `kyber` or `bfq`, set per device in `/sys/block/DEV/queue/scheduler`. See [module 35](35-enterprise-storage.md).

**io_uring**
:   A fast asynchronous I/O interface built on two ring buffers shared between a process and the kernel. It has been a major source of kernel exploits, so Rocky disables it by default with `kernel.io_uring_disabled`. See [module 38](38-sandboxing-and-microvms.md).

**IQN (iSCSI Qualified Name)**
:   The unique name of an iSCSI initiator or target, such as `iqn.2026-10.test.lab:storage1`. See [module 35](35-enterprise-storage.md).

**ISA level (microarchitecture level)**
:   A named set of CPU instructions (`x86-64-v2`, `v3`, `v4`). A program can record the level it needs, and Rocky 10 on x86 is built for v3. See [module 42](42-what-is-inside-an-os.md).

**iSCSI**
:   A protocol that carries SCSI disk commands over TCP/IP, so a server can use remote block storage as if it were a local disk. Managed with `iscsiadm` on the client. See [module 35](35-enterprise-storage.md).

**isolcpus**
:   A kernel boot argument that removes CPUs from the scheduler's general load balancing, so only tasks pinned there run on them. One of the tools of CPU isolation. See [module 37](37-real-time-and-low-latency.md).

**IV (initialisation vector)**
:   The public starting value a cipher mode needs for each message. When it must never repeat under the same key, it is called a nonce. See [module 61](61-symmetric-ciphers-and-aead.md).

## J

**Journal**
:   systemd's structured, indexed log store, read with `journalctl`. Persistent under `/var/log/journal/`. See [module 08](08-logging-and-the-journal.md).

## K

**kABI**
:   The list of kernel symbols that modules may depend on, kept stable within a release so third-party modules keep loading. See [module 29](29-secure-boot-and-drivers.md) and [module 42](42-what-is-inside-an-os.md).

**Kata Containers**
:   An OCI runtime that starts each container or pod inside its own lightweight virtual machine with its own kernel. See [module 38](38-sandboxing-and-microvms.md).

**KDC (Key Distribution Center)**
:   The Kerberos server that checks your password once and issues tickets. FreeIPA servers and AD domain controllers are KDCs. See [module 26](26-centralized-identity.md).

**KDF (key derivation function)**
:   A function that turns one secret into one or more keys of the right size, each bound to a label. HKDF is the common one. Password hashes such as yescrypt are deliberately slow KDFs. See [module 60](60-four-promises-hashes-and-randomness.md).

**kdump**
:   A mechanism that boots a second, small kernel when the main kernel crashes, to save a memory dump (vmcore) for analysis. See [module 24](24-debugging-crashes.md).

**KEM (key encapsulation mechanism)**
:   A way to agree on a key in which one side seals a fresh random secret to the other's public key (encapsulate) and only the matching private key opens it (decapsulate). The public key is called the encapsulation key. ML-KEM is the post-quantum KEM. See [module 62](62-key-exchange-kems-and-signatures.md).

**KEM-ECDH**
:   The crypto policy's name for hybrid key exchange: a KEM plus elliptic-curve Diffie-Hellman. When the `key_exchange` line of `CURRENT.pol` includes it, the hybrids are allowed. See [module 66](66-the-algorithm-catalog.md).

**Kerberos**
:   A network authentication protocol based on tickets, used by FreeIPA and Active Directory so users log in once and are trusted across services. See [module 26](26-centralized-identity.md).

**Kernel**
:   The core of the operating system. It manages hardware, memory, processes, filesystems and networking, and everything else asks it for services through system calls. See [module 01](01-how-linux-works.md).

**Kernel module**
:   A piece of kernel code, usually a driver, that can be loaded and unloaded while the system runs (`modprobe`, `lsmod`). See [module 15](15-the-kernel.md).

**kernel-rt**
:   Rocky's real-time kernel package, built with PREEMPT_RT, from the disabled-by-default `rt` repository. See [module 37](37-real-time-and-low-latency.md).

**kexec**
:   A mechanism for booting a new kernel directly from a running one, skipping firmware. kdump uses it to start the capture kernel after a crash. See [module 24](24-debugging-crashes.md).

**KEXINIT**
:   The first message each side sends in an SSH connection, listing every algorithm it accepts. For each job, the first algorithm in the client's list that the server also accepts wins. See [module 65](65-ssh-under-the-hood.md).

**Key exchange**
:   The step that gives two sides a shared secret over a public network, by Diffie-Hellman or a KEM. TLS and SSH do it once per connection and derive every session key from the result. It is the job post-quantum changed first. See [module 62](62-key-exchange-kems-and-signatures.md).

**Key ID**
:   The last 32 or 64 bits of a key's fingerprint. It is a database label, not an identity. See [module 47](47-trust-signatures-and-keys.md).

**Key pair**
:   A public key and a private key made together. The public half can be published; whoever holds the private half can sign, decrypt or decapsulate. See [module 62](62-key-exchange-kems-and-signatures.md).

**Key share**
:   The public value a TLS 1.3 client sends for one group in its first message, so the server can answer at once. A Rocky 10.3 client on DEFAULT sends two: an `X25519MLKEM768` share (1,216 bytes) and an `X25519` share (32 bytes). A `*` in the `Groups` line marks the groups that get one. See [module 64](64-tls-under-the-hood.md). More in [module 68](68-post-quantum-on-rocky.md).

**Keyslot (LUKS)**
:   One locked copy of a LUKS volume key in the header. Each passphrase, TPM binding or Tang binding has its own keyslot, so you can add or remove one without re-encrypting the disk. See [module 69](69-house-of-locks-and-capstone.md).

**Keytab**
:   A file holding a Kerberos principal's long-term keys, so a host or service can authenticate without a typed password. The host's keytab is `/etc/krb5.keytab`; protect it like a password. See [module 26](26-centralized-identity.md).

**Kickstart**
:   A text file that answers every installer question, so Rocky can be installed automatically and identically on many machines. See [module 23](23-automated-installs.md). More in [module 51](51-build-your-own-install-media.md).

**Kickstart ISO**
:   A boot ISO with a kickstart written onto it and every boot entry pointed at it, made by `mkksiso`. See [module 51](51-build-your-own-install-media.md).

**KIWI**
:   The tool that builds Rocky's cloud, container, WSL, Vagrant and Raspberry Pi images from an XML description. See [module 44](44-images-cloud-container-bootc.md).

**kiwibuild**
:   The compose phase that asks Koji to run KIWI for the image set. See [module 44](44-images-cloud-container-bootc.md).

**known_hosts**
:   The file (`~/.ssh/known_hosts`) where the SSH client remembers the host keys it has accepted. If a server's key changes later, the client refuses to connect and prints a loud warning. See [module 65](65-ssh-under-the-hood.md).

**Koji**
:   The RPM build system used by Fedora and CentOS, which schedules builds in clean `mock` buildroots and tracks every build's inputs. Rocky builds with Koji for Rocky 8, for Rocky 10 since 2025-05-16 and for Rocky 9 from 9.7; its own Peridot built the rest. See [module 21](21-inside-rocky-linux.md). More in [module 50](50-build-your-own-koji.md).

**kojira**
:   The Koji daemon that notices stale build repositories and asks for new ones. See [module 50](50-build-your-own-koji.md).

**KSM (Kernel Samepage Merging)**
:   A kernel feature that finds identical memory pages in different processes (typically VMs) and keeps one shared copy. See [module 25](25-memory-deep-dive.md).

**kTLS (kernel TLS)**
:   A mode where the kernel encrypts TLS records after the library has done the handshake, which helps servers that send files with `sendfile()`. Rocky's OpenSSL supports it, but it is off unless an application asks for it. See [module 63](63-rockys-crypto-stack.md).

**KVM**
:   The Linux kernel's built-in hypervisor, which turns Rocky into a host for virtual machines, managed with libvirt and `virsh`. See [module 27](27-virtualization-kvm.md).

## L

**Landing zone**
:   The public repository `staging/src-rhel/rpms/PKG` where Red Hat's source arrives unmodified before Rocky changes it. See [module 45](45-pipeline-source-to-build.md).

**Lattice**
:   A regular grid of points in many dimensions. ML-KEM and ML-DSA hide their secrets in hard lattice problems, which no known quantum algorithm solves quickly. See [module 67](67-the-quantum-threat-and-pqc.md).

**Lead (RPM file)**
:   The first 96 bytes of an RPM file: a magic number (`edabeedb`), the format version, a type and the name. It is the first of an RPM's four parts. See [module 41](41-anatomy-of-a-package.md).

**Leap second**
:   An extra second occasionally inserted into UTC. chrony can step, slew or "smear" it; a mismatched approach across machines causes brief clock disagreements. See [module 36](36-time-synchronization.md).

**libkrun**
:   A library that runs a process inside a tiny KVM virtual machine; the `krun` OCI runtime uses it to run containers in microVMs. See [module 38](38-sandboxing-and-microvms.md).

**libvirt**
:   The management layer for KVM virtual machines: it stores VM definitions as XML, starts QEMU, sets up networks and storage, and applies SELinux labels and cgroups. `virsh`, `virt-install`, `virt-manager` and Cockpit all use it. See [module 27](27-virtualization-kvm.md).

**LIO**
:   The Linux kernel's built-in SCSI target, which lets a Rocky server export disks over iSCSI. Configured with `targetcli`. See [module 35](35-enterprise-storage.md).

**Live migration**
:   Moving a running VM to another host with only a brief pause, by copying its memory while it runs and re-copying pages it dirties. See [module 27](27-virtualization-kvm.md).

**LMS and XMSS**
:   Stateful hash-based signatures (NIST SP 800-208). Each signature uses up a one-time key tracked by a counter, which must never be reused. They suit firmware and code signing, not servers. Not in Rocky's OpenSSL. See [module 67](67-the-quantum-threat-and-pqc.md).

**Load average**
:   The average number of tasks running, waiting for a CPU, or in uninterruptible sleep over about 1, 5 and 15 minutes. Compare it with the number of CPUs. See [module 19](19-performance-and-observability.md).

**Local repo (mock)**
:   A directory `mock` fills with each build's output so the next buildroot can install from it. See [module 49](49-build-your-own-packages-and-repo.md).

**Lockdown (kernel)**
:   A kernel mode, enabled automatically under Secure Boot, that stops even root from modifying the running kernel: no unsigned modules, no raw `/dev/mem` writes, no hibernation. Shown in `/sys/kernel/security/lockdown`. See [module 29](29-secure-boot-and-drivers.md). More in [module 69](69-house-of-locks-and-capstone.md).

**Logical volume (LV)**
:   A flexible virtual partition carved from an LVM volume group. It can be resized, snapshotted and moved between disks. See [module 10](10-lvm-raid-and-encryption.md).

**Lookaside**
:   A separate store for the large source tarballs of a package, addressed by their checksum, so the Git repository holds only the spec file and patches. Rocky's lookaside is a web store keyed by SHA-256. See [module 21](21-inside-rocky-linux.md). More in [module 45](45-pipeline-source-to-build.md).

**lorax**
:   The tool that builds the installer pieces and packs them into `boot.iso`. `mkksiso` ships in the same package. See [module 43](43-installer-and-install-media.md) and [module 51](51-build-your-own-install-media.md).

**LUKS**
:   Linux Unified Key Setup, the standard for full-disk encryption on Linux, managed with `cryptsetup`. See [module 10](10-lvm-raid-and-encryption.md). More in [module 61](61-symmetric-ciphers-and-aead.md) and [module 69](69-house-of-locks-and-capstone.md).

**LUN (Logical Unit Number)**
:   One addressable disk exported by a SCSI or iSCSI target. A single target can expose several LUNs. See [module 35](35-enterprise-storage.md).

**LVM**
:   Logical Volume Manager: a layer that pools disks into volume groups and carves flexible logical volumes from them. See [module 10](10-lvm-raid-and-encryption.md).

**LWE (learning with errors)**
:   The hard problem under ML-KEM and ML-DSA: solve linear equations where every answer has a small random error added. Easy without the noise, believed hard with it, even for a quantum computer. See [module 67](67-the-quantum-threat-and-pqc.md).

## M

**MAC (message authentication code)**
:   A short tag computed from a message and a shared secret key. Only someone with the key can make a valid tag, so it proves the message is unchanged and came from a key holder. HMAC and Poly1305 are MACs. See [module 60](60-four-promises-hashes-and-randomness.md).

**machine-id**
:   The unique ID in `/etc/machine-id`. It is empty in a shipped image and filled in on first boot. See [module 44](44-images-cloud-container-bootc.md).

**Magic SysRq**
:   Kernel key combinations (or writes to `/proc/sysrq-trigger`) that act even when the system is hung: dump blocked tasks (`w`), sync, reboot, or force a crash (`c`) for kdump. See [module 24](24-debugging-crashes.md).

**Main header**
:   The third part of an RPM file: all the metadata `rpm -q` reads (name, files, dependencies, scriptlets, build host), including the payload digest. The package signature covers this header. See [module 41](41-anatomy-of-a-package.md).

**MCS (Multi-Category Security)**
:   The category part of an SELinux label (`s0:c214,c739`). Podman gives each container different categories so containers cannot read each other's files. See [module 18](18-containers.md).

**MicroVM**
:   A KVM virtual machine with almost all PC hardware removed (no firmware, few devices), so it boots in a fraction of a second with a few MiB of overhead. See [module 38](38-sandboxing-and-microvms.md).

**Mirrorlist and metalink**
:   Two services that answer `dnf` for your location. A mirrorlist returns plain mirror URLs. A metalink returns XML with the expected hash, size and timestamp of `repomd.xml` plus mirror URLs. See [module 46](46-pipeline-compose-to-your-server.md).

**MirrorManager**
:   The software that keeps Rocky's mirror list and serves the mirrorlist and metalink answers. See [module 46](46-pipeline-compose-to-your-server.md).

**mkksiso**
:   A tool in the `lorax` package that copies a kickstart onto an ISO and appends `inst.ks=` to each boot entry. See [module 51](51-build-your-own-install-media.md).

**ML-DSA**
:   The main NIST post-quantum signature algorithm (FIPS 204, formerly Dilithium), built on module lattices, in three sets: ML-DSA-44, ML-DSA-65 and ML-DSA-87. Since Rocky 10.1 OpenSSL includes it, and the DEFAULT policy lists `mldsa44`, `mldsa65` and `mldsa87` first among TLS signature algorithms, but public certificates that use it are still rare. Rocky's `RPM-GPG-KEY-Rocky-10` file gained a second, post-quantum key (ML-DSA-87 plus Ed448) in August 2026; as of 2026-12-06 packages are still signed with the RSA key only. See [module 62](62-key-exchange-kems-and-signatures.md) and [module 67](67-the-quantum-threat-and-pqc.md). More in [module 68](68-post-quantum-on-rocky.md) and [module 47](47-trust-signatures-and-keys.md).

**ML-KEM**
:   The NIST post-quantum key encapsulation mechanism (FIPS 203, formerly Kyber), built on module lattices, in three sets: ML-KEM-512, ML-KEM-768 and ML-KEM-1024. Rocky 10.1 and later use ML-KEM-768 by default inside hybrid key exchange, `X25519MLKEM768` in TLS and `mlkem768x25519-sha256` in SSH, so a connection stays safe if either half holds. Rocky 10.0 had it only as a preview. See [module 62](62-key-exchange-kems-and-signatures.md) and [module 67](67-the-quantum-threat-and-pqc.md). More in [module 68](68-post-quantum-on-rocky.md) and [module 33](33-tls-and-crypto-policies.md).

**mock**
:   A tool that builds RPMs inside a clean, throwaway chroot containing only the declared build dependencies, so builds are reproducible. From EPEL. See [module 22](22-building-rpms.md). More in [module 49](49-build-your-own-packages-and-repo.md).

**Mode of operation**
:   The recipe for using a block cipher on data longer than one block: ECB (leaks patterns, never use it for data), CBC and CTR (secrecy only), GCM (AEAD) and XTS (disks). See [module 61](61-symmetric-ciphers-and-aead.md).

**MOK (Machine Owner Key)**
:   A key you enroll yourself (with `mokutil` and a confirmation at the console on next boot) so shim and the kernel trust modules or boot files you signed. See [module 29](29-secure-boot-and-drivers.md).

**Mosca's inequality**
:   A planning rule from Michele Mosca. If X (years the data must stay secret) plus Y (years your migration takes) is greater than Z (years until a CRQC exists), you are already late. You never need to know Z: for long-lived data, X + Y beats any Z you would bet on. See [module 67](67-the-quantum-threat-and-pqc.md).

**Mount**
:   Attaching a filesystem to a directory (the mount point) so its files appear there. See [module 09](09-disks-and-filesystems.md).

**mTLS (mutual TLS)**
:   TLS in which the client also presents a certificate, so both sides prove who they are. Public CAs are dropping the client-authentication purpose, so mTLS usually needs a private CA. See [module 64](64-tls-under-the-hood.md).

**Multipath (dm-multipath)**
:   Combining several paths (cables, switches, controllers) to the same SAN disk into one device in `/dev/mapper`, with failover and load balancing. Managed by `multipathd`; inspected with `multipath -ll`. See [module 35](35-enterprise-storage.md).

## N

**Namespace**
:   A kernel feature that gives a process a private view of one global resource, such as process IDs, network interfaces, hostname or mounts. The basis of containers. See [module 18](18-containers.md).

**NBDE (Network-Bound Disk Encryption)**
:   Unlocking encrypted disks automatically at boot only while the machine can reach a trusted Tang server on its own network. Implemented with Clevis and Tang. See [module 30](30-network-bound-encryption.md).

**netem**
:   A queueing discipline that emulates bad networks by adding delay, jitter, loss, duplication or reordering to an interface. Applied with `tc`. See [module 34](34-nftables-and-traffic-control.md).

**Netfilter**
:   The packet-filtering hooks inside the kernel's network stack. nftables (and therefore firewalld) and conntrack are built on it. See [module 34](34-nftables-and-traffic-control.md).

**NetworkManager**
:   The service that manages all network configuration on Rocky. Configure it with `nmcli`, `nmtui` or keyfiles in `/etc/NetworkManager/system-connections/`. See [module 11](11-networking.md).

**NFS**
:   Network File System, the standard Unix way to share directories over the network. See [module 13](13-nfs-and-samba.md).

**nftables**
:   The kernel's packet filtering framework, which replaced iptables. firewalld generates nftables rules for you. See [module 12](12-firewalld.md).

**NIST security category**
:   A strength level from 1 to 5 for post-quantum parameter sets. Category 1 is about as hard to break as AES-128, 3 as AES-192 and 5 as AES-256. ML-KEM-768 and ML-DSA-65 are category 3. See [module 67](67-the-quantum-threat-and-pqc.md).

**NO-HMAC-SHA1**
:   A subpolicy added in Rocky 10.3 that removes HMAC-SHA1 from every library the policy reaches, including the `hmac-sha1` MACs in SSH. HMAC-SHA1 is not broken; the module exists for audits that want SHA-1 gone. Set it with `update-crypto-policies --set DEFAULT:NO-HMAC-SHA1`. See [module 60](60-four-promises-hashes-and-randomness.md). More in [module 66](66-the-algorithm-catalog.md).

**nohz_full**
:   A kernel boot argument that stops the periodic scheduler tick on the listed CPUs when only one task runs there, removing a source of jitter. See [module 37](37-real-time-and-low-latency.md).

**NOKEY and BAD**
:   The two rpm verdicts that are easy to confuse. NOKEY means the signature is well formed but no key with that ID is in the rpm database. BAD means a key was found and the check failed. See [module 47](47-trust-signatures-and-keys.md) and [module 49](49-build-your-own-packages-and-repo.md).

**Nonce**
:   A number used once. AEAD ciphers such as AES-GCM and ChaCha20-Poly1305 need a fresh 12-byte nonce for every message under the same key. Reusing one can reveal plaintext and let an attacker forge tags. It does not need to be secret, and TLS and SSH manage it for you. See [module 61](61-symmetric-ciphers-and-aead.md). More in [module 60](60-four-promises-hashes-and-randomness.md).

**NO-PQ**
:   A subpolicy that removes post-quantum algorithms: every ML-KEM group, every ML-DSA and SLH-DSA signature, and hybrid key exchange (`KEM-ECDH`). Set it with `update-crypto-policies --set DEFAULT:NO-PQ`. It is an escape hatch for one peer that breaks on the larger hybrid hello, not hardening: keep a ticket and a review date. Added in Rocky 10.1; on 10.3 it also reaches RPM's signature list. Never combine it with FUTURE: `FUTURE:NO-PQ` leaves no key exchange at all. See [module 68](68-post-quantum-on-rocky.md). More in [module 63](63-rockys-crypto-stack.md).

**NQN (NVMe Qualified Name)**
:   The unique name of an NVMe subsystem or host, the NVMe-oF counterpart of an iSCSI IQN. See [module 35](35-enterprise-storage.md).

**NSS (Name Service Switch)**
:   The system configured in `/etc/nsswitch.conf` that decides where lookups for users, groups and hosts go: local files, DNS, SSSD and so on. See [module 03](03-users-groups-and-sudo.md).

**NTP (Network Time Protocol)**
:   The protocol computers use to synchronise their clocks over a network, measuring offset and round-trip delay to each server. See [module 36](36-time-synchronization.md).

**NTS (Network Time Security)**
:   An extension that authenticates NTP using a TLS key exchange (RFC 8915), so an attacker can't forge time replies. Enabled per server with the `nts` option in chrony. See [module 36](36-time-synchronization.md).

**NUMA (Non-Uniform Memory Access)**
:   A machine design where each CPU socket has its own local memory; reaching another socket's memory is slower. Inspected with `numactl --hardware` and `numastat`. See [module 25](25-memory-deep-dive.md).

**NVMe-oF (NVMe over Fabrics)**
:   The NVMe protocol carried over a network (TCP, RDMA or Fibre Channel) instead of PCIe, giving remote flash storage with low overhead. Managed with `nvme-cli`. See [module 35](35-enterprise-storage.md).

**NVR and NVRA**
:   The name, version and release (and architecture) label of a package, such as `which-2.21-44.el10_0` or `which-2.21-44.el10_0.x86_64`. See [module 40](40-how-an-os-gets-built.md).

**NVR collapse**
:   What happens when a rebuild's release loses its point-release marker (`el10_0` becomes `el10`), so the name no longer identifies which build you have. See [module 49](49-build-your-own-packages-and-repo.md).

## O

**OCI image**
:   The standard container image format: layers plus a manifest, named by a SHA-256 digest. A manifest list holds one image per architecture. See [module 44](44-images-cloud-container-bootc.md).

**OCI runtime**
:   The low-level program (crun on Rocky) that Podman calls to actually create a container's namespaces, cgroups and security settings. Others, like gVisor or krun, isolate more strongly. See [module 38](38-sandboxing-and-microvms.md).

**OCSP and OCSP stapling**
:   OCSP (Online Certificate Status Protocol) asks a CA whether one certificate is revoked. Stapling has the server fetch the signed answer and attach it to the handshake, so clients need not ask. Public CAs may leave OCSP out since 2024, and Let's Encrypt stopped offering it in 2025, so stapling does nothing for a certificate with no OCSP URL. Check with `openssl x509 -noout -ocsp_uri -in CERT`. See [module 64](64-tls-under-the-hood.md).

**OOM killer**
:   The kernel mechanism that kills a process when memory runs out completely, leaving an `Out of memory: Killed process` message in the kernel log. See [module 25](25-memory-deep-dive.md).

**Oops**
:   The kernel detecting a serious error in itself and printing a report (registers, call trace, taint flags). It may kill the offending task and keep running, or escalate to a panic. See [module 24](24-debugging-crashes.md).

**openQA**
:   Automated install and desktop tests. Rocky runs a public instance with a read API. See [module 46](46-pipeline-compose-to-your-server.md).

**OpenSSL**
:   The main crypto and TLS library on Rocky, used by `curl`, `dnf`, Python, httpd and OpenSSH. Rocky 10.0 shipped OpenSSL 3.2; Rocky 10.1 and later ship 3.5, a long-term-support release with ML-KEM, ML-DSA and SLH-DSA built in (3.5.9 on Rocky 10.3). It follows the system crypto policy through `opensslcnf.config`. See [module 63](63-rockys-crypto-stack.md).

**OpenSSL provider**
:   A plug-in that holds algorithms for OpenSSL 3: `default`, `base`, `legacy` (old algorithms such as MD4, shipped but not loaded) and `fips`. `openssl list -providers` shows which are loaded. See [module 63](63-rockys-crypto-stack.md).

**Overcommit**
:   The kernel promising processes more virtual memory than physically exists, betting that not all of it will be used. Controlled by `vm.overcommit_memory`; when the bet fails, the OOM killer acts. See [module 25](25-memory-deep-dive.md).

**Overlayfs**
:   A filesystem that stacks read-only directories (image layers) under one writable directory and shows them as one tree. How containers get their root filesystem. See [module 18](18-containers.md).

## P

**p11-kit**
:   Glue that gives the system one PKCS#11 view of security tokens and of the trust store, so every crypto library sees the same trusted CAs. See [module 63](63-rockys-crypto-stack.md).

**Pacemaker**
:   The cluster resource manager used for high availability on Rocky. It moves services between nodes when one fails. Managed with `pcs`. See [module 28](28-high-availability.md).

**Page cache**
:   Memory the kernel uses to cache file contents. It makes reads fast and is given back when programs need memory, which is why `free` looks small on a healthy system. See [module 25](25-memory-deep-dive.md).

**Page fault**
:   The CPU trapping into the kernel because a process touched memory that isn't mapped yet. A **minor** fault is resolved from RAM; a **major** fault must wait for disk. See [module 25](25-memory-deep-dive.md).

**PAM (Pluggable Authentication Modules)**
:   The framework that handles authentication for logins, `sudo`, `sshd` and more, configured in `/etc/pam.d/`. See [module 03](03-users-groups-and-sudo.md).

**Panic (kernel panic)**
:   A fatal kernel error after which the kernel stops. With kdump armed, a panic boots the capture kernel to save a vmcore. See [module 24](24-debugging-crashes.md).

**Partition**
:   A slice of a disk with its own filesystem or purpose, recorded in a partition table (GPT on modern systems). See [module 09](09-disks-and-filesystems.md).

**Password hashing**
:   Storing a password as a slow, salted, memory-hard hash, so a stolen `/etc/shadow` is expensive to attack by guessing. Rocky 10 uses yescrypt. See [module 60](60-four-promises-hashes-and-randomness.md).

**Patch repo**
:   `staging/patch/PKG`: YAML files listing the debranding actions `pv2` applies to one package. A package with no patch repo has no debranding actions. See [module 45](45-pipeline-source-to-build.md).

**Payload digest (PAYLOADDIGEST)**
:   The checksum of a package's files, recorded in its signed header and read with `%{PAYLOADDIGEST}`. It is the working test for "same content", because file timestamps and build IDs can differ. See [module 40](40-how-an-os-gets-built.md), [module 48](48-trust-secure-boot-and-reproducibility.md) and [module 49](49-build-your-own-packages-and-repo.md).

**Payload (RPM)**
:   The last part of an RPM file: a compressed cpio archive of the files. Most Rocky 10.2 packages use zstd, `kernel-core` uses xz and source RPMs use gzip. See [module 41](41-anatomy-of-a-package.md).

**PCR (Platform Configuration Register)**
:   A TPM register that accumulates hashes of what booted (firmware, Secure Boot state, boot loader). A secret sealed to PCR values is released only if the boot measured the same. PCR 7 (Secure Boot policy) is the common choice. See [module 30](30-network-bound-encryption.md).

**PE file**
:   The executable format UEFI boot files use (`shimx64.efi`, `grubx64.efi`, `vmlinuz`). See [module 48](48-trust-secure-boot-and-reproducibility.md).

**Peridot**
:   A cloud-native RPM build system written in Go by the Rocky community. It built Rocky Linux 9.0 to 9.6 and the early Rocky 10 content (until 2025-05-16). Rocky now builds with Koji, but many installed packages still carry Peridot build hosts, and Peridot's code base also holds Apollo, the errata service. See [module 21](21-inside-rocky-linux.md). More in [module 45](45-pipeline-source-to-build.md).

**Permissive mode**
:   An SELinux mode where denials are logged but not enforced. Useful for brief testing, never as a fix. See [module 16](16-selinux.md).

**PHC (PTP Hardware Clock)**
:   A clock inside a network card that timestamps packets in hardware for PTP. `phc2sys` copies its time to the system clock. See [module 36](36-time-synchronization.md).

**PID (Process ID)**
:   The number that identifies a process. PID 1 is systemd, the ancestor of all other processes. See [module 06](06-processes-and-signals.md).

**Pipe**
:   A connection that feeds one command's output into another's input, written `|`. See [module 02](02-shell-and-filesystem.md).

**pkcs11-provider**
:   The OpenSSL provider that reaches keys on smart cards and HSMs through PKCS#11, using `pkcs11:` URIs. It replaces the deprecated engine route on Rocky 10. See [module 63](63-rockys-crypto-stack.md).

**PKINIT**
:   Kerberos login with a certificate or smart card instead of a password. It uses RSA or elliptic-curve keys, so it is classical. See [module 69](69-house-of-locks-and-capstone.md).

**Playbook**
:   An Ansible YAML file of plays, each mapping a group of hosts to an ordered list of tasks. Run with `ansible-playbook`. See [module 32](32-ansible-and-system-roles.md).

**Pod**
:   A group of containers that share a network namespace and reach each other on `localhost`, as in Kubernetes. See [module 18](18-containers.md).

**Podman**
:   Rocky's daemonless container engine. Runs OCI containers, supports rootless use, and integrates with systemd through Quadlet. See [module 18](18-containers.md).

**Post-quantum cryptography (PQC)**
:   Public-key algorithms designed to resist a large quantum computer while running on today's hardware: ML-KEM for key exchange, ML-DSA and SLH-DSA for signatures. Only the public-key jobs change; hashes and symmetric ciphers stay, with long enough keys. See [module 67](67-the-quantum-threat-and-pqc.md). More in [module 68](68-post-quantum-on-rocky.md).

**PREEMPT_RT**
:   The kernel configuration that makes almost all kernel code preemptible (interrupt handlers become threads, spinlocks become sleeping locks), giving bounded worst-case latency. Built into `kernel-rt`. See [module 37](37-real-time-and-low-latency.md).

**Preimage**
:   An input that produces a given digest. Finding one would mean reversing the hash; a good hash makes it infeasible. See [module 60](60-four-promises-hashes-and-randomness.md).

**Principal (Kerberos)**
:   A name in a Kerberos realm: a user (`alice@LAB.TEST`) or a service (`host/client1.lab.test@LAB.TEST`). See [module 26](26-centralized-identity.md).

**Process**
:   A running program: code plus its memory, open files, user identity and other state, with a PID. See [module 06](06-processes-and-signals.md).

**procfs (/proc)**
:   A virtual filesystem where the kernel exposes information about processes and itself as files, such as `/proc/meminfo` and `/proc/PID/status`. See [module 01](01-how-linux-works.md).

**productmd**
:   A metadata format that describes a compose: which packages, images and trees it contains, with checksums, in files such as `composeinfo.json` and `images.json`. Pungi writes it, and Rocky publishes the JSON under `metadata/` on its download server. See [module 21](21-inside-rocky-linux.md). More in [module 46](46-pipeline-compose-to-your-server.md).

**Provenance**
:   The record of what built an artifact, from what source, and where. See [module 48](48-trust-secure-boot-and-reproducibility.md).

**PSI (Pressure Stall Information)**
:   Kernel statistics in `/proc/pressure/` showing what percentage of time tasks were stalled waiting for CPU, memory or I/O. See [module 19](19-performance-and-observability.md) and [module 25](25-memory-deep-dive.md).

**PSS (Proportional Set Size)**
:   A process's memory with shared pages divided among the processes sharing them, so PSS values add up correctly across processes, unlike RSS. See [module 25](25-memory-deep-dive.md).

**PTP (Precision Time Protocol)**
:   IEEE 1588 time synchronisation using hardware timestamps in NICs and switches, reaching sub-microsecond accuracy on a LAN. Provided by `linuxptp` (`ptp4l`, `phc2sys`). See [module 36](36-time-synchronization.md).

**Pungi**
:   The tool that turns a set of signed packages in a Koji tag into a compose: repositories, installer images and metadata. Rocky uses it as of 2026-11 (a compose takes about an hour), and Rocky's release engineers have an open request to replace it with something that scales better. See [module 21](21-inside-rocky-linux.md). More in [module 46](46-pipeline-compose-to-your-server.md).

**pv2**
:   Rocky's import and debranding tool, written in Python. It takes Red Hat's source from a public landing-zone repository, applies YAML patch instructions (replace a file, apply a patch, add a release suffix) and commits the result to the Git repository Koji builds from. It replaced the earlier Go tool srpmproc, which was archived in June 2025. See [module 21](21-inside-rocky-linux.md). More in [module 45](45-pipeline-source-to-build.md).

**PXE (Preboot Execution Environment)**
:   Network booting: firmware gets an address and a boot file name from DHCP, downloads the boot loader over TFTP, and starts the installer without any local media. UEFI HTTP boot is the modern variant. See [module 23](23-automated-installs.md).

## Q

**qcow2**
:   QEMU's copy-on-write disk image format, supporting thin provisioning, backing files and internal snapshots. See [module 27](27-virtualization-kvm.md). More in [module 44](44-images-cloud-container-bootc.md).

**qdisc (queueing discipline)**
:   The algorithm that decides how packets queue and leave a network interface: `fq_codel` by default, or `tbf`, `htb`, `netem` and others set with `tc`. See [module 34](34-nftables-and-traffic-control.md).

**QEMU**
:   The user-space program that emulates a VM's devices and, with KVM, runs its CPUs at near-native speed. Each running VM is one `qemu-kvm` process. See [module 27](27-virtualization-kvm.md).

**Quadlet**
:   Podman's way to run containers as systemd services: a short `.container` file that a systemd generator turns into a full unit. See [module 18](18-containers.md).

**Query format (--qf)**
:   The `rpm` option that prints chosen header tags, for example `rpm -q --qf '%{NAME} %{VERSION}\n' bash`. See [module 41](41-anatomy-of-a-package.md).

**Quorum**
:   The rule that a cluster partition may run resources only if it holds a majority of votes, which stops two halves from both acting. Two-node clusters need special handling or a quorum device. See [module 28](28-high-availability.md).

## R

**RAID**
:   Combining several disks for redundancy, speed or both. On Rocky, done with `mdadm` or LVM RAID. See [module 10](10-lvm-raid-and-encryption.md).

**rd.break**
:   A kernel argument that stops boot inside the initramfs with a shell, used to reset a lost root password. See [module 20](20-troubleshooting-playbook.md).

**Realm (Kerberos)**
:   A Kerberos administrative domain, written in capitals (`LAB.TEST`), usually matching the DNS domain. See [module 26](26-centralized-identity.md).

**ReaR (Relax-and-Recover)**
:   A bare-metal disaster recovery tool that builds a bootable rescue image of a system, recreates its disk layout on new hardware, and restores the backup. See [module 31](31-disaster-recovery-and-migration.md).

**RELR (packed relocations)**
:   A smaller relocation format in program files. Using it adds a `GLIBC_ABI_DT_RELR` requirement, which is why an EL10 binary can refuse to start on an older glibc. See [module 42](42-what-is-inside-an-os.md).

**Repo priority**
:   A per-repository number in which the lower value wins, even over a higher package version. See [module 52](52-capstone-myorg-lab.md).

**repo_gpgcheck**
:   A DNF repo option that makes DNF verify the detached signature on the repository metadata (`repomd.xml.asc`). It is separate from `gpgcheck`, which verifies each package. Rocky publishes the `.asc` file, but its stock repo files do not set `repo_gpgcheck`. See [module 21](21-inside-rocky-linux.md) and [module 05](05-software-rpm-and-dnf.md). More in [module 47](47-trust-signatures-and-keys.md).

**Repository (repo)**
:   A server directory of RPM packages plus metadata that DNF downloads from. Configured in `/etc/yum.repos.d/`. See [module 05](05-software-rpm-and-dnf.md).

**RequiredRSASize**
:   The OpenSSH setting for the smallest RSA key it accepts, written by the crypto policy: 2048 bits on DEFAULT, LEGACY and FIPS, 3072 on FUTURE. A smaller user or host key is refused. See [module 65](65-ssh-under-the-hood.md).

**Rescue mode**
:   A systemd target (`rescue.target`) with local filesystems mounted but no network services, for repairs as root. See [module 14](14-the-boot-process.md).

**Resource (Pacemaker)**
:   Anything a cluster starts, stops and monitors: an IP address, a filesystem, a service. Each is driven by a resource agent (OCF script or systemd unit). See [module 28](28-high-availability.md).

**Respin**
:   The last number of a compose ID: 0 is the first compose of that day, 1 the second. See [module 46](46-pipeline-compose-to-your-server.md).

**Rocky Linux**
:   A free, community enterprise Linux distribution, compatible with Red Hat Enterprise Linux, governed by the Rocky Enterprise Software Foundation. See [module 21](21-inside-rocky-linux.md).

**.rocky.0.N (release suffix)**
:   A suffix on a package's `Release`, as in `dnf-4.20.0-22.el10_2.rocky.0.1`, meaning Rocky itself changed the package (a debranding patch or local change). A package without it is a straight rebuild of the upstream source. See [module 21](21-inside-rocky-linux.md). More in [module 41](41-anatomy-of-a-package.md) and [module 42](42-what-is-inside-an-os.md).

**Role (Ansible)**
:   A reusable bundle of tasks, handlers, templates and default variables with a standard directory layout. See [module 32](32-ansible-and-system-roles.md).

**Root CA and leaf certificate**
:   A long-lived root certificate authority and the short-lived signing certificates issued under it. Rocky's Secure Boot root runs 2021-06-20 to 2031-06-18, and its leaf certificates last one year. See [module 29](29-secure-boot-and-drivers.md) and [module 48](48-trust-secure-boot-and-reproducibility.md).

**Rootless container**
:   A container run by an ordinary user, with no root privileges anywhere. Root inside maps to the user's own UID on the host through a user namespace. See [module 18](18-containers.md).

**RPM**
:   Both the package file format (`.rpm`) and the low-level tool that installs, queries and verifies packages. DNF uses it underneath. See [module 05](05-software-rpm-and-dnf.md).

**RPO (Recovery Point Objective)**
:   How much data you can afford to lose, measured in time. Nightly backups mean an RPO of up to 24 hours. See [module 31](31-disaster-recovery-and-migration.md).

**RSA**
:   The classic public-key algorithm, used for signatures (RSA-PSS) and, in old TLS 1.2, for key transport. Its security rests on factoring, which Shor's algorithm breaks. Rocky's packages are signed with an RSA key. See [module 62](62-key-exchange-kems-and-signatures.md).

**RSA key transport**
:   The old TLS 1.2 method where the client encrypts the session secret to the server's RSA key. It has no forward secrecy: whoever steals the key later can decrypt recorded traffic. TLS 1.3 removed it, and on Rocky only the LEGACY policy allows it. See [module 62](62-key-exchange-kems-and-signatures.md).

**RSS (Resident Set Size)**
:   The physical RAM a process is using right now, not counting memory swapped out or never touched. See [module 25](25-memory-deep-dive.md).

**RTO (Recovery Time Objective)**
:   How long a service can be down before recovery must be complete. See [module 31](31-disaster-recovery-and-migration.md).

**Run queue**
:   The list of tasks ready to run and waiting for a CPU. A long run queue means CPU saturation. See [module 19](19-performance-and-observability.md).

**runroot**
:   A Koji task type that runs one command inside a build environment. Rocky's compose uses it to run `lorax`. See [module 51](51-build-your-own-install-media.md).

## S

**Salt**
:   Random bytes stored in the clear next to a password hash, so equal passwords hash differently and precomputed tables are useless. It is not a secret. See [module 60](60-four-promises-hashes-and-randomness.md).

**Samba**
:   The software that lets Linux share files and printers with Windows using the SMB protocol, and join Active Directory. See [module 13](13-nfs-and-samba.md).

**SAN (Storage Area Network)**
:   A network dedicated to block storage, over which servers use remote disks (iSCSI, Fibre Channel, NVMe-oF) as if they were local. See [module 35](35-enterprise-storage.md).

**sar**
:   The sysstat tool that reports current and historical system activity from data in `/var/log/sa/`. See [module 19](19-performance-and-observability.md).

**SBAT (Secure Boot Advanced Targeting)**
:   Version metadata embedded in shim and GRUB that lets whole generations of vulnerable boot components be revoked by number instead of by hash, so the firmware's `dbx` doesn't overflow. See [module 29](29-secure-boot-and-drivers.md). More in [module 48](48-trust-secure-boot-and-reproducibility.md).

**SCHED_FIFO**
:   A real-time scheduling policy: the highest-priority runnable task runs until it blocks or yields, ahead of every normal task. Set with `chrt -f`. See [module 37](37-real-time-and-low-latency.md).

**Scope (systemd)**
:   A unit that groups processes systemd did not start itself, such as a login session or a container, so they get their own cgroup. See [module 18](18-containers.md).

**Scratch build**
:   A Koji build that never lands in a tag. Used to test whether a source builds. See [module 50](50-build-your-own-koji.md).

**Scriptlet**
:   A small shell script inside an RPM that runs on the target machine at install, upgrade or removal (`%pre`, `%post`, `%preun`, `%postun`). See [module 22](22-building-rpms.md). More in [module 41](41-anatomy-of-a-package.md).

**seccomp**
:   A kernel filter that limits which system calls a process may make. Containers use a default seccomp profile to block dangerous calls. See [module 18](18-containers.md).

**SECLEVEL**
:   OpenSSL's security level, set by the crypto policy in the `CipherString` line: `@SECLEVEL=2` on DEFAULT (about 112-bit strength and up, so RSA of at least 2048 bits) and 3 on FUTURE (128-bit). See [module 66](66-the-algorithm-catalog.md).

**Secure Boot**
:   A UEFI feature where firmware runs only boot code signed by a trusted key, and each stage verifies the next: firmware, shim, GRUB, kernel, modules. See [module 29](29-secure-boot-and-drivers.md). More in [module 48](48-trust-secure-boot-and-reproducibility.md).

**Seed**
:   The ready-made packages from outside a build loop that a bootstrap starts from (a seed buildroot). In the capstone, the seed repositories are the upstream repos a derivative takes every package from that it did not rebuild. See [module 40](40-how-an-os-gets-built.md) and [module 52](52-capstone-myorg-lab.md).

**SELinux**
:   Security-Enhanced Linux: mandatory access control that labels every process and file and allows only what the policy permits, even for root. See [module 16](16-selinux.md).

**Sequoia (sq)**
:   A modern OpenPGP implementation. RPM on Rocky 10 verifies package signatures through it (`rpm-sequoia`), and the `sq` command reads version 6 keys that GnuPG 2.4 cannot, such as Rocky's post-quantum signing key. Its allowed algorithms follow the crypto policy. See [module 68](68-post-quantum-on-rocky.md). More in [module 47](47-trust-signatures-and-keys.md).

**Service unit**
:   A systemd unit (`.service`) describing how to start, stop and supervise a program. See [module 07](07-systemd-and-services.md).

**Session ticket and PSK**
:   A sealed blob a TLS server gives the client so the next connection can resume as a pre-shared key (PSK) and skip the certificate. With 0-RTT the client may send data in its first message, which an attacker can replay. See [module 64](64-tls-under-the-hood.md).

**SHA-2 and SHA-3**
:   The two current hash families. SHA-2 (SHA-256, SHA-384, SHA-512) is everywhere on Rocky; SHA-3 has a different internal design and serves as a backup. At these sizes both are considered safe against quantum computers. See [module 60](60-four-promises-hashes-and-randomness.md).

**Shamir's Secret Sharing (sss)**
:   A way of splitting a secret into shares so that any *t* of them can rebuild it. Clevis's `sss` pin uses it to require, for example, Tang *and* the TPM. See [module 30](30-network-bound-encryption.md).

**Shell**
:   The program that reads your commands and runs them. Rocky's default is bash. See [module 02](02-shell-and-filesystem.md).

**shim**
:   A small first-stage boot loader signed by Microsoft after review (for each shim release) and carrying Rocky's certificate, so standard Secure Boot firmware can start Rocky's GRUB and kernel. Rocky's current shims are dual-signed, under both Microsoft's 2011 and 2023 CAs. It also manages MOKs. See [module 29](29-secure-boot-and-drivers.md). More in [module 48](48-trust-secure-boot-and-reproducibility.md).

**Shor's algorithm**
:   A quantum algorithm that factors numbers and computes discrete logarithms quickly. On a CRQC it breaks RSA, Diffie-Hellman and every elliptic-curve scheme, whatever the key size, which is why public-key cryptography must change. See [module 67](67-the-quantum-threat-and-pqc.md).

**SIG (Special Interest Group)**
:   A Rocky community team that maintains extra packages or builds beyond the core distribution, such as SIG/Cloud, SIG/Kernel and SIG/AltArch. See [module 21](21-inside-rocky-linux.md).

**Signal**
:   A short message the kernel delivers to a process, such as `SIGTERM` (please exit), `SIGKILL` (die now) or `SIGHUP` (reload). See [module 06](06-processes-and-signals.md).

**Signature header**
:   The second part of an RPM file. It holds the signature, the digests of the main header and any IMA file signatures, and sits outside the region the signature covers. See [module 41](41-anatomy-of-a-package.md) and [module 47](47-trust-signatures-and-keys.md).

**Silent fallback**
:   When a hybrid-capable client meets a classical-only peer, both agree on a classical group with no error and no log line. The connection works but is not post-quantum. Prove the group of each connection instead of assuming it. See [module 68](68-post-quantum-on-rocky.md).

**Slew and step**
:   The two ways to correct a clock: **slewing** runs it slightly fast or slow until the error is gone (time never jumps), **stepping** jumps it at once. chrony slews by default and steps only when told or at startup. See [module 36](36-time-synchronization.md).

**SLH-DSA**
:   A post-quantum signature built only on hash functions (FIPS 205, formerly SPHINCS+). Its signatures are large and signing is slow, but it does not depend on lattices, so it is the conservative backup. In Rocky's OpenSSL since 10.1; on 10.3 the policy also allows it for Sequoia and RPM. See [module 67](67-the-quantum-threat-and-pqc.md).

**Slice (systemd)**
:   A branch of the cgroup tree used to group and share resources between units: `system.slice`, `user.slice`, `machine.slice`. See [module 18](18-containers.md).

**SMB**
:   Server Message Block, the Windows file sharing protocol, provided on Linux by Samba. See [module 13](13-nfs-and-samba.md).

**SMI (System Management Interrupt)**
:   A firmware interrupt that freezes every CPU, invisibly to the OS, to run vendor housekeeping code. A source of unexplained latency spikes, found with `hwlatdetect`. See [module 37](37-real-time-and-low-latency.md).

**Snapshot (LVM)**
:   A point-in-time copy of a logical volume that stores only changed blocks, useful before risky changes. See [module 10](10-lvm-raid-and-encryption.md).

**SNI (Server Name Indication)**
:   The hostname a TLS client sends in its first message, so one IP address can serve many sites with different certificates. See [module 33](33-tls-and-crypto-policies.md). More in [module 64](64-tls-under-the-hood.md).

**Spec file**
:   The recipe for an RPM: where the source comes from, how to build and install it, which files belong to the package, its dependencies and scriptlets. Built with `rpmbuild`. See [module 22](22-building-rpms.md). More in [module 41](41-anatomy-of-a-package.md).

**Split brain**
:   When cluster nodes lose contact and more than one believes it should run the same resource, risking data corruption. Quorum and fencing prevent it. See [module 28](28-high-availability.md).

**squashfs**
:   A compressed read-only filesystem. The installer image is one. See [module 43](43-installer-and-install-media.md).

**SRPM (source RPM)**
:   A `.src.rpm` package holding a spec file plus the source tarballs and patches, from which binary RPMs are built. See [module 22](22-building-rpms.md). More in [module 41](41-anatomy-of-a-package.md).

**SSH**
:   Secure Shell: an encrypted protocol for logging in and running commands on remote machines. The server is `sshd`. See [module 17](17-security-hardening.md). More in [module 65](65-ssh-under-the-hood.md).

**SSH certificate**
:   A user or host public key signed by an SSH certificate authority, with names (principals) and a validity window. It replaces long `authorized_keys` and `known_hosts` lists. Made with `ssh-keygen -s`. See [module 65](65-ssh-under-the-hood.md).

**ssh-agent**
:   A small program that holds your unlocked private keys and signs on request, so the keys never leave it. To reach a host through another, prefer `ssh -J` over forwarding the agent. See [module 65](65-ssh-under-the-hood.md).

**sshd-session**
:   Since OpenSSH 9.8, the program that handles one SSH connection; `sshd` only listens and starts it. It splits further into a root monitor and an unprivileged child that talks to the network. Rocky 10 ships OpenSSH 9.9p1. See [module 65](65-ssh-under-the-hood.md).

**SSSD**
:   The System Security Services Daemon, which connects Rocky to central identity services like FreeIPA and Active Directory and caches logins. See [module 26](26-centralized-identity.md).

**Stage 1 and stage 2 (installer)**
:   Stage 1 is the kernel plus initrd, whose job is to find stage 2. Stage 2 is `images/install.img`, the installer's own small operating system. See [module 43](43-installer-and-install-media.md).

**Staging tree**
:   Rocky's public pre-release copy of a release under `stg/rocky/` on the download server, where it is tested before promotion to production. Beta and release-candidate trees live there too. See [module 46](46-pipeline-compose-to-your-server.md).

**Sticky bit**
:   A directory permission (`t`) that lets only a file's owner delete it, even if others can write to the directory. Set on `/tmp`. See [module 04](04-permissions-and-acls.md).

**STONITH ("Shoot The Other Node In The Head")**
:   Pacemaker's fencing: forcibly powering off or isolating a node that stopped responding, before its resources are started elsewhere, so it can't corrupt shared data. Required for a supported cluster. See [module 28](28-high-availability.md).

**Stratum**
:   A time source's distance from a reference clock: a GPS-fed server is stratum 1, its clients stratum 2, and so on. Lower isn't automatically better; measured accuracy matters more. See [module 36](36-time-synchronization.md).

**Stream cipher**
:   A cipher that turns a key and a nonce into a long keystream and XORs it with the data. ChaCha20 is one. Reusing a nonce under the same key reveals the XOR of two messages. See [module 61](61-symmetric-ciphers-and-aead.md).

**Strict kex**
:   An OpenSSH countermeasure to the Terrapin attack: during key exchange both sides refuse unexpected messages. It works only when both ends support it. See [module 65](65-ssh-under-the-hood.md).

**Subject Alternative Name (SAN)**
:   The certificate extension listing the DNS names and IP addresses it is valid for. Clients check only this, not the Common Name. See [module 33](33-tls-and-crypto-policies.md).

**Subpolicy (crypto policy module)**
:   A small change to a base crypto policy, written after a colon, as in `DEFAULT:NO-PQ`. Each one is a `.pmod` file, shipped in `/usr/share/crypto-policies/policies/modules/` or written by you in `/etc/crypto-policies/policies/modules/`. Rocky 10.3 ships eight, including `NO-PQ`, `TEST-PQ` and `NO-HMAC-SHA1`. See [module 63](63-rockys-crypto-stack.md). More in [module 66](66-the-algorithm-catalog.md).

**subuid / subgid**
:   Ranges of extra user and group IDs, assigned in `/etc/subuid` and `/etc/subgid`, that rootless containers map into their user namespace. See [module 18](18-containers.md).

**sudo**
:   A tool that lets permitted users run commands as root (or another user), with each use logged. Membership in `wheel` grants it on Rocky. See [module 03](03-users-groups-and-sudo.md).

**sVirt**
:   libvirt's use of SELinux to give each VM process and its disk images a unique MCS category, so a compromised VM can't touch another VM's files. See [module 27](27-virtualization-kvm.md).

**Swap**
:   Disk space used as overflow for memory pages that have not been used recently. See [module 09](09-disks-and-filesystems.md).

**Symbolic link (symlink)**
:   A small file that points to another path by name. If the target is removed, the link breaks. See [module 02](02-shell-and-filesystem.md).

**Symmetric encryption**
:   Encryption where both sides use the same secret key, such as AES or ChaCha20. It is fast enough for bulk data; the key itself comes from a key exchange or a passphrase. A 256-bit key stays strong against quantum computers. See [module 61](61-symmetric-ciphers-and-aead.md).

**syncv2**
:   Rocky's containerised staging-sync tool. It merges a fresh compose with the packages already in the staging tree, adds errata from Apollo, signs the repository metadata and swaps the new tree in, before testing and promotion to production. See [module 21](21-inside-rocky-linux.md). More in [module 46](46-pipeline-compose-to-your-server.md).

**sysctl**
:   A kernel tunable under `/proc/sys`, read and set with the `sysctl` command and made permanent in `/etc/sysctl.d/`. See [module 15](15-the-kernel.md).

**sysfs (/sys)**
:   A virtual filesystem where the kernel exposes devices, drivers and settings, including the cgroup tree at `/sys/fs/cgroup`. See [module 15](15-the-kernel.md).

**System call**
:   A request from a program to the kernel, such as `openat`, `read` or `execve`. The only way user programs get the kernel to act. See [module 01](01-how-linux-works.md).

**System Roles**
:   Ansible roles maintained by Red Hat and the linux-system-roles project (package `rhel-system-roles`) that configure common subsystems such as networking, time, SELinux and storage through one stable interface. See [module 32](32-ansible-and-system-roles.md).

**systemd**
:   PID 1 on Rocky: the init system and service manager that boots the system, starts and supervises services, and manages logs, timers and cgroups. See [module 07](07-systemd-and-services.md).

**system-release**
:   A capability that the `setup` package requires. Any package that provides it satisfies the dependency, which is why a second release package conflicts with `rocky-release`. See [module 52](52-capstone-myorg-lab.md).

## T

**Tag (cryptography)**
:   The short check value an AEAD cipher or a MAC attaches to a message, usually 16 bytes. If one bit of the message or the tag changes, verification fails and the data is rejected. See [module 61](61-symmetric-ciphers-and-aead.md).

**Tag (Koji)**
:   A named set of builds plus settings, which can inherit from a parent tag. A build tag decides what a build sees, a destination tag receives the result. See [module 45](45-pipeline-source-to-build.md) and [module 50](50-build-your-own-koji.md).

**Taint (kernel)**
:   Flags the kernel sets when something happened that may make bug reports unreliable, such as loading a proprietary or unsigned module or a previous oops. Read from `/proc/sys/kernel/tainted`; 0 means clean. See [module 24](24-debugging-crashes.md).

**Tang**
:   A tiny, stateless HTTP server that helps Clevis clients recover their disk keys without ever learning them. If a disk leaves the network, Tang is unreachable and the disk stays locked. See [module 30](30-network-bound-encryption.md).

**Target (Koji)**
:   A name that pairs two tags: build from one (the buildroot source), put the finished build in the other. See [module 45](45-pipeline-source-to-build.md) and [module 50](50-build-your-own-koji.md).

**Target (storage)**
:   The server side of a SAN protocol, which receives commands and serves disks (LUNs or namespaces). On Rocky, LIO provides iSCSI targets and `nvmet` NVMe targets. See [module 35](35-enterprise-storage.md).

**Target (systemd)**
:   A unit that groups others into a system state, such as `multi-user.target` or `graphical.target`. Replaces old runlevels. See [module 07](07-systemd-and-services.md).

**Task (Koji)**
:   A unit of work with an id. A build is a tree of tasks such as `build`, `buildArch`, `tagBuild` and `newRepo`. See [module 50](50-build-your-own-koji.md).

**tc (traffic control)**
:   The command that configures qdiscs, classes and filters on network interfaces, for shaping, policing, prioritising and emulating networks. See [module 34](34-nftables-and-traffic-control.md).

**TCG**
:   QEMU's software CPU emulation, used when the host has no KVM. Rocky 10 needs `-cpu max` under TCG for x86-64-v3. See [module 43](43-installer-and-install-media.md) and [module 51](51-build-your-own-install-media.md).

**TEST-PQ**
:   An experimental subpolicy that adds pure ML-KEM groups, ML-KEM-512 hybrids, more hybrids and composite ML-DSA signatures. Its own header says it is not for production and may disappear with the next update. On Rocky 10.0 it was the way to try the post-quantum preview; since 10.1 DEFAULT already uses hybrids, so you do not need it. See [module 68](68-post-quantum-on-rocky.md).

**Testrarc**
:   Rocky's tracker for manual test results on release candidates. The production instance went live on 2026-11-04. See [module 46](46-pipeline-compose-to-your-server.md).

**TGT (Ticket-Granting Ticket)**
:   The Kerberos ticket you get from the KDC when you log in (`kinit`). It proves who you are when you ask for service tickets, so you don't type your password again. See [module 26](26-centralized-identity.md).

**THP (Transparent Huge Pages)**
:   The kernel automatically backing large memory regions with 2 MiB pages. Usually a win, but some databases recommend `madvise` or `never` because of latency from compaction. Mode in `/sys/kernel/mm/transparent_hugepage/enabled`. See [module 25](25-memory-deep-dive.md).

**Timer (systemd)**
:   A `.timer` unit that starts a service on a schedule or after a delay, replacing many cron jobs. See [module 07](07-systemd-and-services.md).

**TLS (Transport Layer Security)**
:   The protocol that encrypts and authenticates network connections (HTTPS, SMTPS, LDAPS). Rocky's TLS libraries follow the system crypto policy. See [module 33](33-tls-and-crypto-policies.md). More in [module 64](64-tls-under-the-hood.md).

**TOFU (trust on first use)**
:   Accepting a server's key the first time you connect and checking it on every later visit. SSH works this way unless you compare the fingerprint another way or use host certificates. See [module 65](65-ssh-under-the-hood.md).

**Toolchain**
:   The compiler, linker and C library that turn source into programs. See [module 42](42-what-is-inside-an-os.md).

**TPM (Trusted Platform Module)**
:   A security chip (or firmware equivalent) that stores keys and records boot measurements in PCRs, and can seal secrets so they are released only to an unmodified boot. See [module 30](30-network-bound-encryption.md).

**.treeinfo**
:   A table of contents beside a package tree (images, the stage 2 path, variants). `boot.iso` has none; the tree the installer files come from does. See [module 43](43-installer-and-install-media.md).

**Trust anchor**
:   A CA certificate trusted without proof from anyone else: the end point of every certificate chain. On Rocky, add your own under `/etc/pki/ca-trust/source/anchors/` and run `update-ca-trust`. See [module 63](63-rockys-crypto-stack.md).

**Trust store**
:   The set of CA certificates the system trusts, managed by `ca-certificates` and `update-ca-trust`; add private CAs in `/etc/pki/ca-trust/source/anchors/`. See [module 33](33-tls-and-crypto-policies.md). More in [module 63](63-rockys-crypto-stack.md).

**tuned**
:   A service that applies a profile of performance settings for a workload type, managed with `tuned-adm`. See [module 19](19-performance-and-observability.md).

**Type enforcement**
:   The core SELinux rule style: a process of one type (domain) may access objects of certain types in certain ways. Everything else is denied. See [module 16](16-selinux.md).

## U

**UID (User ID)**
:   The number that identifies a user. UID 0 is root. Files store UIDs, not names. See [module 03](03-users-groups-and-sudo.md).

**umask**
:   A per-process mask that removes permission bits from newly created files, typically `0022`. See [module 04](04-permissions-and-acls.md).

**Unit**
:   Anything systemd manages, described by a unit file: services, sockets, timers, mounts, targets, slices, scopes. See [module 07](07-systemd-and-services.md).

**updateinfo**
:   The repository metadata that carries advisories to DNF. `dnf updateinfo` reads it. See [module 46](46-pipeline-compose-to-your-server.md).

**USE method**
:   A performance method: for every resource, check Utilization, Saturation and Errors. See [module 19](19-performance-and-observability.md).

**User namespace**
:   A namespace that maps user IDs inside to different IDs outside, so a process can be root inside while unprivileged on the host. See [module 18](18-containers.md).

**User space**
:   Everything that runs outside the kernel: shells, services and applications. User programs must ask the kernel to touch hardware. See [module 01](01-how-linux-works.md).

**Userland**
:   The ordinary programs and libraries, as opposed to the kernel and the boot chain. See [module 42](42-what-is-inside-an-os.md).

**UUID**
:   A unique identifier for a filesystem or partition, used in `/etc/fstab` so mounts survive device name changes. See [module 09](09-disks-and-filesystems.md).

## V

**v6 key**
:   An OpenPGP version 6 key (RFC 9580). GnuPG 2.4 cannot read it, which is why the second certificate in Rocky 10's key file makes GnuPG 2.4 reject the whole file. Rocky's post-quantum package key (ML-DSA-87 plus Ed448) is a v6 key; read it with `sq`. See [module 47](47-trust-signatures-and-keys.md). More in [module 68](68-post-quantum-on-rocky.md).

**Variant (compose)**
:   One repository family inside a compose: BaseOS, AppStream, CRB and so on. See [module 46](46-pipeline-compose-to-your-server.md).

**Vault (Rocky)**
:   The archive of older Rocky minor releases and their packages, kept at `dl.rockylinux.org/vault` after mirrors move on to the latest release. See [module 21](21-inside-rocky-linux.md). More in [module 49](49-build-your-own-packages-and-repo.md).

**vDSO**
:   A tiny library the kernel maps into every process so that time calls like `clock_gettime()` run in user space without a real system call. See [module 01](01-how-linux-works.md).

**virtio**
:   Paravirtualized device drivers (disk, network, balloon, RNG) designed for VMs, much faster than emulating real hardware. Disks appear as `/dev/vda`. See [module 27](27-virtualization-kvm.md).

**vmcore**
:   The memory dump of a crashed kernel saved by kdump under `/var/crash/`, analysed with the `crash` tool. See [module 24](24-debugging-crashes.md).

**VMM (virtual machine monitor)**
:   The user-space program that holds a KVM virtual machine and emulates its devices, such as QEMU or Firecracker. See [module 27](27-virtualization-kvm.md) and [module 38](38-sandboxing-and-microvms.md).

**Volume group (VG)**
:   An LVM pool made from one or more physical volumes, from which logical volumes are allocated. See [module 10](10-lvm-raid-and-encryption.md).

**Volume ID (ISO label)**
:   The short name stored in an ISO. GRUB (`search -l`) and the installer (`inst.stage2=hd:LABEL=`, `inst.ks=hd:LABEL=`) both find the media by it, so every one must match. See [module 43](43-installer-and-install-media.md) and [module 51](51-build-your-own-install-media.md).

**Volume key (LUKS)**
:   The random key that really encrypts a LUKS disk. Passphrases and TPM or Tang bindings only unlock a copy of it in a keyslot, so changing a passphrase does not re-encrypt the disk. See [module 69](69-house-of-locks-and-capstone.md).

**vsock (AF_VSOCK)**
:   A socket type for talking between a virtual machine and its host without any network configuration. See [module 38](38-sandboxing-and-microvms.md).

## W

**weak-updates and weak-modules**
:   `weak-modules` (from the `kmod` package) links a module into `weak-updates/` of a compatible newer kernel, so a module built for an earlier kernel can still load. See [module 29](29-secure-boot-and-drivers.md), [module 42](42-what-is-inside-an-os.md) and [module 48](48-trust-secure-boot-and-reproducibility.md).

**wheel**
:   The administrative group on Rocky. Members may use `sudo`. See [module 03](03-users-groups-and-sudo.md).

**WireGuard**
:   A small kernel VPN with fixed algorithms (Curve25519, ChaCha20-Poly1305, BLAKE2s), so the crypto policy does not reach it. Its handshake is classical; an optional preshared key, shared out of band, adds protection against harvest now, decrypt later. `sudo wg show` shows whether a peer has one. See [module 69](69-house-of-locks-and-capstone.md).

**WWN / WWID**
:   A worldwide unique identifier for a storage device. Multipath uses it to recognise that several paths lead to the same disk; stable names appear in `/dev/disk/by-id/`. See [module 35](35-enterprise-storage.md).

## X

**X25519**
:   Elliptic-curve Diffie-Hellman on Curve25519, with 32-byte public keys. It is Rocky's classical default in TLS (`curve25519-sha256` in SSH) and the classical half of the default hybrid. See [module 62](62-key-exchange-kems-and-signatures.md).

**X25519MLKEM768**
:   The hybrid TLS group that Rocky 10.1 and later put first on DEFAULT, LEGACY and FUTURE: X25519 and ML-KEM-768 run together, and both secrets feed the session key. The client's key share is 1,216 bytes (1,184 for ML-KEM plus 32 for X25519) and the server's is 1,120. It is defined in the IETF draft draft-ietf-tls-ecdhe-mlkem. Its SSH counterpart is `mlkem768x25519-sha256`. See [module 64](64-tls-under-the-hood.md). More in [module 62](62-key-exchange-kems-and-signatures.md).

**X.509 certificate**
:   The standard certificate format: a public key plus subject, issuer, validity dates and extensions, signed by a CA. Inspected with `openssl x509`. See [module 33](33-tls-and-crypto-policies.md). More in [module 64](64-tls-under-the-hood.md).

**x86-64-v3**
:   A level of the x86-64 instruction set that includes AVX2, BMI2 and FMA. Rocky 10 on x86 is built for it, so older CPUs (and VMs with a generic CPU model) can't run it. See [module 00](00-start-here.md). More in [module 42](42-what-is-inside-an-os.md).

**XBOOTLDR**
:   The partition type for `/boot` beside the ESP, from the Boot Loader Specification. Rocky's cloud image uses it. See [module 44](44-images-cloud-container-bootc.md).

**XFS**
:   Rocky's default filesystem: fast and scalable. It can grow but cannot shrink. See [module 09](09-disks-and-filesystems.md).

**XTS**
:   A block cipher mode for disk sectors, used by LUKS2's default `aes-xts-plain64`. It gives secrecy only: there is no tag, so it does not detect tampering. See [module 61](61-symmetric-ciphers-and-aead.md).

## Y

**yescrypt**
:   The slow, memory-hard password hash Rocky 10 uses for new passwords; its `/etc/shadow` fields start `$y$`. `passwd` picks it through PAM (`pam_unix.so yescrypt`), while `chpasswd` and `newusers` follow `ENCRYPT_METHOD` in `/etc/login.defs`. See [module 60](60-four-promises-hashes-and-randomness.md). More in [module 69](69-house-of-locks-and-capstone.md).

## Z

**Zombie process**
:   A process that has exited but whose parent has not yet collected its exit status. Shown as `Z` in `ps`; it uses no resources except a process table slot. See [module 06](06-processes-and-signals.md).

**Zone (firewalld)**
:   A named trust level (`public`, `internal`, `trusted`...) with its own rules, applied to interfaces or source networks. See [module 12](12-firewalld.md).

**zram**
:   A compressed block device in RAM, used as fast swap. See [module 25](25-memory-deep-dive.md).
