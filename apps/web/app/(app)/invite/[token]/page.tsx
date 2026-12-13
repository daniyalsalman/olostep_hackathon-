import type { Metadata } from "next";
import { EmptyState } from "@/components/feedback/states";
import { Wordmark } from "@/components/layout/brand";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { AcceptInvitation } from "@/features/workspaces/accept-invitation";
import { getInvitationPreview } from "@/features/workspaces/invitations";
import { requireContext } from "@/lib/api/context";

export const metadata: Metadata = { title: "Workspace invitation" };

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const ctx = await requireContext();
  const preview = await getInvitationPreview(ctx, token).catch(() => null);

  if (!preview) {
    return (
      <EmptyState className="w-full max-w-md" title="Invitation not found">
        The link may be incomplete, or the invitation was revoked.
      </EmptyState>
    );
  }
  if (preview.status !== "pending") {
    return (
      <EmptyState
        className="w-full max-w-md"
        title={preview.status === "expired" ? "Invitation expired" : "Invitation already used"}
      >
        Ask a workspace admin to send a new invitation.
      </EmptyState>
    );
  }
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6">
      <Wordmark href="/" size="lg" />
      <Card className="w-full">
        <CardHeader>
          <div className="flex flex-col gap-1.5">
            <h1 className="text-h3 font-bold tracking-[-0.02em] text-ink">
              Join {preview.workspaceName}
            </h1>
            <p className="text-ui text-ink-muted">
              You were invited as <span className="font-semibold text-ink">{preview.role}</span> (
              {preview.email}).
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <AcceptInvitation token={token} />
        </CardContent>
      </Card>
    </div>
  );
}
