<p align="center">
  <a href="https://agent-studio-plugin.pages.dev">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-still.webp">
      <img src="assets/hero.webp" width="100%" alt="Agent Studio. On a dark stage, a small crab with a crown lifts its baton and seven islands light up, each with an agent in costume. One raises its claw: it needs your OK. Another shows step 4 of 6. At the end every island has a check mark, but for one that stopped early.">
    </picture>
  </a>
</p>

<h1 align="center">Watch your Claude Code agents work</h1>

<p align="center">
  <b>Agent Studio</b> is a free side panel for Claude Code. Every subagent gets its own island on a live 3D stage,
  so you can see what it is doing, how far along it is, and whether it needs you.
</p>

<p align="center">
  <a href="https://github.com/Marcus-Boni/agent-studio/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/Marcus-Boni/agent-studio/test.yml?branch=main&style=flat-square&label=tests&labelColor=17151A" alt="Tests"></a>
  <a href="https://github.com/Marcus-Boni/agent-studio/releases/latest"><img src="https://img.shields.io/github/v/release/Marcus-Boni/agent-studio?style=flat-square&label=release&labelColor=17151A&color=F7B32B" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Marcus-Boni/agent-studio?style=flat-square&labelColor=17151A&color=4C9AEB" alt="MIT license"></a>
  <a href="https://agent-studio-plugin.pages.dev"><img src="https://img.shields.io/badge/website-see_it_live-D97757?style=flat-square&labelColor=17151A" alt="Website: see it live"></a>
</p>

<p align="center">
  <a href="https://agent-studio-plugin.pages.dev"><b>Website</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#what-you-get">What you get</a> ·
  <a href="#who-is-who-in-the-cast">The cast</a> ·
  <a href="#make-it-yours">Make it yours</a> ·
  <a href="#options">Options</a> ·
  <a href="#good-to-know">Good to know</a> ·
  <a href="#em-português">Português</a>
</p>

## Install

**In a terminal session**, paste this at the Claude Code prompt. Answer `y` to add the marketplace, then pick a scope:

```
/plugin install agent-studio --marketplace Marcus-Boni/agent-studio
```

**From a shell:**

```sh
claude plugin install agent-studio --marketplace Marcus-Boni/agent-studio
```

**In the desktop app:** click + next to the prompt box, then Plugins, Add marketplace, type `Marcus-Boni/agent-studio`, then Add plugin.

Then see it at work before any agent of yours does:

| Command | What it does |
| --- | --- |
| `/studio demo` | Plays a demo of about 50 seconds with made-up agents. Costs nothing: no model is called |
| `/studio` | Opens the panel. It also opens by itself when the first agent of a session starts |

