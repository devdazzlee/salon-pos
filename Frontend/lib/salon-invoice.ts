import { format, parseISO } from "date-fns";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  appointmentServicesSubtotal,
  type AppointmentWithServices,
} from "./appointment-display";
import { BOOKING_SOURCES } from "./salon-api";

export type SalonDocumentKind = "booking" | "sale";

export type SalonInvoiceAppointment = AppointmentWithServices & {
  id?: string;
  document_kind?: SalonDocumentKind;
  appointment_date: string;
  start_time?: string;
  end_time?: string;
  duration_minutes?: number;
  customer?: {
    name?: string;
    phone_number?: string;
    mobile_number?: string;
  };
  employee?: { name?: string };
  booking_source?: string;
  notes?: string;
  subtotal?: number;
  discount_amount?: number;
  tip_amount?: number;
  total_paid?: number;
  payment_method?: string;
};

export type SalonSaleBatchResult = {
  sale_group_id: string;
  items: Array<{
    id?: string;
    service?: { id?: string; name?: string; price?: unknown };
    amount?: unknown;
    service_id?: string;
  }>;
  subtotal: number;
  tip_amount: number;
  total_paid: number;
  customer?: SalonInvoiceAppointment["customer"];
  employee?: { id?: string; name?: string };
  payment_method: string;
  sale_date: string;
};

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Cash",
  CARD: "Card",
  SPLIT: "Split",
};

export function paymentMethodLabel(method?: string) {
  if (!method) return "Cash";
  return PAYMENT_LABELS[method] ?? method;
}

/** Map multi-service sale API response to receipt modal + PDF shape. */
export function receiptFromSaleBatch(
  result: SalonSaleBatchResult,
  notes?: string
): { appointment: SalonInvoiceAppointment; payment: SalonInvoicePayment } {
  const saleDate =
    typeof result.sale_date === "string"
      ? result.sale_date
      : new Date(result.sale_date).toISOString();

  return {
    appointment: {
      id: result.sale_group_id,
      document_kind: "sale",
      appointment_date: saleDate,
      appointment_services: (result.items ?? []).map((item, i) => ({
        sort_order: i,
        service_id: item.service_id ?? item.service?.id,
        service: item.service,
        price: Number(item.amount ?? item.service?.price ?? 0),
      })),
      customer: result.customer,
      employee: result.employee,
      payment_method: result.payment_method,
      notes,
    },
    payment: {
      subtotal: Number(result.subtotal),
      discount: 0,
      tip: Number(result.tip_amount ?? 0),
      total: Number(result.total_paid),
      method: paymentMethodLabel(result.payment_method),
    },
  };
}

export type SalonInvoicePayment = {
  subtotal: number;
  discount: number;
  tip: number;
  total: number;
  method: string;
};

const BRAND = "Ace Studios Salon";
const INK: [number, number, number] = [15, 23, 42];
const ACCENT: [number, number, number] = [51, 65, 85];
const SLATE: [number, number, number] = [51, 65, 85];
const MUTED: [number, number, number] = [100, 116, 139];
const TABLE_HEAD: [number, number, number] = [241, 245, 249];

function bookingSourceLabel(source?: string) {
  return BOOKING_SOURCES.find((b) => b.value === source)?.label ?? source ?? "Walk-In";
}

function clientPhone(appt: SalonInvoiceAppointment) {
  return appt.customer?.phone_number || appt.customer?.mobile_number || "";
}

function serviceLines(appt: SalonInvoiceAppointment) {
  const lines = appt.appointment_services;
  if (lines?.length) {
    return lines.map((l) => ({
      name: l.service?.name ?? "Service",
      duration: l.duration_minutes,
      price: Number(l.price ?? l.service?.price ?? 0),
    }));
  }
  if (appt.service?.name) {
    return [
      {
        name: appt.service.name,
        duration: appt.duration_minutes,
        price: Number(appt.service.price ?? 0),
      },
    ];
  }
  return [];
}

