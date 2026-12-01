import PedidosWhatsappDespachados from "../../src/components/pedidos/pedidosWhatsappDespachados";
import { useUserCAWAuthRedirect } from "../../src/redux/viewsPermissions";

export default function DespachadosWhatsappDrawer() {
  useUserCAWAuthRedirect(); // worker/admin/creator, igual que IsWorkerOrCreator en backend
  return <PedidosWhatsappDespachados />;
}
