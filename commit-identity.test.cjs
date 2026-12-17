const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const git=(args)=>{try{return execFileSync('git',args,{cwd:__dirname,encoding:'utf8'}).trim()}catch{return ''}};
const EMAIL='akash8835@gmail.com', NAME='Akash Sharma';
// On a working copy the clone must be set up to author commits as Akash; a
// fresh clone has no identity and would otherwise commit under the default.
// On a CI runner the clone has no identity either and nothing is committed
// there, so what matters is that the commits themselves carry Akash's name.
if (process.env.GITHUB_ACTIONS === 'true') {
  const email=git(['log','-1','--format=%ae']), name=git(['log','-1','--format=%an']);
  assert.equal(email,EMAIL,'the pushed commit must be authored as Akash: '+email);
  assert.equal(name,NAME,'the pushed commit must be authored as Akash: '+name);
  console.log('commit identity (CI): last commit authored as Akash');
} else {
  assert.equal(git(['config','user.email']),EMAIL,'commits must be authored as Akash: set git config user.email akash8835@gmail.com (a fresh clone has no identity and would commit under the default)');
  assert.equal(git(['config','user.name']),NAME,'commits must be authored as Akash: set git config user.name "Akash Sharma"');
  console.log('commit identity: 2 cases passed');
}
