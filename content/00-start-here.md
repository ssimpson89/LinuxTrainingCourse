---
title: Start Here
description: What Rocky Linux is, how this course works, and how to build the lab VM you'll use in every module.
---

# 00 · Start Here

<ul class="module-meta">
  <li>⏱ ~1 hour</li>
  <li>3 labs</li>
  <li>No prerequisites</li>
</ul>

Most people learn Linux by copying commands from blog posts until something works. That gets you through the day, but the first time a server won't boot, a service won't start, or a disk fills up at 2am, copied commands run out. This course gives you the next level: a clear picture of **how Rocky Linux actually works**, so you can reason about problems you've never seen before.

!!! abstract "What you'll learn"
    - What Rocky Linux is and how it relates to Fedora, CentOS Stream, and RHEL
    - How the course is organised and how to get the most out of it
    - How to build a lab virtual machine you can break and restore safely
    - How to get help on any command, offline, using man pages

## The course in one sentence

> **Rocky Linux is a free copy of Red Hat Enterprise Linux, and this course teaches you how it works underneath, one simple idea per module, on a practice machine you are allowed to break.**

Keep that sentence in mind and the rest of this page is just detail. You'll learn what Rocky is, how the modules are laid out, and how to build that practice machine.

### Words you'll see

| Word | Plain meaning |
|---|---|
| **kernel** | The core program that runs the hardware and shares it between all other programs |
| **distribution** (distro) | The kernel plus thousands of tested tools, packaged so you can install and update them |
| **RHEL** | Red Hat Enterprise Linux, the commercial distribution Rocky is rebuilt from |
| **major / minor version** | A new platform (9 → 10) / a refresh of the same platform (10.0 → 10.1) |
| **VM** | Virtual machine: a pretend computer running inside your real one |
| **snapshot** | A saved copy of a VM's whole state that you can roll back to in seconds |
| **man page** | The manual for a command or file, installed on the machine itself |

## What is Rocky Linux?

**Linux** is, strictly speaking, just the **kernel**: the core program that controls the hardware and shares it between everything else. On its own it can't do anything useful for you. To get a working system you need thousands of other pieces: a shell, core utilities like `ls` and `cp`, a service manager, a package manager, networking tools, security frameworks, and so on.

A **distribution** (or "distro") is a curated, tested bundle of the kernel plus all of those pieces, with a way to install and update them. **Rocky Linux** is a free, community-built distribution designed to be **bug-for-bug compatible with Red Hat Enterprise Linux (RHEL)**. If a program, a script, or a skill works on RHEL, it works on Rocky.

It was started in 2020 by Gregory Kurtzer (one of the original CentOS founders) after CentOS Linux was discontinued, and it is governed by the Rocky Enterprise Software Foundation (RESF).

### Where Rocky comes from

Enterprise Linux is built in stages. New ideas land first in Fedora, get stabilised in CentOS Stream, ship as RHEL, and are then rebuilt from source as Rocky Linux.

```mermaid
flowchart LR
    F["Fedora<br/>fast-moving, new features"] --> S["CentOS Stream<br/>the next RHEL minor release, in public"]
    S --> R["RHEL<br/>commercial, supported"]
    R -- "rebuilt from source" --> K["Rocky Linux<br/>free, RHEL-compatible"]
```

That pipeline is why Rocky is predictable: by the time a feature reaches you, it has been through years of testing. It is also why this course applies almost word for word to RHEL, AlmaLinux, Oracle Linux, and CentOS Stream.

### Versions and support

Rocky uses **major versions** (8, 9, 10) and **minor releases** (10.0, 10.1, …).

- A **major version** is a new platform: a new kernel series, new defaults, and features added or removed. You move between majors by reinstalling (or with a migration tool), not with a normal update.
- A **minor release** is a refresh of the same platform, delivered roughly every six months. Going from 10.0 to 10.1 is just `sudo dnf upgrade`.

| Version | Kernel series | Released | Supported until |
|---|---|---|---|
| Rocky Linux 10 | 6.12 | June 2025 | May 2035 |
| Rocky Linux 9 | 5.14 | July 2022 | May 2032 |
| Rocky Linux 8 | 4.18 | June 2021 (8.4) | May 2029 |

