import { createFileRoute, redirect } from "@tanstack/react-router";

// Control Centre is the default home of the Aria UI.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/control-centre" });
  },
});
