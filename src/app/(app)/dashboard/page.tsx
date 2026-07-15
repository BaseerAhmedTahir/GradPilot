import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Your application pipeline at a glance.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profile</CardTitle>
            <CardDescription>
              Upload your CV and transcripts to build your profile. Coming in
              M1.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Programme fit</CardTitle>
            <CardDescription>
              Add target programmes to see your fit and gaps. Coming in M2.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Test prep</CardTitle>
            <CardDescription>
              IELTS and GRE practice with band scoring. Coming in M3–M4.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
