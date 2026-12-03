const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('usda-lookup.js','utf8');
test('USDA nutrient identifiers map to correct per-100g fields',()=>{
 const context={window:{},document:{readyState:'loading',addEventListener(){}},console};
 vm.runInNewContext(source,context);
 const data={foodNutrients:[{nutrient:{id:1008},amount:200},{nutrient:{id:1003},amount:22},{nutrient:{id:1005},amount:0},{nutrient:{id:1004},amount:12},{nutrient:{id:1093},amount:60}]};
 const r=context.window.ncUsdaNutrients(data);
 assert.equal(r.k,200);assert.equal(r.p,22);assert.equal(r.c,0);assert.equal(r.f,12);assert.equal(r.sodium,60);assert.equal(r.fiber,null);
});
test('missing nutrients are not fabricated',()=>{
 const context={window:{},document:{readyState:'loading',addEventListener(){}}};
 vm.runInNewContext(source,context);
 const r=context.window.ncUsdaNutrients({foodNutrients:[]});
 assert.equal(r.k,null);assert.equal(r.p,null);assert.equal(r.c,null);assert.equal(r.f,null);
});
