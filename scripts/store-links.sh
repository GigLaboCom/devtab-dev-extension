#!/bin/bash
# Sourced at the workspace's root by the scripts that make a store's files: the links of .store.env, exported, so that
# the build does not depend on the .env of the machine it runs on. A link the environment already has stays.
while IFS= read -r line; do
  case "$line" in
    CEB_LINK_*=*)
      key="${line%%=*}"
      if [ -z "${!key+set}" ]; then export "$key=${line#*=}"; fi
      ;;
  esac
done <.store.env
unset line key
