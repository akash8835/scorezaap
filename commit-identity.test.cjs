const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const cfg=(k)=>{try{return execFileSync('git',['config',k],{cwd:__dirname,encoding:'utf8'}).trim()}catch{return ''}};
const name=cfg('user.name'),email=cfg('user.email');
assert.equal(email,'akash8835@gmail.com','commits must be authored as Akash: set git config user.email akash8835@gmail.com (a fresh clone has no identity and would commit under the default)');
assert.equal(name,'Akash Sharma','commits must be authored as Akash: set git config user.name "Akash Sharma"');
console.log('commit identity: 2 cases passed');
