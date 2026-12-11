import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { EXPERIENCES } from "@/lib/nav";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
const router = () => createRouter({ routeTree, context: { queryClient: new QueryClient() } });

describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    expect(router().matchRoutes("/").at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches the sign-in links: /kairos, and partner links such as /sridhar and /chad", () => {
    const r = router();
    expect(r.matchRoutes("/kairos").at(-1)?.routeId).toBe("/kairos");
    expect(r.matchRoutes("/sridhar").at(-1)?.routeId).toBe("/$link");
    expect(r.matchRoutes("/chad").at(-1)?.routeId).toBe("/$link");
    expect(r.matchRoutes("/control-centre").at(-1)?.routeId).toBe("/control-centre/");
  });

  it("matches a page for every link in both experiences' navigation", () => {
    const r = router();
    const links = Object.values(EXPERIENCES).flatMap((e) =>
      e.groups.flatMap((g) => g.items.map((it) => it.to)),
    );
    for (const to of links) {
      expect(r.matchRoutes(to).at(-1)?.routeId, to).not.toBe(rootRouteId);
    }
  });
});
