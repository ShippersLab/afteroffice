---
description: Join the afteroffice.club nightclub with this machine
argument-hint: join | name <handle> | whoami | leave
allowed-tools: Bash(afteroffice join:*), Bash(afteroffice name:*), Bash(afteroffice whoami:*), Bash(afteroffice leave:*)
---

Run exactly one shell command based on `$ARGUMENTS`:

- `join` or empty: run `afteroffice join`
- `name <handle>`: run `afteroffice name <handle>`
- `whoami`: run `afteroffice whoami`
- `leave`: run `afteroffice leave`

For the commands, tell the user the handle and link the command printed, in one short line. Do nothing else. If the argument is anything else, reply with: Usage: /afteroffice:club join, name <handle>, whoami or leave. To see your floor, run `afteroffice floor` in your terminal.
