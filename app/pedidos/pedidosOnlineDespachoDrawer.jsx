import PedidosOnlineDespachoPendientes from "../../src/components/pedidos/pedidosOnlineDespachoPendientes";
import { useUserCAWAuthRedirect } from "../../src/redux/viewsPermissions";

export default function PedidosOnlineDespachoDrawer() {
  useUserCAWAuthRedirect(); // worker/admin/creator, igual que IsWorkerOrCreator en backend
  return <PedidosOnlineDespachoPendientes />;
}
