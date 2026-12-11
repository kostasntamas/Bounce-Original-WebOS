#!/usr/bin/env node
/*
 * Publish a new build of Bounce Original to the Homebrew Channel repository
 * kept in this repo's homebrew/ folder.
 *
 * Usage:   node scripts/release.mjs 1.1.0 ["What changed"]
 *
 * Needs:   node 16+, git, ares-package (npm i -g @webos-tools/cli)
 *
 * Steps:   sets the version in appinfo.json, builds the .ipk from the game's
 *          own files only (not README, scripts, homebrew/ or .git), replaces
 *          the previous build in homebrew/packages/, writes the Homebrew
 *          manifest (size + SHA-256) and homebrew/apps.json, then commits and
 *          pushes.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OWNER = "kostasntamas";
const REPO = "Bounce-Original-WebOS";
const SOURCE_URL = `https://github.com/${OWNER}/${REPO}`;
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/main`;
const SHORT_DESCRIPTION = "The classic Nokia Bounce, full-screen and playable with the TV remote, with the original cheat codes.";
// Repo files that are not part of the app
const NOT_IN_APP = [/^homebrew\//, /^scripts\//, /^README\.md$/i, /^\.git/, /^LICENSE/i, /^package(-lock)?\.json$/];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const hbDir = path.join(root, "homebrew");
const pkgDir = path.join(hbDir, "packages");

const [version, notes = ""] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version || "")) {
    console.error('Usage: node scripts/release.mjs <x.y.z> ["release notes"]');
    process.exit(1);
}

const isWin = process.platform === "win32";
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit", shell: isWin });
const out = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", shell: isWin }).trim();

// 1. Version bump
const appinfoPath = path.join(root, "appinfo.json");
const appinfo = JSON.parse(fs.readFileSync(appinfoPath, "utf8"));
appinfo.version = version;
fs.writeFileSync(appinfoPath, JSON.stringify(appinfo, null, 2) + "\n");
const { id, title, type } = appinfo;

// 2. Stage the app's tracked files and build the .ipk
const stage = fs.mkdtempSync(path.join(os.tmpdir(), "bounce-app-"));
const files = out("git", ["-C", root, "ls-files"]).split("\n")
    .filter((f) => f && !NOT_IN_APP.some((re) => re.test(f)));
for (const f of files) {
    const dest = path.join(stage, f);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(root, f), dest);
}
fs.copyFileSync(appinfoPath, path.join(stage, "appinfo.json")); // the bumped version
const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), "bounce-ipk-"));
run("ares-package", [stage, "-o", buildDir]);

const ipkName = `${id}_${version}_all.ipk`;
fs.mkdirSync(pkgDir, { recursive: true });
for (const f of fs.readdirSync(pkgDir)) if (f.endsWith(".ipk")) fs.unlinkSync(path.join(pkgDir, f));
fs.copyFileSync(path.join(buildDir, ipkName), path.join(pkgDir, ipkName));
const ipk = fs.readFileSync(path.join(pkgDir, ipkName));

// 3. Manifest (format: repo.webosbrew.org/schemas/api/PackageManifest.json)
const iconUri = `${RAW}/${appinfo.largeIcon || appinfo.icon || "icon.png"}`;
const manifest = {
    id,
    version,
    type,
    title,
    appDescription: SHORT_DESCRIPTION,
    iconUri,
    sourceUrl: SOURCE_URL,
    rootRequired: false,
    ipkUrl: `${RAW}/homebrew/packages/${ipkName}`,
    ipkHash: { sha256: createHash("sha256").update(ipk).digest("hex") },
    ipkSize: ipk.length
};
const manifestName = `${id}.manifest.json`;
fs.writeFileSync(path.join(hbDir, manifestName), JSON.stringify(manifest, null, 2) + "\n");

// 4. Repository index (format: repo.webosbrew.org/schemas/api/PackagesPage.json)
const appsJson = {
    paging: { page: 1, count: 1, maxPage: 1, itemsTotal: 1, prevUrl: null, nextUrl: null },
    packages: [{
        id,
        title,
        shortDescription: SHORT_DESCRIPTION,
        iconUri,
        manifestUrl: `${RAW}/homebrew/${manifestName}`,
        manifest
    }]
};
fs.writeFileSync(path.join(hbDir, "apps.json"), JSON.stringify(appsJson, null, 2) + "\n");

// 5. Commit and push
run("git", ["-C", root, "add", "-A", "appinfo.json", "homebrew"]);
run("git", ["-C", root, "commit", "-q", "-m", notes ? `Release ${version}: ${notes}` : `Release ${version}`]);
run("git", ["-C", root, "push", "-q", "origin", "HEAD"]);

console.log(`\nPublished ${title} ${version} (${ipk.length} bytes)`);
console.log("Homebrew Channel repository URL:");
console.log(`  ${RAW}/homebrew/apps.json`);
