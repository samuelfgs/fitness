import React from "react";
import { cookies } from "next/headers";
import LogWeightForm from "@/components/LogWeightForm";
import { formatDateKey, getValidTimezone } from "@/lib/utils";
import {
  WEIGHT_INPUT_UNIT_COOKIE,
  WEIGHT_UNIT_COOKIE,
  getValidWeightInputUnit,
} from "@/lib/weight";

export default async function LogWeightPage() {
  const cookieStore = await cookies();
  const timezone = getValidTimezone(cookieStore.get("user-timezone")?.value);
  const initialUnit = getValidWeightInputUnit(
    cookieStore.get(WEIGHT_INPUT_UNIT_COOKIE)?.value ??
      cookieStore.get(WEIGHT_UNIT_COOKIE)?.value
  );
  const defaultDate = formatDateKey(new Date(), timezone);

  return <LogWeightForm defaultDate={defaultDate} initialUnit={initialUnit} />;
}
