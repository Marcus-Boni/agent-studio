export type Act = 'read' | 'search' | 'edit' | 'run' | 'web' | 'agent' | 'tool' | 'think'

/** One tool call: what kind of work it is and on what, worded only when drawn; `said` is how the agent itself put it. */
export type Step = { act: Act; what: string; said?: string; at: number; endedAt?: number }

/** An item of a to-do list, the agent's or the main conversation's. */
export type Task = { id?: string; text: string; status: 'pending' | 'in_progress' | 'completed' }

export type Steps = { done: number; total: number; note: string }

export type Agent = {
  id: string
  type: string
  title: string
  task: string
  model: string
  parent?: string
  status: 'running' | 'done' | 'failed'
  startedAt: number
  endedAt?: number
  /** When it last did anything. */
  heardAt: number
  /** Size of its last request (what it holds in context), and the most its model takes. */
  tokens: number
  window?: number
  /** Tokens it wrote, over its whole run. */
  written: number
  usd?: number
  /** Its last tool calls, newest last, and how many it made of each kind. */
  log: Step[]
  acts: Partial<Record<Act, number>>
  /** A print of its last call, and how many times in a row it made it. */
  call: number
  same: number
  files: string[]
  plan: Task[]
  /** What it last reported with this mod's own tool. */
  steps?: Steps
  /** When a call of its last had to be asked about; cleared once it moves on. */
  askedAt?: number
  answer?: string
  /** Why it stopped before its answer; `lost` when the session closed under it. */
  why?: Why
}

export type Why = 'aborted' | 'refusal' | 'error' | 'lost'

/** A finished job, as the history keeps it: who, how long and how it went, without prompts, commands or answers. */
export type Job = { project: string; startedAt: number; agents: Agent[] }

/** The main conversation, drawn as the maestro; `waitingAt` is since when a prompt of anyone's waits on the person. */
export type Hub = { isBusy: boolean; waitingAt?: number; askedAt?: number; step?: Step; plan: Task[] }

/** `hushedAt`: when the person hid the line above the prompt; only what comes after it is news. `jobAt`: the past job on stage. `dressing`: the type of agent whose wardrobe is open. */
export type View = { focus?: string; demoAt?: number; isFollowing?: true; tab?: 'timeline' | 'history' | 'look'; wasOpened: boolean; hushedAt?: number; jobAt?: number; dressing?: string }

/** The islands as the pointer finds them: `isAlive` once one has reported, `isBroken` if one failed, `over` the one it is on. */
export type Touch = { isAlive?: true; isBroken?: true; over?: string }

export type Costume = 'maestro' | 'astronaut' | 'detective' | 'engineer' | 'cook' | 'pilot' | 'explorer' | 'dev'

/** What the stage looks like: everybody's costumes, sets and sky. */
export type World = 'studio' | 'space'

/** What the person chose, in every project: the world, how much of the time it moves, and what each type of agent wears. */
export type Taste = { world: World; motion: 'auto' | 'always'; costumes: Record<string, Costume> }

export type AlertKind = 'asks' | 'quiet' | 'loop' | 'clash'

declare module 'claude-code' {
  interface PluginState {
    'agent-studio': {
      agents: Shaped<Agent[]>
      hub: Shaped<Hub>
      view: Shaped<View>
      touch: Shaped<Touch>
      /** How long the last agents of each type took, in milliseconds. */
      pace: Shaped<Record<string, number[]>>
      /** This project's last jobs, newest first. */
      jobs: Shaped<Job[]>
      taste: Shaped<Taste>
      now: number
    }
    /** Another plugin's, read when it is installed; its shape is checked, not trusted. */
    'savvy-progress': { flow: unknown; agents: unknown }
  }
}
