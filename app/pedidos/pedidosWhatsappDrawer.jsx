import PedidosWhatsappPendientes from "../../src/components/pedidos/pedidosWhatsappPendientes";
import { useUserCAWAuthRedirect } from "../../src/redux/viewsPermissions";

export default function PedidosWhatsappDrawer() {
  useUserCAWAuthRedirect(); // worker/admin/creator, igual que IsWorkerOrCreator en backend
  return <PedidosWhatsappPendientes />;
}
