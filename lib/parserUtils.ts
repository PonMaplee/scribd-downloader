/**
 * Scribd Page Parser Utilities
 *
 * Contains functions that extract document data from Scribd pages.
 * Uses lightweight HTTP requests + Cheerio (no headless browser) to
 * stay within Vercel's 10-second serverless execution limit.
 *
 * EXTRACTION STRATEGY (based on real Scribd HTML analysis):
 * -------------------------------------------------------
 * Scribd embeds page data via inline `<script>` tags that call `docManager.addPage()`.
 * Each call references a JSONP URL like:
 *   https://html.scribdassets.com/{docHash}/pages/{pageNum}-{pageHash}.jsonp
 *
 * From the JSONP URL, the actual page image URL can be derived:
 *   https://html.scribdassets.com/{docHash}/images/{pageNum}-{pageHash}.jpg
 *
 * This module extracts all JSONP URLs from the main HTML, converts them
 * to image URLs, and returns them to the client for PDF/DOCX generation.
 *
 * @module lib/parserUtils
 */

import axios from "axios";
import * as cheerio from "cheerio";

/* ============================================================
 * TYPE DEFINITIONS
 * ============================================================ */

/** Represents a single page extracted from a Scribd document */
export interface ScribdPage {
  /** Page number (1-indexed) */
  pageNumber: number;
  /** Direct URL to the page image (if image-based document) */
  imageUrl?: string;
  /** Extracted text content (if text-based document) */
  textContent?: string;
  /** Original width of the page in pixels */
  origWidth?: number;
  /** Original height of the page in pixels */
  origHeight?: number;
}

/** Metadata about the Scribd document */
export interface ScribdDocumentMeta {
  /** Document title */
  title: string;
  /** Document author/uploader */
  author: string;
  /** Total number of pages */
  pageCount: number;
  /** Document type: image-based or text-based */
  documentType: "image" | "text" | "mixed";
}

/** Complete result of a Scribd extraction */
export interface ScribdExtractionResult {
  meta: ScribdDocumentMeta;
  pages: ScribdPage[];
}

/* ============================================================
 * CONSTANTS
 * ============================================================ */

/**
 * Common HTTP headers to mimic a real browser request.
 * Avoids basic bot detection from Scribd.
 */
const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.5",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
};

/* ============================================================
 * URL VALIDATION & ID EXTRACTION
 * ============================================================ */

/**
 * Validates whether a URL is a valid Scribd document URL.
 * Supports multiple Scribd regions (en, id, es, fr, de, pt).
 *
 * @param url - The URL string to validate.
 * @returns `true` if the URL matches the expected Scribd pattern.
 */
