import { useCurrentUser } from "@/lib/demoAuth";
import LoadingDash from "@/components/dash/LoadingDash";
import MPDashboard from "@/pages/dashboards/MPDashboard";
import SNADashboard from "@/pages/dashboards/SNADashboard";
import DADashboard from "@/pages/dashboards/DADashboard";
import IADashboard from "@/pages/dashboards/IADashboard";
import PWDDashboard from "@/pages/dashboards/PWDDashboard";
import PEDashboard from "@/pages/dashboards/PEDashboard";
import ARODashboard from "@/pages/dashboards/ARODashboard";
import AdminDashboard from "@/pages/dashboards/AdminDashboard";

// Renders the dashboard appropriate to the logged-in user's role.
// Each role sees a different dashboard — never the same view for everyone.
const DASHBOARDS = {
  MP: MPDashboard,
  SNA: SNADashboard,
  DA: DADashboard,
  IA: IADashboard,
  PWD: PWDDashboard,
  PE: PEDashboard,
  ARO: ARODashboard,
  ADMIN: AdminDashboard,
  admin: AdminDashboard,
  SENIOR: ARODashboard,
  PM: PEDashboard
};

export default function Dashboard() {
  const user = useCurrentUser();
  if (!user) return <LoadingDash label="Authenticating…" />;
  const Dash = DASHBOARDS[user.role] || AdminDashboard;
  return <Dash user={user} />;
}