import { test as base, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

export { expect };
const exec = promisify(execFile);
const root = fileURLToPath(new URL("../../", import.meta.url));
const projectId = "00000000-0000-4000-8000-000000000301";
let build: Promise<unknown> | undefined;

async function listen(server: Server, host: string): Promise<string> {
  server.listen(0, host);
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Expected allocated TCP port");
  return `http://${host}:${address.port}`;
}

async function close(server: Server) {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
}

interface WidgetSite {
  hostOrigin: string;
  formOrigin: string;
  projectId: string;
}

function attribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

async function openSite(
  page: { clock: { install: (options: { time: Date }) => Promise<void> } },
  formHost: string,
  formMode: "capable" | "legacy" | "late",
  use: (site: WidgetSite) => Promise<void>,
): Promise<void> {
  await page.clock.install({ time: new Date("2026-09-04T12:00:00Z") });
  await (build ??= exec("pnpm", ["build"], { cwd: root }));
  let hostOrigin = "";
  let formOrigin = "";
  const formServer = createServer((request, response) => {
    if (request.method === "OPTIONS") {
      response
        .writeHead(204, {
          "Access-Control-Allow-Origin": hostOrigin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        })
        .end();
      return;
    }
    if (request.method === "POST") {
      response.writeHead(201, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": hostOrigin,
      });
      response.end(
        JSON.stringify({
          embedUrl: `${formOrigin}/embed/${projectId}?token=public-test-token`,
          expiresAt: "2026-09-04T12:10:00Z",
        }),
      );
      return;
    }
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    const capable = formMode !== "legacy";
    const focus = capable
      ? "const focusTitle=()=>document.querySelector('#title').focus();addEventListener('focus',focusTitle);"
      : "";
    const onFocus =
      "if(event.data&&event.data.type==='focus')document.querySelector('#title').focus();";
    const announce =
      formMode === "capable"
        ? `parent.postMessage({source:'featurefountain',protocol:1,type:'capabilities',capabilities:['focus']},${JSON.stringify(hostOrigin)});`
        : formMode === "late"
          ? `addEventListener('announce-capabilities',()=>parent.postMessage({source:'featurefountain',protocol:1,type:'capabilities',capabilities:['focus']},${JSON.stringify(hostOrigin)}));`
          : "";
    response.end(
      `<!doctype html><html lang="en"><head><title>Feature request form</title></head><body><form><label for="title">Title</label><input id="title" autofocus><label for="description">Description</label><textarea id="description"></textarea><button>Submit request</button></form><output id="session"></output><script>${focus}addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();parent.postMessage({source:'featurefountain',protocol:1,type:'close-request'},${JSON.stringify(hostOrigin)});}});const seen=[];addEventListener('message',event=>{if(event.origin===${JSON.stringify(hostOrigin)}&&event.source===parent){seen.push(event.data);document.querySelector('#session').textContent=JSON.stringify(seen);${capable ? onFocus : ""}}});document.querySelector('#title').focus();parent.postMessage({source:'featurefountain',protocol:1,type:'ready'},${JSON.stringify(hostOrigin)});${announce}</script></body></html>`,
    );
  });
  const [widget, protocol, bundle] = await Promise.all([
    readFile(new URL("../../dist/index.js", import.meta.url)),
    readFile(new URL("../../dist/protocol.js", import.meta.url)),
    readFile(new URL("../../dist/widget.js", import.meta.url)),
  ]);
  const hostServer = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname === "/widget.js" || url.pathname === "/widget-copy.js") {
      response.setHeader("Content-Type", "application/javascript");
      response.end(widget);
      return;
    }
    if (url.pathname === "/protocol.js") {
      response.setHeader("Content-Type", "application/javascript");
      response.end(protocol);
      return;
    }
    if (url.pathname === "/browser.js") {
      response.setHeader("Content-Type", "application/javascript");
      response.end(bundle);
      return;
    }
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(
      `<!doctype html><html lang="en"><head><title>Independent host</title></head><body><feature-fountain project-id="${attribute(url.searchParams.get("project-id") ?? projectId)}" api-base="${attribute(url.searchParams.get("api-base") ?? formOrigin)}"></feature-fountain><script type="module" src="/widget.js"></script></body></html>`,
    );
  });
  try {
    formOrigin = await listen(formServer, formHost);
    hostOrigin = await listen(hostServer, "127.0.0.1");
    await use({ hostOrigin, formOrigin, projectId });
  } finally {
    await close(hostServer);
    await close(formServer);
  }
}

export const test = base.extend<{
  hostOrigin: string;
  crossSiteOrigin: string;
  legacyHostOrigin: string;
  legacyCrossSiteOrigin: string;
  lateCrossSiteOrigin: string;
  widgetSite: WidgetSite;
}>({
  hostOrigin: async ({ widgetSite }, use) => use(widgetSite.hostOrigin),
  widgetSite: async ({ page }, use) =>
    openSite(page, "127.0.0.1", "capable", use),
  crossSiteOrigin: async ({ page }, use) =>
    openSite(page, "localhost", "capable", async (site) =>
      use(site.hostOrigin),
    ),
  legacyHostOrigin: async ({ page }, use) =>
    openSite(page, "127.0.0.1", "legacy", async (site) => use(site.hostOrigin)),
  legacyCrossSiteOrigin: async ({ page }, use) =>
    openSite(page, "localhost", "legacy", async (site) => use(site.hostOrigin)),
  lateCrossSiteOrigin: async ({ page }, use) =>
    openSite(page, "localhost", "late", async (site) => use(site.hostOrigin)),
});
