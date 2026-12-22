import type { Language, PaymentMethod } from "@/lib/data/types";
import { formatINR } from "@/lib/utils/format";

export interface WhatsAppLineItem {
  productName: string;
  packSize: string;
  quantity: number;
  lineTotalPaise: number;
}

export interface WhatsAppOrderMessageInput {
  brandName: string;
  language: Language;
  orderNumber?: string;
  items: WhatsAppLineItem[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  villageOrTown: string;
  taluka?: string;
  district?: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
  customerNotes?: string;
}

const PAYMENT_LABELS: Record<Language, Record<PaymentMethod, string>> = {
  en: {
    cod: "Cash on Delivery",
    upi_verified: "Verified Business UPI",
    pickup: "Payment on Pickup",
    razorpay: "Online Payment (Razorpay)",
    pending: "To Be Decided",
  },
  mr: {
    cod: "कॅश ऑन डिलिव्हरी (COD)",
    upi_verified: "व्यवसाय UPI",
    pickup: "केंद्रावर पिकअप पेमेंट",
    razorpay: "ऑनलाइन पेमेंट (Razorpay)",
    pending: "ठरवायचे बाकी",
  },
  hi: {
    cod: "कैश ऑन डिलीवरी (COD)",
    upi_verified: "व्यवसाय UPI",
    pickup: "पिकअप पर भुगतान",
    razorpay: "ऑनलाइन भुगतान (Razorpay)",
    pending: "तय करना बाकी",
  },
};

export function buildWhatsAppOrderMessage(input: WhatsAppOrderMessageInput): string {
  const payLabel = PAYMENT_LABELS[input.language][input.paymentMethod];
  const locationParts = [input.villageOrTown, input.taluka, input.district]
    .filter(Boolean)
    .join(", ");

  const singleItem = input.items.length === 1 ? input.items[0] : null;
  const multiLines = input.items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.productName} (${item.packSize}) x ${item.quantity} = ${formatINR(
          item.lineTotalPaise
        )}`
    )
    .join("\n");

  if (input.language === "mr") {
    const productBlock = singleItem
      ? `उत्पादन: ${singleItem.productName}\nपॅक आकार: ${singleItem.packSize}\nनग: ${singleItem.quantity}`
      : `उत्पादने:\n${multiLines}`;

    return [
      `नमस्कार ${input.brandName},`,
      "",
      "मला खालील ऑर्डरबद्दल चौकशी करायची आहे.",
      input.orderNumber ? `संदर्भ क्रमांक: ${input.orderNumber}` : "",
      input.customerName ? `ग्राहकाचे नाव: ${input.customerName}` : "",
      input.customerPhone ? `मोबाईल: ${input.customerPhone}` : "",
      "",
      productBlock,
      `उप-एकूण (Subtotal): ${formatINR(input.subtotalPaise)}`,
      `डिलिव्हरी शुल्क: ${formatINR(input.deliveryFeePaise)}`,
      `एकूण रक्कम: ${formatINR(input.totalPaise)}`,
      `गाव / शहर: ${locationParts}`,
      `पिनकोड: ${input.pincode}`,
      `पेमेंट पसंती: ${payLabel}`,
      input.customerNotes ? `टीप: ${input.customerNotes}` : "",
      "",
      "कृपया उपलब्धता आणि डिलिव्हरीची खात्री करा.",
    ]
      .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
      .join("\n")
      .trim();
  }

  if (input.language === "hi") {
    const productBlock = singleItem
      ? `उत्पाद: ${singleItem.productName}\nपैक साइज: ${singleItem.packSize}\nमात्रा: ${singleItem.quantity}`
      : `उत्पाद:\n${multiLines}`;

    return [
      `नमस्ते ${input.brandName},`,
      "",
      "मैं निम्नलिखित ऑर्डर के बारे में पूछताछ करना चाहता/चाहती हूँ।",
      input.orderNumber ? `संदर्भ संख्या: ${input.orderNumber}` : "",
      input.customerName ? `नाम: ${input.customerName}` : "",
      input.customerPhone ? `मोबाइल: ${input.customerPhone}` : "",
      "",
      productBlock,
      `उप-योग (Subtotal): ${formatINR(input.subtotalPaise)}`,
      `डिलीवरी शुल्क: ${formatINR(input.deliveryFeePaise)}`,
      `कुल राशि: ${formatINR(input.totalPaise)}`,
      `गाँव / कस्बा: ${locationParts}`,
      `पिन कोड: ${input.pincode}`,
      `भुगतान का तरीका: ${payLabel}`,
      input.customerNotes ? `टिप्पणी: ${input.customerNotes}` : "",
      "",
      "कृपया उपलब्धता और डिलीवरी की पुष्टि करें।",
    ]
      .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
      .join("\n")
      .trim();
  }

  const productBlock = singleItem
    ? `Product: ${singleItem.productName}\nPack Size: ${singleItem.packSize}\nQuantity: ${singleItem.quantity}`
    : `Products:\n${multiLines}`;

  return [
    `Hello ${input.brandName},`,
    "",
    "I would like to enquire about the following order.",
    input.orderNumber ? `Reference: ${input.orderNumber}` : "",
    input.customerName ? `Customer: ${input.customerName}` : "",
    input.customerPhone ? `Phone: ${input.customerPhone}` : "",
    "",
    productBlock,
    `Subtotal: ${formatINR(input.subtotalPaise)}`,
    `Delivery Charge: ${formatINR(input.deliveryFeePaise)}`,
    `Total: ${formatINR(input.totalPaise)}`,
    `Village / Town: ${locationParts}`,
    `PIN Code: ${input.pincode}`,
    `Preferred Payment Method: ${payLabel}`,
    input.customerNotes ? `Notes: ${input.customerNotes}` : "",
    "",
    "Please confirm availability and delivery.",
  ]
    .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
    .join("\n")
    .trim();
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string | null {
  const cleaned = phoneDigits.replace(/\D/g, "");
  if (cleaned.length < 10) return null;
  const international = cleaned.length === 10 ? `91${cleaned}` : cleaned;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}
