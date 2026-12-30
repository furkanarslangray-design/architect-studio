import { BRAND } from "../../brand";
import { defineTemplate } from "./define";

export const passwordReset = defineTemplate({
  id: "password_reset",
  en: {
    subject: "Reset your password",
    text:
      "Hi {{name}},\n\n" +
      "Use this link to set a new password: {{resetUrl}}\n" +
      "The link works for {{expiresInMinutes}} minutes and can be used once.\n" +
      "If you did not ask for this, ignore this message; the password stays as it is.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
  tr: {
    subject: "Parolanı sıfırla",
    text:
      "Merhaba {{name}},\n\n" +
      "Yeni parola belirlemek için bu bağlantıyı kullan: {{resetUrl}}\n" +
      "Bağlantı {{expiresInMinutes}} dakika geçerli ve bir kez kullanılabilir.\n" +
      "Bunu sen istemediysen bu mesajı yok say; parola olduğu gibi kalır.\n\n" +
      `— ${BRAND.mailFromName}`,
  },
});
