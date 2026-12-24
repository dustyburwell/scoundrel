#!/usr/bin/env bash
# Live task board: renders GitHub issues grouped by milestone. Usage: scripts/tasks-pane.sh [interval_s]
REPO=dustyburwell/scoundrel; INTERVAL=${1:-30}
B=$'\e[1m'; D=$'\e[2m'; G=$'\e[32m'; Y=$'\e[33m'; C=$'\e[36m'; R=$'\e[0m'
render() {
  local json; json=$(gh issue list -R "$REPO" --state all --limit 200 \
    --json number,title,state,labels,milestone 2>&1) || { echo "gh error: $json"; return; }
  local total done prog
  total=$(jq '[.[]|select(all(.labels[]; .name!="later"))]|length' <<<"$json")
  done=$(jq '[.[]|select(.state=="CLOSED" and all(.labels[]; .name!="later"))]|length' <<<"$json")
  echo "${B}⚔  SCOUNDREL — TASKS${R}  ${D}$(date +%H:%M:%S)${R}"
  echo "${C}v1: $done/$total done${R}"; echo
  jq -r --arg B "$B" --arg D "$D" --arg G "$G" --arg Y "$Y" --arg R "$R" '
    def mark: if .state=="CLOSED" then "\($G)✔\($R)\($D)"
              elif any(.labels[]; .name=="in progress") then "\($Y)▶\($R)\($Y)"
              else "·" end;
    group_by(.milestone.title // "~Later") | sort_by(.[0].milestone.title // "~Later")[] |
    ( (.[0].milestone.title // "Later") as $m |
      "\($B)\($m)\($R) \($D)(\([.[]|select(.state=="CLOSED")]|length)/\(length))\($R)",
      (sort_by(.number)[] | " \(mark) #\(.number) \(.title)\($R)"), "" )' <<<"$json"
}
while true; do out=$(render); clear; printf '%s\n' "$out"; sleep "$INTERVAL"; done