Each major version gets about ten years of security updates. That long life is the whole point of an enterprise distribution: you can build on it and not have the ground move under you.

??? question "Under the hood: the two phases of a major version's life"
    The ten years come in two halves, mirroring RHEL. For roughly the first five years (**active support**) each major gets new minor releases with new features and hardware enablement. After that it is in **security support**: only security and critical bug fixes, no new minor releases. Rocky 8 entered that phase in May 2024; Rocky 9 does so in May 2027; Rocky 10 in May 2030. Planning a fleet? Budget the big migration before the *security* end date, but expect new hardware to want the newer major long before it.

    Two more things that confuse people:

    - The kernel's **series** never changes within a major. Rocky 10 will still say `6.12.0-…` in 2034. Red Hat backports fixes and even whole features into it, so the version number tells you very little about what the kernel can do. The `-124.8.1.el10_1` part (the package release) is what moves.
    - Every Rocky 10 minor release shares one codename, **Red Quartz** (Rocky 9 is Blue Onyx, Rocky 8 is Green Obsidian). The minor number is what tells you where you are.

!!! version "Rocky 9 vs 10"
    This course targets **Rocky Linux 10**. Rocky 9 is still everywhere, and 95% of what you learn here applies to it unchanged. Where Rocky 9 behaves differently in a way that would trip you up, you'll see a green callout like this one.

<div class="quiz" data-answer="3" markdown>

Your team runs Rocky Linux 10.0. A colleague says "we need to reinstall to get to 10.1." Are they right?

- Yes, every release needs a reinstall
- Yes, but only on servers using LVM
- No, minor releases are a normal `dnf upgrade`
- No, Rocky never changes after installation

Correct. Minor releases (10.0 → 10.1 → 10.2) are delivered as ordinary package updates. Only major versions (9 → 10) need a reinstall or a migration tool.

</div>

## How this course works

The course has 39 modules: a **core track** of 21 modules in five parts, where each part builds on the one before it, plus 18 **Deep Cuts** electives that go further than almost any other Linux course. A separate series of 14 modules, [How Rocky Gets Built](series-how-rocky-gets-built.md) (modules 40 to 53), explains how the distribution you are learning is itself built, signed and shipped, and lets you build a small one of your own. A third series, [Locks, Keys and Proof](series-locks-keys-and-proof.md) (modules 60 to 69), is a deep dive into cryptography on Rocky: hashes, ciphers, key exchange and signatures, TLS and SSH, every algorithm name, and post-quantum crypto.

```mermaid
flowchart TB
    A["Getting grounded<br/>00–02"] --> B["Running the system<br/>03–08"]
    B --> C["Storage and networking<br/>09–13"]
    C --> D["Under the hood<br/>14–19"]
    D --> E["Putting it together<br/>20 + reference"]
    E --> F["Deep Cuts electives<br/>21–38, any order"]
```

Every module has the same shape, so you always know where you are:

1. **The big picture.** It opens with the whole topic in **one plain sentence** in a quote box, like the one at the top of this page. Then a diagram, the few things that solve most problems, and a "Words you'll see" table. If you only read this part, you'll still understand the idea.
2. **Concept sections.** Each one explains a problem, the idea that solves it, and what it looks like on a real system, usually as a short story: symptom, evidence, reasoning, fix, check.
3. **Checkpoints.** Short quizzes. Click an answer; if you're wrong you can try again.
4. **Labs.** Hands-on exercises on your VM, each with a "Check your work" step and a clean-up.
5. **Pitfalls, cheat sheet, recap.** The things that bite people, the commands in one table, and the key ideas.

### The building blocks you'll see

Here is a sample of each so you recognise them later.

!!! analogy "Think of it like…"
    Yellow boxes are analogies: a familiar picture to hang a new idea on.

!!! example "Try it"
    Purple boxes are quick one-to-three-command experiments to run right now.

!!! pitfall "A classic mistake"
    Red boxes describe mistakes almost everyone makes once, and how to spot them.

??? question "For the curious: what's in a collapsed box?"
    Collapsed boxes hold optional deeper detail. Skip them on your first pass if you like. Nothing later depends on them: if you skip every collapsed box, you still get a correct, complete picture. Open them all and you get the expert depth.

