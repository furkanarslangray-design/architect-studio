import { BRAND } from "../../brand";
import { defineTemplate } from "./define";

export const keyRevoked = defineTemplate({
  id: "key_revoked",
  en: {
    subject: "An API key was revoked: {{keyName}}",
    text:
      "Hi {{name}},\n\n" +
      "The API key {{keyName}} no longer works. Any client that used it will get a 401.\n" +
      "Create a new key in settings if you still need access.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
  tr: {
    subject: "Bir API anahtarı iptal edildi: {{keyName}}",
    text:
      "Merhaba {{name}},\n\n" +
      "{{keyName}} API anahtarı artık çalışmıyor. Onu kullanan her istemci 401 alacak.\n" +
      "Hâlâ erişim gerekiyorsa ayarlardan yeni bir anahtar oluştur.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
});
