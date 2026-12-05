import { Component, type ReactNode } from 'react'

type BoundaryState = { failed: boolean }

/**
 * A failure in the first-export strip renders nothing. The rest of the editor stays up.
 */
export class GuidedStepBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return null
    return this.props.children
  }
}
