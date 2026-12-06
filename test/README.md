# Local engine smoke tests

Run `npm run test:engines` to build the TypeScript engines and obfuscate the
shared `sample.lua` with each local engine implemented in the source tree.

Each engine directory contains:

- `input.lua`: the harmless shared test input.
- `output.lua`: generated output when the engine succeeds.
- `result.json`: status, output size, and error details if it fails.

`results.json` summarizes the run. The runner calls the Node handlers directly
and invokes ig67's local Python implementation; it does not start a Vercel
function. Routes backed by external APIs or services (WeAreDevs, Voltfuscator,
Xayz, and AzureVM) are excluded. The sample only performs local arithmetic and
prints the result. A passing result means the engine returned non-empty output;
the generated output is not executed or semantically validated. The runner
also refreshes `public/preview-data.json`, which exposes only the input sample
and up to 1,200 characters of each successful output for the read-only preview.
