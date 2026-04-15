/**
 * Client-Side Document Generators
 *
 * Generates PDF and DOCX files entirely in the browser.
 * This offloads heavy processing from Vercel's serverless functions,
 * avoiding the 10-second execution limit.
 *
 * @module lib/documentGenerators
 */

import { PDFDocument } from "pdf-lib";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ImageRun,
  PageBreak,
} from "docx";
import { saveAs } from "file-saver";

import type { ScribdPage, ScribdDocumentMeta } from "./parserUtils";

/* ============================================================
 * IMAGE FETCHER (via proxy to avoid CORS)
 * ============================================================ */

/**
 * Fetches an image through the local API proxy.
 * This is necessary because Scribd's CDN blocks cross-origin requests.
 *
 * @param imageUrl - The original image URL.
 * @returns `ArrayBuffer` of the fetched image data.
 */
async function fetchImageViaProxy(imageUrl: string): Promise<ArrayBuffer> {
  const proxyUrl = `/api/proxy?url=${encodeURIComponent(imageUrl)}`;
  const response = await fetch(proxyUrl);

  if (!response.ok) {
    throw new Error(`Gagal mengambil gambar: ${response.statusText}`);
  }

  return response.arrayBuffer();
}

/**
 * Determines image type from URL or content headers.
 */
function getImageType(url: string): "jpg" | "png" {
  if (url.includes(".png")) return "png";
  return "jpg";
}

/* ============================================================
 * PDF GENERATOR
 * ============================================================ */

/**
 * Generates a PDF document from extracted Scribd pages.
 *
 * For image-based documents: Each image becomes a full page in the PDF.
 * For text-based documents: Text is laid out on pages with basic formatting.
 *
 * @param meta - Document metadata (title, author, etc.)
 * @param pages - Array of extracted pages.
 * @param onProgress - Callback reporting progress (0-100).
 * @returns A Blob containing the generated PDF.
 */
export async function generatePdf(
  meta: ScribdDocumentMeta,
  pages: ScribdPage[],
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();

  pdfDoc.setTitle(meta.title);
  pdfDoc.setAuthor(meta.author);
  pdfDoc.setCreator("Scribd Downloader");

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];

    if (page.imageUrl) {
      // Image-based page
      try {
        const imageBytes = await fetchImageViaProxy(page.imageUrl);
        const imageType = getImageType(page.imageUrl);

        let image;
        if (imageType === "png") {
          image = await pdfDoc.embedPng(imageBytes);
        } else {
          image = await pdfDoc.embedJpg(imageBytes);
        }

        // Create page with image dimensions (or A4 if dimensions are extreme)
        const maxWidth = 612; // 8.5 inches * 72 DPI
        const maxHeight = 792; // 11 inches * 72 DPI

        let width = image.width;
        let height = image.height;

        // Scale to fit within A4 bounds
        if (width > maxWidth || height > maxHeight) {
          const scaleW = maxWidth / width;
          const scaleH = maxHeight / height;
          const scale = Math.min(scaleW, scaleH);
          width = width * scale;
          height = height * scale;
        }

        const pdfPage = pdfDoc.addPage([width, height]);
        pdfPage.drawImage(image, {
          x: 0,
          y: 0,
          width,
          height,
        });
      } catch (error) {
        // If image fails, add a placeholder page with error text
        const pdfPage = pdfDoc.addPage([612, 792]);
        pdfPage.drawText(`Halaman ${page.pageNumber} - Gagal memuat gambar`, {
          x: 50,
          y: 700,
          size: 14,
        });
        console.warn(
          `Failed to load image for page ${page.pageNumber}:`,
          error
        );
      }
    } else if (page.textContent) {
      // Text-based page
      const pdfPage = pdfDoc.addPage([612, 792]);

      // Simple text layout - split long text into lines
      const lines = wrapText(page.textContent, 80);
      let yPos = 750;

      for (const line of lines) {
        if (yPos < 50) break; // Stop if we run out of page space
        pdfPage.drawText(line, {
          x: 50,
          y: yPos,
          size: 11,
        });
        yPos -= 16;
      }
    }

    // Report progress
    if (onProgress) {
      onProgress(Math.round(((i + 1) / pages.length) * 100));
    }
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes as any], { type: "application/pdf" });
}

/* ============================================================
 * DOCX GENERATOR
 * ============================================================ */

