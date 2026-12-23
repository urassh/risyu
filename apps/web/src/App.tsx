import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router";
import { AuthMenu } from "@/features/auth/components/auth-menu";
import { LoginErrorBanner } from "@/features/auth/components/login-error-banner";
import { cn } from "@/lib/utils";
import { CourseSearchPage } from "@/pages/course-search-page";
import { TimetablePage } from "@/pages/timetable-page";

function NotFound() {
  return <p className="py-8 text-center text-muted-foreground">ページが見つかりません</p>;
}

export function App() {
  return (
    <BrowserRouter>
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-4 px-4 2xl:max-w-[96rem]">
          <span className="font-bold">risyu</span>
          <nav className="flex gap-1 text-sm">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  "rounded-md px-2 py-1",
                  isActive ? "bg-secondary font-medium" : "text-muted-foreground",
                )
              }
            >
              時間割
            </NavLink>
            <NavLink
              to="/courses"
              className={({ isActive }) =>
                cn(
                  "rounded-md px-2 py-1",
                  isActive ? "bg-secondary font-medium" : "text-muted-foreground",
                )
              }
            >
              授業を探す
            </NavLink>
          </nav>
          <AuthMenu />
        </div>
      </header>
      <LoginErrorBanner />
      <main className="mx-auto max-w-6xl px-2 py-4 sm:px-4 2xl:max-w-[96rem]">
        <Routes>
          <Route path="/" element={<TimetablePage />} />
          <Route path="/courses" element={<CourseSearchPage />} />
          {/* 以前の URL（ブックマーク）から来ても時間割を開く */}
          <Route path="/timetable" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
