import { createFileRoute, redirect } from "@tanstack/react-router";

// The plain address opens the Kairos (email) sign-in link; once signed in, that goes on to
// Control Centre, the default home of the Aria UI.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/kairos" });
  },
});
