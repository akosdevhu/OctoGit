import React from 'react';

// Ha a README egy eleme rajzolás közben hibát dob, csak az az elem esik ki, nem omlik össze az egész app.
export class MdBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.warn('Markdown render hiba:', error && error.message);
  }

  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const { fallback } = this.props;
    return typeof fallback === 'function' ? fallback(error) : fallback || null;
  }
}
