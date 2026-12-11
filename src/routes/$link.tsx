import { Navigate, createFileRoute } from "@tanstack/react-router";

// A partner sign-in link such as sandbox.ariax.ai/sridhar (see src/lib/partner-link.ts).
// The app shell shows the code screen while signed out; once signed in, this goes to the home page.
export const Route = createFileRoute("/$link")({
  component: () => <Navigate to="/control-centre" replace />,
});
