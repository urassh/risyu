import { LogIn, LogOut, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LOGIN_URL } from "../api";
import { useAuth } from "../hooks";

// ヘッダーの右端（タスク 04 の 8）。ログインしなくても授業一覧・時間割は使える

export function AuthMenu() {
  const { state, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState(false);

  if (state.status === "loading" || !state.enabled) return null;

  if (state.authenticated) {
    return (
      <div className="ml-auto flex items-center gap-2">
        <p className="flex items-center gap-1 text-xs font-medium">
          <UserRound className="size-3.5" aria-hidden />
          {state.accountName ?? "ログイン中"}
          {state.accountName && <span className="sr-only">でログイン中</span>}
        </p>
        <Button
          variant="ghost"
          size="sm"
          disabled={signingOut}
          onClick={async () => {
            setSigningOut(true);
            setError(!(await signOut()));
            setSigningOut(false);
          }}
          title="ログアウト"
        >
          <LogOut aria-hidden />
          <span className="hidden sm:inline">ログアウト</span>
          <span className="sr-only sm:hidden">ログアウト</span>
        </Button>
        {error && (
          <span role="alert" className="text-xs text-destructive">
            ログアウトできませんでした
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="ml-auto">
      <LoginButton />
    </div>
  );
}

/** ログインの前に、保存する値を説明してから Microsoft のログインへ進む */
export function LoginButton({ label = "ログイン" }: { label?: string }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
        <LogIn aria-hidden />
        {label}
      </Button>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-left">都市大の Microsoft アカウントでログイン</DialogTitle>
            <DialogDescription className="text-left">
              大学の Microsoft アカウント（g＋学籍番号@tcu.ac.jp）でログインします。
            </DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>ログインしなくても、授業一覧と時間割はこれまでどおり使えます。</li>
            <li>
              アカウント名（g＋学籍番号）と、学籍番号から求めた入学年度・学科を、この端末にだけ保存します。学籍番号・氏名・メールアドレスはサーバーに保存しません。
            </li>
            <li>Microsoft の画面で、アプリの発行元が「未確認」と表示されることがあります。</li>
          </ul>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              やめる
            </Button>
            <Button asChild>
              <a href={LOGIN_URL}>
                <LogIn aria-hidden />
                Microsoft でログイン
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