function pdfFileName(appt: SalonInvoiceAppointment, kind: "booking" | "receipt" | "sale") {
  const ref = appt.id ? appt.id.slice(0, 8) : "doc";
  const prefix = appt.document_kind === "sale" || kind === "sale" ? "sale" : kind;
  return `ace-studios-${prefix}-${ref}.pdf`;
}

function getAutoTableFinalY(doc: jsPDF, fallback: number) {
  const t = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable;
  return t?.finalY ?? fallback;
}

type SalonLogoAsset = { dataUrl: string; aspect: number };

function loadSalonLogoAsset(): Promise<SalonLogoAsset | null> {
  if (typeof window === "undefined") return Promise.resolve(null);

  const load = (src: string) =>
    new Promise<SalonLogoAsset | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const w = img.naturalWidth || 200;
          const h = img.naturalHeight || 200;
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve({
            dataUrl: canvas.toDataURL("image/jpeg", 0.92),
            aspect: h / w,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });

  return load("/logo.jpeg").then((asset) => asset ?? load("/logo.png"));
}

export function formatInvoiceDate(dateStr: string) {
  try {
    return format(parseISO(dateStr.slice(0, 10)), "EEEE, d MMMM yyyy");
  } catch {
    return dateStr;
  }
}

function drawLabelValue(
  doc: jsPDF,
  x: number,
  y: number,
  label: string,
  value: string,
  colW: number
) {
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...MUTED);
  doc.text(label.toUpperCase(), x, y);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...SLATE);
  const lines = doc.splitTextToSize(value, colW);
  doc.text(lines, x, y + 4.5);
  return 4.5 + lines.length * 4.2;
}

