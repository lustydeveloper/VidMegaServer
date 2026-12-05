import test from "node:test";import assert from "node:assert/strict";import {byteRange} from "../packages/core/src/http.js";
test("normal range",()=>assert.deepEqual(byteRange("bytes=10-19",100),{start:10,end:19}));
test("open range",()=>assert.deepEqual(byteRange("bytes=10-",100),{start:10,end:99}));
test("suffix range",()=>assert.deepEqual(byteRange("bytes=-10",100),{start:90,end:99}));
test("invalid range",()=>assert.throws(()=>byteRange("bytes=100-101",100),{status:416}));
