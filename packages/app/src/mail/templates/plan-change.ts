import { BRAND } from "../../brand";
import { defineTemplate } from "./define";

export const planChange = defineTemplate({
  id: "plan_change",
  en: {
    subject: "Your plan changed to {{toPlan}}",
    text:
      "Hi {{name}},\n\n" +
      "Your plan moved from {{fromPlan}} to {{toPlan}} on {{effectiveDate}}.\n" +
      "The new monthly allowance applies from that date.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
  tr: {
    subject: "Planın {{toPlan}} oldu",
    text:
      "Merhaba {{name}},\n\n" +
      "Planın {{effectiveDate}} tarihinde {{fromPlan}} planından {{toPlan}} planına geçti.\n" +
      "Yeni aylık hak o tarihten itibaren geçerli.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
});