/** Premium receipt-style PDF (centered card on A4). */
export async function generateSalonBookingPdf(
  appt: SalonInvoiceAppointment,
  payment?: SalonInvoicePayment
): Promise<Blob> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const cardW = 118;
  const cardX = (pageWidth - cardW) / 2;
  const pad = 10;
  const innerX = cardX + pad;
  const innerW = cardW - pad * 2;

  const lines = serviceLines(appt);
  const subtotal = appointmentServicesSubtotal(appt);
  const ref = appt.id ? appt.id.slice(0, 8).toUpperCase() : "NEW";
  const isSale = appt.document_kind === "sale";
  const isReceipt = Boolean(payment) || isSale;
  const logo = await loadSalonLogoAsset();
  const issued = format(new Date(), "d MMM yyyy, h:mm a");

  const cardTop = 18;
  const cardH = 248;

  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), "F");

  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.setLineWidth(0.3);
  doc.roundedRect(cardX, cardTop, cardW, cardH, 3, 3, "FD");

  doc.setFillColor(...ACCENT);
  doc.roundedRect(cardX, cardTop, cardW, 4, 3, 3, "F");
  doc.rect(cardX, cardTop + 2, cardW, 2, "F");

  let y = cardTop + 12;

  if (logo) {
    try {
      const maxW = 32;
      const maxH = 20;
      let logoW = maxW;
      let logoH = logoW * logo.aspect;
      if (logoH > maxH) {
        logoH = maxH;
        logoW = logoH / logo.aspect;
      }
      doc.addImage(
        logo.dataUrl,
        "JPEG",
        (pageWidth - logoW) / 2,
        y,
        logoW,
        logoH
      );
      y += logoH + 7;
    } catch {
      y += 2;
    }
  }

  doc.setTextColor(...INK);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(BRAND, pageWidth / 2, y, { align: "center" });
  y += 6;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  const docSubtitle = isSale
    ? "OFFICIAL SALE RECEIPT"
    : isReceipt
      ? "OFFICIAL PAYMENT RECEIPT"
      : "APPOINTMENT CONFIRMATION";
  doc.text(docSubtitle, pageWidth / 2, y, { align: "center" });
  y += 8;

  doc.setDrawColor(237, 233, 254);
  doc.setLineWidth(0.4);
  doc.line(innerX, y, innerX + innerW, y);
  y += 6;

  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(`Ref #${ref}`, innerX, y);
  doc.text(issued, innerX + innerW, y, { align: "right" });
  y += 10;

  const colW = innerW / 2 - 4;

  const row1H = Math.max(
    drawLabelValue(doc, innerX, y, "Client", appt.customer?.name ?? "Guest", colW),
    drawLabelValue(doc, innerX + innerW / 2 + 2, y, "Phone", clientPhone(appt) || "-", colW)
  );
  y += row1H + 6;

  if (isSale) {
    const row2H = Math.max(
      drawLabelValue(doc, innerX, y, "Sale date", formatInvoiceDate(appt.appointment_date), colW),
      drawLabelValue(
        doc,
        innerX + innerW / 2 + 2,
        y,
        "Payment",
        paymentMethodLabel(appt.payment_method ?? payment?.method),
        colW
      )
    );
    y += row2H + 6;
    const row3H = drawLabelValue(
      doc,
      innerX,
      y,
      "Staff",
      appt.employee?.name ?? "Not specified",
      innerW
    );
    y += row3H + 8;
  } else {
    const timeLabel = appt.end_time
      ? `${appt.start_time} to ${appt.end_time}`
      : appt.start_time ?? "-";
    const row2H = Math.max(
      drawLabelValue(doc, innerX, y, "Date", formatInvoiceDate(appt.appointment_date), colW),
      drawLabelValue(doc, innerX + innerW / 2 + 2, y, "Time", timeLabel, colW)
    );
    y += row2H + 6;
    const row3H = Math.max(
      drawLabelValue(doc, innerX, y, "Stylist", appt.employee?.name ?? "TBA", colW),
      drawLabelValue(
        doc,
        innerX + innerW / 2 + 2,
        y,
        "Source",
        bookingSourceLabel(appt.booking_source),
        colW
      )
    );
    y += row3H + 8;
  }

  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK);
  doc.text("SERVICES", innerX, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: innerX, right: pageWidth - innerX - innerW },
    tableWidth: innerW,
    head: [["Service", isSale ? "Qty" : "Duration", "Amount"]],
    body: lines.map((l) => [
      l.name,
      isSale ? "1" : l.duration ? `${l.duration} min` : "-",
      `Rs ${l.price.toLocaleString()}`,
    ]),
    theme: "plain",
    styles: {
      fontSize: 9,
      cellPadding: { top: 3, bottom: 3, left: 2, right: 2 },
      textColor: SLATE,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: TABLE_HEAD,
      textColor: INK,
      fontStyle: "bold",
      fontSize: 8,
    },
    alternateRowStyles: { fillColor: [255, 255, 255] },
    columnStyles: {
      0: { cellWidth: innerW * 0.48 },
      1: { cellWidth: innerW * 0.22, halign: "center" },
      2: { cellWidth: innerW * 0.3, halign: "right", fontStyle: "bold" },
    },
  });

  y = getAutoTableFinalY(doc, y) + 6;

  const totalBoxH = payment ? 32 : 22;
  doc.setFillColor(...TABLE_HEAD);
  doc.roundedRect(innerX, y, innerW, totalBoxH, 2, 2, "F");

  if (payment) {
    let ty = y + 6;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...SLATE);
    doc.text("Subtotal", innerX + 4, ty);
    doc.text(`Rs ${payment.subtotal.toLocaleString()}`, innerX + innerW - 4, ty, {
      align: "right",
    });
    ty += 5;
    if (payment.discount > 0) {
      doc.text("Discount", innerX + 4, ty);
      doc.text(`- Rs ${payment.discount.toLocaleString()}`, innerX + innerW - 4, ty, {
        align: "right",
      });
      ty += 5;
    }
    if (payment.tip > 0) {
      doc.text("Tip", innerX + 4, ty);
      doc.text(`Rs ${payment.tip.toLocaleString()}`, innerX + innerW - 4, ty, {
        align: "right",
      });
      ty += 5;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text(`PAID (${payment.method})`, innerX + 4, ty + 2);
    doc.text(`Rs ${payment.total.toLocaleString()}`, innerX + innerW - 4, ty + 2, {
      align: "right",
    });
  } else {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text("Estimated total", innerX + 4, y + 8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...INK);
    doc.text(`Rs ${subtotal.toLocaleString()}`, innerX + innerW - 4, y + 10, {
      align: "right",
    });
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(...MUTED);
    doc.text("Pay at checkout", innerX + 4, y + 16);
  }

  y += totalBoxH + 6;

  if (appt.notes) {
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text("Notes", innerX, y);
    y += 4;
    doc.setTextColor(...SLATE);
    doc.setFontSize(8.5);
    const noteLines = doc.splitTextToSize(appt.notes, innerW);
    doc.text(noteLines, innerX, y);
    y += noteLines.length * 4 + 4;
  }

  y += 4;
  doc.setDrawColor(237, 233, 254);
  doc.line(innerX, y, innerX + innerW, y);
  y += 6;

  doc.setFontSize(8);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(...MUTED);
  doc.text("Thank you for choosing Ace Studios Salon.", pageWidth / 2, y, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text("This document is computer-generated.", pageWidth / 2, y + 4, { align: "center" });

  return doc.output("blob");
}

function triggerPdfDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function whatsAppUrl(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits
    ? digits.startsWith("92")
      ? digits
      : `92${digits.replace(/^0/, "")}`
    : "";
  const encoded = encodeURIComponent(text);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export async function shareBookingViaWhatsApp(
  appt: SalonInvoiceAppointment,
  payment?: SalonInvoicePayment
): Promise<"shared" | "downloaded"> {
  const blob = await generateSalonBookingPdf(appt, payment);
  const filename = pdfFileName(
    appt,
    appt.document_kind === "sale" ? "sale" : payment ? "receipt" : "booking"
  );
  const file = new File([blob], filename, { type: "application/pdf" });
  const client = appt.customer?.name ?? "you";
  const caption =
    appt.document_kind === "sale"
      ? `Ace Studios Salon - Sale receipt for ${client}. Ref #${appt.id?.slice(0, 8).toUpperCase() ?? ""}`
      : payment
        ? `Ace Studios Salon - Payment receipt for ${client}. Ref #${appt.id?.slice(0, 8).toUpperCase() ?? ""}`
        : `Ace Studios Salon - Appointment confirmation for ${client}. Ref #${appt.id?.slice(0, 8).toUpperCase() ?? ""}`;

  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      const payload: ShareData = { title: BRAND, text: caption, files: [file] };
      if (!navigator.canShare || navigator.canShare(payload)) {
        await navigator.share(payload);
        return "shared";
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw err;
      }
    }
  }

  triggerPdfDownload(blob, filename);
  const attachHint =
    "Your receipt PDF has been downloaded. Please attach it in WhatsApp before sending.";
  window.open(whatsappUrl(clientPhone(appt), attachHint), "_blank", "noopener,noreferrer");
  return "downloaded";
}

export async function downloadBookingInvoice(
  appt: SalonInvoiceAppointment,
  payment?: SalonInvoicePayment
) {
  const blob = await generateSalonBookingPdf(appt, payment);
  triggerPdfDownload(
    blob,
    pdfFileName(appt, appt.document_kind === "sale" ? "sale" : payment ? "receipt" : "booking")
  );
}

export async function printBookingInvoice(
  appt: SalonInvoiceAppointment,
  payment?: SalonInvoicePayment
) {
  const blob = await generateSalonBookingPdf(appt, payment);
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank");
  if (!w) {
    triggerPdfDownload(
    blob,
    pdfFileName(appt, appt.document_kind === "sale" ? "sale" : payment ? "receipt" : "booking")
  );
    return;
  }
  w.addEventListener("load", () => {
    w.focus();
    w.print();
  });
}
