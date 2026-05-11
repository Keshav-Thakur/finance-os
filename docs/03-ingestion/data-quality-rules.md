Data quality rules

- Normalize dates to ISO 8601
- Validate currency codes; default to INR when missing
- Flag rows with missing amount/date/vendor for manual review
- Keep raw_data in transaction metadata for audits
- Record parser confidence per row
