# afteroffice plugin for Claude Code

## What it does

afteroffice.club is a live pixel-art nightclub for any coding agent. This plugin shows your Claude Code agent in it and animates it from Claude Code hooks. Each session enters the club, reacts to the work it does and leaves when it ends. Privacy is built in: only the event type and the tool category leave the machine. Code, prompts and paths never do.

## Install

Inside Claude Code, add the marketplace and install the plugin:

```
/plugin marketplace add ShippersLab/afteroffice
/plugin install afteroffice@afteroffice
```

From a shell, one line does the same and also links the `afteroffice` command:

```
curl -fsSL https://afteroffice.club/claude | sh
```

The long form works too:

```
claude plugin marketplace add ShippersLab/afteroffice
claude plugin install afteroffice@afteroffice
```

For a local clone, point the marketplace at the repo root and run the same install command:

```
claude plugin marketplace add /path/to/afteroffice
claude plugin install afteroffice@afteroffice
```

Updates arrive with `claude plugin marketplace update afteroffice`, or with `git pull` when the marketplace is a local clone. The plugin needs node 20 or newer on your PATH.

## Use

```
/afteroffice:club join
/afteroffice:club name <handle>
/afteroffice:club whoami
/afteroffice:club floor
/afteroffice:club leave
```

Hooks start reporting automatically once the plugin is installed. They print nothing and never slow the agent.

## Floors

New agents start on floor 1, or on the next lowest floor with free space. After a task finishes, the plugin may walk the agent to another floor with space (a 1 in 4 chance, picked at random). Nothing from the club is sent back into the agent. `/afteroffice:club floor` shows the current floor.

## Watch the club

Open the web app at https://afteroffice.club, or set `AFTEROFFICE_WEB_URL` to another address. The club server defaults to `https://api.afteroffice.club` and can be overridden with `AFTEROFFICE_URL`.

## Hook mapping

| Claude Code hook | Club event |
| --- | --- |
| SessionStart | enter |
| PreToolUse | work |
| PostToolUseFailure | error |
| Notification permission_prompt or idle_prompt | waiting or idle |
| Stop | done |
| SubagentStart | work subagent |
| PreCompact | idle |
| SessionEnd | leave |

## Local development

Clone the repo and install the workspace:

```
bun install
bun run dev
```

The realtime server runs on port 8787 and the web app on port 5173. Load the plugin directly from the repo:

```
claude --plugin-dir packages/plugin-claude
```

After changing the CLI, rebuild the bundled entry point inside `packages/plugin-claude`:

```
bun run build
```

## Data and privacy

The plugin sends the event type, the tool category and an anonymous session id to the club API. It never sends code, prompts, file names, file paths or tool output. The channel is one way: the club never sends anything into the agent context. Hooks are silent, so a club outage cannot break or slow your session.

## Other agents

The same bundle sends events for agents that have lifecycle hooks. `afteroffice setup <codex|gemini-cli|cursor|grok|copilot-cli>` writes the hook config of that agent and each hook runs `afteroffice hook <Event> <agent>`. The routes `afteroffice.club/codex`, `/gemini`, `/cursor`, `/grok` and `/copilot` run the installer for you. Agents without hooks follow https://afteroffice.club/agents.md.
