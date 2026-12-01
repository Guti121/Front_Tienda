import PedidosOnlineDespachoDespachados from "../../src/components/pedidos/pedidosOnlineDespachoDespachados";
import { useUserCAWAuthRedirect } from "../../src/redux/viewsPermissions";

export default function DespachadosOnlineDrawer() {
  useUserCAWAuthRedirect(); // worker/admin/creator, igual que IsWorkerOrCreator en backend
  return <PedidosOnlineDespachoDespachados />;
}
