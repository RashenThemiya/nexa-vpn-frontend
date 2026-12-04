import { Component } from 'react';
export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="mx-auto max-w-lg p-10 text-center">
        <h1 className="mb-4 text-2xl font-semibold">Something went wrong.</h1>
        <p className="mb-6 text-muted">
          Reload the page to restart the portal. Your saved orders are safe on the server.
        </p>
        <button className="link-button" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
