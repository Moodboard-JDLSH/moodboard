import { Component } from "react";

export default class ErrorPage extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "Something unexpected went wrong.",
    };
  }

  handleReset() {
    this.setState({ hasError: false, message: "" });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="container py-5 text-center">
        <div className="surface-card p-4 p-md-5 mx-auto" style={{ maxWidth: "540px" }}>
          <p className="small text-uppercase fw-semibold text-body-secondary mb-2">
            Application error
          </p>
          <h1 className="h2 mb-2">Something went wrong</h1>
          <p className="text-body-secondary mb-4">{this.state.message}</p>
          <div className="d-flex flex-wrap justify-content-center gap-2">
            <button
              type="button"
              className="btn btn-accent px-4"
              onClick={this.handleReset}
            >
              Try again
            </button>
            <a href="/" className="btn btn-outline-dark rounded-pill px-4">
              Go home
            </a>
          </div>
        </div>
      </main>
    );
  }
}
