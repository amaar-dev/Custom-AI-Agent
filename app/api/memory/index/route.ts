import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { embedMessages } from "@/lib/embeddings";
import { saveEmbeddings } from "@/lib/supabase/queries";
import { createClient as createServerSupabase } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { conversationId, messages } = body;

    if (
      !conversationId ||
      !messages ||
      !Array.isArray(messages)
    ) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 },
      );
    }

    const vectors = await embedMessages(conversationId, messages);
    if (vectors.length > 0) {
      let supabase;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

      if (serviceKey && url) {
        supabase = createAdminClient(url, serviceKey);
      } else {
        const cookieStore = await cookies();
        supabase = createServerSupabase(cookieStore);
      }

      await saveEmbeddings(conversationId, vectors, supabase);
    }

    return NextResponse.json({ success: true, count: vectors.length });
  } catch (error) {
    console.error("[API /api/memory/index]", error);
    return NextResponse.json(
      { error: "Failed to index messages" },
      { status: 500 },
    );
  }
}
