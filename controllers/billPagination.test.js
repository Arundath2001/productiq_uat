import test from "node:test";
import assert from "node:assert/strict";
import BillOfLading from "../models/billOfLading.model.js";
import { getAllBills } from "./billoflading.controller.js";

const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } });
test("bills use branch-scoped literal search, stable sort and backend pagination", async (t) => {
  const filter = { branchId: "branch-one", billNo: { $regex: "BL\\.\\[1\\]", $options: "i" } };
  t.mock.method(BillOfLading, "countDocuments", async (actual) => { assert.deepEqual(actual, filter); return 31; });
  t.mock.method(BillOfLading, "find", (actual) => {
    assert.deepEqual(actual, filter);
    return {
      sort(value) { assert.deepEqual(value, { createdAt: -1, _id: -1 }); return this; },
      skip(value) { assert.equal(value, 25); return this; },
      limit(value) { assert.equal(value, 25); return this; },
      populate() { return this; }, lean: async () => [{ billNo: "BL.[1]" }],
    };
  });
  const res = response();
  await getAllBills({ user: { branchId: { _id: "branch-one" } }, query: { page: "99", limit: "25", search: "BL.[1]", branchId: "another-branch" } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(res.body.pagination, { currentPage: 2, totalPages: 2, totalItems: 31, itemsPerPage: 25 });
  assert.equal(res.body.bills.length, 1);
});

test("bills reject invalid pagination and missing branches before querying", async () => {
  for (const query of [{ page: "0" }, { limit: "501" }, { page: "1.5" }, { limit: "bad" }, { search: { $ne: "" } }]) {
    const res = response();
    await getAllBills({ user: { branchId: "branch-one" }, query }, res);
    assert.equal(res.code, 400);
  }
  const res = response();
  await getAllBills({ user: {}, query: {} }, res);
  assert.equal(res.code, 400);
});

test("empty bills retain a valid first page and zero count", async (t) => {
  t.mock.method(BillOfLading, "countDocuments", async () => 0);
  t.mock.method(BillOfLading, "find", () => ({
    sort() { return this; }, skip(value) { assert.equal(value, 0); return this; },
    limit() { return this; }, populate() { return this; }, lean: async () => [],
  }));
  const res = response();
  await getAllBills({ user: { branchId: "branch-one" }, query: {} }, res);
  assert.deepEqual(res.body, { bills: [], pagination: { currentPage: 1, totalPages: 0, totalItems: 0, itemsPerPage: 25 } });
});
