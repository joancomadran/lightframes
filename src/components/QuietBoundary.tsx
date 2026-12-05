import { Component, type ReactNode } from 'react'

type BoundaryState = { failed: boolean }

/**
 * A failure in an optional card renders nothing. The editor underneath stays mounted.
 */
export class QuietBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return null
    return this.props.children
  }
}
