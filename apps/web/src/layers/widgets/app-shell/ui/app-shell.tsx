import Link from "next/link";
import type { ReactNode } from "react";

type AppShellProps = {
  children: ReactNode;
  className?: string;
  skipClassName?: string;
  header?: ReactNode;
  footer?: ReactNode;
};

export function AppShell({
  children,
  className = "mx-auto flex min-h-svh max-w-[1440px] flex-col",
  skipClassName = "fixed left-4 top-4 z-50 -translate-y-24 rounded-md bg-primary px-5 py-3 text-primary-foreground focus:translate-y-0",
  header,
  footer,
}: AppShellProps) {
  return <div className={className}>
    <a href="#main" className={skipClassName}>본문으로 건너뛰기</a>
    {header ?? <header className="mx-6 flex h-24 items-center justify-between border-b sm:mx-10 lg:mx-16">
      <Link href="/" aria-label="Orbi 시작 화면" className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full border-[7px] border-primary"><span className="size-1.5 rounded-full bg-primary" /></span>
        <span className="text-2xl font-semibold tracking-[-0.06em]">Orbi</span>
      </Link>
      <span className="text-sm text-muted-foreground">나의 일상, 한곳에</span>
    </header>}
    <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
    {footer ?? <footer className="mx-6 flex flex-col gap-2 border-t py-6 text-xs leading-5 text-muted-foreground sm:mx-10 sm:flex-row sm:justify-between lg:mx-16">
      <p>작은 실천이 쌓여, 나다운 일상이 됩니다.</p>
      <p>Orbi · 개인 생산성 공간</p>
    </footer>}
  </div>;
}
