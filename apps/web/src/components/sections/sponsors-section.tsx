import { SITE } from "../../content/site";
import { SPONSORS } from "../../content/sponsors";
import { Section, type SectionHeadingProps } from "../layout/section";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { IconBadge } from "../ui/icon";
import { SponsorPlacementRow } from "./sponsor-row";

export const SponsorsSection = ({ heading }: SectionHeadingProps) => (
  <Section heading={heading} id="sponsors" title={SPONSORS.title} lead={SPONSORS.lead}>
    <div className="flex flex-col gap-14">
      <div className="flex flex-col items-start gap-6">
        <Badge tone="amber">{SPONSORS.label}</Badge>
        <h2 className="text-2xl">{SPONSORS.rulesTitle}</h2>
        <ol className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SPONSORS.rules.map((rule) => (
            <li key={rule.title}>
              <Card className="flex h-full flex-col gap-3">
                <IconBadge name={rule.icon} tone="amber" />
                <h3 className="text-lg">{rule.title}</h3>
                <p className="text-sm text-muted">{rule.body}</p>
              </Card>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-col items-start gap-6 border-t border-line/60 pt-12">
        <div>
          <h2 className="text-2xl">{SPONSORS.boardTitle}</h2>
          <p className="mt-3 max-w-[52ch] text-sm text-muted">{SPONSORS.boardLead}</p>
        </div>
        <ul className="grid w-full gap-3">
          {SPONSORS.board.map((placement) => (
            <li key={placement.name}>
              <SponsorPlacementRow placement={placement} />
            </li>
          ))}
        </ul>
        <p className="max-w-[52ch] text-sm text-muted">{SPONSORS.note}</p>
        <Button href={`mailto:${SITE.sponsorsEmail}`} variant="sponsor">
          {SPONSORS.cta}: {SITE.sponsorsEmail}
        </Button>
      </div>
    </div>
  </Section>
);
