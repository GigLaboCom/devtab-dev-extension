#!/bin/bash

# Taken from the second sibling extension (docs/extension-structure.md; itself from the chrome-extension-boilerplate-react-vite reference).
# Rewrites the workspace-root .env on every `pnpm dev` / `pnpm build`:
#   - CLI section (CLI_CEB_*) is set ONLY from CLI args, defaulting to false.
#   - Editable section (CEB_*) is preserved verbatim from the existing .env.
# Addition over the reference: bootstraps .env from .example.env when missing, so a fresh
# clone doesn't need a separate copy-env step; and adds an editable key .example.env has and an
# older .env lacks (the product's links, CEB_LINK_*), with the example's value. A key the .env
# has keeps its value, an empty one included (no such link in this checkout's builds).

cd "$(dirname "$0")/.." || exit 1

# Default values
CLI_CEB_DEV=false
CLI_CEB_FIREFOX=false

if [[ ! -f .env ]]; then
  if [[ -f .example.env ]]; then
    cp .example.env .env
  else
    touch .env
  fi
fi

validate_is_boolean() {
  if [[ "$1" != "true" && "$1" != "false" ]]; then
    echo "Invalid value for <$2>. Please use 'true' or 'false'."
    exit 1
  fi
}

# Validate if a key starts with CLI_CEB_ or CEB_
validate_key() {
  local key="$1"
  local is_editable_section="${2:-false}"

  if [[ -n "$key" && ! "$key" =~ ^# ]]; then
    if [[ "$is_editable_section" == true && ! "$key" =~ ^CEB_ ]]; then
      echo "Invalid key: <$key>. All keys in the editable section must start with 'CEB_'."
      exit 1
    elif [[ "$is_editable_section" == false && ! "$key" =~ ^CLI_CEB_ ]]; then
      echo "Invalid key: <$key>. All CLI keys must start with 'CLI_CEB_'."
      exit 1
    fi
  fi
}

parse_arguments() {
  for arg in "$@"
  do
    key="${arg%%=*}"
    value="${arg#*=}"

    validate_key "$key"

    case $key in
      CLI_CEB_DEV)
        CLI_CEB_DEV="$value"
        validate_is_boolean "$CLI_CEB_DEV" "CLI_CEB_DEV"
        ;;
      CLI_CEB_FIREFOX)
        CLI_CEB_FIREFOX="$value"
        validate_is_boolean "$CLI_CEB_FIREFOX" "CLI_CEB_FIREFOX"
        ;;
      *)
        cli_values+=("$key=$value")
        ;;
    esac
  done
}

# Validate keys in .env file
validate_env_keys() {
  editable_section_starts=false

  while IFS= read -r line; do
    key="${line%%=*}"
    if [[ "$key" =~ ^CLI_CEB_ ]]; then
      editable_section_starts=true
    elif $editable_section_starts; then
      validate_key "$key" true
    fi
  done < .env
}

create_new_file() {
  temp_file=$(mktemp)

  {
    echo "# THOSE VALUES ARE EDITABLE ONLY VIA CLI"
    echo "CLI_CEB_DEV=$CLI_CEB_DEV"
    echo "CLI_CEB_FIREFOX=$CLI_CEB_FIREFOX"
    for value in "${cli_values[@]}"; do
      echo "$value"
    done
    echo ""
    echo "# THOSE VALUES ARE EDITABLE"

    # Copy existing env values, without CLI section
    grep -E '^CEB_' .env

    # The editable keys .example.env has and .env lacks, with the example's value
    if [[ -f .example.env ]]; then
      while IFS= read -r line; do
        grep -q "^${line%%=*}=" .env || echo "$line"
      done < <(grep -E '^CEB_[A-Z0-9_]+=' .example.env)
    fi
  } > "$temp_file"

  mv "$temp_file" .env
}

# Main script execution
parse_arguments "$@"
validate_env_keys
create_new_file
exit 0
