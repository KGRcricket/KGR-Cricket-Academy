/**
 * Contact details shown on the public page (/welcome). Anything left empty is not shown.
 * With no phone or WhatsApp number, the main button explains how to join instead.
 */
export type Contact = {
  /** For calls, with country code, e.g. "+91 98765 43210". */
  phone: string;
  /** Only a number that is on WhatsApp, with country code. Can be the same as phone. */
  whatsapp: string;
  /** e.g. "Near City Stadium, MG Road, Vijayawada" */
  address: string;
  /** Google Maps link for the Directions button. */
  mapUrl: string;
  /** e.g. "Monday to Saturday, 6 am to 9 am and 4 pm to 7 pm" */
  timings: string;
};

export const CONTACT: Contact = {
  phone: "+91 95530 94444",
  whatsapp: "",
  address: "Tarur, Telangana 501510",
  // KGR Cricket Academy & Ground
  mapUrl: "https://www.google.com/maps?cid=13760505140249898352",
  timings: "",
};

export function whatsappLink(whatsapp: string, text: string) {
  return `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
