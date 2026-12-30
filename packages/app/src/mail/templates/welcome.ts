import { BRAND } from "../../brand";
import { defineTemplate } from "./define";

export const welcome = defineTemplate({
  id: "welcome",
  en: {
    subject: `Welcome to ${BRAND.mailFromName}, {{name}}`,
    text:
      "Hi {{name}},\n\n" +
      "Your account is ready. Sign in and turn an idea into a verified agent package:\n" +
      "{{url}}\n\n" +
      `— ${BRAND.mailFromName}`,
  },
  tr: {
    subject: `${BRAND.mailFromName}'ya hoş geldin, {{name}}`,
    text:
      "Merhaba {{name}},\n\n" +
      "Hesabın hazır. Giriş yap ve bir fikri doğrulanmış ajan paketine çevir:\n" +
      "{{url}}\n\n" +
      `— ${BRAND.mailFromName}`,
  },
});
