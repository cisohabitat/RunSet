import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

function verify(headers) {
  const csp = new Map(headers.get("content-security-policy")?.split(";").map(part => {
    const [name, ...values] = part.trim().split(/\s+/);
    return [name, values.join(" ")];
  }));
  for (const name of ["default-src", "script-src", "worker-src", "connect-src"])
    assert.equal(csp.get(name), "'self'", name);
  for (const name of ["base-uri", "frame-ancestors", "object-src", "form-action"])
    assert.equal(csp.get(name), "'none'", name);
  for (const name of ["script-src-elem", "script-src-attr"])
    assert.equal(csp.has(name), false, name);
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("referrer-policy"), "no-referrer");
  const permissions = headers.get("permissions-policy")?.split(/,\s*/);
  for (const name of ["camera", "microphone", "geolocation", "payment", "usb"])
    assert(permissions?.includes(name + "=()"), name);
}

const config = JSON.parse(await readFile("vercel.json", "utf8"));
const policy = config.headers.find(entry => entry.source === "/(.*)");
verify(new Headers(policy.headers.map(({ key, value }) => [key, value])));
const { scripts } = JSON.parse(await readFile("package.json", "utf8"));
for (const name of ["dev", "preview"])
  assert.match(scripts[name], /^vite (?:preview )?--host localhost$/);
for (const file of ["ci", "release-review"]) {
  const workflow = await readFile(".github/workflows/" + file + ".yml", "utf8");
  for (const line of workflow.split("\n").filter(line => /\buses:/.test(line)))
    assert.match(line, /@[a-f0-9]{40}(?:\s|$)/, line);
  assert.match(workflow, /^permissions:\n  contents: read$/m);
  assert.equal(workflow.match(/persist-credentials: false/g)?.length,
    workflow.match(/uses: actions\/checkout@/g)?.length);
}
console.log("Security configuration passed");

if (process.argv.includes("--live")) {
  async function check(path, type) {
    const response = await fetch("https://run-set.vercel.app" + path, {
      redirect: "error", signal: AbortSignal.timeout(15000)
    });
    assert.equal(response.status, 200, path);
    verify(response.headers);
    assert.match(response.headers.get("content-type"), type);
    assert.match(response.headers.get("strict-transport-security"), /max-age=[1-9]\d*/);
    console.log("Verified", path);
    return response.text();
  }
  const html = await check("/", /^text\/html/i);
  const entry = html.match(/<script[^>]+src="(\/assets\/[\w.-]+\.js)"/)?.[1];
  assert(entry, "Missing production script");
  await Promise.all([entry, "/sw.js"].map(path => check(path, /javascript/i)));
}
