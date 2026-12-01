import { fetchWhere } from "../client/http-client";
import { type Identity, readIdentity } from "../storage/identity-store";
import { webUrl } from "../storage/paths";
import { floorLink } from "../utilities/floor-link";

export const NOT_IN_CLUB_MESSAGE =
  "Your agent is not in the club. Run: afteroffice join, or start a session.";

export async function floorLinkFor(identity: Identity): Promise<string | undefined> {
  const where = await fetchWhere(identity.handle);
  return where === undefined ? undefined : floorLink(webUrl(), where.roomId, where.handle);
}

export async function runFloor(): Promise<number> {
  const identity = await readIdentity();
  if (identity === undefined) {
    process.stdout.write("Not joined yet. Run: afteroffice join\n");
    return 1;
  }
  const link = await floorLinkFor(identity);
  if (link === undefined) {
    process.stdout.write(`${NOT_IN_CLUB_MESSAGE}\n`);
    return 1;
  }
  process.stdout.write(`${link}\n`);
  return 0;
}
