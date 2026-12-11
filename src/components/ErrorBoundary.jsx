import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            backgroundColor: 'var(--bg-page)'
          }}
        >
          <div className="surface-card" style={{ maxWidth: 440, padding: 24, textAlign: 'center' }}>
            <h1 className="font-serif" style={{ margin: '0 0 8px', fontSize: '1.45rem', fontWeight: 500 }}>
              Algo no ha cargado bien
            </h1>
            <p style={{ margin: '0 0 18px', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
              Hemos detectado un problema temporal en la pantalla. Pulsa el botón para recargar la página.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Recargar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
