import * as fs from "node:fs";
import { Effect } from "effect";
import { HttpServerResponse } from "effect/http";
import { Http, HttpRouter } from "@golemcloud/effect-golem";

const frontendFileResponseHeaders = {
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
};

HttpRouter.define("WebFrontend", {
  mount: Http.mount("/", {
    fileResponseHeaders: frontendFileResponseHeaders,
  }),
  static: [
    { route: "/", path: "/frontend/index.html" },
    { route: "/login", path: "/frontend/index.html" },
    { route: "/profile", path: "/frontend/index.html" },
    { route: "/search", path: "/frontend/index.html" },
    { route: "/chats", path: "/frontend/index.html" },
    { route: "/vite.svg", path: "/frontend/vite.svg" },
    { route: "/assets/*", path: "/frontend/assets/$1" },
  ],
}).implement(
  // Workaround: `static` only allows `/*` wildcards with a `/$1` target,
  // so dynamic SPA routes (`/profile/:id`) fall back to `index.html` here.
  Effect.succeed(
    Effect.gen(function* () {
      const req = yield* HttpRouter.request;
      if (req.method === "GET" && req.path.startsWith("/profile/")) {
        const html = yield* Effect.try(() => fs.readFileSync("/frontend/index.html", "utf8")).pipe(
          Effect.option,
        );
        if (html._tag === "Some") {
          return HttpServerResponse.text(html.value, {
            contentType: "text/html; charset=utf-8",
            headers: frontendFileResponseHeaders,
          });
        }
      }
      return HttpServerResponse.empty({ status: 404 });
    }),
  ),
);
