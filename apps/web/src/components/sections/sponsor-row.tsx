import { useState } from "react";
import { SPONSORS } from "../../content/sponsors";
import { formatArs } from "../../utilities/format-ars";
import { priceToBeat } from "../../utilities/price-to-beat";
import { minimumOffer, OFFER_INCREMENT, sponsorEmailHref } from "../../utilities/sponsor-email";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Icon, IconBadge } from "../ui/icon";

type Placement = (typeof SPONSORS.board)[number];

export const SponsorPlacementRow = ({ placement }: { placement: Placement }) => {
  const minimum = minimumOffer(priceToBeat(placement, SPONSORS.minimumRaise));
  const [offer, setOffer] = useState(minimum);
  const atMinimum = offer <= minimum;

  const held = placement.holder !== null;
  const holderText =
    placement.holder === null
      ? SPONSORS.holderOpen
      : `${placement.holder} ${formatArs(placement.holderPrice ?? 0)}`;

  return (
    <Card className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_auto] sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <IconBadge name={placement.icon} tone="amber" />
        <div className="min-w-0">
          <h3 className="text-lg">{placement.name}</h3>
          <p className="text-sm text-muted">{placement.detail}</p>
        </div>
      </div>
      <div>
        <p className="font-mono text-xs text-muted">Holder</p>
        <p className={held ? "text-base font-semibold" : "text-base text-muted"}>{holderText}</p>
      </div>
      <div className="flex items-center justify-between gap-3 sm:justify-end sm:gap-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setOffer((current) => Math.max(minimum, current - OFFER_INCREMENT))}
            disabled={atMinimum}
            className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-line/60 text-amber transition-colors hover:border-amber/60 disabled:cursor-default disabled:opacity-35"
            aria-label={`Subtract ${OFFER_INCREMENT} pesos from the offer for ${placement.name}`}
          >
            <Icon name="minus" />
          </button>
          <span className="min-w-[6ch] text-center text-base font-semibold text-amber">
            {formatArs(offer)}
          </span>
          <button
            type="button"
            onClick={() => setOffer((current) => current + OFFER_INCREMENT)}
            className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-line/60 text-amber transition-colors hover:border-amber/60"
            aria-label={`Add ${OFFER_INCREMENT} pesos to the offer for ${placement.name}`}
          >
            <Icon name="plus" />
          </button>
        </div>
        <Button href={sponsorEmailHref(placement.name, offer)} variant="sponsor" size="sm">
          Make an offer
        </Button>
      </div>
    </Card>
  );
};
