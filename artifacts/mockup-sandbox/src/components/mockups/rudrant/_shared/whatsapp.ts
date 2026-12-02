const whatsappNumber = (import.meta.env.VITE_RUDRANT_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

export function getWhatsAppLink(message: string) {
  if (!whatsappNumber) return null;
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}
