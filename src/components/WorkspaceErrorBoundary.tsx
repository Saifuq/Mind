import React from 'react';

interface Props {
  children: React.ReactNode;
  onReset: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

export class WorkspaceErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="pod-card" style={{ padding: '1.5rem', textAlign: 'center', marginTop: '1rem' }}>
          <h2 style={{ marginTop: 0 }}>Workbench Recovery</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {this.state.message}
          </p>
          <button
            type="button"
            className="btn-primary-sm"
            style={{
              background: 'var(--accent-math)',
              color: '#fff',
              border: 'none',
              padding: '0.55rem 1.1rem',
              borderRadius: '8px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReset();
            }}
          >
            Reset &amp; Return Home
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}
