// Test classification: integration
// Review status: Not Reviewed
// Evidence: synthetic
// Scope: Offline API contracts with owned fixtures and simulated host ports only.
import { it, expect } from "vitest";

import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { exportSdkBundle } from "../../src/export/export-sdk.js";
import { sha256 } from "../../src/versioning/hash.js";
const source = readFileSync("contracts/synthetic-api.openapi.json", "utf8");
const hash = sha256(source);
function link(root: string, dep: string) {
  const dest = join(root, "node_modules", dep);
  mkdirSync(dirname(dest), { recursive: true });
  symlinkSync(resolve("node_modules", dep), dest, "junction");
}
it("BPSRUN-51/54/55 consumes the actual archive through public versioned imports without credentials", ({
  onTestFinished,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), "packed-"));
  onTestFinished(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  const archive = execFileSync(
    "npm",
    [
      "pack",
      "--offline",
      "--ignore-scripts",
      "--silent",
      "--pack-destination",
      cwd,
    ],
    { encoding: "utf8" },
  ).trim();
  const root = join(cwd, "node_modules/@buildproveship/api-framework");
  mkdirSync(root, { recursive: true });
  execFileSync("tar", [
    "-xf",
    join(cwd, archive),
    "-C",
    root,
    "--strip-components=1",
  ]);
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    dependencies: Record<string, string>;
  };
  for (const dep of Object.keys(pkg.dependencies)) link(cwd, dep);
  const common = `
 import assert from "node:assert/strict";
 const scope={customerId:"one",projectId:"app"},origin="http://127.0.0.1:4010";
 const settings={scope,environment:"nonproduction",customerExecutionApproved:true,destinations:[{origin,methods:["GET","POST"]}],credentialRefs:[],dataRefs:[],explicitScopes:[],limits:{timeoutMs:1000,maxConcurrency:1,maxRequestsPerSecond:100},bindings:[{caseId:"health",caseRevision:1,recipeId:"recipe",recipeRevision:1,dataRevision:1}]};
 `;
  const run = (script: string) => {
    writeFileSync(join(cwd, "consumer.mjs"), common + script);
    execFileSync(process.execPath, ["consumer.mjs"], { cwd, env: {} });
  };
  run(`
 import {pinnedOperation} from "@buildproveship/api-framework/client/v1";
 import {prepareRunSettings} from "@buildproveship/api-framework/settings/v1";
 const {snapshot}=await prepareRunSettings({...settings,credentialRefs:[{name:"session",scope,source:{kind:"env",variable:"SESSION"}}]},{bindings:{validate:async()=>"current"}});
 const hash="${hash}",versions=["1.0.0","1.1.0"];
 const contract={origin,hash,versions,method:"GET",path:"/health",credential:"session"};
 const read=pinnedOperation(contract,snapshot);
 for(const version of versions) assert.deepEqual(await read({hash,version},async req=>req.credential==="session"?200:401),{status:200});
 for(const client of [{hash,version:"2"},{hash:"other",version:"1.1.0"}])await assert.rejects(read(client,async()=>200));
 let attempts=0;
 const write=pinnedOperation({...contract,hash:"b".repeat(64),method:"POST",path:"/fixture"},snapshot);
 assert.deepEqual(await write({hash:"b".repeat(64),version:"1.1.0"},async()=>{attempts++;throw Error("private")}),{status:"uncertain"});
 assert.equal(attempts,1);
 `);
  run(`
 import {createLocalEngine} from "@buildproveship/api-framework/engine/v1";
 const identity={...scope,expiresAt:Date.now()+60000,permissions:["run","read","cancel"]};
 const journey={revision:1,steps:[{id:"health",method:"GET",path:"/health",status:200,maxMs:800}]};
 for(const code of [0,1,3,4]){
 const fixture=async({signal})=>{
 if(code===4)throw Error("private");
 if(code===3)await new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
 return {status:code===1?500:200,body:null};
 };
 const engine=createLocalEngine(()=>({origin,settings,journey,fixture}),{validate:async()=>"current"});
 const {runId}=await engine.submit(identity,{suite:"health",revision:1,retryKey:"key",version:1});
 if(code===3)engine.cancel(identity,runId);
 const report=await engine.read(identity,runId);
 assert.equal(report.version,1);assert.equal(report.exitCode,code);assert.equal(report.id,runId);
 assert.ok(!JSON.stringify(report).includes("private"));
 await engine.dispose(identity,runId);
 }
 `);
}, 30000);
it("BPSRUN-62 compiles and runs a pinned reviewed case and detects intentional regression", async ({
  onTestFinished,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), "bundle-"));
  onTestFinished(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  const request = {
    outDir: cwd,
    specSource: source,
    specHash: hash,
    specVersion: "1.0.0",
  };
  const reviewed = {
    caseId: "health",
    revision: 1,
    check: { path: "/health", status: 200 },
  };
  await expect(
    exportSdkBundle({
      ...request,
      cases: [{ ...reviewed, check: { path: "/unknown", status: 200 } }],
    }),
  ).rejects.toThrow("Unsupported");
  for (const constraint of [{ enum: ["private"] }, { const: "private" }]) {
    const specSource = JSON.stringify({
      ...(JSON.parse(source) as Record<string, unknown>),
      components: { schemas: { Test: { type: "string", ...constraint } } },
    });
    await expect(
      exportSdkBundle({
        ...request,
        specSource,
        specHash: sha256(specSource),
        cases: [reviewed],
      }),
    ).rejects.toThrow("Unsupported literal constraint");
  }
  await exportSdkBundle({ ...request, cases: [reviewed] });
  expect(
    JSON.parse(readFileSync(join(cwd, "manifest.json"), "utf8")),
  ).toMatchObject({ specHash: hash, cases: [reviewed] });
  link(cwd, "openapi-fetch");
  link(cwd, "@types/node");
  execFileSync(
    process.execPath,
    [
      resolve("node_modules/typescript/bin/tsc"),
      "--noEmit",
      "false",
      "--outDir",
      "dist",
    ],
    { cwd, env: {} },
  );
  const run = (status: string) => {
    writeFileSync(join(cwd, "tests/fixture-health.txt"), status);
    return spawnSync(
      process.execPath,
      ["--test", "dist/tests/contract.test.js"],
      {
        cwd,
        env: {},
        encoding: "utf8",
      },
    );
  };
  expect(run("200").status).toBe(0);
  const failed = run("503");
  expect(failed.status).toBe(1);
  expect(failed.stdout).toContain("503");
}, 30000);
