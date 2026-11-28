---
inclusion: fileMatch
fileMatchPattern: ".kiro/specs/**/*.md"
---

# Spec format

Kiro's spec format check ("Kiro Spec Format") expects these headings. Keep this order.

## requirements.md
```markdown
# Requirements Document

Spec: <spec name>

## Introduction
## Glossary
## Requirements

### Requirement 1: <title>
**User Story:** As a ..., I want ..., so that ...

#### Acceptance Criteria
1. WHEN ..., THE ... SHALL ...
```

## design.md
```markdown
# Design: <spec name>

## Overview
## Architecture
## Data Models
## Components and Interfaces
## Error Handling
## Correctness properties
## Testing strategy
```

## tasks.md
````markdown
# Implementation Plan: <spec name>

## Overview
## Tasks
- [ ] 1. <task>
  - _Requirements: 1.1, 1.2_

## Task Dependency Graph
| Task | Depends on |
|---|---|
| 1 | none |

```json
{
  "waves": [
    { "id": 1, "tasks": ["1", "2"] },
    { "id": 2, "tasks": ["3"] }
  ]
}
```

## Notes
````

## Watch out for
- The title must be exactly `# Requirements Document`. Put the spec name on the next line, not in the title.
- Every requirement needs a `**User Story:**` line, with a capital S.
- `## Task Dependency Graph` needs a JSON code block with the waves. A table alone fails the check.
- `tasks.md` must start with `# Implementation Plan:`.
- In `_Requirements:_`, list single numbers (`1.1, 1.2`), not ranges.
- Agents cannot see the Problems panel. After writing a spec, ask the user to paste the "Kiro Spec Format" warnings.
- If old warnings stay after a fix, the editor may hold stale content. Run "File: Revert File" and check again.
