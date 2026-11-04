import { AccountPage } from "@/layers/_pages/auth";

export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <AccountPage status={(await searchParams).status} />;
}
