import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { LOGIN_ERROR_PARAM, loginErrorMessage } from "../login-error";

/** ログインの失敗（/?login_error=...）を一度だけ出し、URL から消す */
export function LoginErrorBanner() {
  const [message, setMessage] = useState<string | null>(() =>
    loginErrorMessage(new URLSearchParams(window.location.search).get(LOGIN_ERROR_PARAM)),
  );

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(LOGIN_ERROR_PARAM)) return;
    url.searchParams.delete(LOGIN_ERROR_PARAM);
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, []);

  if (!message) return null;
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-6xl items-start gap-2 px-4 py-2 text-sm 2xl:max-w-[96rem]"
    >
      <p className="flex-1 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive">
        {message}
      </p>
      <button
        type="button"
        className="mt-2 rounded p-0.5 text-muted-foreground hover:text-foreground"
        onClick={() => setMessage(null)}
        aria-label="閉じる"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
