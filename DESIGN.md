# SmartLearn Lite Design

## Direction

SmartLearn Lite is a focused learning instrument, not a general AI chat product. The interface exposes the real sequence—connect model access, upload one document, ask, inspect evidence—and explains temporary state at the point where it matters.

## Visual System

- SmartLearn shares the portfolio's "Open Lab Archive" language: a pale-blue research field, solid white work surfaces, crisp blue boundaries, and evidence close to every claim.
- Research Blue (`#2563EB`) is reserved for primary actions, active steps, links, and focus. Signal Cyan is reserved for live, connected, uploaded, and citation states.
- Flat bordered surfaces; shadows and decorative gradients are avoided.
- Space Grotesk carries the reading interface. JetBrains Mono is limited to stack metadata, step markers, and evidence labels.
- Corners follow the portfolio scale: 8px controls, 12px working surfaces, and 16px only for broad page-level groupings.
- Controls use visible labels, strong focus rings, and text-plus-color status treatment.
- Motion is limited to native state changes and disabled under reduced-motion preference.

## Portfolio Continuity

- A compact archive bar links back to the shared project directory and identifies the deployed stack without adding application navigation.
- The 70rem content width, 60px blueprint grid, typography, color tokens, and control vocabulary match the portfolio's featured SmartLearn evidence block.
- The workflow remains a focused product surface rather than adopting the portfolio's decorative hero motion or marketing layout.

## Interaction Rules

- OpenRouter OAuth is the primary credential path; manual BYOK is a disclosed fallback.
- Credentials remain in tab memory. The PKCE verifier may use session storage only until callback exchange, then is deleted.
- Upload is unavailable until model access is connected.
- Busy controls are disabled and expose a polite live status.
- Errors preserve recoverable input and never display upstream secrets or private PDF text.

## Responsive and Accessibility Contract

- WCAG 2.1 AA contrast target, semantic headings/forms, keyboard-complete flow, visible focus, and 320 px minimum support.
- At narrow widths, summaries and actions stack without horizontal scrolling.
- Password fields disable autocomplete and spellcheck; security claims describe actual storage behavior.
