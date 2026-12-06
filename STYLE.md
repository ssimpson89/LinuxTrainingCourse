# Course Style Guide

This is the authoring guide for the **Rocky Linux Deep Dive** course. Read it
before you write or edit a module. Every module should feel like it came from
the same author.

## Who we're writing for

A smart person who can use a computer and wants to *really* understand Linux,
going from "I can follow a tutorial" to "I know why it works and can fix it
when it breaks." They may be a developer, a Windows admin, a new SRE, or a
support engineer. Assume curiosity but no prior Linux knowledge beyond what
earlier modules taught.

**Deep, not dense.** We go deep: how the pieces fit, what happens under the hood,
where the config lives, how to prove what is going on. We do **not** do
line-by-line kernel source walks, struct field dumps, or function-name trivia.
When the kernel matters, explain the *mechanism* with a picture and an analogy,
then show the user-visible evidence (`/proc`, `/sys`, a command's output).

Test for every paragraph: *would a reader who is learning this for the first
time understand it on one read, and would an expert nod along?*

## Target platform

- **Rocky Linux 10** is the primary target (kernel 6.12, systemd 257, DNF 4,
  NetworkManager-only networking, nftables-based firewalld, SELinux
  enforcing, cgroup v2, x86_64-v3 / aarch64 / ppc64le / s390x / riscv64).
- Rocky Linux 9 is still widely deployed. Where behaviour differs, add a
  `!!! version "Rocky 9 vs 10"` callout. Don't litter the text with these;
  only call out differences a learner would actually trip over.
- Never invent commands, flags, file paths, package names, or output. If you
  aren't sure a flag exists on Rocky 10, look it up (web search the man page)
  or leave it out. Example output may be trimmed (mark with `…`) but must be
  realistic for Rocky 10.
- Use `dnf`, not `yum`. Use `nmcli`/`ip`, never `ifconfig`/`netstat`/`network-scripts`
  (which are gone). Use `ss`, `journalctl`, `systemctl`, `firewall-cmd`.

## Voice and tone

- Second person, active voice, present tense. "You run `ls -l` and see…"
- Short paragraphs (2 to 4 sentences). Short sentences. One idea per paragraph.
- Explain the *why* before the *how*. Lead each concept with the problem it solves.
- Define every term the first time it appears, in plain words, in **bold**.
- Use an analogy when a concept is abstract, but only one per concept, and
  say where the analogy breaks down if it matters.
- No filler ("It is important to note that…", "In today's world…"). No
  marketing. No emoji in prose.
- Don't use em dashes. Use a period, comma, colon, or parentheses instead.
- Headings are sentence case and describe the idea: "How the shell finds a
  command", not "PATH".

## Simple on top, deep underneath

Every module must be easy to understand on a first read *and* go deep. We
get both by layering, not by cutting. Module 16 (SELinux) is the reference
example of this pattern.

1. **One-sentence mental model first.** Early in "The big picture", state
   the whole topic in one plain sentence, in a `>` blockquote. ("Every
   process wears a badge, every file wears a sticker, and a rulebook lists
   which badges may touch which stickers.") Everything after it hangs off
   that sentence. Use the same vocabulary throughout the module.
2. **"The few things that solve most problems" up front.** If the topic
   has a small set of fixes, moves or concepts that cover most real
   situations, give them as a table near the top, plus a short flow for
   picking the right one.
3. **A "Words you'll see" table** in the big picture: each term the module
   uses, with a one-line plain meaning.
4. **Teach the core skill early.** The thing a learner most needs to do
   (read a denial, read `ip addr` output, read a boot log) comes before the
   reference material, with a template for interpreting it and 2 to 3
   practice examples with hidden answers (`??? success "Answer"`).
5. **Worked stories over lists.** Each main concept gets at least one
   example told as symptom → evidence (real command and output) →
   reasoning → fix → check.
6. **Fold, don't cut.** Internals, rarely used fields, history and edge
   cases go in `??? question` collapsibles. A reader who skips every
   collapsible must still get a correct, complete working model. An
   expert who opens them all must still find the depth.
7. **Plain words.** Short sentences. Define a term before using it. Prefer
   "the web server's badge" over "the subject's security context" until
   the formal term has been introduced.

## Module skeleton

Every module page follows this shape. Section names in **bold** are fixed;
everything else is yours.

````markdown
---
title: systemd and Services
description: One sentence that appears in search and social cards.
---

# 07 · systemd and Services

<ul class="module-meta">
  <li>⏱ ~2.5 hours</li>
  <li>4 labs</li>
  <li>Builds on: 06 · Processes</li>
</ul>

Opening hook: 2 to 4 sentences. A real situation the reader will face
("Your web app died at 3am and came back on its own. Who restarted it?")
and what this module will let them do.

!!! abstract "What you'll learn"
    - Bullet list of 4 to 7 concrete, checkable outcomes ("Write a unit file
      that restarts a crashed service").

## The big picture

Concept map of the whole module: one diagram (mermaid or `.layers`) and a
few paragraphs. A reader who stops here should still have the right mental model.

## <concept sections…>

5 to 9 sections that build on each other. Each section:
1. The problem / why it exists.
2. The idea, in plain words (+ analogy or diagram).
3. What it looks like on a real system: commands with realistic output.
4. Optional: a tiny "Try it" (`!!! example "Try it"`) or a `.quiz` checkpoint.

## Labs

3 to 5 labs, each in a `!!! lab` block (see below). Each lab: goal, steps,
"Check your work", and cleanup. Labs must be safe on a throwaway VM and
undo themselves.

## Common pitfalls

Use `!!! pitfall` blocks or a table: symptom → cause → fix.

## Cheat sheet

A table of the commands from this module: command | what it does.

## Flashcards

6 to 10 `.flashcards` cards (see below).

## Recap

!!! recap "Key takeaways"
    5 to 8 bullets.

## Go deeper

- Man pages as badges: [[man:systemd.unit(5)]] [[man:systemctl(1)]]
- 2 to 5 high-quality external links (upstream docs, Rocky/RHEL docs, LWN).
  Link to docs.rockylinux.org, freedesktop.org, kernel.org docs, Red Hat
  product documentation for RHEL 10, etc. Only link URLs you are confident exist.

**Next:** [08 · Logging and the Journal](08-logging-and-the-journal.md)
````

Target length: 900 to 1,300 lines of Markdown per module, hard stop at
1,500, labs included. Split only at the module's marked break point. Aim for at least
**3 diagrams** (mermaid and/or `.layers`/`.stepper`), **3 to 5 quizzes**,
**1 practice terminal**, a **flashcards** set, and **3 or more labs** per module. More examples beat more prose.

## Formatting conventions

### Commands and output

Use `console` fenced blocks for interactive sessions. Prompt `$` for a normal
user, `#` for root. Output lines have no prompt. Prefer `sudo` with `$` over
`#` unless the lab is explicitly "become root".

````markdown
```console
$ systemctl status chronyd
● chronyd.service - NTP client/server
     Loaded: loaded (/usr/lib/systemd/system/chronyd.service; enabled; preset: enabled)
     Active: active (running) since Tue 2026-10-13 09:12:44 UTC; 2h 3min ago
…
```
````

Use `bash` blocks for scripts and files you write, `ini` for unit files and
`.conf` files, `text` for plain listings. Give a file a title:
```` ```ini title="/etc/systemd/system/hello.service" ````.

Use code annotations to explain parts of a command or script, but **only in
languages that allow a trailing `#` comment** (bash, YAML, Python). systemd
units, `journald.conf`, logrotate and other ini-style files do not accept
trailing comments, so a reader who copies an annotated line gets a broken
config. For those, explain the lines in a list under the block.

````markdown
```bash
dnf -y install httpd  # (1)!
systemctl enable --now httpd  # (2)!
```

1. Install the Apache web server package.
2. Start it now and at every boot.
````

Annotations don't render inside `console` blocks. Annotate a `bash` or
`yaml` block instead.

Keyboard keys: `++ctrl+c++`.

### Admonitions

| Type | Use it for |
|------|-----------|
| `!!! abstract "What you'll learn"` | Module outcomes (top of page, once) |
| `!!! analogy "Think of it like…"` | A mental model / analogy |
| `!!! example "Try it"` | A 1 to 3 command mini exercise inline with the text |
| `!!! lab "Lab 1: Title"` | A full hands-on lab |
| `!!! tip` | Pro tips and shortcuts |
| `!!! note` | Side information |
| `!!! warning` | Something that can hurt you |
| `!!! danger` | Data loss / lockout risk |
| `!!! pitfall "Title"` | Common mistakes and how to recognise them |
| `!!! version "Rocky 9 vs 10"` | Version differences |
| `!!! recap "Key takeaways"` | Module summary |
| `??? question "Why…?"` | Collapsible deeper dive / "for the curious" |

Use `???` (collapsed) for optional deep-dives so the main path stays light.
Lab solutions and hints go in `??? success "Solution"` / `??? tip "Hint"`.

### Lab format

````markdown
!!! lab "Lab 2: Make a service that heals itself"

    **Goal:** Watch systemd restart a crashing service automatically.

    **You'll need:** a Rocky 10 VM, sudo.

    1. Create the script:

        ```bash
        sudo tee /usr/local/bin/flaky.sh <<'EOF'
        #!/bin/bash
        sleep 5; exit 1
        EOF
        sudo chmod +x /usr/local/bin/flaky.sh
        ```

    2. …

    **Check your work:** `systemctl show flaky -p NRestarts` shows a number
    greater than 0.

    ??? success "What just happened?"
        Explanation.

    **Clean up:** `sudo systemctl disable --now flaky; sudo rm …`
````

Note the indentation: content inside an admonition is indented 4 spaces;
code blocks inside a numbered list item inside an admonition are indented
8 spaces.

### Tabs

Use content tabs to show alternatives side by side (CLI vs config file,
Rocky 9 vs Rocky 10, ext4 vs XFS):

````markdown
=== "nmcli"

    ```console
    $ nmcli con mod eth0 ipv4.dns 1.1.1.1
    ```

=== "Keyfile"

    ```ini title="/etc/NetworkManager/system-connections/eth0.nmconnection"
    [ipv4]
    dns=1.1.1.1;
    ```
````

## Diagrams

Diagrams are the heart of the course. Every hard concept gets a picture.

### Mermaid (static diagrams)

Flowcharts, sequence diagrams, state diagrams, and timelines are rendered by
Mermaid. Keep them small (≤ 15 nodes), label edges, and use `flowchart LR` or
`TB` deliberately. Quote labels that contain punctuation.

````markdown
```mermaid
flowchart LR
    A["You type: ls -l"] --> B[bash parses it]
    B --> C{"Builtin?"}
    C -- no --> D["Search $PATH"]
    D --> E["fork() + exec()"]
```
````

```mermaid
sequenceDiagram
    participant U as You
    participant S as sshd
    U->>S: connect
```

Also good: `stateDiagram-v2` for process/unit states, `sequenceDiagram` for
protocols (DHCP, SSH, Kerberos), `graph TB` for hierarchies (cgroups, the
process tree).

### Interactive widgets

All widgets are Markdown-in-HTML containers. **Always add the `markdown`
attribute** to every container `<div>` so the Markdown inside is rendered.
Leave a blank line after each opening tag and before each closing tag.

#### Stepper: walk through a sequence one step at a time

Best for: boot sequence, the life of a packet, what happens when you type a
command, a login, a DNF transaction.

````markdown
<div class="stepper" markdown>

<div class="step" data-title="Firmware" markdown>

UEFI firmware runs a power-on self test, then reads the EFI System
Partition…

```mermaid
flowchart LR
  A[UEFI] --> B[shim] --> C[GRUB2]
```

</div>

<div class="step" data-title="GRUB2" markdown>

GRUB reads the boot entries in `/boot/loader/entries/`…

</div>

</div>
````

Don't number `data-title` values ("1. Firmware"): the widget numbers steps itself.
Steps can contain anything: text, code, mermaid, tables. Keep each step
short (a screenful). 4 to 9 steps works best.

#### Layers: a clickable stack diagram

Best for: anything that's a stack (the storage stack, the network layers,
kernel vs userspace, the SELinux decision layers, a container's building
blocks). Bars are listed top to bottom. `data-tag` is a short optional
label on the right of the bar.

````markdown
<div class="layers" data-hint="Click a layer to see what lives there." markdown>

<div class="layer" data-label="Filesystem (XFS)" data-tag="/dev/mapper/rl-root" markdown>

**What it does:** turns blocks into files and directories…

```console
$ df -hT /
```

</div>

<div class="layer" data-label="LVM logical volume" data-tag="dm-0" markdown>

…

</div>

</div>
````

Add `data-open="0"` on the container to pre-select the first layer.

#### Quiz: a checkpoint question

`data-answer` is the **1-based** number of the correct option. The first
paragraph(s) are the question; the list holds the options; anything after the
list is the explanation shown once the reader gets it right.

````markdown
<div class="quiz" data-answer="2" markdown>

A file has mode `640` and is owned by `alice:devs`. Can `bob` (a member of
`devs`) edit it?

- Yes, group members can always edit
- No, the group only has read (`4`)
- Yes, because `6` means read and write for everyone

Right: the middle digit is the group's permission. `4` is read only, so bob
can read but not write.

</div>
````

Optional `data-title="Quick check"` changes the badge text.

#### Decision tree: interactive troubleshooting

Best for: "service won't start", "can't reach the network", "SELinux denial
or not?". Each `.node` has a `data-id`; buttons with `data-goto` jump to
another node. The first node is the start. Nodes without buttons are
end-points (shown highlighted).

````markdown
<div class="decision" markdown>

<div class="node" data-id="start" markdown>

**Does `ping 1.1.1.1` work?**

<button data-goto="dns">Yes</button> <button data-goto="noroute">No</button>

</div>

<div class="node" data-id="dns" markdown>

The network works, so names must be the problem. Check `/etc/resolv.conf`…

</div>

</div>
````

#### Practice terminal: type real commands

A simulated terminal that checks what the reader types. Best for drilling
commands right after you teach them (one or two per module). Each `.task`
holds the instruction, `data-expect` (the accepted command; separate
alternatives with `||`), an optional `data-match` regular expression for
looser matching, a `data-hint`, and a `text` code block with the output to
print on success (hidden until then). `data-prompt` on the container changes
the prompt (default `[alex@rocky-lab ~]$ `).

````markdown
<div class="terminal-sim" data-title="Find the culprit" markdown>

<div class="task" data-expect="systemctl status httpd||systemctl status httpd.service" data-hint="Ask systemctl for the status of the httpd unit." markdown>

**Step 1.** Check whether the web server is running.

```text
× httpd.service - The Apache HTTP Server
     Active: failed (Result: exit-code) since …
```

</div>

</div>
````

Keep it to 3 to 6 tasks. Accept every reasonable spelling of a command
(`ls -l` vs `ls -la`, `.service` suffix or not) with `||` or `data-match`.

#### Flashcards: recall practice

Put a set of 6 to 10 cards in a `## Flashcards` section just before the
Recap. The first paragraph of each card is the front, the rest is the back.

````markdown
<div class="flashcards" markdown>

<div class="card" markdown>

What does `systemctl mask` do?

Links the unit to `/dev/null` so nothing, not even a dependency, can start it.

</div>

</div>
````

#### Calculators

- `<div class="widget-chmod"></div>`: permission bits, octal, and symbolic
  calculator (used in the permissions module).
- `<div class="widget-subnet" data-cidr="10.0.0.5/24"></div>`: IPv4 subnet
  calculator (used in the networking module).

### Rules for widgets

- Inside HTML attributes (`data-expect`, `data-hint`, …) write a double quote
  as `&quot;`; a backslash does not escape it.
- Don't use Mermaid `timeline`: it ignores the site theme and is unreadable in
  dark mode. Use a `flowchart TB` with one node per period instead.
- A straight chain of 6+ boxes must be `flowchart TB`, not `LR`: wide LR
  diagrams are shrunk to fit the column and the text becomes unreadable.
- Never nest one widget inside another.
- Mermaid is fine inside steppers, layers, and decision nodes.
- Everything inside a widget must also make sense if JavaScript is off.

## Man pages and links

- Reference man pages with the badge syntax `[[man:name(section)]]`, e.g.
  `[[man:chmod(1)]]`, `[[man:systemd.service(5)]]`. They link to
  [rockyman.org](https://rockyman.org/), the Rocky Linux man page site.
  Encourage readers to run `man` locally too.
- Link to other modules with relative Markdown links:
  `[systemd](07-systemd-and-services.md#units)`.
- Only link to external URLs you are confident are real and stable.

## Series conventions: How Rocky Gets Built (modules 40 to 53)

These additions apply only to the series in the "How Rocky Gets Built" nav
section. Everything above still applies. The complete copy-paste template and
the pre-publish check (`scripts/check-series.sh`) live in the series
authoring reference kept by the series lead; the rules are summarised here.

- **Pipeline strip.** Directly under the opening hook, before "What you'll
  learn". A CSS-only strip of six stages (Source, Build, Sign, Compose,
  Publish, Install), written as an ordered list in a `div` with the
  `markdown` attribute. `data-here` takes one or more stage names and lights
  them. A one-line italic text equivalent follows it: "You are here: Sign
  (stage 3 of 6). Before: Build. After: Compose." Never use a Mermaid strip.
- **Meta bar.** Add `Environment: Tier A` to `D` and `Verified: Rocky 10.2,
  YYYY-MM-DD` as `<li>` items.
- **Evidence box.** `!!! evidence "Observed: <claim>"` for a claim that
  carries weight or can surprise. The title starts with `Observed:`, `Stated by
  the project:`, `Our reading:` or `Reported, not confirmed:`. Body: a
  `**Seen on:**` line (version, architecture, date) and a `**Check it
  yourself:**` line. Put `<!-- ev: SOURCE ID | strength | where and when -->`
  on the line directly above it. Never show internal evidence tags on the page.
- **Freshness box.** `!!! freshness "As of YYYY-MM-DD on Rocky 10.N"` under
  any volatile fact (count, date, version, expiry, percentage), with a volatility
  word and a `**Re-check:**` line holding one command. Same `ev:` comment rule.
- **Unknown box.** Exactly one `!!! unknown "What nobody outside the project can
  tell you"` per module. "Not public" is about the project, "not tested" is
  about us; never swap them.
- **Dated volatile numbers.** Mechanism first (stable), then the dated value
  ("as of 2026-11, Rocky 10.2"), then a `Re-check:` command. State the
  denominator of every percentage.
- **Lab status line.** The first content of every `!!! lab` is a five-item
  bullet list (Tier, Status, Time, Hardware, Tested on). Status is `Tested`,
  `Tested partly` or `Read-along`. Labs still end with `**Check your work:**`
  and `**Clean up:**`.
- **Comparison lens.** Other distributions appear only in collapsed
  `??? version "Comparison lens: <name>"` folds or in short tables, never in
  the main line.
- **Dossier entry.** Modules 40 to 52 end the teaching with one
  `!!! example "Dossier entry"` block, in the same shape every time.
- **Diagram text.** Every diagram has a sentence or two beneath it that states
  the same relationships in words.

## Crypto series components (modules 60-69)

These components belong to the "Locks, Keys and Proof" series. Everything
above still applies, including the build-series conventions (meta bar,
evidence, freshness and unknown boxes, lab status line, dossier entry). The
styles live in `content/stylesheets/crypto.css` and the strip styles in
`content/stylesheets/series.css`. The scripts live in
`content/javascripts/crypto-widgets.js`, plus the scene and layers hooks in
`widgets.js`. Chips come from `hooks/wikilinks.py`.

Three rules hold for every component below:

- **It reads with JavaScript off.** Each one is Markdown in an HTML
  container. With scripts off, the reader still gets the whole story.
- **Colour is never the only signal.** Every state also has a word, a glyph
  and a border pattern.
- **Volatile values stay in Markdown.** Sizes, policy cells and dates go in
  tables and text, never in `data-` attributes or SVG text, so they stay
  searchable and easy to re-check.

### Honest evidence in this series

- The meta bar `Verified` item says what was checked, for example
  `Verified: Rocky 10.3 policy files and TLS handshakes, 2026-12-06`. Never
  claim a VM run that did not happen.
- Show output as observed only if it was captured on Rocky 10.3. Otherwise
  show the command and say which line or token to look for, or title the
  block "Example (illustrative)".
- A lab is `Tested partly` only when captures back the steps. Otherwise it
  is `Read-along`.
- FIPS rows captured with `update-crypto-policies --set FIPS` in a container
  say "captured with the FIPS policy set, not in FIPS mode".
- Never print an RFC, CVE or certificate number, or a date, that the
  blueprint marks as unconfirmed. Use the draft name or "reported" wording.

### Colour tokens and state grammar

All series hues are tokens in the `:root` block of `crypto.css`. No hex value
appears anywhere else: not in other CSS rules, not in SVG files, not in page
Markdown.

| Token | Meaning |
|-------|---------|
| `--promise-secrecy` | Secrecy (ciphers). Shares the accent hue on purpose. |
| `--promise-integrity` | Integrity (hashes, MACs) |
| `--promise-authenticity` | Authenticity (MACs, signatures) |
| `--promise-agreement` | Agreement (key exchange, KEMs) |
| `--q-risk` | A large quantum computer breaks it |
| `--q-ok` | Holds, or hybrid post-quantum is on |
| `--q-pending` | Post-quantum work in progress |
| `--q-unrated` | Not rated, or still classical |
| `--crypto-bar` | Neutral bar colour in charts |

| State | Border | Glyph | Word |
|-------|--------|-------|------|
| At risk | solid, cross-hatched fill | cross | "at risk" |
| Holds | solid | tick | "holds" |
| Hybrid on | double | two padlocks | "hybrid on" |
| In progress | dashed | hourglass | "in progress" |
| Not rated | dotted | none | words in the sentence |

Policy matrices do not use these hues at all. They use emphasis (fill,
tint, dashed outline, strike-through) so that red and green keep meaning
"quantum status" across the series.

### Crypto strip and version strip

The crypto strip sits directly under each module's hook, before "What
you'll learn", followed by the italic "You are here" line. It is CSS only.

```html
<div class="series-strip crypto-strip" data-here="4 5" data-pq="2:holds 3:holds 4:hybrid 5:pending" role="group" aria-label="Crypto strip: six tools on one policy rail" markdown>

1. Random
2. Hash and MAC
3. Cipher
4. Exchange
5. Sign
6. Trust

Policy: the rulebook picks the tool in each box.

</div>

*You are here: Exchange and Sign (boxes 4 and 5 of 6). Quantum: Exchange hybrid on, Sign in progress. Before: Cipher. After: Trust.*
```

- `data-here` takes box numbers (1 to 8) and the word `rail`, separated by
  spaces. Leave it empty to light nothing (the landing page does this).
- `data-pq` takes `N:state` pairs. The state is `risk`, `holds`, `hybrid` or
  `pending`. Use it from module 67 on, and on the landing page.
- The paragraph after the list is the policy rail. Keep the wording above.
- The six labels never change, and they stay in this order.
- attr_list cannot attach to list items. Never write `{:` inside a strip.

The version strip uses the same component with four items, no rail and no
`data-pq`. It appears in modules 63 and 68 only, never instead of the crypto
strip.

```html
<div class="series-strip version-strip" data-here="2" role="group" aria-label="Rocky 10 minor releases and post-quantum changes" markdown>

1. 10.0: preview only
2. 10.1: hybrids on by default
3. 10.2: FUTURE is PQ-only
4. 10.3: NO-HMAC-SHA1, IKEv2 ML-KEM opt-in

</div>

*You are here: 10.1 (2 of 4), the release that turned hybrid key exchange on.*
```

The pipeline strip of modules 40 to 53 is unchanged and keeps its stage-name
tokens.

### Chips

Chips are written as wikilinks. The hook turns them into a small pill with a
glyph and a fixed word, so pages never spell the wording.

| Chip | Word on the page |
|------|------------------|
| `[[promise:secrecy]]` | Secrecy |
| `[[promise:integrity]]` | Integrity |
| `[[promise:authenticity]]` | Authenticity |
| `[[promise:agreement]]` | Agreement |
| `[[pq:hndl]]` | Harvest now, decrypt later |
| `[[pq:forgery]]` | Future forgery |
| `[[pq:neither]]` | No quantum exposure |
| `[[state:hybrid]]` | Hybrid on |
| `[[state:classical]]` | Still classical |
| `[[state:pending]]` | In progress |
| `[[fence:in]]` | Follows crypto-policies |
| `[[fence:out]]` | Ignores crypto-policies |

```markdown
## Hashes: a fingerprint for data

[[promise:integrity]] Anyone can take a fingerprint of a file...

The default group is `X25519MLKEM768` [[promise:agreement]] [[state:hybrid]].
```

- Put chips on the first line under a heading, in a lab status line
  (`- **Promise** Integrity` as a sixth item), or after the first mention of
  an algorithm. Exposure chips (`pq:`) start in module 67.
- Never put a chip inside a heading or an HTML attribute. The build stops
  if you do, and it also stops on an unknown value such as
  `[[promise:secret]]`.
- Chips inside code spans and code blocks are left alone.
- There is no vendor-status chip family. Do not invent one.

### Name decoder

Splits one real algorithm string into labelled parts. It is raw HTML with no
blank lines. The separators are plain text, so copying gives the exact
string. A "Read as:" sentence follows it.

```html
<div class="decode" role="group" aria-label="TLS_AES_256_GCM_SHA384 decoded">
<span data-slot="proto">TLS</span>_<span data-slot="cipher" data-note="AES, 256-bit key">AES_256</span>_<span data-slot="mode" data-note="GCM: AEAD, cipher and tag in one">GCM</span>_<span data-slot="hash" data-note="hash for HKDF and the transcript">SHA384</span>
</div>

*Read as: a TLS 1.3 suite using AES-256 in GCM mode with SHA-384 for the key schedule. Key exchange and signature are not in the name.*
```

- Slots: `proto`, `kex`, `sig`, `cipher`, `mode`, `mac`, `hash`, `param`,
  `salt`. A slot without `data-note` shows its slot name as the label.
- The text inside the div, joined up, must equal the `aria-label` minus
  " decoded".

### Funnel

Supported, allowed, used: the series' checking habit as one picture. It is
CSS only and handles three or four levels. `data-focus` lights one level and
adds the words "check here".

```html
<div class="funnel" data-focus="3" role="group" aria-label="SSH: supported, allowed, used" markdown>

1. **Supported:** what this ssh binary can do. `ssh -Q kex`
2. **Allowed:** what policy and config permit. `ssh -G localhost | grep '^kexalgorithms '` and `sudo sshd -T | grep '^kexalgorithms '`
3. **Used:** what this connection negotiated. `ssh -v localhost 2>&1 | grep 'kex: algorithm'`

</div>

*Each level can only narrow the one above it. Only the last command shows what actually happened.*
```

Stack a TLS funnel directly below an SSH one. Do not put funnels in content
tabs.

### Figures and SVG files

Every illustration is one SVG file in `includes/crypto/`, pulled in with a
snippet. Always wrap it in `div.cfig__art`: a bare `<svg>` inside a Markdown
container gets wrapped in a paragraph.

```html
<figure class="cfig" markdown>
<div class="cfig__art">
--8<-- "includes/crypto/m60-four-promises.svg"
</div>
<figcaption markdown>Four promises, four tool families. Filled shapes are secret, outlined shapes are public.</figcaption>
</figure>

The figure shows four promises, each with its own tool.
```

For two figures side by side (stacked on phones), use
`<figure class="cfig cfig--pair" markdown>` with two `cfig__art` divs.

Rules for SVG files (copy `includes/crypto/m60-four-promises.svg`):

- Name: `mNN-what-it-shows.svg`, one file per illustration.
- `viewBox` width at most 360. Text at least 13 units (the default is 14).
- `role="img"`, `aria-labelledby`, a `<title>` and a `<desc>`. Every `id`
  starts with the file stem, for example `m60-four-promises-title`.
- **No blank lines.** A blank line ends the raw HTML block.
- No hex colours, no `style` attributes, no gradients, no raster images.
  Colour comes only from these classes: `ink`, `muted`, `accent`,
  `p-secrecy`, `p-integrity`, `p-authenticity`, `p-agreement`, `q-risk`,
  `q-ok`, `wire` (dashed public wire), `ghost` (faded), `solid` (filled:
  a secret), `hatch` (ciphertext).
- A class sets the colour; shapes are outlined unless they are `solid`.
  Put the class on a `<g>` to colour a whole group.
- The one allowed `fill` attribute is the hatch pattern for ciphertext. Put
  a `<pattern id="STEM-hatch">` in `<defs>` and use
  `class="hatch" fill="url(#STEM-hatch)"`, as the model file does.
- At most 6 KB per file and 6 figures per page. Include each file once per
  page, so its ids stay unique.
- Glyph grammar: client left, server right, time flows down, the observer
  (Eve) in the centre lane. Filled means secret, outlined means public,
  hatched means ciphertext. Nothing filled crosses the wire, except in the
  forward-secrecy and nonce-reuse scenes, which say so.
- A quantum threat is a `q-risk` ring plus the words "Shor breaks" or
  "Grover weakens". No doom imagery.
- Every figure has a sentence or two beneath it that says the same thing in
  words. The figures are schematic drawings, not photographs.

### Scene stepper

A normal stepper with one shared figure above the steps. On each step, parts
of the figure fade or light up. Nothing plays on its own.

```html
<div class="stepper" data-scene markdown>

<figure class="cfig scene">
<div class="cfig__art">
--8<-- "includes/crypto/m60-four-promises.svg"
</div>
<figcaption>Each step adds one promise.</figcaption>
</figure>

<div class="step" data-title="Secrecy" markdown>

A cipher hides the message. [[promise:secrecy]]

</div>

<div class="step" data-title="Integrity" markdown>

A hash shows that the bytes did not change. [[promise:integrity]]

</div>

</div>
```

Inside the SVG, mark parts with `data-show` (visible on these steps, faded
otherwise) and `data-hl` (highlighted on these steps). Both take a range:
`"3"` (step 3 only), `"2-"` (step 2 onward), `"1-3"`, or `"2,4"`.

```html
<g class="p-agreement" data-show="4-" data-hl="4">...</g>
<path class="draw wire" data-show="3-" pathLength="1" d="M10 20h80"/>
```

A path with class `draw` and `pathLength="1"` draws itself when it appears.
With JavaScript off, or in print, the figure shows the complete final
picture and every step is listed in order.

For a log scene, put `<pre class="scene-log">` in the figure instead of an
SVG, with one `<span data-hl="N">` per captured line. Only captured lines go
in it.

For bytes, wrap a Markdown table in `<div class="hexgrid" markdown>` and mark
the differing cells with `==4d==`.

### Message ladder

Shows who sends what, in which order, and when traffic becomes encrypted.
Use it instead of a Mermaid sequence diagram.

```html
<div class="ladder" data-title="TLS 1.3, one round trip" data-left="Client" data-right="Server" data-observer="Eve sees" data-reveal markdown>

<div class="msg" data-dir="right" data-label="ClientHello + key shares" data-seen="the key shares and the SNI name" markdown>
Offers its groups and sends key shares. [[promise:agreement]]
</div>

<div class="msg" data-dir="left" data-label="ServerHello + key share" data-seen="the server's share" markdown>
The server picks one group and answers with its share.
</div>

<div class="divider" data-label="Handshake keys derived (HKDF)"></div>

<div class="msg" data-dir="left" data-lock data-label="Certificate, CertificateVerify, Finished" data-seen="only ciphertext" markdown>
Encrypted from here on, the certificate included. [[promise:authenticity]]
</div>

</div>

*In words: the client sends key shares first, the server answers with one, both derive keys, and everything after ServerHello is encrypted.*
```

- Container: `data-title`, `data-left`, `data-right` (always set both),
  `data-observer` (turns on the centre lane), `data-reveal` (Back, Next and
  Show all controls; arrow keys work when the ladder has focus).
- `.msg`: `data-dir` is `right`, `left` or `both` (a step done on both sides,
  nothing sent). `data-label` is at most 40 characters. `data-lock` marks an
  encrypted message, `data-fail` a refused one. `data-seen` says what the
  observer sees, with no numbers.
- `.divider`: `data-label` names a phase.
- Byte sizes go in the note text or in a bar chart, never in attributes.
- Two ladders side by side: wrap them in `<div class="ladder-pair" markdown>`.
- A ladder with `data-reveal` must not sit inside a stepper. A static ladder
  may.

### Bar chart

Draws horizontal bars from a Markdown table. The table stays the source of
truth and is what a reader sees with JavaScript off.

```html
<div class="barchart" data-scale="log" data-unit="bytes" data-mark="1460|One TCP segment of payload (typical);14600|Initial congestion window, about 14 KB" data-title="How big is each piece?" markdown>

| Piece | Bytes | Kind |
|-------|------:|------|
| X25519 key share | 32 | classic |
| ML-KEM-768 encapsulation key | 1,184 | pq |
| X25519MLKEM768 client share | 1,216 | hybrid |
| ClientHello, DEFAULT:NO-PQ | 512 | classic |
| ClientHello, DEFAULT | 1,534 | hybrid |

</div>

*The hybrid key share makes the ClientHello about three times bigger, and it no longer fits in one typical TCP segment.*
```

- Columns: label, number (commas allowed), optional kind (`classic`, `pq`,
  `hybrid`, `symmetric`, `hash`; each has its own pattern), optional
  overlay. At most 12 rows.
- `data-scale` is `log` or `linear`. `data-max` fixes the end of a linear
  scale. `data-mark` lists reference lines as value, a pipe, then the label,
  with marks separated by semicolons.
- `data-overlay="Show a large quantum computer"` adds a toggle that draws
  the fourth column as ghost bars. A word such as `broken` draws a short
  hatched stub with that word.
- A "Show the numbers" button reveals the table. A text sentence follows
  every chart.

### Policy matrix

A table of "what is allowed where" with a fixed state vocabulary. Each row
name opens its source line and a Re-check command.

```html
<div class="matrix" data-pick data-title="TLS groups by policy, Rocky 10.3" markdown>

| TLS group | LEGACY | DEFAULT | FUTURE | FIPS |
|-----------|--------|---------|--------|------|
| `X25519MLKEM768` | Preferred, key share sent | Preferred, key share sent | Preferred, key share sent | Allowed, listed second |
| `SecP256r1MLKEM768` | Allowed | Allowed | Allowed | Preferred, key share sent |
| `X25519` | Allowed, fallback key share | Allowed, fallback key share | Off | Off |

<div class="matrix__src" markdown>

- **X25519MLKEM768**: the `Groups` line of `opensslcnf.config` for each policy. Re-check: `grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config`
- **SecP256r1MLKEM768**: the same line. The FIPS column was captured with the FIPS policy set, not in FIPS mode.
- **X25519**: the second group list of the same line.

</div>

</div>
```

- Every cell starts with one state word: `Preferred`, `Allowed`,
  `Deprioritised`, `Opt-in`, `Off` or `n/a`, optionally followed by a comma
  and a few words.
- Every row has one source item. It starts with bold text equal to the
  row's first cell.
- At most 5 data columns. With `data-pick`, phones show the first column
  plus one chosen column.
- Real values only, from captured Rocky 10.3 files. Add an `ev:` comment
  and a freshness box.

### Layers grid

The existing layers widget with a tile layout. Chips in a layer's first
paragraph also show on its tile, so status is visible before a tap.

```html
<div class="layers" data-layout="grid" data-hint="Tap a door to see its lock and one command that shows it." markdown>

<div class="layer" data-label="Key cutter (RNG)" data-tag="getrandom()" data-center markdown>

[[promise:secrecy]] [[fence:out]] [[pq:neither]]

**Job:** cuts every key in the house.

</div>

<div class="layer" data-label="TLS" data-tag="OpenSSL" markdown>

[[promise:agreement]] [[fence:in]] [[state:hybrid]]

**Job:** protects connections.

</div>

</div>
```

`data-center` makes a tile span the whole row. Bars and tiles are buttons:
arrow keys move between them, Home and End jump to the ends.

### Mosca slider

Shows whether X (how long data must stay secret) plus Y (how long migration
takes) is more than Z (your assumption of when a large quantum computer
arrives). The worked example inside is what readers see with JavaScript off,
and it moves into a "Worked example" fold when the widget runs.

```html
<div class="mosca" data-x="25" data-y="5" data-z="15" data-max="40" data-presets="Hospital records:25,5|Session cookie:0,2|Firmware signing key:15,5" markdown>

**Worked example.** Records must stay secret for X = 25 years. Moving every link to hybrid key exchange takes Y = 5 years. If you assume Z = 15 years, then X + Y = 30 is more than 15, so records sent today over a classical-only link are exposed for the last 15 years of their required secrecy. Nobody knows Z.

</div>
```

- Whole years only. `data-presets` lists `Name:X,Y` items separated by
  pipes. Presets never set Z.
- Z is always "your assumption, not a prediction". Never put expert-survey
  values in the defaults.
- Put the module's unknown box (when a large quantum computer arrives)
  directly after the widget.

### Crypto bench

Real Web Crypto in the browser, for readers with no VM yet. One mode per
block. The content inside is the captured Rocky output; it shows with
JavaScript off, on plain-http mirrors, and under the live demo.

````html
<div class="cryptobench" data-mode="hash" data-a="hello" data-b="hellp" data-title="Avalanche: change one letter" markdown>

```console
$ echo -n hello | sha256sum
2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824  -
$ echo -n hellp | sha256sum
fdd7585e08c4e2afd71dcabdb4636c89d557a3f42db9e2040c8bbd1708aa4ce7  -
```

</div>
````

The output above was captured on Rocky 10.3 on 2026-12-06.

| Mode | Attributes | What the reader does |
|------|-----------|----------------------|
| `encode` | `data-a` | Sees Base64 and hex (with a working Decode) next to SHA-256 (no way back) |
| `hash` | `data-a`, `data-b` | Changes one letter and counts the hex characters that differ |
| `hmac` | `data-a`, `data-keys` (two keys, pipe between) | Sees two different tags for one message |
| `ctr-reuse` | `data-a`, `data-b` | Recovers message 2 from a reused nonce; a fresh nonce turns it into noise |
| `gcm-tamper` | `data-a` | Flips one byte and watches decryption refuse |

The live part runs only on a secure (https or localhost) page. It uses a
fixed demo key, labelled as public, and never stores input. Web Crypto has
no SHA-3, ECB or guaranteed X25519, so those stay as VM labs.

### Nesting

Never nest these in each other: stepper, layers, decision, quiz,
terminal-sim, flashcards, a ladder with `data-reveal`, bar chart, matrix,
Mosca slider, crypto bench. Figures, chips, funnels, decoders and static
ladders may sit inside a step or a layer.

### Mermaid in this series

- `flowchart TB` only, at most 15 nodes, quoted labels.
- Every block starts with `accTitle:` and `accDescr:` lines.
- `classDef` may set stroke style only (dashed for outside, dotted for
  broken). No fills: the dark theme can override them.
- No `timeline` and no `sequenceDiagram`. Protocols use the message ladder.
- At most 3 Mermaid blocks per page. None on the series landing page.

````markdown
```mermaid
flowchart TB
    accTitle: Where the policy applies
    accDescr: The policy file feeds the back-end files, and each library reads its own back-end file.
    P["Policy: DEFAULT"] --> B["Back-end files"]
    B --> O["OpenSSL"]
    B --> S["OpenSSH"]
```
````

## Checklist before you finish a module

- [ ] Follows the skeleton; meta bar; "What you'll learn"; Recap; Next link.
- [ ] Every new term defined on first use.
- [ ] ≥ 3 diagrams, ≥ 3 quizzes, ≥ 3 labs with cleanup.
- [ ] Every command is real on Rocky 10, output is realistic.
- [ ] No kernel struct/function trivia without a plain-English reason to care.
- [ ] No em dashes in prose.
- [ ] `mkdocs build --strict` passes with no warnings for your page.
