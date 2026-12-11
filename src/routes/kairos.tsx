import { Navigate, createFileRoute } from "@tanstack/react-router";

// The email sign-in link (sandbox.ariax.ai/kairos). The sign-in screen itself is shown by the app
// shell while signed out; once signed in, this goes to the home page.
export const Route = createFileRoute("/kairos")({
  component: () => <Navigate to="/control-centre" replace />,
});
