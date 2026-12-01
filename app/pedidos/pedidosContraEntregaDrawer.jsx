import PedidosContraEntregaPendientes from "../../src/components/pedidos/pedidosContraEntregaPendientes";
import { useUserCAWAuthRedirect } from "../../src/redux/viewsPermissions";

export default function PedidosContraEntregaDrawer() {
  useUserCAWAuthRedirect(); // worker/admin/creator, igual que IsWorkerOrCreator en backend
  return <PedidosContraEntregaPendientes />;
}
