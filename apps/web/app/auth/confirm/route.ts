import { confirmEmail } from "@/layers/_pages/auth/index.server";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return confirmEmail(request);
}
