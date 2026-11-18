import PagoOnline from "../../src/components/settingsStore/pagoOnline/pagoOnline";
import { useUserCAAuthRedirect } from "../../src/redux/viewsPermissions";

export default function PagoOnlineDrawer() {
  useUserCAAuthRedirect(); // ruta: creator/admin, igual que catalogAppearanceDrawer.
  // El botón Editar/Guardar adentro de PagoOnline se gatea además a isCreator
  // (igual que CatalogAppearance), para igualar el permiso creator-only del
  // backend (PagoOnlineConfigAPIView).
  return <PagoOnline />;
}
