# 03 Every helper call needs the page's token

## What it does
The page's own token opens the helper; a call without it gets 401.

## Who gets it
Anyone learning to run a language model on their own PC with an assistant beside them.

## Cost
No assistant request is needed: the check reads the open workshop and its local helper.

## How to verify
1. refused without the token
2. answered with it

## What must NOT happen
Anything leaving this PC, or a command the lesson does not define being run.

## Evidence


No recording of its own: it reads the open session's page, which the film of the first scenario shows being started. Checked 2026-12-19 by runToolsLocal from CI/Scenarios.json (scenario LA03); only a scenario whose every step passed is written.

## Automated check
checked on the open session's page and its local helper through the page's DevTools port
