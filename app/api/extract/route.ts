/**
 * Document Extraction API Route
 *
 * POST /api/extract
 * Receives a Scribd URL, validates auth, then extracts document data.
 * Returns page metadata (image URLs and/or text) without generating
 * the final document — that happens client-side.
 *
 * @module app/api/extract/route
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuthSession } from "@/lib/auth";
import { isValidScribdUrl, extractDocument } from "@/lib/parserUtils";

export async function POST(request: NextRequest) {
  try {
    // 1. Verify authentication
    const isAuthenticated = await verifyAuthSession();
    if (!isAuthenticated) {
      return NextResponse.json(
        { success: false, error: "Sesi tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    // 2. Parse request body
    const body = await request.json();
    const { url } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { success: false, error: "URL Scribd diperlukan." },
        { status: 400 }
      );
    }

    // 3. Validate the URL
    if (!isValidScribdUrl(url)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "URL tidak valid. Harap masukkan URL dari scribd.com (contoh: https://www.scribd.com/document/123456/judul)",
        },
        { status: 400 }
      );
    }

    // 4. Extract document data
    const result = await extractDocument(url);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Extract error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan saat mengekstrak dokumen.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
