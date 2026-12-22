## ADDED Requirements

### Requirement: The renderer's icon set is installed

The bootstrap phase SHALL install `bootstrap-icons` and import its stylesheet, and the existing-application inspection SHALL check for it.

#### Scenario: A form with a date field

- **WHEN** a generated screen renders a date field
- **THEN** its calendar button shows an icon
