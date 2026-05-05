# Frontend Upload Wizard - Session Artifact

Reviewer: UX Engineer

## Overview
Implemented a CSV Upload Wizard with client-side parsing, preview, mapping controls, and commit button. Uses papaparse for parsing and posts payload to NEXT_PUBLIC_DATA_URL+/upload-csv via lib/api.js.

## Test steps (manual / for Playwright or Cypress)
1. Open /upload page.
2. Drag & drop or click to select a CSV file with header row.
3. Confirm columns detected and mapping suggestions appear.
4. Change mappings if desired.
5. Click Commit and assert POST sent to data API and success message shown.

### Playwright test plan (outline)
- Navigate to http://localhost:3000/upload
- Attach a sample CSV file via input[type=file]
- Assert that header columns are shown and mapping selects are present
- Change one mapping and assert select value updates
- Intercept network POST to NEXT_PUBLIC_DATA_URL+/upload-csv and return 200
- Click Commit and assert that POST payload contains `mappings` and `rows` and that a success toast/alert is displayed

### Cypress test plan (outline)
- cy.visit('/upload')
- cy.get('input[type=file]').attachFile('fixtures/sample.csv')
- cy.get('select').should('exist')
- cy.intercept('POST', '**/upload-csv', { statusCode: 200 }).as('upload')
- cy.contains('Commit').click()
- cy.wait('@upload').its('request.body').should((body) => {
  expect(body).to.have.property('mappings')
  expect(body).to.have.property('rows')
})

## Screenshots
- drag-drop-area: (attach during interactive testing)
- mappings-and-preview: (attach during interactive testing)

## Notes
- Mobile responsive using Tailwind utilities.
- Payload format: { mappings: { vendorCol: canonicalKey }, rows: [{...}, ...] }


- drag-drop-area: (attach during interactive testing)
- mappings-and-preview: (attach during interactive testing)

## Notes
- Mobile responsive using Tailwind utilities.
- Payload format: { mappings: { vendorCol: canonicalKey }, rows: [{...}, ...] }