??? success "Answer"
    Green collapsed boxes hide the answer to a practice question. Try it yourself first, then click to check.

Interactive diagrams look like this. Click a layer:

<div class="layers" data-hint="Click a part of the course to see what it covers." markdown>

<div class="layer" data-label="Deep Cuts (electives)" data-tag="21–38" markdown>

The topics most guides skip: how Rocky itself is built and signed, RPM packaging, Kickstart and PXE, crash dumps, memory internals, FreeIPA, KVM, Pacemaker, Secure Boot and drivers, Clevis/Tang, disaster recovery, Ansible, TLS and post-quantum crypto, nftables, SAN storage, time sync, real-time tuning, and sandboxing with microVMs.

</div>

<div class="layer" data-label="Putting it together" data-tag="20" markdown>

A troubleshooting playbook with real break-fix scenarios, plus a cheat sheet and glossary.

</div>

<div class="layer" data-label="Under the hood" data-tag="14–19" markdown>

Boot, the kernel, SELinux, hardening, containers, and performance. This is where Linux stops being magic.

</div>

<div class="layer" data-label="Storage and networking" data-tag="09–13" markdown>

Disks, filesystems, LVM, RAID, encryption, networking, firewalls, and file sharing.

</div>

<div class="layer" data-label="Running the system" data-tag="03–08" markdown>

Users, permissions, packages, processes, services, and logs: the daily work of running a server.

</div>

<div class="layer" data-label="Getting grounded" data-tag="00–02" markdown>

What Linux is, how the pieces fit together, and how to drive the shell.

</div>

</div>

Commands appear in terminal blocks. `$` means "run as your normal user"; `#` means "run as root". You don't type the prompt, and the copy button skips it for you. Lines without a prompt are output:

```console
$ cat /etc/rocky-release
Rocky Linux release 10.1 (Red Quartz)
```

Your exact output (version numbers, dates, sizes) will differ a little. That's fine.

## Your lab environment

You'll learn ten times faster by doing. Every module has labs, and some of them deliberately break things. So you need a machine where breaking things doesn't matter: a **virtual machine (VM)**.

### What you need

| | Minimum | Comfortable |
|---|---|---|
| CPU | 2 vCPUs | 4 vCPUs |
| Memory | 2 GB | 4 GB |
| Disk | 20 GB | 40 GB, plus a second empty 10 GB disk for storage labs |
| Hypervisor | Any: KVM/virt-manager, VirtualBox, VMware, Hyper-V, UTM (Apple Silicon), Parallels, or a cloud VM | |

!!! warning "Rocky 10 needs a modern CPU"
    On x86, Rocky Linux 10 is built for the **x86-64-v3** level, which means the CPU (and the virtual CPU your hypervisor shows the VM) must support instructions like AVX2, BMI2, and FMA. Most Intel Core and Xeon CPUs since Haswell (2013) and AMD CPUs since Excavator (2015) qualify, but some budget Pentium, Celeron, and older Atom chips do not. If the installer refuses to boot or crashes immediately in a VM, set the VM's CPU type to "host" / "host-passthrough" so it sees your real CPU features. On Apple Silicon, use the **aarch64** image.

??? question "Under the hood: check a CPU before you download anything"
    Any Linux machine with glibc 2.33 or newer (Rocky 9, Fedora, recent Ubuntu) can tell you which x86-64 levels its CPU supports. Ask the dynamic linker:

    ```console
    $ /lib64/ld-linux-x86-64.so.2 --help | grep x86-64-v
      x86-64-v4
      x86-64-v3 (supported, searched)
      x86-64-v2 (supported, searched)
    ```

    If `x86-64-v3` doesn't say `supported`, Rocky 10 won't run there. On an unsupported CPU, programs don't crash randomly: glibc checks at startup and stops with `Fatal glibc error: CPU does not support x86-64-v3`. If you see that message in a VM, the fix is the CPU model setting, not the ISO. A Rocky 9 VM is a fine fallback for older hardware; almost all of this course applies.

