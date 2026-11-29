import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { createPublicClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    await connection();
    const limit = Math.min(
      250,
      Math.max(1, Number(new URL(request.url).searchParams.get("limit") || 100)),
    );
    const supabase = createPublicClient();
    const { data, error } = await supabase.rpc("leaderboard_rows", { p_limit: limit });
    if (error) throw error;
    return NextResponse.json(
      { data: data || [] },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
