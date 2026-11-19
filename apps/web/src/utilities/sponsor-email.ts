import { SITE } from "../content/site";
import { formatArs } from "./format-ars";

export const OFFER_INCREMENT = 100;

export const minimumOffer = (priceToBeat: number): number =>
  Math.ceil(priceToBeat / OFFER_INCREMENT) * OFFER_INCREMENT;

export const sponsorEmailHref = (placementName: string, amount: number): string => {
  const subject = `Oferta ${placementName} ${formatArs(amount)}`;
  const body = [
    `Hola, quiero pagar ${formatArs(amount)} por el ${placementName}.`,
    "",
    "Marca:",
    "Sitio:",
    "Logo: adjunto",
  ].join("\n");
  return `mailto:${SITE.sponsorsEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};
