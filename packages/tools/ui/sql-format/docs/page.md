---
# What every language's page of the SQL Formatter shares (Hugo's cascade: page.<code>.md inherits it).
slug: sql-format
params:
  demo:
    tour: main
    poster: formatted
  settings:
    dialect:
      label: ui:options.dialect
      values:
        sql: ui:dialects.standard
        postgresql: PostgreSQL
        mysql: MySQL
        mariadb: MariaDB
        sqlite: SQLite
        transactsql: SQL Server
        plsql: Oracle PL/SQL
        bigquery: BigQuery
        snowflake: Snowflake
        redshift: Redshift
        spark: Spark
        trino: Trino
        duckdb: DuckDB
        clickhouse: ClickHouse
      shot: dialect-postgresql
    keywordCase:
      label: ui:options.keywordCase
      values:
        upper: ui:keywordCases.upper
        lower: ui:keywordCases.lower
        preserve: ui:keywordCases.preserve
      shot: lower
    indent:
      label: ui:options.indent
      values:
        '2': '2'
        '4': '4'
        tab: ui:indents.tab
    layout:
      label: ui:options.layout
      values:
        standard: ui:layouts.standard
        tabularLeft: ui:layouts.tabularLeft
        tabularRight: ui:layouts.tabularRight
      shot: tabular
  limits: [LIVE_INPUT, MAX_INPUT, MAX_NESTING]
  related: [code-format, json, yaml-json, text-diff, regexp]
---
