import Link from "next/link";
import { AppShell } from "@/layers/widgets/app-shell";
import { SubmitButton } from "./submit-button";
import { login, signup, logout, saveProfile, getAccount } from "../index.server";
import { getSupabaseConfig } from "@/layers/shared/config";

const messages: Record<string, string> = {
  invalid: "입력 내용을 확인해 주세요.",
  unavailable: "지금은 인증을 사용할 수 없어요. 잠시 후 다시 시도해 주세요.",
  failed: "인증을 완료하지 못했어요. 입력 내용과 이메일 인증 여부를 확인해 주세요.",
  "check-email": "가입 요청을 받았어요. 가입한 브라우저에서 이메일 확인 링크를 열어 주세요. 이미 가입했다면 로그인해 주세요.",
  "confirmation-failed": "이메일 확인을 완료하지 못했어요. 가입한 브라우저에서 링크를 열어 주세요. 이메일을 이미 확인했다면 로그인해 주세요. 링크가 만료되었다면 다시 가입을 요청해 주세요.",
  required: "로그인 후 이용해 주세요.",
  "signed-out": "로그아웃했어요.",
  saved: "프로필을 저장했어요.",
  "save-failed": "프로필을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
  "logout-failed": "로그아웃하지 못했어요. 다시 시도해 주세요.",
};

const fieldClass = "mt-2 w-full rounded-md border bg-background px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Status({ status }: { status?: string }) {
  return status && Object.hasOwn(messages, status) ? <p role="status" className="rounded-md border p-4 text-sm leading-6">{messages[status]}</p> : null;
}

export async function AuthPage({ mode, status }: { mode: "login" | "signup"; status?: string }) {
  const registering = mode === "signup";
  const configured = Boolean(getSupabaseConfig());
  return <AppShell><section className="mx-auto max-w-md space-y-6 px-6 py-12">
    <h1 className="text-3xl font-semibold">{registering ? "회원가입" : "로그인"}</h1>
    <Status status={configured ? status : "unavailable"} />
    <form action={registering ? signup : login} className="space-y-5">
      <fieldset disabled={!configured} className="space-y-5 disabled:opacity-60">
        <label className="block">이메일<input className={fieldClass} name="email" type="email" autoComplete="email" maxLength={254} required /></label>
        <label className="block">비밀번호<input className={fieldClass} name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={8} maxLength={128} required aria-describedby="password-help" /></label>
        <p id="password-help" className="text-sm text-muted-foreground">비밀번호는 8~128자로 입력해 주세요.</p>
        <SubmitButton>{registering ? "가입하고 이메일 확인하기" : "로그인"}</SubmitButton>
      </fieldset>
    </form>
    <Link className="inline-block underline underline-offset-4" href={registering ? "/login" : "/signup"}>{registering ? "로그인으로" : "회원가입으로"}</Link>
  </section></AppShell>;
}

export async function AccountPage({ status }: { status?: string }) {
  const { profile, failed } = await getAccount();
  return <AppShell><section className="mx-auto max-w-lg space-y-6 px-6 py-12">
    <h1 className="text-3xl font-semibold">내 계정</h1>
    <Status status={status} />
    {failed ? <p role="alert">프로필을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p> : <form action={saveProfile} className="space-y-5">
      <label className="block">표시 이름<input className={fieldClass} name="display_name" defaultValue={profile?.display_name ?? ""} maxLength={80} autoComplete="nickname" required /></label>
      <label className="block">시간대<input className={fieldClass} name="timezone" defaultValue={profile?.timezone ?? "Asia/Seoul"} maxLength={100} required aria-describedby="timezone-help" /></label>
      <p id="timezone-help" className="text-sm text-muted-foreground">예: Asia/Seoul, UTC</p>
      <SubmitButton>프로필 저장</SubmitButton>
    </form>}
    <form action={logout}><SubmitButton>로그아웃</SubmitButton></form>
  </section></AppShell>;
}
