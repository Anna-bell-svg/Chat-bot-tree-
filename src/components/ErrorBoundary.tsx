import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { getTranslations } from "@/src/lib/i18n";
import { loadLanguage } from "@/src/lib/storage";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App ErrorBoundary caught:", error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      const t = getTranslations(loadLanguage()).errorBoundary;
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#FBF8F1] px-5 py-10 text-[#1F241E]">
          <div className="card-elevated w-full max-w-md rounded-2xl border border-[#E4DCCB] bg-white p-6 text-center">
            <h1 className="font-serif text-2xl font-semibold text-[#1F241E]">
              {t.title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#525B50]">
              {t.body}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#24613A] px-5 text-base font-semibold text-white transition hover:bg-[#1B4B2C]"
            >
              <RotateCcw className="h-5 w-5" />
              <span>{t.reload}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
