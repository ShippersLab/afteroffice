import { SHARE } from "../../content/share";
import { downloadBlob } from "../../utilities/download";
import type { ShareEnvironment } from "./share-agent";

const probe = () => new File(["png"], SHARE.fileName, { type: "image/png" });

export const browserShareEnvironment: ShareEnvironment = {
  canShareImage: () =>
    typeof navigator.canShare === "function" && navigator.canShare({ files: [probe()] }),
  shareFiles: (data) => navigator.share(data),
  download: downloadBlob,
  open: (url) => {
    window.open(url, "_blank", "noopener");
  },
};
