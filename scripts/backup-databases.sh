#!/usr/bin/env bash
# Kept for servers whose crontab still names this file: see backup.sh.
exec bash "$(dirname "${BASH_SOURCE[0]}")/backup.sh" run
