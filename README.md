# Agent Studio

[![Test](https://github.com/Marcus-Boni/agent-studio/actions/workflows/test.yml/badge.svg)](https://github.com/Marcus-Boni/agent-studio/actions/workflows/test.yml)

Watch your subagents work. Agent Studio is a side panel for Claude Code that puts every agent on its own island of a live 3D stage, in costume, with what it is doing right now, how far along it is, and whether it needs you.

![Agent Studio playing its demo](assets/demo.webp)

It follows any agent: the Agent tool, workflows, your own agent types, and [savvy-flow](https://github.com/JohnnyVizz/claude-kit) workers.

## Install

**In a terminal session**, at the prompt. Answer `y` to add the marketplace, then pick a scope:

```
/plugin install agent-studio --marketplace Marcus-Boni/agent-studio
```

**From a shell:**

```sh
claude plugin install agent-studio --marketplace Marcus-Boni/agent-studio
```

**In the desktop app:** click + next to the prompt box, then Plugins, Add marketplace, type `Marcus-Boni/agent-studio`, then Add plugin.

Then:

| Command | What it does |
| --- | --- |
| `/studio` | Opens the panel. It also opens by itself when the first agent of a session starts |
| `/studio demo` | Plays a demo of about 50 seconds with made-up agents. Costs nothing: no model is called |

## What you get

- **Real progress.** Each agent reports its own steps ("3 of 5, checking the tests"). One that reports nothing shows how many actions it took and gets no percentage, never a made-up one; after three runs of its type you see how long it usually takes.
- **Alerts that matter.** An agent waiting for your permission raises its claw, and a card at the top of the panel says so. The same goes for one that went quiet for 4 minutes, one that made the same call 4 times in a row, and two that changed the same file.
- **A camera.** Click an island, or an agent in the list, to look closer: task, context used, cost, its to-do list, last steps, files changed, final answer, and a button that opens its chat. "Follow the action" does the walking for you.
- **Who called whom.** Rest the pointer on an island: the stage dims, a beam picks it out along its outline, and the cables light up all the way back to the maestro, through every agent in between. The list is a tree too, and an agent's details link to its caller and to the agents it called.
- **A line above the prompt.** With the panel closed or behind another tab, one line still says how many are at work, who needs you and how the job ended.
- **A timeline.** Who worked when, side by side, colored by looking, editing and running.
- **A recap.** When the last agent is done: total work, wall time, how many times faster than one at a time, files changed. One click copies it.
- **A history.** The last 12 jobs of each project (60 in all), ready to go back on stage.
- **Honest endings.** An agent that stopped early says why, and what it was doing.

## Options

| Option | Values | Default |
| --- | --- | --- |
| Language | `auto`, `en`, `pt`, `es` | `auto` |
| Open by itself | `on`, `off` | `on` |
| Line above the prompt | `on`, `off` | `on` |
| Notify when a job ends | `on`, `off` | `off` |
| Ask agents to report progress | `on`, `off` | `on` |

## Good to know

- **It speaks to your agents, briefly.** With "Ask agents to report progress" on, a short paragraph is added to each agent's instructions and one small tool, `progress`, is added to the session, which costs a few tokens per agent. The instructions of savvy-flow workers, forks and resumed agents are left as they are. Turn it off and nothing is added; agents that keep a to-do list still show a bar.
- **It never approves, blocks or changes your agents' tool calls.** The only call it answers is its own `progress`.
- **Nothing leaves your machine.** It makes no network calls. Claude Code keeps, on your computer, the crew of each session, how long each agent type usually takes, and the history: the project's folder, titles, times, costs and file names, without prompts, commands or answers. Each project shows only its own, and "Clear this project's history" erases it.
- **Where it draws.** It is made for the Claude desktop app. In VS Code the stage is drawn too, without the light, and you pick agents from the list; phones get the panel without the stage, and the terminal a short text version. These three have had less testing.
- **Motion.** Everyone moves while you look: as the studio opens, and for 12 seconds after you pick an island or point at one. Left alone, the stage changes pose once a second, which costs next to nothing. It respects Claude Code's reduced motion setting.
- The stage holds 12 agents at once; the crew list says how many more there are.

## Em português

Um painel lateral que mostra seus subagentes trabalhando em um palco 3D: progresso real, alertas (inclusive quando um agente espera a sua permissão), quem chamou quem, linha do tempo, histórico dos últimos trabalhos e um resumo no fim. Com o painel fechado, uma linha acima da caixa de texto continua avisando. Use `/studio` para abrir e `/studio demo` para ver uma demonstração. O idioma segue o do Claude Code ou o do sistema; para fixar, escolha `pt` na opção Language.

## Development

```sh
claude --plugin-dir .      # try it from this folder
claude plugin validate .
claude plugin test .
```

`hooks/register.tsx` listens and draws, `crew.ts` holds the logic, `scene.ts`, `cast.ts` and `voxel.ts` make the 3D, and `touch.tsx` feels the pointer over the islands, and `words.ts` has every text in each language. Issues and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

The idea of dressing the agents up, and several of the costumes, come from [claude-kit](https://github.com/JohnnyVizz/claude-kit) by johnnyvizz (MIT). The 3D models, stage and animations were made for this plugin.

This is a community project. It is not made or endorsed by Anthropic.

MIT licensed, see [LICENSE](LICENSE).
