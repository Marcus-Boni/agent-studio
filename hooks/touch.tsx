// The pointer over one island. This runs where the app draws, not beside the other
// hooks, so all it does is tell them: here, gone, pressed.

import type { ClientModule } from 'claude-code'

const Touch: ClientModule<null, true> = (_, surface) => {
  const { Box } = surface.elements
  if (!surface.state) {
    surface.setState(true)
    surface.post('here I am')
    surface.onPointer(({ type, button, x, y }) => {
      if (type === 'enter' || type === 'leave') surface.post(type)
      // A press that slid off the island before it came up is taken back.
      if (type === 'up' && button === 'left' && x >= 0 && y >= 0 && x <= surface.columns && y <= surface.rows) surface.post('press')
    })
  }
  return <Box width="100%" height="100%" />
}

export default Touch
