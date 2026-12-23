import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";

/* ==========================================
   FIND CUSTOMER NAME
========================================== */

function findCustomerName(element) {
  const paragraphs = Array.from(
    element.querySelectorAll("p")
  );

  const buyerLabel = paragraphs.find(
    (paragraph) =>
      paragraph.textContent.trim() ===
      "Buyer (Bill To)"
  );

  if (!buyerLabel) {
    return null;
  }

  return (
    buyerLabel.parentElement.querySelector(
      ".font-bold"
    ) || buyerLabel.nextElementSibling
  );
}

/* ==========================================
   FIND GRAND TOTAL AMOUNT
========================================== */

function findTotalAmount(element) {
  const rows = Array.from(
    element.querySelectorAll("tr")
  );

  const totalRow = rows.find((row) => {
    const firstCell = row.querySelector("td");

    if (!firstCell) {
      return false;
    }

    const text = firstCell.textContent
      .trim()
      .toLowerCase();

    return (
      text === "total" ||
      text === "grand total"
    );
  });

  if (!totalRow) {
    return null;
  }

  return totalRow.lastElementChild;
}

/* ==========================================
   HIGHLIGHT ELEMENT ON ANIMATION CANVAS
========================================== */

function highlightElement({
  context,
  target,
  root,
  canvas,
  backgroundColor,
  borderColor,
  padding = 4,
}) {
  if (!target) return;

  const rootRect = root.getBoundingClientRect();

  const targetRect =
    target.getBoundingClientRect();

  if (!rootRect.width || !rootRect.height) {
    return;
  }

  const scaleX =
    canvas.width / rootRect.width;

  const scaleY =
    canvas.height / rootRect.height;

  const x =
    (targetRect.left - rootRect.left - padding) *
    scaleX;

  const y =
    (targetRect.top - rootRect.top - padding) *
    scaleY;

  const width =
    (targetRect.width + padding * 2) *
    scaleX;

  const height =
    (targetRect.height + padding * 2) *
    scaleY;

  context.save();

  /* ==========================================
     TRANSPARENT HIGHLIGHT BACKGROUND
  ========================================== */

  context.fillStyle = backgroundColor;

  context.fillRect(
    x,
    y,
    width,
    height
  );

  /* ==========================================
     HIGHLIGHT BORDER
  ========================================== */

  context.strokeStyle = borderColor;

  context.lineWidth = 2 * scaleX;

  context.strokeRect(
    x,
    y,
    width,
    height
  );

  context.restore();
}

/* ==========================================
   CREATE HIGHLIGHTED ANIMATION IMAGE
========================================== */

function createAnimationImage(
  originalCanvas,
  element
) {
  const animationCanvas =
    document.createElement("canvas");

  animationCanvas.width =
    originalCanvas.width;

  animationCanvas.height =
    originalCanvas.height;

  const context =
    animationCanvas.getContext("2d");

  if (!context) {
    return originalCanvas.toDataURL("image/png");
  }

  /* ==========================================
     COPY ORIGINAL INVOICE
  ========================================== */

  context.drawImage(
    originalCanvas,
    0,
    0
  );

  /* ==========================================
     CUSTOMER NAME - YELLOW HIGHLIGHT
  ========================================== */

  const customerName =
    findCustomerName(element);

  highlightElement({
    context,
    target: customerName,
    root: element,
    canvas: animationCanvas,

    backgroundColor:
      "rgba(250, 204, 21, 0.35)",

    borderColor: "#eab308",

    padding: 3,
  });

  /* ==========================================
     GRAND TOTAL - BLUE HIGHLIGHT
  ========================================== */

  const totalAmount =
    findTotalAmount(element);

  highlightElement({
    context,
    target: totalAmount,
    root: element,
    canvas: animationCanvas,

    backgroundColor:
      "rgba(59, 130, 246, 0.25)",

    borderColor: "#2563eb",

    padding: 2,
  });

  /* ==========================================
     RETURN ANIMATION IMAGE
  ========================================== */

  return animationCanvas.toDataURL(
    "image/png"
  );
}

/* ==========================================
   PREPARE INVOICE PDF
========================================== */

export async function prepareInvoicePDF(
  element
) {
  if (!element) {
    throw new Error(
      "Invoice preview not found."
    );
  }

  /* ==========================================
     WAIT FOR FONTS
  ========================================== */

  await document.fonts.ready;

  /* ==========================================
     WAIT FOR COMPANY LOGO
  ========================================== */

  const images =
    element.querySelectorAll("img");

  await Promise.all(
    [...images].map((image) =>
      image.decode()
    )
  );

  /* ==========================================
     CAPTURE ORIGINAL INVOICE
  ========================================== */

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
  });

  /* ==========================================
     ORIGINAL IMAGE FOR PDF
  ========================================== */

  const originalImage =
    canvas.toDataURL("image/png");

  /* ==========================================
     HIGHLIGHTED IMAGE FOR ANIMATION ONLY
  ========================================== */

  const animationImage =
    createAnimationImage(
      canvas,
      element
    );

  /* ==========================================
     CREATE A4 PDF
  ========================================== */

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidth = 210;

  const pageHeight = 297;

  const imageHeight =
    (canvas.height * pageWidth) /
    canvas.width;

  let remainingHeight = imageHeight;

  let position = 0;

  /* ==========================================
     ADD ORIGINAL INVOICE TO PDF
  ========================================== */

  pdf.addImage(
    originalImage,
    "PNG",
    0,
    position,
    pageWidth,
    imageHeight
  );

  remainingHeight -= pageHeight;

  /* ==========================================
     MULTIPLE PAGE SUPPORT
  ========================================== */

  while (remainingHeight > 0.5) {
    position -= pageHeight;

    pdf.addPage();

    pdf.addImage(
      originalImage,
      "PNG",
      0,
      position,
      pageWidth,
      imageHeight
    );

    remainingHeight -= pageHeight;
  }

  /* ==========================================
     RETURN HIGHLIGHTED ANIMATION + CLEAN PDF
  ========================================== */

  return {
    image: animationImage,
    pdf,
  };
}