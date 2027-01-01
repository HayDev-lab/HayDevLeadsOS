'use strict';
// Inspect Git's index, never follow symlinks or run tools from staged content.
// Node 18+ and Git. No network, package installation, or secret values in logs.
let execFileSync;
function git(args, input) {
  return execFileSync('git', ['--no-replace-objects', ...args], {
    input, stdio: ['pipe','pipe','pipe'], timeout: 60000, maxBuffer: 40*1024*1024,
    env: {...process.env,GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'}
  });
}
function entries(args) {
  const s=git([...args, '-z']).toString('utf8');
  if (s.includes('\ufffd')) throw Error();
  return s.split('\0').filter(Boolean);
}
function privatePath(full) {
  const path=full.toLowerCase();
  const file=path.slice(path.lastIndexOf('/')+1);
  if (/^(uploads?|tool-results|data\/uploads?|storage\/uploads?|public\/uploads?)\//.test(path) ||
      /(^|\/)(\.n\d\ddbg|ebwebview|\.?playwright\/\.auth|test-tmp[^/]*profiles[^/]*|\.aws|\.ssh|\.gnupg)\//.test(path)) return true;
  if (/\.(env|dev\.vars)\.(example|sample|template)$/.test(file)) return false;
  return /^\.env($|\.)|\.env($|\.(?:local|dev|prod|production|test|stage|staging|backup)(?:\.|$))|^\.dev\.vars(\.|$)|\.(pfx|p12|pem|key|jks|kdbx|keystore)$|\.(sqlite3?|db)([.-]|$)/.test(file) ||
    /^(cookies|login data|web data|local state)(-journal)?$|^storage-?state.*\.json$|^(mcp-token|\.netrc|\.git-credentials|id_(ed25519|rsa|ecdsa|dsa))$/.test(file);
}
function contentKind(b) {
  if (b.length>=16 && b.toString('ascii',0,16)==='SQLite format 3\0') return 'database';
  if (b.subarray(0,4096).includes(0)) return;
  const s=b.toString('utf8');
  if (/^[ \t]*-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED |DSA |PGP )?PRIVATE KEY(?: BLOCK)?-----/m.test(s)) return 'private key';
  if (/\b(?:gh[pousr]_[a-zA-Z\d]{36,255}|github_pat_[\w]{75,255}|xox[baprs]-[a-zA-Z0-9-]{30,200}|sk_live_[\w]{24,255}|AIza[\w-]{35})\b/.test(s)) return 'credential marker';
  if (/(?:^|\n)[ \t]*(?:export[ \t]+)?(?:[A-Z0-9_]*(?:API_KEY|ACCESS_TOKEN|SECRET_KEY|CLIENT_SECRET|SERVICE_ROLE_KEY|PRIVATE_TOKEN))[ \t]*=[ \t]*["']?(?!x{8}|0{8}|example|dummy|placeholder|your[_-]|replace[_-]|test[_-]|changeme)[a-zA-Z0-9+_.\/-]{24,}/i.test(s)) return 'literal secret';
}
async function main(){
  ({execFileSync} = await import('node:child_process'));
  const mode=process.argv[2]||'--staged';
  if(!['--tracked','--staged'].includes(mode) || process.argv.length>3 || git(['rev-parse','--show-prefix']).toString().trim()) throw Error();
  const changed=mode==='--staged'?new Set(entries(['diff','--cached','--no-ext-diff','--no-renames','--name-only','--diff-filter=ACMTU'])):null;
  const blobs=new Map(),found={};
  function report(kind){found[kind]=(found[kind]||0)+1;}
  for(const line of entries(['ls-files','--stage'])){
    const m=/^(\d+) ([0-9a-f]{40,64}) ([0-3])\t([\s\S]*)$/.exec(line);
    if(!m||m[3]!=='0') throw Error();
    const [,type,id,,name]=m;
    if(changed&&!changed.has(name)) continue;
    if(type==='160000') continue;
    if(privatePath(name)){report('private path');continue;}
    blobs.set(id,name);
  }
  const ids=[...blobs.keys()];
  let skipped=0, batch=[], bytes=0;
  function consume(){
    if(!batch.length)return;
    const raw=git(['cat-file','--batch'],batch.map(([id])=>id+'\n').join(''));
    let pos=0;
    for(const [id,size] of batch){
      const e=raw.indexOf(10,pos);
      if(e<0||raw.toString('ascii',pos,e)!==id+' blob '+size||raw[e+size+1]!==10)throw Error();
      const kind=contentKind(raw.subarray(e+1,e+1+size));
      if(kind)report(kind);
      pos=e+size+2;
    }
    if(pos!==raw.length)throw Error();
    bytes=0;batch=[];
  }
  if(ids.length){
    const lines=git(['cat-file','--batch-check'],ids.join('\n')+'\n').toString().trim().split('\n');
    if(lines.length!==ids.length)throw Error();
    for(const [i,line] of lines.entries()){
      const [id,t,s]=line.split(' '),n=Number(s);
      if(id!==ids[i]||t!=='blob'||!Number.isSafeInteger(n)||n<0)throw Error();
      if(n>32*1024*1024){skipped++;continue;}
      if(bytes+n>12*1024*1024||batch.length>=512)consume();
      batch.push([id,n]);bytes+=n;
    }
    consume();
  }
  if(skipped)console.warn('Privacy guard: path checks only for '+skipped+' large object(s) over 32 MiB.');
  if(Object.keys(found).length){
    console.error('Blocked local-only data. Unstage and review privately. '+JSON.stringify(found));
    process.exitCode=1;
  }
}
main().catch(() => {console.error('Privacy guard could not verify the Git index. Run from the project root with Node 18+ and Git.');process.exitCode=2;});