/**
 * Generates a DOCX document from extracted Scribd pages.
 *
 * For text-based documents: Creates a properly formatted Word document.
 * For image-based documents: Embeds images into the Word document.
 *
 * @param meta - Document metadata.
 * @param pages - Array of extracted pages.
 * @param onProgress - Callback reporting progress (0-100).
 * @returns A Blob containing the generated DOCX.
 */
export async function generateDocx(
  meta: ScribdDocumentMeta,
  pages: ScribdPage[],
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const sections: {
    children: (Paragraph)[];
  }[] = [];

  const children: Paragraph[] = [];

  // Title
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: meta.title,
          bold: true,
          size: 32,
          font: "Arial",
        }),
      ],
      spacing: { after: 400 },
    })
  );

  // Author
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `oleh ${meta.author}`,
          italics: true,
          size: 22,
          font: "Arial",
          color: "666666",
        }),
      ],
      spacing: { after: 600 },
    })
  );

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];

    if (page.textContent) {
      // Split text into paragraphs
      const paragraphs = page.textContent.split("\n").filter((p) => p.trim());

      for (const text of paragraphs) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: text.trim(),
                size: 22,
                font: "Arial",
              }),
            ],
            spacing: { after: 200 },
          })
        );
      }

      // Add page break between pages (except the last one)
      if (i < pages.length - 1) {
        children.push(
          new Paragraph({
            children: [new PageBreak()],
          })
        );
      }
    } else if (page.imageUrl) {
      // Embed image into DOCX
      try {
        const imageBytes = await fetchImageViaProxy(page.imageUrl);

        children.push(
          new Paragraph({
            children: [
              new ImageRun({
                data: imageBytes,
                transformation: {
                  width: 600,
                  height: 800,
                },
                type: "jpg",
              }),
            ],
          })
        );

        // Page break between images
        if (i < pages.length - 1) {
          children.push(
            new Paragraph({
              children: [new PageBreak()],
            })
          );
        }
      } catch (error) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `[Halaman ${page.pageNumber} - Gagal memuat gambar]`,
                italics: true,
                color: "999999",
              }),
            ],
          })
        );
        console.warn(
          `Failed to embed image for page ${page.pageNumber}:`,
          error
        );
      }
    }

    if (onProgress) {
      onProgress(Math.round(((i + 1) / pages.length) * 100));
    }
  }

  sections.push({ children });

  const doc = new Document({
    creator: "Scribd Downloader",
    title: meta.title,
    description: `Diunduh dari Scribd - ${meta.title}`,
    sections,
  });

  return await Packer.toBlob(doc);
}

/* ============================================================
 * TXT EXTRACTOR
 * ============================================================ */

/**
 * Generates a plain text file from extracted pages.
 * Simplest export option, very lightweight.
 *
 * @param meta - Document metadata.
 * @param pages - Array of extracted pages.
 * @returns A Blob containing the extracted text.
 */
export function generateTxt(
  meta: ScribdDocumentMeta,
  pages: ScribdPage[]
): Blob {
  let text = `${meta.title}\noleh ${meta.author}\n${"=".repeat(60)}\n\n`;

  for (const page of pages) {
    if (page.textContent) {
      text += page.textContent + "\n\n";
      text += `--- Halaman ${page.pageNumber} ---\n\n`;
    } else {
      text += `[Halaman ${page.pageNumber} - Konten berbasis gambar, tidak tersedia dalam format teks]\n\n`;
    }
  }

  return new Blob([text], { type: "text/plain;charset=utf-8" });
}

/* ============================================================
 * DOWNLOAD TRIGGER
 * ============================================================ */

/**
 * Triggers a browser download for the generated document blob.
 *
 * @param blob - The file blob to download.
 * @param filename - The desired filename.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  saveAs(blob, filename);
}

/* ============================================================
 * UTILITY FUNCTIONS
 * ============================================================ */

/**
 * Wraps a long text string into lines of a specified max character width.
 * Used for basic text layout in PDF generation.
 */
function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    if ((currentLine + " " + word).trim().length > maxChars) {
      if (currentLine) lines.push(currentLine.trim());
      currentLine = word;
    } else {
      currentLine = currentLine ? currentLine + " " + word : word;
    }
  }

  if (currentLine.trim()) {
    lines.push(currentLine.trim());
  }

  return lines;
}
