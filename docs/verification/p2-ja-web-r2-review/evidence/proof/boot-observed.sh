set -eu
cd /tmp
umask 077
node seed.mjs
node observed.mjs </dev/null > /tmp/fixture-log 2>&1 &
printf 'fixture\n' >/tmp/j/outside.txt
mkdir /tmp/proof
sha256sum /tmp/j/home/project/.pi/sessions/*.jsonl >/tmp/proof/before
sha256sum /tmp/*.mjs /tmp/*.ts.txt /tmp/boot.sh >/tmp/proof/fixtures
for i in $(seq 1 45);do if pi-agent-rpc-healthcheck 2>/dev/null;then break;fi;sleep 1;done
stat -c '%a %u' /tmp/j/key
pi-agent-rpc-healthcheck
node --input-type=module - <<'JS'
import fs from 'node:fs';import assert from 'node:assert/strict';const url='http://127.0.0.1:8080/internal/v1/version';const direct=await fetch(url,{headers:{authorization:'Bearer '+fs.readFileSync('/tmp/j/key','utf8')}});const no=await fetch(url);const actual=await direct.json();assert.equal(no.status,401);assert.equal(direct.status,200);console.log({actual,no:no.status,at:new Date()});
JS
