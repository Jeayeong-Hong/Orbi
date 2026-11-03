import type { Metadata } from "next";
import { QueryProvider } from "@/layers/_app/query";
import "@orbi/ui/globals.css";

export const metadata: Metadata = {
  title: { default: "Orbi · 나다운 하루의 시작", template: "%s · Orbi" },
  description: "일정, 할 일, 루틴을 한곳에서. 나다운 하루를 위한 개인 생산성 공간, Orbi.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body><QueryProvider>{children}</QueryProvider></body></html>;
}
