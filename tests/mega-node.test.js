import test from "node:test";
import assert from "node:assert/strict";
import {findNodeById} from "../packages/core/src/mega-tree.js";

test("findNodeById finds a nested folder node",()=>{
 const target={nodeId:"nested-1",directory:true,children:[]};
 const root={nodeId:"root",directory:true,children:[{nodeId:"other",directory:true,children:[]},target]};
 assert.equal(findNodeById(root,"nested-1"),target);
});
test("findNodeById finds video nodes inside selected subtree",()=>{
 const file={nodeId:"video-1",name:"movie.mp4",directory:false};
 const selected={nodeId:"nested-1",directory:true,children:[file]};
 assert.equal(findNodeById(selected,"video-1"),file);
});
test("findNodeById returns null for an unknown node",()=>{
 assert.equal(findNodeById({nodeId:"root",directory:true,children:[]},"missing"),null);
});
