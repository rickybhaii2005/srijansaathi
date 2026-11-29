import { verifyToken } from "@clerk/nextjs/server";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, rateLimit } from "@/lib/api";
import { createClientWithAccessToken } from "@/lib/supabase/server";

const claimSchema = z.object({
  labName: z.string().trim().min(3).max(200),
  pageUrl: z.string().url().max(2048),
});

const maxScreenshotBytes = 4 * 1024 * 1024;

function getAuthorizedParties() {
  const configured =
    process.env.CLERK_AUTHORIZED_PARTIES || process.env.NEXT_PUBLIC_SITE_URL;

  const origins = (configured || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const normalized: string[] = [];

  for (const origin of origins) {
    try {
      const url = new URL(origin);
      const localHttp =
        url.protocol === "http:" &&
        (url.hostname === "localhost" || url.hostname === "127.0.0.1");
      if (
        (url.protocol !== "https:" && !localHttp) ||
        url.username ||
        url.password ||
        url.pathname !== "/" ||
        url.search ||
        url.hash
      ) {
        return [];
      }
      normalized.push(url.origin);
    } catch {
      return [];
    }
  }

  return normalized;
}

function getAllowedPageUrl(value: string) {
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  const secure =
    url.protocol === "https:" &&
    (!url.port || url.port === "443") &&
    !url.username &&
    !url.password;
  const academyHost =
    host === "web-security-academy.net" ||
    host.endsWith(".web-security-academy.net");
  const labsListing =
    host === "portswigger.net" &&
    /^\/web-security\/all-labs(?:\/|$)/i.test(url.pathname);

  if (!secure || (!academyHost && !labsListing)) {
    return null;
  }

  return `${url.origin}${url.pathname}`;
}

function normalizeLabName(value: string) {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

export async function POST(request: Request) {
  try {
    await connection();

    const authorization = request.headers.get("authorization") || "";
    const bearer = /^Bearer ([A-Za-z0-9._-]{1,8192})$/.exec(authorization);
    if (!bearer) {
      return jsonError("A valid Clerk session token is required.", 401);
    }

    const secretKey = process.env.CLERK_SECRET_KEY;
    const authorizedParties = getAuthorizedParties();
    if (!secretKey || authorizedParties.length === 0) {
      return jsonError("Extension authentication is not configured.", 503);
    }

    let claims: Awaited<ReturnType<typeof verifyToken>>;
    try {
      claims = await verifyToken(bearer[1], {
        secretKey,
        authorizedParties,
      });
    } catch {
      return jsonError("The extension token is invalid or expired.", 401);
    }

    if (!claims.sub) {
      return jsonError("The extension token has no user identity.", 401);
    }
    if (!rateLimit(`portswigger-extension:${claims.sub}`, 6)) {
      return jsonError("Too many extension submissions. Please wait and try again.", 429);
    }

    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > maxScreenshotBytes + 64_000) {
      return jsonError("Screenshot must be 4 MB or smaller.", 413);
    }

    const formData = await request.formData();
    const parsed = claimSchema.safeParse({
      labName: formData.get("labName"),
      pageUrl: formData.get("pageUrl"),
    });
    if (!parsed.success) {
      return jsonError("Enter a lab title and a valid PortSwigger page URL.", 422);
    }

    const pageUrl = getAllowedPageUrl(parsed.data.pageUrl);
    if (!pageUrl) {
      return jsonError("The page URL is not a supported PortSwigger page.", 422);
    }

    const screenshot = formData.get("screenshot");
    if (!(screenshot instanceof File) || screenshot.type !== "image/png") {
      return jsonError("A PNG screenshot from the solved lab page is required.", 422);
    }
    if (screenshot.size === 0) {
      return jsonError("The screenshot file is empty.", 422);
    }
    if (screenshot.size > maxScreenshotBytes) {
      return jsonError("Screenshot must be 4 MB or smaller.", 413);
    }

    const supabase = createClientWithAccessToken(bearer[1]);
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id,account_status")
      .eq("clerk_user_id", claims.sub)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.account_status !== "active") {
      return jsonError("An active SrijanSaathi account is required.", 403);
    }

    const { data: assignments, error: assignmentsError } = await supabase
      .from("task_assignments")
      .select("id,status,tasks!inner(title,external_lab_id,platform)")
      .eq("user_id", profile.id)
      .eq("tasks.platform", "portswigger")
      .neq("status", "verified");
    if (assignmentsError) throw assignmentsError;

    const normalizedName = normalizeLabName(parsed.data.labName);
    const matches = (assignments || []).filter((assignment) => {
      const task = Array.isArray(assignment.tasks)
        ? assignment.tasks[0]
        : assignment.tasks;
      return (
        task?.platform === "portswigger" &&
        (normalizeLabName(task.title) === normalizedName ||
          normalizeLabName(task.external_lab_id) === normalizedName)
      );
    });

    if (matches.length === 0) {
      return jsonError(
        "No unfinished PortSwigger assignment matches that lab title.",
        404,
      );
    }
    if (matches.length > 1) {
      return jsonError(
        "More than one assignment matches that title. Ask an administrator to make the titles unique.",
        409,
      );
    }

    const assignment = matches[0];
    const evidencePath = `${profile.id}/${crypto.randomUUID()}.png`;
    const { error: uploadError } = await supabase.storage
      .from("submission-evidence")
      .upload(evidencePath, screenshot, {
        contentType: "image/png",
        upsert: false,
      });
    if (uploadError) throw uploadError;

    const { data: submissionId, error: submissionError } = await supabase.rpc(
      "submit_portswigger_extension_claim",
      {
        p_assignment_id: assignment.id,
        p_evidence_path: evidencePath,
        p_lab_name: parsed.data.labName,
        p_page_url: pageUrl,
      },
    );
    if (submissionError) {
      const { error: cleanupError } = await supabase.storage
        .from("submission-evidence")
        .remove([evidencePath]);
      if (cleanupError) {
        console.error("Could not remove evidence after a failed extension claim.", cleanupError);
      }
      throw submissionError;
    }

    return NextResponse.json(
      {
        data: {
          submission_id: submissionId,
          status: "pending_review",
          message: "Screenshot submitted. An administrator must review it before points are awarded.",
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
