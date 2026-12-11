import test from "node:test";
import assert from "node:assert/strict";
import SeaVoyage from "../models/seaVoyage.model.js";
import SeaBatch from "../models/seaBatch.model.js";
import { getSeaDashboard, reportingPeriod, summarizeVoyages } from "./seaDashboard.controller.js";

test("reporting period validates inputs and rolls December into the next year", () => {
    const period = reportingPeriod({ month: "12", year: "2026" });
    assert.equal(period.start.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(period.end.toISOString(), "2027-01-01T00:00:00.000Z");
    assert.equal(reportingPeriod({}, new Date("2026-02-28T23:00:00Z")).month, 2);
    for (const query of [{ month: "0" }, { month: "13" }, { month: "1.5" }, { month: "1e1" }, { year: "1999" }, { year: "2101" }, { month: ["1", "2"] }]) {
        assert.throws(() => reportingPeriod(query));
    }
});

test("summary deduplicates companies across voyages and does not invent pending quantities", () => {
    const row = { status: "Active", products: 5, added: 5, containers: 1, cbm: 0.1, companyCodes: ["A", "B"] };
    const summary = summarizeVoyages([row, { ...row, status: "Completed", cbm: 0.2, companyCodes: ["B", "C"] }]);
    assert.deepEqual(summary, { voyages: 2, active: 1, completed: 1, companies: 3, products: 10, added: 10, pending: null, containers: 2, cbm: 0.3 });
    assert.equal(summarizeVoyages([]).products, 0);
});

function response() {
    return { code: 200, body: null, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
}
const branchId = "507f1f77bcf86cd799439011";
const user = { privilege: { code: "ship_cargo_admin" }, branchId: { _id: branchId } };

test("dashboard rejects unauthorized roles, missing branches and invalid periods before querying", async () => {
    for (const [req, expected] of [
        [{ user: { ...user, privilege: { code: "air_cargo_admin" } }, query: {} }, 403],
        [{ user: { ...user, branchId: null }, query: {} }, 400],
        [{ user, query: { month: "99" } }, 400],
    ]) {
        const res = response();
        await getSeaDashboard(req, res);
        assert.equal(res.code, expected);
    }
});

test("dashboard scopes all collections to the authenticated branch and excludes cancelled cargo", async (t) => {
    t.mock.method(SeaVoyage, "aggregate", async (pipeline) => {
        assert.equal(String(pipeline[0].$match.branchId), branchId);
        assert.equal(pipeline[0].$match.createdAt.$lt.toISOString(), "2027-01-01T00:00:00.000Z");
        const joins = pipeline.filter((stage) => stage.$lookup?.pipeline).map((stage) => stage.$lookup);
        for (const join of joins) assert.equal(String(join.pipeline[0].$match.branchId), branchId);
        assert.deepEqual(joins[0].pipeline[0].$match.status, { $ne: "cancelled" });
        return [{ _id: "507f1f77bcf86cd799439012", seaVoyageNumber: "V-1", seaVoyageName: "Trip", line: "Line", status: "completed", companyCodes: ["A"], products: 8, cbm: 2.5, containers: 1 }];
    });
    t.mock.method(SeaBatch, "aggregate", async (pipeline) => {
        assert.equal(String(pipeline[0].$match.branchId), branchId);
        assert.deepEqual(pipeline[0].$match.status, { $ne: "cancelled" });
        assert.equal(pipeline[0].$match.createdAt, undefined);
        return [{ products: 20, added: 8, pending: 12 }];
    });
    const res = response();
    await getSeaDashboard({ user, query: { month: "12", year: "2026", branchId: "another-branch" } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.summary.completed, 1);
    assert.equal(res.body.inventory.pending, 12);
    assert.equal(res.body.voyages[0].pending, null);
    assert.equal(res.body.voyages[0].companyCodes, undefined);
});

test("dashboard returns zero totals for an empty branch", async (t) => {
    t.mock.method(SeaVoyage, "aggregate", async () => []);
    t.mock.method(SeaBatch, "aggregate", async () => []);
    const res = response();
    await getSeaDashboard({ user, query: {} }, res);
    assert.equal(res.body.summary.voyages, 0);
    assert.deepEqual(res.body.inventory, { products: 0, added: 0, pending: 0 });
});

test("database failures return a controlled error without leaking details", async (t) => {
    t.mock.method(SeaVoyage, "aggregate", async () => { throw new Error("private database details"); });
    t.mock.method(SeaBatch, "aggregate", async () => []);
    t.mock.method(console, "error", () => {});
    const res = response();
    await getSeaDashboard({ user, query: {} }, res);
    assert.equal(res.code, 500);
    assert.equal(res.body.message, "Unable to load the sea dashboard");
});