It follows any agent: the Agent tool, workflows, your own agent types, and [savvy-flow](https://github.com/JohnnyVizz/claude-kit) workers.

## What you get

<a href="https://agent-studio-plugin.pages.dev/#studio">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (max-width: 543px)" srcset="assets/panel-still.webp" width="100%">
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/panel-still.webp">
    <source media="(max-width: 543px)" srcset="assets/panel.webp" width="100%">
    <img src="assets/panel.webp" width="45%" align="right" alt="The panel playing its demo. The pointer rests on the cook's island, which lights up with the line Maestro, Build the screen. A click brings the camera close and opens the agent's details. An alert at the top says that Rename variables is waiting for your permission.">
  </picture>
</a>

**Real progress.** Each agent reports its own steps ("3 of 5, checking the tests"). One that reports nothing shows how many actions it took and gets no percentage, never a made-up one. After three runs of its type, you see how long it usually takes.

**Alerts that matter.** An agent waiting for your permission raises its claw, and a card at the top of the panel says so. The same goes for one that:

- went quiet for 4 minutes
- made the same call 4 times in a row
- changed the same file as another

**A camera.** Click an island, or an agent in the list, to look closer: task, context used, cost, its to-do list, last steps, files changed, final answer, and a button that opens its chat. "Follow the action" does the walking for you.

**Who called whom.** Rest the pointer on an island: the stage dims, a beam picks it out along its outline, and the cables light up all the way back to the maestro, through every agent in between. The list is a tree too, and an agent's details link to its caller and to the agents it called.

**A timeline and a recap.** Who worked when, side by side, colored by looking, editing and running. When the last agent is done: total work, wall time, how many times faster than one at a time, files changed. One click copies it.

**A line above the prompt.** With the panel closed or behind another tab, one line still says how many are at work, who needs you and how the job ended.

**A history.** The last 12 jobs of each project (60 in all), ready to go back on stage.

**Honest endings.** An agent that stopped early says why, and what it was doing.

<br clear="both">

## Who is who in the cast

The agent's type picks the costume. When the type is generic, the task does. You can [choose it yourself](#make-it-yours) too.

<table>
  <tr>
    <td width="25%" valign="top"><img src="assets/cast/maestro.webp" alt=""><br><b>Maestro</b><br>Your main conversation with Claude, the one that calls the others</td>
    <td width="25%" valign="top"><img src="assets/cast/explorer.webp" alt=""><br><b>Explorer</b><br>Explores, searches or researches, like Claude Code's own Explore</td>
    <td width="25%" valign="top"><img src="assets/cast/detective.webp" alt=""><br><b>Detective</b><br>Reviews, verifies, debugs or investigates</td>
    <td width="25%" valign="top"><img src="assets/cast/cook.webp" alt=""><br><b>Cook</b><br>Implements or writes</td>
  </tr>
  <tr>
    <td width="25%" valign="top"><img src="assets/cast/engineer.webp" alt=""><br><b>Engineer</b><br>Plans, designs, migrates or refactors</td>
    <td width="25%" valign="top"><img src="assets/cast/pilot.webp" alt=""><br><b>Pilot</b><br>Tests, builds or does something quick</td>
    <td width="25%" valign="top"><img src="assets/cast/dev.webp" alt=""><br><b>Dev</b><br>Everyone else</td>
    <td width="25%" valign="top"><img src="assets/cast/astronaut.webp" alt=""><br><b>Astronaut</b><br>A suit kept in reserve for savvy-flow's top worker, <code>savvy-fable</code>, and for whoever you give it to</td>
  </tr>
</table>

## Make it yours

<img src="assets/space.webp" width="100%" alt="The same stage in the Space world. The maestro, in a captain's cap and a helmet, stands on a mothership. Around it float the Moon with an astronaut planting a flag, Mars with a rover and a dish, an observatory, a solar array, a greenhouse, a launch pad with a rocket and a green alien's lab, with a ringed planet behind them.">

The panel's **Look** tab has three choices:

- **World.** *Studio* is the one you have seen so far. *Space* takes the whole crew up: the maestro captains a mothership, the detective is an astronomer, the cook grows a greenhouse, and the dev turns out to be an alien.
- **Wardrobe.** Give any type of agent the costume you like. If the astronaut is your favorite, every `Explore` can be one. An agent's details have the same choice, under "Change costume".
- **Motion.** *Automatic* sends the camera round when the studio opens and when a job starts, then rests. *Always* never stops while someone is at work, and takes about a whole processor core to do it.

What you choose is kept for every project, on your computer. You can also [make a world of your own](CONTRIBUTING.md#making-a-world).

## Options

| Option | Values | Default |
| --- | --- | --- |
| Language | `auto`, `en`, `pt`, `es` | `auto` |
| Open by itself | `on`, `off` | `on` |
| Line above the prompt | `on`, `off` | `on` |
| Notify when a job ends | `on`, `off` | `off` |
| Ask agents to report progress | `on`, `off` | `on` |

## Good to know

- **It never approves, blocks or changes your agents' tool calls.** The only call it answers is its own `progress`.
- **Nothing leaves your machine.** It makes no network calls. Claude Code keeps, on your computer, the crew of each session, how long each agent type usually takes, what you chose in the Look tab, and the history: the project's folder, titles, times, costs and file names, without prompts, commands or answers. Each project shows only its own, and "Clear this project's history" erases it.
- **It speaks to your agents, briefly.** With "Ask agents to report progress" on, a short paragraph is added to each agent's instructions and one small tool, `progress`, is added to the session, which costs a few tokens per agent. The instructions of savvy-flow workers, forks and resumed agents are left as they are. Turn it off and nothing is added; agents that keep a to-do list still show a bar.
- **Where it draws.** It is made for the Claude desktop app. In VS Code the stage is drawn too, without the light, and you pick agents from the list; phones get the panel without the stage, and the terminal a short text version. These three have had less testing.
- **Motion.** Everyone moves while you look: as the studio opens, as a job starts, and for 12 seconds after you pick an island or point at one. The rest of the time they move just as much, in 20 pictures a second instead of as many as the screen can show; once everyone is done the stage stands still. The Look tab can keep the camera going. It respects Claude Code's reduced motion setting.
- The stage holds 12 agents at once; the crew list says how many more there are.

## Em português

**[Veja o site em português](https://agent-studio-plugin.pages.dev/pt-br/)**

Um painel lateral que mostra seus subagentes trabalhando em um palco 3D: progresso real, alertas (inclusive quando um agente espera a sua permissão), quem chamou quem, linha do tempo, histórico dos últimos trabalhos e um resumo no fim. Com o painel fechado, uma linha acima da caixa de texto continua avisando. Use `/studio` para abrir e `/studio demo` para ver uma demonstração. Na aba **Visual** você escolhe o mundo (estúdio ou espaço), o figurino de cada tipo de agente e quanto o palco se move. O idioma segue o do Claude Code ou o do sistema; para fixar, escolha `pt` na opção Language.

## Development

There is no build and there are no dependencies. Clone it, and:

```sh
claude --plugin-dir .      # try it from this folder
claude plugin validate .
claude plugin test .
```

`hooks/register.tsx` listens and draws, `crew.ts` holds the logic, `scene.ts`, `cast.ts`, `space.ts` and `voxel.ts` make the 3D, `touch.tsx` feels the pointer over the islands, and `words.ts` has every text in each language. Issues and pull requests are welcome, in English, Portuguese or Spanish: see [CONTRIBUTING.md](CONTRIBUTING.md). What changed in each version is in the [changelog](CHANGELOG.md).

## Credits

The idea of dressing the agents up, and several of the costumes, come from [claude-kit](https://github.com/JohnnyVizz/claude-kit) by johnnyvizz (MIT). The 3D models, stage and animations were made for this plugin.

The film at the top and the panel beside the features were recorded from the [website](https://agent-studio-plugin.pages.dev), where the same demo, with made-up agents, plays live.

This is a community project. It is not made or endorsed by Anthropic.

MIT licensed, see [LICENSE](LICENSE).
