import { isAdminAuthenticated } from "@/lib/admin-auth";
import { AdminWorkspaceClient } from "@/components/AdminWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();
  return <AdminWorkspaceClient initialAuthenticated={authenticated} />;
}
