import { LegalPage } from "../src/components/LegalPage";
import { TERMINOS } from "../src/legal/texts";

export default function Terminos() {
  return <LegalPage title="Términos y condiciones" sections={TERMINOS} other={{ label: "la política de privacidad", href: "/privacidad" }} />;
}
