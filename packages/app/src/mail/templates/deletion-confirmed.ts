import { BRAND } from "../../brand";
import { defineTemplate } from "./define";

export const deletionConfirmed = defineTemplate({
  id: "deletion_confirmed",
  en: {
    subject: "Your account was deleted",
    text:
      "Hi {{name}},\n\n" +
      "The account and its projects were deleted on {{deletionDate}}.\n" +
      "The usage record without personal data stays for the period the law requires.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
  tr: {
    subject: "Hesabın silindi",
    text:
      "Merhaba {{name}},\n\n" +
      "Hesap ve projeleri {{deletionDate}} tarihinde silindi.\n" +
      "Kişisel veri içermeyen kullanım kaydı, kanunun istediği süre boyunca kalır.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
});
