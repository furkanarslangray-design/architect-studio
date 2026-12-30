import { BRAND } from "../../brand";
import { defineTemplate } from "./define";

export const keyCreated = defineTemplate({
  id: "key_created",
  en: {
    subject: "A new API key was created: {{keyName}}",
    text:
      "Hi {{name}},\n\n" +
      "A new API key named {{keyName}} was created on your account ({{keyPrefix}}…).\n" +
      "The secret is shown once, at creation. If this was not you, revoke the key now.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
  tr: {
    subject: "Yeni bir API anahtarı oluşturuldu: {{keyName}}",
    text:
      "Merhaba {{name}},\n\n" +
      "Hesabında {{keyName}} adlı yeni bir API anahtarı oluşturuldu ({{keyPrefix}}…).\n" +
      "Gizli değer yalnızca oluşturulurken gösterilir. Bunu sen yapmadıysan anahtarı hemen iptal et.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
});
