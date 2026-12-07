---
title: Home
description: An easy-to-follow, hands-on deep dive into how Rocky Linux really works.
hide:
  - toc
---

<div class="intro" markdown>
  <span class="intro__eyebrow">Rocky Linux 10 · Hands-on</span>
  <h1>Rocky Linux Deep Dive</h1>
  <p>
    Learn how Rocky Linux actually works, from the moment you press the power
    button to the packets leaving your network card. Plain English, real
    commands, interactive diagrams, and labs you run on your own VM. No kernel
    source code required.
  </p>
  <div class="intro__actions" markdown>
[Start here](00-start-here.md){ .md-button .md-button--primary }
[Browse modules](#modules){ .md-button }
  </div>
</div>

<div class="course-progress" hidden>
  <div class="course-progress__track"><span class="course-progress__fill"></span></div>
  <p class="course-progress__text"></p>
</div>

## How this course works

Every module follows the same rhythm: **why it matters → how it works (with a picture) → what it looks like on a real system → try it yourself.** You'll find:

<div class="feature-grid" markdown>

<div class="feature" markdown>
:material-cursor-default-click-outline: **Interactive diagrams**

Step through the boot process, click through the storage stack, and play with permission bits.
</div>

<div class="feature" markdown>
:material-flask-outline: **170+ hands-on labs**

Safe, self-cleaning exercises for a throwaway VM. Every lab tells you how to check your work.
</div>

<div class="feature" markdown>
:material-head-question-outline: **Checkpoints**

130+ quizzes, practice terminals, and flashcards so you know you've got it before moving on.
</div>

<div class="feature" markdown>
:material-tools: **Troubleshooting first**

Interactive decision trees and a capstone break-fix playbook for when things go wrong.
</div>

</div>

## Modules { #modules }

### Getting grounded

<div class="syllabus-grid">
  <a class="syllabus-card" href="00-start-here/">
    <span class="syllabus-card__index">00</span>
    <span class="syllabus-card__title">Start Here</span>
    <span class="syllabus-card__description">What Rocky Linux is, how to use this course, and building your lab VM.</span>
  </a>
  <a class="syllabus-card" href="01-how-linux-works/">
    <span class="syllabus-card__index">01</span>
    <span class="syllabus-card__title">How Linux Works</span>
    <span class="syllabus-card__description">The big picture: kernel vs user space, system calls, and "everything is a file".</span>
  </a>
  <a class="syllabus-card" href="02-shell-and-filesystem/">
    <span class="syllabus-card__index">02</span>
    <span class="syllabus-card__title">The Shell and the Filesystem</span>
    <span class="syllabus-card__description">How bash runs commands, pipes and redirection, and a tour of the directory tree.</span>
  </a>
</div>

### Running the system

<div class="syllabus-grid">
  <a class="syllabus-card" href="03-users-groups-and-sudo/">
    <span class="syllabus-card__index">03</span>
    <span class="syllabus-card__title">Users, Groups and sudo</span>
    <span class="syllabus-card__description">Identities, passwords, sudo, and what really happens when you log in (PAM).</span>
  </a>
  <a class="syllabus-card" href="04-permissions-and-acls/">
    <span class="syllabus-card__index">04</span>
    <span class="syllabus-card__title">Permissions and ACLs</span>
    <span class="syllabus-card__description">rwx, special bits, ACLs, attributes, and capabilities. With a live calculator.</span>
  </a>
  <a class="syllabus-card" href="05-software-rpm-and-dnf/">
    <span class="syllabus-card__index">05</span>
    <span class="syllabus-card__title">Software: RPM and DNF</span>
    <span class="syllabus-card__description">Packages, repositories, EPEL, updates, history, and rollback.</span>
  </a>
  <a class="syllabus-card" href="06-processes-and-signals/">
    <span class="syllabus-card__index">06</span>
    <span class="syllabus-card__title">Processes and Signals</span>
    <span class="syllabus-card__description">fork and exec, process states, /proc, signals, priorities, and the OOM killer.</span>
  </a>
  <a class="syllabus-card" href="07-systemd-and-services/">
    <span class="syllabus-card__index">07</span>
    <span class="syllabus-card__title">systemd and Services</span>
    <span class="syllabus-card__description">Units, dependencies, targets, timers, writing your own services, sandboxing.</span>
  </a>
  <a class="syllabus-card" href="08-logging-and-the-journal/">
    <span class="syllabus-card__index">08</span>
    <span class="syllabus-card__title">Logging and the Journal</span>
    <span class="syllabus-card__description">journalctl like a pro, rsyslog, log rotation, and reading logs in an incident.</span>
  </a>
</div>

### Storage and networking

<div class="syllabus-grid">
  <a class="syllabus-card" href="09-disks-and-filesystems/">
    <span class="syllabus-card__index">09</span>
    <span class="syllabus-card__title">Disks and Filesystems</span>
    <span class="syllabus-card__description">Block devices, partitions, XFS and ext4, inodes, links, mounting, fstab, swap.</span>
  </a>
  <a class="syllabus-card" href="10-lvm-raid-and-encryption/">
    <span class="syllabus-card__index">10</span>
    <span class="syllabus-card__title">LVM, RAID and Encryption</span>
    <span class="syllabus-card__description">Flexible volumes, snapshots, thin pools, mdadm RAID, and LUKS2.</span>
  </a>
  <a class="syllabus-card" href="11-networking/">
    <span class="syllabus-card__index">11</span>
    <span class="syllabus-card__title">Networking</span>
    <span class="syllabus-card__description">IP, subnets, routing, DNS, NetworkManager, and the life of a packet.</span>
  </a>
  <a class="syllabus-card" href="12-firewalld/">
    <span class="syllabus-card__index">12</span>
    <span class="syllabus-card__title">Firewalls with firewalld</span>
    <span class="syllabus-card__description">Zones, services, rich rules, forwarding, and nftables underneath.</span>
  </a>
  <a class="syllabus-card" href="13-nfs-and-samba/">
    <span class="syllabus-card__index">13</span>
    <span class="syllabus-card__title">File Sharing: NFS and Samba</span>
    <span class="syllabus-card__description">Share files with Linux and Windows clients, securely.</span>
  </a>
</div>

### Under the hood

<div class="syllabus-grid">
  <a class="syllabus-card" href="14-the-boot-process/">
    <span class="syllabus-card__index">14</span>
    <span class="syllabus-card__title">The Boot Process</span>
    <span class="syllabus-card__description">UEFI, GRUB2, the kernel, dracut and the initramfs, systemd, and rescue mode.</span>
  </a>
  <a class="syllabus-card" href="15-the-kernel/">
    <span class="syllabus-card__index">15</span>
    <span class="syllabus-card__title">The Kernel</span>
    <span class="syllabus-card__description">System calls, modules, /proc and /sys, sysctl, memory, and kdump.</span>
  </a>
  <a class="syllabus-card" href="16-selinux/">
    <span class="syllabus-card__index">16</span>
    <span class="syllabus-card__title">SELinux</span>
    <span class="syllabus-card__description">Labels, type enforcement, booleans, and fixing denials without turning it off.</span>
  </a>
  <a class="syllabus-card" href="17-security-hardening/">
    <span class="syllabus-card__index">17</span>
    <span class="syllabus-card__title">Security Hardening</span>
    <span class="syllabus-card__description">Patching, SSH, crypto policies, auditd, AIDE, and OpenSCAP compliance scans.</span>
  </a>
  <a class="syllabus-card" href="18-containers/">
    <span class="syllabus-card__index">18</span>
    <span class="syllabus-card__title">Containers from the Ground Up</span>
    <span class="syllabus-card__description">Namespaces, cgroups v2, then Podman, rootless containers, and Quadlet.</span>
  </a>
  <a class="syllabus-card" href="19-performance-and-observability/">
    <span class="syllabus-card__index">19</span>
    <span class="syllabus-card__title">Performance and Observability</span>
    <span class="syllabus-card__description">The USE method, sar, tuned, perf, and eBPF tools made approachable.</span>
  </a>
</div>

### Putting it together

<div class="syllabus-grid">
  <a class="syllabus-card" href="20-troubleshooting-playbook/">
    <span class="syllabus-card__index">20</span>
    <span class="syllabus-card__title">Troubleshooting Playbook</span>
    <span class="syllabus-card__description">A method plus real break-fix scenarios that tie every module together.</span>
  </a>
  <a class="syllabus-card" href="cheat-sheet/">
    <span class="syllabus-card__index">Ref</span>
    <span class="syllabus-card__title">Command Cheat Sheet</span>
    <span class="syllabus-card__description">Every command from the course, grouped by task.</span>
  </a>
  <a class="syllabus-card" href="glossary/">
    <span class="syllabus-card__index">Ref</span>
    <span class="syllabus-card__title">Glossary</span>
    <span class="syllabus-card__description">Plain-English definitions for every term you'll meet.</span>
  </a>
</div>

## Deep cuts (advanced electives) { #deep-cuts }

The topics most Linux guides skip. Take them after the core track, in any order.

<div class="syllabus-grid">
  <a class="syllabus-card syllabus-card--elective" href="21-inside-rocky-linux/">
    <span class="syllabus-card__index">21</span>
    <span class="syllabus-card__title">Inside Rocky Linux</span>
    <span class="syllabus-card__description">How Rocky is built from source, signed, mirrored and delivered, and how to verify every step.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="22-building-rpms/">
    <span class="syllabus-card__index">22</span>
    <span class="syllabus-card__title">Building RPM Packages</span>
    <span class="syllabus-card__description">Spec files, rpmbuild, mock, patching an SRPM, and running your own signed repo.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="23-automated-installs/">
    <span class="syllabus-card__index">23</span>
    <span class="syllabus-card__title">Automated Installs</span>
    <span class="syllabus-card__description">Kickstart, PXE boot, Image Builder, cloud-init, and image mode with bootc.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="24-debugging-crashes/">
    <span class="syllabus-card__index">24</span>
    <span class="syllabus-card__title">Debugging Crashes</span>
    <span class="syllabus-card__description">Core dumps, coredumpctl, debuginfo, gdb, and kernel crash analysis with kdump.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="25-memory-deep-dive/">
    <span class="syllabus-card__index">25</span>
    <span class="syllabus-card__title">Memory Deep Dive</span>
    <span class="syllabus-card__description">Virtual memory, reclaim, swap and zram, NUMA, huge pages, and pressure stall info.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="26-centralized-identity/">
    <span class="syllabus-card__index">26</span>
    <span class="syllabus-card__title">Centralized Identity</span>
    <span class="syllabus-card__description">SSSD, Kerberos, FreeIPA, and joining Active Directory.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="27-virtualization-kvm/">
    <span class="syllabus-card__index">27</span>
    <span class="syllabus-card__title">Virtualization with KVM</span>
    <span class="syllabus-card__description">KVM, QEMU and libvirt: build, network, snapshot and tune virtual machines.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="28-high-availability/">
    <span class="syllabus-card__index">28</span>
    <span class="syllabus-card__title">High Availability</span>
    <span class="syllabus-card__description">Pacemaker and Corosync clusters, fencing, and resources that fail over.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="29-secure-boot-and-drivers/">
    <span class="syllabus-card__index">29</span>
    <span class="syllabus-card__title">Secure Boot and Drivers</span>
    <span class="syllabus-card__description">The UEFI trust chain, shim and MOK, signing kernel modules, DKMS vs kmods, and NVIDIA done right.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="30-network-bound-encryption/">
    <span class="syllabus-card__index">30</span>
    <span class="syllabus-card__title">Clevis, Tang and TPM2</span>
    <span class="syllabus-card__description">Encrypted servers that unlock themselves safely, plus measured boot and PCR policy.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="31-disaster-recovery-and-migration/">
    <span class="syllabus-card__index">31</span>
    <span class="syllabus-card__title">Disaster Recovery and Migration</span>
    <span class="syllabus-card__description">ReaR bare-metal recovery, and planning major-version moves when there's no in-place upgrade.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="32-ansible-and-system-roles/">
    <span class="syllabus-card__index">32</span>
    <span class="syllabus-card__title">Ansible and System Roles</span>
    <span class="syllabus-card__description">Idempotent fleet management with ansible-core and the RHEL System Roles.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="33-tls-and-crypto-policies/">
    <span class="syllabus-card__index">33</span>
    <span class="syllabus-card__title">TLS and Crypto Policies</span>
    <span class="syllabus-card__description">Crypto policies, your own CA, web TLS, debugging handshakes, and post-quantum crypto.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="34-nftables-and-traffic-control/">
    <span class="syllabus-card__index">34</span>
    <span class="syllabus-card__title">nftables and Traffic Control</span>
    <span class="syllabus-card__description">Raw nftables, packet tracing, and shaping traffic with tc and netem.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="35-enterprise-storage/">
    <span class="syllabus-card__index">35</span>
    <span class="syllabus-card__title">Enterprise Storage</span>
    <span class="syllabus-card__description">SAN storage over iSCSI and NVMe/TCP, multipathing, I/O schedulers, and fio.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="36-time-synchronization/">
    <span class="syllabus-card__index">36</span>
    <span class="syllabus-card__title">Time Synchronization</span>
    <span class="syllabus-card__description">Why time breaks everything, chrony internals, authenticated NTP, and precision PTP.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="37-real-time-and-low-latency/">
    <span class="syllabus-card__index">37</span>
    <span class="syllabus-card__title">Real-Time and Low Latency</span>
    <span class="syllabus-card__description">kernel-rt, CPU isolation, IRQ affinity, tuned profiles, and measuring jitter.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="38-sandboxing-and-microvms/">
    <span class="syllabus-card__index">38</span>
    <span class="syllabus-card__title">Sandboxing and MicroVMs</span>
    <span class="syllabus-card__description">io_uring, unprivileged user namespaces, gVisor, Kata and krun, and Firecracker microVMs for untrusted workloads.</span>
  </a>
</div>

## How Rocky gets built (a series) { #how-rocky-gets-built }

A second track for when you want to know how the system you run gets made. It follows one package from Red Hat's source to your server using only public tools, then has you build a small distribution of your own. It is long (about 43 hours end to end) and every lab says whether it was tested. Take it after the core track and modules 21 and 22.

<div class="syllabus-grid">
  <a class="syllabus-card syllabus-card--elective" href="series-how-rocky-gets-built/">
    <span class="syllabus-card__index">Start</span>
    <span class="syllabus-card__title">Start here</span>
    <span class="syllabus-card__description">How the series works: four laps, four reading tracks, what every lab status means and what was and was not tested.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="40-how-an-os-gets-built/">
    <span class="syllabus-card__index">40</span>
    <span class="syllabus-card__title">How an OS Gets Built</span>
    <span class="syllabus-card__description">The map: what an OS is made of, why nobody builds one from nothing, and the thirteen steps from source to server.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="41-anatomy-of-a-package/">
    <span class="syllabus-card__index">41</span>
    <span class="syllabus-card__title">Anatomy of a Package</span>
    <span class="syllabus-card__description">Take one Rocky RPM apart byte by byte, then open the source RPM and spec behind it.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="42-what-is-inside-an-os/">
    <span class="syllabus-card__index">42</span>
    <span class="syllabus-card__title">What Is Inside an OS</span>
    <span class="syllabus-card__description">Layers, the packages that make it Rocky, and the x86-64-v3 baseline read from a binary.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="43-installer-and-install-media/">
    <span class="syllabus-card__index">43</span>
    <span class="syllabus-card__title">Installer and Install Media</span>
    <span class="syllabus-card__description">What is on boot.iso, how the installer runs, and how to prove your download is the real file.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="44-images-cloud-container-bootc/">
    <span class="syllabus-card__index">44</span>
    <span class="syllabus-card__title">Images: Cloud, Container and bootc</span>
    <span class="syllabus-card__description">The same packages in four shapes, and what each shape leaves out.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="45-pipeline-source-to-build/">
    <span class="syllabus-card__index">45</span>
    <span class="syllabus-card__title">Rocky's Pipeline I: Source to Build</span>
    <span class="syllabus-card__description">Follow one package from Red Hat source to a Koji build with public tools only.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="46-pipeline-compose-to-your-server/">
    <span class="syllabus-card__index">46</span>
    <span class="syllabus-card__title">Rocky's Pipeline II: Compose to Your Server</span>
    <span class="syllabus-card__description">Compose, staging, mirrors and advisories, with the real timestamps.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="47-trust-signatures-and-keys/">
    <span class="syllabus-card__index">47</span>
    <span class="syllabus-card__title">Trust I: Signatures and Keys</span>
    <span class="syllabus-card__description">What a green rpm -K proves, what it never did, and where the keys live.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="48-trust-secure-boot-and-reproducibility/">
    <span class="syllabus-card__index">48</span>
    <span class="syllabus-card__title">Trust II: Secure Boot and Reproducibility</span>
    <span class="syllabus-card__description">Firmware to kernel module with real signers, then what "the same build" can prove.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="49-build-your-own-packages-and-repo/">
    <span class="syllabus-card__index">49</span>
    <span class="syllabus-card__title">Build Your Own Packages and Repository</span>
    <span class="syllabus-card__description">A package chain, your own key, a signed repository, and an exact rebuild of Rocky's which.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="50-build-your-own-koji/">
    <span class="syllabus-card__index">50</span>
    <span class="syllabus-card__title">Build Your Own Koji</span>
    <span class="syllabus-card__description">A one-VM Koji with a builder, tags and a target, compared with Rocky's public hub.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="51-build-your-own-install-media/">
    <span class="syllabus-card__index">51</span>
    <span class="syllabus-card__title">Build Your Own Install Media</span>
    <span class="syllabus-card__description">A lorax boot ISO, a kickstart, a check against the official ISO, and a read-along boot test.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="52-capstone-myorg-lab/">
    <span class="syllabus-card__index">52</span>
    <span class="syllabus-card__title">Capstone: MyOrg Lab</span>
    <span class="syllabus-card__description">Build a small distribution of your own on Rocky packages, checked by a script.</span>
  </a>
</div>

## Locks, keys and proof (a series) { #locks-keys-and-proof }

Cryptography on Rocky Linux, from AES to post-quantum. Ten modules on what each algorithm does, how Rocky's crypto policy picks them for TLS and SSH, and how to prove your server already uses hybrid post-quantum key exchange. Take it after the core track; modules 17 and 33 are good preparation.

<div class="syllabus-grid">
  <a class="syllabus-card syllabus-card--elective" href="series-locks-keys-and-proof/">
    <span class="syllabus-card__index">Start</span>
    <span class="syllabus-card__title">Start here</span>
    <span class="syllabus-card__description">Four promises, one crypto strip, four reading tracks, and an honest note on what was captured on Rocky 10.3.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="60-four-promises-hashes-and-randomness/">
    <span class="syllabus-card__index">60</span>
    <span class="syllabus-card__title">Four promises and one key cutter</span>
    <span class="syllabus-card__description">Randomness, hashes, MACs and password hashing: the tools that need no key pair.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="61-symmetric-ciphers-and-aead/">
    <span class="syllabus-card__index">61</span>
    <span class="syllabus-card__title">Locking the data</span>
    <span class="syllabus-card__description">AES, ChaCha20, modes and AEAD, from the XOR trick to the LUKS header on your disk.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="62-key-exchange-kems-and-signatures/">
    <span class="syllabus-card__index">62</span>
    <span class="syllabus-card__title">Strangers agree on a secret</span>
    <span class="syllabus-card__description">Key exchange, KEMs, signatures and forward secrecy, drawn as boxes, paint and wax seals.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="63-rockys-crypto-stack/">
    <span class="syllabus-card__index">63</span>
    <span class="syllabus-card__title">Rocky's crypto stack</span>
    <span class="syllabus-card__description">OpenSSL, GnuTLS, NSS and friends under one crypto policy, one trust store and one FIPS switch.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="64-tls-under-the-hood/">
    <span class="syllabus-card__index">64</span>
    <span class="syllabus-card__title">TLS under the hood</span>
    <span class="syllabus-card__description">A real Rocky 10.3 TLS 1.3 handshake, message by message, plus certificates in 2026.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="65-ssh-under-the-hood/">
    <span class="syllabus-card__index">65</span>
    <span class="syllabus-card__title">SSH under the hood</span>
    <span class="syllabus-card__description">Transport, user auth and channels; host keys, who picks the algorithms, certificates and agents.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="66-the-algorithm-catalog/">
    <span class="syllabus-card__index">66</span>
    <span class="syllabus-card__title">The algorithm catalog</span>
    <span class="syllabus-card__description">Every algorithm name decoded, and what LEGACY, DEFAULT, FUTURE and FIPS allow.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="67-the-quantum-threat-and-pqc/">
    <span class="syllabus-card__index">67</span>
    <span class="syllabus-card__title">The quantum threat and the new maths</span>
    <span class="syllabus-card__description">Shor, Grover, harvest now decrypt later, and the new ML-KEM, ML-DSA and SLH-DSA family.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="68-post-quantum-on-rocky/">
    <span class="syllabus-card__index">68</span>
    <span class="syllabus-card__title">Post-quantum on Rocky</span>
    <span class="syllabus-card__description">Prove your server already uses hybrid ML-KEM, find the gaps, and migrate calmly.</span>
  </a>
  <a class="syllabus-card syllabus-card--elective" href="69-house-of-locks-and-capstone/">
    <span class="syllabus-card__index">69</span>
    <span class="syllabus-card__title">House of locks</span>
    <span class="syllabus-card__description">LUKS, DNSSEC, Kerberos, Secure Boot and more, then a seeded-fault capstone.</span>
  </a>
</div>

## Suggested paths

Working straight through (00 → 20) is the best way to learn. If you have a specific goal, these shortcuts work too:

| If you want to… | Take these modules |
|---|---|
| Become a capable Rocky admin fast | 00 → 02 → 03 → 04 → 05 → 07 → 08 → 09 → 11 → 12 |
| Run containers in production | 01 → 06 → 07 → 16 → 18 → 19 |
| Pass a security review | 03 → 04 → 12 → 16 → 17 → 29 → 30 → 33 |
| Get good at fixing broken servers | 07 → 08 → 14 → 19 → 20 → 24 |
| Go deep on how Rocky itself works | 05 → 14 → 21 → 22 → 23 |
