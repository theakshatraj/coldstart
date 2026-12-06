# ColdStart

## Data cleaning

ColdStart uses historical daily usage data. The setup script verifies the original file by SHA-256, and the server applies these rules in memory:

- Reject malformed rows, invalid dates, and invalid request or error counts. Remove exact duplicates.
- Trim and lowercase service names. For conflicting records on the same service and date, keep the unique row that already uses the canonical name and quarantine the others. Quarantine the entire conflict if there is no unique canonical row.
- Quarantine the conflicting `Payments-API` row on 19 October. Its measurements resemble `web-gateway`, but the data does not establish its identity. Keep the missing `web-gateway` observation as a chart gap.
- Keep the underlying requests and errors when latency or cost is unavailable. The negative `search` cost on 9 October is treated as unknown.

Coverage counts show how many service-days were observed within each reporting window. Typical daily p95 is the median of available daily p95 latency measurements for one service.
