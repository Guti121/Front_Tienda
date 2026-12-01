import PedidosDashboard from "../../src/components/pedidos/pedidosDashboard";
import { useUserCAWAuthRedirect } from "../../src/redux/viewsPermissions";

export default function PedidosDrawer() {
  useUserCAWAuthRedirect(); // worker/admin/creator, igual que IsWorkerOrCreator en backend
  return <PedidosDashboard />;
}
