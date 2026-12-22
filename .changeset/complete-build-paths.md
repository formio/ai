---
'@formio/mcp': minor
'@formio/ai': minor
---

`project_import` accepts `templatePath`, the absolute path of a template file, so an agent no longer writes a whole template out as an argument; `template` still takes one inline. A successful response that is not Form.io's, such as a sign-in page or a wrong Project URL's web page, is now an `UPSTREAM_ERROR` that names the URL and the likely cause. Tool results are unindented JSON, which cuts a large export roughly in half.