export function isValidScribdUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const validHosts = [
      "www.scribd.com",
      "scribd.com",
      "id.scribd.com",
      "es.scribd.com",
      "fr.scribd.com",
      "de.scribd.com",
      "pt.scribd.com",
    ];
    return validHosts.includes(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Extracts the numeric document ID from a Scribd URL.
 * Supports formats: /document/ID, /doc/ID, /presentation/ID, /book/ID
 *
 * @param url - A valid Scribd document URL.
 * @returns The document ID string, or null if not found.
 */
export function extractDocumentId(url: string): string | null {
  const patterns = [
    /\/document\/(\d+)/,
    /\/doc\/(\d+)/,
    /\/presentation\/(\d+)/,
    /\/book\/(\d+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }

  return null;
}

/* ============================================================
 * MAIN EXTRACTION PIPELINE
 * ============================================================ */

/**
 * Fetches and parses a Scribd document page to extract all page content.
 *
 * Pipeline:
 * 1. Fetch the document HTML with browser-like headers.
 * 2. Parse metadata (title, author, page count).
 * 3. Extract JSONP page URLs from `docManager.addPage()` calls.
 * 4. Convert JSONP URLs to direct image URLs.
 * 5. Return the list of pages with image URLs for client-side rendering.
 *
 * @param url - The Scribd document URL.
 * @returns The parsed extraction result.
 * @throws Error if the document cannot be fetched or parsed.
 */
export async function extractDocument(
  url: string
): Promise<ScribdExtractionResult> {
  const documentId = extractDocumentId(url);
  if (!documentId) {
    throw new Error(
      "URL Scribd tidak valid. Pastikan URL memiliki format: scribd.com/document/ID/judul"
    );
  }

  // Fetch the document HTML (timeout < Vercel's 10s limit)
  const response = await axios.get(url, {
    headers: BROWSER_HEADERS,
    timeout: 8000,
    maxRedirects: 5,
  });

  const html = response.data as string;
  const $ = cheerio.load(html);

  // Parse document metadata
  const meta = parseDocumentMeta($, html, documentId);

  // Extract pages using the primary JSONP strategy
  let pages = extractPagesFromJsonpUrls(html);

  // Fallback: try extracting from addPage calls if JSONP URL parsing fails
  if (pages.length === 0) {
    pages = extractPagesFromAddPageCalls(html);
  }

  // Fallback: try DOM-based extraction
  if (pages.length === 0) {
    pages = extractPagesFromDom($);
  }

  // Fallback: text-only extraction
  if (pages.length === 0) {
    pages = extractTextContent($);
  }

  if (pages.length === 0) {
    throw new Error(
      "Tidak dapat mengekstrak konten dari dokumen ini. " +
        "Dokumen mungkin memiliki proteksi tambahan atau format yang tidak didukung."
    );
  }

  // Update meta page count with actual extracted count
  meta.pageCount = pages.length;

  return { meta, pages };
}

/* ============================================================
 * METADATA EXTRACTION
 * ============================================================ */

/**
 * Parses document metadata from the HTML page.
 * Uses multiple sources: meta tags, JSON-LD, inline scripts.
 */
function parseDocumentMeta(
  $: cheerio.CheerioAPI,
  html: string,
  documentId: string
): ScribdDocumentMeta {
  // Title: try OG tag → <title> → fallback
  const title =
    $('meta[property="og:title"]').attr("content") ||
    $("title")
      .text()
      .replace(/\s*\|\s*PDF\s*/i, "")
      .replace(/\s*\|\s*Scribd\s*/i, "")
      .trim() ||
    `Scribd Document ${documentId}`;

  // Author: try meta tag → DOM selectors
  const author =
    $('meta[name="author"]').attr("content") ||
    $('a[class*="author"]').first().text().trim() ||
    $('span[class*="author"]').first().text().trim() ||
    "Unknown Author";

  // Page count: try page_count in HTML → count addPage calls → JSON-LD
  let pageCount = 0;

  // Strategy 1: Look for page_count in inline JavaScript
  const pageCountMatch = html.match(/page_count['"\s:]+(\d+)/);
  if (pageCountMatch) {
    pageCount = parseInt(pageCountMatch[1], 10);
  }

  // Strategy 2: Count addPage calls
  if (pageCount === 0) {
    const addPageMatches = html.match(/addPage\s*\(/g);
    if (addPageMatches) {
      pageCount = addPageMatches.length;
    }
  }

  // Strategy 3: JSON-LD structured data
  if (pageCount === 0) {
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const jsonLd = JSON.parse($(el).text());
        if (jsonLd.numberOfPages) {
          pageCount = parseInt(jsonLd.numberOfPages, 10);
        }
      } catch {
        // Skip invalid JSON-LD
      }
    });
  }

  return {
    title,
    author,
    pageCount: pageCount || 1,
    documentType: "image",
  };
}

/* ============================================================
 * PAGE EXTRACTION STRATEGIES
 * ============================================================ */

/**
 * PRIMARY STRATEGY: Extract image URLs from JSONP page references.
 *
 * Scribd embeds JSONP URLs in the format:
 *   https://html.scribdassets.com/{docHash}/pages/{pageNum}-{pageHash}.jsonp
 *
 * The corresponding image URL is:
 *   https://html.scribdassets.com/{docHash}/images/{pageNum}-{pageHash}.jpg
 *
 * This is the most reliable and fastest extraction method.
 */
function extractPagesFromJsonpUrls(html: string): ScribdPage[] {
  const pages: ScribdPage[] = [];

  // Match all JSONP page URLs
  const jsonpPattern =
    /https?:\/\/html\.scribdassets\.com\/([a-zA-Z0-9]+)\/pages\/(\d+)-([a-f0-9]+)\.jsonp/g;

  const matches = [...html.matchAll(jsonpPattern)];

  // Deduplicate by page number
  const seenPages = new Set<number>();

  for (const match of matches) {
    const docHash = match[1];
    const pageNum = parseInt(match[2], 10);
    const pageHash = match[3];

    if (seenPages.has(pageNum)) continue;
    seenPages.add(pageNum);

    // Convert JSONP URL to direct image URL
    const imageUrl = `https://html.scribdassets.com/${docHash}/images/${pageNum}-${pageHash}.jpg`;

    pages.push({
      pageNumber: pageNum,
      imageUrl,
    });
  }

  // Sort by page number
  pages.sort((a, b) => a.pageNumber - b.pageNumber);

  return pages;
}

/**
 * SECONDARY STRATEGY: Parse docManager.addPage() calls for page data.
 *
 * Example addPage call:
 * ```
 * docManager.addPage({
 *   pageNum: 1,
 *   origWidth: 900,
 *   origHeight: 1337,
 *   contentUrl: "https://.../.jsonp"
 * });
 * ```
 */
function extractPagesFromAddPageCalls(html: string): ScribdPage[] {
  const pages: ScribdPage[] = [];

  // Match addPage calls and extract key parameters
  const addPagePattern =
    /addPage\(\{\s*pageNum:\s*(\d+)\s*,[\s\S]*?origWidth:\s*(\d+)\s*,[\s\S]*?origHeight:\s*(\d+)[\s\S]*?\}\)/g;

  const matches = [...html.matchAll(addPagePattern)];

  for (const match of matches) {
    const pageNum = parseInt(match[1], 10);
    const origWidth = parseInt(match[2], 10);
    const origHeight = parseInt(match[3], 10);

    // Try to find the corresponding JSONP/image URL nearby
    // Look for the contentUrl in the same addPage block
    const blockText = match[0];
    const urlMatch = blockText.match(
      /https?:\/\/html\.scribdassets\.com\/([a-zA-Z0-9]+)\/pages\/(\d+)-([a-f0-9]+)\.jsonp/
    );

    let imageUrl: string | undefined;
    if (urlMatch) {
      const [, docHash, , pageHash] = urlMatch;
      imageUrl = `https://html.scribdassets.com/${docHash}/images/${pageNum}-${pageHash}.jpg`;
    }

    pages.push({
      pageNumber: pageNum,
      imageUrl,
      origWidth,
      origHeight,
    });
  }

  return pages;
}

/**
 * TERTIARY STRATEGY: Extract page images from visible DOM elements.
 * Used when JavaScript-based extraction fails.
 */
function extractPagesFromDom($: cheerio.CheerioAPI): ScribdPage[] {
  const pages: ScribdPage[] = [];
  const foundUrls = new Set<string>();

  // Various selectors Scribd may use for page images
  const selectors = [
    'img[class*="absimg"]',
    'img[orig]',
    'img[class*="page"]',
    'img[data-src*="scribd"]',
    'div[class*="page"] img',
    'img[src*="html.scribd"]',
    'img[src*="scribdassets"]',
  ];

  for (const selector of selectors) {
    $(selector).each((_, el) => {
      const src =
        $(el).attr("orig") ||
        $(el).attr("data-src") ||
        $(el).attr("src") ||
        $(el).attr("data-original");
      if (src && src.startsWith("http")) {
        foundUrls.add(src);
      }
    });
  }

  Array.from(foundUrls).forEach((url, index) => {
    pages.push({
      pageNumber: index + 1,
      imageUrl: url,
    });
  });

  return pages;
}

/**
 * FALLBACK STRATEGY: Extract raw text content from the document.
 * Used when no image sources are available.
 */
function extractTextContent($: cheerio.CheerioAPI): ScribdPage[] {
  const pages: ScribdPage[] = [];

  const textSelectors = [
    'div[class*="text_layer"]',
    'div[class*="page_text"]',
    'div[class*="reader_column"]',
    'div[class*="text-layer"]',
    "article",
    'div[class*="doc_page"]',
  ];

  for (const selector of textSelectors) {
    const elements = $(selector);
    if (elements.length > 0) {
      elements.each((index, el) => {
        const text = $(el).text().trim();
        if (text.length > 20) {
          pages.push({
            pageNumber: index + 1,
            textContent: text,
          });
        }
      });
      if (pages.length > 0) break;
    }
  }

  return pages;
}
