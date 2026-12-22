## ADDED Requirements

### Requirement: A success that is not the API's is reported as such

When a Form.io request is answered with a success status and a body that is not JSON where JSON is expected, or a web page where text is expected, the client SHALL raise `UPSTREAM_ERROR` with a message naming the URL, the status, and the likely causes: a Project URL that names a web page, or a proxy or sign-in page answering in Form.io's place. It SHALL NOT surface the JSON parser's own error. A short text answer such as `Ok` SHALL pass whatever its content type.

#### Scenario: A sign-in page answers a form read

- **WHEN** `GET {projectUrl}/form` is answered 200 with an HTML page
- **THEN** the tool returns `UPSTREAM_ERROR` naming the URL and the Project URL as a likely cause

#### Scenario: A web page answers an import

- **WHEN** `POST {projectUrl}/import` is answered 200 with an HTML page
- **THEN** the tool returns `UPSTREAM_ERROR` rather than reporting success