!!! tip "Snapshots are your undo button"
    Whatever hypervisor you use, learn to take a **snapshot** right after installing. Before any lab that says "this will break things", take another. Restoring a snapshot takes seconds; rebuilding a VM takes half an hour.

<div class="stepper" markdown>

<div class="step" data-title="Download" markdown>

Get the ISO from the official download page at [rockylinux.org/download](https://rockylinux.org/download). Pick your architecture (`x86_64` for most PCs and Intel Macs, `aarch64` for Apple Silicon and ARM servers).

There are three ISO flavours:

- **DVD**: everything on the disc; installs offline. Pick this if unsure.
- **Boot**: tiny; downloads packages during install.
- **Minimal**: just enough for a minimal server install.

Verify the download against the published checksum:

```console
$ sha256sum Rocky-10.1-x86_64-dvd1.iso
```

</div>

<div class="step" data-title="Create the VM" markdown>

Create a new VM with at least 2 CPUs, 2 to 4 GB RAM, and a 20 to 40 GB disk. If your hypervisor asks for the OS type, choose "Red Hat Enterprise Linux 10 (64-bit)" or the closest match.

Add a **second, empty 10 GB disk** now. Modules 09 and 10 use it for partitioning, LVM, and RAID labs. (If you can't, those labs also work with loop devices.)

Use UEFI firmware if your hypervisor offers it. That matches modern real hardware and the boot module.

</div>

<div class="step" data-title="Install" markdown>

Boot the ISO and choose **Install Rocky Linux**. The installer (called **Anaconda**) shows a summary screen where you set:

- **Software Selection:** the DVD defaults to **Server with GUI**; change it to **Server** (no GUI). A server without a desktop is what you'll meet in the real world, and it keeps the VM small.
- **Installation Destination:** select the first disk and keep **Automatic** partitioning. This gives you the standard Rocky layout with LVM, which you'll dissect in module 10. Leave the second disk unselected.
- **User Creation:** create your user and tick **Make this user administrator**. That adds you to the `wheel` group, which lets you use `sudo`.
- **Root account:** leave it disabled, which is the Rocky 10 default. The root account still exists but has no password, so nobody can log in as root; you'll use `sudo` for admin tasks, which is the safer habit.

Click **Begin Installation**, wait, then reboot.

</div>

<div class="step" data-title="First login" markdown>

Log in at the console with your user, then find the VM's IP address so you can SSH in from your own computer's terminal (copy and paste works much better there):

```console
$ ip -brief address
lo               UNKNOWN        127.0.0.1/8 ::1/128
enp1s0           UP             192.168.122.50/24 fe80::5054:ff:fe3a:9c1e/64
```

From your computer:

```console
$ ssh yourname@192.168.122.50
```

</div>

<div class="step" data-title="Update and snapshot" markdown>

Bring the system fully up to date, install a few tools the labs use, then reboot:

```console
$ sudo dnf -y upgrade
$ sudo dnf -y install vim-enhanced bash-completion man-pages tar lsof strace tmux
$ sudo reboot
```

Now shut the VM down and take a snapshot called **clean install**. Every lab in this course assumes you can get back here.

</div>

</div>

<div class="quiz" data-answer="2" markdown>

You're about to do a lab that deliberately corrupts `/etc/fstab`. What should you do first?

- Nothing; labs always clean up after themselves
- Take a VM snapshot so you can roll back in seconds
- Back up your home directory to the cloud

Snapshots are the right tool. Labs do include clean-up steps, but a lab that breaks booting may leave you unable to run them. A snapshot rolls the whole machine back regardless.

</div>

### Optional: the Cockpit web console

Rocky ships a browser-based admin console called **Cockpit**. It's handy for seeing what's going on at a glance (graphs, logs, services, storage) and it shows you the equivalent commands for many actions. On a Server install it's already installed and the firewall already allows it, but it isn't switched on. The login banner even tells you so: `Activate the web console with: systemctl enable --now cockpit.socket`. (On a Minimal install, run `sudo dnf -y install cockpit` first.)

```console
$ sudo systemctl enable --now cockpit.socket
$ sudo firewall-cmd --add-service=cockpit --permanent
$ sudo firewall-cmd --reload
```

The `firewall-cmd` lines are harmless if the service is already allowed (you'll just see `Warning: ALREADY_ENABLED`). Then browse to `https://<vm-ip>:9090` and log in with your user. Your browser will warn about a self-signed certificate; that's expected on a lab VM.

??? question "Under the hood: why enable a *socket* and not a service?"
    You enabled `cockpit.socket`, not `cockpit.service`. systemd itself listens on port 9090 and only starts the Cockpit web server when a browser actually connects, which is called **socket activation**. Cockpit then exits again after a few idle minutes, so it costs almost nothing when you aren't using it. You'll see the same trick in [module 07](07-systemd-and-services.md). Cockpit also refuses `root` logins by default (the list is in `/etc/cockpit/disallowed-users`), which is another reason to log in as your admin user.

We'll do almost everything from the command line in this course, because that's where understanding comes from. But Cockpit is a good companion.

## Getting help without leaving the terminal

Every command and most config files on Rocky come with a **manual page** ("man page"). They are the most accurate documentation you have, because they're installed with the exact version of the software on your machine.

```console
$ man ls                 # the manual for ls
$ man 5 passwd           # section 5: the /etc/passwd file format
$ man -k partition       # search man page names and descriptions
$ ls --help              # most commands also have a short built-in summary
```

Man pages are grouped into numbered **sections**. The ones you'll use most:

| Section | Contains | Example |
|---|---|---|
| 1 | User commands | `ls(1)`, `grep(1)` |
| 5 | File formats and config files | `fstab(5)`, `sshd_config(5)` |
| 7 | Overviews and concepts | `signal(7)`, `boot(7)` |
| 8 | System administration commands | `mount(8)`, `useradd(8)` |

Throughout the course you'll see man page badges like [[man:systemctl(1)]]. Click one to browse the Rocky Linux man pages on [rockyman.org](https://rockyman.org/), or run `man 1 systemctl` on your VM.

!!! tip "Navigating a man page"
    Man pages open in `less`. Press ++slash++ to search, ++n++ for the next match, ++space++ to page down, ++g++ / ++shift+g++ for top and bottom, and ++q++ to quit. Most man pages have an **EXAMPLES** section near the end; jump straight to it with `/EXAMPLES`.

!!! pitfall "When man -k finds nothing"
    `man -k` searches an index, not the pages themselves, and on a brand-new install that index may not be built yet. Run `sudo mandb` once and try again. If `man` itself says "No manual entry", the package that owns the page may not be installed: `dnf provides '*/man5/fstab.5*'` tells you which one does.

### Practice: your first commands

Before you even build the VM, get a feel for the practice terminals used throughout the course. Type each command and press Enter.

<div class="terminal-sim" data-title="Hello, Rocky" markdown>

<div class="task" data-expect="cat /etc/rocky-release||cat /etc/redhat-release||cat /etc/os-release" data-hint="The release file lives in /etc and is named after the distribution." markdown>

**Step 1.** Which version of Rocky is this? Print `/etc/rocky-release`.

```text
Rocky Linux release 10.1 (Red Quartz)
```

</div>

<div class="task" data-expect="uname -r" data-hint="uname prints kernel information. The -r option shows the release." markdown>

**Step 2.** Show the running kernel version with `uname`.

```text
6.12.0-124.8.1.el10_1.x86_64
```

</div>

<div class="task" data-expect="man -k partition||apropos partition" data-hint="man -k searches the names and descriptions of every man page." markdown>

**Step 3.** Search the man pages for anything about "partition".

```text
cfdisk (8)           - display or manipulate a disk partition table
fdisk (8)            - manipulate disk partition table
parted (8)           - a partition manipulation program
partprobe (8)        - inform the OS of partition table changes
sfdisk (8)           - display or manipulate a disk partition table
…
```

</div>

</div>

## Labs

!!! lab "Lab 1: Build and snapshot your lab VM"

    **Goal:** A fully updated Rocky Linux 10 VM with a snapshot you can return to.

    1. Follow the five steps in the installer walkthrough above.
    2. Confirm the version and that you're an administrator:

        ```console
        $ cat /etc/rocky-release
        Rocky Linux release 10.1 (Red Quartz)
        $ id
        uid=1000(alex) gid=1000(alex) groups=1000(alex),10(wheel) context=unconfined_u:unconfined_r:unconfined_t:s0-s0:c0.c1023
        $ sudo whoami
        root
        ```

    3. Shut down and take a snapshot named **clean install**.

    **Check your work:** `id` lists the `wheel` group, and `sudo whoami` prints `root`.

    ??? question "What's that `context=` part in the `id` output?"
        That's your SELinux label. Every process and file on Rocky carries one. You'll learn to read them in [module 16](16-selinux.md). For now, just notice it's there.

!!! lab "Lab 2: Find out about your machine"

    **Goal:** Get comfortable asking the system about itself.

    Run each command and write down one thing you learned from it:

    ```console
    $ hostnamectl              # hostname, OS, kernel, hardware vendor, virtualization
    $ uname -r                 # the running kernel version
    $ lscpu | head -20         # CPU model, cores, flags
    $ free -h                  # memory and swap
    $ lsblk                    # disks and partitions (spot your second, empty disk)
    $ ip -brief address        # network interfaces and IP addresses
    $ systemctl --failed       # services that failed to start (hopefully none)
    ```

    **Check your work:** you can answer: How many CPUs does the VM have? How much RAM? What's the name of the empty second disk (for example `vdb` or `sdb`)?

!!! lab "Lab 3: Become fluent in man pages"

    **Goal:** Find answers in man pages instead of a search engine.

    Using only `man` and `man -k`, answer these:

    1. Which `ls` option sorts files by modification time?
    2. In `/etc/fstab`, what does the sixth field mean? (Hint: `man 5 fstab`.)
    3. Which command's man page has the description "change file mode bits"?

    ??? success "Answers"
        1. `-t` (add `-r` to reverse, so the newest is at the bottom: `ls -ltr`).
        2. It's `fs_passno`: the order in which `fsck` checks filesystems at boot. `0` means don't check, which is normal for XFS.
        3. `man -k "file mode bits"` finds `chmod(1)`.

## Flashcards

<div class="flashcards" markdown>

<div class="card" markdown>

How does Rocky Linux relate to RHEL?

It's a free, community rebuild of RHEL's source, built to be bug-for-bug compatible.

</div>

<div class="card" markdown>

How do you get from Rocky 10.0 to 10.1?

A normal `sudo dnf upgrade`. Only major versions (9 → 10) need a reinstall.

</div>

<div class="card" markdown>

Why must a Rocky 10 VM use a "host" CPU model on x86?

Rocky 10 is built for x86-64-v3, so the virtual CPU must expose AVX2 and friends.

</div>

<div class="card" markdown>

Which man section holds config file formats?

Section 5, for example `man 5 fstab`.

</div>

<div class="card" markdown>

What's your undo button for labs?

A VM snapshot. Take one after installing and before any lab that breaks things.

</div>

<div class="card" markdown>

What is the first thing every module's big picture gives you?

The whole topic in one plain sentence (the mental model). Everything else in the module hangs off it.

</div>

<div class="card" markdown>

What does `man -k` do?

Searches man page names and descriptions, like `apropos`.

</div>

</div>

## Recap

!!! recap "Key takeaways"
    - The course in one sentence: Rocky is a free copy of RHEL, and you'll learn how it works one simple idea per module, on a VM you're allowed to break.
    - Rocky Linux is a free, community rebuild of RHEL, so skills transfer directly to the whole Enterprise Linux family.
    - Major versions (9 → 10) are new platforms; minor releases (10.0 → 10.1) are normal updates.
    - Each module goes one-sentence mental model → big picture → concepts → checkpoints → labs → recap.
    - Your lab VM is disposable. Snapshot early and often.
    - `man`, `man -k`, and `--help` answer most questions offline, for the exact version you're running.

## Go deeper

- [[man:man(1)]] [[man:hostnamectl(1)]] [[man:lsblk(8)]]
- [Rocky Linux documentation](https://docs.rockylinux.org/): official guides, from beginner to advanced
- [Rocky Linux release notes](https://docs.rockylinux.org/release_notes/): what changed in each release
- [rockyman.org](https://rockyman.org/): Rocky Linux man pages in your browser

**Next:** [01 · How Linux Works](01-how-linux-works.md)
