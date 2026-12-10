// Phase 1 exit: startup contract (DbInit MEDIUM-2, RULE-117/RULE-123): init once per server process,
// fail fast with the DB path in the message.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, scalar } from "@domain/Common/DbAccess";
import { ensureDatabase, resetStartupForTest, startOrExit } from "./startup";

let dir: string;
beforeEach(() => {
  resetStartupForTest();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "startup-"));
});
afterEach(() => {
  resetStartupForTest();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("ensureDatabase", () => {
  it("creates the DB file with the sample data on first call and returns the path", () => {
    const dbPath = path.join(dir, "sub", "shukka.db");
    expect(ensureDatabase({ dbPath })).toBe(dbPath);
    const db = openDatabase(dbPath);
    try {
      expect(scalar(db, "SELECT COUNT(*) FROM T_DOKAJU")).toBe(536);
      expect(scalar(db, "SELECT COUNT(*) FROM T_YOTEI")).toBe(15);
    } finally {
      db.close();
    }
  });

  it("runs the initialisation only once per process", () => {
    const init = vi.fn();
    const dbPath = path.join(dir, "a.db");
    ensureDatabase({ dbPath, init });
    ensureDatabase({ dbPath, init });
    ensureDatabase({ dbPath: path.join(dir, "other.db"), init });
    expect(init).toHaveBeenCalledTimes(1);
  });

  it("fails fast with the DB path in the message and keeps the cause", () => {
    const cause = new Error("disk is on fire");
    const dbPath = path.join(dir, "broken.db");
    const call = () =>
      ensureDatabase({ dbPath, init: () => { throw cause; } });
    expect(call).toThrow(dbPath);
    expect(call).toThrow(/disk is on fire/);
    try { call(); } catch (e) { expect((e as Error).cause).toBe(cause); }
  });

  it("retries after a failure (a failed start is not remembered as ready)", () => {
    const init = vi.fn().mockImplementationOnce(() => { throw new Error("busy"); });
    const dbPath = path.join(dir, "r.db");
    expect(() => ensureDatabase({ dbPath, init })).toThrow();
    expect(ensureDatabase({ dbPath, init })).toBe(dbPath);
    expect(init).toHaveBeenCalledTimes(2);
  });

  it("uses SHUKKA_DB_PATH from the environment when no path is given", () => {
    const dbPath = path.join(dir, "env.db");
    expect(ensureDatabase({ env: { SHUKKA_DB_PATH: dbPath } })).toBe(dbPath);
    expect(fs.existsSync(dbPath)).toBe(true);
  });
});

describe("startOrExit (server start: stop instead of serving 500s)", () => {
  it("does not exit when the DB is ready", () => {
    const exit = vi.fn();
    startOrExit({ dbPath: path.join(dir, "ok.db"), exit, write: vi.fn() });
    expect(exit).not.toHaveBeenCalled();
  });

  it("writes the DB path to stderr and exits with code 1 on failure", () => {
    const exit = vi.fn();
    const write = vi.fn();
    const dbPath = path.join(dir, "bad.db");
    startOrExit({ dbPath, init: () => { throw new Error("locked"); }, exit, write });
    expect(exit).toHaveBeenCalledWith(1);
    expect(write).toHaveBeenCalledTimes(1);
    expect(String(write.mock.calls[0]?.[0])).toContain(dbPath);
    expect(String(write.mock.calls[0]?.[0])).toContain("locked");
  });
});
