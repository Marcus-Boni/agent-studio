# Contributing

Bug reports, ideas and pull requests are welcome, in English, Portuguese or Spanish.

## Reporting a bug

[Open an issue](https://github.com/Marcus-Boni/agent-studio/issues/new/choose). The version, where you use Claude Code (desktop app, terminal, VS Code, phone) and a screenshot help the most. Before you post, hide names, paths and commands you would not want in public.

## Changing the code

You need Claude Code, and nothing else: there is no build and there are no dependencies.

```sh
git clone https://github.com/Marcus-Boni/agent-studio
cd agent-studio
claude --plugin-dir .      # try it from this folder, then type /studio demo
claude plugin validate .   # what Claude Code would refuse, and the types
claude plugin test .       # the tests
```

Where things are:

| File | What it holds |
| --- | --- |
| `hooks/register.tsx` | Listens to the session and draws the panel |
| `hooks/crew.ts` | The logic: progress, alerts, timeline, recap. No engine calls |
| `hooks/scene.ts`, `voxel.ts` | The 3D stage and what it is built with |
| `hooks/cast.ts`, `space.ts` | The two worlds: costumes, sets and sky |
| `hooks/words.ts` | Every text, in each language |
| `hooks/demo.ts` | The made-up job of `/studio demo` |

What a change should keep:

- **It never blocks, approves or changes an agent's tool call.**
- **It never makes a number up.** An agent that reports nothing gets no percentage.
- **Nothing leaves the machine.** No network calls.
- Every text in `words.ts` exists in the three languages.
- Motion stops when the person asked for less motion.
- Nothing loops while nobody looks, unless the person chose "Always" in the Look tab: one looping animation, however small, has the app paint the picture around it sixty times a second.

A fix comes with a test that fails without it.

## Making a world

A world says how the eight roles look and what is around them. `hooks/space.ts` is a whole one, and the best place to start from:

1. Copy it, and export an `Art` (what each role wears, and the island it stands on) and a `Sky` (what is behind and under the islands).
2. Add its name to `World` in `types/index.d.ts` and to `tasteOf` in `crew.ts`, and list it in `WORLDS` in `scene.ts` and in the Look tab in `register.tsx`.
3. Give it a name and the names of its roles in `words.ts`, in the three languages.

Build with what `voxel.ts` offers (`solid`, `plane`, `board`, `disc`, `plate`, `gem`): the same shapes are then drawn with and without 3D. To make something move, give it a class the cast already has, such as `drift`, `blink`, `cog` or `flame`; those know how to rest. Keep each role's color, which is how people tell who is who. Add the world to the test "the fullest stage fits the image limit": the app takes pictures of up to 131,072 characters.

## Pull requests

Keep each one to a single subject. The same two commands, `validate` and `test`, run on every pull request.
