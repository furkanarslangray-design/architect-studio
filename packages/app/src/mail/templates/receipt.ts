import { BRAND } from "../../brand";
import { defineTemplate } from "./define";

export const receipt = defineTemplate({
  id: "receipt",
  en: {
    subject: "Your receipt for {{plan}}",
    text:
      "Hi {{name}},\n\n" +
      "We received {{amount}} on {{date}} for the {{plan}} plan.\n" +
      "Receipt: {{invoiceUrl}}\n\n" +
      `— ${BRAND.mailFromName}`,
  },
  tr: {
    subject: "{{plan}} için makbuzun",
    text:
      "Merhaba {{name}},\n\n" +
      "{{date}} tarihinde {{plan}} planı için {{amount}} ödeme aldık.\n" +
      "Makbuz: {{invoiceUrl}}\n\n" +
      `— ${BRAND.mailFromName}`,
  },
});
