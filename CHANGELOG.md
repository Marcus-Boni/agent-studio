# Changelog

## 1.4.4 (2026-12-25)

- Lighter to redraw: each island is now built and flattened once and then reused, so a new picture of the stage is made about two to three times as fast. The pictures are the same, byte for byte

## 1.4.3 (2026-12-25)

- Fixed: with the pointer off the stage the agents changed pose only once a second, and what they hold and work at (the baton, the magnifier, the gears, the steam) did not move at all. They now move the same wherever the pointer is, 20 times a second, for less than half of what full motion takes on a 60 Hz screen, and less still on a faster one

## 1.4.2 (2026-12-23)

- Fixed: with 10 or more agents on stage, the whole panel could go blank for a while as the camera went round: when most of them finished within a few seconds or, in the Space world, while the pointer was on one that others had called. The picture passed the largest size the app takes

## 1.4.1 (2026-12-23)

- Fixed: without 3D, agents still to come were solid gray blocks when two or more were waiting, or while everyone moved. They are dashed outlines again

## 1.4.0 (2026-12-22)

- A second world: **Space**. The maestro becomes the captain of a mothership, and each costume gets a suit and a place of its own: the Moon, Mars, an observatory, a launch pad, a greenhouse, a solar array and an alien's lab, among stars and around a ringed planet
- A new **Look** tab to make the studio yours: pick the world, dress any type of agent in the costume you like (an agent's details can do it too), and choose how much of the time the stage moves. Your choices are kept for every project
- The camera goes round again when a new job takes the stage, not only as the studio opens. "Always" in the Look tab keeps it going while someone is at work
- Pictures without 3D are a fifth smaller

## 1.3.1 (2026-12-22)

- Fixed: while an agent worked, the stage started its animation over at each of its steps. The camera jumped back as the studio opened, a new island landed more than once, and the computer worked for it

## 1.3.0 (2026-12-22)

- Far lighter. With seven agents at work the open studio took more than a whole processor core; now it takes about a twentieth of one, and nothing once everyone is done (measured without a graphics card)
- Full motion is for when you look: the camera goes round once as the studio opens, and everyone moves for 12 seconds after you pick an island or point at one. The rest of the time the same picture is drawn without 3D, and changes pose once a second
- The clocks move every 5 seconds while the stage rests. What the agents do still shows at once
- The faces in the list and the bar of an agent that reports no steps stand still

## 1.2.0 (2026-12-22)

- Who called whom: the crew list is a tree, and an agent's details name its caller and the agents it called, each a click away
- In the desktop app, the island under the pointer lights up along its own outline instead of inside a rectangle: the stage dims, a beam comes down, and the cables glow all the way back to the maestro
- Fixed: the labels shrank for a moment when the camera moved closer

## 1.1.2 (2026-12-22)

- What lights up under the pointer is centred on each island, and follows it while the camera swings

## 1.1.1 (2026-12-22)

- Every worktree of a repository shares its history
- The line above the prompt takes over within a second of the studio closing, and puts who needs you first

## 1.1.0 (2026-12-22)

- A line above the prompt says how the agents are doing, and who needs you, while the studio is not in sight. It can be hidden, or turned off with the option "Line above the prompt"
- History: the last 12 jobs of each project can be put back on stage, with their recap and timeline
- An agent that stopped early says why (interrupted, refused, API error or context limit, session closed) and what its last step was
- The crew list shows how full each agent's context is, in amber from 80%
- An agent alone on stage shows its details without a click

## 1.0.2 (2026-12-22)

- Under the pointer the app tints only the island, not the ground around it, and nothing when the camera is close up; "Show all" goes back
- A PowerShell command drops the `$env:NAME = ...` before it too

## 1.0.1 (2026-12-22)

- Fixed: in the desktop app, the names of the maestro and the agents were written loose over the stage
- A command shows the description it came with, or else the program itself, without the variables, folders and wrappers before it
- An agent that reports no steps shows how many actions it took, and its bar moves without claiming a percentage

## 1.0.0 (2026-12-22)

First release.

- 3D stage with one island per agent, in eight costumes
- Progress reported by the agents themselves
- Alerts: waiting for permission, gone quiet, repeating itself, same file as another
- Detail card, "Follow the action" camera, timeline and recap
- English, Portuguese and Spanish
