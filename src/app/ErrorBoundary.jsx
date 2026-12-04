import { Component } from 'react';
import { ErrorPage } from './ErrorPage.jsx';
export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <ErrorPage message="Reload the page to restart the portal. If the problem continues, please try again later." />
    ) : (
      this.props.children
    );
  }
}
