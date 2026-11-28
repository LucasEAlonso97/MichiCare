import { LegalPage } from "../src/components/LegalPage";
import { PRIVACIDAD } from "../src/legal/texts";

export default function Privacidad() {
  return <LegalPage title="Política de privacidad" sections={PRIVACIDAD} other={{ label: "los términos y condiciones", href: "/terminos" }} />;
}
