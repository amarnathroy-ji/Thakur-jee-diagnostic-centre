import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = 'Something went wrong while communicating with the database.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error?.includes('Quota exceeded')) {
        friendly = 'Daily database quota has been reached. Please try again tomorrow.';
      } else if (parsed?.error) {
        friendly = parsed.error;
      }
    } catch {
      if (error?.message) {
        friendly = error.message;
      }
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] px-6">
          <div className="max-w-md w-full bg-white border border-stone-200 rounded-xl p-8 text-center space-y-4">
            <h1 className="font-display font-bold text-xl text-[#7A1C33]">
              Unable to complete request
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
