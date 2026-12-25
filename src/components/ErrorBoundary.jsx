import React from "react";

// Keep the menu usable when one screen fails to render, for example when a
// server record has no USD rate and the ledger refuses to convert it.
// Give it a `key` that changes with the page so navigation clears the error.
export class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <section role="alert" className="page-error">
        <h2>This page could not be displayed</h2>
        <p>{error.message || "An unexpected error occurred."}</p>
        <button
          type="button"
          className="outline"
          onClick={() => this.setState({ error: null })}
        >
          Try again
        </button>
      </section>
    );
  }
}
