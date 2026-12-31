"use server";

import { db } from "@/lib/db";
import { integrationConnections } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";
import { exchangeApiKeyForToken } from "@/lib/garmin/client";
import { GARMIN_PROVIDER } from "@/lib/garmin/sync";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface GarminConnectionStatus {
  connected: boolean;
  source: "db" | "env" | null;
  hasEnvKey: boolean;
  status: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  keyExpiresAt: string | null;
  migrationPending: boolean;
}

function isMissingTableError(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string }; message?: string };
  const code = e?.code || e?.cause?.code;
  const msg = e?.message || "";
  return code === "42P01" || msg.includes("integration_connections");
}

export async function getGarminConnectionStatus(): Promise<GarminConnectionStatus> {
  const hasEnvKey = Boolean(process.env.GARMIN_PERSONAL_API_KEY?.trim());
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      connected: false,
      source: null,
      hasEnvKey,
      status: null,
      lastSyncAt: null,
      lastError: null,
      keyExpiresAt: null,
      migrationPending: false,
    };
  }

  try {
    const [conn] = await db
      .select()
      .from(integrationConnections)
      .where(
        and(
          eq(integrationConnections.userId, user.id),
          eq(integrationConnections.provider, GARMIN_PROVIDER)
        )
      )
      .limit(1);

    const hasDbKey = Boolean(conn?.apiKey?.trim());
    const activeDb = hasDbKey && conn?.status !== "disconnected";

    return {
      connected: activeDb || hasEnvKey,
      source: activeDb ? "db" : hasEnvKey ? "env" : null,
      hasEnvKey,
      status: conn?.status ?? (hasEnvKey ? "active" : null),
      lastSyncAt: conn?.lastSyncAt?.toISOString() ?? null,
      lastError: conn?.lastError ?? null,
      keyExpiresAt: conn?.keyExpiresAt?.toISOString() ?? null,
      migrationPending: false,
    };
  } catch (err) {
    if (isMissingTableError(err)) {
      return {
        connected: false,
        source: null,
        hasEnvKey,
        status: null,
        lastSyncAt: null,
        lastError: null,
        keyExpiresAt: null,
        migrationPending: true,
      };
    }
    throw err;
  }
}

export async function saveGarminApiKey(data: {
  apiKey: string;
  expiryDays: number;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Usuário não autenticado." };
  }

  const trimmedKey = data.apiKey.trim();
  if (!trimmedKey) {
    return { success: false, error: "Cole sua Personal API Key da Garmin." };
  }

  try {
    // Validate key immediately against Garmin official endpoint
    const { token, expiresAt } = await exchangeApiKeyForToken(trimmedKey);
    const validDays = [30, 90, 180, 365].includes(data.expiryDays)
      ? data.expiryDays
      : 365;
    const keyExpiresAt = new Date(
      Date.now() + validDays * 24 * 60 * 60 * 1000
    );

    await db
      .insert(integrationConnections)
      .values({
        userId: user.id,
        provider: GARMIN_PROVIDER,
        status: "active",
        apiKey: trimmedKey,
        accessToken: token,
        accessTokenExpiresAt: expiresAt,
        keyExpiresAt,
        lastError: null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          integrationConnections.userId,
          integrationConnections.provider,
        ],
        set: {
          status: "active",
          apiKey: trimmedKey,
          accessToken: token,
          accessTokenExpiresAt: expiresAt,
          keyExpiresAt,
          lastError: null,
          updatedAt: new Date(),
        },
      });

    revalidatePath("/dashboard");
    revalidatePath("/profile");
    return { success: true };
  } catch (err: unknown) {
    if (isMissingTableError(err)) {
      return {
        success: false,
        error:
          "A migration do Garmin ainda não foi aplicada no banco de dados.",
      };
    }
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Não foi possível validar a chave Garmin.",
    };
  }
}

export async function disconnectGarmin(): Promise<{ success: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  await db
    .update(integrationConnections)
    .set({
      status: "disconnected",
      apiKey: null,
      accessToken: null,
      accessTokenExpiresAt: null,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(integrationConnections.userId, user.id),
        eq(integrationConnections.provider, GARMIN_PROVIDER)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath("/profile");
  return { success: true };
}
