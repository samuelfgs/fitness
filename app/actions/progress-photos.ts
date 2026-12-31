"use server";

import { db } from "@/lib/db";
import { progressPhotos } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const BUCKET_NAME = "progress-photos";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

async function uploadFile(
  supabase: SupabaseServerClient,
  userId: string,
  file: FormDataEntryValue | null,
  label: string
) {
  if (!file || typeof file === "string" || !file.size || file.size === 0) {
    return null;
  }

  const timestamp = Date.now();
  const extension = file.name.split(".").pop() || "jpg";
  const path = `${userId}/${timestamp}-${label}.${extension}`;

  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(path, file, {
      upsert: true,
      contentType: file.type || "image/jpeg",
    });

  if (error) {
    console.error(`Upload error for ${label}:`, error);
    return null;
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(BUCKET_NAME).getPublicUrl(path);

  return publicUrl;
}

function extractStoragePathFromUrl(url: string | null): string | null {
  if (!url) return null;
  const marker = `/object/public/${BUCKET_NAME}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split("?")[0]);
}

export async function uploadProgressPhotos(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const front = formData.get("front");
  const back = formData.get("back");
  const sideLeft = formData.get("sideLeft");
  const sideRight = formData.get("sideRight");

  let noPhotos = false;

  try {
    const [frontUrl, backUrl, sideLeftUrl, sideRightUrl] = await Promise.all([
      uploadFile(supabase, user.id, front, "front"),
      uploadFile(supabase, user.id, back, "back"),
      uploadFile(supabase, user.id, sideLeft, "side-left"),
      uploadFile(supabase, user.id, sideRight, "side-right"),
    ]);

    if (!frontUrl && !backUrl && !sideLeftUrl && !sideRightUrl) {
      noPhotos = true;
    } else {
      await db.insert(progressPhotos).values({
        userId: user.id,
        frontUrl: frontUrl || null,
        backUrl: backUrl || null,
        sideLeftUrl: sideLeftUrl || null,
        sideRightUrl: sideRightUrl || null,
        date: new Date(),
      });

      revalidatePath("/dashboard");
      revalidatePath("/progress");
      revalidatePath("/log/progress");
    }
  } catch (error) {
    console.error("Error saving progress photos:", error);
    throw error;
  }

  if (noPhotos) {
    redirect("/progress?error=no_photos");
  }

  redirect("/progress");
}

export async function getLatestProgressPhoto() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const latest = await db
    .select()
    .from(progressPhotos)
    .where(eq(progressPhotos.userId, user.id))
    .orderBy(desc(progressPhotos.date))
    .limit(1);

  return latest[0] || null;
}

export async function getAllProgressPhotos() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  return await db
    .select()
    .from(progressPhotos)
    .where(eq(progressPhotos.userId, user.id))
    .orderBy(desc(progressPhotos.date));
}

export async function deleteProgressPhoto(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const [photo] = await db
    .select()
    .from(progressPhotos)
    .where(and(eq(progressPhotos.id, id), eq(progressPhotos.userId, user.id)))
    .limit(1);

  if (!photo) {
    return { success: false };
  }

  const paths = [
    extractStoragePathFromUrl(photo.frontUrl),
    extractStoragePathFromUrl(photo.backUrl),
    extractStoragePathFromUrl(photo.sideLeftUrl),
    extractStoragePathFromUrl(photo.sideRightUrl),
  ].filter((p): p is string => Boolean(p));

  if (paths.length > 0) {
    try {
      await supabase.storage.from(BUCKET_NAME).remove(paths);
    } catch (err) {
      console.warn("Could not delete storage files:", err);
    }
  }

  await db
    .delete(progressPhotos)
    .where(and(eq(progressPhotos.id, id), eq(progressPhotos.userId, user.id)));

  revalidatePath("/dashboard");
  revalidatePath("/progress");
  return { success: true };
}
