export function findNodeById(root,id) {
 if(!id) return null;
 const stack=[root],seen=new Set();
 while(stack.length) {
  const node=stack.pop();
  if(!node||seen.has(node)) continue;
  seen.add(node);
  if(String(node.nodeId)===String(id)) return node;
  if(node.directory&&Array.isArray(node.children)) {
   for(const child of node.children) stack.push(child);
  }
 }
 return null;
}
