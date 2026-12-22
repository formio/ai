## ADDED Requirements

### Requirement: The text view is unindented JSON

A tool that returns a document SHALL render its text content as JSON without indentation or line breaks between tokens. The text and `structuredContent` SHALL hold the same data.

#### Scenario: An export's text

- **WHEN** `project_export` returns a template
- **THEN** its text content is that template serialized without indentation
