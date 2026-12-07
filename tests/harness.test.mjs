import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

// These tests read this repository's own harness files rather than a fixture:
// the policies below are only policies because *these* bytes say so, and a
// fixture would assert the shape of a copy nobody ships.
//
// They read them out of the Git index, for the same reason
// `scripts/check-repository.mjs` does. Staging a broken policy and then
// repairing only the working-tree copy would otherwise leave every advertised
// check green while the next push published the broken bytes — and a policy
// file that is checked in the one state that never gets published is not
// checked at all. `git check-attr` is asked for `--cached` on the same grounds:
// the attributes that matter are the ones in the staged `.gitattributes`.
const root = fileURLToPath(new URL("..", import.meta.url));

const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });

function read(file) {
  try {
    return git("cat-file", "blob", `:${file}`);
  } catch {
    assert.fail(`${file} is not staged, so there is nothing to publish and nothing to check`);
  }
}

const parse = (file) => YAML.parse(read(file));

test("manual PR review checks use the dispatched head and a trusted gate", () => {
  const workflow = parse(".github/workflows/ci.yml");
  const inputs = workflow.on.workflow_dispatch.inputs;
  assert.deepEqual(Object.keys(inputs), ["pull_request_number"], "no caller-selected review SHA");
  assert.equal(inputs.pull_request_number.type, "number");
  assert.equal(inputs.pull_request_number.default, 0);
  const job = workflow.jobs["codex-review"];
  assert.match(job.if, /github\.event_name == 'workflow_dispatch' && inputs\.pull_request_number > 0/);
  const checkout = job.steps.find((step) => step.uses?.startsWith("actions/checkout@"));
  assert.equal(checkout.with.ref, "${{ github.event.pull_request.base.sha || 'main' }}");
  assert.equal(checkout.with["persist-credentials"], false);
  const gate = job.steps.find((step) => step.run === "node scripts/check-codex-review.mjs");
  assert.equal(gate.env.CODEX_REVIEW_HEAD_SHA, "${{ github.event.pull_request.head.sha || github.sha }}");
  assert.equal(gate.env.CODEX_REVIEW_PR_NUMBER, "${{ github.event.pull_request.number || inputs.pull_request_number }}");
});

test("the harness stays out of GitHub language statistics", () => {
  const attribute = (file) => git("check-attr", "--cached", "linguist-vendored", "--", file).trim();

  for (const harness of [
    "scripts/check-codex-review.mjs",
    "scripts/check-repository.mjs",
    "tests/check-repository.test.mjs",
    "tests/harness.test.mjs"
  ]) {
    assert.equal(attribute(harness), `${harness}: linguist-vendored: set`);
  }

  // The site is the point of the repository, so none of it is vendored —
  // including its build scripts and its tests.
  for (const site of [
    "website/src/content.js",
    "website/src/render.js",
    "website/scripts/build.mjs",
    "website/tests/site.test.mjs"
  ]) {
    assert.equal(attribute(site), `${site}: linguist-vendored: unspecified`);
  }
});

test("every dependency ecosystem updates weekly behind a cooldown", () => {
  const config = parse(".github/dependabot.yml");
  assert.equal(config.version, 2);
  assert.ok(config.updates.length > 0);

  for (const entry of config.updates) {
    assert.equal(entry.schedule.interval, "weekly", entry["package-ecosystem"]);
    assert.equal(entry.cooldown["default-days"], 7);

    // Minor and patch arrive as one pull request; a major is never grouped in,
    // so it stays a pull request of its own and gets reviewed on its own.
    const groups = Object.values(entry.groups);
    assert.equal(groups.length, 1);
    const [group] = groups;
    assert.equal(group["applies-to"], "version-updates");
    assert.deepEqual(group.patterns, ["*"]);
    assert.deepEqual(group["update-types"], ["minor", "patch"]);
  }
});

test("npm cools a release down by how much it can break", () => {
  for (const entry of parse(".github/dependabot.yml").updates) {
    if (entry["package-ecosystem"] !== "npm") continue;
    assert.equal(entry.cooldown["semver-major-days"], 14);
    assert.equal(entry.cooldown["semver-minor-days"], 7);
    assert.equal(entry.cooldown["semver-patch-days"], 3);
  }
});

test("github-actions carries only the default cooldown", () => {
  const actions = parse(".github/dependabot.yml").updates.filter(
    (entry) => entry["package-ecosystem"] === "github-actions"
  );
  assert.equal(actions.length, 1);

  // An action tag is whatever its author pushed, so Dependabot cannot read a
  // semantic version out of it and a `semver-*-days` key here would be a rule
  // that silently never applies.
  for (const key of Object.keys(actions[0].cooldown)) {
    assert.doesNotMatch(key, /^semver-/);
  }
});

test("every npm entry points at a directory that really has a manifest", () => {
  const staged = new Set(git("ls-files", "-z").split("\0").filter(Boolean));
  const npm = parse(".github/dependabot.yml").updates.filter(
    (entry) => entry["package-ecosystem"] === "npm"
  );
  assert.ok(npm.length > 0);

  const directories = npm.map((entry) => entry.directory);
  assert.equal(new Set(directories).size, directories.length, "a directory is listed twice");

  for (const directory of directories) {
    // Tracked, not merely present: an untracked manifest is one Dependabot
    // cannot read, however well it works on the machine that wrote it.
    for (const manifest of ["package.json", "package-lock.json"]) {
      const file = path.posix.join(directory, manifest).replace(/^\//, "");
      assert.ok(staged.has(file), `${directory} has no tracked ${manifest}`);
    }
  }
});

test("the OSV scan annotates the pull request and fails on a vulnerability", () => {
  const workflow = parse(".github/workflows/ci.yml");
  const job = workflow.jobs["osv-scan"];

  // The scan reports through the reporter; nothing here uploads a SARIF file,
  // so the job needs no permissions of its own and must not take any.
  assert.equal("permissions" in job, false);

  const osv = job.steps.filter((step) => step.uses?.includes("osv-scanner-action/"));
  assert.equal(osv.length, 2);

  const [scanner, reporter] = osv;
  assert.match(scanner.uses, /\/osv-scanner-action@[0-9a-f]{40}$/);
  assert.match(reporter.uses, /\/osv-reporter-action@[0-9a-f]{40}$/);

  // One release, two actions out of it: a reporter reading a scanner's output
  // has to agree with it about the format.
  const sha = (step) => step.uses.slice(step.uses.lastIndexOf("@") + 1);
  assert.equal(sha(scanner), sha(reporter));

  // The scan itself must not end the job, or the reporter never runs and a
  // finding is a red cross with no annotation on it.
  assert.equal(scanner["continue-on-error"], true);

  const args = (step) => step.with["scan-args"].split("\n").filter(Boolean);
  assert.deepEqual(args(scanner), [
    "--format=json",
    "--output=osv-results.json",
    "--recursive",
    "."
  ]);
  assert.deepEqual(args(reporter), [
    "--output=osv-results.sarif",
    "--new=osv-results.json",
    "--gh-annotations=true",
    "--fail-on-vuln=true"
  ]);
});
