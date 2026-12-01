import PedidosDespachados from "../../src/components/pedidos/pedidosDespachados";
import { useUserCAWAuthRedirect } from "../../src/redux/viewsPermissions";

export default function DespachadosDrawer() {
  useUserCAWAuthRedirect(); // worker/admin/creator, igual que IsWorkerOrCreator en backend
  return <PedidosDespachados />;
}
