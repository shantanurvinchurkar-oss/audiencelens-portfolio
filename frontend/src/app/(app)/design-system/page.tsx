import { Sparkles } from "lucide-react";

import { IndexBadge } from "@/components/index-badge";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Design system" };

const SURFACES = ["background", "card", "muted", "accent", "primary", "border"];
const SERIES = [
  "Active Lifestyle",
  "Value-Conscious",
  "Premium Enthusiasts",
  "Digital-First",
  "Health and Wellness",
  "Brand Loyalists",
  "Convenience",
  "Eco-Conscious",
];

export default function DesignSystemPage() {
  return (
    <>
      <PageHeader
        title="Design system"
        description="The tokens and building blocks every AudienceLens screen uses. Toggle dark mode in the top bar to compare."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Surfaces and brand</CardTitle>
            <CardDescription>
              Neutral ink surfaces with a single &ldquo;lens teal&rdquo; accent for actions.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            {SURFACES.map((t) => (
              <div key={t} className="space-y-1.5">
                <div className="h-12 rounded-md border" style={{ background: `var(--${t})` }} />
                <p className="text-muted-foreground font-mono text-xs">--{t}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Segment colors</CardTitle>
            <CardDescription>
              Eight categorical colors in a fixed, colorblind-checked order. Each segment keeps its color everywhere;
              color is never the only cue, so labels always accompany it.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SERIES.map((name, i) => (
              <div key={name} className="flex items-center gap-2 text-xs">
                <span className="size-3 rounded-sm" style={{ background: `var(--series-${i + 1})` }} />
                {name}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Index scale</CardTitle>
            <CardDescription>
              Index = segment rate ÷ reference rate × 100. Blue marks over-indexing (130+), red marks under-indexing
              (below 80), gray is near the reference of 100.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {[212, 145, 130, 112, 100, 86, 79, 54].map((v) => (
              <IndexBadge key={v} value={v} />
            ))}
            <IndexBadge value={null} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Report status</CardTitle>
            <CardDescription>Status always pairs an icon with a label, never color alone.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <StatusBadge status="published" />
            <StatusBadge status="draft" />
            <StatusBadge status="updated_draft" />
            <StatusBadge status="error" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Type scale</CardTitle>
            <CardDescription>Inter, with tabular figures in tables and axes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-2xl font-semibold tracking-tight">Page title · 24/semibold</p>
            <p className="text-base font-semibold">Section heading · 16/semibold</p>
            <p className="text-sm">Body text · 14/regular</p>
            <p className="text-muted-foreground text-xs">Caption and helper text · 12/regular</p>
            <p className="tabular text-[28px] leading-none font-semibold">25.0K</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Controls and states</CardTitle>
            <CardDescription>Buttons, badges, and the loading skeleton.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button>Primary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge>Default</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="outline">
                <Sparkles /> AI-generated
              </Badge>
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
