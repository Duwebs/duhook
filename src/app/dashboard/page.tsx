import Dashboard from "@/components/Dashboard";

export default function DashboardPage() {
  const currentYear = new Date().getUTCFullYear();
  const copyrightYear = currentYear > 2026 ? `2026–${currentYear}` : "2026";
  return <Dashboard copyrightYear={copyrightYear} />;
}
