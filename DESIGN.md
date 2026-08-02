# SmartLearn Lite Design

## Direction

SmartLearn Lite is a focused learning instrument, not a general AI chat product. The interface exposes the real sequence—connect model access, upload one document, ask, inspect evidence—and explains temporary state at the point where it matters.

## Visual System

- Warm white canvas with restrained green and blue status colors.
- Flat bordered surfaces; shadows and decorative gradients are avoided.
- Inter/system typography with compact headings and readable 58–70 character text lines.
- Controls use visible labels, strong focus rings, and text-plus-color status treatment.
- Motion is limited to native state changes and disabled under reduced-motion preference.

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
