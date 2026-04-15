/**
 * Image Proxy API Route
 *
 * GET /api/proxy?url=<encoded_image_url>
 *
 * Proxies image requests through Vercel to bypass CORS restrictions
 * from Scribd's CDN. Each image is fetched individually to keep
 * each request fast and well under the 10-second limit.
 *
 * @module app/api/proxy/route
 */

import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { verifyAuthSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    // Verify authentication
    const isAuthenticated = await verifyAuthSession();
    if (!isAuthenticated) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Get the target URL from query params
    const { searchParams } = new URL(request.url);
    const targetUrl = searchParams.get("url");

    if (!targetUrl) {
      return NextResponse.json(
        { error: "Parameter 'url' diperlukan." },
        { status: 400 }
      );
    }

    // Security: only allow proxying from known Scribd CDN domains
    const decodedUrl = decodeURIComponent(targetUrl);
    const ALLOWED_DOMAINS = [
      "html.scribdassets.com",
      "html.scribd.com",
      "imgv2-1-f.scribdassets.com",
      "imgv2-2-f.scribdassets.com",
      "s-f.scribdassets.com",
    ];

    try {
      const targetParsed = new URL(decodedUrl);
      if (!ALLOWED_DOMAINS.includes(targetParsed.hostname)) {
        return NextResponse.json(
          { error: "Domain tidak diizinkan." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "URL tidak valid." },
        { status: 400 }
      );
    }

    // Fetch the image via server-side request (bypasses CORS)
    const response = await axios.get(decodedUrl, {
      responseType: "arraybuffer",
      timeout: 8000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Referer: "https://www.scribd.com/",
      },
    });

    // Determine content type
    const contentType =
      response.headers["content-type"] || "image/jpeg";

    // Return the image with appropriate headers
    return new NextResponse(response.data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    console.error("Proxy error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil resource." },
      { status: 502 }
    );
  }
}
