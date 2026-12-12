import type { Metadata } from "next";
import { EmptyState } from "@/components/feedback/states";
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
      <EmptyState title="Invitation not found">
        The link may be incomplete, or the invitation was revoked.
      </EmptyState>
    );
  }
  if (preview.status !== "pending") {
    return (
      <EmptyState
        title={preview.status === "expired" ? "Invitation expired" : "Invitation already used"}
      >
        Ask a workspace admin to send a new invitation.
      </EmptyState>
    );
  }
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 rounded-lg border border-border p-6">
      <h1 className="text-lg font-semibold">Join {preview.workspaceName}</h1>
      <p className="text-sm text-muted-foreground">
        You were invited as <span className="font-medium text-foreground">{preview.role}</span> (
        {preview.email}).
      </p>
      <AcceptInvitation token={token} />
    </div>
  );
}
