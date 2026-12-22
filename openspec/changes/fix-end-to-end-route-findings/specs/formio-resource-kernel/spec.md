## ADDED Requirements

### Requirement: List loaders handle a page past the end

A generated list loader SHALL keep `skip` below the total, because the server refuses a request past the last record.

#### Scenario: A page past the end

- **WHEN** a list URL names a page after the last one
- **THEN** the screen shows records or an empty list, not a request error
