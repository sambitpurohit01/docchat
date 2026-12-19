// Extracts text per page from an uploaded file buffer.
// - PDF: uses pdf-parse's `pagerender` hook to capture each page's text
//   individually (by default pdf-parse only returns one big concatenated
//   string). See https://github.com/willmcpo/pdf-parse for the API.
// - DOCX: mammoth only extracts raw text with no page concept, so we
//   split it into pseudo-pages of ~3000 characters, per the build brief.

import pdfParse from "pdf-parse";
import mammoth from "mammoth";

export const PDF_MIME_TYPE = "application/pdf";
export const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const DOCX_PSEUDO_PAGE_SIZE = 3000;

async function renderPdfPage(pageData) {
  const textContent = await pageData.getTextContent();
  let lastY;
  let text = "";

  for (const item of textContent.items) {
    if (lastY === item.transform[5] || !lastY) {
      text += item.str;
    } else {
      text += "\n" + item.str;
    }
    lastY = item.transform[5];
  }

  return text;
}

export async function extractPdfPages(buffer) {
  const pages = [];

  await pdfParse(buffer, {
    pagerender: async (pageData) => {
      const text = await renderPdfPage(pageData);
      // pdf.js page objects expose a 1-based `pageNumber`; fall back to
      // array length in case that's ever missing, and sort afterwards
      // so out-of-order async resolution can't scramble page order.
      const pageNumber = pageData.pageNumber || pages.length + 1;
      pages.push({ page: pageNumber, text: text.trim() });
      return text;
    },
  });

  pages.sort((a, b) => a.page - b.page);
  return pages;
}

export async function extractDocxPages(buffer) {
  const result = await mammoth.extractRawText({ buffer });
  const fullText = result.value.trim();

  if (!fullText) return [];

  const pages = [];
  let page = 1;
  for (let i = 0; i < fullText.length; i += DOCX_PSEUDO_PAGE_SIZE, page++) {
    pages.push({
      page,
      text: fullText.slice(i, i + DOCX_PSEUDO_PAGE_SIZE).trim(),
    });
  }
  return pages;
}

// Returns an array of { page, text }. Throws for unsupported mime types
// (the upload middleware should already have rejected these, so this is
// a defensive backstop).
export async function extractPages(buffer, mimeType) {
  if (mimeType === PDF_MIME_TYPE) return extractPdfPages(buffer);
  if (mimeType === DOCX_MIME_TYPE) return extractDocxPages(buffer);
  throw new Error(`Unsupported mime type for text extraction: ${mimeType}`);
}
