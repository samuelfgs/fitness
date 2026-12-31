import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { syncGarminForUser } from "@/lib/garmin/sync";
import { getValidTimezone } from "@/lib/utils";
import { revalidatePath } from "next/cache";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      days?: number;
      trigger?: "manual" | "auto" | "backfill";
    };

    const days = Math.max(1, Math.min(28, Math.round(Number(body.days) || 3)));
    const trigger =
      body.trigger === "auto" || body.trigger === "backfill"
        ? body.trigger
        : "manual";

    const cookieStore = await cookies();
    const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);

    const result = await syncGarminForUser(user.id, {
      days,
      trigger,
      timezone,
    });

    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    revalidatePath("/stats");
    revalidatePath("/profile");

    return NextResponse.json(result);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Erro ao sincronizar Garmin.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
