# 25 Every helper call needs the page's token

## What it does
A call to the helper without the page's token is refused; with the token it is answered.

## Cost
No assistant request is made.

## How to verify
1. a call without the token was refused with 401
2. a call with the page's token was answered

## Result
pass on 2026-12-27

## Evidence
No recording: the check reads the helper, nothing shows on the page.

[Back to the index](../README.md)
