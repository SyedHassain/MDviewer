# Offline Markdown (MD) Viewer

A no-backend Markdown viewer built with HTML5, CSS3, and vanilla JavaScript. It has no build step, external libraries, fonts, or runtime network dependencies.

## Features

- Two views: a centered drag-and-drop/file-picker landing page and a distraction-free document viewer.
- Open `.md`, `.markdown`, and `.txt` files locally; files are read with the browser's FileReader API and are never uploaded.
- Markdown and common GitHub-Flavored Markdown syntax: headings, paragraphs, bold, italic, strikethrough, blockquotes, nested ordered and unordered lists, task lists, links, images, inline code, fenced and indented code blocks, horizontal rules, reference links, and tables.
- Tables render in horizontal scroll containers. Code blocks preserve whitespace and scroll horizontally rather than wrapping.
- Distinct heading styles, responsive layout, and inline SVG icons.
- HTML is sanitized, unsafe URL schemes are rejected, and remote image sources are not loaded. Relative image paths can be used when their files are available locally.

## Run offline

Open `index.html` in a modern browser. No installation, server, build process, or internet connection is needed. Drop a Markdown or text file onto the landing area, or choose one with the file picker. Use **Back to Home** to close the document and select another.

The parser is a self-contained, lightweight implementation of the listed Markdown/GFM constructs rather than a full CommonMark conformance suite. Use fenced code blocks or four-space-indented code blocks for ASCII art, wireframes, and flow diagrams so their spacing is preserved.

## Project structure

```text
.
├── index.html       # Landing page and viewer view
├── README.md        # Setup, usage, and feature notes
├── css/
│   └── styles.css   # Responsive app and rendered-document styles
└── js/
    ├── md-rules.js  # Self-contained Markdown/GFM parser and sanitizer
    └── app.js       # File input, drag-and-drop, and view state
```
