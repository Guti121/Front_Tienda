import CajaHistorial from "../../src/components/caja/cajaHistorial";
import { useUserCAAuthRedirect } from "../../src/redux/viewsPermissions";

export default function CajaHistorialDrawer() {
  useUserCAAuthRedirect(); // solo admin/creator, igual que el backend
  return <CajaHistorial />;
}
