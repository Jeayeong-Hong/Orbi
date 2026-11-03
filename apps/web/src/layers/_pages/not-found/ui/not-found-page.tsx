import Link from "next/link";
import { Button } from "@orbi/ui/components/button";
import { AppShell } from "@/layers/widgets/app-shell";

export function NotFoundPage() {
  return <AppShell><div className="mx-auto flex min-h-[60svh] max-w-lg flex-col items-start justify-center gap-5 px-6 py-16">
    <span className="text-sm text-muted-foreground">404</span>
    <h1 className="text-3xl font-semibold tracking-tight">페이지를 찾을 수 없어요</h1>
    <p className="leading-7 text-muted-foreground">주소를 확인하거나 Orbi 시작 화면으로 돌아가세요.</p>
    <Button asChild><Link href="/">시작 화면으로</Link></Button>
  </div></AppShell>;
}
