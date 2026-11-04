import { Button } from "@orbi/ui/components/button";
import Link from "next/link";
import { AppShell } from "@/layers/widgets/app-shell";

const areas = [
  { name: "일정", detail: "시간의 흐름을 한눈에", mark: "calendar" },
  { name: "할 일", detail: "중요한 일부터 차근차근", mark: "task" },
  { name: "루틴", detail: "꾸준함이 만드는 변화", mark: "routine" },
] as const;

export function StartPage() {
  return <AppShell>
    <section className="grid gap-14 px-6 pb-16 pt-16 sm:px-10 sm:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16 lg:px-16 lg:py-28">
      <div className="max-w-xl">
        <p className="mb-7 flex items-center gap-2 text-sm text-primary"><span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />나를 위한 일상의 중심</p>
        <h1 className="break-keep text-[clamp(2rem,4vw,3.4rem)] font-semibold leading-[1.25] tracking-[-0.065em]">하루를 가볍게,<br />중요한 일은 선명하게.</h1>
        <p className="mt-7 max-w-sm text-base leading-8 text-muted-foreground">흩어진 일정과 할 일, 이어가고 싶은 습관까지.<br className="hidden sm:block" /> Orbi에서 나만의 일상을 차분히 정리하세요.</p>
        <Button asChild size="lg" className="mt-9"><a href="#overview">Orbi 살펴보기</a></Button>
        <p className="mt-5"><Link href="/login" className="text-sm underline underline-offset-4">로그인 / 회원가입</Link></p>
      </div>
      <div aria-hidden="true" className="relative mx-auto grid aspect-square w-full max-w-[400px] place-items-center">
        <div className="absolute inset-[4%] rounded-full border border-border" />
        <div className="absolute inset-[17%] rounded-full border border-primary/25" />
        <div className="absolute inset-[31%] rounded-full bg-secondary" />
        <div className="relative grid size-20 place-items-center rounded-[24px] bg-primary text-4xl font-light text-primary-foreground">o</div>
        <span className="absolute left-[4%] top-[22%] rounded-lg border bg-card px-5 py-3 text-sm shadow-xs">일정</span>
        <span className="absolute right-[1%] top-[46%] rounded-lg border bg-card px-5 py-3 text-sm shadow-xs">할 일</span>
        <span className="absolute bottom-[7%] left-[32%] rounded-lg border bg-card px-5 py-3 text-sm shadow-xs">루틴</span>
      </div>
    </section>
    <section id="overview" aria-labelledby="overview-title" className="mx-6 mb-16 scroll-mt-8 rounded-2xl border bg-card px-6 py-8 sm:mx-10 sm:p-10 lg:mx-16">
      <div className="flex flex-col gap-3 border-b pb-7 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="overview-title" className="text-xl font-semibold tracking-tight">내 하루에 필요한 것들</h2>
        <p className="text-sm text-muted-foreground">지금은 Orbi의 첫 공간을 준비하고 있어요.</p>
      </div>
      <ul className="grid gap-8 pt-8 sm:grid-cols-3">
        {areas.map((area) => <li key={area.mark} className="flex gap-4">
          <span aria-hidden="true" className="mt-1 grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-5">
              {area.mark === "calendar" ? <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4m8-4v4M4 10h16" /></> : area.mark === "task" ? <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8 12 3 3 5-6" /></> : <><path d="M19 7a8 8 0 1 0 1 9M19 3v5h-5" /><path d="M12 8v4l3 2" /></>}
            </svg>
          </span>
          <div><h3 className="font-medium">{area.name}</h3><p className="mt-1.5 text-sm leading-6 text-muted-foreground">{area.detail}</p></div>
        </li>)}
      </ul>
    </section>
  </AppShell>;
}
