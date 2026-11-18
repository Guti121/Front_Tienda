import PedidosList from "../../src/components/pedidos/pedidosList";
import { useUserCAWAuthRedirect } from "../../src/redux/viewsPermissions";

export default function PedidosDrawer() {
  useUserCAWAuthRedirect(); // worker/admin/creator, igual que IsWorkerOrCreator en backend
  return <PedidosList />;
}
