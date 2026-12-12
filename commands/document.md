---
description: Write a business requirements document (BRD) of a Logic Fabric module from its artifacts - the as-built description, section by section - as Markdown, Word or PDF.
argument-hint: "[sections...] [markdown|word|pdf] [where to write it]"
---

Read-only for the module; runs any time, in a change or outside one. Write the business requirements document of
the folder's module: $ARGUMENTS

A document describes **one module**. In a folder that works on a solution, write one for each module the user
names - or, when they name none, ask which, offering every module of the solution - each to its own file, the
common modules first: a feature module's document then names what it takes from them.

The document is a file. Write it where the user says (a file, or a folder); otherwise as
`docs/<module>-requirements.md` in the folder you work in. It is the one thing this plugin writes to disk: a
change's own documents are kept by the Server, never here.

The document is Markdown unless the arguments name another format: `word` (or `docx`) or `pdf`. Hand the work to the
`logic-fabric:documenter` agent with the module, the sections wanted (default: all twelve) and the file to write. It
reads the artifacts with `ListArtifacts` and `ReadArtifact`, and writes the Markdown, the document's source in every
format.

Then run the script on that file, with Bash, in every format (for Markdown it writes only the processes' BPMN files):

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/document.mjs" "<the .md file>" --format <markdown, word or pdf>
```

If the path above still shows `${CLAUDE_PLUGIN_ROOT}`, the script is `scripts/document.mjs` in this plugin's folder
(`logic-fabric`, under `~/.claude/plugins/`): find it with Glob and run it the same way.

The script writes, next to the Markdown and with the same name, the `.docx` or `.pdf`, and each process diagram as
`<name>.<process>.bpmn` (BPMN 2.0, which BPMN tools such as Camunda Modeler or bpmn.io open). It changes nothing else
and needs no network. The Word and PDF files start with a contents page and show each process as a BPMN diagram; Word
asks to update the contents' page numbers when it opens the file. Microsoft Edge, Google Chrome or Chromium prints the
PDF without opening a window. When none of them can, the script writes the document as an `.html` page instead: tell
the user to open it in a browser and print it to PDF. If it says the file is open, ask the user to close it in Word or
their PDF viewer, then run the script again. If it says a BPMN outline has a mistake, fix that line of the outline in
the Markdown and run it again.

When it is done, summarize what the document covers, list anything it could not describe, and link the files: the
Word or PDF file, the Markdown it came from and the BPMN files. If the file was there before, list what changed in
it.
